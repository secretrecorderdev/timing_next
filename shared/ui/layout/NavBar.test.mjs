import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const source = readFileSync(new URL("./NavBar.tsx", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
});

function readTabs(pathname, count, options = {}) {
  const context = {
    exports: {},
    require(id) {
      if (id === "next/navigation") return { usePathname: () => pathname };
      if (id === "next/link") return "a";
      if (id === "react") return { useEffect: (effect) => effect(), useSyncExternalStore: () => options.lastVisit ?? null };
      if (id === "@tanstack/react-query") return { useQuery: (query) => { options.onQuery?.(query); return { data: count }; } };
      if (id.endsWith("/boardApi")) return { getRecentPublicPostCount: options.onFetch ?? (() => {}) };
      if (id.endsWith("/boardVisit")) return { recordBoardVisit: () => options.onVisit?.() };

      if (id.endsWith("/colors")) return { textColorMap: { primary: {}, muted: {} } };
      if (id === "react-i18next") return { useTranslation: () => ({ t: (key) => key }) };
      return require(id);
    },
  };
  vm.runInNewContext(outputText, context);
  return Array.from(context.exports.default().props.children.props.children, (tab) => tab.props);
}

test("게시판을 포함한 네 탭을 순서대로 표시하고 현재 경로를 표시한다", () => {
  const tabs = readTabs("/en/board");
  assert.deepEqual(tabs.map((tab) => tab.href), ["/en/timing", "/en/hold", "/en/item", "/en/board"]);
  assert.deepEqual(tabs.filter((tab) => tab["aria-current"]).map((tab) => tab.href), ["/en/board"]);
});

test("종목 상세에서도 개별 주식 탭이 활성화된다", () => {
  assert.equal(readTabs("/ko/item/005930").find((tab) => tab["aria-current"])?.href, "/ko/item");
});

test("게시판 탭은 신규 글이 있을 때만 숫자 대신 주황색 점을 표시한다", () => {
  for (const count of [1, 103]) {
    const tabs = readTabs("/ko/timing", count);
    const board = tabs.find((tab) => tab.href === "/ko/board");
    assert.ok(tabs.filter((tab) => tab !== board).every((tab) => typeof tab.children === "string"));

    assert.equal(board["aria-label"], "게시판, 최근 24시간 새 글 있음");
    const [label, dot] = board.children.props.children;
    assert.equal(label, "게시판");
    assert.equal(dot.props.children, undefined);
    assert.equal(dot.props["aria-hidden"], "true");
    assert.match(dot.props.className, /size-\[6px\].*rounded-full.*bg-\[#F97316\]/);
  }
  for (const count of [0, undefined]) {
    assert.equal(readTabs("/ko/timing", count).find((tab) => tab.href === "/ko/board").children, "게시판");
  }
});

test("게시판 진입은 방문을 기록하고 기존 점을 숨기며, 나가면 새 방문 기준을 사용한다", () => {
  let visits = 0;
  const board = readTabs("/ko/board/all", 4, { onVisit: () => visits++, onQuery: (q) => assert.equal(q.enabled, false) }).at(-1);
  assert.equal(visits, 1);
  assert.equal(board.children, "게시판");
  const signal = new AbortController().signal;
  let fetched;
  readTabs("/ko/timing", 0, { lastVisit: 123, onFetch: (...args) => { fetched = args; }, onQuery: (q) => {
    assert.equal(q.enabled, true);
    assert.deepEqual(Array.from(q.queryKey), ["recent-public-post-count", 123]);
    q.queryFn({ signal });
  } });
  assert.deepEqual(fetched, [123, signal]);
});

test("Tailwind semantic colors와 루트 CSS 변수는 공통 토큰에 연결된다", () => {
  const css = readFileSync(new URL("../../../app/globals.css", import.meta.url), "utf8");
  const layout = readFileSync(new URL("../../../app/[locale]/layout.tsx", import.meta.url), "utf8");

  assert.match(css, /--color-primary:\s*var\(--app-color-primary\)/);
  assert.match(css, /--color-secondary:\s*var\(--app-color-secondary\)/);
  assert.match(layout, /style=\{themeColorCssVariables\}/);
});
