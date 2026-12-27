"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { logoutWebSession } from "@/domains/auth/services/webAuthSession";
import { isTimingAndroidApp } from "@/shared/lib/timingAndroidBridge";
import { useAuthStore } from "@/shared/store/useAuthStore";
import { useToastStore } from "@/shared/store/useToastStore";
import { getTermsConsentStatus, getTermsSessionKey, saveTermsConsent, type TermsDocument } from "../../api/termsApi";
import TermsConsentModalClient, { isTermChecked, termsChoiceKey } from "./form/TermsConsentModalClient";

export default function TermsConsentGateClient({ children, locale }: { children: ReactNode; locale: string }) {
  const scope = useAuthStore(getTermsSessionKey);
  return scope === null ? children : (
    <SessionTermsGate key={scope} scope={scope} locale={locale}>{children}</SessionTermsGate>
  );
}

function SessionTermsGate({ children, scope, locale }: { children: ReactNode; scope: string; locale: string }) {
  const { t } = useTranslation(undefined, { lng: locale });
  const queryClient = useQueryClient();
  const queryKey = ["terms-consent", scope] as const;
  const status = useQuery({
    queryKey,
    queryFn: ({ signal }) => getTermsConsentStatus(scope, signal),
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
    refetchOnReconnect: false,
    networkMode: "always",
  });
  const [choices, setChoices] = useState<Record<string, boolean>>({});
  const [detail, setDetail] = useState<TermsDocument>();
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<"changed" | "saveError">();
  const saveFlight = useRef<AbortController | null>(null);
  useEffect(() => () => saveFlight.current?.abort(), []);

  if (status.isSuccess && !status.isFetching && status.data.requiredTermsAgreed) return children;

  const terms = status.isSuccess && !status.isFetching ? status.data.terms : undefined;
  const save = async () => {
    if (!terms || saveFlight.current) return;
    if (terms.some((doc) => doc.required && !isTermChecked(doc, choices))) return;
    // Leaving an optional item untouched must not change prior consent.
    const items = terms
      .filter((doc) => doc.required || choices[termsChoiceKey(doc)] !== undefined)
      .map((doc) => ({
        termsId: doc.termsId,
        termsVersion: doc.termsVersion,
        agreed: isTermChecked(doc, choices),
      }));

    const controller = new AbortController();
    saveFlight.current = controller;
    setSaving(true);
    setNotice(undefined);
    try {
      const saved = await saveTermsConsent(scope, { channel: isTimingAndroidApp() ? "APP" : "WEB", items }, controller.signal);
      if (!saved.requiredTermsAgreed) throw new Error("Required terms were not saved");
      if (!controller.signal.aborted) queryClient.setQueryData(queryKey, saved);
    } catch (error) {
      if (controller.signal.aborted || getTermsSessionKey(useAuthStore.getState()) !== scope) return;
      if (isAxiosError(error) && error.response?.status === 409) {
        setNotice("changed");
        // Only exact document IDs/versions can reuse their draft choices.
        await status.refetch();
      } else {
        setNotice("saveError");
      }
    } finally {
      saveFlight.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  };

  return (
    <TermsConsentModalClient
      locale={locale}
      terms={terms}
      choices={choices}
      detail={detail}
      loading={status.isPending || status.isFetching}
      loadError={status.isError && !status.isFetching}
      saving={saving}
      notice={notice}
      onChange={(doc, checked) => setChoices((current) => ({ ...current, [termsChoiceKey(doc)]: checked }))}
      onView={setDetail}
      onCloseDetail={() => setDetail(undefined)}
      onRetry={() => { void status.refetch(); }}
      onSave={() => { void save(); }}
      onLogout={() => {
        void logoutWebSession().then((revoked) => {
          if (!revoked) useToastStore.getState().showToast(t("termsConsent.logoutError"));
        });
      }}
    />
  );
}
