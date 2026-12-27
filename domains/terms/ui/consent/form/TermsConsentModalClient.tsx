"use client";

import { Alert, Button, Checkbox, Spin } from "antd";
import { useTranslation } from "react-i18next";
import type { TermsDocument } from "../../../api/termsApi";
import CommonModalClient from "@/shared/ui/components/common/CommonModalClient";

export function termsChoiceKey({ termsId, termsVersion }: TermsDocument) {
  return JSON.stringify([termsId, termsVersion]);
}

export function isTermChecked(doc: TermsDocument, choices: Record<string, boolean>) {
  return choices[termsChoiceKey(doc)] ?? false;
}

interface Props {
  locale: string;
  terms?: TermsDocument[];
  choices: Record<string, boolean>;
  detail?: TermsDocument;
  loading?: boolean;
  loadError?: boolean;
  saving?: boolean;
  notice?: "changed" | "saveError";
  onChange?: (doc: TermsDocument, checked: boolean) => void;
  onView?: (doc: TermsDocument) => void;
  onCloseDetail?: () => void;
  onRetry?: () => void;
  onSave?: () => void;
  onLogout: () => void;
}

export default function TermsConsentModalClient({
  locale, terms, choices, detail, loading, loadError, saving, notice,
  onChange, onView, onCloseDetail, onRetry, onSave, onLogout,
}: Props) {
  const { t } = useTranslation(undefined, { lng: locale });
  const busy = loading || saving;
  const canContinue = terms?.some((doc) => doc.required)
    && terms.every((doc) => !doc.required || isTermChecked(doc, choices));

  return (
    <CommonModalClient
      open
      title={detail?.title ?? t("termsConsent.title")}
      closeOnBackdropClick={false}
      keepRegisteredOnBack
      onBack={() => { if (detail) onCloseDetail?.(); }}
      cancelText={detail ? t("termsConsent.close") : t("termsConsent.logout")}
      onCancel={detail ? onCloseDetail : onLogout}
      cancelDisabled={saving}
      hideConfirmButton={!!detail || (!loadError && !terms)}
      confirmText={loadError ? t("termsConsent.retry") : t("termsConsent.continue")}
      onConfirm={loadError ? onRetry : onSave}
      confirmDisabled={busy || (!loadError && !canContinue)}
    >
      {detail ? (
        <div className="whitespace-pre-wrap break-words">{detail.content}</div>
      ) : (
        <div className="space-y-3">
          {loading && <div role="status" className="flex items-center gap-2"><Spin size="small" />{t("termsConsent.loading")}</div>}
          {loadError && <Alert type="error" showIcon title={t("termsConsent.loadError")} />}
          {notice === "changed" && <Alert type="warning" showIcon title={t("termsConsent.changed")} />}
          {notice === "saveError" && <Alert type="error" showIcon title={t("termsConsent.saveError")} />}
          {terms && (
            <>
              <p>{t("termsConsent.description")}</p>
              <Button block disabled={busy || terms.every((doc) => isTermChecked(doc, choices))}
                onClick={() => terms.forEach((doc) => onChange?.(doc, true))}>
                {t("termsConsent.agreeAll")}
              </Button>
              <ul className="space-y-2">
                {terms.map((doc) => (
                  <li key={termsChoiceKey(doc)} className="flex items-start justify-between gap-2">
                    <Checkbox checked={isTermChecked(doc, choices)} disabled={busy} onChange={(event) => onChange?.(doc, event.target.checked)}>
                      {doc.required ? t("termsConsent.required") : t("termsConsent.optional")} {doc.title}
                    </Checkbox>
                    <Button type="link" size="small" disabled={busy} onClick={() => onView?.(doc)}
                      aria-label={t("termsConsent.viewDocument", { title: doc.title })}>
                      {t("termsConsent.view")}
                    </Button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {saving && <div role="status" className="flex items-center gap-2"><Spin size="small" />{t("termsConsent.saving")}</div>}
        </div>
      )}
    </CommonModalClient>
  );
}
