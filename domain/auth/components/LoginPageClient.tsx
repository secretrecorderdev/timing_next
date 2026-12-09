"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import axios from "axios";
import { Button } from "antd";
import { useParams, useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { loginWithGoogle } from "@/domain/auth/api/authApi";
import GoogleLoginButton from "@/domain/auth/components/GoogleLoginButton";
import { restoreWebSession } from "@/domain/auth/services/webAuthSession";
import { useLanguage } from "@/shared/context/LanguageContext";
import { getTimingAndroidBridgeClient, TimingAndroidBridgeError } from "@/shared/lib/timingAndroidBridge";
import { useAuthStore } from "@/shared/store/useAuthStore";
import { useToastStore } from "@/shared/store/useToastStore";

// The native transport is injected at document start and does not change within a page.
const subscribeToNativeBridge = () => () => {};
const getServerNativeBridge = () => undefined;

export default function LoginPageClient() {
  const router = useRouter();
  const { locale } = useLanguage();
  const { locale: routeLocale } = useParams<{ locale: string }>();
  const displayLocale = routeLocale === "en" ? "en" : "ko";
  const { t } = useTranslation(undefined, { lng: displayLocale });
  const { showToast } = useToastStore();
  const authStatus = useAuthStore((state) => state.status);
  const setLogin = useAuthStore((state) => state.setLogin);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const activeLogin = useRef<object | null>(null);
  const androidBridge = useSyncExternalStore(subscribeToNativeBridge, getTimingAndroidBridgeClient, getServerNativeBridge);

  useEffect(() => () => {
    activeLogin.current = null;
  }, []);

  useEffect(() => {
    if (authStatus === "authenticated") {
      router.replace(`/${locale}/timing`);
    }
  }, [authStatus, locale, router]);

  const handleGoogleCredential = async (getIdToken: () => string | Promise<string>) => {
    if (activeLogin.current || useAuthStore.getState().status !== "anonymous") return;
    const attempt = {};
    activeLogin.current = attempt;
    setIsSubmitting(true);

    try {
      const idToken = await getIdToken();
      if (!idToken || activeLogin.current !== attempt || useAuthStore.getState().status !== "anonymous") return;
      const result = await loginWithGoogle({ idToken });
      if (activeLogin.current !== attempt) return;
      setLogin(result.user, result.token, { newUser: result.newUser, newConnection: result.newConnection });
      showToast(result.newUser ? "구글 로그인과 access token 발급까지 완료됐습니다." : "구글 로그인과 access token 발급이 완료됐습니다.");
      router.replace(`/${locale}/timing`);
    } catch (error) {
      if (activeLogin.current !== attempt) return;
      if (error instanceof TimingAndroidBridgeError) {
        if (error.code === "google_sign_in_cancelled") return;
        const key = error.code === "unsupported_method" ? "nativeUpdateRequired"
          : error.code === "google_sign_in_not_configured" ? "nativeNotConfigured"
          : error.code === "google_sign_in_busy" ? "nativeBusy"
          : "nativeFailed";
        showToast(t(`auth.login.${key}`));
        return;
      }
      const message = axios.isAxiosError(error)
        ? error.response?.data?.message ?? "구글 로그인 처리 중 오류가 발생했습니다."
        : t("auth.login.nativeFailed");
      showToast(message);
    } finally {
      if (activeLogin.current === attempt) {
        activeLogin.current = null;
        setIsSubmitting(false);
      }
    }
  };

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-220px)] max-w-md items-center justify-center py-8 sm:py-12">
      <section aria-labelledby="login-title" className="w-full rounded-3xl border border-slate-200 bg-white px-2.5 py-9 text-center shadow-sm sm:px-10 sm:py-12">
        <p className="text-xs font-semibold tracking-[0.2em] text-blue-700">THE TIMING</p>
        <h1 id="login-title" className="mt-3 text-3xl font-bold tracking-tight text-slate-950">
          {t("auth.login.title")}
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          {t("auth.login.description")}
        </p>

        <div className="mx-auto mt-7 max-w-[272px] border-t border-slate-100 pt-6">
          {authStatus === "anonymous" ? (androidBridge ? (
            <Button block loading={isSubmitting} onClick={() => void handleGoogleCredential(androidBridge.signInWithGoogle)}>
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48">
                <path fill="#4285F4" d="M43.61 24.46c0-1.36-.12-2.66-.35-3.92H24v7.42h11a9.4 9.4 0 0 1-4.08 6.17v5.13h6.61c3.87-3.56 6.08-8.8 6.08-14.8Z" />
                <path fill="#34A853" d="M24 44c5.51 0 10.13-1.83 13.51-4.96l-6.61-5.13c-1.83 1.23-4.16 1.96-6.9 1.96-5.32 0-9.83-3.59-11.44-8.42H5.75v5.29A20 20 0 0 0 24 44Z" />
                <path fill="#FBBC05" d="M12.56 27.45A12 12 0 0 1 11.93 24c0-1.2.22-2.36.63-3.45v-5.29H5.75A20 20 0 0 0 4 24c0 3.22.77 6.27 1.75 8.74l6.81-5.29Z" />
                <path fill="#EA4335" d="M24 12.13a10.87 10.87 0 0 1 7.65 2.99l5.74-5.74C33.96 6.16 29.49 4 24 4A20 20 0 0 0 5.75 15.26l6.81 5.29c1.61-4.83 6.12-8.42 11.44-8.42Z" />
              </svg>
              {t("auth.login.nativeSignIn")}
            </Button>
          ) : (
            <GoogleLoginButton locale={displayLocale} onCredential={(idToken) => void handleGoogleCredential(() => idToken)} />
          )) : null}
          {authStatus === "unavailable" ? (
            <Button onClick={() => void restoreWebSession()}>{t("auth.login.retrySession")}</Button>
          ) : null}
          {isSubmitting || authStatus === "checking" || authStatus === "signingOut" || authStatus === "authenticated" ? (
            <p role="status" className="mt-3 text-sm text-slate-600">
              {authStatus === "authenticated" ? t("auth.login.redirecting") : t("auth.login.signingIn")}
            </p>
          ) : null}
        </div>
      </section>
    </main>
  );
}
