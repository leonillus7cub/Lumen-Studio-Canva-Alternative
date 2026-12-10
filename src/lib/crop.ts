/** Canva-style cropping: drag one edge of an image to hide (or bring back) that part of the picture. */
import type { ImageElement } from "./types";

export type Side = "left" | "right" | "top" | "bottom";

const OPPOSITE: Record<Side, Side> = { left: "right", right: "left", top: "bottom", bottom: "top" };

/**
 * The element after its `side` has been dragged so the box measures `size` along that axis.
 * The picture stays still while the edge moves over it. Dragging past the end of the picture
 * enlarges it to keep the box filled (trimming the other direction evenly).
 */
export function cropEdge(el: ImageElement, side: Side, size: number, natural: { w: number; h: number }) {
  const horizontal = side === "left" || side === "right";
  const old = el.crop ?? { x: 0, y: 0, width: natural.w, height: natural.h };
  const crop = { ...old };
  // "along" is the dragged direction, "across" the other one
  const [pos, len, max] = horizontal ? (["x", "width", natural.w] as const) : (["y", "height", natural.h] as const);
  const [crossPos, crossLen] = horizontal ? (["y", "height"] as const) : (["x", "width"] as const);
  // On a flipped image the left edge on screen is the right side of the picture
  const flipped = horizontal ? el.flipX : el.flipY;
  const src = flipped ? OPPOSITE[side] : side;
  const fromStart = src === "left" || src === "top";

  const scale = el[len] / old[len]; // screen units per picture pixel
  const available = fromStart ? old[pos] + old[len] : max - old[pos];
  const wanted = size / scale;

  crop[len] = Math.min(wanted, available);
  if (fromStart) crop[pos] = old[pos] + old[len] - crop[len];
  if (wanted > available) {
    const zoom = wanted / available;
    crop[crossLen] = old[crossLen] / zoom;
    crop[crossPos] = old[crossPos] + (old[crossLen] - crop[crossLen]) / 2;
  }

  // Keep the opposite edge where it was, also when the element is rotated
  const moved = side === "left" || side === "top" ? el[len] - size : 0;
  const rad = ((el.rotation || 0) * Math.PI) / 180;
  const [ux, uy] = horizontal ? [Math.cos(rad), Math.sin(rad)] : [-Math.sin(rad), Math.cos(rad)];

  return {
    crop,
    x: el.x + moved * ux,
    y: el.y + moved * uy,
    width: horizontal ? size : el.width,
    height: horizontal ? el.height : size,
  };
}
