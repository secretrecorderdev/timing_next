import type { BoardCode } from "../boardRoutes";
import "server-only";
import { cache } from "react";
import type { Board, BoardComment, PostDetail, PostPage } from "./boardApi";

export type PublicBoardRead<T> = { data: T; status?: never } | { data?: never; status: number };

const serverRead = async <T>(path: string): Promise<PublicBoardRead<T>> => {
  const base = process.env.TIMING_NODE_API_BASE_URL ?? "http://127.0.0.1:8082";
  try {
    // The browser owns the bearer token. This read never forwards identity or records a view.
    const response = await fetch(`${base.replace(/\/+$/, "")}${path}`, {
      method: "GET", cache: "no-store", credentials: "omit", redirect: "error", signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return { status: response.status };
    const envelope = await response.json();
    if (envelope?.code !== "SUCCESS" || envelope.data == null) return { status: 502 };
    return { data: envelope.data as T };
  } catch {
    return { status: 503 };
  }
};

const posts = (code: BoardCode) => `/boards/${encodeURIComponent(code)}/posts`;
export const readBoardTabs = cache(() => serverRead<Board[]>("/boards"));
export const readBoardFirstPage = (code: BoardCode) => serverRead<PostPage>(`${posts(code)}?page=0&size=20`);
export const readBoardDetail = (code: BoardCode, id: number) => serverRead<PostDetail>(`${posts(code)}/${id}`);
export const readBoardComments = (code: BoardCode, id: number) => serverRead<BoardComment[]>(`${posts(code)}/${id}/comments`);
