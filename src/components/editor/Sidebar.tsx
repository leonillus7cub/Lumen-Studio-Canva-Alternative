"use client";
import { toast } from "@/lib/clipboard";
import { confirmDialog } from "@/lib/dialog";
import { usePanels } from "@/lib/panels";
import PanelHandle from "./PanelHandle";
import { BgRemoverTool } from "./BgRemover";
import { useEffect, useId, useRef, useState } from "react";
import {
  LayoutTemplate, Shapes, Type, Upload, Sparkles, Layers, Settings,
  Eye, EyeOff, Lock, Unlock, Trash2, Loader2, Wand2, ImagePlus, ChevronUp, ChevronDown, ChevronLeft, Search, Check, ChevronsUp, ChevronsDown,
} from "lucide-react";
import { activePage, pageSize, useActivePage, useEditor } from "@/lib/store";
import { TEMPLATES } from "@/lib/templates";
import { makeChart, makeImage, makeFrame, makeShape, makeSvg, makeTable, makeText } from "@/lib/elements";
import { tablePrims, chartPrims, coverRect, cssGradient, FRAME_PRESETS, frameGeometry, gradientLine, placeholderPrims, svgPrims, type FramePreset } from "@/lib/prims";
import { CHART_PRESETS, DECOR, DIVIDERS, GRADIENTS, loadIconPresets, loadIosIconPresets, STICKERS, type GraphicPreset } from "@/lib/graphics";
import { SvgPrims } from "./Prims";
import WebResults from "./WebResults";
import UploadFontButton from "./UploadFontButton";
import { useUserFonts } from "@/lib/userFonts";
import { TileSkeleton } from "@/components/Skeletons";
import { LINE_PRESETS, SHAPE_PRESETS, shapePathData } from "@/lib/shapes";
import { deleteUpload, listUploads, uploadImage, type UploadItem } from "@/lib/storage";
import { upscaleImage, type Scale } from "@/lib/upscale";
import { addImageToPage, downloadUrl, imageSize } from "./helpers";
import type { DesignElement, FrameElement, ShapeElement, TableElement, TextElement } from "@/lib/types";
import { EffectsPanel, PositionPanel } from "./ContextToolbar";
import AnimatePanel from "./AnimatePanel";
import SettingsPanel from "@/components/SettingsPanel";
import { nanoid } from "nanoid";

type Tab = "templates" | "elements" | "text" | "uploads" | "ai" | "layers" | "effects" | "animate" | "position" | "settings";

const TABS: { key: Tab; label: string; icon: React.ElementType }[] = [
  { key: "templates", label: "Templates", icon: LayoutTemplate },
  { key: "elements", label: "Elements", icon: Shapes },
  { key: "text", label: "Text", icon: Type },
  { key: "uploads", label: "Uploads", icon: Upload },
  { key: "ai", label: "AI Tools", icon: Sparkles },
  { key: "layers", label: "Layers", icon: Layers },
];

export default function Sidebar() {
  const [tab, setTab] = useState<Tab>("templates");
  const open = usePanels((s) => s.left);
  const setPanels = usePanels((s) => s.set);
  useEffect(() => {
    const show = () => {
      setTab("effects");
      usePanels.getState().set({ left: true });
    };
    const showTab = (e: Event) => {
      setTab((e as CustomEvent).detail as Tab);
      usePanels.getState().set({ left: true });
    };
    window.addEventListener("lumen-open-effects", show);
    window.addEventListener("lumen-open-left", showTab);
    return () => {
      window.removeEventListener("lumen-open-effects", show);
      window.removeEventListener("lumen-open-left", showTab);
    };
  }, [setPanels]);
  return (
    <div className="flex h-full shrink-0">
      <nav className="z-30 flex w-[76px] flex-col items-center gap-1 bg-[#14121f] py-3">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => {
              if (open && tab === key) setPanels({ left: false });
              else {
                setTab(key);
                setPanels({ left: true });
              }
            }}
            className={`flex w-[68px] flex-col items-center gap-1 rounded-lg py-2.5 text-[11px] transition ${
              open && tab === key ? "bg-[#2a2640] text-white" : "text-[#a7a3bd] hover:bg-[#221f33] hover:text-white"
            }`}
          >
            <Icon size={22} strokeWidth={1.7} />
            {label}
          </button>
        ))}
        <button
          onClick={() => {
            if (open && tab === "settings") setPanels({ left: false });
            else {
              setTab("settings");
              setPanels({ left: true });
            }
          }}
          className={`mt-auto flex w-[68px] flex-col items-center gap-1 rounded-lg py-2.5 text-[11px] transition ${
            open && tab === "settings" ? "bg-[#2a2640] text-white" : "text-[#a7a3bd] hover:bg-[#221f33] hover:text-white"
          }`}
        >
          <Settings size={22} strokeWidth={1.7} />
          Settings
        </button>
      </nav>
      <div className={`relative h-full shrink-0 transition-[width] duration-200 ease-out ${open ? "w-[320px] max-md:!w-0" : "w-0"}`}>
        <div className={`scroll-thin h-full w-[320px] overflow-y-auto border-r border-[#e7e5ef] bg-white p-4 max-md:absolute max-md:left-0 max-md:top-0 max-md:z-40 max-md:w-[min(320px,calc(100vw-76px))] max-md:shadow-2xl ${open ? "" : "invisible"}`}>
          <div key={tab} className="lumen-panel">
          {tab === "templates" && <TemplatesPanel />}
          {tab === "elements" && <ElementsPanel />}
          {tab === "text" && <TextPanel />}
          {tab === "uploads" && <UploadsPanel />}
          {tab === "ai" && <AIPanel />}
          {tab === "layers" && <LayersPanel />}
          {tab === "settings" && <SettingsPanel />}
          {tab === "animate" && <AnimatePanel onClose={() => setTab("templates")} />}
          {tab === "position" && <SelectionPanel title="Position" empty="Select something on the page to arrange it." render={(els) => <PositionPanel ids={els.map((e) => e.id)} />} />}
          {tab === "effects" && <EffectsSidePanel onBack={() => setTab("text")} />}
          </div>
        </div>
        <PanelHandle side="left" open={open} label="side panel" onClick={() => setPanels({ left: !open })} />
      </div>
    </div>
  );
}

function SelectionPanel({ title, empty, render }: { title: string; empty: string; render: (els: DesignElement[]) => React.ReactNode }) {
  const page = useActivePage();
  const ids = useEditor((s) => s.selectedIds);
  const els = page ? page.elements.filter((e) => ids.includes(e.id)) : [];
  return (
    <div>
      <PanelTitle>{title}</PanelTitle>
      {els.length ? render(els) : <p className="text-sm text-[#6b6785]">{empty}</p>}
    </div>
  );
}

function EffectsSidePanel({ onBack }: { onBack: () => void }) {
  const el = useEditor((s) => {
    const p = s.design?.pages.find((pg) => pg.id === s.activePageId);
    const sel = p?.elements.filter((e) => s.selectedIds.includes(e.id)) ?? [];
    return sel.length === 1 && sel[0].type === "text" ? (sel[0] as TextElement) : null;
  });
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-[13px] font-semibold uppercase tracking-wide text-[#6b6785]">Effects</h3>
        <button onClick={onBack} title="Back to text" className="rounded-md px-2 py-1 text-xs text-[#4a4662] hover:bg-[#f4f3f8]">Back</button>
      </div>
      {el ? (
        <EffectsPanel el={el} set={(patch, commit = true) => useEditor.getState().updateElement(el.id, patch, commit)} />
      ) : (
        <p className="text-sm text-[#6b6785]">Select a text box on the page to style it.</p>
      )}
    </div>
  );
}

function PanelTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-3 text-[13px] font-semibold uppercase tracking-wide text-[#6b6785]">{children}</h3>;
}

function TemplatesPanel() {
  const apply = async (key: string) => {
    const t = TEMPLATES.find((x) => x.key === key)!;
    const built = t.build();
    const st = useEditor.getState();
    const d = st.pageDesign()!;
    const page = activePage(st)!;
    const sameSize = d.width === built.width && d.height === built.height;
    if (page.elements.length) {
      if (!(await confirmDialog({ title: "Replace this page with the template?", message: sameSize ? "Everything on this page will be replaced. You can undo this with Ctrl+Z." : `This template is ${built.width}×${built.height}. This page will be resized to match and replaced.`, confirmText: "Replace" }))) return;
    }
    st.update((cur) => ({
      ...cur,
      ...(cur.pages.length === 1 ? { width: built.width, height: built.height } : {}),
      name: cur.name === "Untitled design" ? built.name : cur.name,
      pages: cur.pages.map((p) => (p.id === page.id ? { ...p, ...(cur.pages.length === 1 || (built.width === cur.width && built.height === cur.height) ? { width: undefined, height: undefined } : { width: built.width, height: built.height }), background: built.background, elements: built.elements } : p)),
    }));
  };
  const [category, setCategory] = useState("All");
  const categories = ["All", ...new Set(TEMPLATES.map((t) => t.category))];
  return (
    <div>
      <PanelTitle>Templates</PanelTitle>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={`rounded-full border px-2.5 py-1 text-[12px] ${category === c ? "border-[#7c5cff] bg-[#f1edff] text-[#5b3ff0]" : "border-[#e7e5ef] text-[#4a4662] hover:bg-[#f4f3f8]"}`}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {TEMPLATES.filter((t) => category === "All" || t.category === category).map((t) => {
          const d = t.build();
          return (
            <button key={t.key} onClick={() => apply(t.key)} className="group text-left">
              <TemplatePreview d={d} />
              <div className="mt-1 truncate text-xs font-medium text-[#2b2840]">{t.title}</div>
              <div className="truncate text-[11px] text-[#8a86a0]">{t.category}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Lightweight SVG preview of a template (no Konva needed). */
export function TemplatePreview({ d }: { d: { width: number; height: number; background: string; elements: DesignElement[] } }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-[#e7e5ef] bg-[#f4f3f8] p-2 transition group-hover:ring-2 group-hover:ring-[#7c5cff]">
      <svg viewBox={`0 0 ${d.width} ${d.height}`} className="block max-h-full max-w-full shadow-sm" style={{ aspectRatio: `${d.width}/${d.height}`, width: d.width >= d.height ? "100%" : "auto", height: d.width >= d.height ? "auto" : "100%" }}>
        <rect width={d.width} height={d.height} fill={d.background} />
        {d.elements.filter((e) => !e.hidden).map((e) => (
          <g key={e.id} opacity={e.opacity ?? 1}>
          {(() => {
          const t = `translate(${e.x} ${e.y}) rotate(${e.rotation})${e.flipX ? ` translate(${e.width} 0) scale(-1 1)` : ""}${e.flipY ? ` translate(0 ${e.height}) scale(1 -1)` : ""}`;
          if (e.type === "text")
            return (
              <foreignObject key={e.id} transform={t} width={e.width} height={Math.max(e.height, e.fontSize * e.lineHeight * 8)}>
                <div
                  style={{
                    fontFamily: e.fontFamily,
                    fontSize: e.fontSize,
                    fontWeight: e.fontStyle.includes("bold") ? 700 : 400,
                    fontStyle: e.fontStyle.includes("italic") ? "italic" : "normal",
                    color: e.fill,
                    textAlign: e.align,
                    lineHeight: e.lineHeight,
                    letterSpacing: e.letterSpacing,
                    whiteSpace: "pre-wrap",
                    wordBreak: "break-word",
                  }}
                >
                  {e.text}
                </div>
              </foreignObject>
            );
          if (e.type === "svg")
            return (
              <g key={e.id} transform={`${t} scale(${e.width / e.vbW} ${e.height / e.vbH})`}>
                <SvgPrims prims={svgPrims(e)} />
              </g>
            );
          if (e.type === "chart")
            return (
              <g key={e.id} transform={t}>
                <SvgPrims prims={chartPrims(e)} />
              </g>
            );
          if (e.type === "table")
            return (
              <g key={e.id} transform={t}>
                <SvgPrims prims={tablePrims(e)} />
              </g>
            );
          if (e.type === "frame") return <FrameSvg key={e.id} el={e} t={t} id={`${uid}${e.id}`} />;
          const s = e as ShapeElement;
          const gid = `${uid}g${e.id}`;
          const gl = s.gradient && s.gradient.type === "linear" ? gradientLine(s.gradient, e.width, e.height) : null;
          const defs = s.gradient ? (
            <defs>
              {gl ? (
                <linearGradient id={gid} gradientUnits="userSpaceOnUse" x1={gl.x1} y1={gl.y1} x2={gl.x2} y2={gl.y2}>
                  <stop offset="0" stopColor={s.gradient.colors[0]} />
                  <stop offset="1" stopColor={s.gradient.colors[1]} />
                </linearGradient>
              ) : (
                <radialGradient id={gid} gradientUnits="userSpaceOnUse" cx={e.width / 2} cy={e.height / 2} r={Math.max(e.width, e.height) / 2}>
                  <stop offset="0" stopColor={s.gradient.colors[0]} />
                  <stop offset="1" stopColor={s.gradient.colors[1]} />
                </radialGradient>
              )}
            </defs>
          ) : null;
          const p = { fill: s.gradient ? `url(#${gid})` : s.fill, stroke: s.stroke, strokeWidth: s.strokeWidth };
          if (defs && (e.type === "rect" || e.type === "circle" || e.type === "path"))
            return (
              <g key={e.id} transform={t}>
                {defs}
                {e.type === "rect" ? (
                  <rect width={e.width} height={e.height} rx={Array.isArray(s.cornerRadius) ? s.cornerRadius[0] : s.cornerRadius} {...p} />
                ) : e.type === "circle" ? (
                  <ellipse cx={e.width / 2} cy={e.height / 2} rx={e.width / 2} ry={e.height / 2} {...p} />
                ) : (
                  <path d={shapePathData({ ...s, kind: s.kind })} fillRule="evenodd" {...p} />
                )}
              </g>
            );
          if (e.type === "rect") return <rect key={e.id} transform={t} width={e.width} height={e.height} rx={Array.isArray(s.cornerRadius) ? s.cornerRadius[0] : s.cornerRadius} {...p} />;
          if (e.type === "circle") return <ellipse key={e.id} transform={t} cx={e.width / 2} cy={e.height / 2} rx={e.width / 2} ry={e.height / 2} {...p} />;
          if (e.type === "line" || e.type === "arrow") return <line key={e.id} transform={t} x1={0} y1={0} x2={e.width} y2={0} stroke={s.stroke} strokeWidth={s.strokeWidth} />;
          if (e.type !== "image") return <path key={e.id} transform={t} d={shapePathData({ ...s, kind: s.type === "path" ? s.kind : s.type })} fillRule="evenodd" {...p} />;
          if (e.type === "image") return <image key={e.id} transform={t} href={e.src} width={e.width} height={e.height} preserveAspectRatio="none" />;
          return null;
          })()}
          </g>
        ))}
      </svg>
    </div>
  );
}

function FrameSvg({ el, t, id }: { el: FrameElement; t: string; id: string }) {
  const g = frameGeometry(el.kind, el.width, el.height, el.color);
  const cover = el.src && el.imgW && el.imgH ? coverRect(g.win, el.imgW, el.imgH, el.imgZoom, el.focusX, el.focusY) : null;
  return (
    <g transform={t}>
      <defs>
        <clipPath id={id}>
          <path d={g.clip} />
        </clipPath>
      </defs>
      <SvgPrims prims={g.back} />
      <g clipPath={`url(#${id})`}>
        {el.src && cover ? (
          <image href={el.src} x={cover.x} y={cover.y} width={cover.width} height={cover.height} preserveAspectRatio="none" />
        ) : el.src ? (
          <image href={el.src} x={g.win.x} y={g.win.y} width={g.win.w} height={g.win.h} preserveAspectRatio="xMidYMid slice" />
        ) : (
          <SvgPrims prims={placeholderPrims(g.win, "#d9d6e6")} />
        )}
      </g>
      <SvgPrims prims={g.front} />
    </g>
  );
}

export function addShape(preset: Partial<ShapeElement> & { type: ShapeElement["type"] }, fill?: string) {
  const d = useEditor.getState().pageDesign()!;
  const size = Math.round(Math.min(d.width, d.height) * 0.25);
  const isLine = preset.type === "line" || preset.type === "arrow";
  const wide = preset.kind === "blockArrow" || preset.kind === "doubleArrow" || preset.kind === "bubble" || preset.kind === "cloud" || preset.kind === "tag" || preset.kind === "parallelogram";
  const w = isLine ? Math.round(size * 1.4) : wide ? Math.round(size * 1.4) : size;
  const h = isLine ? 0 : size;
  const { type, ...rest } = preset;
  return useEditor.getState().addElement(
    makeShape(type, { x: (d.width - w) / 2, y: (d.height - h) / 2, width: w, height: h, ...(fill ? { fill } : {}), ...rest })
  );
}

/** Small SVG icon of a shape preset (shares geometry with the canvas). */
export function ShapeIcon({ shape, color = "#7c5cff" }: { shape: Partial<ShapeElement> & { type: ShapeElement["type"] }; color?: string }) {
  const W = 40;
  const H = shape.type === "line" || shape.type === "arrow" ? 0 : ["blockArrow", "doubleArrow", "bubble", "cloud", "tag", "parallelogram"].includes(shape.kind ?? "") ? 29 : 40;
  if (shape.type === "line" || shape.type === "arrow")
    return (
      <svg viewBox="-4 -12 48 24" className="h-7 w-10">
        <line x1={shape.arrowStart ? 6 : 0} y1={0} x2={shape.type === "arrow" ? 34 : 40} y2={0} stroke="#1d1b33" strokeWidth={3} strokeDasharray={shape.dash ? "6 4" : undefined} />
        {shape.type === "arrow" && <polygon points="40,0 32,-6 32,6" fill="#1d1b33" />}
        {shape.arrowStart && <polygon points="0,0 8,-6 8,6" fill="#1d1b33" />}
      </svg>
    );
  return (
    <svg viewBox={`-2 -2 ${W + 4} ${H + 4}`} className="h-9 w-9">
      {shape.type === "rect" ? (
        <rect width={W} height={H} rx={shape.cornerRadius ? 9 : 0} fill={color} />
      ) : shape.type === "circle" ? (
        <ellipse cx={W / 2} cy={H / 2} rx={W / 2} ry={H / 2} fill={color} />
      ) : (
        <path d={shapePathData({ ...shape, width: W, height: H } as ShapeElement)} fill={color} fillRule="evenodd" />
      )}
    </svg>
  );
}

const PALETTE = ["#7c5cff", "#ff5a36", "#ffd166", "#06d6a0", "#118ab2", "#1d1b33", "#ef476f", "#ffffff"];

type Section = "frames" | "shapes" | "gradients" | "stickers" | "icons" | "ios" | "lines" | "decor" | "charts" | "tables" | "outlines";
const SECTIONS: { key: Section; label: string; preview: number }[] = [
  { key: "frames", label: "Frames", preview: 8 },
  { key: "shapes", label: "Shapes", preview: 8 },
  { key: "stickers", label: "Stickers", preview: 8 },
  { key: "icons", label: "Icons", preview: 12 },
  { key: "ios", label: "iOS Icons", preview: 12 },
  { key: "gradients", label: "Gradients", preview: 8 },
  { key: "lines", label: "Lines & dividers", preview: 6 },
  { key: "decor", label: "Decorative", preview: 8 },
  { key: "charts", label: "Charts", preview: 4 },
  { key: "tables", label: "Tables", preview: 4 },
  { key: "outlines", label: "Outlines", preview: 8 },
];
const OUTLINE_KEYS = ["rect", "rounded", "circle", "triangle", "hexagon", "star", "heart", "bubble", "arch", "blob", "diamond", "cloud"];

const match = (q: string, ...fields: (string | undefined)[]) => {
  if (!q) return true;
  const hay = fields.join(" ").toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w));
};

function centerBox(w: number, h: number) {
  const d = useEditor.getState().pageDesign()!;
  return { x: (d.width - w) / 2, y: (d.height - h) / 2, width: w, height: h };
}

export function addFrame(f: FramePreset) {
  const d = useEditor.getState().pageDesign()!;
  const base = Math.min(d.width, d.height) * (f.device ? 0.55 : 0.45);
  const w = f.ratio >= 1 ? base : base * f.ratio;
  const h = f.ratio >= 1 ? base / f.ratio : base;
  return useEditor.getState().addElement(makeFrame(f.key, f.color, centerBox(Math.round(w), Math.round(h))));
}

export function addGraphic(g: GraphicPreset, color: string, kind: string, wide = false) {
  const d = useEditor.getState().pageDesign()!;
  const ratio = g.vbW / g.vbH;
  let w: number, h: number;
  if (wide || ratio >= 2.5) {
    w = d.width * 0.6;
    h = w / ratio;
  } else {
    const size = Math.min(d.width, d.height) * (kind === "icon" ? 0.18 : 0.28);
    w = ratio >= 1 ? size : size * ratio;
    h = ratio >= 1 ? size / ratio : size;
  }
  return useEditor
    .getState()
    .addElement(makeSvg({ kind, name: g.label, vbW: g.vbW, vbH: g.vbH, parts: g.parts, color: g.color ?? color, ...centerBox(Math.round(w), Math.round(h)) }));
}

function addGradient(it: (typeof GRADIENTS)[number]) {
  const d = useEditor.getState().pageDesign()!;
  const size = Math.round(Math.min(d.width, d.height) * 0.45);
  return useEditor.getState().addElement(
    makeShape(it.shape, { fill: it.g.colors[0], gradient: it.g, strokeWidth: 0, ...centerBox(size, size) })
  );
}

function addChart(c: (typeof CHART_PRESETS)[number]) {
  const d = useEditor.getState().pageDesign()!;
  let w = d.width * 0.5;
  let h = w / c.ratio;
  if (h > d.height * 0.6) {
    h = d.height * 0.6;
    w = h * c.ratio;
  }
  return useEditor.getState().addElement(makeChart({ name: c.label + " chart", ...c.chart, data: c.chart.data.map((x) => ({ ...x })), ...centerBox(Math.round(w), Math.round(h)) }));
}

type TableStyle = { key: string; label: string; p: Partial<TableElement> };
const TABLE_STYLES: TableStyle[] = [
  { key: "purple", label: "Header", p: {} },
  { key: "striped", label: "Striped", p: { headerFill: "#1d1b33", stripe: "#f1edff" } },
  { key: "plain", label: "Plain grid", p: { header: false, headerFill: "#ffffff", headerTextColor: "#1d1b33" } },
  { key: "soft", label: "Soft", p: { headerFill: "#ffd166", headerTextColor: "#1d1b33", stripe: "#fff8e6", stroke: "#f1e2b8" } },
  { key: "dark", label: "Dark", p: { fill: "#1d1b33", textColor: "#ffffff", headerFill: "#7c5cff", stroke: "#3b3760", stripe: "#25223f" } },
  { key: "mint", label: "Mint", p: { headerFill: "#06d6a0", headerTextColor: "#063b2e", stripe: "#e9fbf5", stroke: "#bfeedf" } },
];

export function addTable(rows: number, cols: number, style: Partial<TableElement> = {}) {
  const d = useEditor.getState().pageDesign()!;
  const fontSize = Math.max(12, Math.round(Math.min(d.width, d.height) / 45));
  const w = Math.min(d.width * 0.8, Math.max(cols * fontSize * 7, d.width * 0.5));
  const h = Math.min(d.height * 0.8, rows * fontSize * 2.6);
  const t = makeTable(rows, cols, { fontSize, ...style, ...centerBox(Math.round(w), Math.round(h)) });
  if (t.header === false) t.cells = t.cells.map((r) => r.map(() => ""));
  return useEditor.getState().addElement(t);
}

function TablePreview({ s, rows = 4, cols = 3 }: { s: TableStyle; rows?: number; cols?: number }) {
  const t = makeTable(rows, cols, { ...s.p, x: 0, y: 0, width: 160, height: 100, fontSize: 9, strokeWidth: 1.5 });
  t.cells = t.cells.map((r, i) => r.map((_, c) => (i === 0 && t.header !== false ? `Col ${c + 1}` : "")));
  return (
    <svg viewBox="-2 -2 164 104" className="h-full w-full">
      <SvgPrims prims={tablePrims(t)} />
    </svg>
  );
}

/** Hover grid to pick table size, like a word processor. */
function TableSizePicker() {
  const [hover, setHover] = useState<[number, number]>([0, 0]);
  const [r, c] = hover;
  return (
    <div className="col-span-2 rounded-lg bg-[#f4f3f8] p-2">
      <p className="mb-1.5 text-[11px] text-[#4a4662]">{r && c ? `Insert ${r} × ${c} table` : "Pick a size (rows × columns)"}</p>
      <div className="grid w-fit grid-cols-8 gap-[3px]" onMouseLeave={() => setHover([0, 0])}>
        {Array.from({ length: 64 }, (_, i) => {
          const rr = Math.floor(i / 8) + 1;
          const cc = (i % 8) + 1;
          const on = rr <= r && cc <= c;
          return (
            <button
              key={i}
              aria-label={`${rr} by ${cc} table`}
              onMouseEnter={() => setHover([rr, cc])}
              onClick={() => addTable(rr, cc)}
              className={`h-4 w-4 rounded-[3px] border ${on ? "border-[#7c5cff] bg-[#d9d0ff]" : "border-[#d6d3e4] bg-white"}`}
            />
          );
        })}
      </div>
    </div>
  );
}

/** Small preview of a vector graphic. */
export function GraphicIcon({ g, color, className = "h-10 w-10" }: { g: GraphicPreset; color: string; className?: string }) {
  return (
    <svg viewBox={`0 0 ${g.vbW} ${g.vbH}`} className={className} preserveAspectRatio="xMidYMid meet" overflow="visible">
      <SvgPrims prims={svgPrims({ parts: g.parts, color: g.color ?? color })} />
    </svg>
  );
}

function FramePreview({ f }: { f: FramePreset }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const W = f.ratio >= 1 ? 100 : 100 * f.ratio;
  const H = f.ratio >= 1 ? 100 / f.ratio : 100;
  const g = frameGeometry(f.key, W, H, f.color);
  return (
    <svg viewBox={`-4 -4 ${W + 8} ${H + 8}`} className="h-full w-full">
      <defs>
        <clipPath id={uid}>
          <path d={g.clip} />
        </clipPath>
      </defs>
      <SvgPrims prims={g.back.map((p) => (p.t === "path" ? { ...p, stroke: f.color === "#ffffff" ? "#dcd8ea" : p.stroke, sw: f.color === "#ffffff" ? 1 : p.sw } : p))} />
      <g clipPath={`url(#${uid})`}>
        <SvgPrims prims={placeholderPrims(g.win, f.device ? "#b9b4cf" : "#b9b4cf")} />
      </g>
      <SvgPrims prims={g.front} />
    </svg>
  );
}

function ChartPreview({ c }: { c: (typeof CHART_PRESETS)[number] }) {
  const w = 160;
  const h = w / c.ratio;
  const prims = chartPrims({ ...c.chart, id: "p", type: "chart", x: 0, y: 0, width: w, height: h, rotation: 0, opacity: 1 });
  return (
    <svg viewBox={`-4 -4 ${w + 8} ${h + 8}`} className="h-full w-full">
      <SvgPrims prims={prims} />
    </svg>
  );
}

const tile = "flex aspect-square flex-col items-center justify-center gap-1 rounded-lg bg-[#f4f3f8] p-1.5 text-[10px] text-[#4a4662] hover:bg-[#ebe8f7]";

/** Icons are drawn a batch at a time: thousands of SVGs at once would freeze the panel. */
const ICON_PAGE = 240;

function ElementsPanel() {
  const [color, setColor] = useState("#7c5cff");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Section | null>(null);
  const ink = color === "#ffffff" ? "#d6d3e4" : color;
  const [icons, setIcons] = useState<GraphicPreset[]>([]);
  const [iosIcons, setIosIcons] = useState<GraphicPreset[]>([]);
  const [shown, setShown] = useState(ICON_PAGE);
  useEffect(() => {
    loadIconPresets().then(setIcons);
    loadIosIconPresets().then(setIosIcons);
  }, []);
  useEffect(() => setShown(ICON_PAGE), [q, open]);

  const iconInk = color === "#ffffff" ? "#1d1b33" : color;
  const iconTile = (g: GraphicPreset) => (
    <button key={g.key} title={g.label} onClick={() => addGraphic(g, iconInk, "icon")} className="flex aspect-square items-center justify-center rounded-lg bg-[#f4f3f8] hover:bg-[#ebe8f7]">
      <GraphicIcon g={g} color={iconInk} className="h-6 w-6" />
    </button>
  );
  const iconTiles = (list: GraphicPreset[]) => list.filter((g) => match(q, g.tags)).map(iconTile);
  const webQuery = open ? "" : q.trim();
  // icon sets arrive a moment after the panel opens
  const loadingSet = (key: Section) => !q && ((key === "icons" && !icons.length) || (key === "ios" && !iosIcons.length));

  const sections: Record<Section, React.ReactNode[]> = {
    frames: FRAME_PRESETS.filter((f) => match(q, f.label, f.tags, "frame photo image")).map((f) => (
      <button
        key={f.key}
        title={`${f.label} frame: select it, then click an upload (or drag an image onto it)`}
        onClick={() => addFrame(f)}
        className={tile}
      >
        <span className="h-11 w-11">
          <FramePreview f={f} />
        </span>
        {f.label}
      </button>
    )),
    shapes: SHAPE_PRESETS.filter((p) => match(q, p.label, p.key, "shape")).map((it) => (
      <button key={it.key} title={it.label} onClick={() => addShape(it.shape, color)} className={tile}>
        <ShapeIcon shape={it.shape} color={ink} />
        {it.label}
      </button>
    )),
    stickers: STICKERS.filter((g) => match(q, g.label, g.tags, "sticker")).map((g) => (
      <button key={g.key} title={g.label} onClick={() => addGraphic(g, color, "sticker")} className={tile}>
        <GraphicIcon g={g} color={ink} />
        {g.label}
      </button>
    )),
    icons: iconTiles(icons),
    ios: iconTiles(iosIcons),
    gradients: GRADIENTS.filter((g) => match(q, g.label, "gradient", g.g.type)).map((g) => (
      <button key={g.key} title={g.label + " gradient"} onClick={() => addGradient(g)} className="group flex flex-col items-center gap-1 text-[10px] text-[#4a4662]">
        <span className={`aspect-square w-full ${g.shape === "circle" ? "rounded-full" : "rounded-lg"} ring-[#7c5cff] group-hover:ring-2`} style={{ background: cssGradient(g.g) }} />
        {g.label}
      </button>
    )),
    lines: [
      ...LINE_PRESETS.filter((p) => match(q, p.label, "line arrow divider")).map((it) => (
        <button key={it.key} onClick={() => addShape(it.shape)} className="flex flex-col items-center justify-center gap-1 rounded-lg bg-[#f4f3f8] py-2 text-[10px] text-[#4a4662] hover:bg-[#ebe8f7]">
          <ShapeIcon shape={it.shape} />
          {it.label}
        </button>
      )),
      ...DIVIDERS.filter((g) => match(q, g.label, g.tags, "line divider")).map((g) => (
        <button key={g.key} title={g.label} onClick={() => addGraphic(g, color === "#ffffff" ? "#1d1b33" : color, "divider", true)} className="flex flex-col items-center justify-center gap-1 rounded-lg bg-[#f4f3f8] px-2 py-2 text-[10px] text-[#4a4662] hover:bg-[#ebe8f7]">
          <GraphicIcon g={g} color={color === "#ffffff" ? "#1d1b33" : color} className="h-5 w-full" />
          {g.label}
        </button>
      )),
    ],
    decor: DECOR.filter((g) => match(q, g.label, g.tags, "decorative decoration shape")).map((g) => (
      <button key={g.key} title={g.label} onClick={() => addGraphic(g, color, "decor")} className={tile}>
        <GraphicIcon g={g} color={ink} />
        {g.label}
      </button>
    )),
    charts: CHART_PRESETS.filter((c) => match(q, c.label, c.tags, "chart graph data")).map((c) => (
      <button key={c.key} title={c.label} onClick={() => addChart(c)} className="flex flex-col items-center gap-1 rounded-lg bg-[#f4f3f8] p-2 text-[10px] text-[#4a4662] hover:bg-[#ebe8f7]">
        <span className="flex aspect-[4/3] w-full items-center justify-center rounded bg-white p-1">
          <ChartPreview c={c} />
        </span>
        {c.label}
      </button>
    )),
    tables: [
      ...(match(q, "table grid rows columns") ? [<TableSizePicker key="size" />] : []),
      ...TABLE_STYLES.filter((t) => match(q, t.label, "table grid rows columns")).map((t) => (
        <button key={t.key} title={`${t.label} table`} onClick={() => addTable(4, 3, t.p)} className="flex flex-col items-center gap-1 rounded-lg bg-[#f4f3f8] p-2 text-[10px] text-[#4a4662] hover:bg-[#ebe8f7]">
          <span className="flex aspect-[16/10] w-full items-center justify-center rounded bg-white p-1">
            <TablePreview s={t} />
          </span>
          {t.label}
        </button>
      )),
    ],
    outlines: SHAPE_PRESETS.filter((p) => OUTLINE_KEYS.includes(p.key) && match(q, p.label, "outline border")).map((it) => (
      <button
        key={it.key + "o"}
        title={it.label + " outline"}
        onClick={() => addShape({ ...it.shape, fill: "transparent", stroke: color === "#ffffff" ? "#1d1b33" : color, strokeWidth: 8 })}
        className="flex aspect-square items-center justify-center rounded-lg bg-[#f4f3f8] hover:bg-[#ebe8f7]"
      >
        <svg viewBox="0 0 44 44" className="h-9 w-9">
          <g transform="translate(2 2)" fill="none" stroke={color === "#ffffff" ? "#1d1b33" : color} strokeWidth={3}>
            {it.shape.type === "rect" ? (
              <rect width={40} height={40} rx={it.shape.cornerRadius ? 9 : 0} />
            ) : it.shape.type === "circle" ? (
              <ellipse cx={20} cy={20} rx={20} ry={20} />
            ) : (
              <path d={shapePathData({ ...it.shape, width: 40, height: it.key === "bubble" ? 29 : 40 } as ShapeElement)} />
            )}
          </g>
        </svg>
      </button>
    )),
  };
  const cols: Record<Section, string> = {
    frames: "grid-cols-4",
    shapes: "grid-cols-4",
    stickers: "grid-cols-4",
    icons: "grid-cols-6",
    ios: "grid-cols-6",
    gradients: "grid-cols-4",
    lines: "grid-cols-3",
    decor: "grid-cols-4",
    charts: "grid-cols-2",
    tables: "grid-cols-2",
    outlines: "grid-cols-4",
  };
  const visible = SECTIONS.filter((sec) => (open ? sec.key === open : true)).filter((sec) => sections[sec.key].length || loadingSet(sec.key));
  const total = SECTIONS.reduce((n, sec) => n + sections[sec.key].length, 0);

  return (
    <div>
      <div className="relative mb-3">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a86a0]" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search elements and the web…"
          onKeyDown={(e) => e.key === "Escape" && (q ? setQ("") : e.currentTarget.blur())}
          className="w-full rounded-lg border border-[#e7e5ef] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#7c5cff]"
        />
      </div>
      <div className="scroll-thin -mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {SECTIONS.map((sec) => (
          <button
            key={sec.key}
            onClick={() => setOpen(open === sec.key ? null : sec.key)}
            className={`shrink-0 rounded-full border px-3 py-1 text-[12px] ${open === sec.key ? "border-[#7c5cff] bg-[#f1edff] text-[#5b3ff0]" : "border-[#e7e5ef] text-[#4a4662] hover:bg-[#f4f3f8]"}`}
          >
            {sec.label}
          </button>
        ))}
      </div>
      <div className="mb-4 flex items-center gap-2">
        <span className="text-xs text-[#6b6785]">Color</span>
        {PALETTE.map((c) => (
          <button
            key={c}
            onClick={() => setColor(c)}
            className={`h-5 w-5 rounded-full border ${color === c ? "ring-2 ring-[#7c5cff] ring-offset-1" : "border-[#d6d3e4]"}`}
            style={{ background: c }}
          />
        ))}
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0" title="Custom color" />
      </div>
      {open && (
        <button onClick={() => setOpen(null)} className="mb-3 flex items-center gap-1 text-xs font-medium text-[#5b3ff0] hover:underline">
          <ChevronLeft size={14} /> All elements
        </button>
      )}
      {!total && q && <p className="mb-4 text-xs text-[#8a86a0]">No built-in element matches “{q}”.</p>}
      {visible.map((sec) => {
        const items = sections[sec.key];
        const limited = !open && !q && items.length > sec.preview;
        const paged = sec.key === "icons" || sec.key === "ios";
        return (
          <section key={sec.key} className="mb-6">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-[13px] font-semibold uppercase tracking-wide text-[#6b6785]">{sec.label}</h3>
              {limited && (
                <button onClick={() => setOpen(sec.key)} className="text-xs font-medium text-[#5b3ff0] hover:underline">
                  See all ({items.length})
                </button>
              )}
            </div>
            {sec.key === "frames" && (open === "frames" || !open) && !q && (
              <p className="mb-2 text-[11px] leading-snug text-[#8a86a0]">Add a frame, then click a photo in Uploads or drag one onto it. Double-click to move the photo inside.</p>
            )}
            {loadingSet(sec.key) ? (
              <TileSkeleton count={sec.preview} className={cols[sec.key]} />
            ) : (
              <div className={`grid gap-2 ${cols[sec.key]}`}>{limited ? items.slice(0, sec.preview) : paged ? items.slice(0, shown) : items}</div>
            )}
            {paged && !limited && items.length > shown && (
              <button onClick={() => setShown(shown + ICON_PAGE)} className="mt-2 w-full rounded-md border border-[#e7e5ef] py-1.5 text-xs font-medium text-[#5b3ff0] hover:bg-[#f4f3f8]">
                Show more icons ({items.length - shown} left)
              </button>
            )}
          </section>
        );
      })}
      {webQuery.length >= 2 && <WebResults query={webQuery} renderIcon={iconTile} />}
      <p className="mt-2 text-[11px] leading-relaxed text-[#8a86a0]">
        Quick keys: T text · R rectangle · O circle · L line · A arrow · S star · P polygon · H heart · V select. Icons by Lucide (ISC license) and Framework7 Icons (MIT license).
      </p>
    </div>
  );
}

function TextPanel() {
  const myFonts = useUserFonts();
  const add = (text: string, fontSize: number, fontStyle = "normal", fontFamily = "Inter") => {
    const d = useEditor.getState().pageDesign()!;
    const w = Math.round(d.width * 0.7);
    useEditor.getState().addElement(
      makeText({ text, fontSize: Math.round(fontSize * (d.width / 1080)), fontStyle, fontFamily, width: w, x: (d.width - w) / 2, y: d.height / 2 - fontSize, align: "center" })
    );
  };
  return (
    <div className="space-y-3">
      <PanelTitle>Text</PanelTitle>
      <button onClick={() => add("Add a heading", 96, "bold", "Poppins")} className="w-full rounded-lg bg-[#f4f3f8] px-4 py-3 text-left font-[Poppins] text-2xl font-bold hover:bg-[#ebe8f7]">
        Add a heading
      </button>
      <button onClick={() => add("Add a subheading", 60, "bold", "Inter")} className="w-full rounded-lg bg-[#f4f3f8] px-4 py-3 text-left text-lg font-semibold hover:bg-[#ebe8f7]">
        Add a subheading
      </button>
      <button onClick={() => add("Add a little bit of body text", 36)} className="w-full rounded-lg bg-[#f4f3f8] px-4 py-3 text-left text-sm hover:bg-[#ebe8f7]">
        Add a little bit of body text
      </button>
      <PanelTitle>
        <span className="mt-4 block">My fonts</span>
      </PanelTitle>
      <UploadFontButton className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#7c5cff] py-2.5 text-sm font-semibold text-white hover:bg-[#6a4cf0] disabled:opacity-60" />
      {myFonts.map((f) => (
        <button key={f} title={`Add text in ${f}`} onClick={() => add(f, 90, "normal", f)} className="w-full truncate rounded-lg border border-[#e7e5ef] px-4 py-3 text-center text-2xl hover:border-[#7c5cff]" style={{ fontFamily: `"${f}"` }}>
          {f}
        </button>
      ))}
      <p className="text-[11px] leading-snug text-[#8a86a0]">TTF, OTF or WOFF. Fonts stay in this browser, so someone you share a design with won’t see them. Only use fonts you have a licence for.</p>
      <PanelTitle>
        <span className="mt-4 block">Font combos</span>
      </PanelTitle>
      {[
        ["BIG NEWS", "Bebas Neue", 160],
        ["Elegant Title", "Playfair Display", 100],
        ["hello there!", "Pacifico", 100],
        ["Handwritten note", "Caveat", 100],
        ["Modern Bold", "Space Grotesk", 100],
        ["GAME ON!", "Bangers", 130],
        ["Neon Nights", "Monoton", 90],
        ["Sweet & Fun", "Fredoka", 100],
        ["Retro Vibes", "Shrikhand", 100],
        ["With love,", "Great Vibes", 120],
        ["MARKER", "Permanent Marker", 100],
        ["Spooky", "Creepster", 110],
        ["PLAYER 1", "Press Start 2P", 60],
        ["Bubble Pop", "Rubik Bubbles", 100],
        ["chalk talk", "Amatic SC", 120],
      ].map(([t, f, s]) => (
        <button
          key={t as string}
          onClick={() => add(t as string, s as number, "normal", f as string)}
          className="w-full rounded-lg border border-[#e7e5ef] px-4 py-3 text-center text-2xl hover:border-[#7c5cff]"
          style={{ fontFamily: f as string }}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

function UploadsPanel() {
  const [items, setItems] = useState<UploadItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const refresh = () => listUploads().then(setItems).catch((e) => setErr(e.message));
  useEffect(() => {
    refresh();
    window.addEventListener("lumen-uploads-changed", refresh);
    return () => window.removeEventListener("lumen-uploads-changed", refresh);
  }, []);
  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setErr("");
    try {
      for (const f of Array.from(files)) {
        if (!f.type.startsWith("image/")) continue;
        const item = await uploadImage(f, f.name);
        const { w, h } = await imageSize(item.url);
        addImageToPage(item.url, w, h);
      }
      await refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <PanelTitle>Uploads</PanelTitle>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />
      <button
        onClick={() => input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          onFiles(e.dataTransfer.files);
        }}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#7c5cff] px-4 py-3 text-sm font-semibold text-white hover:bg-[#6a4cf0]"
      >
        {busy ? <Loader2 className="animate-spin" size={18} /> : <Upload size={18} />} Upload images
      </button>
      <p className="mt-2 text-center text-[11px] text-[#8a86a0]">or drop files here</p>
      {err && <p className="mt-2 text-xs text-red-600">{err}</p>}
      <div className="mt-4 grid grid-cols-2 gap-2">
        {items.map((it) => (
          <div key={it.id} className="group relative">
            <button
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData("text/lumen-image", it.url);
                e.dataTransfer.effectAllowed = "copy";
              }}
              title="Click to add, or drag onto the page or into a frame"
              onClick={async () => {
                const { w, h } = await imageSize(it.url);
                addImageToPage(it.url, w, h);
              }}
              className="block w-full overflow-hidden rounded-lg bg-[#f4f3f8]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={it.url} alt={it.name} className="aspect-square w-full object-cover" />
            </button>
            <button
              onClick={async () => {
                await deleteUpload(it.id);
                refresh();
              }}
              className="absolute right-1 top-1 hidden rounded bg-white/90 p-1 text-red-600 group-hover:block"
              title="Delete upload"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
      {!items.length && <p className="mt-6 text-center text-xs text-[#8a86a0]">Your uploaded images will show up here.</p>}
    </div>
  );
}

function AIPanel() {
  return (
    <div className="space-y-6">
      <div>
        <PanelTitle>Background Remover</PanelTitle>
        <BgRemoverTool
          onAdd={(url, w, h) => {
            const d = useEditor.getState().pageDesign()!;
            const k = Math.min(1, (d.width * 0.7) / w, (d.height * 0.7) / h);
            useEditor.getState().addElement(makeImage(url, w, h, centerBox(Math.round(w * k), Math.round(h * k))));
          }}
        />
      </div>
      <UpscaleTool />
      <ImageGenTool />
      <CopyTool />
    </div>
  );
}

function UpscaleTool() {
  const [scale, setScale] = useState<Scale>("4k");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<{ url: string; w: number; h: number; method: string } | null>(null);
  const [srcInfo, setSrcInfo] = useState("");
  const [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const run = async (file: File) => {
    setBusy(true);
    setProgress(0);
    setResult(null);
    setErr("");
    try {
      if (!file.type.startsWith("image/")) throw new Error("Please choose an image file (PNG, JPG or WebP).");
      const src = URL.createObjectURL(file);
      const { w, h } = await imageSize(src);
      setSrcInfo(`${w}×${h}`);
      const r = await upscaleImage(src, scale, setProgress);
      setResult({ url: URL.createObjectURL(r.blob), w: r.width, h: r.height, method: r.method });
      // Put the result straight onto the page (not into Uploads)
      const item = await uploadImage(r.blob, `upscaled-${scale}.png`, { listed: false });
      addImageToPage(item.url, r.width, r.height);
      toast(`Enhanced to ${r.width} × ${r.height} and added to your page.`);
    } catch (e) {
      setErr((e as Error).message || "Upscaling failed.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section>
      <PanelTitle>AI Image Upscaler</PanelTitle>
      <p className="mb-3 text-xs text-[#6b6785]">
        Make photos clearer, not just bigger. A Real-ESRGAN model restores edges, texture and text, up to 4K (3840 px on the long side). Runs in the cloud, so it is quick on any computer. If you are offline it runs on your device instead. Tip: select an image on the canvas and press Enhance 4K to do it in place.
      </p>
      <div className="mb-3 flex gap-2">
        {([2, 4, "4k"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setScale(s)}
            className={`flex-1 rounded-lg border py-2 text-sm font-semibold ${scale === s ? "border-[#7c5cff] bg-[#f1edff] text-[#5b3ff0]" : "border-[#e7e5ef]"}`}
          >
            {s === "4k" ? "4K" : `${s}×`}
          </button>
        ))}
      </div>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && run(e.target.files[0])} />
      <button
        disabled={busy}
        onClick={() => input.current?.click()}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#7c5cff] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#6a4cf0] disabled:opacity-60"
      >
        {busy ? <Loader2 className="animate-spin" size={16} /> : <Wand2 size={16} />}
        {busy ? (progress > 0 ? `Enhancing… ${Math.round(progress * 100)}%` : "Preparing…") : "Choose image to enhance"}
      </button>
      {err && <p className="mt-2 rounded-md bg-red-50 p-2 text-xs text-red-600">{err}</p>}
      {result && (
        <div className="mt-3 rounded-lg border border-[#e7e5ef] p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={result.url} alt="Upscaled" className="w-full rounded" />
          <p className="mt-2 text-[11px] text-[#6b6785]">
            {srcInfo} → {result.w}×{result.h} (AI enhanced {result.method === "cloud" ? "in the cloud" : "on this device"})
          </p>
          <div className="mt-2 flex gap-2">
            <button onClick={() => downloadUrl(result.url, `upscaled-${scale}.png`)} className="flex-1 rounded-md bg-[#1d1b33] py-1.5 text-xs font-semibold text-white">
              Download
            </button>
            <span className="flex flex-1 items-center justify-center gap-1 rounded-md bg-[#f1edff] py-1.5 text-xs font-semibold text-[#5b3ff0]">
              <Check size={13} /> Added to page
            </span>
          </div>
        </div>
      )}
    </section>
  );
}

function ImageGenTool() {
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [secs, setSecs] = useState(0);
  const [err, setErr] = useState("");
  const [shape, setShape] = useState<"page" | "square">("page");
  const gen = async () => {
    if (!prompt.trim()) return;
    setBusy(true);
    setErr("");
    setSecs(0);
    const t0 = Date.now();
    const timer = setInterval(() => setSecs(Math.round((Date.now() - t0) / 1000)), 1000);
    try {
      const d = useEditor.getState().pageDesign()!;
      const ratio = shape === "square" ? 1 : d.width / d.height;
      const w = ratio >= 1 ? 1024 : Math.round(1024 * ratio);
      const h = ratio >= 1 ? Math.round(1024 / ratio) : 1024;
      const res = await fetch(`/api/ai/image?prompt=${encodeURIComponent(prompt)}&width=${w}&height=${h}&seed=${Math.floor(Math.random() * 1e6)}`, {
        signal: AbortSignal.timeout(150_000),
      });
      if (!res.ok || !(res.headers.get("content-type") ?? "").startsWith("image/")) {
        const body = await res.text();
        let msg = body;
        try {
          msg = JSON.parse(body).error ?? body;
        } catch {}
        throw new Error(msg || `Image service error (${res.status})`);
      }
      const blob = await res.blob();
      const item = await uploadImage(blob, `ai-${nanoid(5)}.jpg`);
      const size = await imageSize(item.url);
      addImageToPage(item.url, size.w, size.h);
      const src = res.headers.get("x-image-source") ?? "";
      toast(`Image added to your page and to Uploads${src.startsWith("huggingface") ? " (Hugging Face)" : src === "pollinations" ? " (Pollinations)" : ""}.`);
    } catch (e) {
      const ex = e as Error;
      setErr(ex.name === "TimeoutError" || ex.name === "AbortError" ? "That took too long. The free image service may be busy, please try again." : ex.message.includes("Failed to fetch") ? "No connection to the server. Check your internet and try again." : ex.message);
    } finally {
      clearInterval(timer);
      setBusy(false);
    }
  };
  return (
    <section>
      <PanelTitle>AI Image Generator</PanelTitle>
      <textarea
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) gen();
        }}
        placeholder="e.g. watercolor mountains at sunrise, soft pastel colors"
        className="h-20 w-full resize-none rounded-lg border border-[#e7e5ef] p-2 text-sm outline-none focus:border-[#7c5cff]"
      />
      <div className="mt-2 grid grid-cols-2 gap-2">
        {(["page", "square"] as const).map((s) => (
          <button key={s} onClick={() => setShape(s)} className={`rounded-md border py-1 text-xs ${shape === s ? "border-[#7c5cff] bg-[#f1edff] text-[#5b3ff0]" : "border-[#e7e5ef]"}`}>
            {s === "page" ? "Page shape" : "Square"}
          </button>
        ))}
      </div>
      <button
        disabled={busy || !prompt.trim()}
        onClick={gen}
        className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[#1d1b33] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
      >
        {busy ? <Loader2 className="animate-spin" size={16} /> : <ImagePlus size={16} />} {busy ? `Generating… ${secs}s` : "Generate image"}
      </button>
      {err && <p className="mt-2 rounded-md bg-red-50 p-2 text-xs text-red-600">{err}</p>}
      <p className="mt-1 text-[11px] text-[#8a86a0]">Uses Hugging Face FLUX when a token is set up, otherwise the free Pollinations service. Usually 5 to 30 seconds.</p>
    </section>
  );
}

function CopyTool() {
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [opts, setOpts] = useState<string[]>([]);
  const [err, setErr] = useState("");
  const go = async () => {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/ai/text", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error);
      setOpts(j.options);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section>
      <PanelTitle>AI Copywriter</PanelTitle>
      <input
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && go()}
        placeholder="e.g. headline for a coffee shop opening"
        className="w-full rounded-lg border border-[#e7e5ef] p-2 text-sm outline-none focus:border-[#7c5cff]"
      />
      <button
        disabled={busy || !prompt.trim()}
        onClick={go}
        className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[#1d1b33] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
      >
        {busy ? <Loader2 className="animate-spin" size={16} /> : <Sparkles size={16} />} Write headlines
      </button>
      {err && <p className="mt-2 text-xs text-red-600">{err}</p>}
      <div className="mt-2 space-y-1.5">
        {opts.map((o) => (
          <button
            key={o}
            onClick={() => {
              const d = useEditor.getState().pageDesign()!;
              const w = Math.round(d.width * 0.8);
              useEditor.getState().addElement(makeText({ text: o, fontSize: Math.round(d.width / 16), fontStyle: "bold", fontFamily: "Poppins", width: w, x: (d.width - w) / 2, y: d.height * 0.4, align: "center" }));
            }}
            className="w-full rounded-md border border-[#e7e5ef] px-3 py-2 text-left text-sm hover:border-[#7c5cff]"
          >
            {o}
          </button>
        ))}
      </div>
    </section>
  );
}

function LayerThumb({ e }: { e: DesignElement }) {
  const box = "flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[#e7e5ef] bg-[repeating-conic-gradient(#f1f0f6_0_25%,#fff_0_50%)] bg-[length:8px_8px]";
  if (e.type === "image")
    // eslint-disable-next-line @next/next/no-img-element
    return <span className={box}><img src={(e as { src: string }).src} alt="" className="h-full w-full object-cover" /></span>;
  if (e.type === "text") {
    const t = e as { fontFamily: string; fill: string };
    const hex = /^#([0-9a-f]{6})$/i.exec(t.fill)?.[1];
    const light = hex ? (parseInt(hex.slice(0, 2), 16) * 299 + parseInt(hex.slice(2, 4), 16) * 587 + parseInt(hex.slice(4, 6), 16) * 114) / 1000 > 200 : false;
    return <span className={box} style={{ background: light ? "#2a2740" : "#fff" }}><span style={{ fontFamily: t.fontFamily, color: t.fill }} className="text-[15px] font-bold">T</span></span>;
  }
  const color = (e as { fill?: string; color?: string }).fill ?? (e as { color?: string }).color;
  if (color && color !== "transparent")
    return (
      <span className={box}>
        <span className={`h-5 w-5 ${e.type === "circle" ? "rounded-full" : "rounded"}`} style={{ background: color }} />
      </span>
    );
  return <span className={`${box} text-[10px] font-semibold uppercase text-[#8a86a0]`}>{e.type.slice(0, 3)}</span>;
}

function LayersPanel() {
  const page = useActivePage()!;
  const selectedIds = useEditor((s) => s.selectedIds);
  const { select, updateElement, reorderSelected, moveLayerTo, updatePage, setHover, sendAboveBackground } = useEditor.getState();
  const hoverId = useEditor((s) => s.hoverId);
  const design = useEditor((s) => s.design)!;
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<{ id: string; after: boolean } | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const label = (e: DesignElement) => {
    if (e.name) return e.name;
    if (e.type === "text") return (e as { text: string }).text.replace(/\s+/g, " ").slice(0, 28) || "Text";
    const k = e.type === "path" ? (e as ShapeElement).kind || "shape" : e.type;
    return k[0].toUpperCase() + k.slice(1);
  };
  const list = [...page.elements].reverse(); // top of the stack first
  const click = (ev: React.MouseEvent, id: string) => {
    if (ev.shiftKey && selectedIds.length) {
      const ids = list.map((x) => x.id);
      const a = ids.indexOf(selectedIds[selectedIds.length - 1]);
      const b = ids.indexOf(id);
      select(ids.slice(Math.min(a, b), Math.max(a, b) + 1));
    } else if (ev.ctrlKey || ev.metaKey) {
      select(selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id]);
    } else select([id]);
  };
  const drop = () => {
    if (drag && over && drag !== over.id) {
      const els = page.elements.filter((x) => x.id !== drag);
      const at = els.findIndex((x) => x.id === over.id);
      // "after" in the list (below it on screen) means lower in the stack
      moveLayerTo(drag, over.after ? at : at + 1);
    }
    setDrag(null);
    setOver(null);
  };
  const hasSel = selectedIds.length > 0;
  const iconBtn = "rounded p-1 text-[#8a86a0] hover:bg-white hover:text-[#1d1b33] disabled:opacity-30";
  return (
    <div>
      <PanelTitle>Layers</PanelTitle>
      <div className="mb-2 grid grid-cols-2 gap-1.5">
        {([
          ["top", "Bring to front", "Bring to front (Ctrl+Shift+])", ChevronsUp],
          ["up", "Forward", "Bring forward (Ctrl+])", ChevronUp],
          ["down", "Backward", "Send backward (Ctrl+[)", ChevronDown],
          ["bottom", "To very back", "Send behind everything, including the background (Ctrl+Shift+[)", ChevronsDown],
        ] as const).map(([dir, text, tip, Icon]) => (
          <button
            key={dir}
            title={tip}
            disabled={!hasSel}
            onClick={() => reorderSelected(dir)}
            className="flex items-center justify-center gap-1.5 rounded-md border border-[#e7e5ef] py-1.5 text-xs font-medium text-[#4a4662] hover:border-[#7c5cff] hover:text-[#5b3ff0] disabled:opacity-40"
          >
            <Icon size={15} /> {text}
          </button>
        ))}
      </div>
      <button
        title="Send to the back but keep it above the full-page background picture"
        disabled={!hasSel}
        onClick={() => sendAboveBackground()}
        className="mb-3 flex w-full items-center justify-center gap-1.5 rounded-md bg-[#7c5cff] py-2 text-xs font-semibold text-white hover:bg-[#6a49f0] disabled:opacity-40"
      >
        <ChevronsDown size={15} /> Send to back (above background)
      </button>
      {!page.elements.length && <p className="text-xs text-[#8a86a0]">Nothing on the page yet.</p>}
      <ul className="space-y-0.5" onDragOver={(ev) => drag && ev.preventDefault()} onDrop={drop}>
        {list.map((e) => {
          const sel = selectedIds.includes(e.id);
          const line = over?.id === e.id && drag !== e.id ? (over.after ? "shadow-[inset_0_-2px_0_#7c5cff]" : "shadow-[inset_0_2px_0_#7c5cff]") : "";
          return (
            <li
              key={e.id}
              draggable={renaming !== e.id}
              onDragStart={(ev) => {
                setDrag(e.id);
                ev.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(ev) => {
                if (!drag) return;
                ev.preventDefault();
                const r = ev.currentTarget.getBoundingClientRect();
                setOver({ id: e.id, after: ev.clientY > r.top + r.height / 2 });
              }}
              onDragEnd={() => {
                setDrag(null);
                setOver(null);
              }}
              onClick={(ev) => click(ev, e.id)}
              onMouseEnter={() => setHover(e.id)}
              onMouseLeave={() => setHover(null)}
              onDoubleClick={() => setRenaming(e.id)}
              className={`group flex cursor-grab items-center gap-2 rounded-lg px-1.5 py-1 text-sm active:cursor-grabbing ${line} ${drag === e.id ? "opacity-40" : ""} ${
                sel ? "bg-[#f1edff] text-[#4b32d4]" : hoverId === e.id ? "bg-[#f4f3f8] ring-1 ring-[#7c5cff]/50" : "hover:bg-[#f4f3f8]"
              } ${e.hidden ? "opacity-50" : ""}`}
            >
              <LayerThumb e={e} />
              {renaming === e.id ? (
                <input
                  autoFocus
                  defaultValue={label(e)}
                  onClick={(ev) => ev.stopPropagation()}
                  onBlur={(ev) => {
                    updateElement(e.id, { name: ev.target.value.trim() || undefined });
                    setRenaming(null);
                  }}
                  onKeyDown={(ev) => {
                    if (ev.key === "Enter") (ev.target as HTMLInputElement).blur();
                    if (ev.key === "Escape") setRenaming(null);
                  }}
                  className="min-w-0 flex-1 rounded border border-[#7c5cff] bg-white px-1.5 py-0.5 text-sm outline-none"
                />
              ) : (
                <span className="min-w-0 flex-1" title="Double-click to rename">
                  <span className="block truncate">{label(e)}</span>
                  <span className="block text-[10px] uppercase tracking-wide text-[#8a86a0]">
                    {e.id === page.elements[0]?.id && e.width * e.height >= pageSize(design, page).width * pageSize(design, page).height * 0.8 ? "Background" : e.type === "path" ? "shape" : e.type}
                  </span>
                </span>
              )}
              <span className={`flex items-center ${sel || e.hidden || e.locked ? "" : "opacity-0 group-hover:opacity-100"}`}>
                <button title={e.hidden ? "Show" : "Hide"} onClick={(ev) => (ev.stopPropagation(), updateElement(e.id, { hidden: !e.hidden }))} className={iconBtn}>
                  {e.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
                <button title={e.locked ? "Unlock" : "Lock"} onClick={(ev) => (ev.stopPropagation(), updateElement(e.id, { locked: !e.locked }))} className={iconBtn}>
                  {e.locked ? <Lock size={14} /> : <Unlock size={14} />}
                </button>
                <button
                  title="Delete (Delete)"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    updatePage((d) => ({ ...d, elements: d.elements.filter((x) => x.id !== e.id) }));
                  }}
                  className={`${iconBtn} hover:!text-red-600`}
                >
                  <Trash2 size={14} />
                </button>
              </span>
            </li>
          );
        })}
      </ul>
      {page.elements.length > 0 && (
        <p className="mt-3 text-[11px] leading-relaxed text-[#8a86a0]">
          Drag to reorder. Top of the list is in front. Shift or Ctrl+click to pick several. Double-click a name to rename it.
        </p>
      )}
    </div>
  );
}
