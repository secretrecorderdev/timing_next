"use client";

import { ConfigProvider, theme, type ThemeConfig } from "antd";
import enUS from "antd/locale/en_US";
import koKR from "antd/locale/ko_KR";
import { useSyncExternalStore, type ReactNode } from "react";

const darkModeQuery = "(prefers-color-scheme: dark)";
const tokens: ThemeConfig["token"] = {
  colorPrimary: "#2563eb",
  fontFamily: 'Pretendard, Arial, Helvetica, sans-serif',
  borderRadius: 8,
};
const lightTheme: ThemeConfig = { token: tokens, algorithm: theme.defaultAlgorithm };
const darkTheme: ThemeConfig = { token: tokens, algorithm: theme.darkAlgorithm };

function subscribeToColorScheme(onChange: () => void) {
  const query = window.matchMedia(darkModeQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getColorScheme() {
  return window.matchMedia(darkModeQuery).matches;
}

function getServerColorScheme() {
  return false;
}

export function TimingAntdProvider({ children, locale }: { children: ReactNode; locale: string }) {
  const isDark = useSyncExternalStore(subscribeToColorScheme, getColorScheme, getServerColorScheme);

  return (
    <ConfigProvider locale={locale === "en" ? enUS : koKR} theme={isDark ? darkTheme : lightTheme}>
      {children}
    </ConfigProvider>
  );
}
