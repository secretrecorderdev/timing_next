import { useRef, useState } from "react";
import { Alert, Button, Tag } from "antd";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import {
  createComment, deleteComment, deletePost, getComments, getPost, setLiked, updateComment, updatePost,
  type BoardComment,
} from "./api/boardApi";
import { CommentForm, LoadError, Loading, MutationDialog, PostForm } from "./BoardForms";
import { boardDate, CommentRows, type CommentAction } from "./BoardViews";

export function detailQuery(scope: string, code: string, id: number) {
  return queryOptions({ queryKey: ["board", scope, code, "detail", id], queryFn: ({ signal }) => getPost(code, id, signal), gcTime: 0 });
}

type Dialog = { kind: "editPost" | "deletePost" | "newComment" } | { kind: CommentAction; comment: BoardComment };

export function BoardDetail({ code, id, scope, authenticated, canPin, viewCount, onBack, t }: {
  code: string;
  id: number;
  scope: string;
  authenticated: boolean;
  canPin: boolean;
  viewCount?: number;
  onBack: () => void;
  t: TFunction;
}) {
  const queryClient = useQueryClient();
  const detail = detailQuery(scope, code, id);
  const commentsKey = ["board", scope, code, "comments", id];
  const listsKey = ["board", scope, code, "list"];
  const post = useQuery(detail);
  const comments = useQuery({ queryKey: commentsKey, queryFn: ({ signal }) => getComments(code, id, signal),
    enabled: post.isSuccess, gcTime: 0 });
  const [dialog, setDialog] = useState<Dialog>();
  const [likeBusy, setLikeBusy] = useState(false);
  const [likeFailed, setLikeFailed] = useState(false);
  const likePending = useRef(false);
  const back = <Button onClick={onBack}>{t("board.back")}</Button>;
  if (post.isPending) return <div>{back}<Loading t={t} /></div>;
  if (post.isError) return <div className="space-y-3">{back}<LoadError t={t} error={post.error} retry={() => void post.refetch()} /></div>;

  const item = post.data;
  const canEdit = authenticated && item.canEdit === true;
  const canInteract = authenticated && item.canInteract === true;
  const close = () => setDialog(undefined);
  const refresh = (...keys: readonly (readonly unknown[])[]) => Promise.all(keys.map((key) => queryClient.invalidateQueries({ queryKey: key })));

  async function toggleLike() {
    if (!canInteract || likePending.current) return;
    likePending.current = true;
    setLikeBusy(true);
    setLikeFailed(false);
    try {
      await setLiked(code, id, !item.liked);
      await refresh(detail.queryKey, listsKey);
    } catch {
      setLikeFailed(true);
    } finally {
      likePending.current = false;
      setLikeBusy(false);
    }
  }

  return (
    <section className="space-y-4">
      {back}
      <article className="space-y-3 rounded-lg border border-gray-200 p-4">
        <h2 className="text-lg font-semibold [overflow-wrap:anywhere]">{item.title}{" "}
          {item.secret && <Tag>{t("board.secret")}</Tag>}
          {item.notice && <Tag color="blue">{t("board.pinned")}</Tag>}
        </h2>
        <div className="flex flex-wrap gap-x-3 text-sm text-gray-600">
          <span className="[overflow-wrap:anywhere]">{item.authorNickname || t("board.unknownAuthor")}</span>
          <time dateTime={item.createdAt}>{boardDate(item.createdAt)}</time>
          <span>{t("board.viewCount", { count: Math.max(item.viewCount, viewCount ?? 0) })}</span>
          <span>{t("board.likeCount", { count: item.likeCount })}</span>
        </div>
        <p className="border-t border-gray-200 pt-3 whitespace-pre-wrap [overflow-wrap:anywhere]">{item.content}</p>
        <div className="flex flex-wrap gap-2">
          {canInteract && <Button loading={likeBusy} aria-pressed={item.liked} onClick={() => void toggleLike()}>{t(item.liked ? "board.unlike" : "board.like")}</Button>}
          {canEdit && <>
            <Button onClick={() => setDialog({ kind: "editPost" })}>{t("board.edit")}</Button>
            <Button danger onClick={() => setDialog({ kind: "deletePost" })}>{t("board.delete")}</Button>
          </>}
        </div>
        {likeFailed && <Alert type="error" title={t("board.saveError")} />}
      </article>
      <section className="space-y-2" aria-label={t("board.comments")}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">{t("board.comments")}</h3>
          {canInteract && <Button onClick={() => setDialog({ kind: "newComment" })}>{t("board.newComment")}</Button>}
        </div>
        {comments.isPending ? <Loading t={t} /> : comments.isError ? (
          <LoadError t={t} error={comments.error} retry={() => void comments.refetch()} />
        ) : comments.data.length === 0 ? <p className="text-sm text-gray-600">{t("board.noComments")}</p> : (
          <CommentRows t={t} items={comments.data} canInteract={canInteract} act={(kind, comment) => setDialog({ kind, comment })} />
        )}
      </section>
      {canEdit && dialog?.kind === "editPost" && <PostForm t={t} canPin={canPin} onClose={close}
        post={{ title: item.title, content: item.content, secret: item.secret, notice: item.notice }}
        onSave={async (draft) => { await updatePost(code, id, draft); await refresh(detail.queryKey, listsKey); }} />}
      {canEdit && dialog?.kind === "deletePost" && <MutationDialog t={t} destroy title={t("board.deletePost")} onClose={close}
        onSave={async () => { await deletePost(code, id); onBack(); await refresh(listsKey); }} />}
      {canInteract && dialog?.kind === "newComment" && <CommentForm t={t} title={t("board.newComment")} onClose={close}
        onSave={async (body) => { await createComment(code, id, body, null); await refresh(commentsKey, detail.queryKey, listsKey); }} />}
      {canInteract && dialog?.kind === "reply" && <CommentForm t={t} title={t("board.reply")} onClose={close}
        onSave={async (body) => { await createComment(code, id, body, dialog.comment.commentId); await refresh(commentsKey, detail.queryKey, listsKey); }} />}
      {canInteract && dialog?.kind === "edit" && <CommentForm t={t} title={t("board.editComment")} initial={dialog.comment.content ?? ""} onClose={close}
        onSave={async (body) => { await updateComment(code, id, dialog.comment.commentId, body); await refresh(commentsKey); }} />}
      {canInteract && dialog?.kind === "delete" && <MutationDialog t={t} destroy title={t("board.deleteComment")} onClose={close}
        onSave={async () => { await deleteComment(code, id, dialog.comment.commentId); await refresh(commentsKey, detail.queryKey, listsKey); }} />}
    </section>
  );
}
