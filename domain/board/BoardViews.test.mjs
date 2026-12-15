import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

function render(name, props) {
  const source = new URL("./BoardViews.tsx", import.meta.url);
  assert.ok(existsSync(source), "Board views are not implemented");
  const { outputText } = ts.transpileModule(readFileSync(source, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  });
  const context = { exports: {}, require: createRequire(import.meta.url) };
  vm.runInNewContext(outputText, context);
  return renderToStaticMarkup(createElement(context.exports[name], { t: (key) => key, ...props }));
}

const row = {
  postId: 4, title: '<img src=x onerror="oops">', contentPreview: 'not shown', authorNickname: 'Ada',
  createdAt: '2026-01-02T09:30:01', commentCount: 4, viewCount: 20, likeCount: 2, secret: true, notice: true,
};

test("post rows render title as text with mobile metadata below and separate desktop columns", () => {
  const html = render("PostRows", { items: [row], openPost() {} });
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;img[^]*board\.secret[^]*board\.pinned[^]*class="[^" ]*(?: [^"]*)?sm:hidden"[^]*2026-01-02 09:30[^]*Ada/);
  assert.match(html, /sm:contents/);
  assert.match(html, /board\.comments/);
  assert.match(html, /board\.views/);
});

test("comments preserve reply context and hide deleted content and actions", () => {
  const root = { commentId: 1, parentCommentId: null, authorNickname: 'Ada', createdAt: row.createdAt, content: 'do not display', canEdit: true, deleted: true };
  const reply = { ...root, commentId: 2, parentCommentId: 1, content: '<script>oops</script>', canEdit: false, deleted: false };
  const html = render("CommentRows", { items: [reply, root], canInteract: true, act() {} });
  assert.match(html, /board\.deletedComment[^]*&lt;script&gt;oops&lt;\/script&gt;/);
  assert.doesNotMatch(html, /do not display|<script|board\.edit|board\.delete</);
});

test("comment actions follow server capabilities and replies do not get nested reply actions", () => {
  const root = { commentId: 1, parentCommentId: null, authorNickname: 'Ada', createdAt: row.createdAt, content: 'Root', canEdit: true, deleted: false };
  const reply = { ...root, commentId: 2, parentCommentId: 1, content: 'Reply', canEdit: false };
  const props = { items: [root, reply], act() {} };
  const authenticated = render("CommentRows", { ...props, canInteract: true });
  assert.equal((authenticated.match(/<button[^>]*><span>board\.reply</g) ?? []).length, 1);
  assert.equal((authenticated.match(/>board\.edit</g) ?? []).length, 1);
  assert.doesNotMatch(render("CommentRows", { ...props, canInteract: false }), /<button/);
});
