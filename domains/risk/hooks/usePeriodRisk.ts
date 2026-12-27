import { useQuery } from "@tanstack/react-query";
import { fetchRiskHistory } from "@/domains/risk/api/riskApi";

export function usePeriodRisk(startDate?: string, endDate?: string, enabled = true) {
  return useQuery({
    queryKey: ["riskHistory", startDate ?? "", endDate ?? ""],
    queryFn: () => fetchRiskHistory({ startDate, endDate }),
    enabled,
    staleTime: 1000 * 60,
  });
}
