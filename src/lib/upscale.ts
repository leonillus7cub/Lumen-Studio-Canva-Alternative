"use client";
/**
 * AI image enhancer / upscaler that runs 100% on this device (free, private, no API key).
 *
 *  - Model: Real-ESRGAN "realesr-general-x4v3" (BSD-3-Clause, github.com/xinntao/Real-ESRGAN), converted to
 *    ONNX and served from /public/models/sr. It is trained on real-world blurry, noisy and JPEG-damaged photos,
 *    so it restores detail (edges, hair, text) instead of just making the pixels bigger.
 *  - Runtime: ONNX Runtime Web. Uses the graphics card (WebGPU) when the browser has it, which is many times
 *    faster, otherwise the CPU (WebAssembly).
 *  - The image is processed in overlapping tiles so large photos fit in memory, then stitched together.
 *  - "4k" makes the long side 3840 px. Small images get two AI passes to get there.
 *  - Cloud first: the same model runs on our server (/api/upscale), so slow devices aren't loaded.
 *    If the server can't be reached, it runs on this device instead.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Scale = 2 | 4 | "4k";

export interface UpscaleResult {
  blob: Blob;
  width: number;
  height: number;
  method: "cloud" | "device";
}

const MODEL_URL = "/models/sr/realesr-general-x4v3.onnx";
const GPU_WASM_PARTS = ["/ort/ort-wasm-simd-threaded.asyncify.wasm.part0", "/ort/ort-wasm-simd-threaded.asyncify.wasm.part1"];
const UHD = 3840;
/** Largest output we produce (pixels). Browsers fail on huge canvases. ~8K. */
const MAX_OUTPUT = 33_000_000;
/** Largest input for one AI pass. Bigger inputs are shrunk first (the model restores the detail). */
const MAX_AI_INPUT = { gpu: 4_200_000, cpu: 1_000_000 };
const PAD = 12; // tile overlap so seams don't show

type Engine = { ort: any; session: any; gpu: boolean };
let engineP: Promise<Engine> | null = null;

async function fetchParts(urls: string[], onProgress?: (p: number) => void): Promise<Uint8Array> {
  const bufs: Uint8Array[] = [];
  for (let i = 0; i < urls.length; i++) {
    const res = await fetch(urls[i]);
    if (!res.ok) throw new Error("Couldn't download the AI model (" + res.status + ").");
    bufs.push(new Uint8Array(await res.arrayBuffer()));
    onProgress?.((i + 1) / urls.length);
  }
  const out = new Uint8Array(bufs.reduce((n, b) => n + b.length, 0));
  let o = 0;
  for (const b of bufs) {
    out.set(b, o);
    o += b.length;
  }
  return out;
}

async function hasWebGPU() {
  try {
    const gpu = (navigator as any).gpu;
    return !!gpu && !!(await gpu.requestAdapter());
  } catch {
    return false;
  }
}

async function loadEngine(): Promise<Engine> {
  engineP ??= (async () => {
    const model = fetchParts([MODEL_URL]);
    if (await hasWebGPU()) {
      try {
        const ort: any = await import(/* webpackIgnore: true */ "/ort/ort.webgpu.bundle.min.mjs" as string);
        ort.env.wasm.wasmBinary = (await fetchParts(GPU_WASM_PARTS)).buffer;
        ort.env.wasm.numThreads = 1;
        const session = await ort.InferenceSession.create(await model, { executionProviders: ["webgpu"] });
        return { ort, session, gpu: true };
      } catch (e) {
        console.warn("WebGPU upscaler unavailable, using CPU", e);
      }
    }
    const ort: any = await import(/* webpackIgnore: true */ "/ort/ort.wasm.bundle.min.mjs" as string);
    ort.env.wasm.wasmPaths = { wasm: "/ort/ort-wasm-simd-threaded.wasm" };
    ort.env.wasm.numThreads = globalThis.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
    const session = await ort.InferenceSession.create(await model, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
    return { ort, session, gpu: false };
  })().catch((e) => {
    engineP = null;
    throw e;
  });
  return engineP;
}

/** Start downloading the model early (e.g. when the upscaler opens). */
export function preloadUpscaler() {
  loadEngine().catch(() => {});
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    if (!src.startsWith("data:") && !src.startsWith("blob:")) img.crossOrigin = "anonymous";
    img.onload = () => res(img);
    img.onerror = () => rej(new Error("Could not load image"));
    img.src = src;
  });
}

/** Copy any image source onto a same-origin image so it can always be exported. */
async function toSafeImage(src: string): Promise<HTMLImageElement> {
  if (src.startsWith("data:") || src.startsWith("blob:")) return loadImage(src);
  try {
    const blob = await (await fetch(src, { mode: "cors" })).blob();
    return loadImage(URL.createObjectURL(blob));
  } catch {
    return loadImage(src);
  }
}

type Src = HTMLImageElement | HTMLCanvasElement;
const sizeOf = (s: Src) => (s instanceof HTMLImageElement ? { w: s.naturalWidth, h: s.naturalHeight } : { w: s.width, h: s.height });

/** High-quality resize in halving steps (avoids the blur/aliasing of one big jump). */
function resize(src: Src, w: number, h: number): HTMLCanvasElement {
  let cur: Src = src;
  let { w: cw, h: ch } = sizeOf(src);
  for (;;) {
    // shrinking by more than 2× in one go looks jagged, so step down
    const nw = cw / 2 > w ? Math.round(cw / 2) : w;
    const nh = ch / 2 > h ? Math.round(ch / 2) : h;
    const c = document.createElement("canvas");
    c.width = nw;
    c.height = nh;
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(cur, 0, 0, nw, nh);
    cur = c;
    cw = nw;
    ch = nh;
    if (nw === w && nh === h) return c;
  }
}

/** One 4× AI pass over the whole image, in tiles. */
async function aiPass(eng: Engine, src: HTMLCanvasElement, onProgress: (p: number) => void): Promise<HTMLCanvasElement> {
  const { ort, session, gpu } = eng;
  const W = src.width;
  const H = src.height;
  const px = src.getContext("2d")!.getImageData(0, 0, W, H).data;
  const S = gpu ? 256 : 160; // tile size the model sees (fixed, so the GPU compiles once)
  const core = S - 2 * PAD;
  const OW = W * 4;
  const OH = H * 4;
  const out = new ImageData(OW, OH);
  const od = out.data;
  const n = S * S;
  const input = new Float32Array(3 * n);
  const tx = Math.ceil(W / core);
  const ty = Math.ceil(H / core);
  let done = 0;
  for (let j = 0; j < ty; j++) {
    for (let i = 0; i < tx; i++) {
      const x0 = i * core - PAD;
      const y0 = j * core - PAD;
      // tile with edge pixels repeated past the border
      for (let y = 0; y < S; y++) {
        const sy = Math.min(H - 1, Math.max(0, y0 + y));
        for (let x = 0; x < S; x++) {
          const sx = Math.min(W - 1, Math.max(0, x0 + x));
          const p = (sy * W + sx) * 4;
          const q = y * S + x;
          input[q] = px[p] / 255;
          input[n + q] = px[p + 1] / 255;
          input[2 * n + q] = px[p + 2] / 255;
        }
      }
      const res = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, S, S]) });
      const t = res[session.outputNames[0]];
      const o = (t.data ?? (await t.getData())) as Float32Array;
      t.dispose?.();
      const OS = S * 4;
      const on = OS * OS;
      // copy the tile's centre (no overlap) into the output
      const cx = i * core * 4;
      const cy = j * core * 4;
      const cw = Math.min(core * 4, OW - cx);
      const chh = Math.min(core * 4, OH - cy);
      for (let y = 0; y < chh; y++) {
        const oy = (PAD * 4 + y) * OS + PAD * 4;
        let d = ((cy + y) * OW + cx) * 4;
        for (let x = 0; x < cw; x++, d += 4) {
          const q = oy + x;
          od[d] = o[q] * 255 + 0.5;
          od[d + 1] = o[on + q] * 255 + 0.5;
          od[d + 2] = o[2 * on + q] * 255 + 0.5;
          od[d + 3] = 255;
        }
      }
      onProgress(++done / (tx * ty));
      // let the page breathe between tiles
      if (!gpu || done % 8 === 0) await new Promise((r) => setTimeout(r, 0));
    }
  }
  const c = document.createElement("canvas");
  c.width = OW;
  c.height = OH;
  c.getContext("2d")!.putImageData(out, 0, 0);
  return c;
}

async function canvasToBlob(c: HTMLCanvasElement): Promise<Blob> {
  const b = await new Promise<Blob | null>((res) => {
    try {
      c.toBlob(res, "image/png");
    } catch {
      res(null);
    }
  });
  if (b) return b;
  // Some browsers return null for big PNGs; JPEG is much lighter.
  const j = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.95));
  if (j) return j;
  throw new Error("The browser could not encode the upscaled image (it may be too large).");
}

function hasTransparency(c: HTMLCanvasElement) {
  const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
  return false;
}

/** Output size for a scale choice, kept under the browser's canvas limit. */
export function targetSize(w: number, h: number, scale: Scale) {
  const k0 = scale === "4k" ? UHD / Math.max(w, h) : scale;
  const k = Math.min(k0, Math.sqrt(MAX_OUTPUT / (w * h)));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)), k };
}

export async function upscaleImage(src: string, scale: Scale, onProgress?: (p: number) => void): Promise<UpscaleResult> {
  const img = await toSafeImage(src);
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  const { w: TW, h: TH, k } = targetSize(W, H, scale);
  if (k < 1.05) {
    const mp = ((W * H) / 1e6).toFixed(1);
    throw new Error(
      scale === "4k"
        ? `This image is already ${W}×${H}, which is 4K or larger.`
        : `This photo is already ${W}×${H} (${mp} MP), about as large as a browser can handle.`
    );
  }
  onProgress?.(0);
  const base = resize(img, W, H);
  const hasAlpha = hasTransparency(base);
  let out: HTMLCanvasElement | null = null;
  let method: UpscaleResult["method"] = "cloud";
  try {
    out = await cloudUpscale(base, TW, TH, onProgress);
  } catch (e) {
    console.warn("Cloud upscale unavailable, running on this device", e);
    method = "device";
    out = await deviceUpscale(base, TW, TH, k, onProgress);
  }

  // The model only does colour; carry transparency over from the original.
  if (hasAlpha) {
    const a = resize(img, TW, TH).getContext("2d")!.getImageData(0, 0, TW, TH).data;
    const ctx = out.getContext("2d")!;
    const im = ctx.getImageData(0, 0, TW, TH);
    for (let i = 3; i < a.length; i += 4) im.data[i] = a[i];
    ctx.putImageData(im, 0, 0);
  }
  const blob = await canvasToBlob(out);
  onProgress?.(1);
  return { blob, width: TW, height: TH, method };
}

const CLOUD_MAX_IN = 1_000_000; // pixels sent to the server
const CLOUD_MAX_BYTES = 4_000_000;

async function encode(c: HTMLCanvasElement, type: string, q?: number) {
  const b = await new Promise<Blob | null>((res) => c.toBlob(res, type, q));
  if (!b) throw new Error("encode failed");
  return b;
}

async function cloudUpscale(base: HTMLCanvasElement, TW: number, TH: number, onProgress?: (p: number) => void) {
  // Send only what the server needs: at most TW/4 (one pass) or the original (two passes), capped.
  const twoPass = TW > base.width * 8;
  let iw = twoPass ? base.width : Math.min(base.width, Math.ceil(TW / 4));
  let ih = twoPass ? base.height : Math.min(base.height, Math.ceil(TH / 4));
  if (iw * ih > CLOUD_MAX_IN) {
    const s = Math.sqrt(CLOUD_MAX_IN / (iw * ih));
    iw = Math.floor(iw * s);
    ih = Math.floor(ih * s);
  }
  const inp = iw === base.width && ih === base.height ? base : resize(base, iw, ih);
  let body = await encode(inp, "image/png");
  if (body.size > CLOUD_MAX_BYTES) body = await encode(inp, "image/jpeg", 0.95);
  // No real progress from the server: ease towards 90% while it works.
  const t0 = Date.now();
  const est = (twoPass ? 25 : 15) * 1000;
  const timer = setInterval(() => onProgress?.(Math.min(0.9, 0.9 * (1 - Math.exp(-(Date.now() - t0) / est)))), 300);
  try {
    const res = await fetch(`/api/upscale?w=${TW}&h=${TH}`, { method: "POST", body, headers: { "Content-Type": body.type } });
    if (!res.ok) throw new Error("cloud upscaler returned " + res.status);
    const blob = await res.blob();
    const done = await loadImage(URL.createObjectURL(blob));
    if (done.naturalWidth !== TW || done.naturalHeight !== TH) throw new Error("cloud upscaler returned the wrong size");
    onProgress?.(0.95);
    return resize(done, TW, TH);
  } finally {
    clearInterval(timer);
  }
}

async function deviceUpscale(base: HTMLCanvasElement, TW: number, TH: number, k: number, onProgress?: (p: number) => void) {
  const eng = await loadEngine();
  const cap = MAX_AI_INPUT[eng.gpu ? "gpu" : "cpu"];

  // Plan the passes: each pass is 4×. Feed the model only what it needs for the target size.
  const passes = k > 8 ? 2 : 1; // two AI passes look over-smoothed, so only for tiny images
  let cur: HTMLCanvasElement = base;
  for (let p = 0; p < passes; p++) {
    const last = p === passes - 1;
    let iw = last ? Math.min(cur.width, Math.ceil(TW / 4)) : cur.width;
    let ih = last ? Math.min(cur.height, Math.ceil(TH / 4)) : cur.height;
    if (iw * ih > cap) {
      const s = Math.sqrt(cap / (iw * ih));
      iw = Math.round(iw * s);
      ih = Math.round(ih * s);
    }
    if (iw !== cur.width || ih !== cur.height) cur = resize(cur, iw, ih);
    cur = await aiPass(eng, cur, (f) => onProgress?.((p + f) / passes * 0.97));
  }
  return cur.width === TW && cur.height === TH ? cur : resize(cur, TW, TH);
}
