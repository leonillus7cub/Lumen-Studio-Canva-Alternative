"use client";
import { useEditor } from "@/lib/store";
import { makeImage } from "@/lib/elements";
import type { FrameElement } from "@/lib/types";
import type { PagePoint } from "@/lib/pointer";

/** Put an image inside a frame. */
export function fillFrame(id: string, src: string, w: number, h: number) {
  useEditor.getState().updateElement(id, { src, imgW: w, imgH: h, focusX: 0.5, focusY: 0.5, imgZoom: 1 } as Partial<FrameElement>);
}

/** The single selected frame on the active page, if any. */
export function selectedFrame(): FrameElement | null {
  const st = useEditor.getState();
  const page = st.design?.pages.find((p) => p.id === st.activePageId);
  const sel = page?.elements.filter((e) => st.selectedIds.includes(e.id)) ?? [];
  return sel.length === 1 && sel[0].type === "frame" ? (sel[0] as FrameElement) : null;
}

/** Add an image to the page, fitted to ~60% of the page and centered. If a frame is selected, fill it instead. */
/** Add a picture to the page: centred on `at` when given, in the middle of the active page otherwise. */
export function addImageToPage(src: string, natW: number, natH: number, at?: PagePoint | null) {
  if (at && !selectedFrame()) useEditor.getState().setActivePage(at.pageId);
  const d = useEditor.getState().pageDesign();
  if (!d) return;
  const frame = selectedFrame();
  if (frame) return fillFrame(frame.id, src, natW, natH);
  const max = Math.min(d.width, d.height) * 0.6;
  const s = Math.min(1, max / Math.max(natW, natH));
  const w = natW * s;
  const h = natH * s;
  useEditor.getState().addElement(makeImage(src, w, h, { x: (at?.x ?? d.width / 2) - w / 2, y: (at?.y ?? d.height / 2) - h / 2 }));
}

export function imageSize(src: string): Promise<{ w: number; h: number }> {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res({ w: i.naturalWidth, h: i.naturalHeight });
    i.onerror = rej;
    i.src = src;
  });
}

export function downloadUrl(url: string, filename: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
