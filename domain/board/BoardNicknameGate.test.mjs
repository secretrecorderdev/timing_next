import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

function mount(getBoardNickname, canWrite = true) {
  const file = new URL("./BoardPageClient.tsx", import.meta.url);
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8") + "\nexport { BoardCategory };", {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  });
  const calls = [];
  const states = [];
  const refs = [];
  let index = 0;
  let scope = "member";
  const props = { board: { boardCode: "FREE" }, scope, nicknameScope: scope, locale: "ko", authenticated: true, t: (key) => key };
  const jsx = (type, props) => ({ type, props });
  const modules = {
    react: {
      useState(initial) { const i = index++; if (!(i in states)) states[i] = initial; return [states[i], (value) => { states[i] = value; }]; },
      useRef(initial) { const i = index++; return refs[i] ??= { current: initial }; },
      useEffect() {},
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "@tanstack/react-query": {
      useQueryClient: () => ({}),
      useQuery: () => ({ isSuccess: true, data: { canWrite, canPin: false, items: [] } }),
    },
    antd: { Button: "Button", Alert: "Alert" },
    "next/link": { default: "Link" },
    "@/shared/store/useAuthStore": { useAuthStore: { getState: () => ({ scope }) } },
    "./api/nicknameApi": { getNicknameScope: (state) => state.scope, getBoardNickname: (...args) => { calls.push(args); return getBoardNickname(...args); } },
    "./BoardForms": { PostForm: "PostForm" },
  };
  const context = { exports: {}, AbortController, require: (id) => modules[id] ?? {} };
  vm.runInNewContext(outputText, context);
  function find(predicate) {
    index = 0;
    const walk = (node) => Array.isArray(node) ? node.map(walk).find(Boolean)
      : node && typeof node === "object" ? (predicate(node) ? node : walk(node.props.children) ?? walk(node.props.description)) : undefined;
    return walk(context.exports.BoardCategory(props));
  }
  return { calls, find, click: () => find((node) => node.props.children === "board.newPost").props.onClick(), switchAccount: () => { scope = "other"; } };
}

const flush = () => new Promise((done) => setImmediate(done));
const composer = ({ type }) => type === "PostForm";

test("New post performs a fresh lookup; a suggestion alone links to settings and never opens the editor", async () => {
  const board = mount(async () => ({ nickname: null, suggestedNickname: "Google name" }));
  assert.equal(board.find(composer), undefined);
  assert.equal(board.calls.length, 0);
  board.click();
  await flush();
  assert.equal(board.calls.length, 1);
  assert.equal(board.find(composer), undefined);
  assert.equal(board.find(({ type }) => type === "Link").props.href, "/ko/board/nickname");
});

test("a pending lookup coalesces rapid clicks and opens the editor only with a saved nickname", async () => {
  let resolve;
  const board = mount(() => new Promise((done) => { resolve = done; }));
  board.click();
  board.click();
  assert.equal(board.calls.length, 1);
  assert.equal(board.find(composer), undefined);
  resolve({ nickname: "Board name" });
  await flush();
  assert.ok(board.find(composer));
});

test("failed lookups allow retry but stale results cannot open the editor after an account switch", async () => {
  let resolve;
  let failed = false;
  const board = mount(() => {
    if (!failed) { failed = true; return Promise.reject(new Error("offline")); }
    return new Promise((done) => { resolve = done; });
  });
  board.click();
  await flush();
  assert.ok(board.find(({ props }) => props.title === "board.nickname.checkError"));
  assert.equal(board.find(composer), undefined);
  board.click();
  board.switchAccount();
  resolve({ nickname: "Old account" });
  await flush();
  assert.equal(board.find(composer), undefined);
});

test("a read-only board exposes no new post action and makes no nickname lookup", () => {
  const board = mount(() => assert.fail("unexpected lookup"), false);
  assert.equal(board.find(({ props }) => props.children === "board.newPost"), undefined);
  assert.equal(board.calls.length, 0);
});
