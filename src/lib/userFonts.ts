"use client";
/** Fonts the user adds from their own files. They are kept in this browser only (IndexedDB). */
import { useSyncExternalStore } from "react";
import { ALL_FONTS, PRIVATE_FONTS } from "./fonts";
import { idbDel, idbGet, idbKeys, idbSet } from "./idb";

export const FONT_FILE_TYPES = ".ttf,.otf,.woff,.woff2";
const MAX_BYTES = 15 * 1024 * 1024;
const KEY = "font:";

const faces = new Map<string, FontFace>();
const NONE: string[] = [];
let names: string[] = NONE;
const subs = new Set<() => void>();
let loading: Promise<void> | null = null;

function changed() {
  names = [...faces.keys()].sort((a, b) => a.localeCompare(b));
  subs.forEach((f) => f());
  window.dispatchEvent(new Event("lumen-fonts-changed")); // the canvas redraws its text
}

async function register(name: string, data: ArrayBuffer) {
  const face = await new FontFace(name, data).load();
  document.fonts.add(face);
  faces.set(name, face);
}

/** Make the saved fonts usable. Safe to call often: it only reads them once. */
export function loadUserFonts() {
  if (typeof window === "undefined") return Promise.resolve();
  loading ??= (async () => {
    for (const key of await idbKeys()) {
      if (typeof key !== "string" || !key.startsWith(KEY)) continue;
      const data = await idbGet<ArrayBuffer>(key);
      if (data) await register(key.slice(KEY.length), data).catch(() => {});
    }
    if (faces.size) changed();
  })().catch(() => {});
  return loading;
}

/** A name that is safe to use in CSS and on the canvas, taken from the file name. */
function fontName(fileName: string) {
  let name = fileName.replace(/\.[^.]*$/, "").replace(/[_-]+/g, " ").replace(/[^\p{L}\p{M}\p{N} ]/gu, "").replace(/\s+/g, " ").trim();
  if (!/^\p{L}/u.test(name)) name = `Font ${name}`.trim();
  // don't replace a built-in font that has the same name
  return [...ALL_FONTS, ...PRIVATE_FONTS].some((f) => f.toLowerCase() === name.toLowerCase()) ? `${name} (mine)` : name;
}

/** Add one font file. Returns the name it can be picked by; throws a message fit to show the user. */
export async function addUserFont(file: File): Promise<string> {
  if (!/\.(ttf|otf|woff2?)$/i.test(file.name)) throw new Error(`${file.name}: use a .ttf, .otf, .woff or .woff2 file.`);
  if (file.size > MAX_BYTES) throw new Error(`${file.name} is too big (15 MB at most).`);
  await loadUserFonts();
  const name = fontName(file.name);
  const data = await file.arrayBuffer();
  const old = faces.get(name);
  try {
    await register(name, data);
  } catch {
    throw new Error(`${file.name} isn’t a readable font file.`);
  }
  if (old) document.fonts.delete(old); // the same file name again replaces the old font
  await idbSet(KEY + name, data);
  changed();
  return name;
}

export async function removeUserFont(name: string) {
  const face = faces.get(name);
  if (face) document.fonts.delete(face);
  faces.delete(name);
  await idbDel(KEY + name);
  changed();
}

function subscribe(f: () => void) {
  subs.add(f);
  loadUserFonts();
  return () => {
    subs.delete(f);
  };
}

/** Names of the user's own fonts, kept up to date. */
export const useUserFonts = () => useSyncExternalStore(subscribe, () => names, () => NONE);
