import { apiRequest } from "@/shared/api/axiosRequest";
import { useAuthStore } from "@/shared/store/useAuthStore";

export type Profile = { nickname: string | null; email: string | null; provider: string; memberType: string; createdAt: string };
export type Agreement = { id: number; termsType: string; title: string; version: string; agreed: boolean; createdAt: string };
export type Marketing = { email: boolean; push: boolean };
type Session = ReturnType<typeof useAuthStore.getState>;
export function getMyPageScope({ status, user, sessionVersion }: Session) {
  return status === "authenticated" && user ? JSON.stringify([user.userId, user.userUuid, sessionVersion]) : null;
}

async function send<T>(scope: string, path: string, method: "GET" | "PUT" | "POST", body?: unknown, signal?: AbortSignal): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const check = (state: Session) => { if (getMyPageScope(state) !== scope) abort(); };
  const unsubscribe = useAuthStore.subscribe(check);
  signal?.addEventListener("abort", abort);
  try {
    check(useAuthStore.getState());
    if (signal?.aborted) abort();
    if (controller.signal.aborted) throw new Error("Account request cancelled");
    const result = await apiRequest<{code: string; data: T}>(path, { method, body, signal: controller.signal });
    if (controller.signal.aborted) throw new Error("Account request cancelled");
    if (method === "POST") return undefined as T;
    if (result?.code !== "SUCCESS" || result.data == null) throw new Error("Invalid account response");
    return result.data;
  } finally {
    unsubscribe();
    signal?.removeEventListener("abort", abort);
  }
}

export const getMyProfile = (scope: string, signal?: AbortSignal) => send<Profile>(scope, "/users/me", "GET", undefined, signal);
export const getMyAgreements = (scope: string, signal?: AbortSignal) => send<Agreement[]>(scope, "/users/me/agreements", "GET", undefined, signal);
export async function saveMyNickname(scope: string, input: string) {
  const nickname = input.trim();
  if (!nickname) throw new Error("Nickname required");
  return send<Profile>(scope, "/users/me/nickname", "PUT", { nickname });
}
export const saveMyMarketing = (scope: string, { email, push }: Marketing) => send(scope, "/users/me/marketing", "PUT", { email, push });
export async function withdrawMyAccount(scope: string, reason: string) {
  await send<void>(scope, "/users/me/withdraw", "POST", reason.trim() ? { reason: reason.trim() } : {});
  const current = useAuthStore.getState();
  if (getMyPageScope(current) !== scope) throw new Error("Account request cancelled");
  current.beginLogout();
  current.clearSession();
}
