"use client";

import { ConfigProvider, theme, type ThemeConfig } from "antd";
import enUS from "antd/locale/en_US";
import koKR from "antd/locale/ko_KR";
import type { ReactNode } from "react";
import { themeColorTokens } from "@/shared/ui/themeTokens";

const tokens: ThemeConfig["token"] = {
  colorPrimary: themeColorTokens.primary.default,
  colorPrimaryHover: themeColorTokens.primary.hover,
  colorPrimaryActive: themeColorTokens.primary.active,
  fontFamily: 'Pretendard, Arial, Helvetica, sans-serif',
  borderRadius: 8,
};
const lightTheme: ThemeConfig = { token: tokens, algorithm: theme.defaultAlgorithm };

export function TimingAntdProviderClient({ children, locale }: { children: ReactNode; locale: string }) {
  return (
    <ConfigProvider locale={locale === "en" ? enUS : koKR} theme={lightTheme}>
      {children}
    </ConfigProvider>
  );
}
