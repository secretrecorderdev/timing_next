import type { ContentFormat } from "../utils/boardContent";
import type { BoardCode, CategoryCode } from "../utils/boardRoutes";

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
  updatedAt?: string;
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

export type PublicBoardRead<T> = { data: T; status?: never } | { data?: never; status: number };
