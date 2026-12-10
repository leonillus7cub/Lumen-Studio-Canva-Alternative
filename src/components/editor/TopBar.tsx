"use client";
import { useRef, useState } from "react";
import { useEscape } from "@/lib/useEscape";
import { Undo2, Redo2, Download, Minus, Plus, Check, Loader2, Maximize, Users } from "lucide-react";
import { pageSize, useEditor } from "@/lib/store";
import { exportDataUrl } from "@/lib/stageRef";
import AuthButton from "../AuthButton";
import ThemeToggle from "../ThemeToggle";
import ShareMenu from "./ShareMenu";
import DesignTabs from "./DesignTabs";
import { ExportDesignButton, ImportDesignButton } from "@/components/DesignFiles";
import { downloadUrl } from "./helpers";
import { pickVideoType, recordVideo, snapshotSlide, totalSeconds, type Slide } from "@/lib/animate";
import { toast } from "@/lib/clipboard";

const evenSize = (w: number, h: number, long: number) => {
  const k = Math.min(1, long / Math.max(w, h)) || 1;
  const W = Math.max(2, Math.round((w * k) / 2) * 2);
  const H = Math.max(2, Math.round((h * k) / 2) * 2);
  return { W, H, scale: W / w };
};

export type SaveState = "saved" | "unsaved" | "saving" | "error";

export default function TopBar({ saving, onSave, onFit, sharedToken }: { saving: SaveState; onSave: () => void; onFit: () => void; sharedToken?: string }) {
  const design = useEditor((s) => s.design)!;
  const zoom = useEditor((s) => s.zoom);
  const activePageId = useEditor((s) => s.activePageId);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const { undo, redo, setZoom, update } = useEditor.getState();
  const [exportOpen, setExportOpen] = useState(false);
  useEscape(exportOpen, () => setExportOpen(false));
  const [format, setFormat] = useState<"png" | "jpg" | "pdf" | "video">("png");
  const [videoRes, setVideoRes] = useState<1280 | 1920>(1920);
  const [progress, setProgress] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [mult, setMult] = useState(1);
  const [busy, setBusy] = useState(false);

  const [which, setWhich] = useState<"current" | "all">("current");
  const [transparent, setTransparent] = useState(false);
  const [selOnly, setSelOnly] = useState(false);
  const [selIds, setSelIds] = useState<string[]>([]);

  const doExport = async () => {
    setBusy(true);
    const st = useEditor.getState();
    st.select([]);
    st.setEditingText(null);
    await new Promise((r) => setTimeout(r, 60));
    const safeName = design.name.replace(/[^\w\- ]+/g, "").replace(/\s+/g, " ").trim() || "design";
    const visible = design.pages.filter((p) => !p.hidden);
    const useSel = selOnly && selIds.length > 0 && (format === "png" || format === "jpg");
    const pages = format === "pdf" || (which === "all" && !useSel) ? visible : design.pages.filter((p) => p.id === st.activePageId);
    try {
      if (format === "video") {
        const { W, H, scale } = evenSize(design.width, design.height, videoRes);
        const slides = visible.map((p) => snapshotSlide(p, design.width, design.height, scale, pageSize(design, p))).filter(Boolean) as Slide[];
        if (!slides.length) throw new Error("No visible pages to record.");
        const canvas = document.createElement("canvas");
        canvas.width = W;
        canvas.height = H;
        const ac = new AbortController();
        abortRef.current = ac;
        setProgress(0);
        const { blob, ext } = await recordVideo(slides, canvas, scale, { onProgress: setProgress, signal: ac.signal });
        const url = URL.createObjectURL(blob);
        downloadUrl(url, `${safeName}.${ext}`);
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        toast(`Video saved as ${ext.toUpperCase()} (${W} × ${H}).`);
      } else if (format === "pdf") {
        const { jsPDF } = await import("jspdf");
        const first = pageSize(design, pages[0]);
        const orient = (w: number, h: number) => (w >= h ? "landscape" : "portrait");
        const pdf = new jsPDF({ orientation: orient(first.width, first.height), unit: "px", format: [first.width, first.height], hotfixes: ["px_scaling"] });
        pages.forEach((p, i) => {
          const url = exportDataUrl(p.id, { pixelRatio: mult, mimeType: "image/jpeg", quality: 0.95 });
          if (!url) return;
          const sz = pageSize(design, p);
          if (i > 0) pdf.addPage([sz.width, sz.height], orient(sz.width, sz.height));
          pdf.addImage(url, "JPEG", 0, 0, sz.width, sz.height);
        });
        pdf.save(`${safeName}.pdf`);
      } else {
        for (const p of pages) {
          const url = exportDataUrl(p.id, { pixelRatio: mult, mimeType: format === "png" ? "image/png" : "image/jpeg", transparent: format === "png" && transparent, onlyIds: useSel ? selIds : undefined });
          const n = design.pages.findIndex((x) => x.id === p.id) + 1;
          if (url) downloadUrl(url, design.pages.length > 1 ? `${safeName}-page-${n}.${format}` : `${safeName}.${format}`);
          await new Promise((r) => setTimeout(r, 250));
        }
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      toast("Export failed: " + (e as Error).message + ". Images from other websites can block export, so upload them instead.", "error");
    } finally {
      setBusy(false);
      setProgress(null);
      abortRef.current = null;
      setExportOpen(false);
    }
  };

  return (
    <div className="shrink-0 bg-gradient-to-r from-[#1d1b33] via-[#3a2a7a] to-[#7c5cff] text-white">
    <DesignTabs shared={!!sharedToken} />
    <header className="flex h-12 items-center gap-2 bg-white/[0.07] px-3">
      <button title="Undo (Ctrl+Z)" disabled={!canUndo} onClick={undo} className="rounded-md p-1.5 hover:bg-white/10 disabled:opacity-30">
        <Undo2 size={18} />
      </button>
      <button title="Redo (Ctrl+Shift+Z)" disabled={!canRedo} onClick={redo} className="rounded-md p-1.5 hover:bg-white/10 disabled:opacity-30">
        <Redo2 size={18} />
      </button>
      <button
        onClick={onSave}
        title="Saves by itself after 15 seconds without changes. Click or press Ctrl+S to save now."
        className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1 text-xs text-white/70 hover:bg-white/10"
      >
        {saving === "saving" ? <Loader2 size={13} className="animate-spin" /> : saving === "saved" ? <Check size={13} /> : saving === "unsaved" ? <span className="h-1.5 w-1.5 rounded-full bg-[#ffd166]" /> : null}
        {saving === "saving" ? "Saving…" : saving === "saved" ? "Saved" : saving === "unsaved" ? "Not saved yet" : "Save failed"}
      </button>
      <div className="flex min-w-0 flex-1 justify-center">
        <input
          value={design.name}
          onChange={(e) => update((d) => ({ ...d, name: e.target.value }), false)}
          className="w-24 min-w-0 rounded-md bg-transparent sm:w-36 px-2 py-1 text-center text-sm font-medium outline-none hover:bg-white/10 focus:bg-white/15 lg:w-56"
        />
        <span className="ml-2 hidden shrink-0 self-center whitespace-nowrap text-xs text-white/60 xl:inline">
          {pageSize(design, design.pages.find((p) => p.id === activePageId)).width} × {pageSize(design, design.pages.find((p) => p.id === activePageId)).height}px
        </span>
      </div>
      <div className="hidden shrink-0 items-center gap-1 rounded-md bg-white/10 px-1 md:flex">
        <button title="Zoom out" onClick={() => setZoom(zoom / 1.2)} className="p-1.5 hover:bg-white/10"><Minus size={14} /></button>
        <span className="w-12 text-center text-xs">{Math.round(zoom * 100)}%</span>
        <button title="Zoom in" onClick={() => setZoom(zoom * 1.2)} className="p-1.5 hover:bg-white/10"><Plus size={14} /></button>
        <button title="Fit to screen" onClick={onFit} className="p-1.5 hover:bg-white/10"><Maximize size={14} /></button>
      </div>
      {sharedToken ? (
        <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs text-white/85">
          <Users size={14} /> Shared design · changes save for everyone
        </span>
      ) : (
        <AuthButton compact />
      )}
      <div className="hidden items-center gap-1 lg:contents"><ThemeToggle showLabel={false} className="rounded-md p-2 text-white/90 hover:bg-white/10" />
      <ImportDesignButton iconOnly className="flex items-center rounded-md p-2 text-white/85 hover:bg-white/10" />
      <ExportDesignButton className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-2 text-sm font-medium text-white hover:bg-white/10" />
      </div>
      <div className="hidden md:block"><ShareMenu sharedToken={sharedToken} /></div>
      <div className="relative">
        <button onClick={() => { setSelIds([...useEditor.getState().selectedIds]); setExportOpen(!exportOpen); }} className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-white px-4 py-2 text-sm font-semibold text-[#1d1b33] hover:bg-white/90">
          <Download size={16} /> Download
        </button>
        {exportOpen && (
          <div className="absolute right-0 top-12 z-50 w-72 rounded-xl border border-[#e7e5ef] bg-white p-4 text-[#1d1b33] shadow-xl">
            <p className="mb-2 text-xs font-semibold text-[#6b6785]">File type</p>
            <div className="mb-3 grid grid-cols-4 gap-2">
              {(["png", "jpg", "pdf", "video"] as const).map((f) => (
                <button key={f} onClick={() => setFormat(f)} className={`rounded-md border py-1.5 text-sm font-semibold ${f === "video" ? "" : "uppercase"} ${format === f ? "border-[#7c5cff] bg-[#f1edff] text-[#5b3ff0]" : "border-[#e7e5ef]"}`}>
                  {f === "video" ? (pickVideoType()?.startsWith("video/mp4") ? "MP4" : "Video") : f}
                </button>
              ))}
            </div>
            {format === "video" ? (
              <VideoOptions res={videoRes} setRes={setVideoRes} />
            ) : (
            <>
            {design.pages.length > 1 && format !== "pdf" && (
              <>
                <p className="mb-2 text-xs font-semibold text-[#6b6785]">Pages</p>
                <div className="mb-3 grid grid-cols-2 gap-2">
                  {(["current", "all"] as const).map((w) => (
                    <button key={w} onClick={() => setWhich(w)} className={`rounded-md border py-1.5 text-sm ${which === w ? "border-[#7c5cff] bg-[#f1edff] text-[#5b3ff0]" : "border-[#e7e5ef]"}`}>
                      {w === "current" ? "Current page" : "All pages"}
                    </button>
                  ))}
                </div>
              </>
            )}
            {format === "pdf" && design.pages.length > 1 && <p className="mb-3 text-[11px] text-[#8a86a0]">PDF includes all {design.pages.filter((p) => !p.hidden).length} visible pages.</p>}
            {(format === "png" || format === "jpg") && (
              <div className="mb-3 space-y-2">
                {format === "png" && (
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" checked={transparent} onChange={(e) => setTransparent(e.target.checked)} className="accent-[#7c5cff]" />
                    Transparent background
                  </label>
                )}
                {selIds.length > 0 && (
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" checked={selOnly} onChange={(e) => setSelOnly(e.target.checked)} className="accent-[#7c5cff]" />
                    Selected only ({selIds.length}) · cropped to fit
                  </label>
                )}
              </div>
            )}
            <p className="mb-2 text-xs font-semibold text-[#6b6785]">Size</p>
            <div className="mb-4 grid grid-cols-3 gap-2">
              {[1, 2, 3].map((m) => (
                <button key={m} onClick={() => setMult(m)} className={`rounded-md border py-1.5 text-sm ${mult === m ? "border-[#7c5cff] bg-[#f1edff] text-[#5b3ff0]" : "border-[#e7e5ef]"}`}>
                  {m}×
                </button>
              ))}
            </div>
            <p className="mb-3 text-[11px] text-[#8a86a0]">
              {pageSize(design, design.pages.find((p) => p.id === activePageId)).width * mult} × {pageSize(design, design.pages.find((p) => p.id === activePageId)).height * mult} px
            </p>
            </>
            )}
            {progress !== null ? (
              <div>
                <div className="mb-2 h-2 overflow-hidden rounded-full bg-[#efedf5]">
                  <div className="h-full bg-[#7c5cff] transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
                </div>
                <div className="flex items-center justify-between text-xs text-[#4a4662]">
                  <span>Recording… {Math.round(progress * 100)}% (keep this tab open)</span>
                  <button onClick={() => abortRef.current?.abort()} className="rounded px-2 py-1 font-medium text-red-600 hover:bg-red-50">Cancel</button>
                </div>
              </div>
            ) : (
              <button disabled={busy} onClick={doExport} className="flex w-full items-center justify-center gap-2 rounded-md bg-[#7c5cff] py-2 text-sm font-semibold text-white hover:bg-[#6a4cf0]">
                {busy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />} Download
              </button>
            )}
          </div>
        )}
      </div>
    </header>
    </div>
  );
}

function VideoOptions({ res, setRes }: { res: 1280 | 1920; setRes: (r: 1280 | 1920) => void }) {
  const design = useEditor((s) => s.design)!;
  const visible = design.pages.filter((p) => !p.hidden);
  const secs = totalSeconds(visible.map((page) => ({ page }) as Slide));
  const type = pickVideoType();
  return (
    <>
      <p className="mb-2 text-xs font-semibold text-[#6b6785]">Quality</p>
      <div className="mb-3 grid grid-cols-2 gap-2">
        {([1280, 1920] as const).map((r) => {
          const { W, H } = evenSize(design.width, design.height, r);
          return (
            <button key={r} onClick={() => setRes(r)} className={`rounded-md border py-1.5 text-sm ${res === r ? "border-[#7c5cff] bg-[#f1edff] text-[#5b3ff0]" : "border-[#e7e5ef]"}`}>
              {r === 1920 ? "Full HD" : "HD"}
              <span className="block text-[10px] text-[#8a86a0]">{W} × {H}</span>
            </button>
          );
        })}
      </div>
      <p className="mb-3 text-[11px] leading-relaxed text-[#8a86a0]">
        {visible.length} page{visible.length === 1 ? "" : "s"} · {secs.toFixed(1)} s with animations and transitions. Set each page&apos;s length under <b>Transition</b> (click an empty spot on the page).
        {!type ? " This browser can't record video." : type.startsWith("video/webm") ? " Saves as WebM (this browser can't make MP4)." : ""} Recording runs in real time.
      </p>
    </>
  );
}
