import type { TFunction } from "i18next";

const dateLabel = (value: string) => value.slice(0, 16).replace("T", " ");
export function BoardDate({ createdAt, updatedAt, t }: { createdAt: string; updatedAt?: string; t: TFunction }) {
  const edited = updatedAt && dateLabel(updatedAt) !== dateLabel(createdAt);
  return <time dateTime={edited ? updatedAt : createdAt}>{edited ? t("board.editedDate", { date: dateLabel(updatedAt) }) : dateLabel(createdAt)}</time>;
}
