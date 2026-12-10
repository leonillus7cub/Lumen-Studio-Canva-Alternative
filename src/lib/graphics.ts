import { shapePathData } from "./shapes";
import { ellipsePath, rectPath } from "./prims";
import type { ChartElement, Gradient, SvgPart } from "./types";

/** Catalog of original vector graphics for the Elements tab. All hand-built for Lumen Studio. */
export interface GraphicPreset {
  key: string;
  label: string;
  tags?: string;
  vbW: number;
  vbH: number;
  parts: SvgPart[];
  color?: string;
}

const C = "currentColor";
const circ = (cx: number, cy: number, r: number) => ellipsePath(cx, cy, r, r);
const P = (kind: string, extra: Record<string, number> = {}) => shapePathData({ kind, width: 100, height: 100, ...extra });
const INK = "#1d1b33";

/* ------------------------------------------------------------------ stickers */

export const STICKERS: GraphicPreset[] = [
  {
    key: "sun", label: "Sunny", tags: "sun summer smile weather", vbW: 100, vbH: 100,
    parts: [
      { d: "M50 3V15M50 85V97M3 50H15M85 50H97M17 17L25 25M75 75L83 83M83 17L75 25M25 75L17 83", stroke: "#ffb703", strokeWidth: 6 },
      { d: circ(50, 50, 26), fill: "#ffd166", stroke: "#ffb703", strokeWidth: 3 },
      { d: circ(41, 46, 3.2) + circ(59, 46, 3.2), fill: INK },
      { d: "M40 58C45 64 55 64 60 58", stroke: INK, strokeWidth: 3.5 },
      { d: circ(35, 56, 4) + circ(65, 56, 4), fill: "#ff8fab", opacity: 0.7 },
    ],
  },
  {
    key: "rainbow", label: "Rainbow", tags: "rainbow pride weather happy", vbW: 100, vbH: 70,
    parts: [
      { d: "M12 62A38 38 0 0 1 88 62", stroke: "#ef476f", strokeWidth: 8 },
      { d: "M21 62A29 29 0 0 1 79 62", stroke: "#ffb703", strokeWidth: 8 },
      { d: "M30 62A20 20 0 0 1 70 62", stroke: "#06d6a0", strokeWidth: 8 },
      { d: "M39 62A11 11 0 0 1 61 62", stroke: "#118ab2", strokeWidth: 8 },
      { d: circ(10, 60, 8) + circ(20, 62, 7) + circ(2, 64, 5), fill: "#ffffff", stroke: "#d6d3e4", strokeWidth: 1.5 },
      { d: circ(90, 60, 8) + circ(80, 62, 7) + circ(98, 64, 5), fill: "#ffffff", stroke: "#d6d3e4", strokeWidth: 1.5 },
    ],
  },
  {
    key: "sparkle", label: "Sparkle", tags: "sparkle shine star twinkle magic", vbW: 100, vbH: 100,
    parts: [
      { d: "M42 8C46 34 56 44 82 48C56 52 46 62 42 88C38 62 28 52 2 48C28 44 38 34 42 8Z", fill: "#ffd166", stroke: "#f4a300", strokeWidth: 2 },
      { d: "M82 62C84 72 88 76 98 78C88 80 84 84 82 94C80 84 76 80 66 78C76 76 80 72 82 62Z", fill: "#ff8fab" },
      { d: "M80 6C81 12 84 15 90 16C84 17 81 20 80 26C79 20 76 17 70 16C76 15 79 12 80 6Z", fill: "#7c5cff" },
    ],
  },
  {
    key: "heart", label: "Love", tags: "heart love valentine", vbW: 100, vbH: 92,
    parts: [
      { d: P("heart"), fill: "#ef476f", stroke: "#c9184a", strokeWidth: 2 },
      { d: "M20 20C13 23 10 30 12 38", stroke: "#ffffff", strokeWidth: 5, opacity: 0.7 },
    ],
  },
  {
    key: "smile", label: "Smiley", tags: "smile face happy emoji", vbW: 100, vbH: 100,
    parts: [
      { d: circ(50, 50, 46), fill: "#ffd166", stroke: "#f4a300", strokeWidth: 3 },
      { d: "M30 42C32 34 40 34 42 42M58 42C60 34 68 34 70 42", stroke: INK, strokeWidth: 4.5 },
      { d: "M28 58C34 78 66 78 72 58Z", fill: INK },
      { d: "M38 68C44 74 56 74 62 68C56 66 44 66 38 68Z", fill: "#ff6b8b" },
    ],
  },
  {
    key: "flower", label: "Flower", tags: "flower spring daisy nature", vbW: 100, vbH: 100,
    parts: [
      { d: [0, 60, 120, 180, 240, 300].map((a) => circ(50 + 24 * Math.cos((a * Math.PI) / 180), 50 + 24 * Math.sin((a * Math.PI) / 180), 17)).join(" "), fill: "#ff8fab", stroke: "#f45d87", strokeWidth: 2 },
      { d: circ(50, 50, 15), fill: "#ffd166", stroke: "#f4a300", strokeWidth: 2 },
    ],
  },
  {
    key: "starBadge", label: "Gold star", tags: "star award best rating", vbW: 100, vbH: 100,
    parts: [
      { d: P("star", { starPoints: 5, innerRatio: 0.5 }), fill: "#ffd166", stroke: "#f4a300", strokeWidth: 4 },
      { d: P("star", { starPoints: 5, innerRatio: 0.5 }).replace(/[\d.]+/g, (v) => String(Math.round((Number(v) * 0.5 + 25) * 100) / 100)), fill: "#ffe8a3" },
    ],
  },
  {
    key: "cloud", label: "Cloud", tags: "cloud weather sky", vbW: 100, vbH: 100,
    parts: [{ d: P("cloud"), fill: "#ffffff", stroke: "#9fb4ff", strokeWidth: 3 }],
  },
  {
    key: "bolt", label: "Bolt", tags: "lightning energy power flash", vbW: 100, vbH: 100,
    parts: [{ d: P("lightning"), fill: "#ffd166", stroke: INK, strokeWidth: 3 }],
  },
  {
    key: "wow", label: "Alert", tags: "speech bubble wow attention exclamation", vbW: 100, vbH: 100,
    parts: [
      { d: P("bubble"), fill: "#7c5cff" },
      { d: rectPath(45, 12, 10, 30, 5) + circ(50, 54, 6), fill: "#ffffff" },
    ],
  },
  {
    key: "check", label: "Done", tags: "check tick ok approved yes", vbW: 100, vbH: 100,
    parts: [
      { d: circ(50, 50, 46), fill: "#06d6a0" },
      { d: "M28 52L44 67L73 36", stroke: "#ffffff", strokeWidth: 10 },
    ],
  },
  {
    key: "burst", label: "Burst", tags: "badge sale new burst starburst", vbW: 100, vbH: 100,
    parts: [
      { d: P("star", { starPoints: 16, innerRatio: 0.8 }), fill: "#ef476f" },
      { d: circ(50, 50, 30), fill: "none", stroke: "#ffffff", strokeWidth: 2.5, opacity: 0.8 },
    ],
  },
  {
    key: "moon", label: "Night", tags: "moon night stars sleep", vbW: 100, vbH: 100,
    parts: [
      { d: P("moon"), fill: "#ffd166", stroke: "#f4a300", strokeWidth: 2 },
      { d: "M84 14C85 19 87 21 92 22C87 23 85 25 84 30C83 25 81 23 76 22C81 21 83 19 84 14Z", fill: "#7c5cff" },
      { d: circ(78, 52, 3) + circ(90, 40, 2), fill: "#7c5cff" },
    ],
  },
  {
    key: "leaf", label: "Leaf", tags: "leaf nature plant green eco", vbW: 100, vbH: 100,
    parts: [
      { d: "M12 88C12 42 44 12 90 10C90 56 60 88 12 88Z", fill: "#06d6a0", stroke: "#049a73", strokeWidth: 2 },
      { d: "M12 88C36 64 56 44 78 22M40 60L40 44M56 44L68 44", stroke: "#049a73", strokeWidth: 3 },
    ],
  },
  {
    key: "drop", label: "Drop", tags: "water drop rain", vbW: 100, vbH: 100,
    parts: [
      { d: "M50 4C50 4 18 44 18 64C18 82 32 96 50 96C68 96 82 82 82 64C82 44 50 4 50 4Z", fill: "#4cc9f0", stroke: "#1f9fd1", strokeWidth: 2 },
      { d: "M34 66C34 76 40 82 48 84", stroke: "#ffffff", strokeWidth: 5, opacity: 0.8 },
    ],
  },
  {
    key: "fire", label: "Fire", tags: "fire flame hot trending lit", vbW: 100, vbH: 100,
    parts: [
      { d: "M50 4C58 24 80 34 80 62C80 82 66 96 50 96C34 96 20 82 20 62C20 46 30 38 34 26C40 36 44 40 46 44C48 30 46 16 50 4Z", fill: "#ff7b00" },
      { d: "M50 50C56 60 66 66 66 78C66 88 58 94 50 94C42 94 34 88 34 78C34 68 44 62 50 50Z", fill: "#ffd166" },
    ],
  },
  {
    key: "crown", label: "Crown", tags: "crown king queen royal winner", vbW: 100, vbH: 90,
    parts: [
      { d: "M8 76L12 24L32 48L50 12L68 48L88 24L92 76Z", fill: "#ffd166", stroke: "#f4a300", strokeWidth: 3 },
      { d: rectPath(8, 76, 84, 10, 3), fill: "#f4a300" },
      { d: circ(12, 22, 5) + circ(50, 10, 5) + circ(88, 22, 5), fill: "#ef476f" },
      { d: circ(30, 64, 4) + circ(50, 64, 4) + circ(70, 64, 4), fill: "#7c5cff" },
    ],
  },
  {
    key: "party", label: "Confetti", tags: "party confetti celebrate birthday", vbW: 100, vbH: 100,
    parts: [
      { d: rectPath(10, 14, 8, 16, 2) + rectPath(70, 70, 16, 8, 2) + rectPath(44, 80, 7, 14, 2), fill: "#7c5cff" },
      { d: circ(30, 60, 5) + circ(82, 22, 6) + circ(58, 30, 4), fill: "#ef476f" },
      { d: rectPath(48, 6, 14, 7, 2) + rectPath(14, 82, 12, 6, 2) + rectPath(84, 46, 7, 14, 2), fill: "#ffd166" },
      { d: "M26 38C32 32 36 44 42 38M62 54C68 48 72 60 78 54", stroke: "#06d6a0", strokeWidth: 4 },
    ],
  },
  {
    key: "curlyArrow", label: "Doodle arrow", tags: "arrow doodle hand drawn pointer", vbW: 100, vbH: 80,
    parts: [{ d: "M8 66C26 14 62 14 60 44C58 64 36 62 40 44C44 26 70 22 90 30M78 18L91 30L76 40", stroke: INK, strokeWidth: 4 }],
  },
  {
    key: "notes", label: "Music", tags: "music notes song", vbW: 100, vbH: 100,
    parts: [
      { d: "M38 74V20L84 10V64", stroke: INK, strokeWidth: 6, fill: "none" },
      { d: "M38 22L84 12V26L38 36Z", fill: INK },
      { d: ellipsePath(28, 76, 12, 9) + ellipsePath(74, 66, 12, 9), fill: "#7c5cff" },
    ],
  },
  {
    key: "ribbon", label: "Ribbon", tags: "banner ribbon label title", vbW: 160, vbH: 60,
    parts: [
      { d: "M0 14H26V50H0L10 32Z M160 14H134V50H160L150 32Z", fill: "#c9184a" },
      { d: "M26 50L36 56V44Z M134 50L124 56V44Z", fill: "#8f0f35" },
      { d: rectPath(20, 4, 120, 40, 2), fill: "#ef476f" },
    ],
  },
  {
    key: "tag", label: "Price tag", tags: "sale tag price shop", vbW: 100, vbH: 60,
    parts: [
      { d: "M6 10Q6 4 12 4H70L96 30L70 56H12Q6 56 6 50Z", fill: "#ffd166", stroke: "#f4a300", strokeWidth: 2 },
      { d: circ(74, 30, 5), fill: "#ffffff" },
    ],
  },
  {
    key: "pin", label: "Location", tags: "map pin place location", vbW: 80, vbH: 100,
    parts: [
      { d: "M40 96C40 96 8 60 8 38C8 18 22 4 40 4C58 4 72 18 72 38C72 60 40 96 40 96Z", fill: "#ef476f" },
      { d: circ(40, 38, 13), fill: "#ffffff" },
    ],
  },
  {
    key: "planet", label: "Planet", tags: "planet space saturn galaxy", vbW: 100, vbH: 100,
    parts: [
      { d: circ(50, 50, 28), fill: "#7c5cff" },
      { d: ellipsePath(50, 54, 46, 12), fill: "none", stroke: "#ffd166", strokeWidth: 5 },
      { d: "M22 50A28 28 0 0 0 78 50", fill: "#7c5cff" },
      { d: circ(40, 40, 5) + circ(60, 64, 3), fill: "#9d85ff" },
    ],
  },
];

/* ----------------------------------------------------------- decorative shapes */

const mono = (key: string, label: string, tags: string, vbW: number, vbH: number, d: string, stroke = 0): GraphicPreset => ({
  key, label, tags, vbW, vbH, parts: [stroke ? { d, stroke: C, strokeWidth: stroke } : { d, fill: C }],
});

const dotsGrid = (() => {
  let d = "";
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) d += circ(10 + c * 20, 10 + r * 20, 4.5);
  return d;
})();
const plusGrid = (() => {
  let d = "";
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const x = 12 + c * 25;
    const y = 12 + r * 25;
    d += `M${x - 6} ${y}H${x + 6}M${x} ${y - 6}V${y + 6}`;
  }
  return d;
})();

export const DECOR: GraphicPreset[] = [
  mono("blob1", "Blob", "organic shape", 100, 100, P("blob")),
  mono("blob2", "Blob 2", "organic shape", 100, 100, P("blob2")),
  mono("blob3", "Blob 3", "organic shape", 100, 100, P("blob3")),
  mono("wave", "Wave", "wave water band footer", 200, 60, "M0 26C25 6 50 6 75 26C100 46 125 46 150 26C175 6 200 6 200 6V60H0Z"),
  mono("hills", "Hills", "hills landscape footer", 200, 60, "M0 60V40C30 10 60 10 90 34C110 18 140 8 170 24C185 32 195 36 200 34V60Z"),
  mono("squiggle", "Squiggle", "squiggle line wavy", 200, 40, "M6 20C20 4 32 4 44 20C56 36 68 36 80 20C92 4 104 4 116 20C128 36 140 36 152 20C164 4 176 4 194 20", 8),
  mono("dots", "Dot grid", "dots pattern grid", 100, 100, dotsGrid),
  mono("plus", "Plus grid", "plus pattern grid", 100, 100, plusGrid, 3),
  mono("rings", "Rings", "circles rings target", 100, 100, circ(50, 50, 46) + circ(50, 50, 32) + circ(50, 50, 18), 4),
  mono("stripes", "Half stripes", "stripes half circle retro sun", 100, 54, "M4 50A46 46 0 0 1 96 50M16 50A34 34 0 0 1 84 50M28 50A22 22 0 0 1 72 50M40 50A10 10 0 0 1 60 50", 5),
  mono("zigzag", "Zigzag", "zigzag line", 200, 40, "M4 30L24 10L44 30L64 10L84 30L104 10L124 30L144 10L164 30L184 10L196 22", 7),
  mono("sparkles", "Sparkles", "sparkle stars twinkle", 100, 100,
    "M38 6C41 28 48 35 70 38C48 41 41 48 38 70C35 48 28 41 6 38C28 35 35 28 38 6Z M78 56C80 68 84 72 96 74C84 76 80 80 78 92C76 80 72 76 60 74C72 72 76 68 78 56Z"),
  mono("brush", "Brush stroke", "brush paint stroke highlight", 200, 60, "M6 22C40 8 120 4 192 14C198 20 198 34 190 40C140 48 60 54 10 50C2 44 0 30 6 22Z"),
  mono("swoosh", "Underline", "underline swoosh swash", 200, 40, "M6 30C60 6 140 4 194 18C150 14 80 16 8 36Z"),
  mono("scribble", "Scribble circle", "scribble circle hand drawn highlight", 120, 80,
    "M70 8C40 4 8 18 6 40C4 62 40 76 72 72C102 68 118 50 112 32C106 14 78 6 52 10C34 13 20 20 18 26", 4),
  mono("corner", "Corner", "corner swoosh border", 100, 100, "M0 0H100C60 8 30 24 18 50C10 68 6 84 0 100Z"),
  mono("quarter", "Quarter circle", "quarter circle corner", 100, 100, "M0 0H100A100 100 0 0 1 0 100Z"),
  mono("semicircle", "Semicircle", "half circle", 100, 50, "M0 50A50 50 0 0 1 100 50Z"),
  mono("pill", "Pill", "pill capsule button", 100, 40, rectPath(0, 0, 100, 40, 20)),
  mono("cross4", "Star 4", "star sparkle four point", 100, 100, "M50 0C54 36 64 46 100 50C64 54 54 64 50 100C46 64 36 54 0 50C36 46 46 36 50 0Z"),
  mono("flower", "Flower shape", "flower scallop", 100, 100,
    [0, 45, 90, 135, 180, 225, 270, 315].map((a) => circ(50 + 30 * Math.cos((a * Math.PI) / 180), 50 + 30 * Math.sin((a * Math.PI) / 180), 20)).join(" ") + circ(50, 50, 32)),
  mono("arrowCurve", "Curved arrow", "arrow curve", 100, 70, "M8 60C20 20 50 10 80 18M68 6L82 18L68 30", 6),
];

/* ------------------------------------------------------------------- dividers */

const dotsLine = (() => {
  let d = "";
  for (let i = 0; i < 15; i++) d += circ(7 + i * 13.3, 10, 3.2);
  return d;
})();

export const DIVIDERS: GraphicPreset[] = [
  mono("dotted", "Dotted", "dots dotted divider line", 200, 20, dotsLine),
  { key: "double", label: "Double", tags: "double line divider", vbW: 200, vbH: 20, parts: [{ d: "M2 6H198M2 14H198", stroke: C, strokeWidth: 2.5 }] },
  mono("wavy", "Wavy", "wave wavy divider", 200, 20, "M2 10C10 2 18 2 26 10C34 18 42 18 50 10C58 2 66 2 74 10C82 18 90 18 98 10C106 2 114 2 122 10C130 18 138 18 146 10C154 2 162 2 170 10C178 18 186 18 198 10", 3),
  mono("zig", "Zigzag", "zigzag divider", 200, 20, "M2 14L12 6L22 14L32 6L42 14L52 6L62 14L72 6L82 14L92 6L102 14L112 6L122 14L132 6L142 14L152 6L162 14L172 6L182 14L192 6L198 10", 2.5),
  {
    key: "diamondCenter", label: "Diamond", tags: "diamond ornament divider", vbW: 200, vbH: 20,
    parts: [{ d: "M2 10H84M116 10H198", stroke: C, strokeWidth: 2.5 }, { d: "M100 2L108 10L100 18L92 10Z M88 10L84 6M88 10L84 14", fill: C }],
  },
  {
    key: "dotsCenter", label: "Three dots", tags: "dots ornament divider", vbW: 200, vbH: 20,
    parts: [{ d: "M2 10H76M124 10H198", stroke: C, strokeWidth: 2.5 }, { d: circ(88, 10, 3.5) + circ(100, 10, 3.5) + circ(112, 10, 3.5), fill: C }],
  },
  {
    key: "flourish", label: "Flourish", tags: "flourish ornament elegant wedding divider", vbW: 200, vbH: 30,
    parts: [
      { d: "M4 15H70C80 15 86 6 94 6C100 6 100 14 96 15C100 16 100 24 94 24C86 24 80 15 70 15M196 15H130C120 15 114 6 106 6C100 6 100 14 104 15C100 16 100 24 106 24C114 24 120 15 130 15", stroke: C, strokeWidth: 2.2 },
      { d: circ(100, 15, 3.5), fill: C },
    ],
  },
  mono("scallopLine", "Scallop", "scallop arches divider", 200, 20, "M2 6A9.8 9.8 0 0 0 21.6 6A9.8 9.8 0 0 0 41.2 6A9.8 9.8 0 0 0 60.8 6A9.8 9.8 0 0 0 80.4 6A9.8 9.8 0 0 0 100 6A9.8 9.8 0 0 0 119.6 6A9.8 9.8 0 0 0 139.2 6A9.8 9.8 0 0 0 158.8 6A9.8 9.8 0 0 0 178.4 6A9.8 9.8 0 0 0 198 6", 2.5),
  mono("stitch", "Stitched", "stitch dashed sewing divider", 200, 20, Array.from({ length: 14 }, (_, i) => `M${4 + i * 14} 10H${12 + i * 14}`).join(""), 3),
  mono("chevrons", "Chevrons", "chevrons arrows divider", 200, 20, Array.from({ length: 12 }, (_, i) => `M${6 + i * 16} 4L${12 + i * 16} 10L${6 + i * 16} 16`).join(""), 2.5),
  {
    key: "starLine", label: "Star line", tags: "star ornament divider", vbW: 200, vbH: 24,
    parts: [{ d: "M2 12H84M116 12H198", stroke: C, strokeWidth: 2 }, { d: "M100 2C101 9 103 11 110 12C103 13 101 15 100 22C99 15 97 13 90 12C97 11 99 9 100 2Z", fill: C }],
  },
  { key: "thickThin", label: "Bold & thin", tags: "lines divider", vbW: 200, vbH: 20, parts: [{ d: rectPath(2, 3, 196, 6, 1), fill: C }, { d: "M2 15H198", stroke: C, strokeWidth: 1.5 }] },
];

/* ---------------------------------------------------------------------- icons */

/** ~2000 icons: loaded only when the Elements panel opens, so the editor itself stays small. */
export async function loadIconPresets(): Promise<GraphicPreset[]> {
  const { ICONS } = await import("./iconData");
  return ICONS.map(([name, d]) => ({
    key: "i-" + name,
    label: name.replace(/-/g, " "),
    tags: name.replace(/-/g, " ") + " icon",
    vbW: 24,
    vbH: 24,
    parts: [{ d, stroke: C, strokeWidth: 2 }],
  }));
}

/** iOS-style filled and outline icons (Framework7 Icons), loaded on demand like the others. */
export async function loadIosIconPresets(): Promise<GraphicPreset[]> {
  const { IOS_ICONS } = await import("./iosIconData");
  return IOS_ICONS.map(([name, d]) => ({
    key: "ios-" + name,
    label: name.replace(/_/g, " "),
    tags: name.replace(/_/g, " ") + " ios iphone apple icon",
    vbW: 56,
    vbH: 56,
    parts: [{ d, fill: C }],
  }));
}

/* ------------------------------------------------------------------ gradients */

export const GRADIENTS: { key: string; label: string; g: Gradient; shape: "rect" | "circle" }[] = [
  { key: "g1", label: "Sunset", g: { type: "linear", colors: ["#ff7e5f", "#feb47b"], angle: 45 }, shape: "rect" },
  { key: "g2", label: "Grape", g: { type: "linear", colors: ["#7c5cff", "#ff5ab4"], angle: 45 }, shape: "rect" },
  { key: "g3", label: "Ocean", g: { type: "linear", colors: ["#2193b0", "#6dd5ed"], angle: 90 }, shape: "rect" },
  { key: "g4", label: "Lime", g: { type: "linear", colors: ["#a8e063", "#56ab2f"], angle: 90 }, shape: "rect" },
  { key: "g5", label: "Peach", g: { type: "linear", colors: ["#ffecd2", "#fcb69f"], angle: 0 }, shape: "rect" },
  { key: "g6", label: "Night", g: { type: "linear", colors: ["#141e30", "#243b55"], angle: 90 }, shape: "rect" },
  { key: "g7", label: "Candy", g: { type: "linear", colors: ["#f6d365", "#fda085"], angle: 135 }, shape: "rect" },
  { key: "g8", label: "Mint", g: { type: "linear", colors: ["#d4fc79", "#96e6a1"], angle: 45 }, shape: "rect" },
  { key: "g9", label: "Sky", g: { type: "linear", colors: ["#a1c4fd", "#c2e9fb"], angle: 90 }, shape: "rect" },
  { key: "g10", label: "Fire", g: { type: "linear", colors: ["#f83600", "#f9d423"], angle: 0 }, shape: "rect" },
  { key: "g11", label: "Lavender", g: { type: "linear", colors: ["#e0c3fc", "#8ec5fc"], angle: 45 }, shape: "rect" },
  { key: "g12", label: "Mono", g: { type: "linear", colors: ["#1d1b33", "#ffffff00"], angle: 90 }, shape: "rect" },
  { key: "r1", label: "Glow", g: { type: "radial", colors: ["#ffd166", "#ffd16600"], angle: 0 }, shape: "circle" },
  { key: "r2", label: "Orb", g: { type: "radial", colors: ["#ff8fab", "#7c5cff"], angle: 0 }, shape: "circle" },
  { key: "r3", label: "Aqua orb", g: { type: "radial", colors: ["#b9fbc0", "#118ab2"], angle: 0 }, shape: "circle" },
  { key: "r4", label: "Spotlight", g: { type: "radial", colors: ["#ffffff", "#1d1b33"], angle: 0 }, shape: "circle" },
];

/* --------------------------------------------------------------------- charts */

const PALETTE = ["#7c5cff", "#ff5a8a", "#ffb703", "#06d6a0", "#118ab2", "#ff7b00"];
const MONTHS = [
  { label: "Jan", value: 32 },
  { label: "Feb", value: 45 },
  { label: "Mar", value: 38 },
  { label: "Apr", value: 60 },
  { label: "May", value: 52 },
  { label: "Jun", value: 74 },
];

export const CHART_PRESETS: { key: string; label: string; tags: string; chart: Omit<ChartElement, keyof import("./types").BaseElement | "type">; ratio: number }[] = [
  { key: "column", label: "Column", tags: "bar column chart graph", ratio: 1.4, chart: { chartType: "column", data: MONTHS, colors: ["#7c5cff"], textColor: "#4a4662", showLabels: true, showValues: true, fontFamily: "Inter" } },
  { key: "columnColors", label: "Colorful columns", tags: "bar column chart graph", ratio: 1.4, chart: { chartType: "column", data: MONTHS.slice(0, 5), colors: PALETTE, textColor: "#4a4662", showLabels: true, showValues: true, fontFamily: "Inter" } },
  {
    key: "bar", label: "Bar", tags: "bar horizontal chart graph", ratio: 1.4,
    chart: { chartType: "bar", data: [{ label: "Design", value: 82 }, { label: "Video", value: 64 }, { label: "Social", value: 55 }, { label: "Print", value: 30 }], colors: PALETTE, textColor: "#4a4662", showLabels: true, showValues: true, fontFamily: "Inter" },
  },
  { key: "line", label: "Line", tags: "line trend chart graph", ratio: 1.6, chart: { chartType: "line", data: MONTHS, colors: ["#ff5a8a"], textColor: "#4a4662", showLabels: true, showValues: false, fontFamily: "Inter" } },
  { key: "area", label: "Area", tags: "area trend chart graph", ratio: 1.6, chart: { chartType: "area", data: MONTHS, colors: ["#118ab2"], textColor: "#4a4662", showLabels: true, showValues: false, fontFamily: "Inter" } },
  {
    key: "pie", label: "Pie", tags: "pie chart share", ratio: 0.9,
    chart: { chartType: "pie", data: [{ label: "Direct", value: 45 }, { label: "Social", value: 30 }, { label: "Email", value: 25 }], colors: PALETTE, textColor: "#4a4662", showLabels: true, showValues: true, fontFamily: "Inter" },
  },
  {
    key: "donut", label: "Donut", tags: "donut doughnut chart share", ratio: 0.9,
    chart: { chartType: "donut", data: [{ label: "Done", value: 62 }, { label: "Doing", value: 23 }, { label: "To do", value: 15 }], colors: ["#06d6a0", "#ffb703", "#ef476f"], textColor: "#4a4662", showLabels: true, showValues: true, fontFamily: "Inter" },
  },
  {
    key: "progress", label: "Progress bars", tags: "progress percent skills bars", ratio: 1.6,
    chart: { chartType: "progress", data: [{ label: "Branding", value: 90 }, { label: "Illustration", value: 70 }, { label: "Motion", value: 45 }], colors: ["#7c5cff"], textColor: "#4a4662", showLabels: true, showValues: true, fontFamily: "Inter" },
  },
  { key: "ring", label: "Progress ring", tags: "progress ring percent goal radial", ratio: 1, chart: { chartType: "ring", data: [{ label: "of goal", value: 72 }], colors: ["#7c5cff"], textColor: "#1d1b33", showLabels: true, showValues: true, fontFamily: "Inter" } },
];

export const DEFAULT_CHART_COLORS = PALETTE;
