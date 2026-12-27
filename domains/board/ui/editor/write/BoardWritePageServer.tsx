import "server-only";

import { notFound } from "next/navigation";
import BoardPostEditorClient from "@/domains/board/ui/editor/form/BoardPostEditorClient";
import { readBoardTabs } from "@/domains/board/api/boardServer";
import { isCategoryCode } from "@/domains/board/utils/boardRoutes";

export default async function BoardWritePageServer({ params }: { params: Promise<{ locale: string; boardCode: string }> }) {
  const { locale, boardCode } = await params;
  if (!isCategoryCode(boardCode)) notFound();
  const tabs = await readBoardTabs();
  return <BoardPostEditorClient locale={locale} code={boardCode} boardName={tabs.data?.find((board) => board.boardCode === boardCode)?.boardName} />;
}
