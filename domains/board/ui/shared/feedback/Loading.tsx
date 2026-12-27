import type { TFunction } from "i18next";

export function Loading({ t }: { t: TFunction }) {
  return <div role="status" className="py-4 text-sm text-gray-600">{t("board.loading")}</div>;
}
