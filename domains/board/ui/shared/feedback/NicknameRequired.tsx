import { Alert } from "antd";
import Link from "next/link";
import type { TFunction } from "i18next";
import { boardPath } from "@/domains/board/utils/boardRoutes";

export function NicknameRequired({ locale, t }: { locale: string; t: TFunction }) {
  return <Alert className="mt-3" type="warning" title={t("board.nickname.required")}
    description={<Link className="text-primary underline" href={`${boardPath(locale)}/nickname`}>{t("board.nickname.title")}</Link>} />;
}
