import { getAuthMe } from "@/domains/auth/api/authApi";
import { getPendingRefresh, isUnauthorized, refreshAccessToken, revokeRefreshCookie } from "@/shared/api/axiosRequest";
import { isSessionRestoreSuppressed, useAuthStore } from "@/shared/store/useAuthStore";

let restoreFlight: Promise<void> | null = null;
let logoutFlight: Promise<boolean> | null = null;

export function restoreWebSession(): Promise<void> {
  if (restoreFlight) return restoreFlight;
  const session = useAuthStore.getState();
  if (session.status !== "checking" && session.status !== "unavailable") return Promise.resolve();
  if (isSessionRestoreSuppressed()) {
    session.clearSession();
    return Promise.resolve();
  }

  session.setRestoreStatus("checking");
  restoreFlight = (async () => {
    try {
      await refreshAccessToken();
      const user = await getAuthMe();
      const current = useAuthStore.getState();
      if (current.sessionVersion === session.sessionVersion && !isSessionRestoreSuppressed()) {
        current.confirmRestoredUser(user);
      }
    } catch (error) {
      const current = useAuthStore.getState();
      if (current.sessionVersion !== session.sessionVersion) return;
      if (isUnauthorized(error) || isSessionRestoreSuppressed()) current.clearSession();
      else current.setRestoreStatus("unavailable");
    }
  })().finally(() => { restoreFlight = null; });
  return restoreFlight;
}

export function logoutWebSession(): Promise<boolean> {
  if (logoutFlight) return logoutFlight;
  const pendingRefresh = getPendingRefresh();
  useAuthStore.getState().beginLogout();
  logoutFlight = (async () => {
    try {
      // Revoke after any already-dispatched rotation receives its Set-Cookie.
      await pendingRefresh?.catch(() => undefined);
      await revokeRefreshCookie();
      return true;
    } catch {
      return false;
    } finally {
      const current = useAuthStore.getState();
      if (current.status === "signingOut") current.clearSession();
      logoutFlight = null;
    }
  })();
  return logoutFlight;
}
