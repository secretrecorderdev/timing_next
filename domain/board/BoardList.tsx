"use client";

import type { BoardCode } from "./boardRoutes";
import { useEffect, useRef, useState } from "react";
import { Alert, Button, Card } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useRouter } from "next/navigation";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "@/shared/store/useAuthStore";
import CommonModal from "@/shared/ui/components/common/CommonModal";
import { getPosts, type Board, type PostPage } from "./api/boardApi";
import type { PublicBoardRead } from "./api/boardServer";
import { getBoardNickname, getNicknameScope } from "./api/nicknameApi";
import { LoadError, Loading, NicknameRequired } from "./BoardForms";
import { PostRows } from "./BoardParityViews";
import { boardPath } from "./boardRoutes";
import { useBoardViewer } from "./boardViewer";

type Props = { locale: string; code: BoardCode; board?: Board; initial: PublicBoardRead<PostPage> };
export default function BoardList(props: Props) {
  const viewer = useBoardViewer();
  return <BoardCategory key={`${props.code}:${viewer.scope}`} {...props} viewer={viewer} />;
}

export function BoardCategory({ code, locale, board, initial, viewer }: Props & { viewer: ReturnType<typeof useBoardViewer> }) {
  const { t } = useTranslation(undefined, { lng: locale });
  const router = useRouter();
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
  const canWrite = code !== "all" && authenticated && !!posts.data?.pages[0]?.canWrite && (!posts.isError || isFetchNextPageError);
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
        if (nickname) router.push(boardPath(locale, code, "write"));
        else setIssue("required");
      }
    } catch { if (active()) setIssue("checkError"); }
    finally { check.current = null; if (active()) setChecking(false); }
  }

  const error = posts.error ?? (initial.status ? { status: initial.status } : undefined);
  return <main className="flex min-h-[480px] flex-col gap-4 py-4 sm:gap-5 sm:py-6">
    <Card classNames={{ body: "!p-5 sm:!p-6" }}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold [overflow-wrap:anywhere]">{board?.boardName ?? t("board.title")}</h1>
          {board?.description && <p className="mt-1 text-sm text-(--ant-color-text-secondary) [overflow-wrap:anywhere]">{board.description}</p>}
        </div>
        {(canWrite || offerGuestWrite) && <Button type="primary" icon={<PlusOutlined />} loading={checking} onClick={() => void openComposer()}>{t("board.newPost")}</Button>}
      </div>
      {canWrite && issue === "required" && <NicknameRequired locale={locale} t={t} />}
      {canWrite && issue === "checkError" && <Alert className="mt-3" type="error" title={t("board.nickname.checkError")} />}
    </Card>
    {offerGuestWrite && signInOpen && <CommonModal open title={t("board.writeSignIn")}
      confirmText={t("board.moveToLogin")} cancelText={t("board.cancel")}
      onConfirm={() => { setSignInOpen(false); router.push(`/${locale}/login`); }} onCancel={() => setSignInOpen(false)}>{null}</CommonModal>}
    {pages.length > 0 && <PostRows t={t} items={items} locale={locale} code={code} boardName={board?.boardName ?? code} />}
    {((posts.isError && !isFetchNextPageError) || (!pages.length && error)) && <LoadError t={t} error={error} retry={() => void posts.refetch()} />}
    {!pages.length && !error && <Loading t={t} />}
    {hasNextPage && <div className="flex justify-center" ref={sentinel}>
      <Button loading={posts.isFetchingNextPage} disabled={pending || isFetching} onClick={() => void fetchNextPage({ cancelRefetch: false })}>
        {t(isFetchNextPageError ? "board.retry" : "board.loadMore")}
      </Button>
    </div>}
  </main>;
}
