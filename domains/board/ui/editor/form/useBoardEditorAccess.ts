"use client";

import { useQuery } from "@tanstack/react-query";
import { getPost, getPosts } from "../../../api/boardApi";
import { getBoardNickname } from "../../../api/nicknameApi";
import type { BoardCode } from "../../../utils/boardRoutes";
import type { BoardViewer } from "../../../hooks/useBoardViewer";

export function useBoardEditorAccess(code: BoardCode, id: number | undefined, viewer: BoardViewer) {
  const { authenticated, queryScope, nicknameScope } = viewer;
  const policy = useQuery({ queryKey: ["board", queryScope, code, "editor-policy"], queryFn: ({ signal }) => getPosts(code, 0, signal), enabled: authenticated, gcTime: 0, retry: false });
  const post = useQuery({ queryKey: ["board", queryScope, code, "edit", id], queryFn: ({ signal }) => getPost(code, id!, signal), enabled: authenticated && id !== undefined, gcTime: 0, retry: false });
  const nickname = useQuery({ queryKey: ["board", queryScope, code, "editor-nickname"], queryFn: ({ signal }) => getBoardNickname(nicknameScope!, signal),
    enabled: !!nicknameScope && id === undefined && policy.data?.canWrite === true, gcTime: 0, retry: false });
  return { policy, post, nickname };
}
