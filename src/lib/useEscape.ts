"use client";
import { useEffect, useRef } from "react";

type Layer = { current: () => void };

/** Open popups and modes, newest last. Esc only ever cancels the newest one. */
const layers: Layer[] = [];

function onKey(e: KeyboardEvent) {
  if (e.key !== "Escape" || !layers.length) return;
  e.preventDefault();
  e.stopImmediatePropagation(); // so the canvas doesn't also deselect
  layers[layers.length - 1].current();
}

/** Register something Esc can cancel. Returns the function that unregisters it. */
export function pushEscape(cancel: () => void) {
  const layer: Layer = { current: cancel };
  if (!layers.length) window.addEventListener("keydown", onKey, true);
  layers.push(layer);
  return () => {
    const i = layers.indexOf(layer);
    if (i >= 0) layers.splice(i, 1);
    if (!layers.length) window.removeEventListener("keydown", onKey, true);
  };
}

/** While `active`, pressing Esc calls `cancel` (if nothing newer is open). */
export function useEscape(active: boolean, cancel: () => void) {
  const latest = useRef(cancel);
  latest.current = cancel;
  useEffect(() => {
    if (active) return pushEscape(() => latest.current());
  }, [active]);
}
