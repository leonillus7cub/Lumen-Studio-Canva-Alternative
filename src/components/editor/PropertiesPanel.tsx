"use client";
import { useEffect, useRef, useState } from "react";
import { usePanels } from "@/lib/panels";
import PanelHandle from "./PanelHandle";
import {
  Bold, Italic, Underline, AlignLeft, AlignCenter, AlignRight, Copy, Trash2, Lock, Unlock, ArrowUpToLine, ArrowDownToLine,
  ChevronUp, ChevronDown, Wand2, Loader2, Strikethrough, Replace, Crop, Eraser, Scan,
} from "lucide-react";
import { elementColor, MIN_SIZE, pageSize, useActivePage, useEditor } from "@/lib/store";
import { SIZE_PRESETS, type ChartElement, type CornerRadius, type DesignElement, type FrameElement, type ImageElement, type ShapeElement, type SvgElement, type TableElement, type TextElement } from "@/lib/types";
import { ChartEditor, TableEditor, DEVICE_FRAMES, FillEditor, FrameZoom, detachFrameImage, useFramePicker } from "./ElementEditors";
import { upscaleImage, type Scale } from "@/lib/upscale";
import { uploadImage } from "@/lib/storage";
import FontPicker from "./FontPicker";
import Floating from "./Floating";
import { BgRemoverPanel, SolidColorPanel } from "./BgRemover";
import { openMagicEraser } from "./MagicEraser";
import { imageSize } from "./helpers";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 text-xs text-[#4a4662]">
      <span className="shrink-0">{label}</span>
      {children}
    </div>
  );
}

function Num({ value, onChange, step = 1, min, max }: { value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number }) {
  return (
    <input
      type="number"
      value={Number.isFinite(value) ? Math.round(value * 100) / 100 : 0}
      step={step}
      min={min}
      max={max}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-20 rounded-md border border-[#e7e5ef] px-2 py-1 text-right text-xs outline-none focus:border-[#7c5cff]"
    />
  );
}

const SWATCHES = [
  "#000000", "#1d1b33", "#4a4662", "#8a86a0", "#d6d3e4", "#ffffff",
  "#ef4444", "#ff5a36", "#ff7a59", "#f59e0b", "#ffd166", "#facc15",
  "#84cc16", "#06d6a0", "#10b981", "#0f766e", "#06b6d4", "#118ab2",
  "#3b82f6", "#4f46e5", "#7c5cff", "#a855f7", "#ec4899", "#ef476f",
];

export function ColorInput({ value, onChange, allowTransparent }: { value: string; onChange: (v: string) => void; allowTransparent?: boolean }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const page = useActivePage();
  const isTransparent = value === "transparent";
  const docColors = Array.from(
    new Set(
      [page?.background, ...(page?.elements ?? []).flatMap((e) => ("fill" in e ? [e.fill] : []).concat("stroke" in e ? [e.stroke] : []))].filter(
        (c): c is string => !!c && c !== "transparent" && c.startsWith("#")
      )
    )
  ).slice(0, 12);
  const pick = (c: string) => {
    useEditor.getState().checkpoint(); // remember the old color first, so Ctrl+Z brings it back
    onChange(c);
  };
  return (
    <div ref={wrapRef} className="relative flex items-center gap-1.5">
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          setOpen(!open);
        }}
        title="Choose color"
        className="h-7 w-9 rounded border border-[#d6d3e4]"
        style={{
          background: isTransparent ? "repeating-conic-gradient(#d6d3e4 0 25%, #fff 0 50%) 50% / 10px 10px" : value,
        }}
      />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => useEditor.getState().checkpoint()}
        className="w-20 rounded-md border border-[#e7e5ef] px-2 py-1 text-xs outline-none focus:border-[#7c5cff]"
      />
      {open && (
        <Floating anchor={wrapRef.current} onClose={() => setOpen(false)} width={240}>
            {docColors.length > 0 && (
              <>
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#8a86a0]">In this design</p>
                <div className="mb-3 grid grid-cols-6 gap-1.5">
                  {docColors.map((c) => (
                    <button key={c} onClick={() => pick(c)} className={`aspect-square rounded-md border ${c === value ? "ring-2 ring-[#7c5cff]" : "border-[#e7e5ef]"}`} style={{ background: c }} title={c} />
                  ))}
                </div>
              </>
            )}
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#8a86a0]">Colors</p>
            <div className="grid grid-cols-6 gap-1.5">
              {SWATCHES.map((c) => (
                <button key={c} onClick={() => pick(c)} className={`aspect-square rounded-md border ${c === value ? "ring-2 ring-[#7c5cff]" : "border-[#e7e5ef]"}`} style={{ background: c }} title={c} />
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-md border border-[#e7e5ef] px-2 py-1.5 text-xs">
                <input
                  type="color"
                  value={isTransparent ? "#ffffff" : value.length === 7 ? value : "#000000"}
                  onChange={(e) => onChange(e.target.value)}
                  onClick={() => useEditor.getState().checkpoint()}
                  className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                />
                Custom
              </label>
              {allowTransparent && (
                <button onClick={() => pick("transparent")} className="rounded-md border border-[#e7e5ef] px-2 py-1.5 text-xs">
                  None
                </button>
              )}
            </div>
        </Floating>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-[#efedf5] px-4 py-3">
      <h4 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-[#8a86a0]">{title}</h4>
      {children}
    </div>
  );
}

const Btn = ({ active, title, onClick, children }: { active?: boolean; title: string; onClick: () => void; children: React.ReactNode }) => (
  <button
    title={title}
    onClick={onClick}
    className={`flex h-7 w-7 items-center justify-center rounded-md ${active ? "bg-[#f1edff] text-[#5b3ff0]" : "text-[#4a4662] hover:bg-[#f4f3f8]"}`}
  >
    {children}
  </button>
);

export default function PropertiesPanel() {
  const page = useActivePage()!;
  const selectedIds = useEditor((s) => s.selectedIds);
  const selected = page.elements.filter((e) => selectedIds.includes(e.id));
  const el = selected.length === 1 ? selected[0] : null;
  const open = usePanels((s) => s.right);
  const setPanels = usePanels((s) => s.set);

  return (
    <div className={`relative h-full shrink-0 transition-[width] duration-200 ease-out ${open ? "w-[290px] max-md:!w-0" : "w-0"}`}>
    <PanelHandle side="right" open={open} label="properties" onClick={() => setPanels({ right: !open })} />
    <aside className={`scroll-thin absolute inset-y-0 right-0 z-40 w-[290px] max-w-[88vw] overflow-y-auto border-l border-[#e7e5ef] bg-white max-md:shadow-2xl ${open ? "" : "invisible"}`}>
      {!selected.length && <PageProps />}
      {selected.length > 1 && <MultiProps count={selected.length} />}
      {el && <ElementProps el={el} />}
    </aside>
    </div>
  );
}

function PageProps() {
  const design = useEditor((s) => s.design)!;
  const page = useActivePage()!;
  const { update, updatePage } = useEditor.getState();
  const size = pageSize(design, page);
  const [w, setW] = useState(size.width);
  const [h, setH] = useState(size.height);
  const [scope, setScope] = useState<"page" | "all">("page");
  // follow the page you are on
  useEffect(() => {
    setW(size.width);
    setH(size.height);
  }, [page.id, size.width, size.height]);
  const applySize = (nw: number, nh: number) =>
    update((d) =>
      scope === "all" || d.pages.length === 1
        ? { ...d, width: nw, height: nh, pages: d.pages.map((pg) => ({ ...pg, width: undefined, height: undefined })) }
        : { ...d, pages: d.pages.map((pg) => (pg.id === page.id ? { ...pg, width: nw, height: nh } : pg)) }
    );
  return (
    <>
      <Section title={`Page ${design.pages.findIndex((p) => p.id === page.id) + 1}`}>
        <Row label="Background">
          <ColorInput value={page.background} onChange={(v) => updatePage((p) => ({ ...p, background: v }), false)} />
        </Row>
        <div className="mt-2 grid grid-cols-8 gap-1">
          {["#ffffff", "#f8fafc", "#fff4e6", "#ecfeff", "#1d1b33", "#2b1055", "#1e3a34", "#111827"].map((c) => (
            <button key={c} onClick={() => updatePage((p) => ({ ...p, background: c }))} className="aspect-square rounded border border-[#e7e5ef]" style={{ background: c }} />
          ))}
        </div>
      </Section>
      <Section title="Resize">
        {design.pages.length > 1 && (
          <div className="mb-2 grid grid-cols-2 gap-1">
            {([["page", "This page"], ["all", "All pages"]] as const).map(([k, label]) => (
              <button key={k} onClick={() => setScope(k)} className={`rounded-md border py-1 text-xs ${scope === k ? "border-[#7c5cff] bg-[#f1edff] text-[#5b3ff0]" : "border-[#e7e5ef]"}`}>
                {label}
              </button>
            ))}
          </div>
        )}
        <Row label="Width">
          <Num value={w} onChange={setW} min={50} />
        </Row>
        <Row label="Height">
          <Num value={h} onChange={setH} min={50} />
        </Row>
        <button
          onClick={() => applySize(Math.max(50, w), Math.max(50, h))}
          className="mt-2 w-full rounded-md bg-[#1d1b33] py-1.5 text-xs font-semibold text-white"
        >
          Apply size
        </button>
        <div className="mt-3 space-y-1">
          {SIZE_PRESETS.map((p) => (
            <button
              key={p.label}
              onClick={() => {
                setW(p.width);
                setH(p.height);
                applySize(p.width, p.height);
              }}
              className="flex w-full justify-between rounded px-2 py-1 text-xs hover:bg-[#f4f3f8]"
            >
              <span>{p.label}</span>
              <span className="text-[#8a86a0]">
                {p.width}×{p.height}
              </span>
            </button>
          ))}
        </div>
      </Section>
      <QuickKeys />
    </>
  );
}

const ADD_KEYS: [string, string][] = [
  ["T", "Text"], ["R", "Rectangle"], ["O", "Circle"], ["L", "Line"], ["A", "Arrow"],
  ["S", "Star"], ["P", "Polygon"], ["H", "Heart"], ["V", "Select"],
];
const EDIT_KEYS: [string[], string][] = [
  [["Delete"], "Remove"],
  [["Ctrl", "Z"], "Undo"],
  [["Ctrl", "Shift", "Z"], "Redo"],
  [["Ctrl", "D"], "Duplicate"],
  [["Ctrl", "G"], "Group"],
  [["Ctrl", "Shift", "G"], "Ungroup"],
  [["Ctrl", "]"], "Bring forward"],
  [["Ctrl", "["], "Send backward"],
  [["Ctrl", "Shift", "]"], "Bring to front"],
  [["Ctrl", "Shift", "["], "Send to back"],
  [["Ctrl", "C"], "Copy"],
  [["Ctrl", "V"], "Paste"],
  [["Ctrl", "+ / −"], "Zoom in / out"],
  [["Ctrl", "Scroll"], "Zoom"],
  [["Ctrl", "0"], "Fit to screen"],
  [["Ctrl", "\\"], "Hide / show panels"],
  [["Arrows"], "Nudge"],
  [["Shift", "Click"], "Select more"],
  [["Double-click"], "Edit text"],
  [["Right-click"], "More actions"],
];

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-[#d6d3e4] bg-[#f8f7fc] px-1.5 font-sans text-[10.5px] font-semibold text-[#2b2840] shadow-[0_1px_0_#d6d3e4]">{children}</kbd>;
}

/** Keyboard shortcuts, laid out as a readable list. On a Mac, Ctrl means ⌘. */
function QuickKeys() {
  return (
    <div className="px-4 py-3 text-[12px] text-[#4a4662]">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#8a86a0]">Quick keys</p>
      <p className="mb-1.5 text-[11px] text-[#8a86a0]">Add</p>
      <div className="mb-3 grid grid-cols-2 gap-x-3 gap-y-1.5">
        {ADD_KEYS.map(([k, label]) => (
          <span key={k} className="flex items-center gap-1.5">
            <Kbd>{k}</Kbd>
            <span className="truncate">{label}</span>
          </span>
        ))}
      </div>
      <p className="mb-1.5 text-[11px] text-[#8a86a0]">Edit</p>
      <ul className="space-y-1.5">
        {EDIT_KEYS.map(([keys, label]) => (
          <li key={label + keys.join()} className="flex items-center justify-between gap-2">
            <span>{label}</span>
            <span className="flex shrink-0 items-center gap-0.5">
              {keys.map((k, i) => (
                <span key={k} className="flex items-center gap-0.5">
                  {i > 0 && <span className="text-[10px] text-[#8a86a0]">+</span>}
                  <Kbd>{k}</Kbd>
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[10.5px] text-[#8a86a0]">On a Mac, use ⌘ instead of Ctrl.</p>
    </div>
  );
}

const isShape = (e: DesignElement) => ["rect", "circle", "triangle", "star", "path", "line", "arrow"].includes(e.type);
const shapeKind = (e: ShapeElement) => (e.type === "path" ? e.kind : e.type);

function MultiProps({ count }: { count: number }) {
  const { duplicateSelected, removeSelected, updatePage, selectedIds, groupSelected, ungroupSelected, recolorSelected } = useEditor.getState();
  const selected = useActivePage()!.elements.filter((e) => selectedIds.includes(e.id));
  // All text, or all shapes: show that editor, and every change applies to the whole selection.
  const texts = selected.every((e) => e.type === "text");
  const shapes = selected.every(isShape);
  // A closed shape speaks for the selection, so Fill stays available when lines are picked too.
  const lead = selected.find((e) => e.type !== "line" && e.type !== "arrow") ?? selected[0];
  const color = texts || shapes ? null : selected.map(elementColor).find((c) => c !== null);
  const grouped = selected.some((e) => e.groupId);
  const oneGroup = !!selected[0]?.groupId && selected.every((e) => e.groupId === selected[0].groupId);
  const align = (mode: "left" | "centerH" | "right" | "top" | "middle" | "bottom") =>
    updatePage((d) => {
      const sel = d.elements.filter((e) => selectedIds.includes(e.id));
      const minX = Math.min(...sel.map((e) => e.x));
      const maxX = Math.max(...sel.map((e) => e.x + e.width));
      const minY = Math.min(...sel.map((e) => e.y));
      const maxY = Math.max(...sel.map((e) => e.y + e.height));
      return {
        ...d,
        elements: d.elements.map((e) => {
          if (!selectedIds.includes(e.id)) return e;
          switch (mode) {
            case "left": return { ...e, x: minX };
            case "right": return { ...e, x: maxX - e.width };
            case "centerH": return { ...e, x: (minX + maxX) / 2 - e.width / 2 };
            case "top": return { ...e, y: minY };
            case "bottom": return { ...e, y: maxY - e.height };
            case "middle": return { ...e, y: (minY + maxY) / 2 - e.height / 2 };
          }
        }),
      };
    });
  return (
    <>
    {texts && <TextProps el={lead as TextElement} many />}
    {shapes && <ShapeProps el={lead as ShapeElement} mixed={selected.some((e) => shapeKind(e as ShapeElement) !== shapeKind(lead as ShapeElement))} />}
    <Section title={`${count} elements selected`}>
      {color != null && (
        <Row label="Color">
          <ColorInput value={color} onChange={(v) => recolorSelected(v, false)} />
        </Row>
      )}
      <div className="mb-3 flex gap-2">
        {!oneGroup && <button title="Ctrl+G" onClick={groupSelected} className="flex-1 rounded-md border border-[#e7e5ef] py-1.5 text-xs">Group</button>}
        {grouped && <button title="Ctrl+Shift+G" onClick={ungroupSelected} className="flex-1 rounded-md border border-[#e7e5ef] py-1.5 text-xs">Ungroup</button>}
      </div>
      <div className="grid grid-cols-3 gap-1.5 text-xs">
        {(["left", "centerH", "right", "top", "middle", "bottom"] as const).map((m) => (
          <button key={m} onClick={() => align(m)} className="rounded-md border border-[#e7e5ef] py-1.5 capitalize hover:border-[#7c5cff]">
            {m === "centerH" ? "Center" : m}
          </button>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <button onClick={duplicateSelected} className="flex-1 rounded-md border border-[#e7e5ef] py-1.5 text-xs">Duplicate</button>
        <button onClick={removeSelected} className="flex-1 rounded-md border border-red-200 py-1.5 text-xs text-red-600">Delete</button>
      </div>
    </Section>
    </>
  );
}

function ElementProps({ el }: { el: DesignElement }) {
  const { updateElement, duplicateSelected, removeSelected, reorder } = useEditor.getState();
  const set = (patch: Partial<DesignElement>, commit = true) => updateElement(el.id, patch, commit);
  return (
    <>
      <div className="flex items-center justify-between border-b border-[#efedf5] px-3 py-2">
        <span className="pl-1 text-sm font-semibold capitalize text-[#2b2840]">{el.type === "path" ? (el as ShapeElement).kind : el.type === "frame" ? `${(el as FrameElement).kind} frame` : el.type === "svg" ? el.name ?? "Graphic" : el.type}</span>
        <div className="flex">
          <Btn title="Bring forward" onClick={() => reorder(el.id, "up")}><ChevronUp size={16} /></Btn>
          <Btn title="Send backward" onClick={() => reorder(el.id, "down")}><ChevronDown size={16} /></Btn>
          <Btn title="Bring to front" onClick={() => reorder(el.id, "top")}><ArrowUpToLine size={16} /></Btn>
          <Btn title="Send to back" onClick={() => reorder(el.id, "bottom")}><ArrowDownToLine size={16} /></Btn>
          <Btn title={el.locked ? "Unlock" : "Lock"} onClick={() => set({ locked: !el.locked })}>{el.locked ? <Lock size={16} /> : <Unlock size={16} />}</Btn>
          <Btn title="Duplicate" onClick={duplicateSelected}><Copy size={16} /></Btn>
          <Btn title="Delete" onClick={removeSelected}><Trash2 size={16} /></Btn>
        </div>
      </div>

      {el.type === "text" && <TextProps el={el as TextElement} />}
      {isShape(el) && <ShapeProps el={el as ShapeElement} />}
      {el.type === "image" && <ImageProps el={el as ImageElement} />}
      {el.type === "frame" && <FrameProps el={el as FrameElement} />}
      {el.type === "svg" && (el as SvgElement).parts.some((p) => p.fill === "currentColor" || p.stroke === "currentColor") && (
        <Section title="Graphic">
          <Row label="Color">
            <ColorInput value={(el as SvgElement).color} onChange={(v) => set({ color: v } as Partial<SvgElement>, false)} />
          </Row>
        </Section>
      )}
      {el.type === "chart" && (
        <Section title="Chart">
          <ChartEditor el={el as ChartElement} />
        </Section>
      )}
      {el.type === "table" && (
        <Section title="Table">
          <TableEditor el={el as TableElement} />
        </Section>
      )}

      <Section title="Position & size">
        <div className="grid grid-cols-2 gap-x-3">
          <Row label="X"><Num value={el.x} onChange={(v) => set({ x: v })} /></Row>
          <Row label="Y"><Num value={el.y} onChange={(v) => set({ y: v })} /></Row>
          <Row label="W"><Num value={el.width} onChange={(v) => set({ width: Math.max(MIN_SIZE, v) })} /></Row>
          {el.type !== "line" && el.type !== "arrow" && el.type !== "text" && (
            <Row label="H"><Num value={el.height} onChange={(v) => set({ height: Math.max(MIN_SIZE, v) })} /></Row>
          )}
          <Row label="Rotate"><Num value={el.rotation} onChange={(v) => set({ rotation: v })} /></Row>
        </div>
        <Row label={`Transparency ${Math.round((1 - el.opacity) * 100)}%`}>
          <input type="range" min={0} max={1} step={0.01} value={el.opacity} onChange={(e) => set({ opacity: Number(e.target.value) }, false)} onMouseUp={() => useEditor.getState().checkpoint()} className="w-28 accent-[#7c5cff]" />
        </Row>
      </Section>
    </>
  );
}

function TextProps({ el, many }: { el: TextElement; many?: boolean }) {
  const set = (patch: Partial<TextElement>, commit = true) => useEditor.getState().updateElement(el.id, patch, commit);
  const bold = el.fontStyle.includes("bold");
  const italic = el.fontStyle.includes("italic");
  const style = (b: boolean, i: boolean) => [b && "bold", i && "italic"].filter(Boolean).join(" ") || "normal";
  return (
    <Section title="Text">
      {!many && (
        <textarea
          value={el.text}
          onChange={(e) => set({ text: e.target.value }, false)}
          onBlur={() => useEditor.getState().checkpoint()}
          className="mb-2 h-16 w-full resize-none rounded-md border border-[#e7e5ef] p-2 text-sm outline-none focus:border-[#7c5cff]"
        />
      )}
      <div className="flex gap-2">
        <FontPicker value={el.fontFamily} onChange={(f) => set({ fontFamily: f })} className="min-w-0 flex-1" />
        <Num value={el.fontSize} onChange={(v) => set({ fontSize: Math.max(4, v) })} min={4} />
      </div>
      <div className="mt-2 flex items-center gap-0.5">
        <Btn title="Bold" active={bold} onClick={() => set({ fontStyle: style(!bold, italic) })}><Bold size={16} /></Btn>
        <Btn title="Italic" active={italic} onClick={() => set({ fontStyle: style(bold, !italic) })}><Italic size={16} /></Btn>
        <Btn title="Underline" active={el.textDecoration === "underline"} onClick={() => set({ textDecoration: el.textDecoration === "underline" ? "" : "underline" })}><Underline size={16} /></Btn>
        <Btn title="Strikethrough" active={el.textDecoration === "line-through"} onClick={() => set({ textDecoration: el.textDecoration === "line-through" ? "" : "line-through" })}><Strikethrough size={16} /></Btn>
        <span className="mx-1 h-5 w-px bg-[#e7e5ef]" />
        <Btn title="Align left" active={el.align === "left"} onClick={() => set({ align: "left" })}><AlignLeft size={16} /></Btn>
        <Btn title="Align center" active={el.align === "center"} onClick={() => set({ align: "center" })}><AlignCenter size={16} /></Btn>
        <Btn title="Align right" active={el.align === "right"} onClick={() => set({ align: "right" })}><AlignRight size={16} /></Btn>
      </div>
      <Row label="Color"><ColorInput value={el.fill} onChange={(v) => set({ fill: v }, false)} /></Row>
      <Row label="Line height"><Num value={el.lineHeight} step={0.05} onChange={(v) => set({ lineHeight: v })} /></Row>
      <Row label="Letter spacing"><Num value={el.letterSpacing} onChange={(v) => set({ letterSpacing: v })} /></Row>
    </Section>
  );
}

const CORNERS = ["Top left", "Top right", "Bottom left", "Bottom right"];
/** Konva's order is clockwise from top-left; the inputs are laid out as they sit on the box. */
const CORNER_INDEX = [0, 1, 3, 2];

function CornerRadiusControl({ value, width, height, onChange }: { value?: CornerRadius; width: number; height: number; onChange: (v: CornerRadius, commit?: boolean) => void }) {
  const separate = Array.isArray(value);
  const corners = Array.isArray(value) ? value : Array<number>(4).fill(value ?? 0);
  return (
    <>
      <Row label="Corner radius">
        <div className="flex items-center gap-1">
          {!separate && <Num value={corners[0]} min={0} onChange={(v) => onChange(Math.max(0, v))} />}
          <Btn title={separate ? "Use one radius for all corners" : "Set each corner separately"} active={separate} onClick={() => onChange(separate ? corners[0] : corners)}>
            <Scan size={15} />
          </Btn>
        </div>
      </Row>
      {!separate && (
        <input
          type="range"
          aria-label="Corner radius for all corners"
          min={0}
          max={Math.round(Math.min(width, height) / 2)}
          value={corners[0]}
          onPointerDown={() => useEditor.getState().checkpoint()}
          onChange={(e) => onChange(Number(e.target.value), false)}
          className="mb-1 w-full accent-[#7c5cff]"
        />
      )}
      {separate && (
        <div className="grid grid-cols-2 gap-x-3">
          {CORNERS.map((name, i) => (
            <label key={name} className="py-1 text-[11px] text-[#6b6785]">
              <span className="mb-0.5 block">{name}</span>
              <Num value={corners[CORNER_INDEX[i]]} min={0} onChange={(v) => onChange(corners.map((c, k) => (k === CORNER_INDEX[i] ? Math.max(0, v) : c)))} />
            </label>
          ))}
        </div>
      )}
    </>
  );
}

function ShapeProps({ el, mixed }: { el: ShapeElement; mixed?: boolean }) {
  const set = (patch: Partial<ShapeElement>, commit = true) => useEditor.getState().updateElement(el.id, patch, commit);
  const isLine = el.type === "line" || el.type === "arrow";
  const kind = mixed ? undefined : shapeKind(el);
  const isStar = kind === "star";
  return (
    <Section title={isLine ? "Line" : "Shape"}>
      {!isLine && (
        <div className="mb-2">
          <span className="mb-1 block text-xs text-[#6b6785]">Fill</span>
          <FillEditor el={el} />
        </div>
      )}
      <Row label={isLine ? "Color" : "Border"}>
        <ColorInput value={el.stroke} onChange={(v) => set({ stroke: v }, false)} />
      </Row>
      <Row label={isLine ? "Thickness" : "Border width"}>
        <div className="flex items-center gap-2">
          <input
            type="range"
            min={0}
            max={60}
            value={el.strokeWidth}
            onChange={(e) => set({ strokeWidth: Number(e.target.value) }, false)}
            onMouseUp={() => useEditor.getState().checkpoint()}
            className="w-20 accent-[#7c5cff]"
          />
          <Num value={el.strokeWidth} min={0} onChange={(v) => set({ strokeWidth: Math.max(0, v) })} />
        </div>
      </Row>
      <Row label="Border style">
        <div className="flex gap-1">
          {[false, true].map((d) => (
            <button
              key={String(d)}
              onClick={() => set({ dash: d, strokeWidth: !isLine && d && !el.strokeWidth ? 6 : el.strokeWidth })}
              className={`rounded-md border px-2.5 py-1 text-[11px] ${!!el.dash === d ? "border-[#7c5cff] bg-[#f1edff] text-[#5b3ff0]" : "border-[#e7e5ef]"}`}
            >
              {d ? "Dashed" : "Solid"}
            </button>
          ))}
        </div>
      </Row>
      {kind === "arrow" && (
        <Row label="Arrow heads">
          <div className="flex gap-1">
            {[false, true].map((b) => (
              <button
                key={String(b)}
                onClick={() => set({ arrowStart: b })}
                className={`rounded-md border px-2.5 py-1 text-[11px] ${!!el.arrowStart === b ? "border-[#7c5cff] bg-[#f1edff] text-[#5b3ff0]" : "border-[#e7e5ef]"}`}
              >
                {b ? "Both ends" : "One end"}
              </button>
            ))}
          </div>
        </Row>
      )}
      {kind === "rect" && <CornerRadiusControl value={el.cornerRadius} width={el.width} height={el.height} onChange={(r, commit) => set({ cornerRadius: r }, commit)} />}
      {kind === "polygon" && (
        <Row label="Sides">
          <Num value={el.sides ?? 6} min={3} max={24} onChange={(v) => set({ sides: Math.min(24, Math.max(3, Math.round(v))) })} />
        </Row>
      )}
      {isStar && (
        <>
          <Row label="Points">
            <Num value={el.starPoints ?? 5} min={3} max={40} onChange={(v) => set({ type: "path", kind: "star", starPoints: Math.min(40, Math.max(3, Math.round(v))) })} />
          </Row>
          <Row label="Spikiness">
            <input
              type="range"
              min={0.1}
              max={0.95}
              step={0.01}
              value={1 - (el.innerRatio ?? 0.45) + 0.05}
              onChange={(e) => set({ type: "path", kind: "star", innerRatio: Math.min(0.95, Math.max(0.1, 1.05 - Number(e.target.value))) }, false)}
              onMouseUp={() => useEditor.getState().checkpoint()}
              className="w-28 accent-[#7c5cff]"
            />
          </Row>
        </>
      )}
    </Section>
  );
}

function ImageProps({ el }: { el: ImageElement }) {
  const set = (patch: Partial<ImageElement>, commit = true) => useEditor.getState().updateElement(el.id, patch, commit);
  const f = el.filters ?? { brightness: 0, contrast: 0, blur: 0, grayscale: false };
  const [busy, setBusy] = useState<false | number>(false);
  const [msg, setMsg] = useState("");
  const upscale = async (scale: Scale) => {
    setBusy(0);
    setMsg("");
    try {
      const r = await upscaleImage(el.src, scale, (p) => setBusy(p));
      const item = await uploadImage(r.blob, `upscaled-${scale}.png`, { listed: false });
      let crop = el.crop;
      if (crop) {
        const k = r.width / (await imageSize(el.src)).w;
        crop = { x: crop.x * k, y: crop.y * k, width: crop.width * k, height: crop.height * k };
      }
      set({ src: item.url, crop });
      setMsg(`Enhanced to ${r.width}×${r.height} px.`);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const input = useRef<HTMLInputElement>(null);
  const replace = async (file: File) => {
    const item = await uploadImage(file, file.name);
    const { w, h } = await imageSize(item.url);
    set({ src: item.url, crop: undefined, height: el.width * (h / w) });
  };
  const tool = "flex flex-1 items-center justify-center gap-1.5 rounded-md border border-[#d6d3e4] bg-white py-1.5 text-xs font-semibold hover:border-[#7c5cff]";
  return (
    <>
      <Section title="Image">
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && replace(e.target.files[0])} />
        <div className="flex gap-2">
          <button className={tool} onClick={() => input.current?.click()}><Replace size={14} /> Replace</button>
          <button className={tool} onClick={() => useEditor.getState().setCrop(el.id)}><Crop size={14} /> Crop</button>
          <button className={tool} onClick={() => openMagicEraser(el.id)}><Eraser size={14} /> Eraser</button>
        </div>
      </Section>
      <Section title="Remove background">
        <BgRemoverPanel el={el} />
      </Section>
      <Section title="One solid color">
        <SolidColorPanel el={el} />
      </Section>
      <Section title="AI upscale">
        <p className="mb-2 text-[11px] text-[#6b6785]">Restores real detail with Real-ESRGAN, so photos look sharp, not just bigger. 4K makes the long side 3840 px. Runs in the cloud.</p>
        <div className="flex gap-2">
          {([2, 4, "4k"] as const).map((s) => (
            <button
              key={s}
              disabled={busy !== false}
              onClick={() => upscale(s)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#7c5cff] py-1.5 text-xs font-semibold text-white hover:bg-[#6a4cf0] disabled:opacity-60"
            >
              {busy !== false ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />} {s === "4k" ? "4K" : `${s}×`}
            </button>
          ))}
        </div>
        {busy !== false && <p className="mt-2 text-[11px] text-[#6b6785]">Working… {Math.round(busy * 100)}%</p>}
        {msg && <p className="mt-2 text-[11px] text-[#2b7a4b]">{msg}</p>}
      </Section>
      <Section title="Adjust">
        <Row label="Brightness">
          <input type="range" min={-0.5} max={0.5} step={0.01} value={f.brightness} onChange={(e) => set({ filters: { ...f, brightness: Number(e.target.value) } }, false)} className="w-28 accent-[#7c5cff]" />
        </Row>
        <Row label="Contrast">
          <input type="range" min={-50} max={50} step={1} value={f.contrast} onChange={(e) => set({ filters: { ...f, contrast: Number(e.target.value) } }, false)} className="w-28 accent-[#7c5cff]" />
        </Row>
        <Row label="Blur">
          <input type="range" min={0} max={20} step={1} value={f.blur} onChange={(e) => set({ filters: { ...f, blur: Number(e.target.value) } }, false)} className="w-28 accent-[#7c5cff]" />
        </Row>
        <Row label="Black & white">
          <input type="checkbox" checked={f.grayscale} onChange={(e) => set({ filters: { ...f, grayscale: e.target.checked } })} className="accent-[#7c5cff]" />
        </Row>
        <CornerRadiusControl value={el.cornerRadius} width={el.width} height={el.height} onChange={(r, commit) => set({ cornerRadius: r }, commit)} />
        <button onClick={() => set({ filters: undefined })} className="mt-1 text-[11px] text-[#5b3ff0] hover:underline">Reset adjustments</button>
      </Section>
    </>
  );
}

function FrameProps({ el }: { el: FrameElement }) {
  const st = useEditor.getState();
  const picker = useFramePicker(el);
  const editing = useEditor((s) => s.frameEditId === el.id);
  const device = DEVICE_FRAMES.includes(el.kind);
  const set = (patch: Partial<FrameElement>, commit = false) => st.updateElement(el.id, patch, commit);
  return (
    <Section title="Frame">
      {picker.node}
      <div className="mb-2 flex gap-2">
        <button onClick={picker.pick} className="flex-1 rounded-md bg-[#7c5cff] py-1.5 text-xs font-semibold text-white hover:bg-[#6a4cf0]">
          {el.src ? "Replace photo" : "Add photo"}
        </button>
        {el.src && (
          <button onClick={() => st.setFrameEdit(editing ? null : el.id)} className={`flex-1 rounded-md border py-1.5 text-xs font-semibold ${editing ? "border-[#7c5cff] bg-[#f1edff] text-[#5b3ff0]" : "border-[#e7e5ef]"}`}>
            {editing ? "Done" : "Adjust photo"}
          </button>
        )}
      </div>
      {el.src && (
        <>
          <span className="mb-1 block text-xs text-[#6b6785]">Zoom</span>
          <FrameZoom el={el} />
          <div className="mt-2 grid grid-cols-2 gap-x-3">
            <Row label="Left/right">
              <input type="range" min={0} max={1} step={0.01} value={el.focusX} onMouseDown={() => st.checkpoint()} onChange={(e) => set({ focusX: Number(e.target.value) })} className="w-16 accent-[#7c5cff]" />
            </Row>
            <Row label="Up/down">
              <input type="range" min={0} max={1} step={0.01} value={el.focusY} onMouseDown={() => st.checkpoint()} onChange={(e) => set({ focusY: Number(e.target.value) })} className="w-16 accent-[#7c5cff]" />
            </Row>
          </div>
          <div className="mt-1 flex gap-3 text-xs">
            <button onClick={() => detachFrameImage(el)} className="text-[#5b3ff0] hover:underline">Detach photo</button>
            <button onClick={() => set({ src: undefined, imgW: undefined, imgH: undefined }, true)} className="text-red-600 hover:underline">Remove photo</button>
          </div>
        </>
      )}
      <Row label={device ? "Frame color" : "Placeholder"}>
        <ColorInput value={el.color} onChange={(v) => set({ color: v })} />
      </Row>
    </Section>
  );
}
