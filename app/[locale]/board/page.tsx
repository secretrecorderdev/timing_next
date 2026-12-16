import { redirect } from "next/navigation";
import { readBoardTabs } from "@/domain/board/api/boardServer";
import { boardPath, isBoardCode } from "@/domain/board/boardRoutes";

export default async function BoardPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const { data } = await readBoardTabs();
  const first = data?.find((board) => isBoardCode(board.boardCode));
  if (first) redirect(boardPath(locale, first.boardCode));
  return null; // The layout renders the retry or empty state.
}
