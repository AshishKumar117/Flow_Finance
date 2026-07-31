import { create } from "zustand";

interface UIState {
  quickAddOpen: boolean;
  setQuickAddOpen: (open: boolean) => void;
  refreshKey: number;
  bumpRefresh: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  quickAddOpen: false,
  setQuickAddOpen: (open) => set({ quickAddOpen: open }),
  refreshKey: 0,
  bumpRefresh: () => set((s) => ({ refreshKey: s.refreshKey + 1 })),
}));
