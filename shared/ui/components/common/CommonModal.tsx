"use client";

import { Button, Modal } from "antd";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/shared/lib/CommonUtils";
import { registerCommonModalBackHandler } from "@/shared/lib/commonModalBackStack";

interface CommonModalProps {
  open: boolean;
  title?: ReactNode;
  children: ReactNode;
  confirmText?: ReactNode;
  cancelText?: ReactNode;
  hideConfirmButton?: boolean;
  hideCancelButton?: boolean;
  confirmDisabled?: boolean;
  cancelDisabled?: boolean;
  closeOnBackdropClick?: boolean;
  onConfirm?: () => void;
  onCancel?: () => void;
  onBack?: () => void;
  keepRegisteredOnBack?: boolean;
  className?: string;
  panelClassName?: string;
  contentClassName?: string;
  footerClassName?: string;
}

export default function CommonModal({
  open,
  title,
  children,
  confirmText = "확인",
  cancelText = "취소",
  hideConfirmButton = false,
  hideCancelButton = false,
  confirmDisabled = false,
  cancelDisabled = false,
  closeOnBackdropClick = true,
  onConfirm,
  onCancel,
  onBack,
  keepRegisteredOnBack = false,
  className,
  panelClassName,
  contentClassName,
  footerClassName,
}: CommonModalProps) {
  const backHandlerRef = useRef(onBack ?? onCancel);
  const canCloseOnBack = typeof (onBack ?? onCancel) === "function";

  useEffect(() => {
    backHandlerRef.current = onBack ?? onCancel;
  }, [onBack, onCancel]);

  useEffect(() => {
    if (!open || !canCloseOnBack) {
      return;
    }

    return registerCommonModalBackHandler(() => backHandlerRef.current?.(), { keepRegistered: keepRegisteredOnBack });
  }, [canCloseOnBack, keepRegisteredOnBack, open]);

  const hasFooter = !hideConfirmButton || !hideCancelButton;

  return (
    <Modal
      open={open}
      title={title}
      centered
      closable={false}
      keyboard={false}
      mask={{ closable: closeOnBackdropClick }}
      onCancel={onCancel}
      destroyOnHidden
      width="calc(100% - 48px)"
      rootClassName={className}
      className={cn("max-w-sm", panelClassName)}
      classNames={{ body: contentClassName }}
      styles={{
        container: { display: "flex", flexDirection: "column", maxHeight: "min(88dvh, 720px)" },
        body: { minHeight: 0, overflowY: "auto", overscrollBehavior: "contain" },
      }}
      footer={hasFooter ? (
        <div className={cn("flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3", footerClassName)}>
          {!hideCancelButton && <Button disabled={cancelDisabled} onClick={onCancel}>{cancelText}</Button>}
          {!hideConfirmButton && <Button type="primary" disabled={confirmDisabled} onClick={onConfirm}>{confirmText}</Button>}
        </div>
      ) : null}
    >
      {children}
    </Modal>
  );
}
