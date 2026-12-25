import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

function setup(response = { code: "SUCCESS", data: { postId: 41 } }) {
  const source = new URL("./boardApi.ts", import.meta.url);
  assert.ok(existsSync(source), "Board API client is not implemented");
  const { outputText } = ts.transpileModule(readFileSync(source, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const calls = [];
  const context = { exports: {}, require: (id) => {
    if (id === "./boardEndpoints") {
      const source = readFileSync(new URL("./boardEndpoints.ts", import.meta.url), "utf8");
      const context = { exports: {} };
      vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, context);
      return context.exports;
    }
    assert.equal(id, "@/shared/api/axiosRequest");
    return { apiRequest: async (path, options) => {
      calls.push([path, JSON.parse(JSON.stringify(options))]);
      return response;
    } };
  } };
  vm.runInNewContext(outputText, context);
  return { api: context.exports, calls };
}

test("reads categories, a zero-based list page, detail and comments without write side effects", async () => {
  const { api, calls } = setup();
  const signal = new AbortController().signal;
  await api.getBoards(signal);
  await api.getPosts("free", 2, signal);
  await api.getPost("free", 41, signal);
  await api.getComments("free", 41, signal);
  assert.deepEqual(calls, [
    ["/boards", { method: "GET", signal: {} }],
    ["/boards/free/posts", { method: "GET", params: { page: 2, size: 20 }, signal: {} }],
    ["/boards/free/posts/41", { method: "GET", signal: {} }],
    ["/boards/free/posts/41/comments", { method: "GET", signal: {} }],
  ]);
});

test("sends explicit post and comment mutations with only contract fields", async () => {
  const { api, calls } = setup();
  const post = { title: "A", content: "B", secret: true, notice: false };
  assert.equal((await api.createPost("inquiry", post)).postId, 41);
  await api.updatePost("inquiry", 41, post);
  await api.deletePost("inquiry", 41);
  await api.createComment("inquiry", 41, "Reply", 9);
  await api.createComment("inquiry", 41, "Root", null);
  await api.updateComment("inquiry", 41, 9, "Edited");
  await api.deleteComment("inquiry", 41, 9);
  const path = "/boards/inquiry/posts";
  assert.deepEqual(calls, [
    [path, { method: "POST", body: post }],
    [`${path}/41`, { method: "PATCH", body: post }],
    [`${path}/41`, { method: "DELETE" }],
    [`${path}/41/comments`, { method: "POST", body: { content: "Reply", parentCommentId: 9 } }],
    [`${path}/41/comments`, { method: "POST", body: { content: "Root", parentCommentId: null } }],
    [`${path}/41/comments/9`, { method: "PATCH", body: { content: "Edited" } }],
    [`${path}/41/comments/9`, { method: "DELETE" }],
  ]);
});

test("adds guest identity only to explicit guest views and uses idempotent like verbs", async () => {
  const { api, calls } = setup();
  await api.recordView("trade", 41, "opaque-id");
  await api.recordView("trade", 41);
  await api.setLiked("trade", 41, true);
  await api.setLiked("trade", 41, false);
  const path = "/boards/trade/posts/41";
  assert.deepEqual(calls, [
    [`${path}/view`, { method: "POST", headers: { "X-Guest-Id": "opaque-id" }, skipBearer: true }],
    [`${path}/view`, { method: "POST" }],
    [`${path}/like`, { method: "PUT" }],
    [`${path}/like`, { method: "DELETE" }],
  ]);
});

test("rejects a non-success Timing envelope rather than treating it as empty data", async () => {
  const { api } = setup({ code: "FORBIDDEN", data: [] });
  await assert.rejects(api.getBoards(), /FORBIDDEN/);
});

test("public hydration reads bypass the bearer and rich mutations carry an explicit format", async () => {
  const { api, calls } = setup();
  await api.getPosts("free", 0, undefined, true);
  await api.getPost("free", 41, undefined, true);
  await api.getComments("free", 41, undefined, true);
  assert.ok(calls.every(([, options]) => options.skipBearer === true));
  await api.createPost("free", { title: "Rich", content: "<p>Post</p>", contentFormat: "HTML", secret: false, notice: false });
  await api.createComment("free", 41, "<p>Reply</p>", 9, "HTML");
  await api.updateComment("free", 41, 9, "<p>Edit</p>", "HTML");
  assert.ok(calls.slice(3).every(([, options]) => options.body.contentFormat === "HTML"));
});
