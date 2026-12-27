import { Card } from "antd";
import { LockOutlined } from "@ant-design/icons";
import Link from "next/link";
import type { TFunction } from "i18next";
import type { PostSummary } from "@/domains/board/types/boardDto";
import { boardPreview } from "@/domains/board/utils/boardContent";
import { boardPath, isCategoryCode, type BoardCode } from "@/domains/board/utils/boardRoutes";
import { markBoardListEntry } from "@/domains/board/utils/boardListNavigation";
import { BoardDate } from "../../shared/date/BoardDate";
import { PostTitleTags } from "../../shared/title/PostTitleTags";

export function PostRowsClient({ items, locale, code, boardName, t }: {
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
