"use client";

import { Button } from "antd";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { GOOGLE_PLAY_URL, isTimingAndroidInstalled, OPEN_TIMING_ANDROID_APP_URL, type NotificationRuntime } from "@/shared/lib/notificationRuntime";
import CommonModalClient from "@/shared/ui/components/common/CommonModalClient";
import { Text } from "@/shared/ui/primitives/text/Text";

interface NotificationPlatformModalProps {
  open: boolean;
  runtime: Exclude<NotificationRuntime, "ANDROID_APP"> | null;
  onClose: () => void;
}

function OpenAndroidAppButton({ label }: { label: string }) {
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    let active = true;
    void isTimingAndroidInstalled(window.navigator).then((result) => {
      if (active) setInstalled(result);
    });
    return () => { active = false; };
  }, []);

  return installed ? <Button type="primary" href={OPEN_TIMING_ANDROID_APP_URL}>{label}</Button> : null;
}

export default function NotificationPlatformModalClient({
  open,
  runtime,
  onClose,
}: NotificationPlatformModalProps) {
  const { locale } = useParams<{ locale: string }>();
  const { t } = useTranslation(undefined, { lng: locale === "en" ? "en" : "ko" });
  const showAppStore = runtime !== null && runtime !== "IOS_APP";

  return (
    <CommonModalClient
      open={open}
      title="알림 설정"
      cancelText="닫기"
      hideConfirmButton
      onCancel={onClose}
    >
      <div className="space-y-4">
        {runtime === "IOS_APP" ? (
          <Text size="sm" color="muted">
            iOS 앱 알림 설정은 추후 지원할 예정입니다.
          </Text>
        ) : (
          <Text size="sm" color="muted">
            앱 푸시 알림은 타이밍 앱에서만 사용할 수 있습니다.
          </Text>
        )}

        {showAppStore ? (
          <div className="flex flex-wrap gap-2">
            {open && runtime === "ANDROID_WEB" ? <OpenAndroidAppButton label={t("notification.openApp")} /> : null}
            <Button href={GOOGLE_PLAY_URL} target="_blank" rel="noopener noreferrer">
              {t("notification.goToAppStore")}
            </Button>
          </div>
        ) : null}
      </div>
    </CommonModalClient>
  );
}
