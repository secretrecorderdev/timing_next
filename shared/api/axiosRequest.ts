import axios, { type AxiosRequestConfig, type InternalAxiosRequestConfig, type Method } from "axios";
import type { AuthToken } from "@/shared/types/authSession";
import { isSessionRestoreSuppressed, useAuthStore } from "@/shared/store/useAuthStore";

export interface ApiRequestOptions<TBody = unknown>
  extends Omit<AxiosRequestConfig<TBody>, "url" | "data" | "method"> {
  method?: Method;
  body?: TBody;
  skipAuthRefresh?: boolean;
  skipBearer?: boolean;
}

type AuthRequestConfig = InternalAxiosRequestConfig & {
  skipAuthRefresh?: boolean;
  skipBearer?: boolean;
  _retried?: boolean;
  _sessionVersion?: number;
  _sentAccessToken?: string;
};

type ApiResponse<T> = { code: string; data: T };
const clientOptions = { baseURL: "/api", withCredentials: true, headers: { "Content-Type": "application/json" } };
export const apiClient = axios.create(clientOptions);
// Cookie calls must not run the Bearer/retry interceptors.
const cookieClient = axios.create({ ...clientOptions, timeout: 10_000 });
const publicAuthPaths = new Set(["/auth/google", "/auth/guest", "/auth/guest-access", "/auth/refresh", "/auth/logout"]);
let refreshFlight: { version: number; promise: Promise<AuthToken> } | null = null;

export function isUnauthorized(error: unknown) {
  return axios.isAxiosError(error) && error.response?.status === 401;
}

export function getPendingRefresh(): Promise<AuthToken> | undefined {
  return refreshFlight?.promise;
}

export function refreshAccessToken(): Promise<AuthToken> {
  const { sessionVersion } = useAuthStore.getState();
  if (typeof window === "undefined" || isSessionRestoreSuppressed()) {
    return Promise.reject(new Error("Session refresh is unavailable"));
  }
  if (refreshFlight?.version === sessionVersion) return refreshFlight.promise;

  const promise = cookieClient.post<ApiResponse<{ token: AuthToken }>>("/auth/refresh")
    .then(({ data }) => {
      const token = data.data?.token;
      if (data.code !== "SUCCESS" || typeof token?.accessToken !== "string" || !token.accessToken) {
        throw new Error("Invalid refresh response");
      }
      const current = useAuthStore.getState();
      if (current.sessionVersion !== sessionVersion || isSessionRestoreSuppressed()) {
        throw new Error("Session changed during refresh");
      }
      current.setToken(token);
      return token;
    })
    .finally(() => {
      if (refreshFlight?.promise === promise) refreshFlight = null;
    });
  refreshFlight = { version: sessionVersion, promise };
  return promise;
}

export async function revokeRefreshCookie(): Promise<void> {
  // Spring must revoke the refresh token and expire its HttpOnly cookie.
  await cookieClient.post("/auth/logout");
}

apiClient.interceptors.request.use((request) => {
  const config: AuthRequestConfig = request;
  const url = config.url ?? "";
  if (config.skipBearer || typeof window === "undefined" || config.baseURL !== clientOptions.baseURL || !url.startsWith("/")
    || url.startsWith("//") || url.includes("\\") || publicAuthPaths.has(url.split(/[?#]/, 1)[0])) return config;

  const session = useAuthStore.getState();
  if (config._retried && (config._sessionVersion !== session.sessionVersion || !session.token)) {
    throw new Error("Session changed before retry");
  }
  if (session.token?.accessToken) {
    config.headers.set("Authorization", `Bearer ${session.token.accessToken}`);
    config._sessionVersion = session.sessionVersion;
    config._sentAccessToken = session.token.accessToken;
  }
  return config;
});

apiClient.interceptors.response.use((response) => response, async (error: unknown) => {
  if (!axios.isAxiosError(error) || !isUnauthorized(error)) throw error;
  const original: AuthRequestConfig | undefined = error.config;
  const session = useAuthStore.getState();
  if (!original || original.skipAuthRefresh || original._retried || !original._sentAccessToken
    || original._sessionVersion !== session.sessionVersion || session.status !== "authenticated") throw error;

  original._retried = true;
  try {
    // A late 401 can reuse a token already rotated by a different request.
    if (!session.token || session.token.accessToken === original._sentAccessToken) await refreshAccessToken();
  } catch (refreshError) {
    const current = useAuthStore.getState();
    if (isUnauthorized(refreshError) && current.sessionVersion === session.sessionVersion) current.clearSession();
    throw refreshError;
  }

  const current = useAuthStore.getState();
  if (current.sessionVersion !== session.sessionVersion || !current.token) throw error;
  return apiClient.request(original);
});

export async function apiRequest<TResponse, TBody = unknown>(
  input: string | URL,
  options: ApiRequestOptions<TBody> = {}
): Promise<TResponse> {
  const { body, headers, method, ...config } = options;

  const response = await apiClient.request<TResponse>({
    url: input.toString(),
    method,
    headers,
    data: body,
    ...config,
  });

  return response.data;
}
