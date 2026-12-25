import type { BoardCode } from "./boardRoutes";
import { Button, Card, Tag } from "antd";
import { CommentOutlined, DeleteOutlined, EditOutlined, LockOutlined } from "@ant-design/icons";
import Link from "next/link";
import type { ReactNode } from "react";
import type { TFunction } from "i18next";
import type { BoardComment, PostSummary } from "./dto/boardDto";
import { boardPreview, renderBoardHtml, type ContentFormat, type ContentKind } from "./boardContent";
import { boardPath, isCategoryCode } from "./boardRoutes";
import { markBoardListEntry } from "./boardListNavigation";

const dateLabel = (value: string) => value.slice(0, 16).replace("T", " ");
export function BoardDate({ createdAt, updatedAt, t }: { createdAt: string; updatedAt?: string; t: TFunction }) {
  const edited = updatedAt && dateLabel(updatedAt) !== dateLabel(createdAt);
  return <time dateTime={edited ? updatedAt : createdAt}>{edited ? t("board.editedDate", { date: dateLabel(updatedAt) }) : dateLabel(createdAt)}</time>;
}
export function BoardContent({ content, format, kind }: { content: string; format?: ContentFormat; kind: ContentKind }) {
  return <div className={`board-rich-body ${kind === "post" ? "text-base" : "text-sm"}`}
    dangerouslySetInnerHTML={{ __html: renderBoardHtml(content, format, kind) }} />;
}

const categoryTagColor: Readonly<Record<BoardCode, string>> = {
  all: "#858D9B",
  notice: "#D65C60",
  algorithm: "#6485C4",
  trade: "#4B9F85",
  free: "#8C76BD",
  inquiry: "#BC8749",
};
const secretTagColor = "#64748B";
const tagTextStyle = { color: "#FFFFFF" };

export function PostTitleTags({ code, boardName, notice, secret, t }: {
  code: BoardCode; boardName: string; notice: boolean; secret: boolean; t: TFunction;
}) {
  return <>
    <Tag variant="solid" color={categoryTagColor[notice ? "notice" : code]} style={tagTextStyle} className="!me-0">{notice ? t("board.pinned") : boardName}</Tag>
    {secret && <Tag variant="solid" color={secretTagColor} style={tagTextStyle} className="!me-0">{t("board.secret")}</Tag>}
  </>;
}

export function PostRows({ items, locale, code, boardName, t }: {
  items: PostSummary[]; locale: string; code: BoardCode; boardName: string; t: TFunction;
}) {
  if (!items.length) return <Card className="!border-dashed text-center text-(--ant-color-text-secondary)" classNames={{ body: "!px-5 !py-16" }}>{t("board.noPosts")}</Card>;
  return <Card className="overflow-hidden" classNames={{ body: "!p-0" }}>
    <ul className="divide-y divide-(--ant-color-border-secondary)">
      {items.map((item) => {
        const category = code === "all" ? item.boardCode : code;
        if (!isCategoryCode(category)) return null;
        const detail = boardPath(locale, category, "detail", item.postId);
        const layout = "flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:px-5";
        const content = <>
          <div className="min-w-0 w-full sm:flex-1">
            <div className="flex items-center gap-2">
              <PostTitleTags code={category} boardName={code === "all" ? item.boardName : boardName} notice={item.notice && !item.secret} secret={false} t={t} />
              <h2 className="flex min-w-0 items-center gap-[6px] text-base font-semibold text-(--foreground) group-hover:text-primary group-focus-visible:text-primary sm:text-lg">
                <span className="min-w-0 truncate">
                  {item.secret && <LockOutlined className="me-1" aria-label={t("board.secret")} />}{item.masked ? t("board.maskedTitle") : item.title}
                </span>
                {!item.masked && item.recent === true && <span aria-label={t("board.newPost")}
                  className="inline-flex h-[15px] shrink-0 items-center rounded-[3px] bg-[#F97316] px-1 text-[10px] leading-none text-white">N</span>}
              </h2>
            </div>
            <p className="mt-1 line-clamp-2 text-sm leading-6 text-(--ant-color-text-secondary) [overflow-wrap:anywhere]">{item.masked ? t("board.maskedPreview") : boardPreview(item.contentPreview, item.contentFormat) || t("board.noPreview")}</p>
          </div>
          <div data-testid="board-post-metadata" className="flex w-full min-w-0 flex-wrap items-center gap-1 text-[11px] text-(--ant-color-text-secondary) sm:block sm:w-auto sm:shrink-0 sm:text-right sm:text-sm">
            <BoardDate createdAt={item.createdAt} t={t} />
            {!item.masked && <div className="flex min-w-0 flex-1 items-center justify-end gap-1 sm:mt-1 sm:gap-2">
              <span className="min-w-0 flex-1 truncate font-medium sm:max-w-32 sm:flex-none">{item.authorNickname || t("board.unknownAuthor")}</span>
              <span className="shrink-0 whitespace-nowrap">{t("board.commentCount", { count: item.commentCount })}</span>
              <span className="shrink-0 whitespace-nowrap">{t("board.viewCount", { count: item.viewCount })}</span>
            </div>}
          </div>
        </>;
        return <li key={item.postId}>{item.masked ? <div className={layout}>{content}</div> :
          <Link href={detail} onNavigate={() => markBoardListEntry(boardPath(locale, code), detail)}
            prefetch={false} className={`group hover:bg-(--ant-color-fill-quaternary) ${layout}`}>{content}</Link>}
        </li>;
      })}
    </ul>
  </Card>;
}

export type CommentAction = "reply" | "edit" | "delete";
export function CommentRows({ items, canInteract, allowGuestReply = false, act, renderComposer, t }: {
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
