import sanitizeHtml from "sanitize-html";

export type ContentFormat = "TEXT" | "HTML";
export type ContentKind = "post" | "comment";
export const MAX_BOARD_IMAGE_BYTES = 3 * 1024 * 1024;
const raster = /^image\/(?:png|jpeg|gif|webp|avif)$/i;
const imageData = /^data:image\/(?:png|jpeg|gif|webp|avif);base64,([A-Za-z0-9+/]+={0,2})$/i;
export function isBoardImageAllowed(file: { type: string; size: number }) {
  return raster.test(file.type) && file.size > 0 && file.size <= MAX_BOARD_IMAGE_BYTES;
}
export function isBoardHttpUrl(value: string) {
  try { return ["http:", "https:"].includes(new URL(value).protocol); } catch { return false; }
}
export function sanitizeBoardHtml(value: string, kind: ContentKind) {
  return sanitizeHtml(value, {
    allowedTags: ["p", "br", "strong", "b", "em", "i", "u", "s", "strike", "ul", "ol", "li", "blockquote", "code", "pre", "span", "img", "hr", "h1", "h2", "h3", "h4", "h5", "h6", ...(kind === "post" ? ["a"] : [])],
    allowedAttributes: { p: ["style"], span: ["style"], ol: ["start"], img: ["src", "alt"], a: ["href", "target", "rel"] },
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
      const match = attribs.src?.match(imageData);
      return !match || match[1].length % 4 !== 0 || (match[1].length * 3 / 4 - (match[1].match(/=+$/)?.[0].length ?? 0)) > MAX_BOARD_IMAGE_BYTES;
    },
  });
}
const escapeText = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export function toBoardHtml(value: string, format: ContentFormat | undefined, kind: ContentKind) {
  return format === "HTML" ? sanitizeBoardHtml(value, kind) : `<p>${escapeText(value).replace(/\r\n?|\n/g, "<br />")}</p>`;
}
export function boardPreview(value: string, format?: ContentFormat) {
  if (format !== "HTML") return value;
  const text = sanitizeHtml(value.replace(/<[^>]*$/, "").replace(/<\/?(?:p|li|br|h[1-6])\b[^>]*>/gi, " "), { allowedTags: [], allowedAttributes: {} });
  const entities: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&nbsp;": " ", "&#39;": "'", "&#x27;": "'" };
  return text.replace(/&(?:amp|lt|gt|quot|nbsp|#39|#x27);/gi, (entity) => entities[entity.toLowerCase()]).replace(/\s+/g, " ").trim();
}
