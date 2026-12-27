import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";
import { renderToStaticMarkup } from "react-dom/server";

const require = createRequire(import.meta.url);
function load(relativePath, mocks) {
  const source = readFileSync(new URL(relativePath, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
  });
  const context = { exports: {}, require: (id) => mocks[id] ?? require(id) };
  vm.runInNewContext(outputText, context);
  return context.exports;
}

for (const [buyState, label, tone, price, color] of [
  [1, "매수", "danger", 10000, "red"],
  [3, "매도", "info", 9000, "cyan"],
  [11, "대주매도", "short", 10000, "purple"],
  [12, "대주매도(청산됨)", "default", 10000, "gray"],
  [13, "대주청산", "success", 9000, "emerald"],
]) {
  test(`실시간 유형 ${buyState}의 문구·가격·팝업 색상을 구분한다`, () => {
    const effects = [];
    let queued;
    const item = { id: 1, code: "005930", name: "삼성전자", buyState,
      buyPrice: 10000, sellPrice: 9000, currentPrice: 12000, timingDate: "202612011030" };
    const { useTimingSignalPolling } = load("./useTimingSignalPolling.ts", {
      react: { useEffect: (effect) => effects.push(effect), useState: () => [Date.parse("2026-12-01T10:30:00+09:00"), () => {}] },
      "@tanstack/react-query": { useQuery: () => ({ data: { items: [item] }, dataUpdatedAt: 1 }) },
      "@/domains/timing/api/timingApi": { fetchTimingList: () => {} },
      "@/shared/lib/notificationSound": { playNotificationSound: () => {} },
      "@/shared/store/useNotificationStore": { useNotificationStore: { getState: () => ({ soundEnabled: false }) } },
      "@/shared/store/useSignalInboxStore": { useSignalInboxStore: { getState: () => ({ enqueueItems: (items) => { queued = items; } }) } },
      "@/domains/timing/store/useTimingSignalStore": { useTimingSignalStore: (select) => select({ sessionStartDate: "202612010900", initializeSession() {}, appendSignals: (items) => items }) },
    });
    useTimingSignalPolling();
    effects.at(-1)();
    assert.equal(queued.length, 1);
    assert.equal(queued[0].title, `[005930] 삼성전자 ${label}`);
    assert.equal(queued[0].tone, tone);
    assert.equal(queued[0].body, `가격: ${price.toLocaleString()}\n시각: 2026-12-01 10:30`);

    const state = { open: true, items: queued, currentIndex: 0 };
    const { default: SignalInboxModalClient } = load("../../../../shared/ui/feedback/SignalInboxModalClient.tsx", {
      "@/shared/store/useSignalInboxStore": { useSignalInboxStore: (select) => select(state) },
      "@/shared/ui/components/common/CommonModalClient": { default: ({ children }) => children },
      "@/shared/ui/primitives/button/Button": { Button: () => null },
    });
    const html = renderToStaticMarkup(SignalInboxModalClient());
    assert.ok(html.includes(label), html);
    assert.ok(html.includes(`bg-${color}-50`), html);
  });
}
