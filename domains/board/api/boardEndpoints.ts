import type { BoardCode } from "../utils/boardRoutes";

export const BOARD_API_ROOT = "/boards";
export const BOARD_PAGE_SIZE = 20;

export const boardPostsPath = (code: BoardCode) => `${BOARD_API_ROOT}/${encodeURIComponent(code)}/posts`;
export const boardPostPath = (code: BoardCode, id: number) => `${boardPostsPath(code)}/${id}`;
export const boardCommentsPath = (code: BoardCode, id: number) => `${boardPostPath(code, id)}/comments`;
