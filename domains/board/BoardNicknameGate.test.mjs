import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

function mount(getBoardNickname, canWrite = true, { authenticated = true, code = "free", pending = false } = {}) {
  const calls = [];
  const states = [];
  const refs = [];
  let index = 0;
  let scope = "member";
  const routes = [];
  const props = { code, locale: "ko", initial: {}, viewer: { queryScope: scope, nicknameScope: authenticated ? scope : null, authenticated, pending } };
  const jsx = (type, props) => ({ type, props });
  const modules = {
    react: {
      useState(initial) { const i = index++; if (!(i in states)) states[i] = initial; return [states[i], (value) => { states[i] = value; }]; },
      useRef(initial) { const i = index++; return refs[i] ??= { current: initial }; },
      useEffect() {},
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "@tanstack/react-query": {
      useInfiniteQuery: () => ({ isSuccess: true, data: { pages: [{ canWrite, items: [] }] } }),
    },
    antd: { Button: "Button", Alert: "Alert", Card: "Card" },
    "next/navigation": { useRouter: () => ({ push: (path) => routes.push(path) }) },
    "react-i18next": { useTranslation: () => ({ t: (key) => key }) },
    "../../utils/boardRoutes": { boardPath: (locale, code, screen) => `/${locale}/board/${screen}/${code}` },
    "@/shared/store/useAuthStore": { useAuthStore: { getState: () => ({ scope }) } },
    "../../api/nicknameApi": { getNicknameScope: (state) => state.scope, getBoardNickname: (...args) => { calls.push(args); return getBoardNickname(...args); } },
    "../shared/feedback/NicknameRequired": { NicknameRequired: "NicknameRequired" },
    "@/shared/ui/components/common/CommonModalClient": { default: "CommonModalClient" },
  };
  function load(path) {
    const file = new URL(path, import.meta.url);
    const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
    });
    const context = { exports: {}, AbortController, require: (id) => modules[id] ?? {} };
    vm.runInNewContext(outputText, context);
    return context.exports;
  }
  modules["./useBoardList"] = load("./ui/list/useBoardList.ts");
  const { BoardCategory } = load("./ui/list/BoardListPageClient.tsx");
  function find(predicate) {
    index = 0;
    const walk = (node) => Array.isArray(node) ? node.map(walk).find(Boolean)
      : node && typeof node === "object" ? (predicate(node) ? node : walk(node.props.children) ?? walk(node.props.description)) : undefined;
    return walk(BoardCategory(props));
  }
  return { calls, routes, find, click: () => find((node) => node.props.children === "board.newPost").props.onClick(), switchAccount: () => { scope = "other"; } };
}

const flush = () => new Promise((done) => setImmediate(done));
test("New post performs a fresh lookup; a suggestion alone links to settings and never opens the editor", async () => {
  const board = mount(async () => ({ nickname: null, suggestedNickname: "Google name" }));
  assert.equal(board.routes.length, 0);
  assert.equal(board.calls.length, 0);
  board.click();
  await flush();
  assert.equal(board.calls.length, 1);
  assert.equal(board.routes.length, 0);
  assert.ok(board.find(({ type }) => type === "NicknameRequired"));
});

test("a pending lookup coalesces rapid clicks and opens the editor only with a saved nickname", async () => {
  let resolve;
  const board = mount(() => new Promise((done) => { resolve = done; }));
  board.click();
  board.click();
  assert.equal(board.calls.length, 1);
  assert.equal(board.routes.length, 0);
  resolve({ nickname: "Board name" });
  await flush();
  assert.deepEqual(board.routes, ["/ko/board/write/free"]);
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
  assert.equal(board.routes.length, 0);
  board.click();
  board.switchAccount();
  resolve({ nickname: "Old account" });
  await flush();
  assert.equal(board.routes.length, 0);
});

test("a read-only board exposes no new post action and makes no nickname lookup", () => {
  const board = mount(() => assert.fail("unexpected lookup"), false);
  assert.equal(board.find(({ props }) => props.children === "board.newPost"), undefined);
  assert.equal(board.calls.length, 0);
});

test("notice and algorithm honor only the authenticated server's explicit write permission", async () => {
  for (const code of ["notice", "algorithm"]) {
    const allowed = mount(async () => ({ nickname: "Board name" }), true, { code });
    allowed.click();
    await flush();
    assert.deepEqual(allowed.routes, [`/ko/board/write/${code}`]);
    for (const permission of [false, "true", "false"]) {
      const denied = mount(() => assert.fail("unexpected lookup"), permission, { code });
      assert.equal(denied.find(({ props }) => props.children === "board.newPost"), undefined);
    }
  }
});

test("guest write offers sign-in navigation or cancel without looking up a nickname", () => {
  const board = mount(() => assert.fail("unexpected lookup"), false, { authenticated: false });
  const modal = () => board.find(({ type, props }) => type === "CommonModalClient" && props.open);
  board.click();
  assert.equal(modal().props.title, "board.writeSignIn");
  assert.equal(modal().props.confirmText, "board.moveToLogin");
  assert.equal(modal().props.cancelText, "board.cancel");
  modal().props.onCancel();
  assert.equal(modal(), undefined);
  assert.deepEqual(board.routes, []);
  board.click();
  modal().props.onConfirm();
  assert.deepEqual(board.routes, ["/ko/login"]);
  assert.equal(board.calls.length, 0);
  for (const options of [{ code: "all" }, { code: "notice" }, { code: "algorithm" }, { pending: true }]) {
    const readOnly = mount(() => assert.fail("unexpected lookup"), false, { authenticated: false, ...options });
    assert.equal(readOnly.find(({ props }) => props.children === "board.newPost"), undefined);
  }
});
