"use client";

import { useEffect } from "react";
import { restoreWebSession } from "@/domains/auth/services/webAuthSession";
import { useAuthStore } from "@/shared/store/useAuthStore";

export default function WebAuthBootstrapClient() {
  useEffect(() => {
    if (useAuthStore.getState().status === "checking") void restoreWebSession();
  }, []);

  return null;
}
