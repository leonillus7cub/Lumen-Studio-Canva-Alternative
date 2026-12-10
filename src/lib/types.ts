export type ElementType = "text" | "rect" | "circle" | "triangle" | "star" | "path" | "line" | "arrow" | "image" | "frame" | "svg" | "chart" | "table";

export type ShapeKind = string; // see lib/shapes.ts

export interface BaseElement {
  id: string;
  type: ElementType;
  name?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  locked?: boolean;
  hidden?: boolean;
  /** elements sharing a groupId are selected and moved together (Ctrl+G) */
  groupId?: string;
  flipX?: boolean;
  flipY?: boolean;
  /** entrance animation, played in Present mode and video export */
  anim?: Animation;
}

export type AnimationType =
  | "fade" | "rise" | "drop" | "slideLeft" | "slideRight" | "slideUp" | "slideDown" | "zoomIn" | "zoomOut" | "pop" | "spin" | "wipe"
  // general
  | "pan" | "blur" | "succession" | "breathe" | "baseline" | "drift" | "tectonic" | "tumble" | "neon" | "scrapbook" | "stomp"
  // text
  | "typewriter" | "ascend" | "shift" | "merge" | "block" | "burst" | "bounce" | "roll" | "skate" | "spread" | "clarify"
  // add-on (keep moving)
  | "rotate" | "flicker" | "pulse" | "wiggle";

export interface Animation {
  type: AnimationType;
  /** seconds */
  duration: number;
  /** seconds after the page appears */
  delay: number;
}

export type TransitionType = "none" | "fade" | "slide" | "push" | "zoom" | "wipe";

export interface TextElement extends BaseElement {
  type: "text";
  text: string;
  fontFamily: string;
  fontSize: number;
  fontStyle: string; // "normal" | "bold" | "italic" | "bold italic"
  textDecoration: string; // "" | "underline" | "line-through"
  fill: string;
  align: "left" | "center" | "right";
  lineHeight: number;
  letterSpacing: number;
  /** true: the box always hugs the text; false: fixed width (text wraps); unset: hug while the text fits on its lines */
  autoWidth?: boolean;
  /** text effect preset */
  effect?: TextEffect;
  effectColor?: string;
  /** 0-100: offset / thickness / blur, depending on the effect */
  effectIntensity?: number;
  /** 0-100, outline effect only; unset = 100 */
  effectOpacity?: number;
  /** -100 (smile) … 100 (arch); 0/unset = straight */
  curve?: number;
  /** display-only transform of the text */
  textCase?: "upper" | "lower" | "title" | "sentence" | "camel";
  /** display-only bullet / numbered list */
  list?: "bullet" | "number";
}

export type TextEffect = "none" | "drop" | "glow" | "echo" | "outline" | "background" | "splice" | "hollow" | "neon" | "glitch";

/** One radius for every corner, or [top-left, top-right, bottom-right, bottom-left]. */
export type CornerRadius = number | number[];

export interface ShapeElement extends BaseElement {
  type: "rect" | "circle" | "triangle" | "star" | "path" | "line" | "arrow";
  fill: string;
  stroke: string;
  strokeWidth: number;
  cornerRadius?: CornerRadius;
  /** for type "path": which shape (triangle, polygon, star, heart, cloud, …) */
  kind?: ShapeKind;
  sides?: number;
  starPoints?: number;
  innerRatio?: number;
  dash?: boolean;
  arrowStart?: boolean;
  /** optional gradient fill, replaces `fill` when set */
  gradient?: Gradient;
}

export interface Gradient {
  type: "linear" | "radial";
  colors: [string, string];
  /** degrees, 0 = left to right, 90 = top to bottom */
  angle: number;
}

/** Image placeholder: a shape (or device mockup) that an image fills. */
export interface FrameElement extends BaseElement {
  type: "frame";
  kind: string; // see lib/frames.ts
  src?: string;
  imgW?: number;
  imgH?: number;
  /** 0..1, which part of the image shows when it overflows the frame */
  focusX: number;
  focusY: number;
  /** 1 = image just covers the frame */
  imgZoom: number;
  /** placeholder color for shape frames, body color for device frames */
  color: string;
}

export interface SvgPart {
  d: string;
  /** "currentColor" means the element's recolorable color */
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
  /** how overlapping outlines fill; Lumen draws "evenodd" unless this says otherwise */
  rule?: "nonzero";
}

/** Vector graphic (icon, sticker, decoration, divider) drawn from SVG path data. */
export interface SvgElement extends BaseElement {
  type: "svg";
  kind?: string;
  vbW: number;
  vbH: number;
  parts: SvgPart[];
  color: string;
}

export type ChartType = "column" | "bar" | "line" | "area" | "pie" | "donut" | "progress" | "ring";

export interface ChartElement extends BaseElement {
  type: "chart";
  chartType: ChartType;
  data: { label: string; value: number }[];
  colors: string[];
  textColor: string;
  showLabels: boolean;
  showValues: boolean;
  fontFamily: string;
}

export interface ImageElement extends BaseElement {
  type: "image";
  src: string;
  cornerRadius?: CornerRadius;
  /** crop rectangle in source-image pixels */
  crop?: { x: number; y: number; width: number; height: number };
  filters?: { brightness: number; contrast: number; blur: number; grayscale: boolean };
  /** the image before its background was removed (for Restore original) */
  originalSrc?: string;
}

export interface TableElement extends BaseElement {
  type: "table";
  /** cell text, rows × columns */
  cells: string[][];
  /** relative column widths (any positive numbers) */
  colWidths: number[];
  header: boolean;
  fill: string;
  headerFill: string;
  stripe: string;
  stroke: string;
  strokeWidth: number;
  textColor: string;
  headerTextColor: string;
  fontFamily: string;
  fontSize: number;
  align: "left" | "center" | "right";
}

export type DesignElement = TextElement | ShapeElement | ImageElement | FrameElement | SvgElement | ChartElement | TableElement;

export interface Page {
  id: string;
  title?: string;
  background: string;
  elements: DesignElement[];
  /** own size for this page; when missing the page uses the design size */
  width?: number;
  height?: number;
  hidden?: boolean;
  locked?: boolean;
  /** seconds this page shows in a video / auto-play (default 5) */
  duration?: number;
  /** how this page comes in */
  transition?: { type: TransitionType; duration: number };
}

export interface Design {
  id: string;
  name: string;
  width: number;
  height: number;
  pages: Page[];
  thumbnail?: string;
  updatedAt: number;
}

/** Older saves (single page) had background/elements at the top level. */
export type DesignInput = Omit<Design, "pages"> & { pages?: Page[]; background?: string; elements?: DesignElement[] };

export function normalizeDesign(d: DesignInput): Design {
  const { background, elements, pages, ...rest } = d;
  return {
    ...rest,
    pages: pages?.length ? pages : [{ id: Math.random().toString(36).slice(2, 12), background: background ?? "#ffffff", elements: elements ?? [] }],
  };
}

export { ALL_FONTS as FONTS } from "./fonts";

export const SIZE_PRESETS = [
  { label: "Instagram Post", width: 1080, height: 1080 },
  { label: "Instagram Story", width: 1080, height: 1920 },
  { label: "Presentation (16:9)", width: 1920, height: 1080 },
  { label: "YouTube Thumbnail", width: 1280, height: 720 },
  { label: "Facebook Post", width: 1200, height: 630 },
  { label: "Poster (A4)", width: 1240, height: 1754 },
  { label: "Business Card", width: 1050, height: 600 },
  { label: "Logo", width: 500, height: 500 },
];
