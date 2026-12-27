"use client";

import { useId, useEffect, useRef, useState } from "react";
import { Alert, Button, Input } from "antd";
import type { TFunction } from "i18next";
import { getNicknameScope, isNicknameReserved, saveBoardNickname } from "../../../api/nicknameApi";
import type { BoardNickname } from "../../../types/boardNicknameDto";
import { useAuthStore } from "@/shared/store/useAuthStore";

export default function BoardNicknameChooserClient({ scope, profile, t, onSaved, onLater }: {
  scope: string;
  profile: BoardNickname;
  t: TFunction;
  onSaved: (profile: BoardNickname) => void;
  onLater?: () => void;
}) {
  const [input, setInput] = useState(() => Array.from(profile.nickname ?? profile.suggestedNickname ?? "").slice(0, 50).join(""));
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<"reserved" | "save" | null>(null);
  const flight = useRef<AbortController | null>(null);
  const hint = useId();
  useEffect(() => () => flight.current?.abort(), []);

  async function save() {
    if (flight.current || !input.trim() || getNicknameScope(useAuthStore.getState()) !== scope) return;
    const controller = new AbortController();
    flight.current = controller;
    setSaving(true);
    setFailure(null);
    try {
      const result = await saveBoardNickname(scope, input, controller.signal);
      if (!controller.signal.aborted && getNicknameScope(useAuthStore.getState()) === scope) {
        setInput(result.nickname ?? "");
        onSaved(result);
      }
    } catch (error) {
      if (!controller.signal.aborted && getNicknameScope(useAuthStore.getState()) === scope) {
        setFailure(isNicknameReserved(error) ? "reserved" : "save");
      }
    } finally {
      flight.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  return (
    <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); void save(); }}>
      <p id={hint} className="text-sm text-gray-600">{t("board.nickname.description")}</p>
      <label className="grid gap-1">
        {t("board.nickname.label")}
        <Input value={input} count={{ max: 50, strategy: (value) => Array.from(value).length,
          exceedFormatter: (value) => Array.from(value).slice(0, 50).join("") }} disabled={saving} autoComplete="off" aria-describedby={hint}
          onChange={(event) => { setInput(event.target.value); setFailure(null); }} />
      </label>
      {failure && <Alert type="error" title={failure === "reserved" ? t("board.nickname.reserved") : t("board.nickname.saveError")} />}
      <div className="flex flex-wrap justify-end gap-2">
        {onLater && <Button disabled={saving} onClick={() => { if (!flight.current) onLater(); }}>{t("board.nickname.later")}</Button>}
        <Button htmlType="submit" type="primary" loading={saving} disabled={!input.trim()}>{t("board.save")}</Button>
      </div>
    </form>
  );
}
