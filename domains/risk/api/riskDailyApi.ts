import { apiRequest } from "@/shared/api/axiosRequest";
import { normalizeRiskDailyResponse } from "@/domains/risk/types/riskDaily";

export async function fetchRiskDaily() {
  const payload = await apiRequest<unknown>("/risk/daily", { method: "GET" });
  return normalizeRiskDailyResponse(payload);
}
