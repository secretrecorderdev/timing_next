"use client";

import { Button } from "antd";
import { useParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { GOOGLE_PLAY_URL, type NotificationRuntime } from "@/shared/lib/notificationRuntime";
import CommonModal from "@/shared/ui/components/common/CommonModal";
import { Text } from "@/shared/ui/primitives/text/Text";

interface NotificationPlatformModalProps {
  open: boolean;
  runtime: Exclude<NotificationRuntime, "ANDROID_APP"> | null;
  onClose: () => void;
}

export default function NotificationPlatformModal({
  open,
  runtime,
  onClose,
}: NotificationPlatformModalProps) {
  const { locale } = useParams<{ locale: string }>();
  const { t } = useTranslation(undefined, { lng: locale === "en" ? "en" : "ko" });
  const showAppShortcut = runtime !== null && runtime !== "IOS_APP";

  return (
    <CommonModal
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

        {showAppShortcut ? (
          <Button type="primary" href={GOOGLE_PLAY_URL} target="_blank" rel="noopener noreferrer">
            {t("notification.appShortcut")}
          </Button>
        ) : null}
      </div>
    </CommonModal>
  );
}
