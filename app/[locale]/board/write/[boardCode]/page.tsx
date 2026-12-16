import { notFound } from "next/navigation";
import BoardPostEditor from "@/domain/board/BoardPostEditor";
import { readBoardTabs } from "@/domain/board/api/boardServer";
import { isCategoryCode } from "@/domain/board/boardRoutes";

export default async function WritePage({ params }: { params: Promise<{ locale: string; boardCode: string }> }) {
  const { locale, boardCode } = await params;
  if (!isCategoryCode(boardCode)) notFound();
  const tabs = await readBoardTabs();
  return <BoardPostEditor locale={locale} code={boardCode} boardName={tabs.data?.find((board) => board.boardCode === boardCode)?.boardName} />;
}
