"use client";
import type Konva from "konva";

/** Shared handles to each page's Konva stage so toolbar actions (export, thumbnails) can reach them. */
export const stageHandle: { stages: Map<string, Konva.Stage>; zoom: number } = { stages: new Map(), zoom: 1 };

export function exportDataUrl(
  pageId: string,
  opts: { pixelRatio?: number; mimeType?: string; quality?: number; transparent?: boolean; onlyIds?: string[] } = {}
): string | null {
  const stage = stageHandle.stages.get(pageId);
  if (!stage) return null;
  const tr = stage.findOne<Konva.Transformer>("Transformer");
  const nodes = tr?.nodes() ?? [];
  tr?.nodes([]);
  const guides = stage.find(".guide");
  guides.forEach((g) => g.hide());
  const hidden: Konva.Node[] = [];
  const hide = (n: Konva.Node) => {
    if (n.visible()) {
      n.hide();
      hidden.push(n);
    }
  };
  try {
    if (opts.transparent) stage.find(".page-bg").forEach(hide);
    let crop: { x: number; y: number; width: number; height: number } | undefined;
    if (opts.onlyIds?.length) {
      const keep = new Set(opts.onlyIds);
      const layer = stage.getLayers()[0];
      const kept: Konva.Node[] = [];
      layer.getChildren().forEach((n) => {
        if (n.name() === "page-bg" || n.getClassName() === "Transformer") return;
        if (keep.has(n.id())) kept.push(n);
        else hide(n);
      });
      if (!kept.length) return null;
      const rects = kept.map((n) => n.getClientRect());
      const x1 = Math.min(...rects.map((r) => r.x));
      const y1 = Math.min(...rects.map((r) => r.y));
      const x2 = Math.max(...rects.map((r) => r.x + r.width));
      const y2 = Math.max(...rects.map((r) => r.y + r.height));
      crop = { x: Math.floor(x1), y: Math.floor(y1), width: Math.ceil(x2 - x1) + 1, height: Math.ceil(y2 - y1) + 1 };
    }
    return stage.toDataURL({
      pixelRatio: (opts.pixelRatio ?? 1) / stageHandle.zoom,
      mimeType: opts.mimeType ?? "image/png",
      quality: opts.quality ?? 0.92,
      ...(crop ?? {}),
    });
  } finally {
    hidden.forEach((n) => n.show());
    tr?.nodes(nodes);
    guides.forEach((g) => g.show());
  }
}
