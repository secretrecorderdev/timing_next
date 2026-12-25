"use client";

import { useAuthStore } from "@/shared/store/useAuthStore";
import { getNicknameScope } from "../api/nicknameApi";

export function useBoardViewer() {
  const status = useAuthStore((state) => state.status);
  const nicknameScope = useAuthStore(getNicknameScope);
  const version = useAuthStore((state) => state.sessionVersion);
  const authenticated = status === "authenticated";
  const pending = status === "checking" || status === "signingOut";
  return { authenticated, pending, nicknameScope, scope: JSON.stringify([status, version, nicknameScope]), queryScope: authenticated ? JSON.stringify([version, nicknameScope]) : "public" };
}

export type BoardViewer = ReturnType<typeof useBoardViewer>;
