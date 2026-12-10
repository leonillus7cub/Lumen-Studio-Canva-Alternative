/**
 * Elements from the internet, searched straight from the browser with free services that need no key:
 * photos from Openverse (public domain only) and icons from Iconify (permissive licences only).
 */
import type { GraphicPreset } from "./graphics";
import type { SvgPart } from "./types";

export interface WebPhoto {
  id: string;
  title: string;
  thumb: string;
  url: string;
}

export async function searchPhotos(q: string, signal: AbortSignal): Promise<WebPhoto[]> {
  const params = new URLSearchParams({ q, license: "cc0,pdm", page_size: "18" });
  const res = await fetch(`https://api.openverse.org/v1/images/?${params}`, { signal });
  if (!res.ok) throw new Error(res.status === 429 ? "The free photo search is busy. Try again in a minute." : "Photo search failed.");
  const data = (await res.json()) as { results: { id: string; title?: string; thumbnail: string; url: string }[] };
  return data.results.map((r) => ({ id: r.id, title: r.title || q, thumb: r.thumbnail, url: r.url }));
}

/** Download a found photo, falling back to the smaller copy if the original host refuses. */
export async function fetchPhoto(p: WebPhoto): Promise<Blob> {
  for (const url of [p.url, p.thumb]) {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      if (res.ok && blob.type.startsWith("image/")) return blob;
    } catch {
      // try the next one
    }
  }
  throw new Error("Couldn’t download that photo. Try another one.");
}

const FREE_LICENSES = new Set(["MIT", "Apache-2.0", "ISC", "CC0-1.0", "Unlicense"]);

export async function searchIcons(q: string, signal: AbortSignal): Promise<GraphicPreset[]> {
  const params = new URLSearchParams({ query: q, limit: "64" });
  const res = await fetch(`https://api.iconify.design/search?${params}`, { signal });
  if (!res.ok) throw new Error("Icon search failed.");
  const found = (await res.json()) as { icons: string[]; collections: Record<string, { license?: { spdx?: string } }> };

  const bySet = new Map<string, string[]>();
  for (const full of found.icons) {
    const [set, name] = full.split(":");
    if (!FREE_LICENSES.has(found.collections[set]?.license?.spdx ?? "")) continue;
    bySet.set(set, [...(bySet.get(set) ?? []), name]);
  }

  const drawn = new Map<string, GraphicPreset>();
  await Promise.all(
    [...bySet].map(async ([set, names]) => {
      const r = await fetch(`https://api.iconify.design/${set}.json?${new URLSearchParams({ icons: names.join(",") })}`, { signal });
      if (!r.ok) return;
      const data = (await r.json()) as { width?: number; height?: number; left?: number; top?: number; icons: Record<string, { body: string; width?: number; height?: number; left?: number; top?: number }> };
      for (const [name, icon] of Object.entries(data.icons ?? {})) {
        if ((icon.left ?? data.left) || (icon.top ?? data.top)) continue;
        const parts = svgParts(icon.body);
        if (!parts) continue;
        const label = name.replace(/-/g, " ");
        drawn.set(`${set}:${name}`, { key: `web-${set}-${name}`, label, tags: label, vbW: icon.width ?? data.width ?? 16, vbH: icon.height ?? data.height ?? 16, parts });
      }
    })
  );
  // keep the order the search ranked them in
  return found.icons.flatMap((full) => drawn.get(full) ?? []);
}

/* ------------------------------------------------- SVG markup -> Lumen parts */

type Style = { fill: string; stroke?: string; strokeWidth: number; opacity: number; nonzero: boolean };

/** Turn simple SVG markup into recolorable parts. Returns null for anything Lumen can't draw faithfully. */
function svgParts(body: string): SvgPart[] | null {
  const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`, "image/svg+xml");
  if (doc.querySelector("parsererror")) return null;
  const parts: SvgPart[] = [];

  const walk = (node: Element, inherited: Style): boolean => {
    for (const el of Array.from(node.children)) {
      if (["transform", "mask", "clip-path", "filter", "style", "class", "stroke-dasharray"].some((a) => el.hasAttribute(a))) return false;
      const attr = (n: string) => el.getAttribute(n);
      const num = (n: string) => Number(attr(n) ?? 0);
      const style: Style = {
        fill: attr("fill") ?? inherited.fill,
        stroke: attr("stroke") ?? inherited.stroke,
        strokeWidth: Number(attr("stroke-width") ?? inherited.strokeWidth),
        opacity: inherited.opacity * Number(attr("opacity") ?? attr("fill-opacity") ?? 1),
        nonzero: (attr("fill-rule") ?? (inherited.nonzero ? "nonzero" : "evenodd")) === "nonzero",
      };
      if (style.fill.startsWith("url(") || style.stroke?.startsWith("url(")) return false;
      const tag = el.tagName;
      if (tag === "g") {
        if (!walk(el, style)) return false;
        continue;
      }
      let d: string | null = null;
      if (tag === "path") d = attr("d");
      else if (tag === "circle" || tag === "ellipse") {
        const rx = num(tag === "circle" ? "r" : "rx");
        const ry = num(tag === "circle" ? "r" : "ry");
        d = `M ${num("cx") - rx} ${num("cy")} a ${rx} ${ry} 0 1 0 ${rx * 2} 0 a ${rx} ${ry} 0 1 0 ${-rx * 2} 0 Z`;
      } else if (tag === "rect") {
        const [x, y, w, h] = [num("x"), num("y"), num("width"), num("height")];
        const r = Math.min(num("rx") || num("ry"), w / 2, h / 2);
        d = r
          ? `M ${x + r} ${y} h ${w - 2 * r} a ${r} ${r} 0 0 1 ${r} ${r} v ${h - 2 * r} a ${r} ${r} 0 0 1 ${-r} ${r} h ${2 * r - w} a ${r} ${r} 0 0 1 ${-r} ${-r} v ${2 * r - h} a ${r} ${r} 0 0 1 ${r} ${-r} Z`
          : `M ${x} ${y} h ${w} v ${h} h ${-w} Z`;
      } else if (tag === "line") d = `M ${num("x1")} ${num("y1")} L ${num("x2")} ${num("y2")}`;
      else if (tag === "polyline" || tag === "polygon") d = `M ${attr("points")}${tag === "polygon" ? " Z" : ""}`;
      else return false;
      const clean = d && cleanPath(d);
      if (!clean) return false;
      parts.push({
        d: clean,
        fill: style.fill,
        ...(style.stroke && style.stroke !== "none" ? { stroke: style.stroke, strokeWidth: style.strokeWidth } : {}),
        ...(style.opacity < 1 ? { opacity: style.opacity } : {}),
        ...(style.nonzero && style.fill !== "none" ? { rule: "nonzero" as const } : {}),
      });
    }
    return true;
  };

  // SVG's own defaults: solid fill, nonzero rule. Unstyled shapes take the chosen color.
  return walk(doc.documentElement, { fill: "currentColor", strokeWidth: 1, opacity: 1, nonzero: true }) && parts.length ? parts : null;
}

/**
 * Put a space between every number. Compact path data such as "a1 1 0 011 1" is valid SVG,
 * but the canvas library misreads it.
 */
function cleanPath(d: string): string | null {
  const out: string[] = [];
  const number = /^[\s,]*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/;
  const flag = /^[\s,]*([01])/;
  let rest = d;
  let cmd = "";
  let i = 0;
  while (rest.replace(/[\s,]+/g, "")) {
    const c = rest.match(/^[\s,]*([MmLlHhVvCcSsQqTtAaZz])/);
    if (c) {
      cmd = c[1];
      i = 0;
      out.push(cmd);
      rest = rest.slice(c[0].length);
      continue;
    }
    const isFlag = (cmd === "a" || cmd === "A") && (i % 7 === 3 || i % 7 === 4);
    const m = rest.match(isFlag ? flag : number);
    if (!cmd || !m) return null;
    out.push(m[1]);
    rest = rest.slice(m[0].length);
    i++;
  }
  return out.join(" ");
}
