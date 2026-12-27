import { useRef, useState } from "react";
import { Alert } from "antd";
import { Loading } from "../../../shared/feedback/Loading";
import type { TFunction } from "i18next";
import CommonModalClient from "@/shared/ui/components/common/CommonModalClient";

export function MutationDialogClient({ title, onClose, onSave, t }: {
  title: string;
  onClose: () => void;
  onSave: () => Promise<unknown>;
  t: TFunction;
}) {
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ error: unknown }>();
  const dismiss = () => { if (!pending.current) onClose(); };
  async function save() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setFailure(undefined);
    try {
      await onSave();
      onClose();
    } catch (error) {
      setFailure({ error });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <CommonModalClient open title={title} confirmText={t("board.delete")} cancelText={t("board.cancel")}
      confirmDisabled={busy} cancelDisabled={busy} closeOnBackdropClick={false} keepRegisteredOnBack
      onConfirm={() => void save()} onCancel={dismiss}>
      {busy && <Loading t={t} />}
      {failure && <Alert className="mt-2" type="error" title={t("board.saveError")} />}
    </CommonModalClient>
  );
}
