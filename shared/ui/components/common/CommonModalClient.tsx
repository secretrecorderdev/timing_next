"use client";

import { Modal, type ModalProps } from "antd";
import { useEffect, useRef, type ReactNode } from "react";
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
  width?: ModalProps["width"];
  contentClassName?: string;
}

export default function CommonModalClient({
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
  width,
  contentClassName,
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

  let footer: ModalProps["footer"];
  if (hideConfirmButton && hideCancelButton) {
    footer = null;
  } else if (hideConfirmButton) {
    footer = (_, { CancelBtn }) => <CancelBtn />;
  } else if (hideCancelButton) {
    footer = (_, { OkBtn }) => <OkBtn />;
  }

  return (
    <Modal
      open={open}
      title={title}
      centered
      closable={false}
      keyboard={false}
      mask={{ closable: closeOnBackdropClick }}
      onCancel={onCancel}
      onOk={onConfirm}
      cancelText={cancelText}
      okText={confirmText}
      cancelButtonProps={{ disabled: cancelDisabled }}
      okButtonProps={{ disabled: confirmDisabled }}
      destroyOnHidden
      width={width}
      classNames={{ body: contentClassName }}
      styles={{
        container: { display: "flex", flexDirection: "column", maxHeight: "min(88dvh, 720px)" },
        body: { minHeight: 0, overflowY: "auto", overscrollBehavior: "contain" },
      }}
      footer={footer}
    >
      {children}
    </Modal>
  );
}
