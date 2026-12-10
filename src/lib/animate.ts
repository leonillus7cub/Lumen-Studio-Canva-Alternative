"use client";
import type Konva from "konva";
import { onWholePage, stageHandle } from "./stageRef";
import type { Animation, AnimationType, Page, TransitionType } from "./types";

export const GENERAL_ANIMS: { type: AnimationType; label: string }[] = [
  { type: "rise", label: "Rise" }, { type: "pan", label: "Pan" }, { type: "fade", label: "Fade" },
  { type: "pop", label: "Pop" }, { type: "wipe", label: "Wipe" }, { type: "blur", label: "Blur" },
  { type: "succession", label: "Succession" }, { type: "breathe", label: "Breathe" }, { type: "baseline", label: "Baseline" },
  { type: "drift", label: "Drift" }, { type: "tectonic", label: "Tectonic" }, { type: "tumble", label: "Tumble" },
  { type: "neon", label: "Neon" }, { type: "scrapbook", label: "Scrapbook" }, { type: "stomp", label: "Stomp" },
];
export const TEXT_ANIMS: { type: AnimationType; label: string }[] = [
  { type: "typewriter", label: "Typewriter" }, { type: "ascend", label: "Ascend" }, { type: "shift", label: "Shift" },
  { type: "merge", label: "Merge" }, { type: "block", label: "Block" }, { type: "burst", label: "Burst" },
  { type: "bounce", label: "Bounce" }, { type: "roll", label: "Roll" }, { type: "skate", label: "Skate" },
  { type: "spread", label: "Spread" }, { type: "clarify", label: "Clarify" },
];
export const ADDON_ANIMS: { type: AnimationType; label: string }[] = [
  { type: "rotate", label: "Rotate" }, { type: "flicker", label: "Flicker" }, { type: "pulse", label: "Pulse" }, { type: "wiggle", label: "Wiggle" },
];
/** whole-page styles: one animation for every element, staggered */
export const PAGE_STYLES: { key: string; label: string; type: AnimationType }[] = [
  { key: "simple", label: "Simple", type: "rise" },
  { key: "sleek", label: "Sleek", type: "wipe" },
  { key: "fun", label: "Fun", type: "pop" },
  { key: "party", label: "Party", type: "tumble" },
  { key: "corporate", label: "Corporate", type: "pan" },
  { key: "chill", label: "Chill", type: "drift" },
];
export const LOOP_ANIMS: AnimationType[] = ["rotate", "flicker", "pulse", "wiggle"];
export const isLoopAnim = (t: AnimationType) => LOOP_ANIMS.includes(t);
export const ANIMATIONS = [...GENERAL_ANIMS, ...TEXT_ANIMS, ...ADDON_ANIMS];

export const TRANSITIONS: { type: TransitionType; label: string }[] = [
  { type: "none", label: "None" },
  { type: "fade", label: "Fade" },
  { type: "slide", label: "Slide" },
  { type: "push", label: "Push" },
  { type: "zoom", label: "Zoom" },
  { type: "wipe", label: "Wipe" },
];

export const DEFAULT_PAGE_SECONDS = 5;
export const pageSeconds = (p: Page) => Math.max(0.5, p.duration ?? DEFAULT_PAGE_SECONDS);
export const transitionOf = (p: Page) => (p.transition && p.transition.type !== "none" ? p.transition : null);

interface Sprite {
  canvas: HTMLCanvasElement;
  x: number; // page units
  y: number;
  w: number;
  h: number;
  anim?: Animation;
}

export interface Slide {
  page: Page;
  background: string;
  sprites: Sprite[];
  width: number; // page units
  height: number;
  /** this page's own size when it differs from the video frame */
  pageW?: number;
  pageH?: number;
}

/**
 * Snapshot each element of a page as its own bitmap so it can be moved and faded on its own.
 * Call after clearing the selection so the handles are not in the picture.
 */
export function snapshotSlide(page: Page, width: number, height: number, scale: number, pageDims?: { width: number; height: number }): Slide | null {
  const stage = stageHandle.stages.get(page.id);
  if (!stage) return null;
  const zoom = stageHandle.zoom;
  const tr = stage.findOne<Konva.Transformer>("Transformer");
  const keep = tr?.nodes() ?? [];
  tr?.nodes([]);
  const sprites: Sprite[] = [];
  try {
    onWholePage(stage, () => {
      for (const el of page.elements) {
        if (el.hidden) continue;
        const node = stage.findOne<Konva.Group>("#" + el.id);
        if (!node || !node.isVisible()) continue;
        const r = node.getClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        const canvas = node.toCanvas({ pixelRatio: scale / zoom, x: r.x, y: r.y, width: r.width, height: r.height }) as HTMLCanvasElement;
        sprites.push({ canvas, x: r.x / zoom, y: r.y / zoom, w: r.width / zoom, h: r.height / zoom, anim: el.anim });
      }
    });
  } finally {
    tr?.nodes(keep);
  }
  return { page, background: page.background, sprites, width, height, pageW: pageDims?.width ?? width, pageH: pageDims?.height ?? height };
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);
const easeInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const easeBack = (p: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
};

const bounceOut = (x: number) => {
  const n1 = 7.5625, d1 = 2.75;
  if (x < 1 / d1) return n1 * x * x;
  if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75;
  if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375;
  return n1 * (x -= 2.625 / d1) * x + 0.984375;
};

export interface AnimFrame { alpha: number; dx: number; dy: number; sc: number; sx: number; rot: number; clipW: number; clipH: number; blur: number }

/**
 * How an element looks `raw` (0..1) of the way through its entrance animation (add-on effects use `time`, seconds).
 * Distances are in page units.
 */
export function animState(type: AnimationType, raw: number, W: number, H: number, x: number, y: number, w: number, h: number, time = 0): AnimFrame {
  const p = easeOut(raw);
  const f: AnimFrame = { alpha: 1, dx: 0, dy: 0, sc: 1, sx: 1, rot: 0, clipW: 1, clipH: 1, blur: 0 };
  const nudge = Math.min(W, H) * 0.08;
  const s = { x, y, w, h };
  const steps = (n: number) => (raw >= 1 ? 1 : Math.ceil(raw * n) / n);
  switch (type) {
    case "fade": f.alpha = raw; break;
    case "rise": f.alpha = raw; f.dy = (1 - p) * nudge; break;
    case "drop": f.alpha = raw; f.dy = -(1 - p) * nudge; break;
    case "slideLeft": f.dx = -(1 - p) * (s.x + s.w); break;
    case "slideRight": f.dx = (1 - p) * (W - s.x); break;
    case "slideUp": f.dy = (1 - p) * (H - s.y); break;
    case "slideDown": f.dy = -(1 - p) * (s.y + s.h); break;
    case "zoomIn": f.alpha = raw; f.sc = 0.3 + 0.7 * p; break;
    case "zoomOut": f.alpha = raw; f.sc = 1.6 - 0.6 * p; break;
    case "pop": f.alpha = clamp01(raw * 3); f.sc = Math.max(0, easeBack(raw)); break;
    case "spin": f.alpha = raw; f.rot = -(1 - p) * Math.PI; f.sc = 0.4 + 0.6 * p; break;
    case "wipe": f.clipW = easeInOut(raw); break;
    // general
    case "pan": f.alpha = raw; f.dx = -(1 - p) * nudge * 2.5; break;
    case "blur": f.alpha = raw; f.blur = (1 - p) * 24; break;
    case "succession": f.alpha = raw; f.blur = (1 - p) * 16; f.sc = 1.3 - 0.3 * p; break;
    case "breathe": f.alpha = raw; f.sc = 0.85 + 0.15 * p; break;
    case "baseline": f.clipH = easeInOut(raw); f.dy = (1 - p) * s.h * 0.25; break;
    case "drift": f.alpha = raw; f.dx = -(1 - p) * nudge * 1.2; break;
    case "tectonic": f.alpha = Math.min(1, raw * 2); f.dx = -(1 - p) * nudge * 3; f.clipW = easeInOut(raw); break;
    case "tumble": f.alpha = raw; f.rot = -(1 - p) * 0.9; f.sc = 0.5 + 0.5 * p; f.dy = (1 - p) * nudge; break;
    case "neon": f.alpha = raw >= 1 ? 1 : Math.floor(raw * 14) % 2 === 0 ? 0.25 + 0.75 * raw : 0.05 + 0.5 * raw; break;
    case "scrapbook": f.alpha = raw; f.rot = (1 - p) * 0.35; f.sc = 1.25 - 0.25 * p; break;
    case "stomp": f.alpha = clamp01(raw * 3); f.sc = 1 + (1 - easeBack(raw)); break;
    // text
    case "typewriter": f.clipW = steps(24); break;
    case "ascend": f.clipH = easeOut(raw); f.dy = (1 - p) * s.h * 0.3; break;
    case "shift": f.alpha = raw; f.dx = -(1 - p) * nudge * 1.5; f.clipW = easeInOut(raw); break;
    case "merge": f.alpha = raw; f.sx = 1.6 - 0.6 * p; break;
    case "block": f.clipW = steps(8); break;
    case "burst": f.alpha = raw; f.sc = 1.8 - 0.8 * p; break;
    case "bounce": f.alpha = clamp01(raw * 4); f.dy = -(1 - bounceOut(raw)) * nudge * 4; break;
    case "roll": f.rot = -(1 - p) * 0.3; f.dy = (1 - p) * nudge * 1.5; f.clipH = easeOut(raw); break;
    case "skate": f.alpha = clamp01(raw * 2); f.dx = -(1 - p) * nudge * 4; break;
    case "spread": f.alpha = raw; f.sx = 0.5 + 0.5 * p; break;
    case "clarify": f.alpha = clamp01(raw * 2); f.blur = (1 - p) * 14; break;
    // add-on: keep moving
    case "rotate": f.rot = time * Math.PI; break;
    case "flicker": f.alpha = Math.floor(time * 12) % 3 === 0 ? 0.35 : 1; break;
    case "pulse": f.sc = 1 + 0.06 * Math.sin(time * 6); break;
    case "wiggle": f.rot = 0.08 * Math.sin(time * 14); break;
  }
  return f;
}

const running = new Map<string, () => void>();

/** Stop a live preview on the canvas and put the element back. */
export function cancelPreview(id: string) {
  running.get(id)?.();
}

/** Play an entrance animation on the live canvas element (no delay), then restore it. */
export function previewElementAnimation(pageId: string, id: string, type: AnimationType, duration = 0.8, W = 1080, H = 1080) {
  const stage = stageHandle.stages.get(pageId);
  const node = stage?.findOne<Konva.Group>("#" + id);
  if (!stage || !node) return;
  cancelPreview(id);
  const zoom = stageHandle.zoom;
  const r = node.getClientRect();
  const w = r.width / zoom, h = r.height / zoom;
  const base = { x: node.x(), y: node.y(), rotation: node.rotation(), sx: node.scaleX(), sy: node.scaleY(), opacity: node.opacity() };
  // the group's own box (unrotated) for scaling around its centre
  const bw = node.getClientRect({ skipTransform: true }).width || w;
  const bh = node.getClientRect({ skipTransform: true }).height || h;
  const t0 = performance.now();
  let raf = 0;
  const restore = () => {
    cancelAnimationFrame(raf);
    node.setAttrs({ x: base.x, y: base.y, rotation: base.rotation, scaleX: base.sx, scaleY: base.sy, opacity: base.opacity, offsetX: 0, offsetY: 0 });
    node.clipFunc(null as unknown as undefined);
    node.getLayer()?.batchDraw();
    running.delete(id);
  };
  running.set(id, restore);
  const frame = (now: number) => {
    const loop = isLoopAnim(type);
    const secs = (now - t0) / 1000;
    const raw = clamp01(secs / (loop ? 1.6 : Math.max(0.05, duration)));
    const st = animState(type, raw, W, H, base.x, base.y, bw, bh, secs);
    node.setAttrs({
      offsetX: bw / 2,
      offsetY: bh / 2,
      x: base.x + (bw / 2) * base.sx + st.dx,
      y: base.y + (bh / 2) * base.sy + st.dy,
      scaleX: base.sx * st.sc * st.sx,
      scaleY: base.sy * st.sc,
      rotation: base.rotation + (st.rot * 180) / Math.PI,
      opacity: base.opacity * st.alpha * (1 - Math.min(0.5, st.blur / 40)),
    });
    if (st.clipW < 1 || st.clipH < 1) node.clipFunc((ctx) => ctx.rect(0, bh * (1 - st.clipH), bw * st.clipW, bh * st.clipH));
    else node.clipFunc(null as unknown as undefined);
    node.getLayer()?.batchDraw();
    if (raw < 1) raf = requestAnimationFrame(frame);
    else restore();
  };
  raf = requestAnimationFrame(frame);
}

/** Seconds until every element on the slide has finished animating. */
export function animationsEnd(slide: Slide) {
  return slide.sprites.reduce((m, s) => (s.anim ? Math.max(m, s.anim.delay + s.anim.duration) : m), 0);
}

/** Draw one slide at time t (seconds since it appeared). ctx is in page units. */
export function drawSlide(ctx: CanvasRenderingContext2D, slide: Slide, t: number) {
  const { width: CW, height: CH } = slide;
  const W = slide.pageW ?? CW;
  const H = slide.pageH ?? CH;
  ctx.save();
  ctx.fillStyle = slide.background || "#ffffff";
  ctx.fillRect(0, 0, CW, CH);
  const fitK = Math.min(CW / W, CH / H);
  if (fitK !== 1) {
    ctx.translate((CW - W * fitK) / 2, (CH - H * fitK) / 2);
    ctx.scale(fitK, fitK);
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();
    ctx.fillRect(0, 0, W, H);
  }
  for (const s of slide.sprites) {
    const a = s.anim;
    if (!a) {
      ctx.drawImage(s.canvas, s.x, s.y, s.w, s.h);
      continue;
    }
    const loop = isLoopAnim(a.type);
    const raw = clamp01((t - a.delay) / Math.max(0.05, a.duration));
    if (raw <= 0 && !loop) continue;
    const f = animState(a.type, raw, W, H, s.x, s.y, s.w, s.h, Math.max(0, t - a.delay));
    ctx.save();
    ctx.globalAlpha = f.alpha;
    if (f.blur > 0.5) ctx.filter = `blur(${f.blur}px)`;
    ctx.translate(s.x + s.w / 2 + f.dx, s.y + s.h / 2 + f.dy);
    if (f.rot) ctx.rotate(f.rot);
    if (f.sc !== 1 || f.sx !== 1) ctx.scale(f.sc * f.sx, f.sc);
    if (f.clipW < 1 || f.clipH < 1) {
      ctx.beginPath();
      ctx.rect(-s.w / 2, -s.h / 2 + s.h * (1 - f.clipH), s.w * f.clipW, s.h * f.clipH);
      ctx.clip();
    }
    ctx.drawImage(s.canvas, -s.w / 2, -s.h / 2, s.w, s.h);
    ctx.restore();
  }
  ctx.restore();
}

let scratch: HTMLCanvasElement | null = null;

/**
 * Draw `next` coming in over `prev` (already finished) with the next page's transition.
 * `t` is seconds since the transition started; element animations start at the same time.
 * ctx is in device pixels; `scale` = device px per page unit.
 */
export function drawWithTransition(ctx: CanvasRenderingContext2D, prev: Slide | null, next: Slide, t: number, scale: number) {
  const tr = transitionOf(next.page);
  const W = next.width;
  const H = next.height;
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (!prev || !tr || t >= tr.duration) {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawSlide(ctx, next, t);
    return;
  }
  const q = easeInOut(clamp01(t / Math.max(0.05, tr.duration)));
  // the outgoing page, fully played
  const draw = (slide: Slide, time: number, tx = 0, ty = 0, s = 1) => {
    ctx.setTransform(scale * s, 0, 0, scale * s, tx * scale + (cw - cw * s) / 2, ty * scale + (ch - ch * s) / 2);
    drawSlide(ctx, slide, time);
  };
  const doneAt = animationsEnd(prev) + 1000;
  if (tr.type === "push") {
    draw(prev, doneAt, -q * W);
    draw(next, t, (1 - q) * W);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    return;
  }
  draw(prev, doneAt);
  if (!scratch) scratch = document.createElement("canvas");
  if (scratch.width !== cw || scratch.height !== ch) {
    scratch.width = cw;
    scratch.height = ch;
  }
  const sctx = scratch.getContext("2d")!;
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.clearRect(0, 0, cw, ch);
  sctx.setTransform(scale, 0, 0, scale, 0, 0);
  drawSlide(sctx, next, t);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.save();
  switch (tr.type) {
    case "fade":
      ctx.globalAlpha = q;
      ctx.drawImage(scratch, 0, 0);
      break;
    case "slide":
      ctx.drawImage(scratch, (1 - q) * cw, 0);
      break;
    case "zoom": {
      const s = 0.75 + 0.25 * q;
      ctx.globalAlpha = q;
      ctx.drawImage(scratch, (cw - cw * s) / 2, (ch - ch * s) / 2, cw * s, ch * s);
      break;
    }
    case "wipe":
      ctx.beginPath();
      ctx.rect(0, 0, cw * q, ch);
      ctx.clip();
      ctx.drawImage(scratch, 0, 0);
      break;
    default:
      ctx.drawImage(scratch, 0, 0);
  }
  ctx.restore();
  void H;
}

/** Where we are in a timeline of slides played back to back. */
export function locate(slides: Slide[], time: number) {
  let start = 0;
  for (let i = 0; i < slides.length; i++) {
    const d = pageSeconds(slides[i].page);
    if (time < start + d || i === slides.length - 1) return { index: i, t: time - start };
    start += d;
  }
  return { index: 0, t: 0 };
}

export const totalSeconds = (slides: Slide[]) => slides.reduce((n, s) => n + pageSeconds(s.page), 0);

/** Best video type this browser can record. MP4 where supported (Chrome 126+, Safari), otherwise WebM. */
export function pickVideoType() {
  if (typeof MediaRecorder === "undefined") return null;
  const types = ["video/mp4;codecs=avc1.640028", "video/mp4;codecs=avc1.42E01E", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  return types.find((t) => MediaRecorder.isTypeSupported(t)) ?? null;
}

/** Play the slides onto a canvas in real time and record them. */
export async function recordVideo(
  slides: Slide[],
  canvas: HTMLCanvasElement,
  scale: number,
  opts: { fps?: number; onProgress?: (p: number) => void; signal?: AbortSignal } = {}
): Promise<{ blob: Blob; ext: "mp4" | "webm" }> {
  const type = pickVideoType();
  if (!type || !canvas.captureStream) throw new Error("This browser can't record video. Try Chrome, Edge or Firefox.");
  const fps = opts.fps ?? 30;
  const ctx = canvas.getContext("2d")!;
  const total = totalSeconds(slides);
  const pixels = canvas.width * canvas.height;
  const stream = canvas.captureStream(fps);
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: Math.round(Math.min(16e6, Math.max(4e6, pixels * fps * 0.12))) });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const stopped = new Promise<void>((r) => (rec.onstop = () => r()));
  const frame = (time: number) => {
    const { index, t } = locate(slides, time);
    drawWithTransition(ctx, index > 0 ? slides[index - 1] : null, slides[index], t, scale);
  };
  frame(0);
  rec.start(500);
  const t0 = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => {
      const time = (performance.now() - t0) / 1000;
      if (opts.signal?.aborted || time >= total) {
        frame(Math.min(time, total - 0.001));
        resolve();
        return;
      }
      frame(time);
      opts.onProgress?.(time / total);
      // rAF pauses in background tabs, so fall back to a timer there
      if (document.hidden) setTimeout(tick, 1000 / fps);
      else requestAnimationFrame(tick);
    };
    tick();
  });
  rec.stop();
  stream.getTracks().forEach((tr) => tr.stop());
  await stopped;
  if (opts.signal?.aborted) throw new DOMException("Cancelled", "AbortError");
  return { blob: new Blob(chunks, { type: type.split(";")[0] }), ext: type.startsWith("video/mp4") ? "mp4" : "webm" };
}
