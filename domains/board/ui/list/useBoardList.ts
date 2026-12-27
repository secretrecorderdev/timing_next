"use client";

import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/shared/store/useAuthStore";
import { getPosts } from "../../api/boardApi";
import { getBoardNickname, getNicknameScope } from "../../api/nicknameApi";
import type { BoardCode } from "../../utils/boardRoutes";
import type { PostPage, PublicBoardRead } from "../../types/boardDto";
import type { BoardViewer } from "../../hooks/useBoardViewer";

export function useBoardList(code: BoardCode, initial: PublicBoardRead<PostPage>, viewer: BoardViewer, onOpenComposer: () => void) {
  const { queryScope, authenticated, pending, nicknameScope } = viewer;
  const [checking, setChecking] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [issue, setIssue] = useState<"required" | "checkError">();
  const check = useRef<AbortController | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const posts = useInfiniteQuery({
    queryKey: ["board", queryScope, code, "list"], queryFn: ({ pageParam, signal }) => getPosts(code, pageParam, signal, !authenticated),
    initialPageParam: 0, getNextPageParam: (last, _pages, page) => last.hasNext ? page + 1 : undefined,
    initialData: !authenticated && initial.data ? { pages: [initial.data], pageParams: [0] } : undefined,
    enabled: !pending, gcTime: 60_000, staleTime: authenticated ? 0 : 15_000, retry: false,
  });
  const { fetchNextPage, isFetching, isFetchNextPageError, hasNextPage } = posts;
  useEffect(() => () => check.current?.abort(), []);
  useEffect(() => {
    if (!sentinel.current || pending || !hasNextPage || isFetching || isFetchNextPageError || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void fetchNextPage({ cancelRefetch: false });
    }, { rootMargin: "120px" });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetching, isFetchNextPageError, pending]);
  const pages = posts.data?.pages ?? (initial.data ? [initial.data] : []);
  const items = [...new Map(pages.flatMap((page) => page.items).map((item) => [item.postId, item])).values()];
  const canWrite = code !== "all" && authenticated && posts.data?.pages[0]?.canWrite === true && (!posts.isError || isFetchNextPageError);
  const offerGuestWrite = !pending && !authenticated && (code === "trade" || code === "free" || code === "inquiry");

  async function openComposer() {
    if (offerGuestWrite) { setSignInOpen(true); return; }
    if (!canWrite || !nicknameScope || check.current || getNicknameScope(useAuthStore.getState()) !== nicknameScope) return;
    const controller = new AbortController();
    check.current = controller;
    setChecking(true);
    setIssue(undefined);
    const active = () => !controller.signal.aborted && getNicknameScope(useAuthStore.getState()) === nicknameScope;
    try {
      const { nickname } = await getBoardNickname(nicknameScope, controller.signal);
      if (active()) {
        if (nickname) onOpenComposer();
        else setIssue("required");
      }
    } catch { if (active()) setIssue("checkError"); }
    finally { check.current = null; if (active()) setChecking(false); }
  }

  const error = posts.error ?? (initial.status ? { status: initial.status } : undefined);
  return { posts, pending, pages, items, error, sentinel, fetchNextPage, isFetching, isFetchNextPageError, hasNextPage,
    canWrite, offerGuestWrite, checking, issue, signInOpen, setSignInOpen, openComposer };
}
