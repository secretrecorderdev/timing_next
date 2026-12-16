"use client";

import type { BoardCode } from "./boardRoutes";
import { useEffect, useRef, useState } from "react";
import { Alert, Button, Card, Tag } from "antd";
import { CommentOutlined, DeleteOutlined, EditOutlined, EyeOutlined, LikeOutlined, ShareAltOutlined, UnorderedListOutlined } from "@ant-design/icons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { createInstallationUuid, getOrCreateInstallationId } from "@/shared/lib/guestInstallation";
import { useToastStore } from "@/shared/store/useToastStore";
import CommonModal from "@/shared/ui/components/common/CommonModal";
import { createComment, deleteComment, deletePost, getComments, getPost, recordView, setLiked, updateComment, type BoardComment, type PostDetail } from "./api/boardApi";
import type { PublicBoardRead } from "./api/boardServer";
import { LoadError, Loading, MutationDialog } from "./BoardForms";
import { BoardContent, BoardDate, CommentRows, PostTitleTags, type CommentAction } from "./BoardParityViews";
import { BoardCommentEditor } from "./BoardCommentEditor";
import { toBoardHtml } from "./boardContent";
import { boardPath } from "./boardRoutes";
import { useBoardViewer } from "./boardViewer";
import { clearBoardListEntry, returnToBoardList } from "./boardListNavigation";

let fallbackGuestId: string | undefined;
function guestId() {
  try { return getOrCreateInstallationId(localStorage, createInstallationUuid); }
  catch { return fallbackGuestId ??= createInstallationUuid(); }
}

type Props = { locale: string; code: BoardCode; id: number; boardName?: string; initial: PublicBoardRead<PostDetail>; initialComments: PublicBoardRead<BoardComment[]> };
type Dialog = { kind: "deletePost" | "newComment" | "likeSignIn" } | { kind: CommentAction; comment: BoardComment };
export function BoardDetailPage(props: Props) {
  const viewer = useBoardViewer();
  return <BoardDetail key={`${props.code}:${props.id}:${viewer.scope}`} {...props} viewer={viewer} />;
}

function BoardDetail({ code, id, locale, boardName, initial, initialComments, viewer }: Props & { viewer: ReturnType<typeof useBoardViewer> }) {
  const { t } = useTranslation(undefined, { lng: locale });
  const { authenticated, pending, queryScope } = viewer;
  const queryClient = useQueryClient();
  const router = useRouter();
  const base = ["board", queryScope, code];
  const detailKey = [...base, "detail", id];
  const commentKey = [...base, "comments", id];
  const post = useQuery({ queryKey: detailKey, queryFn: ({ signal }) => getPost(code, id, signal, !authenticated), enabled: !pending,
    initialData: authenticated ? undefined : initial.data, staleTime: authenticated ? 0 : 10_000, retry: false, gcTime: 0 });
  const comments = useQuery({ queryKey: commentKey, queryFn: ({ signal }) => getComments(code, id, signal, !authenticated), enabled: !pending && post.isSuccess,
    initialData: authenticated ? undefined : initialComments.data, staleTime: authenticated ? 0 : 10_000, retry: false, gcTime: 0 });
  const [dialog, setDialog] = useState<Dialog>();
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

  const list = boardPath(locale, code);
  const detail = boardPath(locale, code, "detail", id);
  const back = <Link href={list} onNavigate={(event) => { if (returnToBoardList(detail)) event.preventDefault(); }}
    className="inline-flex min-h-8 items-center gap-2 rounded-md border border-(--ant-color-border) px-3 text-sm hover:text-primary"><UnorderedListOutlined />{t("board.back")}</Link>;
  const item = post.isError ? undefined : post.data ?? initial.data;
  const shownComments = comments.isError ? undefined : comments.data ?? initialComments.data;
  const enabled = authenticated && post.isSuccess;
  const canEdit = enabled && !!item?.canEdit;
  const canInteract = enabled && !!item?.canInteract;
  const guest = !pending && !authenticated;
  const close = () => setDialog(undefined);
  const invalidate = () => Promise.all([code, "all"].map((category) => queryClient.invalidateQueries({ queryKey: ["board", queryScope, category, "list"], refetchType: "none" })));
  const refreshComments = async () => { await queryClient.invalidateQueries({ queryKey: commentKey }); void invalidate(); };

  async function toggleLike() {
    if (guest) { setDialog({ kind: "likeSignIn" }); return; }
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
  async function share() {
    try {
      if (typeof navigator.share === "function") {
        try { await navigator.share({ title: item?.title, url: window.location.href }); return; }
        catch (error) { if (error instanceof DOMException && error.name === "AbortError") return; }
      }
      await navigator.clipboard.writeText(window.location.href);
      useToastStore.getState().showToast(t("board.copied"));
    } catch { useToastStore.getState().showToast(t("board.shareError")); }
  }

  if (!item) {
    // An anonymous denial is not a verdict for the browser's authenticated viewer.
    const error = post.error ?? (initial.status && initial.status >= 500 ? { status: initial.status } : undefined);
    return <main className="min-h-[480px] space-y-4 py-4 sm:py-6">{error ? <LoadError error={error} retry={() => void post.refetch()} t={t} /> : <Loading t={t} />}{back}</main>;
  }

  return <main className="min-h-[480px] py-4 sm:py-6">
    <Card className="overflow-hidden" classNames={{ body: "!p-0" }}>
      <article>
        <header className="border-b border-(--ant-color-border-secondary) px-5 py-5 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <PostTitleTags code={code} boardName={boardName ?? code} notice={item.notice} secret={item.secret} t={t} />
            <h1 className="min-w-0 basis-full text-xl font-bold text-(--foreground) [overflow-wrap:anywhere] hover:text-primary sm:text-2xl lg:basis-0 lg:flex-1">{item.title}</h1>
            <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto">
              <Tag className="!me-0" icon={<EyeOutlined />}>{t("board.viewCount", { count: Math.max(item.viewCount, viewCount ?? 0) })}</Tag>
              <Button size="small" icon={<ShareAltOutlined />} onClick={() => void share()}>{t("board.share")}</Button>
              {canEdit && <>
                <Link href={boardPath(locale, code, "edit", id)} onNavigate={clearBoardListEntry} className="inline-flex min-h-6 items-center gap-1 rounded border border-(--ant-color-border) px-2 text-xs hover:text-primary"><EditOutlined />{t("board.edit")}</Link>
                <Button size="small" danger icon={<DeleteOutlined />} onClick={() => setDialog({ kind: "deletePost" })}>{t("board.delete")}</Button>
              </>}
              {back}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-(--ant-color-text-secondary)">
            <span className="[overflow-wrap:anywhere]">{item.authorNickname || t("board.unknownAuthor")}</span>
            <BoardDate createdAt={item.createdAt} updatedAt={item.updatedAt} t={t} />
          </div>
          {viewError && <Alert className="mt-2" type="warning" title={t("board.viewError")} />}
        </header>
        <section className="px-5 py-6 sm:px-6">
          <BoardContent content={item.content} format={item.contentFormat} kind="post" />
          <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
            <Button type="text" icon={<CommentOutlined />} aria-expanded={dialog?.kind === "newComment"} disabled={!canInteract && !guest}
              onClick={() => setDialog(dialog?.kind === "newComment" ? undefined : { kind: "newComment" })}>{t("board.newComment")}</Button>
            <Button icon={<LikeOutlined />} disabled={!canInteract && !guest} loading={likeBusy} aria-pressed={item.liked}
              type={item.liked ? "primary" : "default"} aria-label={t(item.liked ? "board.unlike" : "board.like")} onClick={() => void toggleLike()}>
              {t("board.likeCount", { count: item.likeCount })}
            </Button>
          </div>
          {likeError && <Alert className="mt-2" type="error" title={t("board.saveError")} />}
          {guest && dialog?.kind === "newComment" && <Alert className="mt-3" type="info" title={t("board.signIn")} />}
          {canInteract && dialog?.kind === "newComment" && <BoardCommentEditor t={t} title={t("board.newComment")} onCancel={close}
            onSave={async (body) => { await createComment(code, id, body, null, "HTML"); await refreshComments(); }} />}
        </section>
      </article>
      <section className="border-t border-(--ant-color-border-secondary) px-5 py-5 sm:px-6" aria-label={t("board.comments")}>
        <h2 className="text-base font-semibold">{shownComments ? t("board.commentCount", { count: shownComments.filter((comment) => !comment.deleted).length }) : t("board.comments")}</h2>
        <div className="mt-4">
          {shownComments ? shownComments.length === 0 ? <p className="text-(--ant-color-text-secondary)">{t("board.noComments")}</p> :
            <CommentRows t={t} items={shownComments} canInteract={canInteract} allowGuestReply={guest}
              act={(kind, comment) => setDialog(dialog?.kind === kind && "comment" in dialog && dialog.comment.commentId === comment.commentId ? undefined : { kind, comment })}
              renderComposer={(comment, action) => canInteract && dialog?.kind === action && dialog.comment.commentId === comment.commentId && (action !== "edit" || comment.canEdit)
                ? <BoardCommentEditor key={`${action}:${comment.commentId}`} t={t} title={t(action === "reply" ? "board.reply" : "board.editComment")} onCancel={close}
                    initial={action === "edit" ? toBoardHtml(comment.content ?? "", comment.contentFormat, "comment") : undefined}
                    onSave={async (body) => {
                      if (action === "reply") await createComment(code, id, body, comment.commentId, "HTML");
                      else await updateComment(code, id, comment.commentId, body, "HTML");
                      await refreshComments();
                    }} /> : guest && action === "reply" && dialog?.kind === "reply" && dialog.comment.commentId === comment.commentId
                  ? <Alert type="info" title={t("board.signIn")} /> : undefined} /> :
            comments.error || initialComments.status ? <LoadError t={t} error={comments.error ?? { status: initialComments.status }} retry={() => void comments.refetch()} /> : <Loading t={t} />}
        </div>
      </section>
    </Card>
    <div className="mt-4 flex justify-end">{back}</div>
    {guest && dialog?.kind === "likeSignIn" && <CommonModal open title={t("board.likeSignIn")} hideCancelButton onConfirm={close} onCancel={close}>
      {t("board.signIn")}
    </CommonModal>}
    {canEdit && dialog?.kind === "deletePost" && <MutationDialog t={t} title={t("board.deletePost")} onClose={close}
      onSave={async () => { await deletePost(code, id); await queryClient.invalidateQueries({ queryKey: ["board"], refetchType: "none" }); router.replace(list); router.refresh(); }} />}
    {canInteract && dialog?.kind === "delete" && dialog.comment.canEdit && <MutationDialog t={t} title={t("board.deleteComment")} onClose={close}
      onSave={async () => { await deleteComment(code, id, dialog.comment.commentId); await refreshComments(); }} />}
  </main>;
}
