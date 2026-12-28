export const boardCodes = ["notice", "algorithm", "trade", "free", "inquiry"] as const;
export type CategoryCode = (typeof boardCodes)[number];
export type BoardCode = CategoryCode | "all";
const codePattern = `(?:${boardCodes.join("|")})`;
export const isCategoryCode = (value: string): value is CategoryCode => boardCodes.some((code) => code === value);
export const isBoardCode = (value: string): value is BoardCode => value === "all" || isCategoryCode(value);
export function parsePostId(value: string) {
  const id = Number(value);
  return /^[1-9]\d*$/.test(value) && Number.isSafeInteger(id) ? id : null;
}
export function boardPath(locale: string, code?: BoardCode, screen?: "detail" | "write" | "edit", id?: number) {
  return `/${locale}/board${screen ? `/${screen}` : ""}${code ? `/${encodeURIComponent(code)}` : ""}${id !== undefined ? `/${id}` : ""}`;
}
export function getBoardRefreshTarget(pathname: string) {
  const list = pathname.match(/^\/(?:ko|en)\/board(?:\/([^/]+))?\/?$/);
  if (list) {
    const code = list[1] ?? "all";
    return isBoardCode(code) ? { code, id: null } : null;
  }
  const detail = pathname.match(/^\/(?:ko|en)\/board\/detail\/([^/]+)\/([^/]+)\/?$/);
  if (!detail || !isCategoryCode(detail[1])) return null;
  const id = parsePostId(detail[2]);
  return id === null ? null : { code: detail[1], id };
}
export function getBoardBackTarget(pathname: string) {
  if (/^\/(ko|en)\/board\/nickname\/?$/.test(pathname)) return pathname.split("/nickname")[0];
  const match = pathname.match(new RegExp(`^/(ko|en)/board/(detail|edit|write)/(${codePattern})(?:/([1-9]\\d*))?/?$`));
  if (!match) return null;
  const [, locale, screen, code, rawId] = match;
  if (!isBoardCode(code)) return null;
  const id = rawId ? parsePostId(rawId) : null;
  if (screen === "write") return rawId ? null : boardPath(locale, code);
  if (id === null) return null;
  return screen === "edit" ? boardPath(locale, code, "detail", id) : boardPath(locale, code);
}
