import { useEffect } from "react";
import type { TimingListInput } from "@/domains/timing/types/timing";
import { useTimingTradeItemsQuery } from "@/domains/timing/hooks/useTimingTradeItemsQuery";
import { useLoadingStore } from "@/shared/store/useLoadingStore";

export function useTimingTradeItems(input: TimingListInput) {
  const beginGlobalLoading = useLoadingStore((state) => state.beginGlobalLoading);
  const timingTradeItemsResult = useTimingTradeItemsQuery(input);

  useEffect(() => {
    if (timingTradeItemsResult.isLoading) return beginGlobalLoading();
  }, [timingTradeItemsResult.isLoading, beginGlobalLoading]);

  return {
    items: timingTradeItemsResult.data?.items ?? [],
    rawItems: timingTradeItemsResult.data?.rawItems ?? [],
    summary: timingTradeItemsResult.data?.summary ?? null,
    isLoading: timingTradeItemsResult.isLoading,
    error: timingTradeItemsResult.error?.message ?? null,
    lastFetchedAt: timingTradeItemsResult.dataUpdatedAt || null,
    refetch: timingTradeItemsResult.refetch,
  };
}
