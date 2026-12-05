"use client";
import { useEffect, useRef, useState } from "react";
import { GalleryHorizontal, LayoutGrid, Maximize2, HelpCircle, Plus, X, ChevronLeft, ChevronRight, Play, Pause, RotateCcw } from "lucide-react";
import { pageSize, useEditor } from "@/lib/store";
import { drawWithTransition, pageSeconds, snapshotSlide, type Slide } from "@/lib/animate";
import { TemplatePreview } from "./Sidebar";
import type { Page } from "@/lib/types";

const MIN = 0.1;
const MAX = 4;
const toSlider = (z: number) => (Math.log(z / MIN) / Math.log(MAX / MIN)) * 100;
const fromSlider = (v: number) => MIN * Math.pow(MAX / MIN, v / 100);

export function scrollToPage(id: string) {
  useEditor.getState().setActivePage(id);
  document.querySelector(`[data-page="${id}"]`)?.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
}

function PageThumb({ page, w = 120 }: { page: Page; w?: number }) {
  const d = useEditor((s) => s.design)!;
  return (
    <div style={{ width: w }} className="pointer-events-none">
      <TemplatePreview d={{ ...pageSize(d, page), background: page.background, elements: page.elements }} />
    </div>
  );
}

export default function BottomBar({ zoomTo, fit }: { zoomTo: (z: number) => void; fit: () => void }) {
  const zoom = useEditor((s) => s.zoom);
  const design = useEditor((s) => s.design)!;
  const activePageId = useEditor((s) => s.activePageId);
  const [strip, setStrip] = useState(false);
  const [grid, setGrid] = useState(false);
  const [help, setHelp] = useState(false);
  const [present, setPresent] = useState(false);
  const idx = Math.max(0, design.pages.findIndex((p) => p.id === activePageId));
  useEffect(() => {
    const open = () => setPresent(true);
    window.addEventListener("lumen-present", open);
    return () => window.removeEventListener("lumen-present", open);
  }, []);

  return (
    <>
      {strip && (
        <div className="scroll-thin flex shrink-0 items-end gap-3 overflow-x-auto border-t border-[#e7e5ef] bg-white px-4 py-3">
          {design.pages.map((p, i) => (
            <button key={p.id} onClick={() => scrollToPage(p.id)} className="group shrink-0 text-left">
              <div className={`rounded-lg p-0.5 ${p.id === activePageId ? "ring-2 ring-[#7c5cff]" : "group-hover:ring-2 group-hover:ring-[#d6d3e4]"} ${p.hidden ? "opacity-40" : ""}`}>
                <PageThumb page={p} w={Math.max(60, Math.min(140, 90 * (pageSize(design, p).width / pageSize(design, p).height)))} />
              </div>
              <div className="mt-1 max-w-[140px] truncate text-[11px] text-[#6b6785]">
                {i + 1}
                {p.title ? ` · ${p.title}` : ""}
              </div>
            </button>
          ))}
          <button
            onClick={() => {
              useEditor.getState().addPage();
              setTimeout(() => scrollToPage(useEditor.getState().activePageId), 50);
            }}
            title="Add page"
            className="mb-5 flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border-2 border-dashed border-[#d6d3e4] text-[#8a86a0] hover:border-[#7c5cff] hover:text-[#5b3ff0]"
          >
            <Plus size={20} />
          </button>
        </div>
      )}
      <div className="flex h-11 shrink-0 items-center justify-end gap-1 border-t border-[#e7e5ef] bg-white px-3 text-[13px] text-[#2b2840]">
        <input
          type="range"
          min={0}
          max={100}
          step={0.5}
          value={toSlider(zoom)}
          onChange={(e) => zoomTo(fromSlider(Number(e.target.value)))}
          title="Zoom"
          className="zoom-slider w-40"
        />
        <button onClick={fit} title="Fit to screen (Ctrl+0)" className="w-14 rounded-md py-1 text-right tabular-nums hover:bg-[#f4f3f8]">
          {Math.round(zoom * 100)}%
        </button>
        <span className="mx-1 h-5 w-px bg-[#e7e5ef]" />
        <button onClick={() => setStrip(!strip)} title="Show page thumbnails" className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 ${strip ? "bg-[#f1edff] text-[#5b3ff0]" : "hover:bg-[#f4f3f8]"}`}>
          <GalleryHorizontal size={17} /> Pages
        </button>
        <span className="w-12 text-center tabular-nums text-[#4a4662]">
          {idx + 1} / {design.pages.length}
        </span>
        <button onClick={() => setGrid(true)} title="Grid view (all pages)" className="rounded-md p-1.5 hover:bg-[#f4f3f8]">
          <LayoutGrid size={17} />
        </button>
        <button onClick={() => setPresent(true)} title="Present full screen" className="rounded-md p-1.5 hover:bg-[#f4f3f8]">
          <Maximize2 size={17} />
        </button>
        <div className="relative">
          <button onClick={() => setHelp(!help)} title="Help & shortcuts" className={`rounded-md p-1.5 ${help ? "bg-[#f1edff] text-[#5b3ff0]" : "hover:bg-[#f4f3f8]"}`}>
            <HelpCircle size={17} />
          </button>
          {help && <HelpPopover onClose={() => setHelp(false)} />}
        </div>
      </div>
      {grid && <GridView onClose={() => setGrid(false)} />}
      {present && <Presenter startIndex={idx} onClose={() => setPresent(false)} />}
    </>
  );
}

const SHORTCUTS: [string, string][] = [
  ["T", "Add text"],
  ["R / O / L / A", "Rectangle / circle / line / arrow"],
  ["S / P / H", "Star / polygon / heart"],
  ["V or Esc", "Deselect"],
  ["Double-click", "Edit text · crop image"],
  ["Shift + click", "Select several"],
  ["Ctrl + C / X / V", "Copy, cut, paste (works across pages)"],
  ["Drag onto another page", "Move it there (hold Alt to copy)"],
  ["Ctrl + D", "Duplicate"],
  ["Ctrl + Shift + C", "Copy page as image"],
  ["Animate (toolbar)", "Entrance effect for the selected item"],
  ["Delete", "Remove selected"],
  ["Ctrl + Z / Ctrl + Shift + Z", "Undo / redo"],
  ["Arrows (+ Shift)", "Nudge 1 px (10 px)"],
  ["Ctrl + scroll / Ctrl + − +", "Zoom canvas"],
  ["Ctrl + 0", "Fit page to screen"],
  ["Ctrl + A", "Select everything on the page"],
];

function HelpPopover({ onClose }: { onClose: () => void }) {
  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div className="absolute bottom-10 right-0 z-50 w-80 rounded-xl border border-[#e7e5ef] bg-white p-4 shadow-xl">
        <p className="mb-2 text-sm font-semibold">Keyboard shortcuts</p>
        <table className="w-full text-xs">
          <tbody>
            {SHORTCUTS.map(([k, v]) => (
              <tr key={k}>
                <td className="py-1 pr-2">
                  <kbd className="rounded border border-[#e7e5ef] bg-[#f8f7fc] px-1.5 py-0.5 font-mono text-[11px]">{k}</kbd>
                </td>
                <td className="py-1 text-[#4a4662]">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-[11px] text-[#8a86a0]">Lumen Studio is free and runs in your browser. AI upscaling happens on your device.</p>
      </div>
    </>
  );
}

function GridView({ onClose }: { onClose: () => void }) {
  const design = useEditor((s) => s.design)!;
  const activePageId = useEditor((s) => s.activePageId);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const w = design.width >= design.height ? 260 : 180;
  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-[#f1f0f6]">
      <div className="flex h-14 items-center justify-between border-b border-[#e7e5ef] bg-white px-6">
        <p className="font-semibold">All pages ({design.pages.length})</p>
        <button onClick={onClose} className="flex items-center gap-1.5 rounded-lg bg-[#1d1b33] px-4 py-2 text-sm font-semibold text-white">
          <X size={16} /> Close
        </button>
      </div>
      <div className="scroll-thin flex flex-1 flex-wrap content-start gap-6 overflow-y-auto p-8">
        {design.pages.map((p, i) => (
          <button
            key={p.id}
            onClick={() => {
              onClose();
              setTimeout(() => scrollToPage(p.id), 30);
            }}
            className="group text-left"
          >
            <div className={`rounded-xl bg-white p-1 shadow-sm ${p.id === activePageId ? "ring-2 ring-[#7c5cff]" : "group-hover:ring-2 group-hover:ring-[#c9c3e6]"} ${p.hidden ? "opacity-40" : ""}`}>
              <PageThumb page={p} w={pageSize(design, p).width >= pageSize(design, p).height ? 260 : 180} />
            </div>
            <p className="mt-2 text-sm">
              <span className="font-semibold">Page {i + 1}</span>
              {p.title ? <span className="text-[#6b6785]"> · {p.title}</span> : null}
            </p>
          </button>
        ))}
        <button
          onClick={() => useEditor.getState().addPage()}
          className="flex items-center justify-center rounded-xl border-2 border-dashed border-[#d6d3e4] text-[#8a86a0] hover:border-[#7c5cff] hover:text-[#5b3ff0]"
          style={{ width: w, height: (w * design.height) / design.width }}
        >
          <Plus size={28} />
        </button>
      </div>
    </div>
  );
}

function Presenter({ startIndex, onClose }: { startIndex: number; onClose: () => void }) {
  const design = useEditor((s) => s.design)!;
  const ref = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [slides, setSlides] = useState<Slide[] | null>(null);
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(false);
  const play = useRef({ index: 0, from: -1 as number, t0: 0 });
  const [view, setView] = useState({ scale: 1, cssW: 0, cssH: 0 });

  useEffect(() => {
    const st = useEditor.getState();
    st.select([]);
    st.setEditingText(null);
    st.setFrameEdit?.(null);
    ref.current?.requestFullscreen?.().catch(() => {});
    const visible = design.pages.filter((p) => !p.hidden);
    // snapshot after the selection handles are gone and fullscreen has settled
    const t = setTimeout(() => {
      const dpr = window.devicePixelRatio || 1;
      const fit = Math.min(window.innerWidth / design.width, window.innerHeight / design.height);
      const scale = Math.min(fit * dpr, 3);
      setView({ scale, cssW: design.width * fit, cssH: design.height * fit });
      const out = visible.map((p) => snapshotSlide(p, design.width, design.height, scale, pageSize(design, p))).filter(Boolean) as Slide[];
      const start = Math.max(0, visible.findIndex((p) => p.id === design.pages[startIndex]?.id));
      play.current = { index: start, from: -1, t0: performance.now() };
      setI(start);
      setSlides(out);
    }, 250);
    const onFs = () => !document.fullscreenElement && onClose();
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      clearTimeout(t);
      document.removeEventListener("fullscreenchange", onFs);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = (n: number) => {
    if (!slides?.length) return;
    const to = Math.max(0, Math.min(slides.length - 1, n));
    const cur = play.current.index;
    if (to === cur) return;
    // forward plays the transition and animations; backward shows the finished page
    play.current = to > cur ? { index: to, from: cur, t0: performance.now() } : { index: to, from: -1, t0: performance.now() - 600_000 };
    setI(to);
  };

  useEffect(() => {
    if (!slides?.length) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    const loop = () => {
      const { index, from, t0 } = play.current;
      const t = (performance.now() - t0) / 1000;
      drawWithTransition(ctx, from >= 0 ? slides[from] : null, slides[index], t, view.scale);
      if (auto && t >= pageSeconds(slides[index].page) && index < slides.length - 1) go(index + 1);
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slides, view.scale, auto]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === "Escape") onClose();
      if (["ArrowRight", "ArrowDown", " ", "PageDown"].includes(e.key)) go(play.current.index + 1);
      if (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) go(play.current.index - 1);
    };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slides, onClose]);

  const n = slides?.length ?? 0;
  return (
    <div ref={ref} className="group fixed inset-0 z-[120] flex items-center justify-center bg-black" onClick={() => go(play.current.index + 1)}>
      {slides && n > 0 ? (
        <canvas
          ref={canvasRef}
          width={Math.round(design.width * view.scale)}
          height={Math.round(design.height * view.scale)}
          style={{ width: view.cssW, height: view.cssH }}
        />
      ) : (
        <p className="text-sm text-white/60">{slides ? "No visible pages" : "Preparing…"}</p>
      )}
      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-sm text-white opacity-0 backdrop-blur transition group-hover:opacity-100" onClick={(e) => e.stopPropagation()}>
        <button onClick={() => go(i - 1)} className="rounded-full p-1 hover:bg-white/20"><ChevronLeft size={18} /></button>
        <span className="tabular-nums">{i + 1} / {n}</span>
        <button onClick={() => go(i + 1)} className="rounded-full p-1 hover:bg-white/20"><ChevronRight size={18} /></button>
        <button onClick={() => { play.current = { ...play.current, from: -1, t0: performance.now() }; }} className="rounded-full p-1 hover:bg-white/20" title="Replay this page">
          <RotateCcw size={16} />
        </button>
        <button onClick={() => setAuto(!auto)} className={`flex items-center gap-1 rounded-full px-2 py-1 text-xs ${auto ? "bg-white/25" : "hover:bg-white/20"}`} title="Move to the next page automatically after each page's duration">
          {auto ? <Pause size={14} /> : <Play size={14} />} Auto-play
        </button>
        <button onClick={onClose} className="ml-2 rounded-full p-1 hover:bg-white/20" title="Exit (Esc)"><X size={18} /></button>
      </div>
    </div>
  );
}
