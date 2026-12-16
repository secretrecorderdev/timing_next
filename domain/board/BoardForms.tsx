import { useRef, useState } from "react";
import { Alert, Button } from "antd";
import Link from "next/link";
import type { TFunction } from "i18next";
import CommonModal from "@/shared/ui/components/common/CommonModal";
import { boardPath } from "./boardRoutes";

export function Loading({ t }: { t: TFunction }) {
  return <div role="status" className="py-4 text-sm text-gray-600">{t("board.loading")}</div>;
}

export function LoadError({ error, retry, t }: { error: unknown; retry: () => void; t: TFunction }) {
  const failure = error as { status?: number; response?: { status?: number } } | null;
  const status = failure?.status ?? failure?.response?.status;
  return <Alert type="error" title={t(status === 403 || status === 404 ? "board.accessError" : "board.loadError")}
    action={<Button size="small" onClick={retry}>{t("board.retry")}</Button>} />;
}


export function MutationDialog({ title, onClose, onSave, t }: {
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
    <CommonModal open title={title} confirmText={t("board.delete")} cancelText={t("board.cancel")}
      confirmDisabled={busy} cancelDisabled={busy} closeOnBackdropClick={false} keepRegisteredOnBack
      onConfirm={() => void save()} onCancel={dismiss}>
      {busy && <Loading t={t} />}
      {failure && <Alert className="mt-2" type="error" title={t("board.saveError")} />}
    </CommonModal>
  );
}

export function NicknameRequired({ locale, t }: { locale: string; t: TFunction }) {
  return <Alert className="mt-3" type="warning" title={t("board.nickname.required")}
    description={<Link className="text-primary underline" href={`${boardPath(locale)}/nickname`}>{t("board.nickname.title")}</Link>} />;
}
