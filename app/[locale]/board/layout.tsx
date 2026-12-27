import type { ReactNode } from "react";
import BoardTabsClient from "@/domains/board/ui/layout/BoardTabsClient";
import { BoardThemeScopeClient } from "@/domains/board/ui/layout/BoardThemeScopeClient";
import { readBoardTabs } from "@/domains/board/api/boardServer";
import { isBoardCode } from "@/domains/board/utils/boardRoutes";
import "./board.css";

export default async function BoardLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const tabs = await readBoardTabs();
  return <BoardThemeScopeClient><BoardTabsClient locale={locale} boards={tabs.data?.filter((board) => isBoardCode(board.boardCode))} status={tabs.status} />{children}</BoardThemeScopeClient>;
}
