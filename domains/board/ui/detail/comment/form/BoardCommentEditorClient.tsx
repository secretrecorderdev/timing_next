"use client";

import { Alert, Button } from "antd";
import { useRef, useState } from "react";
import type { TFunction } from "i18next";
import { BoardRichEditorClient } from "../../../shared/editor/BoardRichEditorClient";
import { boardPreview, sanitizeBoardHtml } from "../../../../utils/boardContent";

export function BoardCommentEditorClient({ t, title, initial, onCancel, onSave }: {
  t: TFunction; title: string; initial?: string; onCancel: () => void; onSave: (content: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState({ html: "", valid: false });
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function save() {
    if (pending.current || !draft.valid) return;
    const content = sanitizeBoardHtml(draft.html, "comment");
    if (!boardPreview(content, "HTML") && !/<img\b/.test(content)) { setFailed(true); return; }
    pending.current = true;
    setBusy(true);
    setFailed(false);
    try { await onSave(content); onCancel(); }
    catch { setFailed(true); }
    finally { pending.current = false; setBusy(false); }
  }
  return <section className="mt-2 space-y-2" aria-label={title}>
    <BoardRichEditorClient t={t} initial={initial} kind="comment" disabled={busy} onChange={(html, valid) => setDraft({ html, valid })} />
    {failed && <Alert type="error" title={t("board.saveError")} />}
    <div className="flex flex-wrap justify-end gap-2">
      <Button disabled={busy} onClick={onCancel}>{t("board.cancel")}</Button>
      <Button type="primary" disabled={!draft.valid} loading={busy} onClick={() => void save()}>{t("board.save")}</Button>
    </div>
  </section>;
}
