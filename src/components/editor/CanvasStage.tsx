"use client";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { pushEscape } from "@/lib/useEscape";
import { cancelPreview } from "@/lib/animate";
import { Lock, Unlock, CopyPlus, Trash2, Ellipsis, RotateCw, Move } from "lucide-react";
import { Stage, Layer, Rect, Group, Text, TextPath, Ellipse, Line, Arrow, Path, Image as KImage, Transformer } from "react-konva";
import Konva from "konva";
import { loadPrivateFonts } from "@/lib/fonts";
import { loadUserFonts } from "@/lib/userFonts";
import { useEditor, MIN_SIZE, pageSize } from "@/lib/store";
import { stageHandle } from "@/lib/stageRef";
import { SNAP, nearest, snapBox, snapLines, type Box } from "@/lib/snap";
import { cropEdge, type Side } from "@/lib/crop";
import { shapePathData } from "@/lib/shapes";
import { chartPrims, coverRect, frameOf, konvaGradient, placeholderPrims, svgPrims, tablePrims } from "@/lib/prims";
import { uploadImage } from "@/lib/storage";
import { KonvaPrims } from "./Prims";
import { fillFrame, imageSize } from "./helpers";
import { makeImage } from "@/lib/elements";
import type { Page, DesignElement, ImageElement, ShapeElement, TextElement, FrameElement, SvgElement, ChartElement, TableElement } from "@/lib/types";

function useHtmlImage(src: string) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!src) return setImg(null);
    const i = new window.Image();
    if (!src.startsWith("data:") && !src.startsWith("blob:")) i.crossOrigin = "anonymous";
    i.onload = () => setImg(i);
    i.src = src;
  }, [src]);
  return img;
}

function ImageNode({ el }: { el: ImageElement }) {
  const img = useHtmlImage(el.src);
  const ref = useRef<Konva.Image>(null);
  const f = el.filters;
  useEffect(() => {
    const node = ref.current;
    if (!node || !img) return;
    if (f && (f.brightness || f.contrast || f.blur || f.grayscale)) {
      node.cache({ pixelRatio: 1 });
    } else {
      node.clearCache();
    }
    node.getLayer()?.batchDraw();
  }, [img, f, el.width, el.height, el.crop]);
  const filters: ((d: ImageData) => void)[] = [];
  if (f?.brightness) filters.push(Konva.Filters.Brighten);
  if (f?.contrast) filters.push(Konva.Filters.Contrast);
  if (f?.blur) filters.push(Konva.Filters.Blur);
  if (f?.grayscale) filters.push(Konva.Filters.Grayscale);
  return (
    <KImage
      ref={ref}
      image={img ?? undefined}
      width={el.width}
      height={el.height}
      cornerRadius={el.cornerRadius}
      crop={el.crop}
      filters={filters}
      brightness={f?.brightness ?? 0}
      contrast={f?.contrast ?? 0}
      blurRadius={f?.blur ?? 0}
    />
  );
}

function ShapeNode({ el }: { el: ShapeElement }) {
  const dash = el.dash ? [el.strokeWidth * 2.5, el.strokeWidth * 1.5] : undefined;
  const common = { fill: el.fill, stroke: el.stroke, strokeWidth: el.strokeWidth, dash, lineJoin: "round" as const };
  switch (el.type) {
    case "rect":
      return <Rect width={el.width} height={el.height} cornerRadius={el.cornerRadius} {...common} {...konvaGradient(el.gradient, el.width, el.height)} />;
    case "circle":
      return (
        <Ellipse
          x={el.width / 2}
          y={el.height / 2}
          radiusX={el.width / 2}
          radiusY={el.height / 2}
          {...common}
          {...konvaGradient(el.gradient, el.width, el.height, -el.width / 2, -el.height / 2)}
        />
      );
    case "line":
      return <Line points={[0, 0, el.width, 0]} stroke={el.stroke} strokeWidth={el.strokeWidth} dash={dash} lineCap={el.dash ? "butt" : "round"} hitStrokeWidth={30} />;
    case "arrow":
      return (
        <Arrow
          points={[0, 0, el.width, 0]}
          stroke={el.stroke}
          fill={el.stroke}
          strokeWidth={el.strokeWidth}
          dash={dash}
          pointerAtBeginning={!!el.arrowStart}
          pointerLength={el.strokeWidth * 2.5}
          pointerWidth={el.strokeWidth * 2.5}
          lineCap="round"
          hitStrokeWidth={30}
        />
      );
    default: {
      // "path" plus legacy "triangle" / "star" elements
      const kind = el.type === "path" ? el.kind : el.type;
      return <Path data={shapePathData({ ...el, kind })} fillRule="evenodd" {...common} {...konvaGradient(el.gradient, el.width, el.height)} />;
    }
  }
}

/** Invisible box so thin icons and charts are easy to click. */
const HitBox = ({ w, h }: { w: number; h: number }) => <Rect width={w} height={h} fill="rgba(0,0,0,0)" />;

function SvgNode({ el }: { el: SvgElement }) {
  const prims = useMemo(() => svgPrims(el), [el]);
  return (
    <>
      <HitBox w={el.width} h={el.height} />
      <Group scaleX={el.width / el.vbW} scaleY={el.height / el.vbH} listening={false}>
        <KonvaPrims prims={prims} />
      </Group>
    </>
  );
}

function ChartNode({ el }: { el: ChartElement }) {
  const prims = useMemo(() => chartPrims(el), [el]);
  return (
    <>
      <HitBox w={el.width} h={el.height} />
      <KonvaPrims prims={prims} />
    </>
  );
}

function TableNode({ el }: { el: TableElement }) {
  const prims = useMemo(() => tablePrims(el), [el]);
  return (
    <>
      <HitBox w={el.width} h={el.height} />
      <KonvaPrims prims={prims} />
    </>
  );
}

function FrameNode({ el, adjusting, highlight, zoom }: { el: FrameElement; adjusting: boolean; highlight: boolean; zoom: number }) {
  const img = useHtmlImage(el.src ?? "");
  const g = useMemo(() => frameOf(el), [el]);
  const clip = useMemo(() => (typeof Path2D !== "undefined" ? new Path2D(g.clip) : null), [g.clip]);
  const iw = el.imgW || img?.naturalWidth || 1;
  const ih = el.imgH || img?.naturalHeight || 1;
  const cover = img ? coverRect(g.win, iw, ih, el.imgZoom, el.focusX, el.focusY) : null;
  const { updateElement, checkpoint } = useEditor.getState();
  const clampDrag = (node: Konva.Node) => {
    if (!cover) return { fx: 0.5, fy: 0.5 };
    const ex = g.win.w - cover.width;
    const ey = g.win.h - cover.height;
    const fx = ex ? Math.min(1, Math.max(0, (node.x() - g.win.x) / ex)) : 0.5;
    const fy = ey ? Math.min(1, Math.max(0, (node.y() - g.win.y) / ey)) : 0.5;
    node.x(g.win.x + ex * fx);
    node.y(g.win.y + ey * fy);
    return { fx, fy };
  };
  return (
    <>
      <HitBox w={el.width} h={el.height} />
      <KonvaPrims prims={g.back} />
      {adjusting && img && cover && <KImage image={img} {...cover} opacity={0.3} listening={false} />}
      <Group
        clipFunc={() => (clip ? [clip] : undefined)}
        ref={(node) => {
          // Bounds = the frame window, not the (larger) image hidden by the clip
          if (!node) return;
          const box = { x: g.win.x, y: g.win.y, width: g.win.w, height: g.win.h };
          const n = node as unknown as { getClientRect: (c?: { skipTransform?: boolean; relativeTo?: Konva.Container }) => typeof box; _transformedRect: (r: typeof box, rel?: Konva.Container) => typeof box };
          n.getClientRect = (c = {}) => (c.skipTransform ? box : n._transformedRect(box, c.relativeTo));
        }}
      >
        {img && cover ? (
          <KImage
            image={img}
            {...cover}
            draggable={adjusting}
            onDragStart={(e) => {
              e.cancelBubble = true;
              checkpoint();
            }}
            onDragMove={(e) => {
              e.cancelBubble = true;
              clampDrag(e.target);
            }}
            onDragEnd={(e) => {
              e.cancelBubble = true;
              const { fx, fy } = clampDrag(e.target);
              updateElement(el.id, { focusX: fx, focusY: fy } as Partial<FrameElement>, false);
            }}
          />
        ) : (
          <KonvaPrims prims={placeholderPrims(g.win, el.kind && ["polaroid", "stamp", "film", "phone", "tablet", "laptop", "browser"].includes(el.kind) ? "#d9d6e6" : el.color)} />
        )}
      </Group>
      <KonvaPrims prims={g.front} />
      {(highlight || adjusting) && <Path data={g.clip} stroke="#7c5cff" strokeWidth={3 / zoom} dash={adjusting ? [8 / zoom, 5 / zoom] : undefined} listening={false} />}
    </>
  );
}

/** Width of the text on one line per paragraph (capped at the page width), plus a hair for italic overhang. */
const measurer = typeof window !== "undefined" ? new Konva.Text({}) : null;
/** Konva keeps the old measurements when no attribute changed, even though the font has since loaded. */
const remeasure = (t: Konva.Text) => (t as unknown as { _setTextData: () => void })._setTextData();
export function fitTextWidth(el: TextElement, maxW: number) {
  if (!measurer) return el.width;
  measurer.setAttrs({
    text: el.text || " ",
    fontFamily: el.fontFamily,
    fontSize: el.fontSize,
    fontStyle: el.fontStyle,
    letterSpacing: el.letterSpacing,
    lineHeight: el.lineHeight,
    width: undefined,
    wrap: "none",
  });
  remeasure(measurer);
  return Math.min(maxW, Math.ceil(measurer.width() + Math.max(2, el.fontSize * 0.04)));
}

/** The text as displayed: case and list markers are display-only, the stored text is untouched. */
export function displayText(el: TextElement) {
  let t = el.text;
  if (el.textCase === "upper") t = t.toUpperCase();
  else if (el.textCase === "lower") t = t.toLowerCase();
  else if (el.textCase === "title") t = t.toLowerCase().replace(/(^|\s)(\S)/g, (_, a, b) => a + b.toUpperCase());
  if (el.textCase === "sentence") t = t.toLowerCase().replace(/(^|[.!?]\s+|\n)(\S)/g, (_, a, b) => a + b.toUpperCase());
  else if (el.textCase === "camel") t = t.split("\n").map((line) => line.toLowerCase().replace(/[^\p{L}\p{N}]+(\p{L}|\p{N})/gu, (_, c) => c.toUpperCase()).replace(/[^\p{L}\p{N}]+$/u, "")).join("\n");
  if (el.list) t = t.split("\n").map((l, i) => (el.list === "bullet" ? "\u2022 " : `${i + 1}. `) + l).join("\n");
  return t;
}

/** Geometry of curved text. curve > 0 arches up (text on top of the circle), < 0 curves down; ±100 closes a full circle. */
export function arcGeometry(el: TextElement, curve = el.curve ?? 0) {
  const fs = el.fontSize;
  if (measurer) {
    measurer.setAttrs({
      text: displayText(el).replace(/\n/g, " ") || " ",
      fontFamily: el.fontFamily,
      fontSize: fs,
      fontStyle: el.fontStyle,
      letterSpacing: el.letterSpacing,
      width: undefined,
      wrap: "none",
    });
    remeasure(measurer);
  }
  const tw = Math.max(10, measurer ? measurer.width() : el.width);
  const theta = Math.min(Math.PI * 2 - 0.02, Math.max(0.05, (Math.abs(curve) / 100) * Math.PI * 2));
  const half = theta / 2;
  const up = curve > 0;
  const r = tw / theta;
  const sag = r * (1 - Math.cos(half));
  const big = theta > Math.PI;
  const outward = up ? fs * 0.85 : fs * 0.25; // glyphs stick out of the circle when the text is on top
  const width = (big ? 2 * r : 2 * r * Math.sin(half)) + 2 * outward * (big ? 1 : Math.sin(half)) + fs * 0.2;
  const height = fs * 1.1 + sag + (up && big ? fs * 0.85 * -Math.cos(half) : 0);
  // centre of the circle inside a box of exactly `width` × `height` (box x is always width / 2)
  const cy = up ? fs * 0.85 + r : fs * 0.85 - r * Math.cos(half);
  return { r, theta, up, sag, tw, cy, width: Math.ceil(width), height: Math.ceil(height) };
}

function TextNode({ el, hidden }: { el: TextElement; hidden: boolean }) {
  const text = displayText(el);
  const k = (el.effectIntensity ?? 50) / 100;
  const ec = el.effectColor || "#7c5cff";
  const fx = el.effect ?? "none";
  const common = {
    text,
    fontFamily: el.fontFamily,
    fontSize: el.fontSize,
    fontStyle: el.fontStyle,
    textDecoration: el.textDecoration,
    align: el.align,
    lineHeight: el.lineHeight,
    letterSpacing: el.letterSpacing,
  };
  const w = el.width;
  const u = Math.max(1, el.fontSize * 0.06); // unit scaled to the font
  const opacity = hidden ? 0 : 1;

  // curved text: a single line laid on an arc (±100 = a full circle)
  if (el.curve && measurer) {
    const g = arcGeometry(el);
    const { r, theta, up } = g;
    const half = theta / 2;
    const lift = Math.max(0, (el.height - g.height) / 2); // keep the arc centred in its box
    const top = el.fontSize * 0.85 + lift; // baseline height of the arc's highest point
    // up: the circle's centre sits below the apex; down: its centre sits above the lowest point
    const centerY = up ? top + r : top - r * Math.cos(half);
    const cx = w / 2;
    const sy = up ? centerY - r * Math.cos(half) : centerY + r * Math.cos(half);
    const sx = cx - r * Math.sin(half);
    const ex = cx + r * Math.sin(half);
    const data = `M ${sx} ${sy} A ${r} ${r} 0 ${theta > Math.PI ? 1 : 0} ${up ? 1 : 0} ${ex} ${sy}`;
    const pathProps = { data, text: common.text, fontFamily: el.fontFamily, fontSize: el.fontSize, fontStyle: el.fontStyle, letterSpacing: el.letterSpacing, textBaseline: "alphabetic" };
    return <TextPath {...pathProps} fill={el.fill} opacity={opacity} {...fxProps(fx, el, k, ec, u)} />;
  }

  const layers: React.ReactNode[] = [];
  const copy = (key: string, extra: Record<string, unknown>) => <Text key={key} {...common} width={w} listening={false} opacity={opacity} {...extra} />;
  if (fx === "background") {
    // The highlight grows past the text box on every side; intensity makes it roomier (taller top and bottom).
    const padY = el.fontSize * (0.18 + 0.5 * k);
    const padX = el.fontSize * (0.22 + 0.35 * k);
    layers.push(<Rect key="bg" x={-padX} y={-padY} width={w + padX * 2} height={el.height + padY * 2} fill={ec} cornerRadius={Math.min(el.fontSize * (0.15 + 0.4 * k), (el.height + padY * 2) / 2)} opacity={opacity} listening={false} />);
  }
  if (fx === "echo") {
    layers.push(copy("e2", { x: u * 5 * k * 2, y: u * 5 * k * 2, fill: ec, opacity: opacity * 0.35 }));
    layers.push(copy("e1", { x: u * 2.5 * k * 2, y: u * 2.5 * k * 2, fill: ec, opacity: opacity * 0.6 }));
  }
  if (fx === "glitch") {
    layers.push(copy("g1", { x: -u * 1.5 * k * 2, fill: "#00e5ff" }));
    layers.push(copy("g2", { x: u * 1.5 * k * 2, fill: "#ff2bd6" }));
  }
  if (fx === "splice") layers.push(copy("s1", { x: u * 2.5 * k * 2, y: u * 2.5 * k * 2, fill: ec }));
  layers.push(
    <Text key="main" {...common} width={w} fill={el.fill} opacity={opacity} {...fxProps(fx, el, k, ec, u)} />,
  );
  return <>{layers}</>;
}

/** The color with transparency applied (hex, rgb() or a named color). */
function withAlpha(color: string, alpha: number) {
  if (alpha >= 1) return color;
  const c = Konva.Util.colorToRGBA(color);
  return c ? `rgba(${c.r},${c.g},${c.b},${c.a * alpha})` : color;
}

/** Konva props that turn a text node into the chosen effect (shadow / stroke / fill). */
function fxProps(fx: string, el: TextElement, k: number, ec: string, u: number): Record<string, unknown> {
  switch (fx) {
    case "drop":
      return { shadowColor: ec, shadowBlur: u * 3 * k * 2, shadowOffset: { x: u * 2.5 * k * 2, y: u * 2.5 * k * 2 }, shadowOpacity: 0.7 };
    case "glow":
      return { shadowColor: ec, shadowBlur: u * 9 * k * 2, shadowOffset: { x: 0, y: 0 }, shadowOpacity: 1 };
    case "outline":
      return { stroke: withAlpha(ec, (el.effectOpacity ?? 100) / 100), strokeWidth: u * 1.2 * k * 2, fillAfterStrokeEnabled: false, lineJoin: "round" };
    case "hollow":
      return { fill: "rgba(0,0,0,0)", stroke: el.fill, strokeWidth: Math.max(1, u * 0.7 * k * 2), lineJoin: "round" };
    case "neon":
      return { fill: "#ffffff", stroke: ec, strokeWidth: u * 0.5, shadowColor: ec, shadowBlur: u * 10 * k * 2, shadowOffset: { x: 0, y: 0 }, shadowOpacity: 1 };
    case "splice":
      return { fill: "rgba(0,0,0,0)", stroke: el.fill, strokeWidth: Math.max(1, u * 0.7), lineJoin: "round" };
    default:
      return {};
  }
}

/** Page container under a screen point (the pages are separate canvases). */
function pageAt(clientX: number, clientY: number): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>("[data-page]")) {
    const r = el.getBoundingClientRect();
    if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) return el;
  }
  return null;
}

/** Floating picture of the dragged element, shown while it travels outside its own page. */
const ghost: { img: HTMLImageElement | null; dx: number; dy: number } = { img: null, dx: 0, dy: 0 };
function showGhost(node: Konva.Node, clientX: number, clientY: number) {
  if (!ghost.img) {
    const stage = node.getStage()!;
    const box = node.getClientRect(); // screen px relative to the stage container
    const cr = stage.container().getBoundingClientRect();
    const img = document.createElement("img");
    img.src = node.toDataURL({ pixelRatio: Math.min(1, Math.sqrt(4_000_000 / Math.max(1, box.width * box.height))) });
    Object.assign(img.style, { position: "fixed", pointerEvents: "none", zIndex: "120", opacity: "0.85", width: box.width + "px", height: box.height + "px", filter: "drop-shadow(0 6px 16px rgba(15,23,42,.25))" });
    ghost.dx = cr.left + box.x - clientX;
    ghost.dy = cr.top + box.y - clientY;
    document.body.appendChild(img);
    ghost.img = img;
  }
  ghost.img.style.left = clientX + ghost.dx + "px";
  ghost.img.style.top = clientY + ghost.dy + "px";
  ghost.img.style.display = "block";
}
function hideGhost(remove = false) {
  if (!ghost.img) return;
  if (remove) {
    ghost.img.remove();
    ghost.img = null;
  } else ghost.img.style.display = "none";
}

export default function CanvasStage({ page, readOnly = false }: { page: Page; readOnly?: boolean }) {
  const design = useEditor((s) => s.design)!;
  const { width: pw, height: ph } = pageSize(design, page);
  const zoom = useEditor((s) => s.zoom);
  const activePageId = useEditor((s) => s.activePageId);
  const isActive = activePageId === page.id;
  const selectedIds = useEditor((s) => (s.activePageId === page.id ? s.selectedIds : EMPTY));
  const editingTextId = useEditor((s) => s.editingTextId);
  const { select, updateElement, setEditingText, checkpoint, updatePage } = useEditor.getState();
  const stageRef = useRef<Konva.Stage>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const [guides, setGuides] = useState<{ v: number | null; h: number | null }>({ v: null, h: null });
  const [dropFrame, setDropFrame] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const hoverId = useEditor((s) => s.hoverId);
  const draggingRef = useRef(false);
  const droppedElsewhere = useRef(false);
  const frameEditId = useEditor((s) => s.frameEditId);
  const elements = page.elements;
  const pageLocked = !!page.locked;

  useEffect(() => {
    const st = stageRef.current;
    if (st) stageHandle.stages.set(page.id, st);
    return () => {
      stageHandle.stages.delete(page.id);
    };
  }, [page.id]);
  useEffect(() => {
    stageHandle.zoom = zoom;
  }, [zoom]);

  // Zoomed far in, a canvas for the whole page would be too large for the browser (or very blurry), so the
  // stage then covers just the part on screen, plus a margin, and moves as you scroll.
  const pageRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const windowed = pw * zoom * ph * zoom > 12_000_000;
  // No dependency list on purpose: any render can move the page. setView only changes when the area does.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (!windowed) return setView(null);
    const place = () => {
      const r = pageRef.current?.getBoundingClientRect();
      if (!r) return;
      const span = (offset: number, screen: number, size: number) => {
        const from = Math.min(size - 1, Math.max(0, Math.floor((-offset - 256) / 128) * 128));
        const to = Math.min(size, Math.ceil((screen - offset + 256) / 128) * 128);
        return [from, Math.max(1, to - from)];
      };
      const [x, w] = span(r.left, window.innerWidth, pw * zoom);
      const [y, h] = span(r.top, window.innerHeight, ph * zoom);
      setView((v) => (v && v.x === x && v.y === y && v.w === w && v.h === h ? v : { x, y, w, h }));
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  });

  // Keep canvas memory in check on every device: cap the pixel density (phones/retina screens would otherwise
  // use 4× the memory) and shrink the canvases of pages that are scrolled far out of view.
  const visibleRef = useRef(true);
  const fitPixels = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const cssArea = Math.max(1, stage.width() * stage.height());
    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    const ratio = visibleRef.current ? Math.max(0.5, Math.min(dpr, 2, Math.sqrt(12_000_000 / cssArea))) : 0.15;
    stage.getLayers().forEach((l) => {
      if (l.getCanvas().getPixelRatio() !== ratio) {
        l.getCanvas().setPixelRatio(ratio);
        l.getHitCanvas().setPixelRatio(visibleRef.current ? 1 : 0.15);
        l.batchDraw();
      }
    });
  }, []);
  useEffect(() => {
    fitPixels();
  }, [zoom, page.id, fitPixels, elements.length, view?.w, view?.h]);
  useEffect(() => {
    const host = stageRef.current?.container().parentElement;
    if (!host || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([en]) => {
        visibleRef.current = en.isIntersecting;
        fitPixels();
      },
      { rootMargin: "800px" }
    );
    io.observe(host);
    return () => io.disconnect();
  }, [fitPixels]);

  // Attach transformer to selected nodes
  useEffect(() => {
    const stage = stageRef.current;
    const tr = trRef.current;
    if (!stage || !tr) return;
    const nodes = selectedIds
      .map((id) => stage.findOne("#" + id))
      .filter((n): n is Konva.Node => !!n && !elements.find((e) => e.id === n.id())?.locked);
    tr.nodes(editingTextId || pageLocked || frameEditId ? [] : nodes);
    tr.getLayer()?.batchDraw();
  }, [selectedIds, elements, editingTextId, pageLocked, frameEditId]);

  // Redraw once web fonts finish loading so text measures correctly
  const [fontsTick, setFontsTick] = useState(0);
  const [measured, setMeasured] = useState(0); // goes up once the fonts in use are ready to be measured
  useEffect(() => {
    loadPrivateFonts();
    loadUserFonts();
    const bump = () => setFontsTick((n) => n + 1);
    window.addEventListener("lumen-fonts-changed", bump);
    return () => window.removeEventListener("lumen-fonts-changed", bump);
  }, []);
  useEffect(() => {
    // Pass the real text so unicode-range subsets (Khmer, etc.) are fetched too, not just Latin.
    const used = new Map<string, string>();
    for (const e of elements) {
      if (e.type !== "text") continue;
      const t = e as TextElement;
      const f = `${t.fontStyle.replace("normal", "")} 48px "${t.fontFamily}"`.trim();
      used.set(f, (used.get(f) ?? "") + t.text);
    }
    Promise.all(Array.from(used, ([f, txt]) => document.fonts.load(f, txt.slice(0, 400)).catch(() => []))).then(() => {
      stageRef.current?.find("Text").forEach((t) => remeasure(t as Konva.Text));
      stageRef.current?.batchDraw();
      setMeasured((n) => n + 1);
    });
  }, [elements, fontsTick]);

  const onSelect = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>, id: string) => {
    e.cancelBubble = true;
    if (pageLocked) return select([], page.id);
    const st = useEditor.getState();
    // Paste copied style onto the clicked element
    if (st.styleClip && !("button" in e.evt && e.evt.button === 2)) {
      const target = elements.find((x) => x.id === id);
      if (target && target.type === st.styleClip.type) updateElement(id, st.styleClip.style);
      st.setStyleClip(null);
    }
    const multi = e.evt.shiftKey || e.evt.ctrlKey || e.evt.metaKey;
    const cur = st.activePageId === page.id ? st.selectedIds : [];
    const groupId = elements.find((x) => x.id === id)?.groupId;
    const members = groupId ? elements.filter((x) => x.groupId === groupId).map((x) => x.id) : [id];
    if (multi) select(cur.includes(id) ? cur.filter((x) => !members.includes(x)) : [...cur, ...members.filter((x) => !cur.includes(x))], page.id);
    else if (!cur.includes(id)) select(members, page.id);
    else if (!isActive) select(cur, page.id);
  };

  /** Topmost frame under the pointer (design coordinates), ignoring `skip`. */
  const frameAtPointer = (skip?: string) => {
    const stage = stageRef.current;
    const pos = stage?.getRelativePointerPosition();
    if (!stage || !pos) return null;
    const layer = stage.getLayers()[0];
    for (const el of [...elements].reverse()) {
      if (el.type !== "frame" || el.id === skip || el.hidden || el.locked) continue;
      const node = stage.findOne("#" + el.id);
      if (!node) continue;
      const box = node.getClientRect({ relativeTo: layer });
      const { x, y } = pos;
      if (x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height) return el as FrameElement;
    }
    return null;
  };

  /** Bounds of an element on the page, ignoring shadows and borders. */
  const nodeBox = (n: Konva.Node): Box => n.getClientRect({ relativeTo: n.getLayer()!, skipShadow: true, skipStroke: true });
  const unionBox = (nodes: Konva.Node[]): Box => {
    const boxes = nodes.map(nodeBox);
    const x = Math.min(...boxes.map((r) => r.x));
    const y = Math.min(...boxes.map((r) => r.y));
    return { x, y, width: Math.max(...boxes.map((r) => r.x + r.width)) - x, height: Math.max(...boxes.map((r) => r.y + r.height)) - y };
  };
  /** Lines to stick to: the page and every element that isn't being moved. */
  const linesWithout = (ids: string[]) => {
    const others = elements
      .filter((x) => !x.hidden && !ids.includes(x.id))
      .map((x) => stageRef.current?.findOne("#" + x.id))
      .filter((n): n is Konva.Node => !!n)
      .map(nodeBox);
    return snapLines(others, pw, ph);
  };
  const draggedIds = (id: string) => (selectedIds.includes(id) ? selectedIds : [id]);

  const onDragMove = (e: Konva.KonvaEventObject<DragEvent>, el: DesignElement) => {
    if (e.target !== e.currentTarget) return;
    const ev = e.evt as unknown as MouseEvent;
    const over = ev?.clientX !== undefined ? pageAt(ev.clientX, ev.clientY) : null;
    const outside = !over || over.dataset.page !== page.id;
    if (outside) {
      // Travelling to another page: show a floating copy that isn't clipped by this page's edges
      showGhost(e.target, ev.clientX, ev.clientY);
      e.target.opacity(0);
      document.querySelectorAll<HTMLElement>("[data-page]").forEach((d) => (d.dataset.dropTarget = d === over ? "1" : ""));
      setGuides({ v: null, h: null });
      return;
    }
    hideGhost();
    e.target.opacity(el.opacity);
    document.querySelectorAll<HTMLElement>("[data-page]").forEach((d) => (d.dataset.dropTarget = ""));
    if (el.type === "image") {
      const f = frameAtPointer(el.id);
      setDropFrame(f ? f.id : null);
      if (f) return setGuides({ v: null, h: null });
    }
    // Several elements move as one block: only the first of them snaps, and it nudges all of them together.
    const ids = draggedIds(el.id);
    const moving = ids.map((id) => stageRef.current?.findOne("#" + id)).filter((n): n is Konva.Node => !!n && (n === e.target || n.isDragging()));
    if (moving[0] !== e.target) return;
    if (ev?.altKey) return setGuides({ v: null, h: null }); // hold Alt to place freely
    const snap = snapBox(unionBox(moving), linesWithout(ids), SNAP / zoom);
    moving.forEach((n) => n.position({ x: n.x() + snap.dx, y: n.y() + snap.dy }));
    setGuides({ v: snap.v, h: snap.h });
  };

  const onDragEnd = (e: Konva.KonvaEventObject<DragEvent>, el: DesignElement) => {
    if (e.target !== e.currentTarget) return;
    setGuides({ v: null, h: null });
    hideGhost(true);
    e.target.opacity(el.opacity);
    // Each dragged element ends its own drag. After a move to another page there is nothing left to do.
    if (droppedElsewhere.current) return void e.target.position({ x: el.x, y: el.y });
    document.querySelectorAll<HTMLElement>("[data-page]").forEach((d) => (d.dataset.dropTarget = ""));
    const ev = e.evt as unknown as MouseEvent;
    const over = ev?.clientX !== undefined ? pageAt(ev.clientX, ev.clientY) : null;
    if (over && over.dataset.page && over.dataset.page !== page.id) {
      const target = useEditor.getState().design?.pages.find((p) => p.id === over.dataset.page);
      if (target && !target.locked) {
        // Dropped on another page: move it there (Alt or Ctrl copies), keeping it where it was let go
        const src = pageRef.current!.getBoundingClientRect();
        const dst = over.getBoundingClientRect();
        const nx = (src.left + e.target.x() * zoom - dst.left) / zoom;
        const ny = (src.top + e.target.y() * zoom - dst.top) / zoom;
        const ids = draggedIds(el.id);
        const copy = ev.altKey || ev.ctrlKey || ev.metaKey;
        droppedElsewhere.current = true;
        e.target.position({ x: el.x, y: el.y });
        useEditor.getState().transferElements(ids, target.id, { dx: nx - el.x, dy: ny - el.y }, copy);
        return;
      }
    }
    if (!over) {
      // Let go outside every page: put it back
      hideGhost(true);
    }
    if (el.type === "image" && dropFrame) {
      // Dropped an image onto a frame: the frame takes the picture, the loose image goes away
      const target = dropFrame;
      setDropFrame(null);
      const img = el as ImageElement;
      imageSize(img.src).then(({ w, h }) => {
        updatePage(
          (p) => ({
            ...p,
            elements: p.elements
              .filter((x) => x.id !== el.id)
              .map((x) => (x.id === target ? ({ ...x, src: img.src, imgW: w, imgH: h, focusX: 0.5, focusY: 0.5, imgZoom: 1 } as FrameElement) : x)),
          }),
          true,
          page.id
        );
        select([target], page.id);
      });
      return;
    }
    // Konva already moved every selected node, so save where each one ended up (dragStart made the undo point).
    const ids = draggedIds(el.id);
    updatePage(
      (p) => ({
        ...p,
        elements: p.elements.map((x) => {
          const node = ids.includes(x.id) ? stageRef.current?.findOne("#" + x.id) : null;
          return node ? { ...x, x: node.x(), y: node.y() } : x;
        }),
      }),
      false,
      page.id
    );
  };

  // Resizing sticks to the same lines as dragging
  const resizeFrom = useRef<{ box: Box; lines: { xs: number[]; ys: number[] } } | null>(null);
  const onResizeStart = () => {
    checkpoint();
    const nodes = trRef.current?.nodes() ?? [];
    const straight = nodes.length > 0 && nodes.every((n) => Math.abs(n.rotation()) < 0.5);
    resizeFrom.current = straight ? { box: unionBox(nodes), lines: linesWithout(nodes.map((n) => n.id())) } : null;
  };
  /** Konva asks where the dragged resize handle may go (screen px inside the stage). */
  const snapAnchor = (_old: { x: number; y: number }, pos: { x: number; y: number }, e: MouseEvent) => {
    const tr = trRef.current;
    const from = resizeFrom.current;
    const anchor = tr?.getActiveAnchor() ?? "";
    if (!tr || !from || anchor === "rotater" || e.altKey) return pos;
    const left = anchor.includes("left");
    const top = anchor.includes("top");
    const sideX = left || anchor.includes("right");
    const sideY = top || anchor.includes("bottom");
    const { x: ox, y: oy } = stageRef.current!.position();
    const sx = sideX ? nearest([(pos.x - ox) / zoom], from.lines.xs, SNAP / zoom) : { delta: 0, line: null };
    const sy = sideY ? nearest([(pos.y - oy) / zoom], from.lines.ys, SNAP / zoom) : { delta: 0, line: null };
    const next = { x: pos.x + sx.delta * zoom, y: pos.y + sy.delta * zoom };
    let v = sx.line;
    let h = sy.line;
    // A corner that keeps the aspect ratio can only slide along the diagonal: snap one axis and derive the other.
    if (sideX && sideY && tr.keepRatio() && (v !== null || h !== null)) {
      const { box } = from;
      const fx = (left ? box.x + box.width : box.x) * zoom + ox; // the opposite corner stays put
      const fy = (top ? box.y + box.height : box.y) * zoom + oy;
      const ratio = box.height / box.width;
      if (v !== null && (h === null || Math.abs(sx.delta) <= Math.abs(sy.delta))) {
        next.y = fy + (top ? -1 : 1) * Math.abs(next.x - fx) * ratio;
        h = null;
      } else {
        next.x = fx + (left ? -1 : 1) * (Math.abs(next.y - fy) / ratio);
        v = null;
      }
    }
    setGuides({ v, h });
    return next;
  };

  const onTransformEnd = (el: DesignElement, node: Konva.Node) => {
    const sx = node.scaleX();
    const sy = node.scaleY();
    node.scaleX(1);
    node.scaleY(1);
    const patch: Partial<DesignElement> = {
      x: node.x(),
      y: node.y(),
      rotation: node.rotation(),
      width: Math.max(MIN_SIZE, el.width * sx),
      height: el.type === "line" || el.type === "arrow" ? 0 : Math.max(MIN_SIZE, el.height * sy),
    };
    if (el.type === "text") {
      const t = el as TextElement;
      const cornerScale = Math.abs(sy - 1) > 0.001;
      (patch as Partial<TextElement>).fontSize = cornerScale ? Math.max(1, Math.round(t.fontSize * sy * 100) / 100) : t.fontSize;
      // Dragging a side handle sets a fixed width (the text wraps inside it)
      if (!cornerScale && Math.abs(sx - 1) > 0.001) (patch as Partial<TextElement>).autoWidth = false;
    }
    updateElement(el.id, patch);
  };

  // Keep text boxes in sync with their text: height always, width too when the box hugs the text
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const pageW = useEditor.getState().design?.width ?? 1080;
    const patches = new Map<string, Partial<TextElement>>();
    for (const el of elements) {
      if (el.type !== "text") continue;
      const te = el as TextElement;
      const t = stage.findOne<Konva.Group>("#" + el.id)?.findOne<Konva.Text>("Text");
      if (!t) continue;
      const patch: Partial<TextElement> = {};
      if (te.autoWidth !== false) {
        const fit = fitTextWidth(te, pageW);
        const wraps = t.textArr.length > te.text.split("\n").length;
        if ((te.autoWidth === true || !wraps) && Math.abs(fit - te.width) > 1) {
          patch.width = fit;
          // keep the text where it is: left edge for left, centre for centre, right edge for right
          const rad = ((te.rotation || 0) * Math.PI) / 180;
          const shift = te.align === "center" ? (te.width - fit) / 2 : te.align === "right" ? te.width - fit : 0;
          patch.x = te.x + shift * Math.cos(rad);
          patch.y = te.y + shift * Math.sin(rad);
        }
      }
      if (Math.abs(t.height() - el.height) > 1 && patch.width === undefined) patch.height = t.height();
      if (Object.keys(patch).length) patches.set(el.id, patch);
    }
    if (!patches.size) return;
    useEditor.setState((s) => ({
      design: s.design && {
        ...s.design,
        pages: s.design.pages.map((p) =>
          p.id !== page.id ? p : { ...p, elements: p.elements.map((x) => (patches.has(x.id) ? ({ ...x, ...patches.get(x.id) } as DesignElement) : x)) }
        ),
      },
    }));
  }, [elements, page.id, measured]);

  const onDouble = (el: DesignElement) => {
    if (pageLocked || el.locked) return;
    const st = useEditor.getState();
    if (el.groupId && st.selectedIds.length > 1) {
      select([el.id], page.id); // double-click reaches inside a group
      if (el.type !== "text") return;
    }
    if (el.type === "text") setEditingText(el.id);
    else if (el.type === "image") st.setCrop(el.id);
    else if (el.type === "frame") {
      if ((el as FrameElement).src) st.setFrameEdit(st.frameEditId === el.id ? null : el.id);
      else window.dispatchEvent(new CustomEvent("lumen-frame-pick", { detail: el.id }));
    } else if (el.type === "table") setTimeout(() => window.dispatchEvent(new CustomEvent("lumen-table-edit", { detail: el.id })), 30);
  };

  // Drop images from the Uploads panel or from your computer onto the page (or straight into a frame)
  const onDropFiles = async (ev: React.DragEvent) => {
    if (readOnly || pageLocked) return;
    ev.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    stage.setPointersPositions(ev.nativeEvent);
    const frame = frameAtPointer();
    const pos = stage.getRelativePointerPosition() ?? { x: 0, y: 0 };
    const urls: string[] = [];
    const dragged = ev.dataTransfer.getData("text/lumen-image");
    if (dragged) urls.push(dragged);
    else
      for (const f of Array.from(ev.dataTransfer.files)) {
        if (!f.type.startsWith("image/")) continue;
        urls.push((await uploadImage(f, f.name)).url);
      }
    const st = useEditor.getState();
    for (const [i, url] of urls.entries()) {
      const { w, h } = await imageSize(url);
      if (frame && i === 0) {
        fillFrame(frame.id, url, w, h);
        st.select([frame.id], page.id);
        continue;
      }
      const max = Math.min(pw, ph) * 0.5;
      const s = Math.min(1, max / Math.max(w, h));
      st.select([], page.id);
      st.addElement(makeImage(url, w * s, h * s, { x: pos.x - (w * s) / 2 + i * 30, y: pos.y - (h * s) / 2 + i * 30 }));
    }
  };

  // Drag a side of an image to crop it (the corners still resize; double-click still opens the crop window)
  const startCrop = (e: React.PointerEvent, el: ImageElement, side: Side) => {
    e.preventDefault();
    e.stopPropagation();
    const picture = stageRef.current?.findOne<Konva.Group>("#" + el.id)?.findOne<Konva.Image>("Image")?.image() as HTMLImageElement | undefined;
    if (!picture) return;
    const natural = { w: picture.naturalWidth, h: picture.naturalHeight };
    const horizontal = side === "left" || side === "right";
    const sign = side === "right" || side === "bottom" ? 1 : -1;
    const rad = ((el.rotation || 0) * Math.PI) / 180;
    const [ux, uy] = horizontal ? [Math.cos(rad), Math.sin(rad)] : [-Math.sin(rad), Math.cos(rad)];
    const startSize = horizontal ? el.width : el.height;
    const lines = linesWithout([el.id]);
    const sx = e.clientX;
    const sy = e.clientY;
    let started = false;
    const move = (ev: PointerEvent) => {
      if (!started) useEditor.getState().checkpoint(); // one undo step per drag, none for a plain click
      started = true;
      let size = startSize + (sign * ((ev.clientX - sx) * ux + (ev.clientY - sy) * uy)) / zoom;
      if (!el.rotation && !ev.altKey) {
        const start = horizontal ? el.x : el.y;
        const edge = sign > 0 ? start + size : start + startSize - size;
        const snap = nearest([edge], horizontal ? lines.xs : lines.ys, SNAP / zoom);
        size += sign * snap.delta;
        setGuides(horizontal ? { v: snap.line, h: null } : { v: null, h: snap.line });
      }
      useEditor.getState().updateElement(el.id, cropEdge(el, side, Math.max(20, size), natural) as Partial<ImageElement>, false);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      release();
      setGuides({ v: null, h: null });
    };
    const release = pushEscape(() => {
      up();
      const { x, y, width, height, crop } = el;
      if (started) useEditor.getState().updateElement(el.id, { x, y, width, height, crop } as Partial<ImageElement>, false);
    });
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };
  const selectedImage = selectedIds.length === 1 ? (elements.find((x) => x.id === selectedIds[0] && x.type === "image") as ImageElement | undefined) : undefined;

  const editing = elements.find((e) => e.id === editingTextId) as TextElement | undefined;
  const clickEmpty = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (e.target === e.target.getStage() || e.target.name() === "page-bg") {
      select([], page.id);
      useEditor.getState().setStyleClip(null);
    }
  };

  return (
    <div
      ref={pageRef}
      data-page={page.id}
      className={`relative shrink-0 shadow-[0_8px_40px_rgba(15,23,42,0.18)] data-[drop-target=1]:outline data-[drop-target=1]:outline-4 data-[drop-target=1]:outline-[#7c5cff] ${page.hidden ? "opacity-40" : ""} ${isActive && !readOnly ? "outline outline-2 outline-offset-2 outline-[#7c5cff]/40" : ""}`}
      style={{ width: pw * zoom, height: ph * zoom }}
      onDragOver={(e) => {
        if (readOnly) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }}
      onDrop={onDropFiles}
    >
      <Stage
        ref={stageRef}
        // never the full size while windowed, not even for the one render before `view` is known:
        // allocating that huge canvas froze the app for a moment on every zoom past the limit
        width={windowed ? (view?.w ?? 1) : pw * zoom}
        height={windowed ? (view?.h ?? 1) : ph * zoom}
        x={windowed && view ? -view.x : 0}
        y={windowed && view ? -view.y : 0}
        style={windowed && view ? { position: "absolute", left: view.x, top: view.y } : undefined}
        scaleX={zoom}
        scaleY={zoom}
        onMouseDown={clickEmpty}
        onTouchStart={clickEmpty}
      >
        <Layer listening={!readOnly}>
          <Rect name="page-bg" x={0} y={0} width={pw} height={ph} fill={page.background} />
          {elements.map((el) => (
            <Group
              key={el.id}
              id={el.id}
              x={el.x}
              y={el.y}
              rotation={el.rotation}
              opacity={el.opacity}
              visible={!el.hidden}
              draggable={!el.locked && !pageLocked && editingTextId !== el.id && frameEditId !== el.id}
              onMouseDown={(e) => onSelect(e, el.id)}
              onMouseEnter={() => !readOnly && !draggingRef.current && useEditor.getState().setHover(el.id)}
              onMouseLeave={() => useEditor.getState().setHover(null)}
              onTap={(e) => onSelect(e, el.id)}
              onDragStart={(e) => { if (e.target === e.currentTarget) { if (!draggingRef.current) { checkpoint(); droppedElsewhere.current = false; } draggingRef.current = true; cancelPreview(el.id); setDragging(true); } }}
              onDragMove={(e) => onDragMove(e, el)}
              onDragEnd={(e) => { draggingRef.current = false; setDragging(false); onDragEnd(e, el); }}
              onTransformEnd={(e) => e.target === e.currentTarget && onTransformEnd(el, e.target)}
              onDblClick={() => onDouble(el)}
              onDblTap={() => onDouble(el)}
            >
              <Group
                scaleX={el.flipX ? -1 : 1}
                scaleY={el.flipY ? -1 : 1}
                x={el.flipX ? el.width : 0}
                y={el.flipY ? el.height : 0}
              >
                {el.type === "text" ? (
                  <TextNode el={el as TextElement} hidden={editingTextId === el.id} />
                ) : el.type === "image" ? (
                  <ImageNode el={el as ImageElement} />
                ) : el.type === "frame" ? (
                  <FrameNode el={el as FrameElement} adjusting={frameEditId === el.id} highlight={dropFrame === el.id} zoom={zoom} />
                ) : el.type === "svg" ? (
                  <SvgNode el={el as SvgElement} />
                ) : el.type === "chart" ? (
                  <ChartNode el={el as ChartElement} />
                ) : el.type === "table" ? (
                  <TableNode el={el as TableElement} />
                ) : (
                  <ShapeNode el={el as ShapeElement} />
                )}
              </Group>
            </Group>
          ))}
          {!readOnly && !dragging && (() => {
            const h = elements.find((e) => e.id === hoverId && !e.hidden);
            if (!h || selectedIds.includes(h.id)) return null;
            return (
              <Group x={h.x} y={h.y} rotation={h.rotation} listening={false}>
                <Rect width={h.width} height={Math.max(h.height, 2)} stroke="#7c5cff" strokeWidth={2 / zoom} listening={false} />
              </Group>
            );
          })()}
          {guides.v !== null && (
            <Line name="guide" points={[guides.v, 0, guides.v, ph]} stroke="#ff3d8b" strokeWidth={1 / zoom} dash={[6 / zoom, 4 / zoom]} />
          )}
          {guides.h !== null && (
            <Line name="guide" points={[0, guides.h, pw, guides.h]} stroke="#ff3d8b" strokeWidth={1 / zoom} dash={[6 / zoom, 4 / zoom]} />
          )}
          {!readOnly && <Transformer
            ref={trRef}
            rotateEnabled={selectedIds.length > 1}
            enabledAnchors={selectedImage ? CORNERS : ALL_ANCHORS}
            keepRatio={selectedIds.some((id) => ["image", "frame", "svg", "text"].includes(elements.find((e) => e.id === id)?.type ?? ""))}
            borderStroke="#7c5cff"
            anchorStroke="#7c5cff"
            anchorFill="#ffffff"
            anchorSize={12}
            anchorCornerRadius={6}
            anchorStrokeWidth={1.5}
            borderStrokeWidth={1.5}
            anchorStyleFunc={(a: Konva.Rect) => {
              const n = a.name();
              if (n.includes("middle-left") || n.includes("middle-right")) {
                a.width(8); a.height(22); a.offsetX(4); a.offsetY(11); a.cornerRadius(4);
              }
            }}
            rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]}
            boundBoxFunc={(oldB, newB) => (newB.width < MIN_SIZE * zoom || newB.height < MIN_SIZE * zoom ? oldB : newB)}
            onTransformStart={onResizeStart}
            onTransformEnd={() => setGuides({ v: null, h: null })}
            anchorDragBoundFunc={snapAnchor}
          />}
        </Layer>
      </Stage>
      {!readOnly && isActive && !dragging && !editing && selectedIds.length === 1 && (() => {
        const t = elements.find((e) => e.id === selectedIds[0]);
        if (!t || t.type !== "text" || t.hidden) return null;
        const cx = (t.x + t.width / 2) * zoom;
        const above = t.y * zoom > 64;
        const top = above ? t.y * zoom - 56 : (t.y + t.height) * zoom + 64;
        const Btn = ({ title, onClick, children }: { title: string; onClick: (e: React.MouseEvent<HTMLButtonElement>) => void; children: React.ReactNode }) => (
          <button title={title} onClick={onClick} className="flex h-8 w-8 items-center justify-center rounded-full text-[#2b2840] hover:bg-[#f1edff] hover:text-[#5b3ff0]">
            {children}
          </button>
        );
        return (
          <div
            onMouseDown={(e) => e.stopPropagation()}
            style={{ left: Math.max(60, Math.min(cx, pw * zoom - 60)), top, transform: "translateX(-50%)" }}
            className="absolute z-20 flex items-center gap-0.5 rounded-full border border-[#e7e5ef] bg-white px-1.5 py-1 shadow-lg"
          >
            <Btn title={t.locked ? "Unlock" : "Lock"} onClick={() => updateElement(t.id, { locked: !t.locked })}>
              {t.locked ? <Lock size={16} /> : <Unlock size={16} />}
            </Btn>
            <Btn title="Duplicate (Ctrl+D)" onClick={() => useEditor.getState().duplicateSelected()}>
              <CopyPlus size={16} />
            </Btn>
            <Btn title="Delete (Del)" onClick={() => useEditor.getState().removeSelected()}>
              <Trash2 size={16} />
            </Btn>
            <Btn
              title="More text tools"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                window.dispatchEvent(new CustomEvent("lumen-text-menu", { detail: { x: r.left, y: r.bottom + 6 } }));
              }}
            >
              <Ellipsis size={18} />
            </Btn>
          </div>
        );
      })()}
      {!readOnly && isActive && !dragging && !editing && selectedIds.length === 1 && (() => {
        const t = elements.find((e) => e.id === selectedIds[0]);
        if (!t || t.hidden || t.locked || pageLocked || t.type === "line" || t.type === "arrow") return null;
        const rad = ((t.rotation || 0) * Math.PI) / 180;
        const cs = Math.cos(rad);
        const sn = Math.sin(rad);
        const cx = t.x + (t.width / 2) * cs - (t.height / 2) * sn;
        const cy = t.y + (t.width / 2) * sn + (t.height / 2) * cs;
        const off = t.height / 2 + 30 / zoom; // just under the bottom edge, following the rotation
        const bx = cx - off * sn;
        const by = cy + off * cs;
        const startDrag = (e: React.PointerEvent<HTMLButtonElement>, mode: "rotate" | "move") => {
          e.preventDefault();
          e.stopPropagation();
          const box = (e.currentTarget.offsetParent as HTMLElement).getBoundingClientRect();
          const st = useEditor.getState();
          st.checkpoint();
          draggingRef.current = true;
          setDragging(true);
          const sx = e.clientX;
          const sy = e.clientY;
          const x0 = t.x;
          const y0 = t.y;
          const lines = linesWithout([t.id]);
          const move = (ev: PointerEvent) => {
            if (mode === "move") {
              const x = x0 + (ev.clientX - sx) / zoom;
              const y = y0 + (ev.clientY - sy) / zoom;
              const snap = !t.rotation && !ev.altKey ? snapBox({ x, y, width: t.width, height: t.height }, lines, SNAP / zoom) : { dx: 0, dy: 0, v: null, h: null };
              setGuides({ v: snap.v, h: snap.h });
              st.updateElement(t.id, { x: x + snap.dx, y: y + snap.dy }, false);
              return;
            }
            const px = (ev.clientX - box.left) / zoom;
            const py = (ev.clientY - box.top) / zoom;
            let deg = (Math.atan2(py - cy, px - cx) * 180) / Math.PI - 90;
            deg = ((deg % 360) + 360) % 360;
            const snap = Math.round(deg / 45) * 45;
            if (Math.abs(deg - snap) < 3) deg = snap % 360;
            const r = (deg * Math.PI) / 180;
            st.updateElement(
              t.id,
              {
                rotation: deg,
                x: cx - (t.width / 2) * Math.cos(r) + (t.height / 2) * Math.sin(r),
                y: cy - (t.width / 2) * Math.sin(r) - (t.height / 2) * Math.cos(r),
              },
              false
            );
          };
          const up = () => {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", up);
            draggingRef.current = false;
            setDragging(false);
            setGuides({ v: null, h: null });
          };
          window.addEventListener("pointermove", move);
          window.addEventListener("pointerup", up);
        };
        const cls = "flex h-8 w-8 items-center justify-center rounded-full border border-[#e7e5ef] bg-white text-[#2b2840] shadow-md hover:text-[#5b3ff0]";
        const at = (dx: number) => ({ left: (bx + dx * cs / zoom) * zoom, top: (by + dx * sn / zoom) * zoom, transform: "translate(-50%,-50%)" });
        return (
          <>
            <button title="Rotate" onPointerDown={(e) => startDrag(e, "rotate")} style={{ ...at(-20), cursor: "grab", touchAction: "none" }} className={"absolute z-20 " + cls}>
              <RotateCw size={15} />
            </button>
            <button title="Move" onPointerDown={(e) => startDrag(e, "move")} style={{ ...at(20), cursor: "move", touchAction: "none" }} className={"absolute z-20 " + cls}>
              <Move size={15} />
            </button>
          </>
        );
      })()}
      {!readOnly && isActive && !dragging && selectedImage && !selectedImage.locked && !selectedImage.hidden && !pageLocked && (() => {
        const t = selectedImage;
        const rad = ((t.rotation || 0) * Math.PI) / 180;
        const at = (lx: number, ly: number) => ({
          left: (t.x + lx * Math.cos(rad) - ly * Math.sin(rad)) * zoom,
          top: (t.y + lx * Math.sin(rad) + ly * Math.cos(rad)) * zoom,
        });
        const sides: [Side, number, number][] = [["left", 0, t.height / 2], ["right", t.width, t.height / 2], ["top", t.width / 2, 0], ["bottom", t.width / 2, t.height]];
        return sides.map(([side, lx, ly]) => {
          const upright = side === "left" || side === "right";
          return (
            <button
              key={side}
              aria-label={`Crop from the ${side}`}
              onPointerDown={(e) => startCrop(e, t, side)}
              style={{ ...at(lx, ly), transform: `translate(-50%,-50%) rotate(${t.rotation || 0}deg)`, cursor: upright ? "ew-resize" : "ns-resize", touchAction: "none" }}
              className="absolute z-10 flex h-7 w-7 items-center justify-center"
            >
              {/* the visible pill; the button around it is a bigger target for fingers */}
              <span className={`block rounded-full border-[1.5px] border-[#7c5cff] bg-[#fff] ${upright ? "h-[22px] w-2" : "h-2 w-[22px]"}`} />
            </button>
          );
        });
      })()}
      {editing && (
        <textarea
          autoFocus
          defaultValue={editing.text}
          className="absolute resize-none overflow-hidden bg-transparent outline-none ring-2 ring-[#7c5cff]"
          style={{
            left: editing.x * zoom,
            top: editing.y * zoom,
            width: editing.width * zoom,
            minHeight: editing.height * zoom + 8,
            fontFamily: editing.fontFamily,
            fontSize: editing.fontSize * zoom,
            fontWeight: editing.fontStyle.includes("bold") ? 700 : 400,
            fontStyle: editing.fontStyle.includes("italic") ? "italic" : "normal",
            color: editing.fill,
            textAlign: editing.align,
            lineHeight: editing.lineHeight,
            letterSpacing: editing.letterSpacing * zoom,
            transform: `rotate(${editing.rotation}deg)`,
            transformOrigin: "top left",
            padding: 0,
            margin: 0,
          }}
          onFocus={(e) => {
            // select everything only the first time; coming back from the emoji / symbol panel must keep the caret
            if (!e.currentTarget.dataset.ready) {
              e.currentTarget.dataset.ready = "1";
              e.currentTarget.select();
            }
          }}
          onInput={(e) => {
            const t = e.currentTarget;
            t.style.height = "auto";
            t.style.height = t.scrollHeight + "px";
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape" || (e.key === "Enter" && (e.metaKey || e.ctrlKey))) e.currentTarget.blur();
            e.stopPropagation();
          }}
          onBlur={(e) => {
            const ta = e.currentTarget;
            const finish = () => {
              const val = ta.value;
              if (val !== editing.text) updateElement(editing.id, { text: val } as Partial<TextElement>);
              setEditingText(null);
            };
            // The Windows emoji / symbols panel (Win + .) and IME pickers are separate windows: the box loses focus but
            // the user is not done. Stay in edit mode while the whole page is unfocused.
            setTimeout(() => {
              if (!ta.isConnected) return;
              if (!document.hasFocus() && document.activeElement === ta) return;
              if (document.activeElement === ta) return;
              finish();
            }, 150);
          }}
        />
      )}
    </div>
  );
}

const EMPTY: string[] = [];
const CORNERS = ["top-left", "top-right", "bottom-left", "bottom-right"];
const ALL_ANCHORS = [...CORNERS, "top-center", "bottom-center", "middle-left", "middle-right"];
