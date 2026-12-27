import { renderBoardHtml, type ContentFormat, type ContentKind } from "@/domains/board/utils/boardContent";

export function BoardContent({ content, format, kind }: { content: string; format?: ContentFormat; kind: ContentKind }) {
  return <div className={`board-rich-body ${kind === "post" ? "text-base" : "board-rich-body--comment text-sm"}`}
    dangerouslySetInnerHTML={{ __html: renderBoardHtml(content, format, kind) }} />;
}
