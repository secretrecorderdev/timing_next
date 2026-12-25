import assert from "node:assert/strict";
import test from "node:test";

import { readFileSync } from "node:fs";
import * as runtime from "./notificationRuntime.ts";
const { detectNotificationRuntime, GOOGLE_PLAY_URL } = runtime;

test("앱스토어 가기는 타이밍 Google Play 페이지를 가리킨다", () => {
  assert.equal(GOOGLE_PLAY_URL, "https://play.google.com/store/apps/details?id=com.thetiming.the_timing&hl=ko");
});

test("앱 열기는 타이밍 앱을 실행하거나 Google Play로 이동한다", () => {
  assert.equal(runtime.OPEN_TIMING_ANDROID_APP_URL, `intent://open#Intent;scheme=thetiming;package=com.thetiming.the_timing;S.browser_fallback_url=${encodeURIComponent(GOOGLE_PLAY_URL)};end`);
});

test("웹 매니페스트는 타이밍 Android 앱을 설치 조회 대상으로 선언한다", () => {
  const manifest = JSON.parse(readFileSync(new URL("../../public/timing.webmanifest", import.meta.url), "utf8"));
  assert.deepEqual(manifest.related_applications, [{ platform: "play", id: "com.thetiming.the_timing" }]);
});

test("브라우저가 타이밍 Android 앱 설치를 확인했을 때만 앱 열기를 허용한다", async () => {
  const timingApp = { platform: "play", id: "com.thetiming.the_timing" };
  assert.equal(await runtime.isTimingAndroidInstalled({ async getInstalledRelatedApps() { return [timingApp]; } }), true);
  assert.equal(await runtime.isTimingAndroidInstalled({ async getInstalledRelatedApps() { return [{ ...timingApp, platform: "webapp" }, { ...timingApp, id: "com.other" }]; } }), false);
  assert.equal(await runtime.isTimingAndroidInstalled({ async getInstalledRelatedApps() { return []; } }), false);
  assert.equal(await runtime.isTimingAndroidInstalled({}), false);
  assert.equal(await runtime.isTimingAndroidInstalled({ async getInstalledRelatedApps() { throw new Error("unavailable"); } }), false);
});

const desktopNavigator = { userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", platform: "Win32", maxTouchPoints: 0 };

test("Android native bridge를 Android 앱으로 우선 판별한다", () => {
  assert.equal(
    detectNotificationRuntime({ isAndroidApp: true, navigator: desktopNavigator }),
    "ANDROID_APP",
  );
});

test("iOS native bridge 분기를 준비한다", () => {
  assert.equal(
    detectNotificationRuntime({ isAndroidApp: false, iosBridge: { getPlatform: () => "IOS" }, navigator: desktopNavigator }),
    "IOS_APP",
  );
});

test("Android userAgent는 native bridge가 없을 때 Android 웹으로만 판별한다", () => {
  assert.equal(
    detectNotificationRuntime({
      isAndroidApp: false,
      navigator: { userAgent: "Mozilla/5.0 (Linux; Android 14)", platform: "Linux armv8l", maxTouchPoints: 5 },
    }),
    "ANDROID_WEB",
  );
});

test("iPhone과 터치 가능한 iPad 데스크톱 UA를 iOS 웹으로 판별한다", () => {
  assert.equal(
    detectNotificationRuntime({
      isAndroidApp: false,
      navigator: { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)", platform: "iPhone", maxTouchPoints: 5 },
    }),
    "IOS_WEB",
  );
  assert.equal(
    detectNotificationRuntime({
      isAndroidApp: false,
      navigator: { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X)", platform: "MacIntel", maxTouchPoints: 5 },
    }),
    "IOS_WEB",
  );
});

test("모바일 식별 정보가 없는 브라우저는 PC 웹으로 판별한다", () => {
  assert.equal(
    detectNotificationRuntime({ isAndroidApp: false, navigator: desktopNavigator }),
    "DESKTOP_WEB",
  );
});
