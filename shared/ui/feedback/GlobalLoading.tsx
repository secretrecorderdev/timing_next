"use client";

import { selectGlobalLoading, useLoadingStore } from "@/shared/store/useLoadingStore";
import GlobalLoadingSpinner from "./GlobalLoadingSpinner";

export default function GlobalLoading() {
  const isGlobalLoading = useLoadingStore(selectGlobalLoading);
  if (!isGlobalLoading) return null;

  return <GlobalLoadingSpinner />;
}