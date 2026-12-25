export type NotificationRuntime =
  | "ANDROID_APP"
  | "IOS_APP"
  | "ANDROID_WEB"
  | "IOS_WEB"
  | "DESKTOP_WEB";

export interface TimingIosBridge {
  getPlatform?: () => string;
}

interface NavigatorLike {
  userAgent: string;
  platform?: string;
  maxTouchPoints?: number;
}

interface NotificationRuntimeInput {
  isAndroidApp: boolean;
  iosBridge?: TimingIosBridge;
  navigator: NavigatorLike;
}

function bridgePlatform(bridge?: { getPlatform?: () => string }) {
  try {
    return bridge?.getPlatform?.().toUpperCase();
  } catch {
    return undefined;
  }
}

export function detectNotificationRuntime({
  isAndroidApp,
  iosBridge,
  navigator,
}: NotificationRuntimeInput): NotificationRuntime {
  if (isAndroidApp) {
    return "ANDROID_APP";
  }
  if (bridgePlatform(iosBridge) === "IOS") {
    return "IOS_APP";
  }

  const userAgent = navigator.userAgent;
  if (/Android/i.test(userAgent)) {
    return "ANDROID_WEB";
  }

  const isIosUserAgent = /iPhone|iPad|iPod/i.test(userAgent);
  const isDesktopModeIpad = navigator.platform === "MacIntel" && (navigator.maxTouchPoints ?? 0) > 1;
  if (isIosUserAgent || isDesktopModeIpad) {
    return "IOS_WEB";
  }

  return "DESKTOP_WEB";
}

const TIMING_ANDROID_PACKAGE = "com.thetiming.the_timing";
export const GOOGLE_PLAY_URL = `https://play.google.com/store/apps/details?id=${TIMING_ANDROID_PACKAGE}&hl=ko`;
export const OPEN_TIMING_ANDROID_APP_URL = `intent://open#Intent;scheme=thetiming;package=${TIMING_ANDROID_PACKAGE};S.browser_fallback_url=${encodeURIComponent(GOOGLE_PLAY_URL)};end`;
export const APP_STORE_URL = "https://apps.apple.com/kr/app/id6740599324";

interface RelatedAppsNavigator {
  getInstalledRelatedApps?: () => Promise<ReadonlyArray<{ platform?: string; id?: string }>>;
}

export async function isTimingAndroidInstalled(navigator: Navigator | RelatedAppsNavigator): Promise<boolean> {
  try {
    if (!("getInstalledRelatedApps" in navigator) || typeof navigator.getInstalledRelatedApps !== "function") return false;
    const apps = await navigator.getInstalledRelatedApps();
    return apps.some(({ platform, id }) => platform === "play" && id === TIMING_ANDROID_PACKAGE);
  } catch {
    return false;
  }
}
