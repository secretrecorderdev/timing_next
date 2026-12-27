import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { getFilteredTradeSummary } from "../../../../shared/lib/tradeSummary.ts";
import { getRiskDailySignal } from "../../../risk/types/riskDaily.ts";
import { selectGlobalLoading, useLoadingStore } from "../../../../shared/store/useLoadingStore.ts";

const require = createRequire(import.meta.url);
const { outputText } = ts.transpileModule(readFileSync(new URL("./TimingPageClient.tsx", import.meta.url), "utf8"), {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
});

function loadPage({ signal, onRiskModal, react, revision = () => 0, refetchTiming = () => {}, refetchRisk = () => {} }) {
  const context = { exports: {}, require: (id) => {
    if (id === "react" && react) return react;
    if (id.endsWith("/useLatestRisk") || id.endsWith("/usePeriodRisk")) throw new Error("이전 위험도 API를 호출하면 안 됩니다.");
    if (id.endsWith("/useRiskDaily")) return { useRiskDaily: (enabled) => {
      assert.notEqual(enabled, false, "모달을 열기 전에도 최신 신호를 조회해야 합니다.");
      return { data: [{ timingDate: 202611209999, risk10Signal: signal }, { timingDate: 202611199999, risk10Signal: 10 }], refetch: refetchRisk, isLoading: false, isError: false };
    } };
    if (id.endsWith("/riskDaily")) return { getRiskDailySignal };
    if (id.endsWith("/RiskDailyModalClient")) return { RiskDailyModalClient: (props) => { onRiskModal?.(props); return "일별 위험도 목록"; } };
    if (id.endsWith("/useTimingTradeItems")) return { useTimingTradeItems: () => ({ items: [], refetch: refetchTiming }) };
    if (id.endsWith("/usePageRefreshStore")) return { usePageRefreshStore: (select) => select({ timingRevision: revision() }) };
    if (id.endsWith("/useLoadingStore")) return { useLoadingStore: (select) => select(useLoadingStore.getState()) };
    if (id.endsWith("/useTradeViewStore")) return { useTradeViewStore: (select) => select({ tradeTypeFilter: "all" }) };
    if (id.endsWith("/tradeTypeFilter")) return { filterTradeItems: (items) => items };
    if (id === "../../../../shared/lib/tradeSummary") return { getFilteredTradeSummary };
    if (id.endsWith("/dateRange")) return { toRangeByPreset: () => ({ startDate: "202611010000", endDate: "202611242359" }), getRangeSummaryLabel: () => "해당 기간", formatDateInputValue: (v) => v };
    if (id.endsWith("/CommonModalClient")) return { default: ({ title, children }) => createElement("section", null, title, children) };
    if (id.endsWith("/CommonDetailGrid")) return { default: () => null };
    for (const name of ["TradeListClient", "TradeDetailModalClient", "DateRangeFilterClient", "PeriodSummaryCardClient"]) {
      if (id.endsWith(`/${name}`)) return { [name]: () => null };
    }
    return require(id);
  } };
  vm.runInNewContext(outputText, context);
  return context.exports.default;
}

for (const [signal, label, color] of [
  [10, "매수 추천", "red"],
  [20, "매수/매도 혼합", "amber"],
  [30, "매도 추천", "blue"],
  [40, "과매도", "orange"],
  [null, "매매 신호", "slate"],
  [99, "매매 신호", "slate"],
]) {
test(`최신 신호 ${signal}의 진입 버튼은 ${label} 문구와 ${color} 색상을 표시한다`, () => {
  let modalProps;
  const Page = loadPage({ signal, onRiskModal: (props) => { modalProps = props; } });
  const html = renderToStaticMarkup(createElement(Page, { today: "2026-11-24" }));
  assert.ok(html.includes(`>${label}</button>`), html);
  assert.ok(html.includes(`text-${color}-700`), html);
  if (signal === 40) {
    assert.ok(html.includes("반등 가능성"), html);
    assert.ok(html.includes("추가 하락 위험"), html);
    assert.ok(html.includes("매수 신호가 아닙니다"), html);
    assert.ok(!html.includes(">매수 추천</button>"), html);
  }
  assert.ok(!html.includes(">위험도</button>"), html);
  assert.ok(html.includes("일별 위험도 목록"), html);
  assert.ok(!html.includes("현재"), html);
  assert.ok(!html.includes("각 위험도 별 매수 통계"), html);
  assert.equal(modalProps.items[0].timingDate, 202611209999);
});
}

test("수동 새로고침은 재진입 시 재실행되지 않고 두 요청이 모두 정리될 때까지 로딩을 유지한다", async () => {
  let revision = 5;
  let ref;
  let effect;
  let finishTiming;
  let failRisk;
  const Page = loadPage({
    revision: () => revision,
    react: {
      useCallback: (fn) => fn,
      useEffect: (fn) => { effect = fn; },
      useMemo: (fn) => fn(),
      useRef: (current) => (ref ??= { current }),
      useState: (value) => [typeof value === "function" ? value() : value, () => {}],
    },
    refetchTiming: () => new Promise((resolve) => { finishTiming = resolve; }),
    refetchRisk: () => new Promise((_, reject) => { failRisk = reject; }),
  });
  const visible = () => selectGlobalLoading(useLoadingStore.getState());
  Page({ today: "2026-11-24" });
  assert.equal(effect(), undefined);
  assert.equal(visible(), false);
  revision++;
  Page({ today: "2026-11-24" });
  const cleanup = effect();
  try {
    assert.equal(visible(), true);
    failRisk(new Error("test failure"));
    await new Promise(setImmediate);
    assert.equal(visible(), true);
    finishTiming();
    await new Promise(setImmediate);
    assert.equal(visible(), false);
  } finally {
    cleanup();
  }
});
