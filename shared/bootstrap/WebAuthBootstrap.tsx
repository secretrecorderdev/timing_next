"use client";

import { useEffect } from "react";
import { restoreWebSession } from "@/domain/auth/services/webAuthSession";
import { useAuthStore } from "@/shared/store/useAuthStore";

export default function WebAuthBootstrap() {
  useEffect(() => {
    if (useAuthStore.getState().status === "checking") void restoreWebSession();
  }, []);

  return null;
}
