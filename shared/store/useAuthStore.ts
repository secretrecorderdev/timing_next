"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { AuthenticatedUserResponse, AuthToken, AuthUser } from "@/shared/types/authSession";

interface LoginMeta {
  newUser: boolean;
  newConnection: boolean;
}

type SessionUser = Pick<AuthUser, "userId" | "userUuid" | "provider"> & Partial<AuthUser> & { displayNickname?: string | null };
type AuthStatus = "checking" | "authenticated" | "anonymous" | "unavailable" | "signingOut";
type ProfileCache = { user: SessionUser | null; loginMeta: LoginMeta | null };
const storageKey = "timing-auth";
const signedOutKey = "timing-auth-signed-out";
let locallySignedOut = false;

export function isSessionRestoreSuppressed() {
  if (typeof window === "undefined") return false;
  try {
    return locallySignedOut || window.localStorage.getItem(signedOutKey) === "1";
  } catch {
    return locallySignedOut;
  }
}

function setSignedOut(signedOut: boolean) {
  locallySignedOut = signedOut;
  if (typeof window === "undefined") return;
  try {
    if (signedOut) window.localStorage.setItem(signedOutKey, "1");
    else window.localStorage.removeItem(signedOutKey);
  } catch {
    // The in-memory flag still applies when browser storage is unavailable.
  }
}

function pickProfile(persisted: unknown): ProfileCache {
  const profile = persisted as Partial<ProfileCache> | null | undefined;
  return { user: profile?.user ?? null, loginMeta: profile?.loginMeta ?? null };
}

interface AuthState extends ProfileCache {
  token: AuthToken | null;
  status: AuthStatus;
  sessionVersion: number;
  pendingGoogleNickname: boolean;
  finishGoogleNickname: (sessionVersion: number) => void;
  setLogin: (user: AuthUser, token: AuthToken, loginMeta: LoginMeta, options?: { offerBoardNickname?: boolean }) => void;
  confirmRestoredUser: (identity: AuthenticatedUserResponse) => void;
  setToken: (token: AuthToken) => void;
  setDisplayNickname: (nickname: string | null) => void;
  setRestoreStatus: (status: "checking" | "unavailable") => void;
  clearSession: (status?: "anonymous" | "signingOut") => void;
  beginLogout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist<AuthState, [], [], ProfileCache>(
    (set, get) => ({
      user: null,
      token: null,
      loginMeta: null,
      status: "checking",
      sessionVersion: 0,
      pendingGoogleNickname: false,
      finishGoogleNickname: (version) => {
        const state = get();
        if (state.status === "authenticated" && state.sessionVersion === version && state.pendingGoogleNickname) {
          set({ pendingGoogleNickname: false });
        }
      },
      setLogin: (user, token, loginMeta, options) => {
        setSignedOut(false);
        set((state) => ({ user, token, loginMeta, status: "authenticated", sessionVersion: state.sessionVersion + 1,
          pendingGoogleNickname: options?.offerBoardNickname === true }));
      },
      confirmRestoredUser: ({ userId, userUuid, provider }) => set((state) => {
        const cached = state.user;
        const matches = cached?.userId === userId && cached?.userUuid === userUuid;
        return {
          user: { ...(matches ? cached : undefined), userId, userUuid, provider },
          loginMeta: matches ? state.loginMeta : null,
          pendingGoogleNickname: false,
          status: "authenticated",
        };
      }),
      setToken: (token) => set({ token }),
      setDisplayNickname: (displayNickname) => set((state) => state.status === "authenticated" && state.user
        ? { user: { ...state.user, displayNickname } } : state),
      setRestoreStatus: (status) => set({ status, token: null }),
      clearSession: (status = "anonymous") => {
        set((state) => ({ user: null, token: null, loginMeta: null, status, sessionVersion: state.sessionVersion + 1, pendingGoogleNickname: false }));
        try {
          useAuthStore.persist?.clearStorage();
        } catch {
          // UI logout does not depend on browser storage availability.
        }
      },
      beginLogout: () => {
        setSignedOut(true);
        get().clearSession("signingOut");
      },
    }),
    {
      name: storageKey,
      version: 1,
      storage: createJSONStorage<ProfileCache>(() => ({
        getItem: (key) => { try { return localStorage.getItem(key); } catch { return null; } },
        setItem: (key, value) => { try { localStorage.setItem(key, value); } catch { /* Optional profile cache. */ } },
        removeItem: (key) => { try { localStorage.removeItem(key); } catch { /* Store may be disabled. */ } },
      })),
      partialize: pickProfile,
      migrate: pickProfile,
      merge: (persisted, current) => ({ ...current, ...pickProfile(persisted) }),
    }
  )
);
