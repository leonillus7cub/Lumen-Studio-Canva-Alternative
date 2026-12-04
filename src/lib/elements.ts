import { nanoid } from "nanoid";
import type { ChartElement, FrameElement, ImageElement, ShapeElement, SvgElement, TableElement, TextElement } from "./types";

const base = { rotation: 0, opacity: 1 };

export function makeText(p: Partial<TextElement> & { text: string }): TextElement {
  return {
    id: nanoid(10),
    type: "text",
    x: 100,
    y: 100,
    width: 600,
    height: 80,
    fontFamily: "Inter",
    fontSize: 48,
    fontStyle: "normal",
    textDecoration: "",
    fill: "#1f2937",
    align: "left",
    lineHeight: 1.2,
    letterSpacing: 0,
    ...base,
    ...p,
  };
}

export function makeShape(type: ShapeElement["type"], p: Partial<ShapeElement> = {}): ShapeElement {
  const isLine = type === "line" || type === "arrow";
  return {
    id: nanoid(10),
    type,
    x: 100,
    y: 100,
    width: 240,
    height: isLine ? 0 : 240,
    fill: isLine ? "transparent" : "#7c5cff",
    stroke: isLine ? "#1d1b33" : "#1d1b33",
    strokeWidth: isLine ? 8 : 0,
    cornerRadius: 0,
    ...base,
    ...p,
  };
}

export function makeImage(src: string, w: number, h: number, p: Partial<ImageElement> = {}): ImageElement {
  return { id: nanoid(10), type: "image", src, x: 100, y: 100, width: w, height: h, cornerRadius: 0, ...base, ...p };
}

export function makeFrame(kind: string, color: string, p: Partial<FrameElement> = {}): FrameElement {
  return { id: nanoid(10), type: "frame", kind, color, x: 100, y: 100, width: 300, height: 300, focusX: 0.5, focusY: 0.5, imgZoom: 1, ...base, ...p };
}

export function makeSvg(p: Omit<SvgElement, "id" | "type" | "rotation" | "opacity">): SvgElement {
  return { id: nanoid(10), type: "svg", ...base, ...p };
}

export function makeChart(p: Omit<ChartElement, "id" | "type" | "rotation" | "opacity">): ChartElement {
  return { id: nanoid(10), type: "chart", ...base, ...p };
}

export function makeTable(rows: number, cols: number, p: Partial<TableElement> = {}): TableElement {
  const cells = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => (r === 0 ? `Heading ${c + 1}` : "")));
  return {
    id: nanoid(10),
    type: "table",
    x: 100,
    y: 100,
    width: 600,
    height: rows * 70,
    cells,
    colWidths: Array(cols).fill(1),
    header: true,
    fill: "#ffffff",
    headerFill: "#7c5cff",
    stripe: "",
    stroke: "#d6d3e4",
    strokeWidth: 2,
    textColor: "#1d1b33",
    headerTextColor: "#ffffff",
    fontFamily: "Inter",
    fontSize: 24,
    align: "left",
    ...base,
    ...p,
  };
}
