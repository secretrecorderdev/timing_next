import "server-only";

import { notFound } from "next/navigation";
import BoardPostEditorClient from "@/domains/board/ui/editor/form/BoardPostEditorClient";
import { readBoardTabs } from "@/domains/board/api/boardServer";
import { isCategoryCode, parsePostId } from "@/domains/board/utils/boardRoutes";

export default async function BoardEditPageServer({ params }: { params: Promise<{ locale: string; boardCode: string; postId: string }> }) {
  const { locale, boardCode, postId } = await params;
  const id = parsePostId(postId);
  if (!isCategoryCode(boardCode) || id === null) notFound();
  const tabs = await readBoardTabs();
  return <BoardPostEditorClient locale={locale} code={boardCode} id={id} boardName={tabs.data?.find((board) => board.boardCode === boardCode)?.boardName} />;
}
