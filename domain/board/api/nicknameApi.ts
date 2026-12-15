import { apiRequest } from "@/shared/api/axiosRequest";
import { useAuthStore } from "@/shared/store/useAuthStore";

export interface BoardNickname {
  nickname: string | null;
  suggestedNickname: string | null;
}

export function getNicknameScope({ status, user, sessionVersion }: ReturnType<typeof useAuthStore.getState>) {
  return status === "authenticated" && user ? JSON.stringify([user.userId, user.userUuid, sessionVersion]) : null;
}

async function requestNickname(scope: string, body?: { nickname: string }, signal?: AbortSignal): Promise<BoardNickname> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const verify = (state: ReturnType<typeof useAuthStore.getState>) => {
    if (getNicknameScope(state) !== scope) abort();
  };
  // Abort before transport dispatch or refresh retry if the account changes.
  const unsubscribe = useAuthStore.subscribe(verify);
  signal?.addEventListener("abort", abort);
  try {
    verify(useAuthStore.getState());
    if (signal?.aborted) abort();
    if (controller.signal.aborted) throw new Error("Board nickname request cancelled");
    const response = await apiRequest<{ code: string; data?: Partial<BoardNickname> }>("/boards/me/nickname", {
      method: body ? "PUT" : "GET", body, signal: controller.signal, timeout: 10_000,
    });
    if (controller.signal.aborted) throw new Error("Board nickname request cancelled");
    const data = response?.data;
    if (response?.code !== "SUCCESS" || !data
      || !(data.nickname === null || (typeof data.nickname === "string" && data.nickname.trim()))
      || !(data.suggestedNickname === null || typeof data.suggestedNickname === "string")
      || (body && !data.nickname)) {
      throw new Error("Invalid board nickname response");
    }
    return { nickname: data.nickname, suggestedNickname: data.suggestedNickname };
  } finally {
    unsubscribe();
    signal?.removeEventListener("abort", abort);
  }
}

export function getBoardNickname(scope: string, signal?: AbortSignal) {
  return requestNickname(scope, undefined, signal);
}

export async function saveBoardNickname(scope: string, input: string, signal?: AbortSignal) {
  const nickname = input.trim();
  if (!nickname) throw new Error("A board nickname is required");
  return requestNickname(scope, { nickname }, signal);
}

export function isNicknameRequired(error: unknown) {
  const response = (error as { response?: { status?: number; data?: { code?: string } } } | null)?.response;
  return response?.status === 409 && response.data?.code === "NICKNAME_REQUIRED";
}

export function isNicknameReserved(error: unknown) {
  const response = (error as { response?: { status?: number; data?: { code?: string } } } | null)?.response;
  return response?.status === 400 && response.data?.code === "NICKNAME_RESERVED";
}
