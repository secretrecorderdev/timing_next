"use client";

import { ConfigProvider, theme, type ThemeConfig } from "antd";
import enUS from "antd/locale/en_US";
import koKR from "antd/locale/ko_KR";
import type { ReactNode } from "react";

const tokens: ThemeConfig["token"] = {
  colorPrimary: "#2563eb",
  fontFamily: 'Pretendard, Arial, Helvetica, sans-serif',
  borderRadius: 8,
};
const lightTheme: ThemeConfig = { token: tokens, algorithm: theme.defaultAlgorithm };

export function TimingAntdProvider({ children, locale }: { children: ReactNode; locale: string }) {
  return (
    <ConfigProvider locale={locale === "en" ? enUS : koKR} theme={lightTheme}>
      {children}
    </ConfigProvider>
  );
}
