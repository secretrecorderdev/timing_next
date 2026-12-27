import { Tag } from "antd";

import type { TFunction } from "i18next";
import type { BoardCode } from "@/domains/board/utils/boardRoutes";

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
