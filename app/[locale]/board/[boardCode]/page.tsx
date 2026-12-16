import { notFound } from "next/navigation";
import BoardList from "@/domain/board/BoardList";
import { readBoardFirstPage, readBoardTabs } from "@/domain/board/api/boardServer";
import { isBoardCode } from "@/domain/board/boardRoutes";

export default async function BoardCategoryPage({ params }: { params: Promise<{ locale: string; boardCode: string }> }) {
  const { locale, boardCode } = await params;
  if (!isBoardCode(boardCode)) notFound();
  const [tabs, initial] = await Promise.all([readBoardTabs(), readBoardFirstPage(boardCode)]);
  return <BoardList locale={locale} code={boardCode} board={tabs.data?.find((board) => board.boardCode === boardCode)} initial={initial} />;
}
