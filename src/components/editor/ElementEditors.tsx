"use client";
import { useEffect, useRef } from "react";
import { Play, Plus, X } from "lucide-react";
import { ANIMATIONS, DEFAULT_PAGE_SECONDS, TRANSITIONS, cancelPreview, previewElementAnimation } from "@/lib/animate";
import { useEditor } from "@/lib/store";
import { uploadImage } from "@/lib/storage";
import { makeImage } from "@/lib/elements";
import { frameOf } from "@/lib/prims";
import { DEFAULT_CHART_COLORS } from "@/lib/graphics";
import type { Animation, ChartElement, ChartType, DesignElement, FrameElement, Gradient, Page, ShapeElement, TableElement, TransitionType } from "@/lib/types";
import FontPicker from "./FontPicker";
import { ColorInput } from "./PropertiesPanel";
import { fillFrame, imageSize } from "./helpers";

const label = "mb-1 mt-3 block text-xs font-semibold text-[#4a4662] first:mt-0";
const chip = (on: boolean) =>
  `flex-1 rounded-md border px-2 py-1 text-[11px] ${on ? "border-[#7c5cff] bg-[#f1edff] text-[#5b3ff0]" : "border-[#e7e5ef] hover:bg-[#f4f3f8]"}`;

/* ------------------------------------------------------------------ frames */

export const DEVICE_FRAMES = ["polaroid", "stamp", "film", "phone", "tablet", "laptop", "browser"];

/** Hidden file input that fills a frame; also opens when an empty frame is double-clicked. */
export function useFramePicker(el: FrameElement) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onPick = (e: Event) => (e as CustomEvent).detail === el.id && input.current?.click();
    window.addEventListener("lumen-frame-pick", onPick);
    return () => window.removeEventListener("lumen-frame-pick", onPick);
  }, [el.id]);
  const node = (
    <input
      ref={input}
      type="file"
      accept="image/*"
      hidden
      onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (!f) return;
        const item = await uploadImage(f, f.name);
        const { w, h } = await imageSize(item.url);
        fillFrame(el.id, item.url, w, h);
      }}
    />
  );
  return { node, pick: () => input.current?.click() };
}

export function detachFrameImage(el: FrameElement) {
  if (!el.src) return;
  const st = useEditor.getState();
  const g = frameOf(el);
  const iw = el.imgW || g.win.w;
  const ih = el.imgH || g.win.h;
  const w = g.win.w;
  const h = (w * ih) / iw;
  const img = makeImage(el.src, w, h, { x: el.x + g.win.x + 30, y: el.y + g.win.y + 30, rotation: el.rotation });
  st.updatePage((p) => ({
    ...p,
    elements: p.elements.flatMap((x) => (x.id === el.id ? [{ ...x, src: undefined, imgW: undefined, imgH: undefined } as FrameElement, img] : [x])),
  }));
  st.select([img.id]);
}

export function FrameZoom({ el }: { el: FrameElement }) {
  const st = useEditor.getState();
  return (
    <div className="flex items-center gap-2">
      <input
        type="range"
        min={100}
        max={400}
        value={Math.round(el.imgZoom * 100)}
        onMouseDown={() => st.checkpoint()}
        onChange={(e) => st.updateElement(el.id, { imgZoom: Number(e.target.value) / 100 } as Partial<FrameElement>, false)}
        className="flex-1 accent-[#7c5cff]"
      />
      <span className="w-10 text-right text-xs">{Math.round(el.imgZoom * 100)}%</span>
    </div>
  );
}

/* --------------------------------------------------------------- gradients */

export function FillEditor({ el }: { el: ShapeElement }) {
  const st = useEditor.getState();
  const set = (patch: Partial<ShapeElement>, commit = false) => st.updateElement(el.id, patch, commit);
  const g = el.gradient;
  const setG = (patch: Partial<Gradient>, commit = false) => g && set({ gradient: { ...g, ...patch } }, commit);
  const mode = g?.type ?? "solid";
  return (
    <div>
      <div className="mb-2 flex gap-1">
        {(["solid", "linear", "radial"] as const).map((m) => (
          <button
            key={m}
            className={chip(mode === m)}
            onClick={() =>
              set(
                m === "solid"
                  ? { gradient: undefined }
                  : { gradient: { type: m, colors: g?.colors ?? [el.fill === "transparent" ? "#7c5cff" : el.fill, "#ff5ab4"], angle: g?.angle ?? 45 } },
                true
              )
            }
          >
            {m === "solid" ? "Solid" : m === "linear" ? "Gradient" : "Radial"}
          </button>
        ))}
      </div>
      {!g ? (
        <ColorInput value={el.fill} onChange={(v) => set({ fill: v })} allowTransparent />
      ) : (
        <>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#6b6785]">From</span>
              <ColorInput value={g.colors[0]} onChange={(v) => setG({ colors: [v, g.colors[1]] })} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#6b6785]">To</span>
              <ColorInput value={g.colors[1]} onChange={(v) => setG({ colors: [g.colors[0], v] })} />
            </div>
            <button title="Swap colors" className="text-[11px] text-[#5b3ff0] hover:underline" onClick={() => setG({ colors: [g.colors[1], g.colors[0]] }, true)}>
              Swap colors
            </button>
          </div>
          {g.type === "linear" && (
            <>
              <span className={label}>Angle {g.angle}°</span>
              <input
                type="range"
                min={0}
                max={360}
                step={5}
                value={g.angle}
                onMouseDown={() => st.checkpoint()}
                onChange={(e) => setG({ angle: Number(e.target.value) })}
                className="w-full accent-[#7c5cff]"
              />
            </>
          )}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ charts */

const CHART_TYPES: { key: ChartType; label: string }[] = [
  { key: "column", label: "Column" },
  { key: "bar", label: "Bar" },
  { key: "line", label: "Line" },
  { key: "area", label: "Area" },
  { key: "pie", label: "Pie" },
  { key: "donut", label: "Donut" },
  { key: "progress", label: "Progress" },
  { key: "ring", label: "Ring" },
];

const PALETTES = [
  DEFAULT_CHART_COLORS,
  ["#7c5cff"],
  ["#1d1b33", "#4a4662", "#8a86a0", "#c9c6d8"],
  ["#118ab2", "#06d6a0", "#ffd166", "#ef476f"],
  ["#264653", "#2a9d8f", "#e9c46a", "#f4a261", "#e76f51"],
  ["#ff7eb6", "#ffb86b", "#fff07c", "#80ffdb", "#7c9cff"],
];

export function ChartEditor({ el }: { el: ChartElement }) {
  const st = useEditor.getState();
  const set = (patch: Partial<ChartElement>, commit = false) => st.updateElement(el.id, patch, commit);
  const setRow = (i: number, patch: Partial<ChartElement["data"][number]>) => set({ data: el.data.map((d, j) => (j === i ? { ...d, ...patch } : d)) });
  const percent = el.chartType === "progress" || el.chartType === "ring";
  return (
    <div onKeyDown={(e) => e.stopPropagation()}>
      <span className={label}>Chart type</span>
      <div className="grid grid-cols-4 gap-1">
        {CHART_TYPES.map((t) => (
          <button key={t.key} className={chip(el.chartType === t.key)} onClick={() => set({ chartType: t.key }, true)}>
            {t.label}
          </button>
        ))}
      </div>
      <span className={label}>Data{percent ? " (values are %)" : ""}</span>
      <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
        {el.data.map((d, i) => (
          <div key={i} className="flex items-center gap-1">
            <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: el.colors[i % el.colors.length] }} />
            <input
              value={d.label}
              onChange={(e) => setRow(i, { label: e.target.value })}
              onFocus={() => st.checkpoint()}
              className="min-w-0 flex-1 rounded border border-[#e7e5ef] px-2 py-1 text-xs outline-none focus:border-[#7c5cff]"
            />
            <input
              type="number"
              value={d.value}
              onChange={(e) => setRow(i, { value: Number(e.target.value) || 0 })}
              onFocus={() => st.checkpoint()}
              className="w-16 rounded border border-[#e7e5ef] px-2 py-1 text-xs outline-none focus:border-[#7c5cff]"
            />
            <button title="Remove row" disabled={el.data.length < 2} onClick={() => set({ data: el.data.filter((_, j) => j !== i) }, true)} className="p-1 text-[#8a86a0] hover:text-red-600 disabled:opacity-30">
              <X size={13} />
            </button>
          </div>
        ))}
      </div>
      <button
        onClick={() => set({ data: [...el.data, { label: `Item ${el.data.length + 1}`, value: percent ? 50 : Math.round(el.data.reduce((s, d) => s + d.value, 0) / el.data.length) || 10 }] }, true)}
        className="mt-1 flex items-center gap-1 text-xs font-medium text-[#5b3ff0] hover:underline"
      >
        <Plus size={13} /> Add row
      </button>
      <span className={label}>Colors</span>
      <div className="grid grid-cols-3 gap-1">
        {PALETTES.map((p, i) => (
          <button key={i} onClick={() => set({ colors: p }, true)} className={`flex h-6 overflow-hidden rounded border ${el.colors.join() === p.join() ? "border-[#7c5cff] ring-1 ring-[#7c5cff]" : "border-[#e7e5ef]"}`}>
            {p.map((c) => (
              <span key={c} className="flex-1" style={{ background: c }} />
            ))}
          </button>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <span className="text-[11px] text-[#6b6785]">Main color</span>
        <ColorInput value={el.colors[0]} onChange={(v) => set({ colors: [v, ...el.colors.slice(1)] })} />
        <span className="ml-2 text-[11px] text-[#6b6785]">Text</span>
        <ColorInput value={el.textColor} onChange={(v) => set({ textColor: v })} />
      </div>
      <div className="mt-3 flex gap-1">
        <button className={chip(el.showLabels)} onClick={() => set({ showLabels: !el.showLabels }, true)}>
          Labels
        </button>
        <button className={chip(el.showValues)} onClick={() => set({ showValues: !el.showValues }, true)}>
          Values
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ tables */

export function TableEditor({ el }: { el: TableElement }) {
  const st = useEditor.getState();
  const set = (patch: Partial<TableElement>, commit = false) => st.updateElement(el.id, patch, commit);
  const rows = el.cells.length;
  const cols = el.colWidths.length;
  const rowH = el.height / Math.max(1, rows);
  const setCell = (r: number, c: number, v: string) => set({ cells: el.cells.map((row, i) => (i === r ? row.map((x, j) => (j === c ? v : x)) : row)) });
  const addRow = (at: number) => set({ cells: [...el.cells.slice(0, at), Array(cols).fill(""), ...el.cells.slice(at)], height: el.height + rowH }, true);
  const delRow = (at: number) => rows > 1 && set({ cells: el.cells.filter((_, i) => i !== at), height: el.height - rowH }, true);
  const addCol = (at: number) =>
    set({ cells: el.cells.map((row) => [...row.slice(0, at), "", ...row.slice(at)]), colWidths: [...el.colWidths.slice(0, at), 1, ...el.colWidths.slice(at)], width: el.width + el.width / cols }, true);
  const delCol = (at: number) =>
    cols > 1 && set({ cells: el.cells.map((row) => row.filter((_, j) => j !== at)), colWidths: el.colWidths.filter((_, j) => j !== at), width: el.width - el.width / cols }, true);
  const total = el.colWidths.reduce((a, b) => a + b, 0) || 1;
  return (
    <div onKeyDown={(e) => e.stopPropagation()}>
      <span className={label}>Cells</span>
      <div className="max-h-72 overflow-auto rounded-md border border-[#e7e5ef]">
        <table className="border-collapse text-xs">
          <thead>
            <tr>
              <th />
              {el.colWidths.map((_, c) => (
                <th key={c} className="px-0.5 pt-0.5 text-[10px] font-normal text-[#8a86a0]">
                  <div className="flex items-center justify-center gap-0.5">
                    <button title="Insert column left" onClick={() => addCol(c)} className="rounded px-0.5 hover:bg-[#ebe8f7]">+</button>
                    <span>{Math.round((el.colWidths[c] / total) * 100)}%</span>
                    <button title="Delete column" onClick={() => delCol(c)} className="rounded px-0.5 hover:bg-red-50 hover:text-red-600">×</button>
                  </div>
                </th>
              ))}
              <th>
                <button title="Add column at the end" onClick={() => addCol(cols)} className="px-1 text-[#5b3ff0]">+</button>
              </th>
            </tr>
          </thead>
          <tbody>
            {el.cells.map((row, r) => (
              <tr key={r}>
                <td className="whitespace-nowrap px-0.5 text-[10px] text-[#8a86a0]">
                  <button title="Insert row above" onClick={() => addRow(r)} className="rounded px-0.5 hover:bg-[#ebe8f7]">+</button>
                  <button title="Delete row" onClick={() => delRow(r)} className="rounded px-0.5 hover:bg-red-50 hover:text-red-600">×</button>
                </td>
                {row.map((v, c) => (
                  <td key={c} className="p-0.5">
                    <input
                      value={v}
                      onFocus={() => st.checkpoint()}
                      onChange={(e) => setCell(r, c, e.target.value)}
                      className={`w-20 rounded border border-[#e7e5ef] px-1.5 py-1 outline-none focus:border-[#7c5cff] ${el.header && r === 0 ? "font-semibold" : ""}`}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button onClick={() => addRow(rows)} className="mt-1 flex items-center gap-1 text-xs font-medium text-[#5b3ff0] hover:underline">
        <Plus size={13} /> Add row
      </button>
      <span className={label}>Column widths</span>
      <div className="space-y-1">
        {el.colWidths.map((w, c) => (
          <div key={c} className="flex items-center gap-2 text-[11px] text-[#6b6785]">
            <span className="w-12">Col {c + 1}</span>
            <input
              type="range"
              min={0.2}
              max={4}
              step={0.05}
              value={w}
              onMouseDown={() => st.checkpoint()}
              onChange={(e) => set({ colWidths: el.colWidths.map((x, j) => (j === c ? Number(e.target.value) : x)) })}
              className="flex-1 accent-[#7c5cff]"
            />
          </div>
        ))}
        <button onClick={() => set({ colWidths: el.colWidths.map(() => 1) }, true)} className="text-[11px] text-[#5b3ff0] hover:underline">
          Make columns equal
        </button>
      </div>
      <span className={label}>Style</span>
      <div className="mb-2 flex gap-1">
        <button className={chip(el.header)} onClick={() => set({ header: !el.header }, true)}>Header</button>
        <button className={chip(!!el.stripe)} onClick={() => set({ stripe: el.stripe ? "" : "#f4f3f8" }, true)}>Stripes</button>
        {(["left", "center", "right"] as const).map((a) => (
          <button key={a} className={chip(el.align === a)} onClick={() => set({ align: a }, true)}>
            {a[0].toUpperCase() + a.slice(1)}
          </button>
        ))}
      </div>
      <div className="@container">
      <div className="grid grid-cols-1 gap-x-3 gap-y-1.5 text-[11px] text-[#6b6785] @sm:grid-cols-2">
        {(
          [
            ["Header", "headerFill"],
            ["Header text", "headerTextColor"],
            ["Cells", "fill"],
            ["Text", "textColor"],
            ["Lines", "stroke"],
            ...(el.stripe ? [["Stripes", "stripe"]] : []),
          ] as [string, keyof TableElement][]
        ).map(([lab, key]) => (
          <div key={key} className="flex items-center justify-between gap-1">
            <span>{lab}</span>
            <ColorInput value={el[key] as string} onChange={(v) => set({ [key]: v } as Partial<TableElement>)} />
          </div>
        ))}
      </div>
      </div>
      <div className="mt-2 flex items-center gap-2 text-[11px] text-[#6b6785]">
        <span>Line width</span>
        <input type="range" min={0} max={10} value={el.strokeWidth} onMouseDown={() => st.checkpoint()} onChange={(e) => set({ strokeWidth: Number(e.target.value) })} className="flex-1 accent-[#7c5cff]" />
      </div>
      <div className="mt-2 flex items-center gap-2">
        <FontPicker value={el.fontFamily} onChange={(f) => set({ fontFamily: f }, true)} className="min-w-0 flex-1" />
        <input
          type="number"
          min={6}
          value={el.fontSize}
          onFocus={() => st.checkpoint()}
          onChange={(e) => Number(e.target.value) > 0 && set({ fontSize: Number(e.target.value) })}
          className="w-14 rounded border border-[#e7e5ef] px-2 py-1 text-xs outline-none focus:border-[#7c5cff]"
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- animation */

/** Ask the bottom bar to open Present mode on the current page. */
export const previewAnimation = () => window.dispatchEvent(new Event("lumen-present"));

export function AnimationEditor({ els }: { els: DesignElement[] }) {
  const st = useEditor.getState();
  const cur = els[0]?.anim;
  const setAll = (anim: Animation | undefined, commit = true) => els.forEach((e) => st.updateElement(e.id, { anim } as Partial<DesignElement>, commit));
  const patch = (p: Partial<Animation>, commit = false) => cur && setAll({ ...cur, ...p }, commit);
  const preview = (type: Animation["type"], duration = cur?.duration ?? 0.8) => {
    const d = useEditor.getState().design;
    els.forEach((e) => previewElementAnimation(st.activePageId ?? "", e.id, type, duration, d?.width, d?.height));
  };
  const stop = () => els.forEach((e) => cancelPreview(e.id));
  return (
    <div>
      <span className={label}>Entrance effect{els.length > 1 ? ` (${els.length} items)` : ""}</span>
      <div className="grid grid-cols-3 gap-1.5">
        <button onClick={() => setAll(undefined)} className={chip(!cur)}>None</button>
        {ANIMATIONS.map((a) => (
          <button
            key={a.type}
            onMouseEnter={() => preview(a.type)}
            onMouseLeave={stop}
            onClick={() => {
              setAll({ type: a.type, duration: cur?.duration ?? 0.8, delay: cur?.delay ?? 0 });
              setTimeout(() => preview(a.type), 30);
            }}
            className={chip(cur?.type === a.type)}
          >
            {a.label}
          </button>
        ))}
      </div>
      {cur && (
        <>
          <span className={label}>Duration · {cur.duration.toFixed(1)} s</span>
          <input type="range" min={0.2} max={3} step={0.1} value={cur.duration} onMouseDown={() => st.checkpoint()} onChange={(e) => patch({ duration: Number(e.target.value) })} onMouseUp={() => cur && preview(cur.type, cur.duration)} className="w-full accent-[#7c5cff]" />
          <span className={label}>Start after · {cur.delay.toFixed(1)} s</span>
          <input type="range" min={0} max={5} step={0.1} value={cur.delay} onMouseDown={() => st.checkpoint()} onChange={(e) => patch({ delay: Number(e.target.value) })} className="w-full accent-[#7c5cff]" />
        </>
      )}
      <button onClick={previewAnimation} className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-md border border-[#e7e5ef] py-1.5 text-xs font-medium hover:border-[#7c5cff]">
        <Play size={13} /> Preview page
      </button>
      <p className="mt-2 text-[11px] text-[#8a86a0]">Plays in Present mode and in video downloads.</p>
    </div>
  );
}

export function PageMotionEditor({ page }: { page: Page }) {
  const st = useEditor.getState();
  const tr = page.transition ?? { type: "none" as TransitionType, duration: 0.6 };
  const setTr = (p: Partial<NonNullable<Page["transition"]>>, commit = true) => st.updatePage((pg) => ({ ...pg, transition: { ...tr, ...p } }), commit);
  const secs = page.duration ?? DEFAULT_PAGE_SECONDS;
  return (
    <div>
      <span className={label}>Page transition (how this page comes in)</span>
      <div className="grid grid-cols-3 gap-1.5">
        {TRANSITIONS.map((t) => (
          <button key={t.type} onClick={() => setTr({ type: t.type })} className={chip(tr.type === t.type)}>
            {t.label}
          </button>
        ))}
      </div>
      {tr.type !== "none" && (
        <>
          <span className={label}>Transition speed · {tr.duration.toFixed(1)} s</span>
          <input type="range" min={0.2} max={2} step={0.1} value={tr.duration} onMouseDown={() => st.checkpoint()} onChange={(e) => setTr({ duration: Number(e.target.value) }, false)} className="w-full accent-[#7c5cff]" />
        </>
      )}
      <span className={label}>Page duration · {secs.toFixed(1)} s</span>
      <input type="range" min={1} max={30} step={0.5} value={secs} onMouseDown={() => st.checkpoint()} onChange={(e) => st.updatePage((pg) => ({ ...pg, duration: Number(e.target.value) }), false)} className="w-full accent-[#7c5cff]" />
      <button
        onClick={() => {
          const { transition, duration } = page;
          st.update((d) => ({ ...d, pages: d.pages.map((p) => ({ ...p, transition, duration })) }));
        }}
        className="mt-3 w-full rounded-md border border-[#e7e5ef] py-1.5 text-xs font-medium hover:border-[#7c5cff]"
      >
        Use on all pages
      </button>
      <button onClick={previewAnimation} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md border border-[#e7e5ef] py-1.5 text-xs font-medium hover:border-[#7c5cff]">
        <Play size={13} /> Preview
      </button>
    </div>
  );
}
