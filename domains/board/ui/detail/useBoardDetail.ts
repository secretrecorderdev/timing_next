"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createInstallationUuid, getOrCreateInstallationId } from "@/shared/lib/guestInstallation";
import { createComment, deleteComment, deletePost, getComments, getPost, recordView, setLiked, updateComment } from "../../api/boardApi";
import type { BoardCode } from "../../utils/boardRoutes";
import type { BoardComment, PostDetail, PublicBoardRead } from "../../types/boardDto";
import type { BoardViewer } from "../../hooks/useBoardViewer";

let fallbackGuestId: string | undefined;
function guestId() {
  try { return getOrCreateInstallationId(localStorage, createInstallationUuid); }
  catch { return fallbackGuestId ??= createInstallationUuid(); }
}

export function useBoardDetail(code: BoardCode, id: number, initial: PublicBoardRead<PostDetail>,
  initialComments: PublicBoardRead<BoardComment[]>, viewer: BoardViewer) {
  const { authenticated, pending, queryScope } = viewer;
  const queryClient = useQueryClient();
  const base = ["board", queryScope, code];
  const detailKey = [...base, "detail", id];
  const commentKey = [...base, "comments", id];
  const post = useQuery({ queryKey: detailKey, queryFn: ({ signal }) => getPost(code, id, signal, !authenticated), enabled: !pending,
    initialData: authenticated ? undefined : initial.data, staleTime: authenticated ? 0 : 10_000, retry: false, gcTime: 0 });
  const comments = useQuery({ queryKey: commentKey, queryFn: ({ signal }) => getComments(code, id, signal, !authenticated), enabled: !pending && post.isSuccess,
    initialData: authenticated ? undefined : initialComments.data, staleTime: authenticated ? 0 : 10_000, retry: false, gcTime: 0 });
  const [likeBusy, setLikeBusy] = useState(false);
  const [likeError, setLikeError] = useState(false);
  const likeFlight = useRef(false);
  const [viewCount, setViewCount] = useState<number>();
  const [viewError, setViewError] = useState(false);
  const sentView = useRef(false);
  const canRecord = !pending && post.isSuccess;
  useEffect(() => {
    if (!canRecord || sentView.current) return;
    const controller = new AbortController();
    // Delay one tick so development Strict Mode's setup/cleanup does not start an extra write.
    const timer = window.setTimeout(() => {
      const { signal } = controller;
      sentView.current = true;
      void recordView(code, id, authenticated ? undefined : guestId(), signal).then((view) => {
        if (signal.aborted) return;
        setViewCount(view.viewCount);
        for (const category of [code, "all"]) void queryClient.invalidateQueries({ queryKey: ["board", queryScope, category, "list"], refetchType: "none" });
      }).catch(() => { if (!signal.aborted) setViewError(true); });
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [authenticated, canRecord, code, id, queryClient, queryScope]);

  const item = post.isError ? undefined : post.data ?? initial.data;
  const shownComments = comments.isError ? undefined : comments.data ?? initialComments.data;
  const enabled = authenticated && post.isSuccess;
  const canEdit = enabled && !!item?.canEdit;
  const canInteract = enabled && !!item?.canInteract;
  const guest = !pending && !authenticated;
  const invalidate = () => Promise.all([code, "all"].map((category) => queryClient.invalidateQueries({ queryKey: ["board", queryScope, category, "list"], refetchType: "none" })));
  const refreshComments = async () => { await queryClient.invalidateQueries({ queryKey: commentKey }); void invalidate(); };

  async function toggleLike() {
    if (!canInteract || !item || likeFlight.current) return;
    likeFlight.current = true;
    setLikeBusy(true);
    setLikeError(false);
    try {
      const result = await setLiked(code, id, !item.liked);
      queryClient.setQueryData<PostDetail>(detailKey, (previous) => previous && { ...previous, ...result });
      void invalidate();
    } catch { setLikeError(true); }
    finally { likeFlight.current = false; setLikeBusy(false); }
  }
  async function saveComment(body: string, parentId: number | null, commentId?: number) {
    if (commentId === undefined) await createComment(code, id, body, parentId, "HTML");
    else await updateComment(code, id, commentId, body, "HTML");
    await refreshComments();
  }

  async function removeComment(commentId: number) {
    await deleteComment(code, id, commentId);
    await refreshComments();
  }

  async function removePost() {
    await deletePost(code, id);
    await queryClient.invalidateQueries({ queryKey: ["board"], refetchType: "none" });
  }

  return { post, comments, item, shownComments, canEdit, canInteract, guest, likeBusy, likeError, viewCount, viewError,
    toggleLike, saveComment, removeComment, removePost };
}
