"use client";
/**
 * Background remover.
 *
 *  - AI: the "silueta" salient-object model (a compact U²-Net, from the rembg project, MIT/Apache-2.0)
 *    running on this device with ONNX Runtime Web. Nothing is uploaded. Files live in /public:
 *    /ort (runtime, about 15 MB) and /models/bg (model, 44 MB in two parts so each file stays small).
 *  - Color: a classic "magic eraser". It removes pixels close to the background color, either only
 *    the area connected to the image edges (keeps same-colored details inside the subject) or everywhere.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Ort = any;

const MODEL_PARTS = ["/models/bg/silueta.onnx.part0", "/models/bg/silueta.onnx.part1"];
const SIZE = 320;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];
const MAX_SIDE = 4000;

let sessionP: Promise<{ ort: Ort; session: any }> | null = null;

async function loadModel(onProgress?: (p: number) => void) {
  sessionP ??= (async () => {
    const ort: Ort = await import(/* webpackIgnore: true */ "/ort/ort.wasm.bundle.min.mjs" as string);
    ort.env.wasm.wasmPaths = { wasm: "/ort/ort-wasm-simd-threaded.wasm" };
    ort.env.wasm.numThreads = globalThis.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
    // Download the model parts with progress, then join them.
    const parts: Uint8Array[] = [];
    let total = 0;
    for (let i = 0; i < MODEL_PARTS.length; i++) {
      const res = await fetch(MODEL_PARTS[i]);
      if (!res.ok) throw new Error("Couldn't download the background-removal model (" + res.status + ").");
      const len = Number(res.headers.get("content-length")) || 0;
      const reader = res.body!.getReader();
      const chunks: Uint8Array[] = [];
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        got += value.length;
        if (len) onProgress?.(((i + got / len) / MODEL_PARTS.length) * 0.8);
      }
      const buf = new Uint8Array(got);
      let o = 0;
      for (const c of chunks) {
        buf.set(c, o);
        o += c.length;
      }
      parts.push(buf);
      total += got;
    }
    const model = new Uint8Array(total);
    let off = 0;
    for (const p of parts) {
      model.set(p, off);
      off += p.length;
    }
    const session = await ort.InferenceSession.create(model, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
    return { ort, session };
  })().catch((e) => {
    sessionP = null;
    throw e;
  });
  return sessionP;
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    if (!src.startsWith("data:") && !src.startsWith("blob:")) img.crossOrigin = "anonymous";
    img.onload = () => res(img);
    img.onerror = () => rej(new Error("Couldn't read this image."));
    img.src = src;
  });
}

function sourceCanvas(img: HTMLImageElement) {
  const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.naturalWidth * k));
  c.height = Math.max(1, Math.round(img.naturalHeight * k));
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

const toBlob = (c: HTMLCanvasElement) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Couldn't save the result."))), "image/png"));

export interface BgResult {
  blob: Blob;
  width: number;
  height: number;
}

/** AI cut-out: keeps the main subject, makes everything else transparent. */
export async function removeBackgroundAI(src: string, onProgress?: (p: number) => void): Promise<BgResult> {
  const [{ ort, session }, img] = await Promise.all([loadModel(onProgress), loadImage(src)]);
  onProgress?.(0.85);
  const canvas = sourceCanvas(img);
  const { width: W, height: H } = canvas;

  // Model input: 320×320 RGB, normalized, channels first.
  const small = document.createElement("canvas");
  small.width = small.height = SIZE;
  const sctx = small.getContext("2d")!;
  sctx.fillStyle = "#fff"; // transparent areas count as background
  sctx.fillRect(0, 0, SIZE, SIZE);
  sctx.drawImage(canvas, 0, 0, SIZE, SIZE);
  const px = sctx.getImageData(0, 0, SIZE, SIZE).data;
  const n = SIZE * SIZE;
  const input = new Float32Array(3 * n);
  for (let i = 0; i < n; i++)
    for (let ch = 0; ch < 3; ch++) input[ch * n + i] = (px[i * 4 + ch] / 255 - MEAN[ch]) / STD[ch];

  const feeds = { [session.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, SIZE, SIZE]) };
  const out = await session.run(feeds);
  const pred = out[session.outputNames[0]].data as Float32Array;
  onProgress?.(0.95);

  // Normalize to 0..1, then draw as an alpha mask and scale it up smoothly.
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < n; i++) {
    if (pred[i] < lo) lo = pred[i];
    if (pred[i] > hi) hi = pred[i];
  }
  const range = hi - lo || 1;
  const mask = sctx.createImageData(SIZE, SIZE);
  for (let i = 0; i < n; i++) {
    let a = (pred[i] - lo) / range;
    a = Math.min(1, Math.max(0, (a - 0.08) / 0.84)); // crisper edges, cleaner background
    mask.data[i * 4 + 3] = Math.round(a * 255);
  }
  const m = document.createElement("canvas");
  m.width = m.height = SIZE;
  m.getContext("2d")!.putImageData(mask, 0, 0);

  const ctx = canvas.getContext("2d")!;
  ctx.globalCompositeOperation = "destination-in";
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(m, 0, 0, W, H);
  ctx.globalCompositeOperation = "source-over";

  // The model keeps whatever sits inside the subject, such as the hole in an "O" or a gap between two letters.
  // When the picture has a plain background, erase those leftover pockets of background color too.
  const bg = edgeBackground(img);
  if (bg.share > 0.6) {
    const im = ctx.getImageData(0, 0, W, H);
    eraseRegions(im.data, W, H, bg.rgb, 40, 24, Math.max(6, Math.round(W * H * 0.00003)));
    ctx.putImageData(im, 0, 0);
  }
  onProgress?.(1);
  return { blob: await toBlob(canvas), width: W, height: H };
}

/** Most common color around the edges of the image: usually the background. */
export async function guessBackgroundColor(src: string): Promise<string> {
  return (await edgeBackground(await loadImage(src))).hex;
}

interface EdgeBg {
  hex: string;
  rgb: [number, number, number];
  /** share (0..1) of the edge pixels that have this color: close to 1 means a plain background */
  share: number;
}

function edgeBackground(img: HTMLImageElement): EdgeBg {
  const c = document.createElement("canvas");
  const k = Math.min(1, 400 / Math.max(img.naturalWidth, img.naturalHeight));
  c.width = Math.max(1, Math.round(img.naturalWidth * k));
  c.height = Math.max(1, Math.round(img.naturalHeight * k));
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  const counts = new Map<number, { n: number; r: number; g: number; b: number }>();
  let samples = 0;
  const add = (x: number, y: number) => {
    const i = (y * c.width + x) * 4;
    samples++;
    if (d[i + 3] < 128) return;
    const key = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
    const e = counts.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    e.n++;
    e.r += d[i];
    e.g += d[i + 1];
    e.b += d[i + 2];
    counts.set(key, e);
  };
  for (let x = 0; x < c.width; x++) {
    add(x, 0);
    add(x, c.height - 1);
  }
  for (let y = 0; y < c.height; y++) {
    add(0, y);
    add(c.width - 1, y);
  }
  let best = { n: 0, r: 255, g: 255, b: 255 };
  for (const e of counts.values()) if (e.n > best.n) best = e;
  const avg = (v: number) => Math.round(v / Math.max(1, best.n));
  const hex = (v: number) => avg(v).toString(16).padStart(2, "0");
  return {
    hex: best.n ? `#${hex(best.r)}${hex(best.g)}${hex(best.b)}` : "#ffffff",
    rgb: [avg(best.r), avg(best.g), avg(best.b)],
    share: samples ? best.n / samples : 0,
  };
}

const hexToRgb = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

/**
 * Erase every connected region of "near this color" pixels that has at least minSize pixels, wherever it is:
 * touching the border, or fully enclosed (the hole inside an O, A, B, a ring, a badge...). Edges get a soft fade.
 * Pixels that are already transparent are left alone.
 */
function eraseRegions(d: Uint8ClampedArray, W: number, H: number, rgb: [number, number, number], max: number, soft: number, minSize: number) {
  const N = W * H;
  const dist = (p: number) => Math.hypot(d[p * 4] - rgb[0], d[p * 4 + 1] - rgb[1], d[p * 4 + 2] - rgb[2]);
  const near = (p: number) => d[p * 4 + 3] > 10 && dist(p) <= max;
  const seen = new Uint8Array(N);
  const removed = new Uint8Array(N);
  const stack = new Int32Array(N);
  const region = new Int32Array(N);
  const alphaFor = (dd: number) => (dd <= max ? 0 : dd >= max + soft ? 1 : (dd - max) / soft);
  const neighbours = (p: number, fn: (q: number) => void) => {
    const x = p % W;
    if (x > 0) fn(p - 1);
    if (x < W - 1) fn(p + 1);
    if (p >= W) fn(p - W);
    if (p < N - W) fn(p + W);
  };
  for (let s = 0; s < N; s++) {
    if (seen[s] || !near(s)) continue;
    let sp = 0;
    let n = 0;
    stack[sp++] = s;
    seen[s] = 1;
    while (sp) {
      const p = stack[--sp];
      region[n++] = p;
      neighbours(p, (q) => {
        if (!seen[q] && near(q)) {
          seen[q] = 1;
          stack[sp++] = q;
        }
      });
    }
    if (n < minSize) continue;
    for (let i = 0; i < n; i++) {
      removed[region[i]] = 1;
      d[region[i] * 4 + 3] = 0;
    }
    // soften the anti-aliased rim around the erased region
    for (let i = 0; i < n; i++)
      neighbours(region[i], (q) => {
        if (removed[q] || seen[q] === 2) return;
        seen[q] = 2;
        d[q * 4 + 3] = Math.round(d[q * 4 + 3] * alphaFor(dist(q)));
      });
  }
}

/**
 * One solid color: keeps the shape (the alpha) of the image and paints every pixel the same color.
 * An image with no transparency (a logo on a white square) first loses its plain background, otherwise
 * the result would just be a filled rectangle.
 */
export async function makeSolidColor(src: string, color: string): Promise<BgResult> {
  const img = await loadImage(src);
  const canvas = sourceCanvas(img);
  const { width: W, height: H } = canvas;
  const ctx = canvas.getContext("2d")!;
  const im = ctx.getImageData(0, 0, W, H);
  const d = im.data;
  let opaque = true;
  for (let i = 3; i < d.length; i += 4)
    if (d[i] < 250) {
      opaque = false;
      break;
    }
  if (opaque) {
    const bg = edgeBackground(img);
    // 60 ≈ 14% of the largest RGB distance: catches soft shadows and compression noise around a plain background
    eraseRegions(d, W, H, bg.rgb, 60, 30, 1);
  }
  const [r, g, b] = hexToRgb(color);
  for (let i = 0; i < d.length; i += 4) {
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
  }
  ctx.putImageData(im, 0, 0);
  return { blob: await toBlob(canvas), width: W, height: H };
}

/**
 * Remove a color. tolerance 0..100. edgesOnly: only the region touching the image border is removed
 * (like a magic wand from the edges), so the same color inside the subject stays.
 */
export async function removeColor(src: string, color: string, tolerance: number, edgesOnly: boolean): Promise<BgResult> {
  const img = await loadImage(src);
  const canvas = sourceCanvas(img);
  const { width: W, height: H } = canvas;
  const ctx = canvas.getContext("2d")!;
  const im = ctx.getImageData(0, 0, W, H);
  const d = im.data;
  const r0 = parseInt(color.slice(1, 3), 16);
  const g0 = parseInt(color.slice(3, 5), 16);
  const b0 = parseInt(color.slice(5, 7), 16);
  const max = (tolerance / 100) * 442; // 442 ≈ largest RGB distance
  const soft = Math.max(8, max * 0.25); // fade band for smooth edges
  const dist = (i: number) => Math.hypot(d[i] - r0, d[i + 1] - g0, d[i + 2] - b0);
  const alphaFor = (dd: number) => (dd <= max ? 0 : dd >= max + soft ? 1 : (dd - max) / soft);

  if (!edgesOnly) {
    for (let i = 0; i < d.length; i += 4) d[i + 3] = Math.round(d[i + 3] * alphaFor(dist(i)));
  } else {
    // Flood fill from every border pixel through pixels within tolerance (+ the soft band for the fade).
    const seen = new Uint8Array(W * H);
    const stack: number[] = [];
    const push = (p: number) => {
      if (seen[p]) return;
      seen[p] = 1;
      if (dist(p * 4) <= max + soft) stack.push(p);
    };
    for (let x = 0; x < W; x++) {
      push(x);
      push((H - 1) * W + x);
    }
    for (let y = 0; y < H; y++) {
      push(y * W);
      push(y * W + W - 1);
    }
    while (stack.length) {
      const p = stack.pop()!;
      const i = p * 4;
      const dd = dist(i);
      d[i + 3] = Math.round(d[i + 3] * alphaFor(dd));
      if (dd > max) continue; // fade pixels don't spread further
      const x = p % W;
      if (x > 0) push(p - 1);
      if (x < W - 1) push(p + 1);
      if (p >= W) push(p - W);
      if (p < W * (H - 1)) push(p + W);
    }
  }
  ctx.putImageData(im, 0, 0);
  return { blob: await toBlob(canvas), width: W, height: H };
}

/** Warm up: start downloading the model in the background (e.g. when the panel opens). */
export function preloadBgModel() {
  loadModel().catch(() => {});
}
