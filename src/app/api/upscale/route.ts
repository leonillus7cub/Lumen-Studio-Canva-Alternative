/**
 * Cloud AI upscaler. Runs Real-ESRGAN "realesr-general-x4v3" blended 50/50 with its "wdn" twin (denoise strength 0.5; BSD-3-Clause) on the server with
 * ONNX Runtime, so the user's device does no heavy work.
 *
 * POST raw image bytes (PNG/JPEG/WebP, up to ~4 MB and MAX_IN pixels) to /api/upscale?w=<target>&h=<target>.
 * Returns a PNG of exactly w×h. Each AI pass is 4×; small images get two passes to reach 4K.
 * The image isn't stored anywhere.
 */
import path from "node:path";
import { readFile } from "node:fs/promises";
import sharp, { type Sharp } from "sharp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const MAX_IN = 1_100_000; // pixels in one AI pass
const MAX_OUT = 33_000_000; // ~8K
const TILE = 256;
const PAD = 12;

/* eslint-disable @typescript-eslint/no-explicit-any */
let sessionP: Promise<{ ort: any; session: any }> | null = null;
function getSession() {
  sessionP ??= (async () => {
    const ort = await import("onnxruntime-node");
    const model = await readFile(path.join(process.cwd(), "public/models/sr/realesr-general-x4v3.onnx"));
    const session = await ort.InferenceSession.create(model, {
      executionProviders: ["cpu"],
      graphOptimizationLevel: "all",
      intraOpNumThreads: 0, // all cores
    });
    return { ort, session };
  })().catch((e) => {
    sessionP = null;
    throw e;
  });
  return sessionP;
}

/** One 4× pass over an RGB image, in overlapping tiles. */
async function pass(rgb: Buffer, W: number, H: number): Promise<Buffer> {
  const { ort, session } = await getSession();
  const S = TILE;
  const core = S - 2 * PAD;
  const OW = W * 4;
  const OH = H * 4;
  const out = Buffer.alloc(OW * OH * 3);
  const n = S * S;
  const input = new Float32Array(3 * n);
  const OS = S * 4;
  const on = OS * OS;
  for (let ty = 0; ty * core < H; ty++) {
    for (let tx = 0; tx * core < W; tx++) {
      const x0 = tx * core - PAD;
      const y0 = ty * core - PAD;
      for (let y = 0; y < S; y++) {
        const sy = Math.min(H - 1, Math.max(0, y0 + y));
        for (let x = 0; x < S; x++) {
          const sx = Math.min(W - 1, Math.max(0, x0 + x));
          const p = (sy * W + sx) * 3;
          const q = y * S + x;
          input[q] = rgb[p] / 255;
          input[n + q] = rgb[p + 1] / 255;
          input[2 * n + q] = rgb[p + 2] / 255;
        }
      }
      const res = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, S, S]) });
      const o = res[session.outputNames[0]].data as Float32Array;
      const cx = tx * core * 4;
      const cy = ty * core * 4;
      const cw = Math.min(core * 4, OW - cx);
      const ch = Math.min(core * 4, OH - cy);
      for (let y = 0; y < ch; y++) {
        const oy = (PAD * 4 + y) * OS + PAD * 4;
        let d = ((cy + y) * OW + cx) * 3;
        for (let x = 0; x < cw; x++, d += 3) {
          const q = oy + x;
          out[d] = Math.max(0, Math.min(255, o[q] * 255 + 0.5));
          out[d + 1] = Math.max(0, Math.min(255, o[on + q] * 255 + 0.5));
          out[d + 2] = Math.max(0, Math.min(255, o[2 * on + q] * 255 + 0.5));
        }
      }
    }
  }
  return out;
}

const raw = (img: Sharp) => img.removeAlpha().raw().toBuffer({ resolveWithObject: true });

export async function POST(req: Request) {
  const url = new URL(req.url);
  const TW = Math.round(Number(url.searchParams.get("w")));
  const TH = Math.round(Number(url.searchParams.get("h")));
  if (!(TW > 0 && TH > 0) || TW * TH > MAX_OUT) return Response.json({ error: "Bad target size." }, { status: 400 });
  const body = Buffer.from(await req.arrayBuffer());
  if (!body.length || body.length > 4_400_000) return Response.json({ error: "Image too large to send." }, { status: 413 });
  try {
    let { data, info }: { data: Buffer; info: { width: number; height: number } } = await raw(sharp(body, { limitInputPixels: MAX_IN * 4 }).rotate());
    let W = info.width;
    let H = info.height;
    if (W * H > MAX_IN) return Response.json({ error: "Image too large for one pass." }, { status: 413 });
    const passes = TW > W * 8 ? 2 : 1; // two AI passes look over-smoothed, so only for tiny images
    for (let p = 0; p < passes; p++) {
      if (p === passes - 1) {
        // last pass: feed only what the target needs
        let iw = Math.min(W, Math.ceil(TW / 4));
        let ih = Math.min(H, Math.ceil(TH / 4));
        if (iw * ih > MAX_IN) {
          const s = Math.sqrt(MAX_IN / (iw * ih));
          iw = Math.round(iw * s);
          ih = Math.round(ih * s);
        }
        if (iw !== W || ih !== H) {
          ({ data, info } = await raw(sharp(data, { raw: { width: W, height: H, channels: 3 } }).resize(iw, ih, { kernel: "lanczos3", fit: "fill" })));
          W = iw;
          H = ih;
        }
      }
      data = await pass(data, W, H);
      W *= 4;
      H *= 4;
    }
    let img = sharp(data, { raw: { width: W, height: H, channels: 3 }, limitInputPixels: false });
    if (W !== TW || H !== TH) img = img.resize(TW, TH, { kernel: "lanczos3", fit: "fill" });
    const png = await img.png({ compressionLevel: 6 }).toBuffer();
    // Stream it: big 4K PNGs are over the size limit for a plain (non-streamed) response.
    const stream = new ReadableStream({
      start(c) {
        for (let i = 0; i < png.length; i += 1 << 20) c.enqueue(new Uint8Array(png.subarray(i, i + (1 << 20))));
        c.close();
      },
    });
    return new Response(stream, { headers: { "Content-Type": "image/png", "Cache-Control": "no-store", "X-Upscale-Size": `${TW}x${TH}` } });
  } catch (e) {
    console.error("upscale failed", e);
    return Response.json({ error: "The cloud upscaler failed." }, { status: 500 });
  }
}
