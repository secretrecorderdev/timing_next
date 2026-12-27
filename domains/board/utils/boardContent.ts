import sanitizeHtml from "sanitize-html";

export type ContentFormat = "TEXT" | "HTML";
export type ContentKind = "post" | "comment";
export const MAX_BOARD_IMAGE_BYTES = 3 * 1024 * 1024;
const raster = /^image\/(?:png|jpeg|gif|webp|avif)$/i;
const imageData = /^data:image\/(?:png|jpeg|gif|webp|avif);base64,([A-Za-z0-9+/]+={0,2})$/i;
const holdingsClass = "kiwoom-holdings";
export function isBoardImageAllowed(file: { type: string; size: number }) {
  return raster.test(file.type) && file.size > 0 && file.size <= MAX_BOARD_IMAGE_BYTES;
}
export function boardImageDataBytes(src: unknown) {
  const match = typeof src === "string" ? src.match(imageData) : null;
  if (!match || match[1].length % 4 !== 0) return null;
  return match[1].length * 3 / 4 - (match[1].match(/=+$/)?.[0].length ?? 0);
}
export function isBoardHttpUrl(value: string) {
  try { return ["http:", "https:"].includes(new URL(value).protocol); } catch { return false; }
}
export function sanitizeBoardHtml(value: string, kind: ContentKind) {
  return sanitize(value, kind, false);
}

function sanitize(value: string, kind: ContentKind, allowTables: boolean) {
  return sanitizeHtml(value, {
    allowedTags: ["p", "br", "strong", "b", "em", "i", "u", "s", "strike", "ul", "ol", "li", "blockquote", "code", "pre", "span", "img", "hr", "h1", "h2", "h3", "h4", "h5", "h6",
      ...(kind === "post" ? ["a"] : []), ...(allowTables ? ["table", "thead", "tbody", "tr", "th", "td"] : [])],
    allowedAttributes: { p: ["style"], span: ["style"], ol: ["start"], img: ["src", "alt"], a: ["href", "target", "rel"] },
    ...(allowTables ? { allowedClasses: { table: [holdingsClass] } } : {}),
    allowedStyles: { "*": {
      color: [/^#[0-9a-f]{3,8}$/i, /^rgba?\([0-9,.\s]+\)$/i],
      "font-size": [/^(14|16|18|20|24|28|32)px$/],
    } },
    allowedSchemes: ["http", "https", "data"],
    allowProtocolRelative: false,
    transformTags: {
      a: (_tag, { href }): sanitizeHtml.Tag => isBoardHttpUrl(href)
        ? { tagName: "a", attribs: { href, target: "_blank", rel: "noopener noreferrer nofollow" } }
        : { tagName: "span", attribs: {} },
    },
    exclusiveFilter: ({ tag, attribs }) => {
      if (tag !== "img") return false;
      const bytes = boardImageDataBytes(attribs.src);
      return bytes === null || bytes > MAX_BOARD_IMAGE_BYTES;
    },
  });
}
const escapeText = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export function toBoardHtml(value: string, format: ContentFormat | undefined, kind: ContentKind) {
  return format === "HTML" ? sanitizeBoardHtml(value, kind) : `<p>${escapeText(value).replace(/\r\n?|\n/g, "<br />")}</p>`;
}
export function renderBoardHtml(value: string, format: ContentFormat | undefined, kind: ContentKind) {
  if (kind !== "post" || format !== "HTML") return toBoardHtml(value, format, kind);
  // After sanitizing, a table is bare or carries only the exact holdings token.
  // Add the focusable wrapper here rather than allowing it in submitted HTML.
  return sanitize(value, kind, true).replaceAll(/<table( class="kiwoom-holdings")?>/g, (table, holdings) =>
    `<div class="board-table-scroll${holdings ? " board-table-scroll--holdings" : ""}" tabindex="0">${table}`)
    .replaceAll("</table>", "</table></div>");
}
export function boardPreview(value: string, format?: ContentFormat) {
  if (format !== "HTML") return value;
  const text = sanitizeHtml(value.replace(/<[^>]*$/, "").replace(/<\/?(?:p|li|br|h[1-6])\b[^>]*>/gi, " "), { allowedTags: [], allowedAttributes: {} });
  const entities: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&nbsp;": " ", "&#39;": "'", "&#x27;": "'" };
  return text.replace(/&(?:amp|lt|gt|quot|nbsp|#39|#x27);/gi, (entity) => entities[entity.toLowerCase()]).replace(/\s+/g, " ").trim();
}
