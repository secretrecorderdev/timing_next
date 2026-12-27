"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "@/shared/store/useAuthStore";
import CommonModalClient from "@/shared/ui/components/common/CommonModalClient";
import { getBoardNickname, getNicknameScope } from "../../api/nicknameApi";
import BoardNicknameChooserClient from "./form/BoardNicknameChooserClient";

export default function GoogleNicknameOfferClient({ locale }: { locale: string }) {
  const scope = useAuthStore((state) => state.pendingGoogleNickname ? getNicknameScope(state) : null);
  const version = useAuthStore((state) => state.sessionVersion);
  return scope ? <Offer key={scope} scope={scope} version={version} locale={locale} /> : null;
}

function Offer({ scope, version, locale }: { scope: string; version: number; locale: string }) {
  const { t } = useTranslation(undefined, { lng: locale });
  const finish = useAuthStore((state) => state.finishGoogleNickname);
  const profile = useQuery({
    queryKey: ["google-nickname-offer", scope],
    queryFn: ({ signal }) => getBoardNickname(scope, signal),
    retry: false, gcTime: 0, staleTime: Infinity, networkMode: "always",
  });
  const skip = profile.isError || Boolean(profile.data?.nickname);
  useEffect(() => {
    if (skip) finish(version);
  }, [finish, skip, version]);

  if (skip || !profile.data) return null;
  const dismiss = () => finish(version);
  return (
    <CommonModalClient open title={t("board.nickname.title")} hideConfirmButton hideCancelButton
      closeOnBackdropClick={false} keepRegisteredOnBack onBack={() => {}}>
      <BoardNicknameChooserClient scope={scope} profile={profile.data} t={t} onLater={dismiss} onSaved={dismiss} />
    </CommonModalClient>
  );
}
