"use client";

import { TradeActionButtonsClient } from "../../detail/actions/TradeActionButtonsClient";
import { useTradeViewStore } from "@/shared/store/useTradeViewStore";

interface TradeCardActionsProps {
  code: string;
  className?: string;
}

export function TradeCardActionsClient({ code, className }: TradeCardActionsProps) {
  const viewMode = useTradeViewStore((state) => state.viewMode);

  if (viewMode === "compact") {
    return null;
  }

  return <TradeActionButtonsClient code={code} className={className} />;
}
