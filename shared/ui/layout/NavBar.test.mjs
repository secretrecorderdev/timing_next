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

function readTabs(pathname) {
  const context = {
    exports: {},
    require(id) {
      if (id === "next/navigation") return { usePathname: () => pathname };
      if (id === "next/link") return "a";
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

test("Tailwind semantic colors와 루트 CSS 변수는 공통 토큰에 연결된다", () => {
  const css = readFileSync(new URL("../../../app/globals.css", import.meta.url), "utf8");
  const layout = readFileSync(new URL("../../../app/[locale]/layout.tsx", import.meta.url), "utf8");

  assert.match(css, /--color-primary:\s*var\(--app-color-primary\)/);
  assert.match(css, /--color-secondary:\s*var\(--app-color-secondary\)/);
  assert.match(layout, /style=\{themeColorCssVariables\}/);
});
