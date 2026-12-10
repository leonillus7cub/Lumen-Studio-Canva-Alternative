import { shapePathData } from "./shapes";
import type { ChartElement, FrameElement, Gradient, ShapeElement, SvgElement, TableElement } from "./types";

/**
 * Small drawing primitives shared by the Konva canvas and the SVG thumbnails,
 * so frames, charts and vector graphics look the same everywhere.
 */
export type Prim =
  | { t: "path"; d: string; fill?: string; stroke?: string; sw?: number; opacity?: number; shadow?: boolean; cap?: "round" | "butt"; rule?: "nonzero" }
  | {
      t: "text";
      x: number;
      y: number;
      w: number;
      text: string;
      size: number;
      fill: string;
      align: "left" | "center" | "right";
      bold?: boolean;
      family: string;
      /** when set, text wraps inside a w × h box and is centered vertically */
      h?: number;
    };

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const n = (v: number) => Math.round(v * 100) / 100;

/** Rectangle path with per-corner radii [top-left, top-right, bottom-right, bottom-left]. */
export function rectPath(x: number, y: number, w: number, h: number, r: number | [number, number, number, number] = 0) {
  const lim = (v: number) => Math.max(0, Math.min(v, w / 2, h / 2));
  const [a, b, c, d] = (typeof r === "number" ? [r, r, r, r] : r).map(lim);
  const arc = (rad: number, ex: number, ey: number) => (rad ? `A${n(rad)} ${n(rad)} 0 0 1 ${n(ex)} ${n(ey)}` : "");
  return (
    `M${n(x + a)} ${n(y)}H${n(x + w - b)}${arc(b, x + w, y + b)}V${n(y + h - c)}${arc(c, x + w - c, y + h)}` +
    `H${n(x + d)}${arc(d, x, y + h - d)}V${n(y + a)}${arc(a, x + a, y)}Z`
  );
}

export function ellipsePath(cx: number, cy: number, rx: number, ry: number) {
  return `M${n(cx - rx)} ${n(cy)}A${n(rx)} ${n(ry)} 0 1 0 ${n(cx + rx)} ${n(cy)}A${n(rx)} ${n(ry)} 0 1 0 ${n(cx - rx)} ${n(cy)}Z`;
}

const polar = (cx: number, cy: number, r: number, deg: number) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];

/** Open arc from angle a0 to a1 (degrees, 0 = right, clockwise). */
function arcPath(cx: number, cy: number, r: number, a0: number, a1: number) {
  if (a1 - a0 >= 359.99) return ellipsePath(cx, cy, r, r);
  const [x0, y0] = polar(cx, cy, r, a0);
  const [x1, y1] = polar(cx, cy, r, a1);
  return `M${n(x0)} ${n(y0)}A${n(r)} ${n(r)} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${n(x1)} ${n(y1)}`;
}

/** Pie or donut slice. */
function slicePath(cx: number, cy: number, r: number, ri: number, a0: number, a1: number) {
  if (a1 - a0 >= 359.99) return ellipsePath(cx, cy, r, r) + (ri ? " " + ellipsePath(cx, cy, ri, ri) : "");
  const large = a1 - a0 > 180 ? 1 : 0;
  const [x0, y0] = polar(cx, cy, r, a0);
  const [x1, y1] = polar(cx, cy, r, a1);
  if (!ri) return `M${n(cx)} ${n(cy)}L${n(x0)} ${n(y0)}A${n(r)} ${n(r)} 0 ${large} 1 ${n(x1)} ${n(y1)}Z`;
  const [x2, y2] = polar(cx, cy, ri, a1);
  const [x3, y3] = polar(cx, cy, ri, a0);
  return `M${n(x0)} ${n(y0)}A${n(r)} ${n(r)} 0 ${large} 1 ${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}A${n(ri)} ${n(ri)} 0 ${large} 0 ${n(x3)} ${n(y3)}Z`;
}

/* ------------------------------------------------------------------ gradients */

export function gradientLine(g: Gradient, w: number, h: number) {
  const a = (g.angle * Math.PI) / 180;
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const L = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
  return { x1: w / 2 - dx * L, y1: h / 2 - dy * L, x2: w / 2 + dx * L, y2: h / 2 + dy * L };
}

/** Konva fill props for a gradient. (ox, oy) shifts the origin, e.g. for ellipses drawn around their center. */
export function konvaGradient(g: Gradient | undefined, w: number, h: number, ox = 0, oy = 0): Record<string, unknown> {
  if (!g) return {};
  const stops = [0, g.colors[0], 1, g.colors[1]];
  if (g.type === "radial")
    return {
      fillPriority: "radial-gradient",
      fillRadialGradientStartPoint: { x: w / 2 + ox, y: h / 2 + oy },
      fillRadialGradientEndPoint: { x: w / 2 + ox, y: h / 2 + oy },
      fillRadialGradientStartRadius: 0,
      fillRadialGradientEndRadius: Math.max(w, h) / 2,
      fillRadialGradientColorStops: stops,
    };
  const l = gradientLine(g, w, h);
  return {
    fillPriority: "linear-gradient",
    fillLinearGradientStartPoint: { x: l.x1 + ox, y: l.y1 + oy },
    fillLinearGradientEndPoint: { x: l.x2 + ox, y: l.y2 + oy },
    fillLinearGradientColorStops: stops,
  };
}

export function cssGradient(g: Gradient) {
  return g.type === "radial"
    ? `radial-gradient(circle, ${g.colors[0]}, ${g.colors[1]})`
    : `linear-gradient(${g.angle + 90}deg, ${g.colors[0]}, ${g.colors[1]})`;
}

/* --------------------------------------------------------------------- frames */

export interface FramePreset {
  key: string;
  label: string;
  /** width / height */
  ratio: number;
  color: string;
  device?: boolean;
  tags?: string;
}

export const FRAME_PRESETS: FramePreset[] = [
  { key: "square", label: "Square", ratio: 1, color: "#dcd8ea" },
  { key: "rounded", label: "Rounded", ratio: 1, color: "#dcd8ea" },
  { key: "circle", label: "Circle", ratio: 1, color: "#dcd8ea", tags: "round oval" },
  { key: "portrait", label: "Portrait", ratio: 0.75, color: "#dcd8ea", tags: "tall rectangle" },
  { key: "wide", label: "Wide", ratio: 16 / 9, color: "#dcd8ea", tags: "landscape rectangle" },
  { key: "arch", label: "Arch", ratio: 0.8, color: "#dcd8ea", tags: "window door" },
  { key: "heart", label: "Heart", ratio: 1.08, color: "#dcd8ea", tags: "love" },
  { key: "star", label: "Star", ratio: 1, color: "#dcd8ea" },
  { key: "hexagon", label: "Hexagon", ratio: 1.12, color: "#dcd8ea", tags: "polygon" },
  { key: "diamond", label: "Diamond", ratio: 1, color: "#dcd8ea", tags: "rhombus" },
  { key: "triangle", label: "Triangle", ratio: 1.1, color: "#dcd8ea" },
  { key: "blob", label: "Blob", ratio: 1, color: "#dcd8ea", tags: "organic" },
  { key: "blob2", label: "Blob 2", ratio: 1.05, color: "#dcd8ea", tags: "organic" },
  { key: "blob3", label: "Blob 3", ratio: 1, color: "#dcd8ea", tags: "organic" },
  { key: "burst", label: "Burst", ratio: 1, color: "#dcd8ea", tags: "badge scallop" },
  { key: "cloud", label: "Cloud", ratio: 1.35, color: "#dcd8ea" },
  { key: "bubble", label: "Speech", ratio: 1.3, color: "#dcd8ea", tags: "chat bubble" },
  { key: "polaroid", label: "Polaroid", ratio: 0.84, color: "#ffffff", device: true, tags: "photo print instant" },
  { key: "stamp", label: "Stamp", ratio: 0.82, color: "#ffffff", device: true, tags: "postage" },
  { key: "film", label: "Film", ratio: 1.5, color: "#1d1b33", device: true, tags: "movie strip" },
  { key: "phone", label: "Phone", ratio: 0.49, color: "#1d1b33", device: true, tags: "mobile mockup smartphone" },
  { key: "tablet", label: "Tablet", ratio: 0.76, color: "#1d1b33", device: true, tags: "ipad mockup" },
  { key: "laptop", label: "Laptop", ratio: 1.6, color: "#2b2840", device: true, tags: "computer mockup screen" },
  { key: "browser", label: "Browser", ratio: 1.33, color: "#eceaf3", device: true, tags: "website window mockup" },
];

export interface FrameGeometry {
  win: Box;
  clip: string;
  back: Prim[];
  front: Prim[];
}

const SHAPE_FRAMES: Record<string, Partial<ShapeElement>> = {
  heart: { kind: "heart" },
  star: { kind: "star", starPoints: 5, innerRatio: 0.5 },
  hexagon: { kind: "polygon", sides: 6 },
  diamond: { kind: "diamond" },
  triangle: { kind: "triangle" },
  arch: { kind: "arch" },
  blob: { kind: "blob" },
  blob2: { kind: "blob2" },
  blob3: { kind: "blob3" },
  burst: { kind: "star", starPoints: 16, innerRatio: 0.86 },
  cloud: { kind: "cloud" },
  bubble: { kind: "bubble" },
};

export function frameGeometry(kind: string, w: number, h: number, color: string): FrameGeometry {
  const full: Box = { x: 0, y: 0, w, h };
  const m = Math.min(w, h);
  switch (kind) {
    case "square":
    case "portrait":
    case "wide":
      return { win: full, clip: rectPath(0, 0, w, h), back: [], front: [] };
    case "rounded":
      return { win: full, clip: rectPath(0, 0, w, h, m * 0.12), back: [], front: [] };
    case "circle":
      return { win: full, clip: ellipsePath(w / 2, h / 2, w / 2, h / 2), back: [], front: [] };
    case "polaroid": {
      const p = w * 0.06;
      const win = { x: p, y: p, w: w - 2 * p, h: h - p - h * 0.2 };
      return { win, clip: rectPath(win.x, win.y, win.w, win.h), back: [{ t: "path", d: rectPath(0, 0, w, h, w * 0.01), fill: color, shadow: true }], front: [] };
    }
    case "stamp": {
      const r = w * 0.028;
      const edge = (len: number, pt: (t: number) => [number, number], ex: number, ey: number) => {
        const cnt = Math.max(3, Math.round(len / (r * 3.6)));
        const step = len / cnt;
        let d = "";
        for (let i = 0; i < cnt; i++) {
          const [ax, ay] = pt(step * (i + 0.5) - r);
          const [bx, by] = pt(step * (i + 0.5) + r);
          d += `L${n(ax)} ${n(ay)}A${n(r)} ${n(r)} 0 0 0 ${n(bx)} ${n(by)}`;
        }
        return d + `L${n(ex)} ${n(ey)}`;
      };
      const d =
        "M0 0" +
        edge(w, (t) => [t, 0], w, 0) +
        edge(h, (t) => [w, t], w, h) +
        edge(w, (t) => [w - t, h], 0, h) +
        edge(h, (t) => [0, h - t], 0, 0) +
        "Z";
      const p = w * 0.09;
      const win = { x: p, y: p, w: w - 2 * p, h: h - 2 * p };
      return { win, clip: rectPath(win.x, win.y, win.w, win.h), back: [{ t: "path", d, fill: color, shadow: true }], front: [] };
    }
    case "film": {
      const band = h * 0.13;
      const win = { x: w * 0.03, y: band, w: w * 0.94, h: h - 2 * band };
      const holes: string[] = [];
      const hw = band * 0.5;
      const hh = band * 0.38;
      const cnt = Math.max(4, Math.round(w / (band * 1.1)));
      for (let i = 0; i < cnt; i++) {
        const cx = (w / cnt) * (i + 0.5);
        holes.push(rectPath(cx - hw / 2, (band - hh) / 2, hw, hh, hh * 0.25), rectPath(cx - hw / 2, h - band + (band - hh) / 2, hw, hh, hh * 0.25));
      }
      return {
        win,
        clip: rectPath(win.x, win.y, win.w, win.h),
        back: [{ t: "path", d: rectPath(0, 0, w, h), fill: color }],
        front: [{ t: "path", d: holes.join(" "), fill: "#f4f3f8" }],
      };
    }
    case "phone": {
      const p = w * 0.04;
      const win = { x: p, y: p, w: w - 2 * p, h: h - 2 * p };
      const iw = w * 0.28;
      const ih = w * 0.075;
      return {
        win,
        clip: rectPath(win.x, win.y, win.w, win.h, w * 0.115),
        back: [{ t: "path", d: rectPath(0, 0, w, h, w * 0.15), fill: color, shadow: true }],
        front: [{ t: "path", d: rectPath(w / 2 - iw / 2, p + w * 0.03, iw, ih, ih / 2), fill: "#0b0a12" }],
      };
    }
    case "tablet": {
      const p = w * 0.045;
      const win = { x: p, y: p, w: w - 2 * p, h: h - 2 * p };
      return {
        win,
        clip: rectPath(win.x, win.y, win.w, win.h, w * 0.02),
        back: [{ t: "path", d: rectPath(0, 0, w, h, w * 0.06), fill: color, shadow: true }],
        front: [{ t: "path", d: ellipsePath(w / 2, p / 2, p * 0.16, p * 0.16), fill: "#55526a" }],
      };
    }
    case "laptop": {
      const lx = w * 0.09;
      const lw = w * 0.82;
      const lh = h * 0.88;
      const bz = w * 0.018;
      const win = { x: lx + bz, y: bz, w: lw - 2 * bz, h: lh - bz - w * 0.03 };
      const by = lh;
      return {
        win,
        clip: rectPath(win.x, win.y, win.w, win.h),
        back: [
          { t: "path", d: rectPath(lx, 0, lw, lh + w * 0.01, [w * 0.025, w * 0.025, 0, 0]), fill: color, shadow: true },
          { t: "path", d: `M0 ${n(by)}H${n(w)}V${n(by + h * 0.05)}C${n(w)} ${n(h)} ${n(w * 0.97)} ${n(h)} ${n(w * 0.95)} ${n(h)}H${n(w * 0.05)}C${n(w * 0.03)} ${n(h)} 0 ${n(h)} 0 ${n(by + h * 0.05)}Z`, fill: "#cfd1da" },
          { t: "path", d: rectPath(w / 2 - w * 0.07, by, w * 0.14, h * 0.035, [0, 0, w * 0.012, w * 0.012]), fill: "#a9acb8" },
        ],
        front: [{ t: "path", d: ellipsePath(w / 2, bz / 2, bz * 0.2, bz * 0.2), fill: "#55526a" }],
      };
    }
    case "browser": {
      const b = Math.min(w * 0.075, h * 0.12);
      const rad = w * 0.02;
      const win = { x: 0, y: b, w, h: h - b };
      const dots = ["#ff5f57", "#febc2e", "#28c840"];
      return {
        win,
        clip: rectPath(0, b, w, h - b, [0, 0, rad, rad]),
        back: [{ t: "path", d: rectPath(0, 0, w, h, rad), fill: color, shadow: true }],
        front: [
          ...dots.map((c, i) => ({ t: "path" as const, d: ellipsePath(b * 0.55 + i * b * 0.42, b / 2, b * 0.13, b * 0.13), fill: c })),
          { t: "path", d: rectPath(b * 1.9, b * 0.24, Math.max(10, w - b * 2.4), b * 0.52, b * 0.26), fill: "#ffffff" },
        ],
      };
    }
    default: {
      const spec = SHAPE_FRAMES[kind] ?? {};
      return { win: full, clip: shapePathData({ width: w, height: h, ...spec }), back: [], front: [] };
    }
  }
}

/** Empty frame look: colored area with a little picture icon. */
export function placeholderPrims(win: Box, color: string): Prim[] {
  const s = Math.min(win.w, win.h) * 0.3;
  const x = win.x + (win.w - s) / 2;
  const y = win.y + (win.h - s) / 2;
  const p = (vx: number, vy: number) => `${n(x + (vx / 100) * s)} ${n(y + (vy / 100) * s)}`;
  return [
    { t: "path", d: rectPath(win.x, win.y, win.w, win.h), fill: color },
    { t: "path", d: `M${p(4, 88)}L${p(36, 46)}L${p(58, 72)}L${p(72, 56)}L${p(96, 88)}Z`, fill: "#ffffff", opacity: 0.85 },
    { t: "path", d: ellipsePath(x + 0.7 * s, y + 0.26 * s, 0.11 * s, 0.11 * s), fill: "#ffffff", opacity: 0.85 },
  ];
}

/** Where the image sits so it covers the frame window (like CSS object-fit: cover). */
export function coverRect(win: Box, iw: number, ih: number, zoom: number, fx: number, fy: number) {
  const s = Math.max(win.w / iw, win.h / ih) * Math.max(1, zoom);
  const w = iw * s;
  const h = ih * s;
  return { x: win.x + (win.w - w) * fx, y: win.y + (win.h - h) * fy, width: w, height: h };
}

export function frameOf(el: FrameElement) {
  return frameGeometry(el.kind, el.width, el.height, el.color);
}

/* -------------------------------------------------------------- vector graphics */

export function svgPrims(el: Pick<SvgElement, "parts" | "color">): Prim[] {
  const c = (v?: string) => (v === "currentColor" ? el.color : v);
  return el.parts.map((p) => ({ t: "path", d: p.d, fill: c(p.fill), stroke: c(p.stroke), sw: p.strokeWidth, opacity: p.opacity, rule: p.rule }));
}

/* ---------------------------------------------------------------------- charts */

export function chartPrims(el: ChartElement): Prim[] {
  const { width: w, height: h, data, colors, textColor: tc, fontFamily: family } = el;
  const out: Prim[] = [];
  if (!data.length) return out;
  const fs = Math.max(10, Math.min(w, h) * 0.055);
  const col = (i: number) => colors[i % colors.length] ?? "#7c5cff";
  const max = Math.max(1e-9, ...data.map((d) => d.value));
  const fmt = (v: number) => (Math.abs(v) >= 1000 ? `${Math.round(v / 100) / 10}k` : String(Math.round(v * 10) / 10));
  const label = (x: number, y: number, bw: number, text: string, align: "left" | "center" | "right" = "center", bold = false, size = fs, fill = tc) =>
    out.push({ t: "text", x, y, w: bw, text, size, fill, align, bold, family });
  const count = data.length;

  switch (el.chartType) {
    case "column":
    case "line":
    case "area": {
      const labelH = el.showLabels ? fs * 1.7 : 0;
      const valH = el.showValues ? fs * 1.5 : fs * 0.3;
      const plotH = Math.max(10, h - labelH - valH);
      const base = valH + plotH;
      const slot = w / count;
      out.push({ t: "path", d: `M0 ${n(base)}H${n(w)}`, stroke: tc, sw: Math.max(1, fs * 0.08), opacity: 0.25 });
      if (el.chartType === "column") {
        const bw = slot * 0.62;
        data.forEach((d, i) => {
          const bh = (Math.max(0, d.value) / max) * plotH;
          const x = slot * i + (slot - bw) / 2;
          if (bh > 0) out.push({ t: "path", d: rectPath(x, base - bh, bw, bh, [Math.min(bw * 0.14, bh), Math.min(bw * 0.14, bh), 0, 0]), fill: col(i) });
          if (el.showValues) label(slot * i, base - bh - fs * 1.35, slot, fmt(d.value), "center", true);
        });
      } else {
        const pts = data.map((d, i) => [slot * (i + 0.5), base - (Math.max(0, d.value) / max) * plotH]);
        const line = "M" + pts.map((p) => `${n(p[0])} ${n(p[1])}`).join("L");
        const sw = Math.max(2, fs * 0.25);
        if (el.chartType === "area")
          out.push({ t: "path", d: `${line}L${n(pts[pts.length - 1][0])} ${n(base)}L${n(pts[0][0])} ${n(base)}Z`, fill: col(0), opacity: 0.25 });
        out.push({ t: "path", d: line, stroke: col(0), sw });
        pts.forEach((p, i) => {
          out.push({ t: "path", d: ellipsePath(p[0], p[1], sw * 1.5, sw * 1.5), fill: "#ffffff", stroke: col(0), sw: sw * 0.8 });
          if (el.showValues) label(slot * i, p[1] - fs * 1.6, slot, fmt(data[i].value), "center", true);
        });
      }
      if (el.showLabels) data.forEach((d, i) => label(slot * i, base + fs * 0.4, slot, d.label));
      break;
    }
    case "bar": {
      const labelW = el.showLabels ? w * 0.28 : 0;
      const valW = el.showValues ? fs * 3.2 : 0;
      const plotW = Math.max(10, w - labelW - valW);
      const slot = h / count;
      const bh = slot * 0.62;
      data.forEach((d, i) => {
        const bw = (Math.max(0, d.value) / max) * plotW;
        const y = slot * i + (slot - bh) / 2;
        if (bw > 0) out.push({ t: "path", d: rectPath(labelW, y, bw, bh, [0, Math.min(bh * 0.2, bw), Math.min(bh * 0.2, bw), 0]), fill: col(i) });
        if (el.showLabels) label(0, slot * i + slot / 2 - fs * 0.6, labelW - fs * 0.6, d.label, "right");
        if (el.showValues) label(labelW + bw + fs * 0.4, slot * i + slot / 2 - fs * 0.6, valW, fmt(d.value), "left", true);
      });
      break;
    }
    case "pie":
    case "donut": {
      const total = data.reduce((s, d) => s + Math.max(0, d.value), 0) || 1;
      // legend layout
      const items = data.map((d) => ({ d, iw: fs * (1.8 + 0.56 * d.label.length) + fs }));
      const rows: { d: (typeof data)[number]; iw: number; x: number; i: number }[][] = [];
      if (el.showLabels) {
        let row: (typeof rows)[number] = [];
        let x = 0;
        items.forEach((it, i) => {
          if (x + it.iw > w && row.length) {
            rows.push(row);
            row = [];
            x = 0;
          }
          row.push({ ...it, x, i });
          x += it.iw;
        });
        if (row.length) rows.push(row);
      }
      const legendH = rows.length * fs * 1.6;
      const R = Math.max(5, Math.min(w, h - legendH - (legendH ? fs * 0.6 : 0)) / 2);
      const cx = w / 2;
      const cy = R;
      const ri = el.chartType === "donut" ? R * 0.58 : 0;
      let a = -90;
      data.forEach((d, i) => {
        const frac = Math.max(0, d.value) / total;
        if (frac <= 0) return;
        const a1 = a + frac * 360;
        out.push({ t: "path", d: slicePath(cx, cy, R, ri, a, a1), fill: col(i) });
        if (el.showValues && frac > 0.05) {
          const [lx, ly] = polar(cx, cy, ri ? (R + ri) / 2 : R * 0.64, (a + a1) / 2);
          label(lx - fs * 2, ly - fs * 0.6, fs * 4, `${Math.round(frac * 100)}%`, "center", true, fs, "#ffffff");
        }
        a = a1;
      });
      rows.forEach((row, r) => {
        const rw = row.reduce((s, it) => s + it.iw, 0);
        const ox = (w - rw) / 2;
        const y = 2 * R + fs * 0.6 + r * fs * 1.6;
        row.forEach((it) => {
          out.push({ t: "path", d: rectPath(ox + it.x, y + fs * 0.1, fs, fs, fs * 0.25), fill: col(it.i) });
          label(ox + it.x + fs * 1.4, y, it.iw - fs * 1.4, it.d.label, "left");
        });
      });
      break;
    }
    case "progress": {
      const slot = h / count;
      data.forEach((d, i) => {
        const top = slot * i;
        const th = Math.min(slot * 0.3, fs * 1.1);
        const ty = top + (el.showLabels || el.showValues ? fs * 1.6 : (slot - th) / 2);
        if (el.showLabels) label(0, top + fs * 0.1, w * 0.75, d.label, "left");
        if (el.showValues) label(w * 0.5, top + fs * 0.1, w * 0.5, `${Math.round(d.value)}%`, "right", true);
        out.push({ t: "path", d: rectPath(0, ty, w, th, th / 2), fill: tc, opacity: 0.12 });
        const pw = (Math.min(100, Math.max(0, d.value)) / 100) * w;
        if (pw > 0) out.push({ t: "path", d: rectPath(0, ty, Math.max(pw, th), th, th / 2), fill: col(i) });
      });
      break;
    }
    case "ring": {
      const d = data[0];
      const R = Math.min(w, h) / 2;
      const sw = R * 0.18;
      const r = R - sw / 2;
      const cx = w / 2;
      const cy = h / 2;
      const p = Math.min(100, Math.max(0, d.value)) / 100;
      out.push({ t: "path", d: ellipsePath(cx, cy, r, r), stroke: tc, sw, opacity: 0.12 });
      if (p > 0) out.push({ t: "path", d: arcPath(cx, cy, r, -90, -90 + p * 360), stroke: col(0), sw });
      const big = R * 0.42;
      if (el.showValues) label(cx - R, cy - big * (el.showLabels ? 0.75 : 0.55), 2 * R, `${Math.round(d.value)}%`, "center", true, big);
      if (el.showLabels) label(cx - R * 0.8, cy + big * 0.45, R * 1.6, d.label, "center", false, R * 0.13);
      break;
    }
  }
  return out;
}

/* ---------------------------------------------------------------------- tables */

export function tableLayout(el: TableElement) {
  const rows = Math.max(1, el.cells.length);
  const cols = Math.max(1, el.colWidths.length);
  const total = el.colWidths.reduce((a, b) => a + Math.max(0.05, b), 0) || 1;
  const xs = [0];
  for (let c = 0; c < cols; c++) xs.push(xs[c] + (Math.max(0.05, el.colWidths[c] ?? 1) / total) * el.width);
  const rh = el.height / rows;
  const ys = Array.from({ length: rows + 1 }, (_, r) => r * rh);
  return { rows, cols, xs, ys };
}

export function tablePrims(el: TableElement): Prim[] {
  const { rows, cols, xs, ys } = tableLayout(el);
  const out: Prim[] = [];
  const pad = el.fontSize * 0.5;
  for (let r = 0; r < rows; r++) {
    const head = el.header && r === 0;
    const fill = head ? el.headerFill : el.stripe && (r - (el.header ? 1 : 0)) % 2 === 1 ? el.stripe : el.fill;
    if (fill && fill !== "transparent") out.push({ t: "path", d: rectPath(0, ys[r], el.width, ys[r + 1] - ys[r]), fill });
  }
  if (el.strokeWidth > 0) {
    let d = "";
    for (const y of ys) d += `M0 ${n(y)}H${n(el.width)}`;
    for (const x of xs) d += `M${n(x)} 0V${n(el.height)}`;
    out.push({ t: "path", d, stroke: el.stroke, sw: el.strokeWidth, cap: "butt" });
  }
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const text = el.cells[r]?.[c] ?? "";
      if (!text) continue;
      const head = el.header && r === 0;
      out.push({
        t: "text",
        x: xs[c] + pad,
        y: ys[r],
        w: xs[c + 1] - xs[c] - pad * 2,
        h: ys[r + 1] - ys[r],
        text,
        size: el.fontSize,
        fill: head ? el.headerTextColor : el.textColor,
        align: el.align,
        bold: head,
        family: el.fontFamily,
      });
    }
  return out;
}
