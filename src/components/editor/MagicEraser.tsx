"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Brush, Check, Eraser, Hand, Lasso, Loader2, Maximize2, Redo2, Sparkles, Undo2, Wand2, X, ZoomIn, ZoomOut } from "lucide-react";
import { findElementPage, useEditor } from "@/lib/store";
import { uploadImage } from "@/lib/storage";
import { loadImage } from "@/lib/bgremove";
import { eraseToTransparent, inpaint, magicSelect, type FillStyle } from "@/lib/magicEraser";
import { toast } from "@/lib/clipboard";
import type { ImageElement } from "@/lib/types";

const MAX_SIDE = 1600;
type Tool = "brush" | "lasso" | "wand" | "pan";
type Mode = "fill" | "transparent";
const MASK_COLOR = "#7c5cff";

export const openMagicEraser = (id: string) => window.dispatchEvent(new CustomEvent("lumen-magic-eraser", { detail: id }));

/** Full-screen editor: mark what to remove, then rebuild that area from the picture around it. */
export default function MagicEraser() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    const open = (e: Event) => setId((e as CustomEvent).detail);
    window.addEventListener("lumen-magic-eraser", open);
    return () => window.removeEventListener("lumen-magic-eraser", open);
  }, []);
  const design = useEditor((s) => s.design);
  const el = (design && id ? findElementPage(design, id)?.elements.find((e) => e.id === id) : undefined) as ImageElement | undefined;
  if (!id || !el || el.type !== "image") return null;
  return <Editor key={id} el={el} onClose={() => setId(null)} />;
}

function Editor({ el, onClose }: { el: ImageElement; onClose: () => void }) {
  const work = useRef<HTMLCanvasElement>(null); // the picture
  const maskCv = useRef<HTMLCanvasElement>(null); // marked area (purple)
  const live = useRef<HTMLCanvasElement>(null); // lasso preview
  const wrap = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const [view, setViewState] = useState({ z: 1, x: 0, y: 0 });
  const viewRef = useRef(view);
  const setView = (v: { z: number; x: number; y: number }) => { viewRef.current = v; setViewState(v); };
  const space = useRef(false);
  const panning = useRef<{ sx: number; sy: number; x: number; y: number } | null>(null);
  const [grabbing, setGrabbing] = useState(false);
  const [spaceDown, setSpaceDown] = useState(false);
  const zoomAt = (factor: number, cx?: number, cy?: number) => {
    const m = mainRef.current;
    if (!m) return;
    const r = m.getBoundingClientRect();
    const Cx = r.left + r.width / 2, Cy = r.top + r.height / 2;
    const Px = cx ?? Cx, Py = cy ?? Cy;
    const v = viewRef.current;
    const z2 = Math.max(0.5, Math.min(32, v.z * factor));
    const ux = (Px - Cx - v.x) / v.z, uy = (Py - Cy - v.y) / v.z;
    setView({ z: z2, x: Px - Cx - ux * z2, y: Py - Cy - uy * z2 });
  };
  const actualSize = () => {
    const w = work.current;
    if (!w) return;
    const fit = w.getBoundingClientRect().width / viewRef.current.z;
    const z = Math.max(0.5, Math.min(32, w.width / fit));
    const v = viewRef.current;
    setView({ z, x: v.x * (z / v.z), y: v.y * (z / v.z) });
  };
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState("");
  const [tool, setTool] = useState<Tool>("brush");
  const [mode, setMode] = useState<Mode>("fill");
  const [style, setStyle] = useState<FillStyle>("auto");
  const [size, setSize] = useState(40);
  const [tol, setTol] = useState(18);
  const [busy, setBusy] = useState<false | "run" | "save">(false);
  const [progress, setProgress] = useState(0);
  const [hasMask, setHasMask] = useState(false);
  const [changed, setChanged] = useState(false);
  const [dims, setDims] = useState({ w: 1, h: 1, k: 1, nat: 1 });
  const hist = useRef<{ img: ImageData | null; mask: ImageData }[]>([]);
  const fut = useRef<{ img: ImageData | null; mask: ImageData }[]>([]);
  const [, bump] = useState(0);
  const drawing = useRef<{ pts: [number, number][] } | null>(null);

  // load the picture
  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        let img: HTMLImageElement;
        try {
          img = await loadImage(el.src);
        } catch {
          img = await loadImage(`/api/image-proxy?url=${encodeURIComponent(el.src)}`);
        }
        if (dead) return;
        const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
        for (const c of [work.current!, maskCv.current!, live.current!]) { c.width = w; c.height = h; }
        work.current!.getContext("2d")!.drawImage(img, 0, 0, w, h);
        setDims({ w, h, k, nat: img.naturalWidth });
        setReady(true);
      } catch (e) {
        setErr((e as Error).message || "Couldn't open this image.");
      }
    })();
    return () => { dead = true; };
  }, [el.src]);

  const snapshot = useCallback((withImg: boolean) => {
    const w = work.current!, m = maskCv.current!;
    hist.current.push({ img: withImg ? w.getContext("2d")!.getImageData(0, 0, w.width, w.height) : null, mask: m.getContext("2d")!.getImageData(0, 0, m.width, m.height) });
    if (hist.current.length > 4) hist.current.shift();
    fut.current = [];
    bump((n) => n + 1);
  }, []);

  const checkMask = useCallback(() => {
    const m = maskCv.current!;
    const d = m.getContext("2d")!.getImageData(0, 0, m.width, m.height).data;
    let any = false;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 127) { any = true; break; }
    setHasMask(any);
  }, []);

  const undo = () => {
    const h = hist.current.pop();
    if (!h) return;
    const w = work.current!, m = maskCv.current!;
    fut.current.push({ img: h.img ? w.getContext("2d")!.getImageData(0, 0, w.width, w.height) : null, mask: m.getContext("2d")!.getImageData(0, 0, m.width, m.height) });
    if (h.img) w.getContext("2d")!.putImageData(h.img, 0, 0);
    m.getContext("2d")!.putImageData(h.mask, 0, 0);
    checkMask();
    bump((n) => n + 1);
  };
  const redo = () => {
    const f = fut.current.pop();
    if (!f) return;
    const w = work.current!, m = maskCv.current!;
    hist.current.push({ img: f.img ? w.getContext("2d")!.getImageData(0, 0, w.width, w.height) : null, mask: m.getContext("2d")!.getImageData(0, 0, m.width, m.height) });
    if (f.img) w.getContext("2d")!.putImageData(f.img, 0, 0);
    m.getContext("2d")!.putImageData(f.mask, 0, 0);
    checkMask();
    bump((n) => n + 1);
  };
  const clearMask = (save = true) => {
    if (save) snapshot(false);
    const m = maskCv.current!;
    m.getContext("2d")!.clearRect(0, 0, m.width, m.height);
    setHasMask(false);
  };

  // pointer → picture pixels
  const toPx = (e: React.PointerEvent) => {
    const r = work.current!.getBoundingClientRect();
    return [((e.clientX - r.left) * work.current!.width) / r.width, ((e.clientY - r.top) * work.current!.height) / r.height] as [number, number];
  };
  const brushPx = () => {
    const r = work.current!.getBoundingClientRect();
    return (size * work.current!.width) / r.width;
  };

  const onDown = (e: React.PointerEvent) => {
    if (!ready || busy) return;
    if (tool === "pan" || space.current || e.button !== 0) return; // panning is handled by the canvas area
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const [x, y] = toPx(e);
    if (tool === "wand") {
      snapshot(false);
      const w = work.current!, m = maskCv.current!;
      const sel = new Uint8Array(w.width * w.height);
      magicSelect(w, Math.max(0, Math.min(w.width - 1, Math.round(x))), Math.max(0, Math.min(w.height - 1, Math.round(y))), tol, sel);
      const tmp = m.getContext("2d")!.getImageData(0, 0, m.width, m.height);
      for (let i = 0; i < sel.length; i++) if (sel[i]) { tmp.data[i * 4] = 124; tmp.data[i * 4 + 1] = 92; tmp.data[i * 4 + 2] = 255; tmp.data[i * 4 + 3] = 255; }
      m.getContext("2d")!.putImageData(tmp, 0, 0);
      setHasMask(true);
      return;
    }
    snapshot(false);
    drawing.current = { pts: [[x, y]] };
    if (tool === "brush") {
      const c = maskCv.current!.getContext("2d")!;
      c.fillStyle = MASK_COLOR;
      c.beginPath();
      c.arc(x, y, brushPx() / 2, 0, Math.PI * 2);
      c.fill();
    }
  };
  const onMove = (e: React.PointerEvent) => {
    const dr = drawing.current;
    if (!dr) return;
    const [x, y] = toPx(e);
    const last = dr.pts[dr.pts.length - 1];
    dr.pts.push([x, y]);
    if (tool === "brush") {
      const c = maskCv.current!.getContext("2d")!;
      c.strokeStyle = MASK_COLOR;
      c.lineWidth = brushPx();
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(last[0], last[1]);
      c.lineTo(x, y);
      c.stroke();
    } else if (tool === "lasso") {
      const c = live.current!.getContext("2d")!;
      c.clearRect(0, 0, live.current!.width, live.current!.height);
      c.strokeStyle = "#ffffff";
      c.lineWidth = Math.max(2, live.current!.width / 500);
      c.setLineDash([c.lineWidth * 3, c.lineWidth * 2]);
      c.beginPath();
      dr.pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
      c.stroke();
    }
  };
  const onUp = () => {
    const dr = drawing.current;
    drawing.current = null;
    if (!dr) return;
    if (tool === "lasso") {
      live.current!.getContext("2d")!.clearRect(0, 0, live.current!.width, live.current!.height);
      if (dr.pts.length > 2) {
        const c = maskCv.current!.getContext("2d")!;
        c.fillStyle = MASK_COLOR;
        c.beginPath();
        dr.pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
        c.closePath();
        c.fill();
      }
    }
    checkMask();
  };

  const getMask = () => {
    const m = maskCv.current!;
    const d = m.getContext("2d")!.getImageData(0, 0, m.width, m.height).data;
    const out = new Uint8Array(m.width * m.height);
    for (let i = 0; i < out.length; i++) out[i] = d[i * 4 + 3] > 127 ? 1 : 0;
    return out;
  };

  const run = async () => {
    if (!hasMask || busy) return;
    setBusy("run");
    setProgress(0);
    try {
      snapshot(true);
      const mask = getMask();
      if (mode === "fill") await inpaint(work.current!, mask, setProgress, style);
      else eraseToTransparent(work.current!, mask);
      clearMask(false);
      setChanged(true);
    } catch (e) {
      hist.current.pop();
      toast((e as Error).message || "Couldn't erase that.", "error");
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!changed) return onClose();
    setBusy("save");
    try {
      const blob = await new Promise<Blob>((res, rej) => work.current!.toBlob((b) => (b ? res(b) : rej(new Error("Couldn't save the result."))), "image/png"));
      const item = await uploadImage(blob, "magic-erase.png", { listed: false });
      const k = dims.k; // pixels in the saved picture per pixel of the original
      const crop = el.crop ? { x: el.crop.x * k, y: el.crop.y * k, width: el.crop.width * k, height: el.crop.height * k } : undefined;
      useEditor.getState().updateElement(el.id, { src: item.url, crop, originalSrc: el.originalSrc ?? el.src } as Partial<ImageElement>);
      toast("Magic Eraser applied. Use Restore original in BG Remover to go back.");
      onClose();
    } catch (e) {
      toast("Couldn't save: " + (e as Error).message, "error");
      setBusy(false);
    }
  };

  // keyboard: Ctrl+Z / Ctrl+Shift+Z / Esc
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); e.stopPropagation(); if (e.shiftKey) redo(); else undo(); }
      else if (e.key === "Escape") onClose();
      else if (e.key === "Enter" && hasMask && !busy) run();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  });
  useEffect(() => {
    // Space = hand tool. Works even after clicking a tool button or the size slider (they keep focus).
    const dn = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      const t = e.target as HTMLElement | null;
      if (t?.closest?.("textarea,select,[contenteditable],input:not([type=range]):not([type=checkbox])")) return;
      e.preventDefault(); // stops a focused button from being "clicked" by Space
      (document.activeElement as HTMLElement | null)?.blur?.();
      space.current = true;
      setSpaceDown(true);
    };
    const up = (e: KeyboardEvent) => { if (e.code === "Space") { e.preventDefault(); space.current = false; setSpaceDown(false); } };
    const reset = () => { space.current = false; setSpaceDown(false); };
    window.addEventListener("keydown", dn, true);
    window.addEventListener("keyup", up, true);
    window.addEventListener("blur", reset);
    return () => { window.removeEventListener("keydown", dn, true); window.removeEventListener("keyup", up, true); window.removeEventListener("blur", reset); };
  }, []);
  // wheel = zoom around the pointer
  useEffect(() => {
    const m = mainRef.current;
    if (!m) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX, e.clientY);
    };
    m.addEventListener("wheel", wheel, { passive: false });
    return () => m.removeEventListener("wheel", wheel);
  });

  const tools: { key: Tool; label: string; hint: string; icon: React.ElementType }[] = [
    { key: "brush", label: "Brush", hint: "Paint over what you want gone", icon: Brush },
    { key: "lasso", label: "Lasso", hint: "Draw around it", icon: Lasso },
    { key: "wand", label: "Click select", hint: "Click an area to select similar colors", icon: Wand2 },
    { key: "pan", label: "Move", hint: "Drag to move around the zoomed picture. Tip: hold Space or the right mouse button to move while you paint", icon: Hand },
  ];
  const aspect = dims.w / dims.h;

  return (
    <div className="fixed inset-0 z-[400] flex bg-[#14121f] text-white">
      <aside className="flex h-full w-[300px] shrink-0 flex-col border-r border-white/10">
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-semibold"><Eraser size={18} /> Magic Eraser</h2>
          <button onClick={onClose} title="Close (Esc)" className="rounded-md p-1 hover:bg-white/10"><X size={18} /></button>
        </div>
        <p className="text-xs text-white/60">Mark what you want to remove. Only the marked area changes. Everything around it stays exactly as it is.</p>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/50">Select</p>
          <div className="grid grid-cols-4 gap-1.5">
            {tools.map((t) => (
              <button key={t.key} title={t.hint} onClick={() => setTool(t.key)} className={`flex flex-col items-center gap-1 rounded-lg border py-2 text-[10px] leading-tight ${tool === t.key ? "border-[#7c5cff] bg-[#7c5cff]/20" : "border-white/10 hover:border-white/30"}`}>
                <t.icon size={20} /> {t.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-white/50">{tools.find((t) => t.key === tool)!.hint}.</p>
        </div>

        {tool === "brush" && (
          <label className="block text-xs">
            <span className="mb-1 flex justify-between text-white/70"><span>Brush size</span><span>{size}px</span></span>
            <input type="range" min={6} max={200} value={size} onChange={(e) => setSize(+e.target.value)} className="w-full accent-[#7c5cff]" />
          </label>
        )}
        {tool === "wand" && (
          <label className="block text-xs">
            <span className="mb-1 flex justify-between text-white/70"><span>Color tolerance</span><span>{tol}</span></span>
            <input type="range" min={2} max={60} value={tol} onChange={(e) => setTol(+e.target.value)} className="w-full accent-[#7c5cff]" />
          </label>
        )}

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/50">What happens to it</p>
          {([
            ["fill", "Remove and fill in", "Rebuilds the area from the picture around it"],
            ["transparent", "Erase to transparent", "Cuts a clear hole"],
          ] as const).map(([k, t, d]) => (
            <button key={k} onClick={() => setMode(k)} className={`mb-2 w-full rounded-lg border p-2 text-left ${mode === k ? "border-[#7c5cff] bg-[#7c5cff]/20" : "border-white/10 hover:border-white/30"}`}>
              <span className="block text-sm font-medium">{t}</span>
              <span className="text-[11px] text-white/60">{d}</span>
            </button>
          ))}
        </div>

        {mode === "fill" && (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/50">Fill style</p>
            <div className="grid grid-cols-3 gap-2">
              {([
                ["auto", "Auto", "Picks the best style for you"],
                ["smooth", "Smooth", "Plain colors and gradients: UI, text on a solid background, sky"],
                ["texture", "Texture", "Photos with grass, fabric, walls, noise"],
              ] as const).map(([k, t, d]) => (
                <button key={k} title={d} onClick={() => setStyle(k)} className={`rounded-lg border py-1.5 text-xs ${style === k ? "border-[#7c5cff] bg-[#7c5cff]/20" : "border-white/10 hover:border-white/30"}`}>{t}</button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-white/50">{style === "smooth" ? "Blends the colors around it. Best for plain backgrounds and gradients." : style === "texture" ? "Copies matching texture from nearby. Best for photos." : "Picks smooth or texture by looking at what surrounds the area."}</p>
          </div>
        )}

        <button disabled={!hasMask || !!busy} onClick={run} className="flex items-center justify-center gap-2 rounded-lg bg-[#7c5cff] py-2.5 text-sm font-semibold hover:bg-[#6a4cf0] disabled:opacity-40">
          {busy === "run" ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
          {busy === "run" ? `Working… ${Math.round(progress * 100)}%` : mode === "fill" ? "Erase selection (Enter)" : "Erase to transparent"}
        </button>
        <div className="grid grid-cols-3 gap-2">
          <button onClick={undo} disabled={!hist.current.length || !!busy} title="Undo (Ctrl+Z)" className="flex items-center justify-center gap-1 rounded-md border border-white/10 py-1.5 text-xs hover:border-white/30 disabled:opacity-40"><Undo2 size={14} /> Undo</button>
          <button onClick={redo} disabled={!fut.current.length || !!busy} title="Redo (Ctrl+Shift+Z)" className="flex items-center justify-center gap-1 rounded-md border border-white/10 py-1.5 text-xs hover:border-white/30 disabled:opacity-40"><Redo2 size={14} /> Redo</button>
          <button onClick={() => clearMask()} disabled={!hasMask || !!busy} className="rounded-md border border-white/10 py-1.5 text-xs hover:border-white/30 disabled:opacity-40">Clear</button>
        </div>

        </div>
        <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-white/10 bg-[#14121f] p-4">
          <button onClick={onClose} style={{ color: "#fff" }} className="rounded-lg border border-white/25 py-2.5 text-sm hover:bg-white/10">Cancel</button>
          <button onClick={save} disabled={!!busy} style={{ background: "#7c5cff", color: "#fff" }} className="flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-sm font-bold shadow-lg hover:brightness-110 disabled:opacity-60">
            {busy === "save" ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Apply
          </button>
        </div>
      </aside>

      <div className="absolute right-4 top-4 z-10 flex items-center gap-2">
        <button onClick={onClose} className="rounded-lg border border-white/20 bg-[#14121f]/80 px-4 py-2 text-sm hover:bg-white/10">Cancel</button>
        <button onClick={save} disabled={!!busy} className="flex items-center gap-1.5 rounded-lg bg-[#7c5cff] px-5 py-2 text-sm font-bold text-white shadow-lg hover:bg-[#6a4cf0] disabled:opacity-50">
          {busy === "save" ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Apply
        </button>
      </div>
      <main
        ref={mainRef}
        className="relative flex min-w-0 flex-1 items-center justify-center overflow-hidden bg-[repeating-conic-gradient(#1d1a2d_0_25%,#17152a_0_50%)] bg-[length:20px_20px] p-6"
        style={{ cursor: tool === "pan" || spaceDown ? (grabbing ? "grabbing" : "grab") : undefined }}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (tool === "pan" || space.current || e.button !== 0) {
            e.preventDefault();
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            panning.current = { sx: e.clientX, sy: e.clientY, x: viewRef.current.x, y: viewRef.current.y };
            setGrabbing(true);
          }
        }}
        onPointerMove={(e) => {
          if (cursor.current) cursor.current.style.transform = `translate(${e.clientX - size / 2}px, ${e.clientY - size / 2}px)`;
          const pn = panning.current;
          if (pn) setView({ ...viewRef.current, x: pn.x + e.clientX - pn.sx, y: pn.y + e.clientY - pn.sy });
        }}
        onPointerUp={() => { panning.current = null; setGrabbing(false); }}
        onPointerCancel={() => { panning.current = null; setGrabbing(false); }}
        onPointerLeave={() => cursor.current && (cursor.current.style.opacity = "0")}
        onPointerEnter={() => cursor.current && (cursor.current.style.opacity = "1")}
      >
        {err ? (
          <p className="rounded-lg bg-red-500/20 p-4 text-sm text-red-200">{err}</p>
        ) : (
          <div
            ref={wrap}
            className="relative max-h-full max-w-full touch-none select-none"
            style={{ aspectRatio: String(aspect), height: aspect >= 1 ? "auto" : "100%", width: aspect >= 1 ? "100%" : "auto", maxHeight: "100%", maxWidth: "100%", cursor: tool === "pan" || spaceDown ? "inherit" : tool === "brush" ? "none" : "crosshair", transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            <canvas ref={work} className="absolute inset-0 h-full w-full" style={{ imageRendering: view.z > 3 ? "pixelated" : "auto" }} />
            <canvas ref={maskCv} className="pointer-events-none absolute inset-0 h-full w-full opacity-55" />
            <canvas ref={live} className="pointer-events-none absolute inset-0 h-full w-full" />
            {!ready && <div className="absolute inset-0 flex items-center justify-center"><Loader2 className="animate-spin" /></div>}
          </div>
        )}
        {tool === "brush" && !spaceDown && <div ref={cursor} className="pointer-events-none fixed left-0 top-0 z-20 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,.6)]" style={{ width: size, height: size, opacity: 0 }} />}
        <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-white/15 bg-[#14121f]/90 p-1 shadow-lg" onPointerDown={(e) => e.stopPropagation()}>
          <button title="Zoom out" onClick={() => zoomAt(1 / 1.4)} className="rounded-md p-2 hover:bg-white/10"><ZoomOut size={16} /></button>
          <button title="Actual size (100%)" onClick={actualSize} className="min-w-[52px] rounded-md px-2 py-1.5 text-xs tabular-nums hover:bg-white/10">{Math.round(view.z * 100)}%</button>
          <button title="Zoom in" onClick={() => zoomAt(1.4)} className="rounded-md p-2 hover:bg-white/10"><ZoomIn size={16} /></button>
          <button title="Fit to screen" onClick={() => setView({ z: 1, x: 0, y: 0 })} className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs hover:bg-white/10"><Maximize2 size={14} /> Fit</button>
        </div>
        <p className="pointer-events-none absolute bottom-4 right-4 hidden text-[11px] text-white/40 xl:block">Scroll to zoom · Space or right-drag to move</p>
      </main>
    </div>
  );
}
