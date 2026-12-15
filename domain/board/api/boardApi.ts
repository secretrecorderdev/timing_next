import { apiRequest, type ApiRequestOptions } from "@/shared/api/axiosRequest";

export interface Board {
  boardCode: string;
  boardName: string;
  description: string | null;
}

export interface PostSummary {
  postId: number;
  title: string;
  contentPreview: string;
  authorNickname: string | null;
  createdAt: string;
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

export interface PostDetail extends PostSummary {
  content: string;
  canEdit: boolean;
  liked: boolean;
  canInteract: boolean;
}

export interface PostDraft {
  title: string;
  content: string;
  secret: boolean;
  notice: boolean;
}

export interface BoardComment {
  commentId: number;
  parentCommentId: number | null;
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

const posts = (code: string) => `/boards/${encodeURIComponent(code)}/posts`;
const post = (code: string, id: number) => `${posts(code)}/${id}`;
const comments = (code: string, id: number) => `${post(code, id)}/comments`;

export function getBoards(signal?: AbortSignal) {
  return request<Board[]>("/boards", { method: "GET", signal });
}

export function getPosts(code: string, page: number, signal?: AbortSignal) {
  return request<PostPage>(posts(code), { method: "GET", params: { page, size: 20 }, signal });
}

export function getPost(code: string, id: number, signal?: AbortSignal) {
  return request<PostDetail>(post(code, id), { method: "GET", signal });
}

export function createPost(code: string, body: PostDraft) {
  return request<{ postId: number }>(posts(code), { method: "POST", body });
}

export function updatePost(code: string, id: number, body: PostDraft) {
  return request<unknown>(post(code, id), { method: "PATCH", body });
}

export function deletePost(code: string, id: number) {
  return request<unknown>(post(code, id), { method: "DELETE" });
}

export function recordView(code: string, id: number, guestId?: string, signal?: AbortSignal) {
  return request<{ viewCount: number }>(`${post(code, id)}/view`, {
    method: "POST", headers: guestId ? { "X-Guest-Id": guestId } : undefined, signal,
  });
}

export function setLiked(code: string, id: number, liked: boolean) {
  return request<{ likeCount: number; liked: boolean }>(`${post(code, id)}/like`, { method: liked ? "PUT" : "DELETE" });
}

export function getComments(code: string, id: number, signal?: AbortSignal) {
  return request<BoardComment[]>(comments(code, id), { method: "GET", signal });
}

export function createComment(code: string, id: number, content: string, parentCommentId: number | null) {
  return request<unknown>(comments(code, id), { method: "POST", body: { content, parentCommentId } });
}

export function updateComment(code: string, id: number, commentId: number, content: string) {
  return request<unknown>(`${comments(code, id)}/${commentId}`, { method: "PATCH", body: { content } });
}

export function deleteComment(code: string, id: number, commentId: number) {
  return request<unknown>(`${comments(code, id)}/${commentId}`, { method: "DELETE" });
}
