"use client";
import { nanoid } from "nanoid";
import { saveDesign, uploadImage } from "./storage";
import { makeImage } from "./elements";
import { normalizeDesign, type Design, type DesignInput } from "./types";

/** Save a new design and return its id. */
export async function createDesign(partial: DesignInput | Omit<DesignInput, "id" | "updatedAt">): Promise<string> {
  const d: Design = normalizeDesign({ ...partial, id: nanoid(12), updatedAt: Date.now() } as DesignInput);
  await saveDesign(d);
  return d.id;
}

export const createBlank = (w: number, h: number, name = "Untitled design") =>
  createDesign({ name, width: w, height: h, background: "#ffffff", elements: [] });

/** New design sized to an uploaded photo (long side up to 4000 px). */
export async function createFromImage(file: File): Promise<string> {
  const item = await uploadImage(file, file.name);
  const { w, h } = await new Promise<{ w: number; h: number }>((res) => {
    const i = new Image();
    i.onload = () => res({ w: i.naturalWidth, h: i.naturalHeight });
    i.src = item.url;
  });
  const k = Math.min(1, 4000 / Math.max(w, h));
  const W = Math.round(w * k);
  const H = Math.round(h * k);
  return createDesign({ name: file.name.replace(/\.[^.]+$/, ""), width: W, height: H, background: "#ffffff", elements: [makeImage(item.url, W, H, { x: 0, y: 0 })] });
}
