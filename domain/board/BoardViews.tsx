import { Button, Tag } from "antd";
import type { TFunction } from "i18next";
import type { BoardComment, PostSummary } from "./api/boardApi";

export function boardDate(value: string) {
  return value.slice(0, 16).replace("T", " ");
}

export function PostRows({ items, openPost, t }: {
  items: PostSummary[];
  openPost: (id: number) => void;
  t: TFunction;
}) {
  const columns = "sm:grid sm:grid-cols-[minmax(0,1fr)_8rem_7rem_4rem_4rem] sm:items-center sm:gap-2";
  return (
    <div className="overflow-hidden rounded-lg border border-gray-200">
      <div aria-hidden="true" className={`hidden bg-gray-50 px-3 py-2 text-sm font-medium text-gray-600 ${columns}`}>
        <span>{t("board.postTitle")}</span><span>{t("board.createdAt")}</span><span>{t("board.author")}</span>
        <span>{t("board.comments")}</span><span>{t("board.views")}</span>
      </div>
      <ul className="divide-y divide-gray-200">
        {items.map((item) => (
          <li key={item.postId}>
            <button type="button" onClick={() => openPost(item.postId)} className={`block w-full px-3 py-3 text-left hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary ${columns}`}>
              <span className="block min-w-0 font-medium [overflow-wrap:anywhere]">
                {item.title}{" "}
                {item.secret && <Tag>{t("board.secret")}</Tag>}
                {item.notice && <Tag color="blue">{t("board.pinned")}</Tag>}
              </span>
              <span className="mt-1 block break-words text-xs text-gray-600 sm:hidden">
                {boardDate(item.createdAt)} · {item.authorNickname || t("board.unknownAuthor")} · {t("board.commentCount", { count: item.commentCount })} · {t("board.viewCount", { count: item.viewCount })}
              </span>
              <span className="hidden text-sm text-gray-600 sm:contents">
                <span>{boardDate(item.createdAt)}</span>
                <span className="truncate">{item.authorNickname || t("board.unknownAuthor")}</span>
                <span aria-label={t("board.commentCount", { count: item.commentCount })}>{item.commentCount}</span>
                <span aria-label={t("board.viewCount", { count: item.viewCount })}>{item.viewCount}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export type CommentAction = "reply" | "edit" | "delete";

export function CommentRows({ items, canInteract, act, t }: {
  items: BoardComment[];
  canInteract: boolean;
  act: (action: CommentAction, item: BoardComment) => void;
  t: TFunction;
}) {
  const children = new Map<number, BoardComment[]>();
  for (const item of items) {
    if (item.parentCommentId === null) continue;
    const group = children.get(item.parentCommentId) ?? [];
    group.push(item);
    children.set(item.parentCommentId, group);
  }
  const seen = new Set<number>();
  const ordered: BoardComment[] = [];
  function append(thread: BoardComment[]) {
    const stack = [...thread].reverse();
    while (stack.length) {
      const item = stack.pop()!;
      if (seen.has(item.commentId)) continue;
      seen.add(item.commentId);
      ordered.push(item);
      const replies = children.get(item.commentId) ?? [];
      for (let i = replies.length - 1; i >= 0; i--) stack.push(replies[i]);
    }
  }
  append(items.filter((item) => item.parentCommentId === null));
  append(items); // Keep replies visible even if the parent isn't returned.

  return (
    <ul className="divide-y divide-gray-200">
      {ordered.map((item) => (
        <li key={item.commentId} className={`py-3 ${item.parentCommentId === null ? "" : "border-l-2 border-gray-200 pl-3 sm:ml-4"}`}>
          {item.deleted ? <p className="text-sm text-gray-500">{t("board.deletedComment")}</p> : (
            <>
              <div className="flex flex-wrap gap-x-2 text-xs text-gray-600">
                {item.parentCommentId !== null && <span>{t("board.reply")}</span>}
                <span className="font-medium [overflow-wrap:anywhere]">{item.authorNickname || t("board.unknownAuthor")}</span>
                <time dateTime={item.createdAt}>{boardDate(item.createdAt)}</time>
              </div>
              <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{item.content}</p>
              {canInteract && (item.parentCommentId === null || item.canEdit === true) && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {item.parentCommentId === null && <Button size="small" onClick={() => act("reply", item)}>{t("board.reply")}</Button>}
                  {item.canEdit === true && <>
                    <Button size="small" onClick={() => act("edit", item)}>{t("board.edit")}</Button>
                    <Button size="small" danger onClick={() => act("delete", item)}>{t("board.delete")}</Button>
                  </>}
                </div>
              )}
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
