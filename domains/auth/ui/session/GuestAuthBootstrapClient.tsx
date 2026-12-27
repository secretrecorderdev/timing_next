"use client";

import { useEffect } from "react";
import { loginAsGuest } from "@/domains/auth/api/authApi";
import {
  createInstallationUuid,
  detectGuestPlatform,
  getOrCreateInstallationId,
} from "@/shared/lib/guestInstallation";
import { isTimingAndroidApp } from "@/shared/lib/timingAndroidBridge";
import { useAuthStore } from "@/shared/store/useAuthStore";
import { useGuestStore } from "@/shared/store/useGuestStore";

let guestLoginPromise: ReturnType<typeof loginAsGuest> | null = null;

function loginAsGuestOnce(deviceId: string, platform: "WEB" | "ANDROID") {
  if (!guestLoginPromise) {
    guestLoginPromise = loginAsGuest({ deviceId, platform }).catch((error) => {
      guestLoginPromise = null;
      throw error;
    });
  }

  return guestLoginPromise;
}

export default function GuestAuthBootstrapClient() {
  const status = useAuthStore((state) => state.status);
  const setGuestSession = useGuestStore((state) => state.setGuestSession);

  useEffect(() => {
    if (status !== "anonymous") {
      return;
    }

    const installationId = getOrCreateInstallationId(localStorage, createInstallationUuid);
    const platform = detectGuestPlatform(isTimingAndroidApp());

    void loginAsGuestOnce(installationId, platform)
      .then((guest) => {
        setGuestSession(installationId, platform, guest);
      })
      .catch((error) => {
        console.error("[guestAuth] guest login failed", error);
      });
  }, [status, setGuestSession]);

  return null;
}
