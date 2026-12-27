"use client";

import { useState } from "react";
import Link from "next/link";
import { Alert, Card } from "antd";
import { useQuery } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import "@/shared/i18n/config";
import { useAuthStore } from "@/shared/store/useAuthStore";
import { Loading } from "../shared/feedback/Loading";
import { LoadErrorClient } from "../shared/feedback/LoadErrorClient";
import BoardNicknameChooserClient from "./form/BoardNicknameChooserClient";
import { getBoardNickname, getNicknameScope } from "../../api/nicknameApi";

export default function BoardNicknameSettingsClient({ locale }: { locale: string }) {
  const { t } = useTranslation(undefined, { lng: locale });
  const scope = useAuthStore(getNicknameScope);
  const status = useAuthStore((state) => state.status);
  return (
    <main className="mx-auto max-w-md">
      <h1 className="mb-3 text-xl font-semibold">{t("board.nickname.title")}</h1>
      <Card>
        {scope ? <Settings key={scope} scope={scope} t={t} /> : status === "checking" || status === "signingOut" ? (
          <Loading t={t} />
        ) : <p>{t("board.signIn")}</p>}
      </Card>
      <Link className="mt-3 inline-block text-blue-700 underline" href={`/${locale}/board`}>{t("board.nickname.back")}</Link>
    </main>
  );
}

function Settings({ scope, t }: { scope: string; t: TFunction }) {
  const [saved, setSaved] = useState(false);
  const profile = useQuery({
    queryKey: ["board-nickname-settings", scope],
    queryFn: ({ signal }) => getBoardNickname(scope, signal),
    retry: false, staleTime: Infinity, gcTime: 0, networkMode: "always",
  });
  if (profile.isPending) return <Loading t={t} />;
  if (profile.isError) return <LoadErrorClient t={t} error={profile.error} retry={() => void profile.refetch()} />;
  return (
    <div className="grid gap-3">
      {!saved ? <BoardNicknameChooserClient scope={scope} profile={profile.data} t={t} onSaved={() => setSaved(true)} /> : (
        <Alert type="success" title={t("board.nickname.saved")} />
      )}
    </div>
  );
}
