import "server-only";

import { notFound } from "next/navigation";
import BoardListPageClient from "@/domains/board/ui/list/BoardListPageClient";
import { readBoardFirstPage, readBoardTabs } from "@/domains/board/api/boardServer";
import { isBoardCode } from "@/domains/board/utils/boardRoutes";

export default async function BoardListPageServer({ params }: { params: Promise<{ locale: string; boardCode: string }> }) {
  const { locale, boardCode } = await params;
  if (!isBoardCode(boardCode)) notFound();
  const [tabs, initial] = await Promise.all([readBoardTabs(), readBoardFirstPage(boardCode)]);
  return <BoardListPageClient locale={locale} code={boardCode} board={tabs.data?.find((board) => board.boardCode === boardCode)} initial={initial} />;
}
