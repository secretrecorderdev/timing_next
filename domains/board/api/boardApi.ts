import type { BoardCode } from "../utils/boardRoutes";
import { apiRequest, type ApiRequestOptions } from "@/shared/api/axiosRequest";
import type { ContentFormat } from "../utils/boardContent";
import type { Board, BoardComment, PostDetail, PostDraft, PostPage } from "../types/boardDto";
import { BOARD_API_ROOT, BOARD_PAGE_SIZE, boardCommentsPath, boardPostPath, boardPostsPath } from "./boardEndpoints";

async function request<T>(path: string, options: ApiRequestOptions): Promise<T> {
  const response = await apiRequest<{ code: string; data: T }>(path, options);
  if (response?.code !== "SUCCESS") throw new Error(`Board request failed: ${response?.code}`);
  return response.data;
}

export function getBoards(signal?: AbortSignal) {
  return request<Board[]>(BOARD_API_ROOT, { method: "GET", signal });
}

export async function getRecentPublicPostCount(since: number | null, signal?: AbortSignal) {
  const { count } = await request<{ count: number }>(`${BOARD_API_ROOT}/recent-post-count`, {
    method: "GET", skipBearer: true, signal, params: since === null ? undefined : { since },
  });
  if (!Number.isSafeInteger(count) || count < 0) throw new Error("Invalid recent post count");
  return count;
}

export function getPosts(code: BoardCode, page: number, signal?: AbortSignal, publicOnly = false) {
  return request<PostPage>(boardPostsPath(code), { method: "GET", params: { page, size: BOARD_PAGE_SIZE }, signal, ...(publicOnly && { skipBearer: true }) });
}

export function getPost(code: BoardCode, id: number, signal?: AbortSignal, publicOnly = false) {
  return request<PostDetail>(boardPostPath(code, id), { method: "GET", signal, ...(publicOnly && { skipBearer: true }) });
}

export function createPost(code: BoardCode, body: PostDraft) {
  return request<{ postId: number }>(boardPostsPath(code), { method: "POST", body });
}

export function updatePost(code: BoardCode, id: number, body: PostDraft) {
  return request<unknown>(boardPostPath(code, id), { method: "PATCH", body });
}

export function deletePost(code: BoardCode, id: number) {
  return request<unknown>(boardPostPath(code, id), { method: "DELETE" });
}

export function recordView(code: BoardCode, id: number, guestId?: string, signal?: AbortSignal) {
  return request<{ viewCount: number }>(`${boardPostPath(code, id)}/view`, {
    method: "POST", headers: guestId ? { "X-Guest-Id": guestId } : undefined, signal, ...(guestId && { skipBearer: true }),
  });
}

export function setLiked(code: BoardCode, id: number, liked: boolean) {
  return request<{ likeCount: number; liked: boolean }>(`${boardPostPath(code, id)}/like`, { method: liked ? "PUT" : "DELETE" });
}

export function getComments(code: BoardCode, id: number, signal?: AbortSignal, publicOnly = false) {
  return request<BoardComment[]>(boardCommentsPath(code, id), { method: "GET", signal, ...(publicOnly && { skipBearer: true }) });
}

export function createComment(code: BoardCode, id: number, content: string, parentCommentId: number | null, contentFormat?: ContentFormat) {
  return request<unknown>(boardCommentsPath(code, id), { method: "POST", body: { content, parentCommentId, ...(contentFormat && { contentFormat }) } });
}

export function updateComment(code: BoardCode, id: number, commentId: number, content: string, contentFormat?: ContentFormat) {
  return request<unknown>(`${boardCommentsPath(code, id)}/${commentId}`, { method: "PATCH", body: { content, ...(contentFormat && { contentFormat }) } });
}

export function deleteComment(code: BoardCode, id: number, commentId: number) {
  return request<unknown>(`${boardCommentsPath(code, id)}/${commentId}`, { method: "DELETE" });
}
