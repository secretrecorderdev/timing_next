"use client";

import { theme } from "antd";
import type { CSSProperties, ReactNode } from "react";

export function BoardThemeScopeClient({ children }: { children: ReactNode }) {
  const { token } = theme.useToken();
  return <div style={{
    "--ant-color-border": token.colorBorder,
    "--ant-color-border-secondary": token.colorBorderSecondary,
    "--ant-color-text-secondary": token.colorTextSecondary,
    "--ant-color-text-placeholder": token.colorTextPlaceholder,
    "--ant-color-bg-container": token.colorBgContainer,
    "--ant-color-fill-quaternary": token.colorFillQuaternary,
  } as CSSProperties}>{children}</div>;
}
