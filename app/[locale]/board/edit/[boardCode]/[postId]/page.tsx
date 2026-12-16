import { notFound } from "next/navigation";
import BoardPostEditor from "@/domain/board/BoardPostEditor";
import { readBoardTabs } from "@/domain/board/api/boardServer";
import { isCategoryCode, parsePostId } from "@/domain/board/boardRoutes";

export default async function EditPage({ params }: { params: Promise<{ locale: string; boardCode: string; postId: string }> }) {
  const { locale, boardCode, postId } = await params;
  const id = parsePostId(postId);
  if (!isCategoryCode(boardCode) || id === null) notFound();
  const tabs = await readBoardTabs();
  return <BoardPostEditor locale={locale} code={boardCode} id={id} boardName={tabs.data?.find((board) => board.boardCode === boardCode)?.boardName} />;
}
