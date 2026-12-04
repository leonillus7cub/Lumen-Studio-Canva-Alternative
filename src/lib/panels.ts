"use client";
import { create } from "zustand";

/** Which side panels of the editor are open. Remembered on this device. */
const KEY = "lumen-panels";
const load = (): { left: boolean; right: boolean } => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "{}");
    return { left: v.left !== false, right: v.right !== false };
  } catch {
    return { left: true, right: true };
  }
};

interface Panels {
  left: boolean;
  right: boolean;
  ready: boolean;
  init: () => void;
  set: (p: Partial<{ left: boolean; right: boolean }>) => void;
  toggleBoth: () => void;
}

export const usePanels = create<Panels>((set, get) => ({
  left: true,
  right: true,
  ready: false,
  // Small screens start with both panels closed so the design is visible; the rail buttons open them as overlays.
  init: () => !get().ready && set(typeof window !== "undefined" && window.innerWidth < 900 ? { left: false, right: false, ready: true } : { ...load(), ready: true }),
  set: (p) => {
    set(p);
    try {
      localStorage.setItem(KEY, JSON.stringify({ left: get().left, right: get().right }));
    } catch {}
  },
  toggleBoth: () => {
    const open = get().left || get().right;
    get().set({ left: !open, right: !open });
  },
}));
