import { Button } from "antd";
import { CommentOutlined, DeleteOutlined, EditOutlined } from "@ant-design/icons";
import type { ReactNode } from "react";
import type { TFunction } from "i18next";
import type { BoardComment } from "@/domains/board/types/boardDto";
import { BoardDate } from "../../shared/date/BoardDate";
import { BoardContent } from "../content/BoardContent";

export type CommentAction = "reply" | "edit" | "delete";
export function CommentRowsClient({ items, canInteract, allowGuestReply = false, act, renderComposer, t }: {
  items: BoardComment[]; canInteract: boolean; allowGuestReply?: boolean; act: (action: CommentAction, item: BoardComment) => void;
  renderComposer?: (item: BoardComment, action: "reply" | "edit") => ReactNode; t: TFunction;
}) {
  const parents = new Set(items.filter((item) => item.parentCommentId === null).map((item) => item.commentId));
  const replies = new Map<number, BoardComment[]>();
  for (const item of items) {
    if (item.parentCommentId === null || !parents.has(item.parentCommentId)) continue;
    const group = replies.get(item.parentCommentId) ?? [];
    group.push(item);
    replies.set(item.parentCommentId, group);
  }
  const roots = items.filter((item) => item.parentCommentId === null || !parents.has(item.parentCommentId));
  function row(item: BoardComment) {
    if (item.deleted) return <p className="text-sm text-(--ant-color-text-secondary)">{t("board.deletedComment")}</p>;
    const edit = renderComposer?.(item, "edit");
    const reply = renderComposer?.(item, "reply");
    return <>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <strong className="[overflow-wrap:anywhere]">{item.authorNickname || t("board.unknownAuthor")}</strong>
        <span className="text-xs text-(--ant-color-text-secondary)"><BoardDate createdAt={item.createdAt} updatedAt={item.updatedAt} t={t} /></span>
      </div>
      <div className="mt-2 flex items-start gap-2">
        <div className="min-w-0 flex-1">{edit ?? <BoardContent content={item.content ?? ""} format={item.contentFormat} kind="comment" />}</div>
        {canInteract && item.canEdit && !edit && <div className="flex shrink-0 gap-1">
          <Button type="text" size="small" aria-label={t("board.editComment")} icon={<EditOutlined />} onClick={() => act("edit", item)} />
          <Button type="text" size="small" danger aria-label={t("board.deleteComment")} icon={<DeleteOutlined />} onClick={() => act("delete", item)} />
        </div>}
      </div>
      {(canInteract || allowGuestReply) && item.parentCommentId === null && !edit && <>
        <Button className="mt-2" type="text" size="small" icon={<CommentOutlined />} aria-expanded={!!reply} onClick={() => act("reply", item)}>{t("board.reply")}</Button>
        {reply && <div className="mt-2 border-s-2 border-primary/30 ps-3">{reply}</div>}
      </>}
    </>;
  }
  return <ul className="divide-y divide-(--ant-color-border-secondary)">
    {roots.map((item) => <li key={item.commentId} className="py-4 first:pt-0 last:pb-0">
      {row(item)}
      {!!replies.get(item.commentId)?.length && <ul className="mt-3 space-y-3 border-s-2 border-(--ant-color-border-secondary) ps-3 sm:ps-4" aria-label={t("board.replies")}>
        {replies.get(item.commentId)?.map((reply) => <li key={reply.commentId}>{row(reply)}</li>)}
      </ul>}
    </li>)}
  </ul>;
}
