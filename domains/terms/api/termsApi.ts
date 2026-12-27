import { apiRequest } from "@/shared/api/axiosRequest";
import { useAuthStore } from "@/shared/store/useAuthStore";

export interface TermsDocument {
  termsId: number;
  termsType: string;
  termsVersion: string;
  title: string;
  content: string;
  required: boolean;
  agreed: boolean;
}

interface TermsStatus {
  requiredTermsAgreed: boolean;
  terms: TermsDocument[];
}

export interface TermsConsentRequest {
  channel: "WEB" | "APP";
  items: Pick<TermsDocument, "termsId" | "termsVersion" | "agreed">[];
}

export function getTermsSessionKey({ status, user, sessionVersion }: ReturnType<typeof useAuthStore.getState>) {
  return status === "authenticated" && user ? JSON.stringify([user.userId, user.userUuid, sessionVersion]) : null;
}

function isDocument(item: unknown): item is TermsDocument {
  if (!item || typeof item !== "object") return false;
  const doc = item as Partial<TermsDocument>;
  return typeof doc.termsId === "number" && Number.isSafeInteger(doc.termsId) && doc.termsId > 0
    && typeof doc.termsType === "string" && Boolean(doc.termsType.trim())
    && typeof doc.termsVersion === "string" && Boolean(doc.termsVersion.trim())
    && typeof doc.title === "string" && Boolean(doc.title.trim())
    && typeof doc.content === "string" && Boolean(doc.content.trim())
    && typeof doc.required === "boolean" && typeof doc.agreed === "boolean";
}

function readStatus(response: { code: string; data?: Partial<TermsStatus> } | null): TermsStatus {
  const data = response?.data;
  if (response?.code !== "SUCCESS" || typeof data?.requiredTermsAgreed !== "boolean"
    || !Array.isArray(data.terms) || !data.terms.every(isDocument)) {
    throw new Error("Invalid terms consent response");
  }
  const { terms, requiredTermsAgreed } = data;
  const required = terms.filter((doc) => doc.required);
  if (new Set(terms.map((doc) => doc.termsType)).size !== terms.length
    || new Set(terms.map((doc) => doc.termsId)).size !== terms.length
    || !["TERMS_OF_SERVICE", "PRIVACY_POLICY"].every((type) => required.some((doc) => doc.termsType === type))
    || requiredTermsAgreed !== required.every((doc) => doc.agreed)) {
    throw new Error("Invalid terms consent response");
  }
  return { terms, requiredTermsAgreed };
}

async function requestStatus(scope: string, body?: TermsConsentRequest, signal?: AbortSignal) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const verifyScope = (session: ReturnType<typeof useAuthStore.getState>) => {
    if (getTermsSessionKey(session) !== scope) abort();
  };
  // Cancel immediately on an identity change, even before React commits a new gate.
  const unsubscribe = useAuthStore.subscribe(verifyScope);
  signal?.addEventListener("abort", abort);
  try {
    verifyScope(useAuthStore.getState());
    if (signal?.aborted) abort();
    if (controller.signal.aborted) throw new Error("Terms request cancelled");
    const response = await apiRequest<{ code: string; data?: Partial<TermsStatus> } | null, TermsConsentRequest>(
      body ? "/terms/consent" : "/terms/consent-status",
      { method: body ? "POST" : "GET", body, signal: controller.signal, timeout: 10_000 },
    );
    if (controller.signal.aborted) throw new Error("Terms request cancelled");
    return readStatus(response);
  } finally {
    unsubscribe();
    signal?.removeEventListener("abort", abort);
  }
}

export function getTermsConsentStatus(scope: string, signal?: AbortSignal) {
  return requestStatus(scope, undefined, signal);
}

export function saveTermsConsent(scope: string, body: TermsConsentRequest, signal?: AbortSignal) {
  return requestStatus(scope, body, signal);
}
