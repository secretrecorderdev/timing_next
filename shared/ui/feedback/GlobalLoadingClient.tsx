"use client";

import { selectGlobalLoading, useLoadingStore } from "@/shared/store/useLoadingStore";
import GlobalLoadingSpinnerClient from "./GlobalLoadingSpinnerClient";

export default function GlobalLoadingClient() {
  const isGlobalLoading = useLoadingStore(selectGlobalLoading);
  if (!isGlobalLoading) return null;

  return <GlobalLoadingSpinnerClient />;
}