import { notFound } from "next/navigation";
import { BoardDetailPage } from "@/domain/board/BoardDetailPage";
import { readBoardDetail, readBoardComments, readBoardTabs } from "@/domain/board/api/boardServer";
import { isCategoryCode, parsePostId } from "@/domain/board/boardRoutes";

export default async function DetailPage({ params }: { params: Promise<{ locale: string; boardCode: string; postId: string }> }) {
  const { locale, boardCode, postId } = await params;
  const id = parsePostId(postId);
  if (!isCategoryCode(boardCode) || id === null) notFound();
  const [initial, initialComments, tabs] = await Promise.all([readBoardDetail(boardCode, id), readBoardComments(boardCode, id), readBoardTabs()]);
  return <BoardDetailPage locale={locale} code={boardCode} id={id} initial={initial} initialComments={initialComments}
    boardName={tabs.data?.find((board) => board.boardCode === boardCode)?.boardName} />;
}
