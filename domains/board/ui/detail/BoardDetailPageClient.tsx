"use client";

import type { BoardCode } from "../../utils/boardRoutes";
import { useState } from "react";
import { Alert, Button, Card, Tag } from "antd";
import { CommentOutlined, DeleteOutlined, EditOutlined, EyeOutlined, LikeOutlined, ShareAltOutlined, UnorderedListOutlined } from "@ant-design/icons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { useToastStore } from "@/shared/store/useToastStore";
import CommonModalClient from "@/shared/ui/components/common/CommonModalClient";
import type { BoardComment, PostDetail, PublicBoardRead } from "../../types/boardDto";
import { LoadErrorClient } from "../shared/feedback/LoadErrorClient";
import { Loading } from "../shared/feedback/Loading";
import { MutationDialogClient } from "./comment/form/MutationDialogClient";
import { BoardContent } from "./content/BoardContent";
import { BoardDate } from "../shared/date/BoardDate";
import { CommentRowsClient } from "./comment/CommentRowsClient";
import { PostTitleTags } from "../shared/title/PostTitleTags";
import { type CommentAction } from "./comment/CommentRowsClient";
import { BoardCommentEditorClient } from "./comment/form/BoardCommentEditorClient";
import { toBoardHtml } from "../../utils/boardContent";
import { boardPath } from "../../utils/boardRoutes";
import { useBoardDetail } from "./useBoardDetail";
import { useBoardViewer, type BoardViewer } from "../../hooks/useBoardViewer";
import { clearBoardListEntry, returnToBoardList } from "../../utils/boardListNavigation";

type Props = { locale: string; code: BoardCode; id: number; boardName?: string; initial: PublicBoardRead<PostDetail>; initialComments: PublicBoardRead<BoardComment[]> };
type Dialog = { kind: "deletePost" | "newComment" | "likeSignIn" } | { kind: CommentAction; comment: BoardComment };
export function BoardDetailPageClient(props: Props) {
  const viewer = useBoardViewer();
  return <BoardDetail key={`${props.code}:${props.id}:${viewer.scope}`} {...props} viewer={viewer} />;
}

function BoardDetail({ code, id, locale, boardName, initial, initialComments, viewer }: Props & { viewer: BoardViewer }) {
  const { t } = useTranslation(undefined, { lng: locale });
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialog>();
  const { post, comments, item, shownComments, canEdit, canInteract, guest, likeBusy, likeError, viewCount, viewError,
    toggleLike, saveComment, removeComment, removePost } = useBoardDetail(code, id, initial, initialComments, viewer);

  const list = boardPath(locale, code);
  const detail = boardPath(locale, code, "detail", id);
  const back = <Link href={list} onNavigate={(event) => { if (returnToBoardList(detail)) event.preventDefault(); }}
    className="inline-flex min-h-8 items-center gap-2 rounded-md border border-(--ant-color-border) px-3 text-sm hover:text-primary"><UnorderedListOutlined />{t("board.back")}</Link>;
  const close = () => setDialog(undefined);
  function handleLike() {
    if (guest) setDialog({ kind: "likeSignIn" });
    else void toggleLike();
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
    return <main className="min-h-[480px] space-y-4 py-4 sm:py-6">{error ? <LoadErrorClient error={error} retry={() => void post.refetch()} t={t} /> : <Loading t={t} />}{back}</main>;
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
              type={item.liked ? "primary" : "default"} aria-label={t(item.liked ? "board.unlike" : "board.like")} onClick={handleLike}>
              {t("board.likeCount", { count: item.likeCount })}
            </Button>
          </div>
          {likeError && <Alert className="mt-2" type="error" title={t("board.saveError")} />}
          {guest && dialog?.kind === "newComment" && <Alert className="mt-3" type="info" title={t("board.signIn")} />}
          {canInteract && dialog?.kind === "newComment" && <BoardCommentEditorClient t={t} title={t("board.newComment")} onCancel={close}
            onSave={(body) => saveComment(body, null)} />}
        </section>
      </article>
      <section className="border-t border-(--ant-color-border-secondary) px-5 py-5 sm:px-6" aria-label={t("board.comments")}>
        <h2 className="text-base font-semibold">{shownComments ? t("board.commentCount", { count: shownComments.filter((comment) => !comment.deleted).length }) : t("board.comments")}</h2>
        <div className="mt-4">
          {shownComments ? shownComments.length === 0 ? <p className="text-(--ant-color-text-secondary)">{t("board.noComments")}</p> :
            <CommentRowsClient t={t} items={shownComments} canInteract={canInteract} allowGuestReply={guest}
              act={(kind, comment) => setDialog(dialog?.kind === kind && "comment" in dialog && dialog.comment.commentId === comment.commentId ? undefined : { kind, comment })}
              renderComposer={(comment, action) => canInteract && dialog?.kind === action && dialog.comment.commentId === comment.commentId && (action !== "edit" || comment.canEdit)
                ? <BoardCommentEditorClient key={`${action}:${comment.commentId}`} t={t} title={t(action === "reply" ? "board.reply" : "board.editComment")} onCancel={close}
                    initial={action === "edit" ? toBoardHtml(comment.content ?? "", comment.contentFormat, "comment") : undefined}
                    onSave={(body) => action === "reply" ? saveComment(body, comment.commentId) : saveComment(body, null, comment.commentId)} /> : guest && action === "reply" && dialog?.kind === "reply" && dialog.comment.commentId === comment.commentId
                  ? <Alert type="info" title={t("board.signIn")} /> : undefined} /> :
            comments.error || initialComments.status ? <LoadErrorClient t={t} error={comments.error ?? { status: initialComments.status }} retry={() => void comments.refetch()} /> : <Loading t={t} />}
        </div>
      </section>
    </Card>
    <div className="mt-4 flex justify-end">{back}</div>
    {guest && dialog?.kind === "likeSignIn" && <CommonModalClient open title={t("board.likeSignIn")} hideCancelButton onConfirm={close} onCancel={close}>
      {t("board.signIn")}
    </CommonModalClient>}
    {canEdit && dialog?.kind === "deletePost" && <MutationDialogClient t={t} title={t("board.deletePost")} onClose={close}
      onSave={async () => { await removePost(); router.replace(list); router.refresh(); }} />}
    {canInteract && dialog?.kind === "delete" && dialog.comment.canEdit && <MutationDialogClient t={t} title={t("board.deleteComment")} onClose={close}
      onSave={() => removeComment(dialog.comment.commentId)} />}
  </main>;
}
