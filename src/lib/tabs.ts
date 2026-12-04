"use client";
// Open design tabs in the editor, remembered on this device.
const KEY = "lumen-tabs";

export interface Tab {
  id: string;
  name: string;
}

let tabs: Tab[] = [];
let loaded = false;
const subs = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    tabs = JSON.parse(localStorage.getItem(KEY) || "[]");
    if (!Array.isArray(tabs)) tabs = [];
  } catch {
    tabs = [];
  }
}

function set(next: Tab[]) {
  tabs = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(tabs));
  } catch {}
  subs.forEach((f) => f());
}

export const subscribeTabs = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
export const getTabs = () => {
  load();
  return tabs;
};
const EMPTY: Tab[] = [];
export const getServerTabs = () => EMPTY;

/** Make sure a design has a tab (added after the current one) and its name is up to date. */
export function openTab(id: string, name: string, after?: string) {
  load();
  const i = tabs.findIndex((t) => t.id === id);
  if (i >= 0) {
    if (tabs[i].name !== name) set(tabs.map((t) => (t.id === id ? { ...t, name } : t)));
    return;
  }
  const at = after ? tabs.findIndex((t) => t.id === after) : -1;
  const next = [...tabs];
  next.splice(at >= 0 ? at + 1 : next.length, 0, { id, name });
  set(next);
}

/** Close a tab. Returns the tab to show next (the one to its right, else left), if any. */
export function closeTab(id: string): Tab | undefined {
  load();
  const i = tabs.findIndex((t) => t.id === id);
  if (i < 0) return undefined;
  const next = tabs.filter((t) => t.id !== id);
  set(next);
  return next[i] ?? next[i - 1];
}

export function moveTab(id: string, to: number) {
  load();
  const i = tabs.findIndex((t) => t.id === id);
  if (i < 0 || i === to) return;
  const next = [...tabs];
  const [t] = next.splice(i, 1);
  next.splice(to, 0, t);
  set(next);
}
