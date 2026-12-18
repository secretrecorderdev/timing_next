import type { BoardCode, CategoryCode } from "../boardRoutes";
import { apiRequest, type ApiRequestOptions } from "@/shared/api/axiosRequest";
import type { ContentFormat } from "../boardContent";

export interface Board {
  boardCode: BoardCode;
  boardName: string;
  description: string | null;
}

export interface PostSummary {
  masked: boolean;
  boardCode: CategoryCode;
  boardName: string;
  postId: number;
  title: string;
  contentPreview: string;
  contentFormat?: ContentFormat;
  updatedAt?: string;
  authorNickname: string | null;
  createdAt: string;
  recent?: boolean;
  commentCount: number;
  viewCount: number;
  likeCount: number;
  secret: boolean;
  notice: boolean;
}

export interface PostPage {
  items: PostSummary[];
  hasNext: boolean;
  canWrite: boolean;
  canPin: boolean;
}

export interface PostDetail extends Omit<PostSummary, "boardCode" | "boardName" | "masked"> {
  content: string;
  canEdit: boolean;
  liked: boolean;
  canInteract: boolean;
}

export interface PostDraft {
  title: string;
  content: string;
  contentFormat?: ContentFormat;
  secret: boolean;
  notice: boolean;
}

export interface BoardComment {
  commentId: number;
  parentCommentId: number | null;
  contentFormat?: ContentFormat;
  updatedAt?: string;
  authorNickname: string | null;
  content: string | null;
  createdAt: string;
  canEdit: boolean;
  deleted: boolean;
}

async function request<T>(path: string, options: ApiRequestOptions): Promise<T> {
  const response = await apiRequest<{ code: string; data: T }>(path, options);
  if (response?.code !== "SUCCESS") throw new Error(`Board request failed: ${response?.code}`);
  return response.data;
}

const posts = (code: BoardCode) => `/boards/${encodeURIComponent(code)}/posts`;
const post = (code: BoardCode, id: number) => `${posts(code)}/${id}`;
const comments = (code: BoardCode, id: number) => `${post(code, id)}/comments`;

export function getBoards(signal?: AbortSignal) {
  return request<Board[]>("/boards", { method: "GET", signal });
}

export async function getRecentPublicPostCount(since: number | null, signal?: AbortSignal) {
  const { count } = await request<{ count: number }>("/boards/recent-post-count", {
    method: "GET", skipBearer: true, signal, params: since === null ? undefined : { since },
  });
  if (!Number.isSafeInteger(count) || count < 0) throw new Error("Invalid recent post count");
  return count;
}

export function getPosts(code: BoardCode, page: number, signal?: AbortSignal, publicOnly = false) {
  return request<PostPage>(posts(code), { method: "GET", params: { page, size: 20 }, signal, ...(publicOnly && { skipBearer: true }) });
}

export function getPost(code: BoardCode, id: number, signal?: AbortSignal, publicOnly = false) {
  return request<PostDetail>(post(code, id), { method: "GET", signal, ...(publicOnly && { skipBearer: true }) });
}

export function createPost(code: BoardCode, body: PostDraft) {
  return request<{ postId: number }>(posts(code), { method: "POST", body });
}

export function updatePost(code: BoardCode, id: number, body: PostDraft) {
  return request<unknown>(post(code, id), { method: "PATCH", body });
}

export function deletePost(code: BoardCode, id: number) {
  return request<unknown>(post(code, id), { method: "DELETE" });
}

export function recordView(code: BoardCode, id: number, guestId?: string, signal?: AbortSignal) {
  return request<{ viewCount: number }>(`${post(code, id)}/view`, {
    method: "POST", headers: guestId ? { "X-Guest-Id": guestId } : undefined, signal, ...(guestId && { skipBearer: true }),
  });
}

export function setLiked(code: BoardCode, id: number, liked: boolean) {
  return request<{ likeCount: number; liked: boolean }>(`${post(code, id)}/like`, { method: liked ? "PUT" : "DELETE" });
}

export function getComments(code: BoardCode, id: number, signal?: AbortSignal, publicOnly = false) {
  return request<BoardComment[]>(comments(code, id), { method: "GET", signal, ...(publicOnly && { skipBearer: true }) });
}

export function createComment(code: BoardCode, id: number, content: string, parentCommentId: number | null, contentFormat?: ContentFormat) {
  return request<unknown>(comments(code, id), { method: "POST", body: { content, parentCommentId, ...(contentFormat && { contentFormat }) } });
}

export function updateComment(code: BoardCode, id: number, commentId: number, content: string, contentFormat?: ContentFormat) {
  return request<unknown>(`${comments(code, id)}/${commentId}`, { method: "PATCH", body: { content, ...(contentFormat && { contentFormat }) } });
}

export function deleteComment(code: BoardCode, id: number, commentId: number) {
  return request<unknown>(`${comments(code, id)}/${commentId}`, { method: "DELETE" });
}
