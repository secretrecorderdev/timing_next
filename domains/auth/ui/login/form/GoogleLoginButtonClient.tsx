"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Script from "next/script";
import { useTranslation } from "react-i18next";
import { useToastStore } from "@/shared/store/useToastStore";
import { Text } from "@/shared/ui/primitives/text/Text";

interface GoogleLoginButtonProps {
  locale?: "ko" | "en";
  onCredential?: (idToken: string) => void;
}

const GOOGLE_SCRIPT_ID = "google-identity-services";

export default function GoogleLoginButtonClient({
  locale = "ko",
  onCredential,
}: GoogleLoginButtonProps) {
  const buttonId = useId();
  const buttonRef = useRef<HTMLDivElement | null>(null);
  const initializedRef = useRef(false);
  const { showToast } = useToastStore();
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const { t } = useTranslation(undefined, { lng: locale });

  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const buttonLocale = useMemo(() => (locale === "ko" ? "ko" : "en"), [locale]);

  useEffect(() => {
    if (!scriptLoaded || !buttonRef.current || !window.google?.accounts.id) {
      return;
    }

    if (!clientId) {
      return;
    }

    if (initializedRef.current) {
      return;
    }

    initializedRef.current = true;

    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: ({ credential }) => {
        if (!credential) {
          showToast("구글 인증 토큰을 받지 못했습니다.");
          return;
        }

        onCredential?.(credential);
      },
      ux_mode: "popup",
      context: "signin",
      cancel_on_tap_outside: true,
    });

    buttonRef.current.innerHTML = "";
    window.google.accounts.id.renderButton(buttonRef.current, {
      theme: "outline",
      size: "large",
      text: "signin_with",
      shape: "rectangular",
      width: 272,
      locale: buttonLocale,
    });
  }, [buttonLocale, clientId, onCredential, scriptLoaded, showToast]);

  if (!clientId) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
        <Text size="sm" color="error">
          NEXT_PUBLIC_GOOGLE_CLIENT_ID가 없어 구글 로그인 버튼을 띄울 수 없습니다.
        </Text>
      </div>
    );
  }

  return (
    <>
      <Script
        id={GOOGLE_SCRIPT_ID}
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onReady={() => setScriptLoaded(true)}
      />

      <div className="relative min-h-11">
        <div id={buttonId} ref={buttonRef} className="flex min-h-11 justify-center" />
        {!scriptLoaded ? (
          <p role="status" className="absolute inset-x-0 top-0 grid h-10 place-items-center rounded border border-slate-200 bg-slate-50 text-sm text-slate-600">
            {t("auth.login.googleLoading")}
          </p>
        ) : null}
      </div>
    </>
  );
}
