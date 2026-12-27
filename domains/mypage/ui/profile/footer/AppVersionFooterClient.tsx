"use client";

import { useEffect, useState } from "react";
import { getTimingAndroidBridgeClient } from "@/shared/lib/timingAndroidBridge";

export default function AppVersionFooterClient({ label }: { label: string }) {
  const [version, setVersion] = useState<string>();

  useEffect(() => {
    const bridge = getTimingAndroidBridgeClient();
    if (!bridge) return;
    let active = true;
    void bridge.getAppVersion().then((value) => {
      if (active) setVersion(value);
    }).catch(() => {
      // Older app builds do not expose a version through the bridge.
    });
    return () => { active = false; };
  }, []);

  if (!version) return null;
  return <p className="text-center text-xs text-(--ant-color-text-secondary)">{label}: {version}</p>;
}
