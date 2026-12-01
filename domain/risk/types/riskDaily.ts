// 점수 구간 판정은 Node 크롤러에서 수행한다. 클라이언트는 전달된 신호만 표시한다.
// 10: 0.5% 미만, 20: 0.5% 이상~1.5% 미만,
// 30: 1.5% 이상~3.5% 미만, 40: 3.5% 이상.
export const RiskDailySignal = Object.freeze({
  BUY: 10,
  MIXED: 20,
  SELL: 30,
  OVERSOLD: 40,
} as const);

export type RiskDailySignalValue = (typeof RiskDailySignal)[keyof typeof RiskDailySignal];

interface RiskDailySignalPresentation {
  label: string;
  buttonLabel: string;
  className: string;
  description?: string;
}

export interface RiskDailyItem {
  timingDate: number;
  risk10Score: number | null;
  // 알 수 없는 서버 신호도 보존하고 UI에서는 중립 표시한다.
  risk10Signal: number | null;
  kospiCloseValue: number | null;
  buyBenefit: number | null;
  shortBenefit: number | null;
  buyCount: number;
  shortCount: number;
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isFinite(value));
}

function isRiskDailyItem(value: unknown): value is RiskDailyItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.timingDate === "number"
    && Number.isSafeInteger(item.timingDate)
    && /^\d{12}$/.test(String(item.timingDate))
    && isNullableNumber(item.risk10Score)
    && isNullableNumber(item.risk10Signal)
    && isNullableNumber(item.kospiCloseValue)
    && isNullableNumber(item.buyBenefit)
    && isNullableNumber(item.shortBenefit)
    && typeof item.buyCount === "number" && Number.isSafeInteger(item.buyCount) && item.buyCount >= 0
    && typeof item.shortCount === "number" && Number.isSafeInteger(item.shortCount) && item.shortCount >= 0;
}

export function normalizeRiskDailyResponse(payload: unknown): RiskDailyItem[] {
  const data = payload && typeof payload === "object"
    ? (payload as { data?: unknown }).data
    : null;
  if (!Array.isArray(data) || !data.every(isRiskDailyItem)) {
    throw new Error("일별 위험도 응답 형식이 올바르지 않습니다.");
  }
  return [...data].sort((a, b) => b.timingDate - a.timingDate);
}

export function formatRiskDailyDate(timingDate: number): string {
  const date = String(timingDate).slice(0, 8);
  return `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;
}

export function getRiskDailySignal(signal: number | null): RiskDailySignalPresentation {
  switch (signal) {
    case RiskDailySignal.BUY:
      return { label: "매수", buttonLabel: "매수 추천", className: "border-red-200 bg-red-50 text-red-700" };
    case RiskDailySignal.MIXED:
      return { label: "혼합", buttonLabel: "매수/매도 혼합", className: "border-amber-200 bg-amber-50 text-amber-700" };
    case RiskDailySignal.SELL:
      return { label: "매도", buttonLabel: "매도 추천", className: "border-blue-200 bg-blue-50 text-blue-700" };
    case RiskDailySignal.OVERSOLD:
      return {
        label: "과매도",
        buttonLabel: "과매도",
        className: "border-orange-200 bg-orange-50 text-orange-700",
        description: "급락 이후 반등 가능성이 있지만 추가 하락 위험도 있는 상태로, 매수 신호가 아닙니다.",
      };
    default:
      return { label: "-", buttonLabel: "매매 신호", className: "border-slate-200 bg-slate-50 text-slate-700" };
  }
}
