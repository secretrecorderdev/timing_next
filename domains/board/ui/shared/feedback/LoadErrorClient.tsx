import { Alert, Button } from "antd";
import type { TFunction } from "i18next";

export function LoadErrorClient({ error, retry, t }: { error: unknown; retry: () => void; t: TFunction }) {
  const failure = error as { status?: number; response?: { status?: number } } | null;
  const status = failure?.status ?? failure?.response?.status;
  return <Alert type="error" title={t(status === 403 || status === 404 ? "board.accessError" : "board.loadError")}
    action={<Button size="small" onClick={retry}>{t("board.retry")}</Button>} />;
}
