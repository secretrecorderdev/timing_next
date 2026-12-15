import { useRef, useState, type ReactNode } from "react";
import { Alert, Button, Checkbox, Input } from "antd";
import type { TFunction } from "i18next";
import CommonModal from "@/shared/ui/components/common/CommonModal";
import type { PostDraft } from "./api/boardApi";

export function Loading({ t }: { t: TFunction }) {
  return <div role="status" className="py-4 text-sm text-gray-600">{t("board.loading")}</div>;
}

export function LoadError({ error, retry, t }: { error: unknown; retry: () => void; t: TFunction }) {
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  return <Alert type="error" title={t(status === 403 || status === 404 ? "board.accessError" : "board.loadError")}
    action={<Button size="small" onClick={retry}>{t("board.retry")}</Button>} />;
}


export function MutationDialog({ title, disabled, destroy, onClose, onSave, renderSaveError, t, children }: {
  title: string;
  disabled?: boolean;
  destroy?: boolean;
  onClose: () => void;
  onSave: () => Promise<unknown>;
  renderSaveError?: (error: unknown) => ReactNode;
  t: TFunction;
  children?: ReactNode;
}) {
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ error: unknown }>();
  const dismiss = () => { if (!pending.current) onClose(); };
  async function save() {
    if (pending.current || disabled) return;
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
    <CommonModal open title={title} confirmText={t(destroy ? "board.delete" : "board.save")} cancelText={t("board.cancel")}
      confirmDisabled={busy || disabled} cancelDisabled={busy} closeOnBackdropClick={false} keepRegisteredOnBack
      onConfirm={() => void save()} onCancel={dismiss}>
      <fieldset disabled={busy} className="grid min-w-0 gap-3">{children}</fieldset>
      {busy && <Loading t={t} />}
      {failure && (renderSaveError?.(failure.error) ?? <Alert className="mt-2" type="error" title={t("board.saveError")} />)}
    </CommonModal>
  );
}

export function PostForm({ post, canPin, onClose, onSave, renderSaveError, t }: {
  post?: PostDraft;
  canPin: boolean;
  onClose: () => void;
  onSave: (post: PostDraft) => Promise<unknown>;
  renderSaveError?: (error: unknown) => ReactNode;
  t: TFunction;
}) {
  const [draft, setDraft] = useState<PostDraft>(() => post ?? { title: "", content: "", secret: false, notice: false });
  const title = draft.title.trim();
  return (
    <MutationDialog t={t} title={t(post ? "board.editPost" : "board.newPost")} disabled={!title || !draft.content.trim()}
      onClose={onClose} onSave={() => onSave({ ...draft, title })} renderSaveError={renderSaveError}>
      <label className="grid gap-1">{t("board.postTitle")}
        <Input value={draft.title} maxLength={200} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
      </label>
      <label className="grid gap-1">{t("board.content")}
        <Input.TextArea rows={6} value={draft.content} onChange={(e) => setDraft({ ...draft, content: e.target.value })} />
      </label>
      <Checkbox checked={draft.secret} onChange={(e) => setDraft({ ...draft, secret: e.target.checked })}>{t("board.secret")}</Checkbox>
      {canPin && <Checkbox checked={draft.notice} onChange={(e) => setDraft({ ...draft, notice: e.target.checked })}>{t("board.pin")}</Checkbox>}
    </MutationDialog>
  );
}

export function CommentForm({ title, initial = "", onClose, onSave, t }: {
  title: string;
  initial?: string;
  onClose: () => void;
  onSave: (content: string) => Promise<unknown>;
  t: TFunction;
}) {
  const [content, setContent] = useState(initial);
  return (
    <MutationDialog t={t} title={title} disabled={!content.trim()} onClose={onClose} onSave={() => onSave(content)}>
      <label className="grid gap-1">{t("board.content")}
        <Input.TextArea rows={4} value={content} onChange={(e) => setContent(e.target.value)} />
      </label>
    </MutationDialog>
  );
}
