"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import type { Board } from "../../types/boardDto";
import { boardPath, isBoardCode } from "../../utils/boardRoutes";
import { LoadErrorClient } from "../shared/feedback/LoadErrorClient";

export default function BoardTabsClient({ locale, boards, status }: { locale: string; boards?: Board[]; status?: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useTranslation(undefined, { lng: locale });
  const [, , , section, sub] = pathname.split("/");
  const code = isBoardCode(section ?? "") ? section : sub;
  if (!boards) return <LoadErrorClient t={t} error={{ status }} retry={() => router.refresh()} />;
  if (!boards.length) return <p>{t("board.noBoards")}</p>;
  return <nav aria-label={t("board.categories")} className="flex flex-wrap gap-1 border-b border-(--ant-color-border-secondary)">
    {boards.map((board) => <Link key={board.boardCode} href={boardPath(locale, board.boardCode)}
      aria-current={code === board.boardCode ? "page" : undefined}
      className="inline-flex min-h-10 items-center rounded-t px-3 text-sm font-medium text-(--ant-color-text-secondary) hover:text-primary aria-[current=page]:border-b-2 aria-[current=page]:border-primary aria-[current=page]:text-primary">
      {board.boardName}
    </Link>)}
  </nav>;
}
