import type { ReactNode } from "react";
import BoardTabs from "@/domain/board/BoardTabs";
import { BoardThemeScope } from "@/domain/board/BoardThemeScope";
import { readBoardTabs } from "@/domain/board/api/boardServer";
import { isBoardCode } from "@/domain/board/boardRoutes";
import "./board.css";

export default async function BoardLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const tabs = await readBoardTabs();
  return <BoardThemeScope><BoardTabs locale={locale} boards={tabs.data?.filter((board) => isBoardCode(board.boardCode))} status={tabs.status} />{children}</BoardThemeScope>;
}
