import { useEffect, useState } from "react";
import { useLoadingStore } from "@/shared/store/useLoadingStore";
import { fetchHoldingList } from "@/domains/hold/api/holdApi";
import { mapToTradeItem } from "@/domains/timing/mappers/tradeMapper";
import { usePageRefreshStore } from "@/shared/store/usePageRefreshStore";

type TradeItem = ReturnType<typeof mapToTradeItem>;

interface UseHoldingTradeItemsParams {
  buyState?: number;
  limit?: number;
  offset?: number;
}

export function useHoldingTradeItems(input: UseHoldingTradeItemsParams = {}) {
  const beginGlobalLoading = useLoadingStore((state) => state.beginGlobalLoading);
  const refreshRevision = usePageRefreshStore((state) => state.holdRevision);
  const [items, setItems] = useState<TradeItem[]>([]);

  useEffect(() => {
    let cancelled = false;
    const stopLoading = beginGlobalLoading();

    const load = async () => {
      try {
        const result = await fetchHoldingList({
          buyState: input.buyState ?? 1,
          limit: input.limit ?? 500,
          offset: input.offset ?? 0,
        });

        if (!cancelled) {
          setItems(result.items.map(mapToTradeItem));
        }
      } catch (error) {
        console.error("Failed to load holding list", error);
        if (!cancelled) {
          setItems([]);
        }
      } finally {
        stopLoading();
      }
    };

    load();

    return () => {
      cancelled = true;
      stopLoading();
    };
  }, [input.buyState, input.limit, input.offset, refreshRevision, beginGlobalLoading]);

  return { items };
}
