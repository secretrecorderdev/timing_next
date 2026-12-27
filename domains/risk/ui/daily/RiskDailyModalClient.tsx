"use client";

import { Modal, theme } from "antd";
import { useEffect, type CSSProperties } from "react";
import { RiskDailyList } from "@/domains/risk/ui/daily/list/RiskDailyList";
import type { RiskDailyItem } from "@/domains/risk/types/riskDaily";
import { registerCommonModalBackHandler } from "@/shared/lib/commonModalBackStack";

interface RiskDailyModalProps {
  open: boolean;
  onClose: () => void;
  items: RiskDailyItem[];
  isLoading: boolean;
  isError: boolean;
}

export function RiskDailyModalClient({ open, onClose, items, isLoading, isError }: RiskDailyModalProps) {
  const { token } = theme.useToken();

  useEffect(() => {
    if (!open) return;
    return registerCommonModalBackHandler(onClose);
  }, [open, onClose]);

  return (
    <Modal
      open={open}
      title="위험도"
      centered
      width={672}
      closable={false}
      mask={{ closable: true }}
      onOk={onClose}
      onCancel={onClose}
      footer={(_, { OkBtn }) => <OkBtn />}
    >
      <div
        className="max-h-[60dvh] overflow-y-auto overscroll-contain"
        style={{
          "--risk-text": token.colorText,
          "--risk-muted": token.colorTextSecondary,
          "--risk-divider": token.colorBorderSecondary,
        } as CSSProperties}
      >
        <RiskDailyList items={items} isLoading={isLoading} isError={isError} />
      </div>
    </Modal>
  );
}
