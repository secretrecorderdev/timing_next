import assert from "node:assert/strict";
import test from "node:test";
import { boardPath, parsePostId, getBoardBackTarget } from "./utils/boardRoutes.ts";
import { toBoardHtml, boardPreview, isBoardImageAllowed, MAX_BOARD_IMAGE_BYTES } from "./utils/boardContent.ts";

 test("board URLs preserve the locale and canonical board code", () => {
  assert.equal(boardPath("en", "free"), "/en/board/free");
  assert.equal(boardPath("ko", "inquiry", "edit", 4), "/ko/board/edit/inquiry/4");
  assert.equal(getBoardBackTarget("/en/board/edit/free/4"), "/en/board/detail/free/4");
  assert.equal(getBoardBackTarget("/ko/board/detail/trade/12"), "/ko/board/trade");
  assert.equal(getBoardBackTarget("/ko/board/trade"), null);
  for (const invalid of ["0", "-1", "01", "1e1", "9007199254740992"]) assert.equal(parsePostId(invalid), null);
  assert.equal(parsePostId("12"), 12);
});

test("legacy text is escaped while rich posts preserve only allowlisted formatting and links", () => {
  assert.equal(toBoardHtml("<strong>legacy</strong>\nnext", "TEXT", "post"), "<p>&lt;strong&gt;legacy&lt;/strong&gt;<br />next</p>");
  const rich = toBoardHtml('<p onclick="x"><strong>hello</strong> <a href="https://example.com" target="evil">site</a></p>', "HTML", "post");
  assert.match(rich, /<strong>hello<\/strong>/);
  assert.match(rich, /href="https:\/\/example.com" target="_blank" rel="noopener noreferrer nofollow"/);
  assert.doesNotMatch(rich, /onclick|evil/);
  assert.equal(toBoardHtml('<a href="https://example.com">comment</a>', "HTML", "comment"), "comment");
  assert.equal(toBoardHtml('<img src="data:image/svg+xml;base64,PHN2Zz4=">', "HTML", "post"), "");
  assert.equal(boardPreview("say <b>hello</b>", "TEXT"), "say <b>hello</b>");
  assert.equal(boardPreview("<p>say <b>hello</b></p>", "HTML"), "say hello");
});

test("pasted raster image sizes use the inclusive Realfont limit", () => {
  assert.equal(isBoardImageAllowed({ type: "image/png", size: MAX_BOARD_IMAGE_BYTES }), true);
  assert.equal(isBoardImageAllowed({ type: "image/png", size: MAX_BOARD_IMAGE_BYTES + 1 }), false);
  assert.equal(isBoardImageAllowed({ type: "image/svg+xml", size: 10 }), false);
});
