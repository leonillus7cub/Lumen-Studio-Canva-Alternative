import type { ShapeElement } from "./types";

/**
 * Geometry for all closed shapes except plain rect/ellipse.
 * Everything is generated in real pixel coordinates (w × h) so borders never get stretched.
 */

type Pt = [number, number];
const poly = (pts: Pt[]) => "M" + pts.map((p) => `${r(p[0])} ${r(p[1])}`).join(" L") + " Z";
const r = (n: number) => Math.round(n * 100) / 100;

function regular(sides: number, w: number, h: number, rot = -Math.PI / 2): Pt[] {
  return Array.from({ length: sides }, (_, i) => {
    const a = rot + (i * 2 * Math.PI) / sides;
    return [w / 2 + (Math.cos(a) * w) / 2, h / 2 + (Math.sin(a) * h) / 2] as Pt;
  });
}

function star(points: number, inner: number, w: number, h: number): Pt[] {
  return Array.from({ length: points * 2 }, (_, i) => {
    const rad = i % 2 ? inner : 1;
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    return [w / 2 + (Math.cos(a) * rad * w) / 2, h / 2 + (Math.sin(a) * rad * h) / 2] as Pt;
  });
}

/** Path made of absolute M/L/C/Q/Z commands in a 100×100 box, scaled to w×h. */
function scaled(d: string, w: number, h: number) {
  let i = 0;
  return d.replace(/-?\d*\.?\d+/g, (n) => String(r((Number(n) / 100) * (i++ % 2 === 0 ? w : h))));
}

const PATHS: Record<string, string> = {
  heart: "M50 92 C20 70 0 52 0 30 C0 12 13 0 28 0 C38 0 46 6 50 14 C54 6 62 0 72 0 C87 0 100 12 100 30 C100 52 80 70 50 92 Z",
  cloud:
    "M25 90 C10 90 0 80 0 66 C0 53 9 44 21 43 C21 27 33 16 48 16 C59 16 68 22 73 32 C88 31 100 42 100 57 C100 74 89 90 72 90 Z",
  bubble: "M10 0 L90 0 Q100 0 100 10 L100 60 Q100 70 90 70 L45 70 L22 95 L26 70 L10 70 Q0 70 0 60 L0 10 Q0 0 10 0 Z",
  blockArrow: "M0 30 L60 30 L60 5 L100 50 L60 95 L60 70 L0 70 Z",
  doubleArrow: "M0 50 L28 10 L28 32 L72 32 L72 10 L100 50 L72 90 L72 68 L28 68 L28 90 Z",
  chevron: "M0 0 L65 0 L100 50 L65 100 L0 100 L35 50 Z",
  parallelogram: "M25 0 L100 0 L75 100 L0 100 Z",
  trapezoid: "M22 0 L78 0 L100 100 L0 100 Z",
  cross: "M35 0 L65 0 L65 35 L100 35 L100 65 L65 65 L65 100 L35 100 L35 65 L0 65 L0 35 L35 35 Z",
  rightTriangle: "M0 0 L100 100 L0 100 Z",
  halfCircle: "M0 100 C0 45 22 0 50 0 C78 0 100 45 100 100 Z",
  ring: "M50 0 C78 0 100 22 100 50 C100 78 78 100 50 100 C22 100 0 78 0 50 C0 22 22 0 50 0 Z M50 25 C36 25 25 36 25 50 C25 64 36 75 50 75 C64 75 75 64 75 50 C75 36 64 25 50 25 Z",
  moon: "M60 0 C30 6 10 28 10 52 C10 79 32 100 60 100 C75 100 88 94 96 84 C88 88 80 90 72 90 C46 90 28 72 28 48 C28 28 40 10 60 0 Z",
  lightning: "M58 0 L12 56 L44 56 L34 100 L88 38 L55 38 L70 0 Z",
  arch: "M0 100 L0 50 C0 22 22 0 50 0 C78 0 100 22 100 50 L100 100 Z",
  blob: "M52 2 C72 0 92 12 97 32 C102 52 94 74 78 88 C62 101 38 102 22 90 C6 78 -1 58 2 40 C5 20 30 4 52 2 Z",
  blob2: "M30 6 C46 -2 64 6 76 12 C92 20 102 38 96 56 C90 74 80 92 60 96 C40 100 18 94 8 78 C-2 62 2 44 8 30 C13 18 18 12 30 6 Z",
  blob3: "M48 4 C62 4 70 14 82 18 C96 24 100 40 94 54 C88 68 96 82 82 92 C68 102 52 92 38 94 C22 96 6 88 4 72 C2 56 12 48 10 34 C8 18 30 4 48 4 Z",
  tag: "M0 20 L0 80 Q0 100 20 100 L70 100 L100 50 L70 0 L20 0 Q0 0 0 20 Z",
};

export function shapePathData(el: Pick<ShapeElement, "kind" | "width" | "height" | "sides" | "starPoints" | "innerRatio">): string {
  const { width: w, height: h } = el;
  switch (el.kind) {
    case "triangle":
      return poly([[w / 2, 0], [w, h], [0, h]]);
    case "polygon":
      return poly(regular(Math.max(3, el.sides ?? 6), w, h, (el.sides ?? 6) % 2 === 0 ? -Math.PI / 2 + Math.PI / (el.sides ?? 6) : -Math.PI / 2));
    case "diamond":
      return poly([[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]]);
    case "star":
      return poly(star(Math.max(3, el.starPoints ?? 5), el.innerRatio ?? 0.45, w, h));
    default:
      return el.kind && PATHS[el.kind] ? scaled(PATHS[el.kind], w, h) : poly([[0, 0], [w, 0], [w, h], [0, h]]);
  }
}

export interface ShapePreset {
  label: string;
  key: string;
  shape: Partial<ShapeElement> & { type: ShapeElement["type"] };
}

export const SHAPE_PRESETS: ShapePreset[] = [
  { key: "rect", label: "Square", shape: { type: "rect" } },
  { key: "rounded", label: "Rounded", shape: { type: "rect", cornerRadius: 40 } },
  { key: "circle", label: "Circle", shape: { type: "circle" } },
  { key: "triangle", label: "Triangle", shape: { type: "path", kind: "triangle" } },
  { key: "rightTriangle", label: "Right tri.", shape: { type: "path", kind: "rightTriangle" } },
  { key: "diamond", label: "Diamond", shape: { type: "path", kind: "diamond" } },
  { key: "pentagon", label: "Pentagon", shape: { type: "path", kind: "polygon", sides: 5 } },
  { key: "hexagon", label: "Hexagon", shape: { type: "path", kind: "polygon", sides: 6 } },
  { key: "octagon", label: "Octagon", shape: { type: "path", kind: "polygon", sides: 8 } },
  { key: "star", label: "Star", shape: { type: "path", kind: "star", starPoints: 5, innerRatio: 0.45 } },
  { key: "star6", label: "Star 6", shape: { type: "path", kind: "star", starPoints: 6, innerRatio: 0.55 } },
  { key: "burst", label: "Burst", shape: { type: "path", kind: "star", starPoints: 14, innerRatio: 0.78 } },
  { key: "heart", label: "Heart", shape: { type: "path", kind: "heart" } },
  { key: "cloud", label: "Cloud", shape: { type: "path", kind: "cloud" } },
  { key: "bubble", label: "Speech", shape: { type: "path", kind: "bubble" } },
  { key: "blockArrow", label: "Arrow", shape: { type: "path", kind: "blockArrow" } },
  { key: "doubleArrow", label: "Two-way", shape: { type: "path", kind: "doubleArrow" } },
  { key: "chevron", label: "Chevron", shape: { type: "path", kind: "chevron" } },
  { key: "parallelogram", label: "Slant", shape: { type: "path", kind: "parallelogram" } },
  { key: "trapezoid", label: "Trapezoid", shape: { type: "path", kind: "trapezoid" } },
  { key: "cross", label: "Plus", shape: { type: "path", kind: "cross" } },
  { key: "arch", label: "Arch", shape: { type: "path", kind: "arch" } },
  { key: "blob", label: "Blob", shape: { type: "path", kind: "blob" } },
  { key: "halfCircle", label: "Half circle", shape: { type: "path", kind: "halfCircle" } },
  { key: "ring", label: "Ring", shape: { type: "path", kind: "ring" } },
  { key: "moon", label: "Moon", shape: { type: "path", kind: "moon" } },
  { key: "lightning", label: "Bolt", shape: { type: "path", kind: "lightning" } },
  { key: "tag", label: "Tag", shape: { type: "path", kind: "tag" } },
];

export const LINE_PRESETS: ShapePreset[] = [
  { key: "line", label: "Line", shape: { type: "line" } },
  { key: "dashed", label: "Dashed", shape: { type: "line", dash: true } },
  { key: "arrow", label: "Arrow", shape: { type: "arrow" } },
  { key: "arrow2", label: "Two-way", shape: { type: "arrow", arrowStart: true } },
  { key: "arrowDash", label: "Dashed arrow", shape: { type: "arrow", dash: true } },
];
