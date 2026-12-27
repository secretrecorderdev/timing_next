import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import * as content from "../../utils/boardContent.ts";
import * as routes from "../../utils/boardRoutes.ts";

const views = {
  BoardContent: "../detail/content/BoardContent",
  PostRowsClient: "../list/list/PostRowsClient",
  CommentRowsClient: "../detail/comment/CommentRowsClient",
  PostTitleTags: "./title/PostTitleTags",
};

function loadView(source) {
  assert.ok(existsSync(source), "Board views are not implemented");
  const { outputText } = ts.transpileModule(readFileSync(source, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  });
  const load = createRequire(import.meta.url);
  const context = { exports: {}, require: (id) => {
    if (id.startsWith(".")) return loadView(new URL(`${id}.tsx`, source));
    return ({ "@/domains/board/utils/boardContent": content, "@/domains/board/utils/boardRoutes": routes, "@/domains/board/utils/boardListNavigation": {} })[id] ?? load(id);
  } };
  vm.runInNewContext(outputText, context);
  return context.exports;
}

function render(name, props) {
  const component = loadView(new URL(`${views[name]}.tsx`, import.meta.url))[name];
  return renderToStaticMarkup(createElement(component, { t: (key) => key, ...props }));
}

const row = {
  postId: 4, title: '<img src=x onerror="oops">', contentPreview: 'not shown', authorNickname: 'Ada',
  createdAt: '2026-01-02T09:30:01', commentCount: 4, viewCount: 20, likeCount: 2, secret: true, notice: true,
};

test("post detail preserves bare table markup inside a dedicated scroll container", () => {
  const table = '<table class="source" style="width:999px"><thead><tr><th>종목</th></tr></thead><tbody><tr><td id="source"><span style="color:#e5484d">삼성전자</span></td></tr></tbody></table>';
  const html = render("BoardContent", { content: `<p>요약</p>${table}<p>다음 문단</p>`, format: "HTML", kind: "post" });
  assert.match(html, /<p>요약<\/p><div class="board-table-scroll" tabindex="0"><table><thead><tr><th>종목<\/th><\/tr><\/thead><tbody><tr><td><span style="color:#e5484d">삼성전자<\/span><\/td><\/tr><\/tbody><\/table><\/div><p>다음 문단<\/p>/);
  assert.doesNotMatch(html, /class="source"|id="source"|999px/);
});

test("only the exact holdings class on post tables opts into the dedicated wrapper", () => {
  const html = render("BoardContent", {
    content: '<div class="board-table-scroll--holdings"><table class="other kiwoom-holdings" style="width:999px" id="source"><tr><td class="kiwoom-holdings">종목</td><td><span style="color:#e5484d">+3.25%</span></td></tr></table></div>'
      + '<table class="kiwoom-holdings-extra KIWOOM-HOLDINGS"><tr><td>일반 표</td></tr></table>',
    format: "HTML", kind: "post",
  });
  assert.ok(html.includes('<div class="board-table-scroll board-table-scroll--holdings" tabindex="0"><table class="kiwoom-holdings"><tr><td>종목</td><td><span style="color:#e5484d">+3.25%</span></td></tr></table></div>'));
  assert.ok(html.includes('<div class="board-table-scroll" tabindex="0"><table><tr><td>일반 표</td></tr></table></div>'));
  assert.doesNotMatch(html, /other|source|999px|kiwoom-holdings-extra|KIWOOM-HOLDINGS/);
});

test("only rendered comments use compact image styling", () => {
  const props = { content: "<p>Image</p>", format: "HTML" };
  assert.match(render("BoardContent", { ...props, kind: "comment" }), /class="board-rich-body board-rich-body--comment text-sm"/);
  assert.doesNotMatch(render("BoardContent", { ...props, kind: "post" }), /board-rich-body--comment/);
});

test("table markup is still excluded from comments, editor HTML, and plain-text posts", () => {
  const table = "<table><tr><td>종목</td></tr></table>";
  for (const input of [table, table.replace("<table>", '<table class="kiwoom-holdings">')]) {
    assert.doesNotMatch(render("BoardContent", { content: input, format: "HTML", kind: "comment" }), /<table\b|board-table-scroll|kiwoom-holdings/);
    assert.doesNotMatch(content.sanitizeBoardHtml(input, "post"), /<table\b|kiwoom-holdings/);
  }
  assert.match(render("BoardContent", { content: table, format: "TEXT", kind: "post" }), /&lt;table&gt;/);
});

test("post cards render a real detail link, a preview, and responsive metadata after the title", () => {
  const html = render("PostRowsClient", { items: [row], locale: "en", code: "free", boardName: "Free" });
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /href="\/en\/board\/detail\/free\/4"[^]*>Free<[^]*anticon-lock[^]*&lt;img[^]*not shown[^]*data-testid="board-post-metadata"[^]*2026-01-02 09:30[^]*Ada[^]*board\.commentCount[^]*board\.viewCount/);
  assert.match(html, /sm:flex-row/);
});

test("aggregate rows link to their original board and show colored category tags", () => {
  const html = render("PostRowsClient", { items: [{ ...row, boardCode: "trade", boardName: "Trades", notice: false }], locale: "en", code: "all", boardName: "All" });
  assert.match(html, /href="\/en\/board\/detail\/trade\/4"/);
  assert.match(html, /ant-tag-solid[^>]*background-color:#4B9F85;color:#FFFFFF[^>]*>Trades<\/span>/);
  assert.match(html, /anticon-lock/);
  assert.match(html, /<h2[^>]*text-\(--foreground\)[^>]*group-hover:text-primary[^>]*>/);
});

test("masked posts retain their category and lock without displaying private fields", () => {
  const html = render("PostRowsClient", { items: [{ ...row, masked: true, boardCode: "free", boardName: "Free" }], locale: "en", code: "all", boardName: "All" });
  assert.match(html, />Free<[^]*anticon-lock[^]*board\.maskedTitle[^]*board\.maskedPreview/);
  assert.doesNotMatch(html, /&lt;img|not shown|Ada|board\.commentCount/);
  assert.doesNotMatch(html, /<a\b|tabindex=/i);
});

test("new badge immediately follows the visible title in aggregate and category lists", () => {
  for (const code of ["all", "free"]) {
    const props = { code, locale: "en", boardName: "Free" };
    const post = { ...row, title: "Fresh title", boardCode: "free", boardName: "Free", recent: true };
    assert.match(render("PostRowsClient", { ...props, items: [post] }), /Fresh title<\/span><span[^>]*aria-label="board\.newPost"[^>]*>N<\/span><\/h2>/);
    for (const item of [{ ...post, recent: false }, { ...post, masked: true }]) {
      assert.doesNotMatch(render("PostRowsClient", { ...props, items: [item] }), /aria-label="board\.newPost"/);
    }
  }
});

test("solid title tags render the exact category colors and white text", () => {
  const colors = { all: "#858D9B", notice: "#D65C60", algorithm: "#6485C4", trade: "#4B9F85", free: "#8C76BD", inquiry: "#BC8749" };
  for (const [code, color] of Object.entries(colors)) {
    const html = render("PostTitleTags", { code, boardName: code, notice: false, secret: false });
    assert.match(html, new RegExp(`ant-tag-solid[^>]*background-color:${color};color:#FFFFFF[^>]*>${code}</span>`));
  }
});

test("comments preserve reply context and hide deleted content and actions", () => {
  const root = { commentId: 1, parentCommentId: null, authorNickname: 'Ada', createdAt: row.createdAt, content: 'do not display', canEdit: true, deleted: true };
  const reply = { ...root, commentId: 2, parentCommentId: 1, content: '<script>oops</script>', canEdit: false, deleted: false };
  const html = render("CommentRowsClient", { items: [reply, root], canInteract: true, act() {} });
  assert.match(html, /board\.deletedComment[^]*&lt;script&gt;oops&lt;\/script&gt;/);
  assert.doesNotMatch(html, /do not display|<script|board\.edit|board\.delete</);
});

test("comment actions follow server capabilities and replies do not get nested reply actions", () => {
  const root = { commentId: 1, parentCommentId: null, authorNickname: 'Ada', createdAt: row.createdAt, content: 'Root', canEdit: true, deleted: false };
  const reply = { ...root, commentId: 2, parentCommentId: 1, content: 'Reply', canEdit: false };
  const props = { items: [root, reply], act() {} };
  const authenticated = render("CommentRowsClient", { ...props, canInteract: true });
  assert.equal((authenticated.match(/>board\.reply</g) ?? []).length, 1);
  assert.equal((authenticated.match(/aria-label="board\.editComment"/g) ?? []).length, 1);
  assert.doesNotMatch(render("CommentRowsClient", { ...props, canInteract: false }), /<button/);
});
