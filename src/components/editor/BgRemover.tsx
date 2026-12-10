"use client";
import { useEffect, useRef, useState } from "react";
import { Droplet, Eraser, Loader2, Pipette, RotateCcw, Sparkles, Undo2 } from "lucide-react";
import { useEditor } from "@/lib/store";
import { uploadImage } from "@/lib/storage";
import { guessBackgroundColor, makeSolidColor, preloadBgModel, removeBackgroundAI, removeColor, type BgResult } from "@/lib/bgremove";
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
  // Off by default: also clears the color inside letters (O, A, B…) and rings, not only around the outside.
  const [edgesOnly, setEdgesOnly] = useState(false);
  const [mode, setMode] = useState<"ai" | "color">("ai");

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

  const btn = "flex h-9 w-full items-center justify-center gap-2 rounded-lg text-[13px] font-semibold disabled:opacity-60";
  const primary = `${btn} bg-[#7c5cff] text-white hover:bg-[#6a4cf0]`;
  const iconBtn = "flex h-7 w-7 items-center justify-center rounded-md text-[#6b6785] hover:bg-[#ebe8f7] hover:text-[#5b3ff0]";
  const hint = "text-center text-[11px] text-[#8a86a0]";
  return (
    <div className="space-y-2.5 pt-1 text-[#1d1b33]">
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#f4f3f8] p-1" role="tablist">
        {([["ai", "AI cut-out"], ["color", "By color"]] as const).map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={mode === key}
            onClick={() => setMode(key)}
            className={`rounded-md py-1 text-xs font-medium ${mode === key ? "bg-[#7c5cff] text-white shadow-sm" : "text-[#6b6785] hover:bg-[#ebe8f7]"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "ai" ? (
        <>
          <button disabled={!!busy} onClick={runAI} className={primary}>
            {busy === "ai" ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
            {busy === "ai" ? (progress < 0.8 ? `Loading AI… ${Math.round((progress / 0.8) * 100)}%` : "Removing…") : "Remove background"}
          </button>
          <p className={hint}>Free and private: runs on your device.</p>
        </>
      ) : (
        <>
          <div className="flex items-center gap-2 rounded-lg bg-[#f4f3f8] p-1.5">
            <label className="relative h-7 w-7 shrink-0 cursor-pointer overflow-hidden rounded-md border border-[#d6d3e4]" style={{ background: color }} title="Color to remove">
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
            </label>
            <span className="flex-1 font-mono text-xs uppercase text-[#4a4662]">{color}</span>
            {typeof window !== "undefined" && window.EyeDropper && (
              <button title="Pick a color from the screen" onClick={pick} className={iconBtn}>
                <Pipette size={14} />
              </button>
            )}
            <button title="Use the edge color" onClick={() => guessBackgroundColor(el.src).then(setColor)} className={iconBtn}>
              <RotateCcw size={14} />
            </button>
          </div>
          <label className="flex items-center gap-2 text-xs text-[#4a4662]">
            Tolerance
            <input type="range" min={1} max={60} value={tolerance} onChange={(e) => setTolerance(+e.target.value)} className="min-w-0 flex-1 accent-[#7c5cff]" />
            <span className="w-5 text-right tabular-nums">{tolerance}</span>
          </label>
          <label className="flex items-center gap-2 text-xs text-[#4a4662]" title="Only clears the color around the outside, not inside letters like O or A">
            <input type="checkbox" checked={edgesOnly} onChange={(e) => setEdgesOnly(e.target.checked)} className="accent-[#7c5cff]" />
            Keep color inside the subject
          </label>
          <button disabled={!!busy} onClick={runColor} className={primary}>
            {busy === "color" ? <Loader2 size={15} className="animate-spin" /> : <Eraser size={15} />} Remove this color
          </button>
          <p className={hint}>Best for logos and plain backgrounds.</p>
        </>
      )}

      {el.originalSrc && (
        <button
          disabled={!!busy}
          onClick={() => st.updateElement(el.id, { src: el.originalSrc, originalSrc: undefined, crop: undefined } as Partial<ImageElement>)}
          className={`${btn} text-[#5b3ff0] hover:bg-[#f1edff]`}
        >
          <Undo2 size={15} /> Restore original
        </button>
      )}
    </div>
  );
}

const SOLID_SWATCHES = ["#000000", "#ffffff", "#e11d48", "#f97316", "#facc15", "#16a34a", "#0ea5e9", "#7c5cff"];

/** Paint the whole logo (outline, text and fills) in one solid color. Keeps the shape, replaces every color. */
export function SolidColorPanel({ el }: { el: ImageElement }) {
  const st = useEditor.getState();
  const [color, setColor] = useState("#e11d48");
  const [busy, setBusy] = useState(false);

  const run = async (c: string) => {
    setBusy(true);
    try {
      const r = await makeSolidColor(el.src, c);
      const item = await uploadImage(r.blob, "one-color.png", { listed: false });
      let crop = el.crop;
      if (crop) {
        const k = r.width / (await imageSize(el.src)).w;
        crop = { x: crop.x * k, y: crop.y * k, width: crop.width * k, height: crop.height * k };
      }
      st.updateElement(el.id, { src: item.url, crop, originalSrc: el.originalSrc ?? el.src } as Partial<ImageElement>);
      toast("Logo is now one color. Use Restore original to undo it any time.");
    } catch (e) {
      toast("Couldn't change the color: " + (e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2.5 pt-1 text-[#1d1b33]">
      <div className="flex flex-wrap items-center gap-1.5">
        {SOLID_SWATCHES.map((s) => (
          <button
            key={s}
            title={s}
            onClick={() => setColor(s)}
            className={`h-6 w-6 rounded-full border ${color === s ? "ring-2 ring-[#7c5cff] ring-offset-1" : "border-[#d6d3e4]"}`}
            style={{ background: s }}
          />
        ))}
        <label className="relative h-6 w-6 overflow-hidden rounded-full border border-[#d6d3e4] bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)]" title="Custom color">
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
        </label>
      </div>
      <button disabled={busy} onClick={() => run(color)} className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#f4f3f8] text-[13px] font-semibold hover:bg-[#ebe8f7] disabled:opacity-60">
        {busy ? <Loader2 size={15} className="animate-spin" /> : <Droplet size={15} style={{ color, fill: color }} />} Make it this color
      </button>
      <p className="text-center text-[11px] text-[#8a86a0]">Turns a whole logo into one color.</p>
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
