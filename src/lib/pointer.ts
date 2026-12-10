"use client";
import { useEditor } from "./store";

/** A spot on a page, in page pixels. */
export type PagePoint = { pageId: string; x: number; y: number };

// The paste event doesn't say where the mouse is, so keep track of it.
let mouse: { x: number; y: number } | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("mousemove", (e) => (mouse = { x: e.clientX, y: e.clientY }), { capture: true, passive: true });
  document.addEventListener("mouseleave", () => (mouse = null));
}

/** The page spot under a screen position (the mouse by default), or null when it isn't over a page. */
export function pointOnPage(at = mouse): PagePoint | null {
  if (!at) return null;
  const inside = (r: DOMRect) => at.x >= r.left && at.x <= r.right && at.y >= r.top && at.y <= r.bottom;
  for (const page of Array.from(document.querySelectorAll<HTMLElement>("main [data-page]"))) {
    // a zoomed page reaches behind the side panels: only the part inside the workspace counts
    if (!inside(page.closest("main")!.getBoundingClientRect())) return null;
    const r = page.getBoundingClientRect();
    const zoom = useEditor.getState().zoom;
    if (inside(r)) return { pageId: page.dataset.page!, x: (at.x - r.left) / zoom, y: (at.y - r.top) / zoom };
  }
  return null;
}
