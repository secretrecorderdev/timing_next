"use client";

import { useTimingSignalPolling } from "@/domains/timing/ui/polling/useTimingSignalPolling";

export function TimingTradeItemsBootstrapClient() {
  useTimingSignalPolling();

  return null;
}
