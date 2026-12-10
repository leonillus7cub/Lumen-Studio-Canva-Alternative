"use client";
import { useEffect, useRef, useState } from "react";
import { useEscape } from "@/lib/useEscape";
import { Check, RotateCcw, X } from "lucide-react";
import { findElementPage, useEditor } from "@/lib/store";
import type { ImageElement } from "@/lib/types";

type R = { x: number; y: number; width: number; height: number };
const RATIOS: { label: string; v: number | null | "orig" }[] = [
  { label: "Free", v: null },
  { label: "Original", v: "orig" },
  { label: "1:1", v: 1 },
  { label: "4:5", v: 4 / 5 },
  { label: "4:3", v: 4 / 3 },
  { label: "16:9", v: 16 / 9 },
  { label: "9:16", v: 9 / 16 },
];

export default function CropModal() {
  const cropId = useEditor((s) => s.cropId);
  const design = useEditor((s) => s.design);
  const el = (design && cropId ? findElementPage(design, cropId)?.elements.find((e) => e.id === cropId) : undefined) as ImageElement | undefined;
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [rect, setRect] = useState<R | null>(null);
  const [ratio, setRatio] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ mode: string; sx: number; sy: number; r: R } | null>(null);

  const close = () => {
    useEditor.getState().setCrop(null);
    setNat(null);
    setRect(null);
  };
  useEscape(!!el && !!cropId, close);

  useEffect(() => {
    if (!el) return;
    const i = new Image();
    i.onload = () => {
      setNat({ w: i.naturalWidth, h: i.naturalHeight });
      setRect(el.crop ?? { x: 0, y: 0, width: i.naturalWidth, height: i.naturalHeight });
    };
    i.src = el.src;
    setRatio(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [el?.id, el?.src]);

  if (!el || !cropId) return null;
  // display scale: fit image into 80vw × 70vh
  const maxW = typeof window !== "undefined" ? window.innerWidth * 0.8 : 800;
  const maxH = typeof window !== "undefined" ? window.innerHeight * 0.65 : 600;
  const k = nat ? Math.min(maxW / nat.w, maxH / nat.h, 1.5) : 1;

  const clamp = (r: R): R => {
    if (!nat) return r;
    const width = Math.max(10, Math.min(r.width, nat.w));
    const height = Math.max(10, Math.min(r.height, nat.h));
    return { width, height, x: Math.max(0, Math.min(r.x, nat.w - width)), y: Math.max(0, Math.min(r.y, nat.h - height)) };
  };

  const applyRatio = (v: number | null | "orig") => {
    if (!nat) return;
    const val = v === "orig" ? nat.w / nat.h : v;
    setRatio(val);
    if (!val) return;
    let w = nat.w;
    let h = w / val;
    if (h > nat.h) {
      h = nat.h;
      w = h * val;
    }
    setRect({ x: (nat.w - w) / 2, y: (nat.h - h) / 2, width: w, height: h });
  };

  const onDown = (mode: string) => (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { mode, sx: e.clientX, sy: e.clientY, r: rect! };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !nat) return;
    const dx = (e.clientX - d.sx) / k;
    const dy = (e.clientY - d.sy) / k;
    let { x, y, width, height } = d.r;
    if (d.mode === "move") {
      x += dx;
      y += dy;
      return setRect(clamp({ x, y, width, height }));
    }
    if (d.mode.includes("l")) {
      x = Math.min(d.r.x + d.r.width - 10, Math.max(0, d.r.x + dx));
      width = d.r.x + d.r.width - x;
    }
    if (d.mode.includes("r")) width = Math.min(nat.w - x, Math.max(10, d.r.width + dx));
    if (d.mode.includes("t")) {
      y = Math.min(d.r.y + d.r.height - 10, Math.max(0, d.r.y + dy));
      height = d.r.y + d.r.height - y;
    }
    if (d.mode.includes("b")) height = Math.min(nat.h - y, Math.max(10, d.r.height + dy));
    if (ratio) {
      // keep ratio: drive height from width
      height = width / ratio;
      if (d.mode.includes("t")) y = d.r.y + d.r.height - height;
      if (y < 0 || y + height > nat.h) return;
    }
    setRect(clamp({ x, y, width, height }));
  };
  const onUp = () => (drag.current = null);

  const apply = () => {
    if (!rect || !nat) return;
    const full = rect.x <= 0.5 && rect.y <= 0.5 && Math.abs(rect.width - nat.w) < 1 && Math.abs(rect.height - nat.h) < 1;
    useEditor.getState().updateElement(el.id, {
      crop: full ? undefined : { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) },
      height: el.width * (rect.height / rect.width),
    } as Partial<ImageElement>);
    close();
  };

  const handles = ["tl", "tr", "bl", "br", "t", "b", "l", "r"];
  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#0d0b18]/85" onPointerMove={onMove} onPointerUp={onUp}>
      <div className="mb-4 flex items-center gap-1 rounded-xl bg-white p-1.5 shadow-xl">
        {RATIOS.map((r) => (
          <button
            key={r.label}
            onClick={() => applyRatio(r.v)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              (r.v === null && ratio === null) || (typeof r.v === "number" && ratio === r.v) ? "bg-[#f1edff] text-[#5b3ff0]" : "hover:bg-[#f4f3f8]"
            }`}
          >
            {r.label}
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-[#e7e5ef]" />
        <button onClick={() => nat && (setRatio(null), setRect({ x: 0, y: 0, width: nat.w, height: nat.h }))} className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs hover:bg-[#f4f3f8]">
          <RotateCcw size={13} /> Reset
        </button>
        <button onClick={close} className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs hover:bg-[#f4f3f8]">
          <X size={13} /> Cancel
        </button>
        <button onClick={apply} className="flex items-center gap-1 rounded-lg bg-[#7c5cff] px-3 py-1.5 text-xs font-semibold text-white">
          <Check size={13} /> Done
        </button>
      </div>
      {nat && rect && (
        <div ref={boxRef} className="relative select-none" style={{ width: nat.w * k, height: nat.h * k }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={el.src} alt="" draggable={false} className="absolute inset-0 h-full w-full opacity-40" />
          <div
            className="absolute cursor-move overflow-hidden outline outline-2 outline-white"
            style={{ left: rect.x * k, top: rect.y * k, width: rect.width * k, height: rect.height * k }}
            onPointerDown={onDown("move")}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={el.src}
              alt=""
              draggable={false}
              className="pointer-events-none absolute max-w-none"
              style={{ left: -rect.x * k, top: -rect.y * k, width: nat.w * k, height: nat.h * k }}
            />
            <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
              {Array.from({ length: 9 }).map((_, i) => (
                <div key={i} className="border border-white/30" />
              ))}
            </div>
          </div>
          {handles.map((h) => {
            const left = rect.x * k + (h.includes("l") ? 0 : h.includes("r") ? rect.width * k : (rect.width * k) / 2);
            const top = rect.y * k + (h.includes("t") ? 0 : h.includes("b") ? rect.height * k : (rect.height * k) / 2);
            const isCorner = h.length === 2;
            return (
              <div
                key={h}
                onPointerDown={onDown(h)}
                className={`absolute rounded-sm bg-white shadow ${isCorner ? "h-4 w-4" : h === "t" || h === "b" ? "h-2 w-7" : "h-7 w-2"}`}
                style={{
                  left,
                  top,
                  transform: "translate(-50%, -50%)",
                  cursor: h === "t" || h === "b" ? "ns-resize" : h === "l" || h === "r" ? "ew-resize" : h === "tl" || h === "br" ? "nwse-resize" : "nesw-resize",
                }}
              />
            );
          })}
        </div>
      )}
      <p className="mt-4 text-xs text-white/60">Drag the box to move it, drag the handles to resize. Double-click an image on the canvas to crop it.</p>
    </div>
  );
}
