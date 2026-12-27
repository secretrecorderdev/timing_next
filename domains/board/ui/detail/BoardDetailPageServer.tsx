import "server-only";

import { notFound } from "next/navigation";
import { BoardDetailPageClient } from "@/domains/board/ui/detail/BoardDetailPageClient";
import { readBoardDetail, readBoardComments, readBoardTabs } from "@/domains/board/api/boardServer";
import { isCategoryCode, parsePostId } from "@/domains/board/utils/boardRoutes";

export default async function BoardDetailPageServer({ params }: { params: Promise<{ locale: string; boardCode: string; postId: string }> }) {
  const { locale, boardCode, postId } = await params;
  const id = parsePostId(postId);
  if (!isCategoryCode(boardCode) || id === null) notFound();
  const [initial, initialComments, tabs] = await Promise.all([readBoardDetail(boardCode, id), readBoardComments(boardCode, id), readBoardTabs()]);
  return <BoardDetailPageClient locale={locale} code={boardCode} id={id} initial={initial} initialComments={initialComments}
    boardName={tabs.data?.find((board) => board.boardCode === boardCode)?.boardName} />;
}
