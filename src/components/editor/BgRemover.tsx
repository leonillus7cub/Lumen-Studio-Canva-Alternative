"use client";
import { useEffect, useRef, useState } from "react";
import { Eraser, Loader2, Pipette, RotateCcw, Sparkles, Undo2 } from "lucide-react";
import { useEditor } from "@/lib/store";
import { uploadImage } from "@/lib/storage";
import { guessBackgroundColor, preloadBgModel, removeBackgroundAI, removeColor, type BgResult } from "@/lib/bgremove";
import { toast } from "@/lib/clipboard";
import { imageSize } from "./helpers";
import type { ImageElement } from "@/lib/types";

declare global {
  interface Window {
    EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
  }
}

/** Background remover for the selected image: AI cut-out, or remove a color. */
export function BgRemoverPanel({ el }: { el: ImageElement }) {
  const st = useEditor.getState();
  const [busy, setBusy] = useState<null | "ai" | "color">(null);
  const [progress, setProgress] = useState(0);
  const [color, setColor] = useState("#ffffff");
  const [tolerance, setTolerance] = useState(18);
  const [edgesOnly, setEdgesOnly] = useState(true);

  useEffect(() => {
    preloadBgModel();
    guessBackgroundColor(el.src).then(setColor).catch(() => {});
  }, [el.src]);

  const apply = async (r: BgResult, label: string) => {
    const item = await uploadImage(r.blob, "no-background.png", { listed: false });
    let crop = el.crop;
    if (crop) {
      const k = r.width / (await imageSize(el.src)).w;
      crop = { x: crop.x * k, y: crop.y * k, width: crop.width * k, height: crop.height * k };
    }
    st.updateElement(el.id, { src: item.url, crop, originalSrc: el.originalSrc ?? el.src } as Partial<ImageElement>);
    toast(label);
  };

  const runAI = async () => {
    setBusy("ai");
    setProgress(0);
    try {
      await apply(await removeBackgroundAI(el.src, setProgress), "Background removed. Use Restore original to undo it any time.");
    } catch (e) {
      toast("Background removal failed: " + (e as Error).message, "error");
    } finally {
      setBusy(null);
    }
  };
  const runColor = async () => {
    setBusy("color");
    try {
      await apply(await removeColor(el.src, color, tolerance, edgesOnly), "Color removed.");
    } catch (e) {
      toast("Couldn't remove the color: " + (e as Error).message, "error");
    } finally {
      setBusy(null);
    }
  };
  const pick = async () => {
    if (!window.EyeDropper) return;
    try {
      setColor((await new window.EyeDropper().open()).sRGBHex);
    } catch {
      /* cancelled */
    }
  };

  const btn = "flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-60";
  return (
    <div className="space-y-3 p-1 text-[#1d1b33]">
      <div>
        <p className="mb-1 text-sm font-semibold">Remove background</p>
        <p className="mb-2 text-xs text-[#6b6785]">AI finds the main subject and removes the rest. It runs on your device: free and private.</p>
        <button disabled={!!busy} onClick={runAI} className={`${btn} bg-[#7c5cff] text-white hover:bg-[#6a4cf0]`}>
          {busy === "ai" ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
          {busy === "ai" ? (progress < 0.8 ? `Loading AI model… ${Math.round((progress / 0.8) * 100)}%` : "Removing background…") : "Remove background with AI"}
        </button>
      </div>

      <div className="border-t border-[#e7e5ef] pt-3">
        <p className="mb-1 text-sm font-semibold">Remove a color</p>
        <p className="mb-2 text-xs text-[#6b6785]">Best for logos, product shots and plain backgrounds.</p>
        <div className="mb-2 flex items-center gap-2">
          <label className="relative h-8 w-8 shrink-0 overflow-hidden rounded-md border border-[#d6d3e4]" style={{ background: color }} title="Color to remove">
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
          </label>
          <span className="flex-1 font-mono text-xs uppercase text-[#4a4662]">{color}</span>
          {typeof window !== "undefined" && window.EyeDropper && (
            <button title="Pick a color from the screen" onClick={pick} className="rounded-md border border-[#d6d3e4] p-1.5 hover:border-[#7c5cff]">
              <Pipette size={14} />
            </button>
          )}
          <button title="Use the edge color" onClick={() => guessBackgroundColor(el.src).then(setColor)} className="rounded-md border border-[#d6d3e4] p-1.5 hover:border-[#7c5cff]">
            <RotateCcw size={14} />
          </button>
        </div>
        <label className="mb-1 flex items-center justify-between text-xs text-[#4a4662]">
          <span>Tolerance</span>
          <span>{tolerance}</span>
        </label>
        <input type="range" min={1} max={60} value={tolerance} onChange={(e) => setTolerance(+e.target.value)} className="mb-2 w-full accent-[#7c5cff]" />
        <label className="mb-3 flex items-center gap-2 text-xs text-[#4a4662]">
          <input type="checkbox" checked={edgesOnly} onChange={(e) => setEdgesOnly(e.target.checked)} className="accent-[#7c5cff]" />
          Only the area touching the edges
        </label>
        <button disabled={!!busy} onClick={runColor} className={`${btn} border border-[#d6d3e4] bg-white hover:border-[#7c5cff]`}>
          {busy === "color" ? <Loader2 size={16} className="animate-spin" /> : <Eraser size={16} />} Remove this color
        </button>
      </div>

      {el.originalSrc && (
        <button
          disabled={!!busy}
          onClick={() => st.updateElement(el.id, { src: el.originalSrc, originalSrc: undefined, crop: undefined } as Partial<ImageElement>)}
          className={`${btn} text-[#5b3ff0] hover:bg-[#f1edff]`}
        >
          <Undo2 size={16} /> Restore original
        </button>
      )}
    </div>
  );
}

/** Sidebar version: pick an image file, remove its background, add the result to the page or download it. */
export function BgRemoverTool({ onAdd }: { onAdd: (url: string, w: number, h: number) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<{ url: string; w: number; h: number; blob: Blob } | null>(null);
  const [err, setErr] = useState("");
  const run = async (f: File) => {
    setBusy(true);
    setErr("");
    setResult(null);
    setProgress(0);
    try {
      if (!f.type.startsWith("image/")) throw new Error("Please choose an image file (PNG, JPG or WebP).");
      const src = URL.createObjectURL(f);
      const r = await removeBackgroundAI(src, setProgress);
      URL.revokeObjectURL(src);
      setResult({ url: URL.createObjectURL(r.blob), w: r.width, h: r.height, blob: r.blob });
    } catch (e) {
      setErr((e as Error).message || "Background removal failed.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section>
      <p className="mb-3 text-xs text-[#6b6785]">
        Cut out people, pets and products with an AI model that runs on your device. Tip: select an image on the page and click <b>BG Remover</b> in the top toolbar to do it in place.
      </p>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && run(e.target.files[0])} />
      <button
        disabled={busy}
        onClick={() => input.current?.click()}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#7c5cff] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#6a4cf0] disabled:opacity-60"
      >
        {busy ? <Loader2 className="animate-spin" size={16} /> : <Eraser size={16} />}
        {busy ? (progress < 0.8 ? `Loading AI model… ${Math.round((progress / 0.8) * 100)}%` : "Removing background…") : "Choose image"}
      </button>
      {err && <p className="mt-2 rounded-md bg-red-50 p-2 text-xs text-red-600">{err}</p>}
      {result && (
        <div className="mt-3 rounded-lg border border-[#e7e5ef] p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={result.url} alt="Background removed" className="w-full rounded bg-[repeating-conic-gradient(#e7e5ef_0_25%,#fff_0_50%)] bg-[length:16px_16px]" />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              onClick={async () => {
                const item = await uploadImage(result.blob, "no-background.png", { listed: false });
                onAdd(item.url, result.w, result.h);
              }}
              className="rounded-md bg-[#7c5cff] py-1.5 text-xs font-semibold text-white hover:bg-[#6a4cf0]"
            >
              Add to page
            </button>
            <a href={result.url} download="no-background.png" className="rounded-md border border-[#d6d3e4] py-1.5 text-center text-xs font-semibold hover:border-[#7c5cff]">
              Download PNG
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
