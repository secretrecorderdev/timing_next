"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Button, Card, Checkbox, Input, List, Spin } from "antd";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { getTermsConsentStatus } from "@/domains/terms/api/termsApi";
import { isNicknameReserved } from "@/domains/board/api/nicknameApi";
import { useAuthStore } from "@/shared/store/useAuthStore";
import CommonModalClient from "@/shared/ui/components/common/CommonModalClient";
import AppVersionFooterClient from "./footer/AppVersionFooterClient";
import { getMyPageScope, getMyProfile, getMyAgreements, saveMyNickname, saveMyMarketing, withdrawMyAccount, type Marketing } from "../../api/myPageApi";

export default function MyPageClient({ locale }: { locale: string }) {
  const { t } = useTranslation(undefined, { lng: locale });
  const scope = useAuthStore(getMyPageScope);
  const status = useAuthStore((s) => s.status);
  return <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 py-5">
    <h1 className="text-2xl font-bold">{t("mypage.title")}</h1>
    {scope ? <Account key={scope} scope={scope} locale={locale} /> : status === "checking" || status === "signingOut" ? <Spin /> :
      <Alert type="info" title={t("mypage.loginRequired")} action={<Link href={`/${locale}/login`}>{t("board.login")}</Link>} />}
    <AppVersionFooterClient label={t("mypage.appVersion")} />
  </main>;
}

function Account({ scope, locale }: { scope: string; locale: string }) {
  const { t } = useTranslation(undefined, { lng: locale });
  const router = useRouter();
  const cache = useQueryClient();
  const profileKey = ["mypage", scope, "profile"];
  const historyKey = ["mypage", scope, "history"];
  const termsKey = ["mypage", scope, "terms"];
  const profile = useQuery({ queryKey: profileKey, queryFn: ({signal}) => getMyProfile(scope, signal), gcTime: 0, retry: false });
  const history = useQuery({ queryKey: historyKey, queryFn: ({signal}) => getMyAgreements(scope, signal), gcTime: 0, retry: false });
  const terms = useQuery({ queryKey: termsKey, queryFn: ({signal}) => getTermsConsentStatus(scope, signal), gcTime: 0, retry: false });
  const [name, setName] = useState<string>();
  const [choices, setChoices] = useState<Marketing>();
  const [reason, setReason] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState<"nickname" | "marketing" | "withdraw">();
  const [message, setMessage] = useState<{key: string; error: boolean}>();
  const data = profile.data;
  const hasMarketing = ["MARKETING_EMAIL", "MARKETING_PUSH"].every((type) => terms.data?.terms.some((x) => x.termsType === type && !x.required));
  const saved = {
    email: terms.data?.terms.find((x) => x.termsType === "MARKETING_EMAIL")?.agreed === true,
    push: terms.data?.terms.find((x) => x.termsType === "MARKETING_PUSH")?.agreed === true,
  };
  const current = choices ?? saved;
  async function run(kind: NonNullable<typeof busy>, action: () => Promise<void>) {
    if (busy) return;
    setBusy(kind);
    setMessage(undefined);
    try { await action(); if (kind !== "withdraw") setMessage({ key: "mypage.saved", error: false }); }
    catch (error) { setMessage({ key: isNicknameReserved(error) ? "mypage.nicknameReserved" : kind === "withdraw" ? "mypage.withdrawError" : "board.saveError", error: true }); }
    finally { setBusy(undefined); }
  }
  const retry = (retryFn: () => unknown) => <Alert type="error" title={t("board.loadError")} action={<Button onClick={() => void retryFn()}>{t("board.retry")}</Button>} />;

  return <>
    {message && (busy !== "withdraw" || !confirmOpen) && <Alert type={message.error ? "error" : "success"} title={t(message.key)} />}
    <Card title={t("mypage.profile")}>
      {profile.isError ? retry(profile.refetch) : !data ? <Spin /> : <>
        <dl className="mb-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 break-words">
          <dt>{t("mypage.email")}</dt><dd>{data.email ?? "—"}</dd>
          <dt>{t("mypage.provider")}</dt><dd>{data.provider.toLowerCase() === "google" ? "Google" : data.provider}</dd>
          <dt>{t("mypage.memberType")}</dt><dd>{data.memberType === "Admin" ? t("mypage.admin") : data.memberType.toLowerCase() === "user" ? t("mypage.member") : data.memberType}</dd>
          <dt>{t("mypage.joined")}</dt><dd><time dateTime={data.createdAt}>{data.createdAt.slice(0, 10)}</time></dd>
        </dl>
        <form onSubmit={(e) => { e.preventDefault(); void run("nickname", async () => {
          const next = await saveMyNickname(scope, name ?? "");
          cache.setQueryData(profileKey, next);
          useAuthStore.getState().setDisplayNickname(next.nickname);
          setName(undefined);
          void cache.invalidateQueries({ queryKey: ["board"], refetchType: "none" });
        }); }}>
          <label htmlFor="mypage-nickname">{t("mypage.nickname")}</label>
          <div className="mt-1 flex gap-2">
            <Input id="mypage-nickname" value={name ?? data.nickname ?? ""} maxLength={100} disabled={!!busy} onChange={(e) => setName(e.target.value)} />
            <Button type="primary" htmlType="submit" loading={busy === "nickname"} disabled={!!busy || !name?.trim() || name.trim() === data.nickname}>{t("board.save")}</Button>
          </div>
        </form>
      </>}
    </Card>
    <Card title={t("mypage.marketing")}>
      {terms.isError ? retry(terms.refetch) : !terms.data ? <Spin /> : !hasMarketing ? <Alert type="error" title={t("board.loadError")} /> :
        <div className="flex flex-col gap-3">
          <Checkbox checked={current.email} disabled={!!busy} onChange={(e) => setChoices({ ...current, email: e.target.checked })}>{t("mypage.marketingEmail")}</Checkbox>
          <Checkbox checked={current.push} disabled={!!busy} onChange={(e) => setChoices({ ...current, push: e.target.checked })}>{t("mypage.marketingPush")}</Checkbox>
          <Button className="self-start" type="primary" loading={busy === "marketing"} disabled={!!busy || (current.email === saved.email && current.push === saved.push)} onClick={() => void run("marketing", async () => {
            const updated = await saveMyMarketing(scope, current);
            cache.setQueryData(termsKey, updated);
            setChoices(undefined);
            await cache.invalidateQueries({ queryKey: historyKey });
          })}>{t("board.save")}</Button>
        </div>}
    </Card>
    <Card title={t("mypage.agreements")}>
      {history.isError ? retry(history.refetch) : !history.data ? <Spin /> :
        <List dataSource={history.data} rowKey="id" locale={{ emptyText: t("mypage.noAgreements") }} renderItem={(item) =>
          <List.Item><div className="flex w-full flex-wrap justify-between gap-2">
            <span>{item.title} ({item.version})</span>
            <span>{t(item.agreed ? "mypage.agreed" : "mypage.notAgreed")} · <time dateTime={item.createdAt}>{item.createdAt?.slice(0, 16).replace("T", " ")}</time></span>
          </div></List.Item>} />}
    </Card>
    <Card><Button danger disabled={!!busy} onClick={() => { setReason(""); setMessage(undefined); setConfirmOpen(true); }}>{t("mypage.withdraw")}</Button></Card>
    <CommonModalClient open={confirmOpen} title={t("mypage.withdraw")} confirmText={t("mypage.withdraw")} cancelText={t("board.cancel")}
      confirmDisabled={busy === "withdraw"} cancelDisabled={busy === "withdraw"} closeOnBackdropClick={false}
      onCancel={() => { if (busy !== "withdraw") { setConfirmOpen(false); setMessage(undefined); } }}
      onConfirm={() => void run("withdraw", async () => {
        await withdrawMyAccount(scope, reason);
        cache.removeQueries({ queryKey: ["mypage", scope] });
        cache.removeQueries({ queryKey: ["board"] });
        router.replace(`/${locale}/login`);
      })}>
      <p className="mb-3">{t("mypage.withdrawWarning")}</p>
      <label htmlFor="mypage-withdraw-reason">{t("mypage.reason")}</label>
      <Input.TextArea id="mypage-withdraw-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} rows={3} disabled={busy === "withdraw"} />
      {message?.error && <Alert className="mt-3" type="error" title={t(message.key)} />}
    </CommonModalClient>
  </>;
}
