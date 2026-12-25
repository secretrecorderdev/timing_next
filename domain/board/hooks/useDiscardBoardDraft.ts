"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

let activeGuard: (() => void) | null = null;
const draftHistoryMarker = "__timingBoardDraft";
export function handleBoardDraftBack() {
  if (!activeGuard) return false;
  activeGuard();
  return true;
}

export function useDiscardBoardDraft(dirty: boolean, busy: boolean, fallback: string) {
  const router = useRouter();
  const [pending, setPending] = useState<(() => void) | null>(null);
  const controls = useRef<{ release: () => void } | null>(null);
  const state = useRef({ dirty, busy });
  useEffect(() => { state.current = { dirty, busy }; }, [dirty, busy]);
  const finish = useCallback((action: () => void) => {
    controls.current?.release();
    state.current = { dirty: false, busy: false };
    setPending(null);
    if (!window.history.state?.[draftHistoryMarker]) { action(); return; }
    // Collapse the guard entry before replacing the editor route; Back must not reopen a discarded draft.
    window.addEventListener("popstate", () => window.setTimeout(action, 0), { once: true });
    window.history.back();
  }, []);
  const request = useCallback((action: () => void) => {
    if (state.current.busy) return;
    if (state.current.dirty) setPending(() => action);
    else finish(action);
  }, [finish]);

  // Attach listeners once; add a history entry only when the draft first becomes dirty.
  useEffect(() => {
    const currentUrl = window.location.href;

    function beforeUnload(event: BeforeUnloadEvent) {
      if (!state.current.dirty && !state.current.busy) return;
      event.preventDefault();
      event.returnValue = "";
    }
    function pop(event: PopStateEvent) {
      if (window.location.href !== currentUrl || event.state?.[draftHistoryMarker]) return;
      event.stopImmediatePropagation();
      if (!state.current.dirty && !state.current.busy) { window.history.back(); return; }
      window.history.pushState({ ...window.history.state, [draftHistoryMarker]: true }, "", currentUrl);
      request(() => window.history.length > 2 ? window.history.back() : router.replace(fallback));
    }
    function link(event: MouseEvent) {
      if ((!state.current.dirty && !state.current.busy) || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element && event.target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor || anchor.hasAttribute("download") || (anchor.target && anchor.target !== "_self")) return;
      const url = new URL(anchor.href);
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
      event.preventDefault();
      request(() => router.replace(`${url.pathname}${url.search}${url.hash}`));
    }
    const nativeBack = () => request(() => router.replace(fallback));
    const release = () => {
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("popstate", pop, true);
      document.removeEventListener("click", link, true);
      if (activeGuard === nativeBack) activeGuard = null;
    };
    controls.current = { release };
    activeGuard = nativeBack;
    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("popstate", pop, true);
    document.addEventListener("click", link, true);
    return release;
  }, [fallback, request, router]);
  useEffect(() => {
    if (dirty && !window.history.state?.[draftHistoryMarker]) {
      window.history.pushState({ ...window.history.state, [draftHistoryMarker]: true }, "", window.location.href);
    }
  }, [dirty]);

  return { request, finish, open: !!pending, cancel: () => setPending(null), confirm: () => { if (pending) finish(pending); } };
}
