"use client";
import { useEffect, useRef, useState } from "react";
import { useEscape } from "@/lib/useEscape";
import {
  Info,
  MoveHorizontal,
  FlipHorizontal2, FlipVertical2, Paintbrush, Lock, Unlock, Copy, Trash2, Replace,
  Bold, Italic, Underline, Strikethrough, CaseSensitive, List, ListOrdered, Spline, Circle, AlignLeft, AlignCenter, AlignRight, Minus, Plus, ChevronUp, ChevronDown, ArrowUpToLine, ArrowDownToLine,
  AlignStartVertical, AlignCenterVertical, AlignEndVertical, AlignStartHorizontal, AlignCenterHorizontal, AlignEndHorizontal, Blend,
  ImagePlus, Move, ZoomIn, ImageOff, Unlink, BarChart3, Check, CopyPlus, Sparkles, Table2, Clapperboard, Group, Ungroup,
} from "lucide-react";
import { elementColor, useActivePage, useEditor } from "@/lib/store";
import { type TextEffect, type ChartElement, type DesignElement, type FrameElement, type ShapeElement, type SvgElement, type TableElement, type TextElement } from "@/lib/types";
import { cssGradient } from "@/lib/prims";
import { ChartEditor, PageMotionEditor, TableEditor, DEVICE_FRAMES, FillEditor, FrameZoom, detachFrameImage, useFramePicker } from "./ElementEditors";
import { ColorInput } from "./PropertiesPanel";
import { arcGeometry } from "./CanvasStage";
import FontPicker from "./FontPicker";
import Floating from "./Floating";

const Sep = () => <span className="mx-1 h-6 w-px shrink-0 bg-[#e7e5ef]" />;

function TBtn({ title, onClick, active, children, danger }: { title: string; onClick: () => void; active?: boolean; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={`flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium ${
        active ? "bg-[#f1edff] text-[#5b3ff0]" : danger ? "text-[#4a4662] hover:bg-red-50 hover:text-red-600" : "text-[#2b2840] hover:bg-[#f4f3f8]"
      }`}
    >
      {children}
    </button>
  );
}

function Popover({ label, title, children, width = 240 }: { label: React.ReactNode; title: string; children: React.ReactNode; width?: number }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div ref={ref} className="relative shrink-0">
      <TBtn title={title} onClick={() => setOpen(!open)} active={open}>
        {label}
      </TBtn>
      {open && (
        <Floating anchor={ref.current} onClose={() => setOpen(false)} width={width}>
          {children}
        </Floating>
      )}
    </div>
  );
}

const STYLE_KEYS: Record<string, string[]> = {
  text: ["fontFamily", "fontSize", "fontStyle", "textDecoration", "fill", "align", "lineHeight", "letterSpacing", "opacity"],
  image: ["cornerRadius", "filters", "opacity"],
  shape: ["fill", "gradient", "stroke", "strokeWidth", "dash", "cornerRadius", "opacity"],
  frame: ["color", "opacity"],
  svg: ["color", "opacity"],
  chart: ["colors", "textColor", "fontFamily", "showLabels", "showValues", "opacity"],
  table: ["header", "fill", "headerFill", "stripe", "stroke", "strokeWidth", "textColor", "headerTextColor", "fontFamily", "fontSize", "align", "opacity"],
};
const styleGroup = (t: DesignElement["type"]) => (t === "text" || t === "image" || t === "frame" || t === "svg" || t === "chart" || t === "table" ? t : "shape");

export default function ContextToolbar() {
  const page = useActivePage();
  const design = useEditor((s) => s.design)!;
  const selectedIds = useEditor((s) => s.selectedIds);
  const styleClip = useEditor((s) => s.styleClip);
  if (!page) return null;
  const selected = page.elements.filter((e) => selectedIds.includes(e.id));
  const el = selected.length === 1 ? selected[0] : null;
  // Several elements of the same kind (all text, or all shapes): edit them together.
  const kindOf = (e: DesignElement) => (e.type === "text" ? "text" : ["image", "frame", "svg", "chart", "table"].includes(e.type) ? e.type : "shape");
  const sameKind = selected.length > 1 && selected.every((e) => kindOf(e) === kindOf(selected[0]));
  const group = sameKind && ["text", "shape"].includes(kindOf(selected[0])) ? selected[0] : null;
  const st = useEditor.getState();

  if (!selected.length) {
    return (
      <Bar>
        <span className="whitespace-nowrap px-2 text-[13px] text-[#6b6785]">Page {design.pages.findIndex((p) => p.id === page.id) + 1}</span>
        <Sep />
        <span className="px-1 text-[13px] text-[#2b2840]">Background</span>
        <ColorInput value={page.background} onChange={(v) => st.updatePage((p) => ({ ...p, background: v }), false)} />
        <Sep />
        <Popover title="Page transition and how long this page shows in videos" label={<><Clapperboard size={16} /> Transition{page.transition && page.transition.type !== "none" ? ` · ${page.transition.type}` : ""}</>} width={280}>
          <PageMotionEditor page={page} />
        </Popover>
        <Sep />
        <TipsHover />
      </Bar>
    );
  }

  const allLocked = selected.every((e) => e.locked);
  const multiColor = selected.map(elementColor).find((c) => c !== null);
  const oneGroup = !!selected[0].groupId && selected.every((e) => e.groupId === selected[0].groupId);
  const set = (patch: Partial<DesignElement>, commit = true) => selected.forEach((e) => st.updateElement(e.id, patch, commit));

  return (
    <Bar>
      {el?.type === "text" && <TextTools el={el as TextElement} />}
      {group?.type === "text" && <TextTools el={group as TextElement} />}
      {group && group.type !== "text" && <ShapeTools el={group as ShapeElement} />}
      <TextContextMenu />
      {el?.type === "frame" && <FrameTools key={el.id} el={el as FrameElement} />}
      {el?.type === "svg" && <SvgTools el={el as SvgElement} />}
      {el?.type === "chart" && <ChartTools el={el as ChartElement} />}
      {el?.type === "table" && <TableTools el={el as TableElement} />}
      {el && !["image", "text", "frame", "svg", "chart", "table"].includes(el.type) && <ShapeTools el={el as ShapeElement} />}
      {selected.length > 1 && <span className="px-2 text-[13px] text-[#6b6785]">{selected.length} selected</span>}
      {selected.length > 1 && !group && multiColor != null && (
        <Popover title="Color of everything selected" label={<><span className="h-5 w-5 rounded-full border border-[#d6d3e4]" style={{ background: multiColor }} /> Color</>}>
          <p className="mb-2 text-xs font-semibold text-[#4a4662]">Color for all selected</p>
          <ColorInput value={multiColor} onChange={(v) => st.recolorSelected(v, false)} />
        </Popover>
      )}
      {selected.length > 1 && !oneGroup && (
        <TBtn title="Group (Ctrl+G)" onClick={() => st.groupSelected()}>
          <Group size={16} /> Group
        </TBtn>
      )}
      {selected.length > 1 && selected.some((e) => e.groupId) && (
        <TBtn title="Ungroup (Ctrl+Shift+G)" onClick={() => st.ungroupSelected()}>
          <Ungroup size={16} /> Ungroup
        </TBtn>
      )}
      <Sep />
      <TBtn title="Animate: entrance effect when the page plays" onClick={() => openLeftPanel("animate")} active={!!selected[0].anim}>
        <Sparkles size={16} /> {selected[0].anim ? "Animated" : "Animate"}
      </TBtn>
      <Popover title="Transparency" label={<Blend size={17} />} width={220}>
        <p className="mb-2 text-xs font-semibold text-[#4a4662]">Transparency</p>
        <div className="flex items-center gap-2">
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round((1 - (selected[0].opacity ?? 1)) * 100)}
            onChange={(e) => set({ opacity: 1 - Number(e.target.value) / 100 }, false)}
            onMouseDown={() => st.checkpoint()}
            className="flex-1 accent-[#7c5cff]"
          />
          <span className="w-9 text-right text-xs">{Math.round((1 - (selected[0].opacity ?? 1)) * 100)}%</span>
        </div>
      </Popover>
      <Popover title="Flip" label={<>Flip</>} width={180}>
        <button onClick={() => selected.forEach((e) => st.updateElement(e.id, { flipX: !e.flipX }))} className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-[#f4f3f8]">
          <FlipHorizontal2 size={16} /> Flip horizontal
        </button>
        <button onClick={() => selected.forEach((e) => st.updateElement(e.id, { flipY: !e.flipY }))} className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-[#f4f3f8]">
          <FlipVertical2 size={16} /> Flip vertical
        </button>
      </Popover>
      <TBtn title="Position" onClick={() => openLeftPanel("position")}>Position</TBtn>
      {design.pages.length > 1 && (
        <Popover title="Copy or move to another page" label={<CopyPlus size={17} />} width={240}>
          <p className="mb-2 text-xs font-semibold text-[#4a4662]">Copy to page</p>
          <div className="max-h-64 space-y-1 overflow-y-auto">
            {design.pages.map((pg, i) =>
              pg.id === page.id ? null : (
                <div key={pg.id} className="flex items-center gap-1 rounded-md px-2 py-1 text-sm hover:bg-[#f4f3f8]">
                  <span className="flex-1 truncate">
                    Page {i + 1}
                    {pg.title ? ` · ${pg.title}` : ""}
                  </span>
                  <button
                    onClick={() => st.transferElements(selected.map((e) => e.id), pg.id, { dx: 0, dy: 0 }, true)}
                    className="rounded px-2 py-0.5 text-xs font-medium text-[#5b3ff0] hover:bg-[#ebe8f7]"
                  >
                    Copy
                  </button>
                  <button
                    onClick={() => st.transferElements(selected.map((e) => e.id), pg.id, { dx: 0, dy: 0 }, false)}
                    className="rounded px-2 py-0.5 text-xs text-[#4a4662] hover:bg-[#ebe8f7]"
                  >
                    Move
                  </button>
                </div>
              )
            )}
          </div>
          <p className="mt-2 text-[11px] leading-snug text-[#8a86a0]">Tip: drag it onto another page to move it, hold Alt while dropping to copy. Ctrl+C / Ctrl+V works across pages too.</p>
        </Popover>
      )}
      <Sep />
      {el && (
        <TBtn
          title={styleClip ? "Click another element to paste the style (Esc to cancel)" : "Copy style"}
          active={!!styleClip}
          onClick={() => {
            if (styleClip) return st.setStyleClip(null);
            const keys = STYLE_KEYS[styleGroup(el.type)];
            const style = Object.fromEntries(keys.filter((k) => k in el).map((k) => [k, (el as unknown as Record<string, unknown>)[k]]));
            st.setStyleClip({ type: el.type, style: style as Partial<DesignElement> });
          }}
        >
          <Paintbrush size={17} />
        </TBtn>
      )}
      <TBtn title={allLocked ? "Unlock" : "Lock"} active={allLocked} onClick={() => set({ locked: !allLocked })}>
        {allLocked ? <Lock size={17} /> : <Unlock size={17} />}
      </TBtn>
      <TBtn title="Duplicate (Ctrl+D)" onClick={() => st.duplicateSelected()}>
        <Copy size={17} />
      </TBtn>
      <TBtn title="Delete (Del)" danger onClick={() => st.removeSelected()}>
        <Trash2 size={17} />
      </TBtn>
    </Bar>
  );
}

/** Small info icon; the editing tips show on hover (fixed position so the toolbar's scroll area can't clip it). */
function TipsHover() {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const show = (e: React.SyntheticEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setAt({ x: r.left + r.width / 2, y: r.bottom + 8 });
  };
  return (
    <>
      <span
        aria-label="Tips: click something on the page to edit it. T text, R rectangle, O circle"
        tabIndex={0}
        onMouseEnter={show}
        onFocus={show}
        onMouseLeave={() => setAt(null)}
        onBlur={() => setAt(null)}
        className="flex h-7 w-7 cursor-help items-center justify-center rounded-md text-[#8a86a0] hover:bg-[#f4f3f8] hover:text-[#2b2840] focus:outline-none"
      >
        <Info size={16} />
      </span>
      {at && (
        <span
          role="tooltip"
          style={{ left: at.x, top: at.y }}
          className="pointer-events-none fixed z-[200] -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#1d1b33] px-3 py-2 text-[12px] text-white shadow-lg"
        >
          Click something on the page to edit it · T text · R rectangle · O circle
        </span>
      )}
    </>
  );
}

function Bar({ children }: { children: React.ReactNode }) {
  return (
    <div className="pointer-events-none sticky top-0 z-30 flex w-full justify-center px-4 pt-3">
      <div className="scroll-thin pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl border border-[#e7e5ef] bg-white px-1.5 py-1 shadow-[0_4px_16px_rgba(15,23,42,0.08)]">
        {children}
      </div>
    </div>
  );
}

export const openLeftPanel = (tab: "animate" | "position") => window.dispatchEvent(new CustomEvent("lumen-open-left", { detail: tab }));

export function PositionPanel({ ids }: { ids: string[] }) {
  const st = useEditor.getState();
  const d = st.pageDesign()!;
  const alignToPage = (mode: string) =>
    st.updatePage((p) => ({
      ...p,
      elements: p.elements.map((e) => {
        if (!ids.includes(e.id) || e.locked) return e;
        switch (mode) {
          case "left": return { ...e, x: 0 };
          case "center": return { ...e, x: (d.width - e.width) / 2 };
          case "right": return { ...e, x: d.width - e.width };
          case "top": return { ...e, y: 0 };
          case "middle": return { ...e, y: (d.height - e.height) / 2 };
          case "bottom": return { ...e, y: d.height - e.height };
        }
        return e;
      }),
    }));
  const A = ({ m, icon: I, label }: { m: string; icon: React.ElementType; label: string }) => (
    <button onClick={() => alignToPage(m)} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-[#f4f3f8]">
      <I size={15} /> {label}
    </button>
  );
  const L = ({ dir, icon: I, label }: { dir: "up" | "down" | "top" | "bottom"; icon: React.ElementType; label: string }) => (
    <button onClick={() => ids.forEach((id) => st.reorder(id, dir))} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-[#f4f3f8]">
      <I size={15} /> {label}
    </button>
  );
  return (
    <div>
      <p className="mb-1 text-xs font-semibold text-[#4a4662]">Arrange</p>
      <div className="mb-3 grid grid-cols-2">
        <L dir="up" icon={ChevronUp} label="Forward" />
        <L dir="down" icon={ChevronDown} label="Backward" />
        <L dir="top" icon={ArrowUpToLine} label="To front" />
        <L dir="bottom" icon={ArrowDownToLine} label="To back" />
      </div>
      <p className="mb-1 text-xs font-semibold text-[#4a4662]">Align to page</p>
      <div className="grid grid-cols-2">
        <A m="left" icon={AlignStartVertical} label="Left" />
        <A m="top" icon={AlignStartHorizontal} label="Top" />
        <A m="center" icon={AlignCenterVertical} label="Center" />
        <A m="middle" icon={AlignCenterHorizontal} label="Middle" />
        <A m="right" icon={AlignEndVertical} label="Right" />
        <A m="bottom" icon={AlignEndHorizontal} label="Bottom" />
      </div>
    </div>
  );
}

function TextContextMenu() {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEscape(!!pos, () => setPos(null));
  const el = useEditor((s) => {
    const p = s.design?.pages.find((pg) => pg.id === s.activePageId);
    const sel = p?.elements.filter((e) => s.selectedIds.includes(e.id)) ?? [];
    return sel.length === 1 && sel[0].type === "text" ? (sel[0] as TextElement) : null;
  });
  useEffect(() => {
    const open = (e: Event) => setPos((e as CustomEvent).detail);
    const close = (e: Event) => {
      if (e.type === "pointerdown" && ref.current?.contains(e.target as Node)) return;
      setPos(null);
    };
    window.addEventListener("lumen-text-menu", open);
    window.addEventListener("pointerdown", close);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("lumen-text-menu", open);
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("resize", close);
    };
  }, []);
  if (!pos || !el) return null;
  const st = useEditor.getState();
  const set = (patch: Partial<TextElement>, commit = true) => st.updateElement(el.id, patch, commit);
  const left = Math.min(pos.x, window.innerWidth - 316);
  const top = Math.min(pos.y, Math.max(8, window.innerHeight - 560));
  const Item = ({ icon, label, active, onClick }: { icon: React.ReactNode; label: string; active?: boolean; onClick: () => void }) => (
    <button onClick={onClick} className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm ${active ? "bg-[#f1edff] text-[#5b3ff0]" : "hover:bg-[#f4f3f8]"}`}>
      {icon} {label}
    </button>
  );
  return (
    <div ref={ref} style={{ left, top, width: 300 }} className="fixed z-[300] max-h-[80vh] overflow-y-auto rounded-xl border border-[#e7e5ef] bg-white p-2 text-[#2b2840] shadow-xl">
      <Item icon={<Strikethrough size={16} />} label="Strikethrough" active={el.textDecoration === "line-through"} onClick={() => set({ textDecoration: el.textDecoration === "line-through" ? "" : "line-through" })} />
      <Item
        icon={<CaseSensitive size={18} />}
        label={`Case: ${el.textCase ?? "as typed"}`}
        active={!!el.textCase}
        onClick={() => set({ textCase: el.textCase === undefined ? "upper" : el.textCase === "upper" ? "title" : el.textCase === "title" ? "camel" : el.textCase === "camel" ? "lower" : undefined })}
      />
      <Item
        icon={<MoveHorizontal size={16} />}
        label="Fit box to text"
        active={!!el.autoWidth}
        onClick={() => set({ autoWidth: !el.autoWidth })}
      />
      <Item icon={<List size={16} />} label="Bulleted list" active={el.list === "bullet"} onClick={() => set({ list: el.list === "bullet" ? undefined : "bullet" })} />
      <Item icon={<ListOrdered size={16} />} label="Numbered list" active={el.list === "number"} onClick={() => set({ list: el.list === "number" ? undefined : "number" })} />
      <div className="my-2 border-t border-[#e7e5ef]" />
      <div className="px-2">
        <p className="mb-1 text-xs font-semibold text-[#4a4662]">Letter spacing: {el.letterSpacing}</p>
        <input type="range" min={-10} max={60} value={el.letterSpacing} onChange={(e) => set({ letterSpacing: Number(e.target.value) }, false)} onPointerUp={() => st.checkpoint()} className="w-full" />
        <p className="mb-1 mt-3 text-xs font-semibold text-[#4a4662]">Line spacing: {el.lineHeight.toFixed(2)}</p>
        <input type="range" min={0.6} max={3} step={0.05} value={el.lineHeight} onChange={(e) => set({ lineHeight: Number(e.target.value) }, false)} onPointerUp={() => st.checkpoint()} className="w-full" />
      </div>
      <div className="my-2 border-t border-[#e7e5ef]" />
      <Item icon={<Sparkles size={16} />} label="Effects & curve…" onClick={() => { setPos(null); openEffectsPanel(); }} />
    </div>
  );
}

function TextTools({ el }: { el: TextElement }) {
  const st = useEditor.getState();
  const set = (patch: Partial<TextElement>, commit = true) => st.updateElement(el.id, patch, commit);
  const bold = el.fontStyle.includes("bold");
  const italic = el.fontStyle.includes("italic");
  const style = (b: boolean, i: boolean) => [b && "bold", i && "italic"].filter(Boolean).join(" ") || "normal";
  const nextAlign = el.align === "left" ? "center" : el.align === "center" ? "right" : "left";
  const AlignIcon = el.align === "left" ? AlignLeft : el.align === "center" ? AlignCenter : AlignRight;
  return (
    <>
      <FontPicker value={el.fontFamily} onChange={(f) => set({ fontFamily: f })} className="w-44 shrink-0" />
      <div className="ml-1 flex h-8 shrink-0 items-center rounded-md border border-[#e7e5ef]">
        <button title="Smaller" onClick={() => set({ fontSize: Math.max(4, el.fontSize - 2) })} className="px-1.5 text-[#4a4662] hover:text-black">
          <Minus size={14} />
        </button>
        <input
          value={Math.round(el.fontSize * 10) / 10}
          onChange={(e) => Number(e.target.value) > 0 && set({ fontSize: Number(e.target.value) }, false)}
          className="w-10 text-center text-[13px] outline-none"
        />
        <button title="Bigger" onClick={() => set({ fontSize: el.fontSize + 2 })} className="px-1.5 text-[#4a4662] hover:text-black">
          <Plus size={14} />
        </button>
      </div>
      <Popover title="Text color" label={<span className="flex flex-col items-center leading-none"><span className="text-[15px] font-bold">A</span><span className="mt-0.5 h-1 w-5 rounded" style={{ background: el.fill }} /></span>}>
        <ColorInput value={el.fill} onChange={(v) => set({ fill: v }, false)} />
      </Popover>
      <TBtn title="Bold" active={bold} onClick={() => set({ fontStyle: style(!bold, italic) })}>
        <Bold size={16} />
      </TBtn>
      <TBtn title="Italic" active={italic} onClick={() => set({ fontStyle: style(bold, !italic) })}>
        <Italic size={16} />
      </TBtn>
      <TBtn title="Underline" active={el.textDecoration === "underline"} onClick={() => set({ textDecoration: el.textDecoration === "underline" ? "" : "underline" })}>
        <Underline size={16} />
      </TBtn>
      <TBtn title={`Align ${el.align}`} onClick={() => set({ align: nextAlign })}>
        <AlignIcon size={16} />
      </TBtn>
      <Popover title="Change case: UPPERCASE, Capitalize, camelCase, lowercase" label={<CaseSensitive size={18} />} width={210}>
        {([
          ["upper", "UPPERCASE", "ALL CAPITAL LETTERS"],
          ["title", "Capitalize", "Each Word Starts Big"],
          ["sentence", "Sentence case", "First letter only."],
          ["camel", "camelCase", "joinedWordsLikeThis"],
          ["lower", "lowercase", "all small letters"],
          [undefined, "As typed", "Original text"],
        ] as const).map(([v, name, ex]) => (
          <button key={name} onClick={() => set({ textCase: v })} className={`flex w-full flex-col rounded-md px-2.5 py-1.5 text-left hover:bg-[#f4f3f8] ${el.textCase === v ? "bg-[#f1edff] text-[#5b3ff0]" : "text-[#2b2840]"}`}>
            <span className="text-sm font-medium">{name}</span>
            <span className="text-[11px] text-[#8a86a0]">{ex}</span>
          </button>
        ))}
      </Popover>
      <TBtn title="Text effects" onClick={openEffectsPanel}>
        <Sparkles size={16} /> Effects
      </TBtn>
    </>
  );
}

const EFFECTS: { id: TextEffect; label: string; style: React.CSSProperties }[] = [
  { id: "none", label: "None", style: {} },
  { id: "drop", label: "Drop", style: { textShadow: "3px 3px 5px rgba(124,92,255,.8)" } },
  { id: "glow", label: "Glow", style: { textShadow: "0 0 10px #7c5cff, 0 0 18px #7c5cff" } },
  { id: "echo", label: "Echo", style: { textShadow: "3px 3px 0 rgba(124,92,255,.6), 6px 6px 0 rgba(124,92,255,.3)" } },
  { id: "outline", label: "Outline", style: { WebkitTextStroke: "1.5px #7c5cff", color: "#fff" } },
  { id: "background", label: "Background", style: { background: "#d9ccff", borderRadius: 6, padding: "0 6px" } },
  { id: "splice", label: "Splice", style: { color: "transparent", WebkitTextStroke: "1px #7c5cff", textShadow: "3px 3px 0 #c9b8ff" } },
  { id: "hollow", label: "Hollow", style: { color: "transparent", WebkitTextStroke: "1.5px #7c5cff" } },
  { id: "neon", label: "Neon", style: { color: "#fff", textShadow: "0 0 6px #7c5cff, 0 0 14px #7c5cff" } },
  { id: "glitch", label: "Glitch", style: { textShadow: "-2px 0 #00e5ff, 2px 0 #ff2bd6" } },
];

export const openEffectsPanel = () => window.dispatchEvent(new Event("lumen-open-effects"));

export function EffectsPanel({ el, set }: { el: TextElement; set: (p: Partial<TextElement>, commit?: boolean) => void }) {
  /** Set the curve and resize the box to hug the arc, keeping its centre where it was. */
  const setCurve = (curve: number | undefined, commit = true) => {
    if (!curve) return set({ curve: undefined, autoWidth: undefined }, commit);
    const g = arcGeometry(el, curve);
    const rad = ((el.rotation || 0) * Math.PI) / 180;
    const cos = Math.cos(rad), sin = Math.sin(rad);
    // Point of the old box that must stay put: the circle's centre when already curved
    // (so the text keeps sitting on the same ring), otherwise the box centre.
    const ox = el.width / 2, nx = g.width / 2;
    let oy = el.height / 2, ny = g.height / 2;
    if (el.curve) {
      const old = arcGeometry(el, el.curve);
      oy = old.cy + Math.max(0, (el.height - old.height) / 2);
      ny = g.cy;
    }
    set(
      {
        curve,
        width: g.width,
        height: g.height,
        autoWidth: false,
        x: el.x + ox * cos - oy * sin - (nx * cos - ny * sin),
        y: el.y + ox * sin + oy * cos - (nx * sin + ny * cos),
      },
      commit,
    );
  };
  // Radius of the circle the text sits on, in px: lets you match an existing ring exactly.
  const cur = el.curve ? arcGeometry(el, el.curve) : null;
  const setRadius = (r: number) => {
    if (!cur || !(r > 0)) return;
    const theta = Math.min(Math.PI * 2, cur.tw / r);
    const mag = Math.max(1, Math.min(100, Math.round((theta / (Math.PI * 2)) * 1000) / 10));
    setCurve(el.curve! > 0 ? mag : -mag);
  };
  const fx = el.effect ?? "none";
  const st = useEditor.getState();
  return (
    <div className="max-h-[70vh] overflow-y-auto">
      <p className="mb-2 text-xs font-semibold text-[#4a4662]">Style</p>
      <div className="grid grid-cols-3 gap-2">
        {EFFECTS.map((e) => (
          <button key={e.id} onClick={() => set({ effect: e.id === "none" ? undefined : e.id })} className="flex flex-col items-center gap-1">
            <span
              className={`flex h-14 w-full items-center justify-center rounded-lg border text-2xl font-bold text-[#7c5cff] ${fx === e.id ? "border-[#7c5cff] bg-[#f1edff]" : "border-[#e7e5ef] hover:bg-[#f4f3f8]"}`}
              style={e.style}
            >
              Ag
            </span>
            <span className="text-[11px] text-[#4a4662]">{e.label}</span>
          </button>
        ))}
      </div>
      {fx !== "none" && fx !== "hollow" && fx !== "glitch" && (
        <>
          <p className="mb-1 mt-3 text-xs font-semibold text-[#4a4662]">Effect color</p>
          <ColorInput value={el.effectColor || "#7c5cff"} onChange={(v) => set({ effectColor: v }, false)} />
        </>
      )}
      {fx === "outline" && (
        <>
          <p className="mb-1 mt-3 text-xs font-semibold text-[#4a4662]">Opacity: {el.effectOpacity ?? 100}%</p>
          <input type="range" min={0} max={100} value={el.effectOpacity ?? 100} onPointerDown={() => st.checkpoint()} onChange={(e) => set({ effectOpacity: Number(e.target.value) }, false)} className="w-full" />
        </>
      )}
      {fx !== "none" && (
        <>
          <p className="mb-1 mt-3 text-xs font-semibold text-[#4a4662]">Intensity: {el.effectIntensity ?? 50}</p>
          <input type="range" min={0} max={100} value={el.effectIntensity ?? 50} onChange={(e) => set({ effectIntensity: Number(e.target.value) }, false)} onPointerUp={() => st.checkpoint()} className="w-full" />
        </>
      )}
      <p className="mb-2 mt-4 text-xs font-semibold text-[#4a4662]">Shape</p>
      <div className="grid grid-cols-5 gap-1.5">
        {([
          { label: "None", curve: undefined, node: <span className="text-lg font-bold">ABC</span> },
          { label: "Arch up", curve: 50, node: <Spline size={22} /> },
          { label: "Arch down", curve: -50, node: <Spline size={22} className="-scale-y-100" /> },
          { label: "Circle up", curve: 100, node: <Circle size={22} /> },
          { label: "Circle down", curve: -100, node: <Circle size={22} className="rotate-180" /> },
        ] as { label: string; curve: number | undefined; node: React.ReactNode }[]).map((o) => {
          const on = (el.curve ?? 0) === (o.curve ?? 0);
          return (
            <button key={o.label} onClick={() => setCurve(o.curve)} className={`flex flex-col items-center gap-1 text-center text-[11px] ${on ? "text-[#5b3ff0]" : "text-[#4a4662]"}`}>
              <span className={`flex h-14 w-full items-center justify-center rounded-lg border ${on ? "border-[#7c5cff] bg-[#f1edff]" : "border-[#e7e5ef] hover:bg-[#f4f3f8]"}`}>{o.node}</span>
              {o.label}
            </button>
          );
        })}
      </div>
      {!!el.curve && (
        <>
          <p className="mb-1 mt-3 text-xs font-semibold text-[#4a4662]">Curve: {el.curve} <span className="font-normal text-[#8b88a0]">({el.curve > 0 ? "up" : "down"}, ±100 = full circle)</span></p>
          <input type="range" min={-100} max={100} value={el.curve} onChange={(e) => setCurve(Number(e.target.value) || 1, false)} onPointerUp={() => st.checkpoint()} className="w-full" />
          {cur && (
            <label className="mt-3 flex items-center justify-between text-xs font-semibold text-[#4a4662]">
              Radius (px)
              <input
                key={Math.round(cur.r)}
                type="number"
                min={10}
                defaultValue={Math.round(cur.r)}
                onBlur={(e) => setRadius(Number(e.target.value))}
                onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                className="w-24 rounded-md border border-[#e7e5ef] bg-transparent px-2 py-1 text-right text-sm font-normal"
              />
            </label>
          )}
        </>
      )}
    </div>
  );
}

function ShapeTools({ el }: { el: ShapeElement }) {
  const st = useEditor.getState();
  const isLine = el.type === "line" || el.type === "arrow";
  const swatch = (c: string) => ({
    background: c === "transparent" ? "repeating-conic-gradient(#d6d3e4 0 25%, #fff 0 50%) 50% / 8px 8px" : c,
  });
  return (
    <>
      {!isLine && (
        <Popover title="Fill color" width={260} label={<span className="h-6 w-6 rounded-full border border-[#d6d3e4]" style={el.gradient ? { background: cssGradient(el.gradient) } : swatch(el.fill)} />}>
          <p className="mb-2 text-xs font-semibold text-[#4a4662]">Fill</p>
          <FillEditor el={el} />
        </Popover>
      )}
      <Popover
        title={isLine ? "Line color" : "Border"}
        label={<span className="h-6 w-6 rounded-full border-[3px] bg-white" style={{ borderColor: el.stroke }} />}
        width={250}
      >
        <p className="mb-2 text-xs font-semibold text-[#4a4662]">{isLine ? "Line color" : "Border color"}</p>
        <ColorInput value={el.stroke} onChange={(v) => st.updateElement(el.id, { stroke: v, strokeWidth: !isLine && !el.strokeWidth ? 6 : el.strokeWidth }, false)} />
        <p className="mb-1 mt-3 text-xs font-semibold text-[#4a4662]">{isLine ? "Thickness" : "Border width"}</p>
        <input
          type="range"
          min={0}
          max={60}
          value={el.strokeWidth}
          onMouseDown={() => st.checkpoint()}
          onChange={(e) => st.updateElement(el.id, { strokeWidth: Number(e.target.value) }, false)}
          className="w-full accent-[#7c5cff]"
        />
        <div className="mt-2 flex gap-1">
          {[false, true].map((d) => (
            <button
              key={String(d)}
              onClick={() => st.updateElement(el.id, { dash: d })}
              className={`flex-1 rounded-md border py-1 text-[11px] ${!!el.dash === d ? "border-[#7c5cff] bg-[#f1edff] text-[#5b3ff0]" : "border-[#e7e5ef]"}`}
            >
              {d ? "Dashed" : "Solid"}
            </button>
          ))}
        </div>
      </Popover>
    </>
  );
}


function FrameTools({ el }: { el: FrameElement }) {
  const st = useEditor.getState();
  const editing = useEditor((s) => s.frameEditId === el.id);
  const picker = useFramePicker(el);
  const device = DEVICE_FRAMES.includes(el.kind);
  return (
    <>
      {picker.node}
      <TBtn title={el.src ? "Replace the photo in this frame" : "Put a photo in this frame (or drag one from Uploads)"} onClick={picker.pick}>
        {el.src ? <Replace size={16} /> : <ImagePlus size={16} />} {el.src ? "Replace" : "Add photo"}
      </TBtn>
      {el.src && (
        <>
          <TBtn title="Drag the photo to choose which part shows (or double-click the frame)" active={editing} onClick={() => st.setFrameEdit(editing ? null : el.id)}>
            {editing ? <Check size={16} /> : <Move size={16} />} {editing ? "Done" : "Adjust"}
          </TBtn>
          <Popover title="Zoom the photo inside the frame" label={<><ZoomIn size={16} /> Zoom</>} width={220}>
            <p className="mb-2 text-xs font-semibold text-[#4a4662]">Photo zoom</p>
            <FrameZoom el={el} />
          </Popover>
          <TBtn title="Take the photo out of the frame" onClick={() => detachFrameImage(el)}>
            <Unlink size={16} />
          </TBtn>
          <TBtn title="Remove the photo" onClick={() => st.updateElement(el.id, { src: undefined, imgW: undefined, imgH: undefined } as Partial<FrameElement>)}>
            <ImageOff size={16} />
          </TBtn>
        </>
      )}
      <Popover title={device ? "Frame color" : "Placeholder color"} label={<span className="h-6 w-6 rounded-full border border-[#d6d3e4]" style={{ background: el.color }} />}>
        <p className="mb-2 text-xs font-semibold text-[#4a4662]">{device ? "Frame color" : "Placeholder color"}</p>
        <ColorInput value={el.color} onChange={(v) => st.updateElement(el.id, { color: v } as Partial<FrameElement>, false)} />
      </Popover>
    </>
  );
}

function SvgTools({ el }: { el: SvgElement }) {
  const st = useEditor.getState();
  const recolor = el.parts.some((p) => p.fill === "currentColor" || p.stroke === "currentColor");
  if (!recolor) return <span className="px-2 text-[13px] text-[#6b6785]">{el.name ?? "Sticker"}</span>;
  return (
    <Popover title="Color" label={<span className="h-6 w-6 rounded-full border border-[#d6d3e4]" style={{ background: el.color }} />}>
      <p className="mb-2 text-xs font-semibold text-[#4a4662]">Color</p>
      <ColorInput value={el.color} onChange={(v) => st.updateElement(el.id, { color: v } as Partial<SvgElement>, false)} />
    </Popover>
  );
}

function ChartTools({ el }: { el: ChartElement }) {
  return (
    <Popover title="Edit chart data, type and colors" label={<><BarChart3 size={16} /> Edit chart</>} width={300}>
      <ChartEditor el={el} />
    </Popover>
  );
}

function TableTools({ el }: { el: TableElement }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onEdit = (e: Event) => (e as CustomEvent).detail === el.id && setOpen(true);
    window.addEventListener("lumen-table-edit", onEdit);
    return () => window.removeEventListener("lumen-table-edit", onEdit);
  }, [el.id]);
  return (
    <div ref={ref} className="relative shrink-0">
      <TBtn title="Edit cells, rows, columns and colors (or double-click the table)" onClick={() => setOpen(!open)} active={open}>
        <Table2 size={16} /> Edit table
      </TBtn>
      {open && (
        <Floating anchor={ref.current} onClose={() => setOpen(false)} width={420}>
          <TableEditor el={el} />
        </Floating>
      )}
    </div>
  );
}
