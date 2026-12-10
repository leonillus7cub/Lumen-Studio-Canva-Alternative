"use client";
import { create } from "zustand";
import { nanoid } from "nanoid";
import type { Design, DesignElement, Page, ShapeElement } from "./types";

export const MAX_ZOOM = 32; // 3200%
/** Smallest width or height of an element, in page pixels. Only there so a size never becomes zero. */
export const MIN_SIZE = 0.1;

const MAX_HISTORY = 50;

/** In-app clipboard for Ctrl+C / Ctrl+V of elements. */
let clipboard: { pageId: string; elements: DesignElement[]; pastes: number; spot?: string } | null = null;

type StyleClip = { type: DesignElement["type"]; style: Partial<DesignElement> } | null;

interface EditorState {
  design: Design | null;
  activePageId: string;
  selectedIds: string[];
  /** element under the pointer (canvas or Layers panel) — shows a hover frame */
  hoverId: string | null;
  setHover: (id: string | null) => void;
  /** send the selection to the back, but keep it above a full-page background picture */
  sendAboveBackground: () => void;
  zoom: number;
  past: Design[];
  future: Design[];
  dirty: boolean;
  editingTextId: string | null;
  cropId: string | null;
  /** frame whose image is being repositioned */
  frameEditId: string | null;
  styleClip: StyleClip;
  load: (d: Design) => void;
  setZoom: (z: number) => void;
  select: (ids: string[], pageId?: string) => void;
  setActivePage: (id: string) => void;
  setEditingText: (id: string | null) => void;
  setCrop: (id: string | null) => void;
  setFrameEdit: (id: string | null) => void;
  setStyleClip: (c: StyleClip) => void;
  /** Apply a change. commit=false for live drags that shouldn't each create history entries. */
  update: (fn: (d: Design) => Design, commit?: boolean) => void;
  /** Change the active page. */
  updatePage: (fn: (p: Page) => Page, commit?: boolean, pageId?: string) => void;
  checkpoint: () => void;
  addElement: (el: Omit<DesignElement, "id"> & { id?: string }) => string;
  updateElement: (id: string, patch: Partial<DesignElement>, commit?: boolean) => void;
  removeSelected: () => void;
  duplicateSelected: () => void;
  /** Ctrl+G / Ctrl+Shift+G. Both return false when there was nothing to do. */
  groupSelected: () => boolean;
  ungroupSelected: () => boolean;
  /** Give every selected element that has a color this one (text, shapes, lines, icons, frames). */
  recolorSelected: (color: string, commit?: boolean) => void;
  /** Ctrl+C: remember the selected elements (works across pages). */
  copySelected: () => number;
  /** Ctrl+V: paste remembered elements centred on `at`, or onto the active page when there is no spot. */
  paste: (at?: { pageId: string; x: number; y: number } | null) => boolean;
  /** The design with the size of the active page (what "add an element" should be centered in). */
  pageDesign: () => Design | null;
  /** Move (or copy) elements to another page. `delta` shifts their positions. */
  transferElements: (ids: string[], toPageId: string, delta: { dx: number; dy: number }, copy?: boolean) => void;
  reorder: (id: string, dir: "up" | "down" | "top" | "bottom") => void;
  /** Move all selected layers one step / all the way (keeps their order among themselves). */
  reorderSelected: (dir: "up" | "down" | "top" | "bottom") => void;
  /** Drag and drop in the Layers panel: put a layer at a stack position (0 = bottom). */
  moveLayerTo: (id: string, index: number) => void;
  addPage: (afterId?: string) => void;
  duplicatePage: (id: string) => void;
  deletePage: (id: string) => void;
  movePage: (id: string, dir: -1 | 1) => void;
  undo: () => void;
  redo: () => void;
  markSaved: () => void;
}

const GEOMETRY = new Set(["x", "y", "width", "height", "rotation", "points", "locked", "flipX", "flipY", "crop", "src"]);
const styleKind = (t: string) => (["text", "image", "frame", "svg", "chart", "table"].includes(t) ? t : "shape");

/**
 * Deep copy of plain data. Unlike JSON.parse(JSON.stringify(...)) it re-uses strings, so big image data URLs
 * are shared between undo states instead of being duplicated on every edit (that exhausted memory).
 */
function clone<T>(d: T): T {
  if (d === null || typeof d !== "object") return d;
  if (Array.isArray(d)) return d.map(clone) as unknown as T;
  const o: Record<string, unknown> = {};
  for (const k in d as Record<string, unknown>) {
    const v = (d as Record<string, unknown>)[k];
    if (v !== undefined) o[k] = clone(v);
  }
  return o as T;
}

/** Copies get their own group ids, so a copied group doesn't stay linked to the original. */
function regroup(els: DesignElement[]) {
  const ids = new Map<string, string>();
  return els.map((e) => {
    if (!e.groupId) return e;
    if (!ids.has(e.groupId)) ids.set(e.groupId, nanoid(10));
    return { ...e, groupId: ids.get(e.groupId) };
  });
}

/** Lines, arrows and outline-only shapes are colored through their stroke. */
const usesStroke = (e: ShapeElement) => e.type === "line" || e.type === "arrow" || (e.fill === "transparent" && e.strokeWidth > 0);

/** The color an element shows (what "change color" would replace), or null if it has none. */
export function elementColor(e: DesignElement): string | null {
  switch (e.type) {
    case "text": return e.fill;
    case "svg":
    case "frame": return e.color;
    case "image":
    case "chart":
    case "table": return null;
    default: return usesStroke(e) ? e.stroke : e.fill;
  }
}

function recolor(e: DesignElement, color: string): DesignElement {
  switch (e.type) {
    case "text": return { ...e, fill: color };
    case "svg":
    case "frame": return { ...e, color };
    case "image":
    case "chart":
    case "table": return e;
    default: return usesStroke(e) ? { ...e, stroke: color } : { ...e, fill: color, gradient: undefined };
  }
}

/** Size of one page: its own size, or the design default. */
export const pageSize = (d: { width: number; height: number }, p?: { width?: number; height?: number } | null) => ({
  width: p?.width ?? d.width,
  height: p?.height ?? d.height,
});

export const activePage = (s: { design: Design | null; activePageId: string }): Page | null =>
  s.design ? s.design.pages.find((p) => p.id === s.activePageId) ?? s.design.pages[0] : null;

export const useActivePage = () => useEditor((s) => activePage(s));

export const findElementPage = (d: Design, id: string) => d.pages.find((p) => p.elements.some((e) => e.id === id));

export const useEditor = create<EditorState>((set, get) => ({
  design: null,
  activePageId: "",
  selectedIds: [],
  hoverId: null,
  setHover: (id) => get().hoverId !== id && set({ hoverId: id }),
  sendAboveBackground: () => {
    const ids = get().selectedIds;
    const d = get().design;
    if (!ids.length || !d) return;
    get().updatePage((p) => {
      const sel = new Set(ids);
      const picked = p.elements.filter((e) => sel.has(e.id));
      const rest = p.elements.filter((e) => !sel.has(e.id));
      const bg = rest[0] && rest[0].width * rest[0].height >= d.width * d.height * 0.8 ? 1 : 0;
      rest.splice(bg, 0, ...picked);
      return { ...p, elements: rest };
    });
  },
  zoom: 0.5,
  past: [],
  future: [],
  dirty: false,
  editingTextId: null,
  cropId: null,
  frameEditId: null,
  styleClip: null,
  load: (d) => set({ design: d, activePageId: d.pages[0].id, past: [], future: [], selectedIds: [], dirty: false }),
  setZoom: (z) => set({ zoom: Math.min(MAX_ZOOM, Math.max(0.05, z)) }),
  select: (ids, pageId) =>
    set((s) => ({
      selectedIds: ids,
      ...(pageId ? { activePageId: pageId } : {}),
      frameEditId: s.frameEditId && ids.includes(s.frameEditId) ? s.frameEditId : null,
    })),
  setActivePage: (id) => get().activePageId !== id && set({ activePageId: id, selectedIds: [] }),
  setEditingText: (id) => set({ editingTextId: id }),
  setCrop: (id) => set({ cropId: id }),
  setFrameEdit: (id) => set({ frameEditId: id }),
  setStyleClip: (c) => set({ styleClip: c }),
  checkpoint: () => {
    const { design, past } = get();
    if (!design) return;
    set({ past: [...past, clone(design)].slice(-MAX_HISTORY), future: [] });
  },
  update: (fn, commit = true) => {
    const { design, past } = get();
    if (!design) return;
    const next = fn(clone(design));
    next.updatedAt = Date.now();
    const valid = next.pages.some((p) => p.id === get().activePageId);
    set({
      design: next,
      dirty: true,
      ...(valid ? {} : { activePageId: next.pages[0].id }),
      ...(commit ? { past: [...past, design].slice(-MAX_HISTORY), future: [] } : {}),
    });
  },
  updatePage: (fn, commit = true, pageId) => {
    const pid = pageId ?? activePage(get())?.id;
    get().update((d) => ({ ...d, pages: d.pages.map((p) => (p.id === pid ? fn(p) : p)) }), commit);
  },
  addElement: (el) => {
    const id = el.id ?? nanoid(10);
    get().updatePage((p) => ({ ...p, elements: [...p.elements, { ...el, id } as DesignElement] }));
    set({ selectedIds: [id] });
    return id;
  },
  updateElement: (id, patch, commit = true) => {
    // Style changes (color, font, border...) apply to every selected element of the same kind.
    const { selectedIds, design, activePageId } = get();
    let ids = [id];
    if (selectedIds.length > 1 && selectedIds.includes(id) && !Object.keys(patch).some((k) => GEOMETRY.has(k))) {
      const page = design?.pages.find((p) => p.id === activePageId);
      const me = page?.elements.find((e) => e.id === id);
      if (me) ids = page!.elements.filter((e) => selectedIds.includes(e.id) && styleKind(e.type) === styleKind(me.type)).map((e) => e.id);
    }
    const targets = new Set(ids);
    get().update(
      (d) => ({
        ...d,
        pages: d.pages.map((p) => ({
          ...p,
          elements: p.elements.map((e) => (targets.has(e.id) ? ({ ...e, ...patch } as DesignElement) : e)),
        })),
      }),
      commit
    );
  },
  removeSelected: () => {
    const ids = get().selectedIds;
    if (!ids.length) return;
    get().update((d) => ({ ...d, pages: d.pages.map((p) => ({ ...p, elements: p.elements.filter((e) => !ids.includes(e.id) || e.locked) })) }));
    set({ selectedIds: [] });
  },
  duplicateSelected: () => {
    const { selectedIds } = get();
    const page = activePage(get());
    if (!page || !selectedIds.length) return;
    const copies = regroup(
      page.elements
        .filter((e) => selectedIds.includes(e.id))
        .map((e) => ({ ...clone(e), id: nanoid(10), x: e.x + 24, y: e.y + 24, locked: false }))
    );
    get().updatePage((p) => ({ ...p, elements: [...p.elements, ...copies] }));
    set({ selectedIds: copies.map((c) => c.id) });
  },
  groupSelected: () => {
    const sel = new Set(get().selectedIds);
    const picked = activePage(get())?.elements.filter((e) => sel.has(e.id)) ?? [];
    if (picked.length < 2) return false;
    if (picked[0].groupId && picked.every((e) => e.groupId === picked[0].groupId)) return false;
    const groupId = nanoid(10);
    get().updatePage((p) => ({ ...p, elements: p.elements.map((e) => (sel.has(e.id) ? { ...e, groupId } : e)) }));
    return true;
  },
  ungroupSelected: () => {
    const sel = new Set(get().selectedIds);
    const groups = new Set(activePage(get())?.elements.filter((e) => sel.has(e.id) && e.groupId).map((e) => e.groupId));
    if (!groups.size) return false;
    get().updatePage((p) => ({ ...p, elements: p.elements.map((e) => (e.groupId && groups.has(e.groupId) ? { ...e, groupId: undefined } : e)) }));
    return true;
  },
  recolorSelected: (color, commit = true) => {
    const sel = new Set(get().selectedIds);
    get().updatePage((p) => ({ ...p, elements: p.elements.map((e) => (sel.has(e.id) && !e.locked ? recolor(e, color) : e)) }), commit);
  },
  copySelected: () => {
    const { selectedIds, design } = get();
    const page = activePage(get());
    if (!page || !design || !selectedIds.length) return 0;
    clipboard = { pageId: page.id, elements: clone(page.elements.filter((e) => selectedIds.includes(e.id))), pastes: 0 };
    return clipboard.elements.length;
  },
  pageDesign: () => {
    const { design } = get();
    if (!design) return null;
    const { width, height } = pageSize(design, activePage(get()));
    return { ...design, width, height };
  },
  paste: (at) => {
    const page = at ? get().design?.pages.find((p) => p.id === at.pageId) : activePage(get());
    if (!page || !clipboard?.elements.length) return false;
    let dx = 0;
    let dy = 0;
    if (at) {
      // centre what was copied on the spot; pasting again without moving the mouse steps aside
      const corners = clipboard.elements.flatMap((e) => {
        const a = ((e.rotation || 0) * Math.PI) / 180;
        return [[0, 0], [e.width, 0], [0, e.height], [e.width, e.height]].map(([w, h]) => [e.x + w * Math.cos(a) - h * Math.sin(a), e.y + w * Math.sin(a) + h * Math.cos(a)]);
      });
      const xs = corners.map((c) => c[0]);
      const ys = corners.map((c) => c[1]);
      const spot = `${at.pageId} ${Math.round(at.x)} ${Math.round(at.y)}`;
      clipboard.pastes = clipboard.spot === spot ? clipboard.pastes + 1 : 0;
      clipboard.spot = spot;
      dx = at.x - (Math.min(...xs) + Math.max(...xs)) / 2 + 24 * clipboard.pastes;
      dy = at.y - (Math.min(...ys) + Math.max(...ys)) / 2 + 24 * clipboard.pastes;
    } else if (clipboard.pageId === page.id) {
      // Same page: offset each paste so copies don't hide the original. Other page: same spot.
      dx = dy = 24 * ++clipboard.pastes;
    }
    const copies = regroup(clipboard.elements.map((e) => ({ ...clone(e), id: nanoid(10), x: e.x + dx, y: e.y + dy, locked: false })));
    get().updatePage((p) => ({ ...p, elements: [...p.elements, ...copies] }), true, page.id);
    set({ activePageId: page.id, selectedIds: copies.map((c) => c.id) });
    return true;
  },
  transferElements: (ids, toPageId, { dx, dy }, copy = false) => {
    const { design } = get();
    if (!design) return;
    const moving = design.pages.flatMap((p) => p.elements.filter((e) => ids.includes(e.id)));
    if (!moving.length) return;
    const shifted = moving.map((e) => ({ ...clone(e), id: copy ? nanoid(10) : e.id, x: e.x + dx, y: e.y + dy, ...(copy ? { locked: false } : {}) }));
    const placed = copy ? regroup(shifted) : shifted;
    get().update((d) => ({
      ...d,
      pages: d.pages.map((p) => {
        const kept = copy ? p.elements : p.elements.filter((e) => !ids.includes(e.id));
        return p.id === toPageId ? { ...p, elements: [...kept, ...placed] } : { ...p, elements: kept };
      }),
    }));
    set({ activePageId: toPageId, selectedIds: placed.map((e) => e.id) });
  },
  reorder: (id, dir) =>
    get().update((d) => ({
      ...d,
      pages: d.pages.map((p) => {
        const els = [...p.elements];
        const i = els.findIndex((e) => e.id === id);
        if (i < 0) return p;
        const [el] = els.splice(i, 1);
        const to = dir === "top" ? els.length : dir === "bottom" ? 0 : dir === "up" ? Math.min(els.length, i + 1) : Math.max(0, i - 1);
        els.splice(to, 0, el);
        return { ...p, elements: els };
      }),
    })),
  reorderSelected: (dir) => {
    const ids = get().selectedIds;
    if (!ids.length) return;
    get().updatePage((p) => {
      let els = [...p.elements];
      const sel = new Set(ids);
      if (dir === "top" || dir === "bottom") {
        const picked = els.filter((e) => sel.has(e.id));
        const rest = els.filter((e) => !sel.has(e.id));
        els = dir === "top" ? [...rest, ...picked] : [...picked, ...rest];
      } else if (dir === "up") {
        for (let i = els.length - 2; i >= 0; i--)
          if (sel.has(els[i].id) && !sel.has(els[i + 1].id)) [els[i], els[i + 1]] = [els[i + 1], els[i]];
      } else {
        for (let i = 1; i < els.length; i++)
          if (sel.has(els[i].id) && !sel.has(els[i - 1].id)) [els[i], els[i - 1]] = [els[i - 1], els[i]];
      }
      return { ...p, elements: els };
    });
  },
  moveLayerTo: (id, index) =>
    get().updatePage((p) => {
      const els = [...p.elements];
      const i = els.findIndex((e) => e.id === id);
      if (i < 0) return p;
      const [el] = els.splice(i, 1);
      els.splice(Math.max(0, Math.min(els.length, index)), 0, el);
      return { ...p, elements: els };
    }),
  addPage: (afterId) => {
    const id = nanoid(10);
    get().update((d) => {
      const i = afterId ? d.pages.findIndex((p) => p.id === afterId) : d.pages.length - 1;
      const pages = [...d.pages];
      const ref = d.pages[i];
      pages.splice(i + 1, 0, { id, background: "#ffffff", elements: [], ...(ref?.width ? { width: ref.width, height: ref.height } : {}) });
      return { ...d, pages };
    });
    set({ activePageId: id, selectedIds: [] });
  },
  duplicatePage: (pid) => {
    const id = nanoid(10);
    get().update((d) => {
      const i = d.pages.findIndex((p) => p.id === pid);
      const src = d.pages[i];
      const copy: Page = { ...clone(src), id, elements: regroup(src.elements.map((e) => ({ ...clone(e), id: nanoid(10) }))) };
      const pages = [...d.pages];
      pages.splice(i + 1, 0, copy);
      return { ...d, pages };
    });
    set({ activePageId: id, selectedIds: [] });
  },
  deletePage: (pid) => {
    const d = get().design;
    if (!d) return;
    if (d.pages.length === 1) {
      get().updatePage((p) => ({ ...p, elements: [], background: "#ffffff", title: "" }), true, pid);
      return;
    }
    const i = d.pages.findIndex((p) => p.id === pid);
    get().update((x) => ({ ...x, pages: x.pages.filter((p) => p.id !== pid) }));
    const pages = get().design!.pages;
    set({ activePageId: pages[Math.max(0, i - 1)].id, selectedIds: [] });
  },
  movePage: (pid, dir) =>
    get().update((d) => {
      const pages = [...d.pages];
      const i = pages.findIndex((p) => p.id === pid);
      const j = i + dir;
      if (j < 0 || j >= pages.length) return d;
      [pages[i], pages[j]] = [pages[j], pages[i]];
      return { ...d, pages };
    }),
  undo: () => {
    const { past, design, future } = get();
    if (!past.length || !design) return;
    const prev = past[past.length - 1];
    set({ design: prev, past: past.slice(0, -1), future: [design, ...future], dirty: true, selectedIds: [] });
    if (!prev.pages.some((p) => p.id === get().activePageId)) set({ activePageId: prev.pages[0].id });
  },
  redo: () => {
    const { past, design, future } = get();
    if (!future.length || !design) return;
    const [next, ...rest] = future;
    set({ design: next, past: [...past, design], future: rest, dirty: true, selectedIds: [] });
    if (!next.pages.some((p) => p.id === get().activePageId)) set({ activePageId: next.pages[0].id });
  },
  markSaved: () => set({ dirty: false }),
}));

export const newId = () => nanoid(10);
