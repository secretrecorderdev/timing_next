"use client";

import { create } from 'zustand';

interface LoadingStore {
  isGlobalLoading: boolean;
  activeLoadingTasks: number;
  setGlobalLoading: (v: boolean) => void;
  beginGlobalLoading: () => () => void;
}

export const useLoadingStore = create<LoadingStore>((set) => ({
  isGlobalLoading: false,
  activeLoadingTasks: 0,
  setGlobalLoading: (v) => set({ isGlobalLoading: v }),
  beginGlobalLoading: () => {
    let active = true;
    set((state) => ({ activeLoadingTasks: state.activeLoadingTasks + 1 }));
    return () => {
      if (!active) return;
      active = false;
      set((state) => ({ activeLoadingTasks: state.activeLoadingTasks - 1 }));
    };
  },
}));

export const selectGlobalLoading = (state: LoadingStore) => state.isGlobalLoading || state.activeLoadingTasks > 0;