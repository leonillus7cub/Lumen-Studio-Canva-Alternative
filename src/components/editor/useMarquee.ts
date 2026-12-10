"use client";
import { useState, type RefObject } from "react";
import { useEditor } from "@/lib/store";
import { stageHandle } from "@/lib/stageRef";
import { pushEscape } from "@/lib/useEscape";

export type Marquee = { left: number; top: number; width: number; height: number };

/**
 * Drag from empty space (on a page or around it) to draw a box that selects everything it touches.
 * Shift or Ctrl adds to the current selection. Mouse only: a finger drag keeps scrolling.
 */
export function useMarquee(area: RefObject<HTMLElement | null>) {
  const [marquee, setMarquee] = useState<Marquee | null>(null);

  // Capture phase: runs before the canvas clears the selection for a click on empty space
  const start = (e: React.MouseEvent) => {
    const root = area.current;
    const target = e.target as HTMLElement;
    if (e.button !== 0 || !root) return;
    const rootRect = root.getBoundingClientRect();
    if (e.clientX - rootRect.left > root.clientWidth || e.clientY - rootRect.top > root.clientHeight) return; // scrollbar

    const onPage = target.tagName === "CANVAS" ? target.closest<HTMLElement>("[data-page]") : null;
    if (onPage) {
      const stage = stageHandle.stages.get(onPage.dataset.page!);
      if (!stage) return;
      stage.setPointersPositions(e.nativeEvent);
      const at = stage.getPointerPosition();
      const hit = at ? stage.getIntersection(at) : null;
      if (hit && hit.name() !== "page-bg") {
        // something is under the mouse: drag that instead. Locked things can't move, so they count as empty.
        const elements = useEditor.getState().design?.pages.find((p) => p.id === onPage.dataset.page)?.elements ?? [];
        if (!elements.some((el) => el.locked && !!hit.findAncestor("#" + el.id))) return;
      }
    } else if (target !== root && !target.dataset.canvasArea) return;

    const before = useEditor.getState();
    const adding = e.shiftKey || e.ctrlKey || e.metaKey;
    const previous = { ids: before.selectedIds, page: before.activePageId };
    // measured from the scrolled content, so scrolling with the wheel while dragging keeps the first corner put
    const x0 = e.clientX + root.scrollLeft;
    const y0 = e.clientY + root.scrollTop;
    let last = { x: e.clientX, y: e.clientY };
    let release: (() => void) | null = null;

    const update = () => {
      const ax = x0 - root.scrollLeft;
      const ay = y0 - root.scrollTop;
      const box = { left: Math.min(ax, last.x), top: Math.min(ay, last.y), width: Math.abs(last.x - ax), height: Math.abs(last.y - ay) };
      if (!release) {
        if (box.width < 4 && box.height < 4) return; // still just a click
        release = pushEscape(() => {
          stop();
          useEditor.getState().select(previous.ids, previous.page);
        });
        document.body.style.userSelect = "none";
      }
      setMarquee(box);

      const touches = (r: { left: number; top: number; width: number; height: number }) =>
        r.left < box.left + box.width && r.left + r.width > box.left && r.top < box.top + box.height && r.top + r.height > box.top;
      // the page the drag started on, otherwise the first page the box reaches
      const page = onPage ?? Array.from(root.querySelectorAll<HTMLElement>("[data-page]")).find((p) => touches(p.getBoundingClientRect()));
      const st = useEditor.getState();
      const data = st.design?.pages.find((p) => p.id === page?.dataset.page);
      const stage = data && stageHandle.stages.get(data.id);
      let ids: string[] = [];
      if (data && stage && !data.locked) {
        const origin = stage.container().getBoundingClientRect();
        const hits = data.elements.filter((el) => {
          if (el.locked || el.hidden) return false;
          const node = stage.findOne("#" + el.id);
          if (!node) return false;
          const r = node.getClientRect({ skipShadow: true });
          const left = origin.left + r.x;
          const top = origin.top + r.y;
          // a box drawn entirely inside a big shape is picking what is on top of it, not the shape
          const around = left < box.left && top < box.top && left + r.width > box.left + box.width && top + r.height > box.top + box.height;
          return !around && touches({ left, top, width: r.width, height: r.height });
        });
        const groups = new Set(hits.map((el) => el.groupId).filter(Boolean));
        ids = data.elements.filter((el) => !el.locked && (hits.includes(el) || (el.groupId && groups.has(el.groupId)))).map((el) => el.id);
      }
      const pageId = data?.id ?? previous.page;
      if (adding && pageId === previous.page) ids = Array.from(new Set([...previous.ids, ...ids]));
      if (st.activePageId !== pageId || st.selectedIds.join() !== ids.join()) st.select(ids, pageId);
    };

    const move = (ev: MouseEvent) => {
      if (!(ev.buttons & 1)) return stop(); // released outside the window
      last = { x: ev.clientX, y: ev.clientY };
      update();
    };
    const scrolled = () => update();
    const stop = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", stop);
      root.removeEventListener("scroll", scrolled);
      release?.();
      document.body.style.userSelect = "";
      setMarquee(null);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", stop);
    root.addEventListener("scroll", scrolled);
  };

  return { marquee, start };
}
