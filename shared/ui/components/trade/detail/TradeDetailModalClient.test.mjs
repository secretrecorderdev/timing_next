import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";
import { renderToStaticMarkup } from "react-dom/server";

const require = createRequire(import.meta.url);
const source = readFileSync(new URL("./TradeDetailModalClient.tsx", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
});
const context = {
  exports: {},
  require: (id) => {
    if (id.endsWith("/CommonModalClient")) return {
      default: ({ children, width }) => require("react").createElement(
        "div",
        { "data-modal-width": width },
        children,
      ),
    };
    if (id.endsWith("/CommonDetailGrid")) return {
      default: ({ items }) => items.map(({ label, value }) => `${label}: ${value}`).join(" | "),
    };
    if (id.endsWith("/CommonUtils")) return { cn: (...classes) => classes.join(" ") };
    if (id === "./actions/TradeActionButtonsClient") return { TradeActionButtonsClient: () => null };
    return require(id);
  },
};
vm.runInNewContext(outputText, context);
const { TradeDetailModalClient } = context.exports;

function createTradeItem(overrides = {}) {
  return {
    buyState: 1,
    code: "005930",
    name: "삼성전자",
    buyPrice: 10000,
    currentPrice: 12000,
    holdingDays: 3,
    profit: 2,
    buyDateTime: "2026-10-24 09:00",
    ...overrides,
  };
}

test("수익률 상세 모달은 웹에서 최대 너비를 제한한다", () => {
  const html = renderToStaticMarkup(TradeDetailModalClient({
    open: true,
    onClose() {},
    item: createTradeItem(),
  }));

  assert.ok(html.includes('data-modal-width="448"'), html);
});

for (const buyState of [1, 11]) {
  test(`진행 중 유형 ${buyState}의 기준 시각과 기준 가격을 표시한다`, () => {
    const html = renderToStaticMarkup(TradeDetailModalClient({
      open: true, onClose() {},
      item: { buyState, code: "005930", name: "삼성전자", buyPrice: 10000,
        currentPrice: 12000, holdingDays: 3, profit: 2,
        buyDateTime: "2026-10-24 09:00", priceDateTime: "2026-10-27 10:30" },
    }));
    assert.ok(html.includes("기준 시각: 2026-10-27 10:30"), html);
    const expectedPrice = 12000;
    assert.ok(html.includes(`기준 시각 가격: ${expectedPrice.toLocaleString()}원`), html);
  });
}

test("청산 완료 상세에 청산 시간과 가격을 표시한다", () => {
  const html = renderToStaticMarkup(TradeDetailModalClient({
    open: true, onClose() {},
    item: { buyState: 12, code: "005930", name: "삼성전자", buyPrice: 10000,
      currentPrice: 12000, sellPrice: 9000, holdingDays: 3, profit: 10,
      buyDateTime: "2026-10-24 09:00", sellDateTime: "2026-10-27 10:30",
      timingDateTime: "2026-10-27 10:35" },
  }));
  assert.ok(html.includes("청산 시간: 2026-10-27 10:30"), html);
  assert.ok(html.includes(`청산 가격: ${(9000).toLocaleString()}원`), html);
  assert.ok(!html.includes(" | 매도 시간:"), html);
});

test("대주청산 신호 상세의 청산 시간은 timing_date를 사용한다", () => {
  const html = renderToStaticMarkup(TradeDetailModalClient({
    open: true, onClose() {},
    item: { buyState: 13, code: "005930", name: "삼성전자", buyPrice: 10000,
      currentPrice: 12000, sellPrice: 9000, holdingDays: 3, profit: 10,
      buyDateTime: "2026-10-24 09:00", sellDateTime: "2026-10-27 10:30",
      timingDateTime: "2026-10-27 10:35" },
  }));
  assert.ok(html.includes("청산 시간: 2026-10-27 10:35"), html);
  assert.ok(html.includes(`청산 가격: ${(9000).toLocaleString()}원`), html);
});

for (const [buyState, text, color] of [
  [1, "매수", "text-red-500"],
  [2, "매도됨", "text-gray-500"],
  [3, "매도", "text-blue-500"],
  [11, "대주매도", "text-purple-500"],
  [12, "청산됨", "text-gray-500"],
  [13, "대주청산", "text-green-500"],
]) {
  test(`상세보기 유형 ${buyState}의 상태 문구와 색상`, () => {
    const html = renderToStaticMarkup(TradeDetailModalClient({
      open: true, onClose() {},
      item: { buyState, code: "005930", name: "삼성전자", buyPrice: 10000,
        currentPrice: 12000, holdingDays: 3, profit: 2, buyDateTime: "2026-10-24",
        buyRiskLevelKr: "위험도 테스트 값" },
    }));
    assert.ok(html.includes(text), html);
    assert.ok(html.includes(color), html);
    assert.ok(!html.includes("미확정"), html);
    assert.ok(!html.includes("매수 시 위험도"), html);
    assert.ok(!html.includes("위험도 테스트 값"), html);
  });
}

for (const buyState of [1, 2, 3, 11, 12, 13]) {
  test(`유형 ${buyState}에 맞는 진입 시간·가격 항목명을 표시한다`, () => {
    const html = renderToStaticMarkup(TradeDetailModalClient({
      open: true, onClose() {},
      item: { buyState, code: "005930", name: "삼성전자", buyPrice: 10000,
        currentPrice: 12000, holdingDays: 3, profit: 2, buyDateTime: "2026-10-24" },
    }));
    const isShort = [11, 12, 13].includes(buyState);
    assert.ok(html.includes(`${isShort ? "대주매도 시간" : "매수 시간"}: 2026-10-24`), html);
    assert.ok(html.includes(`${isShort ? "대주매도 가격" : "매수 가격"}: ${(10000).toLocaleString()}원`), html);
  });
}
