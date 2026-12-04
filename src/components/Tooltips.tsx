"use client";
import { useEffect, useRef, useState } from "react";

/**
 * App-wide hover messages. Any element with a `title` (or `data-tip`) gets a styled tooltip
 * instead of the browser's plain one. Shortcuts written like "(Ctrl+Z)" show as key caps.
 */
type Tip = { text: string; keys: string[]; x: number; y: number; below: boolean };

function parse(raw: string): { text: string; keys: string[] } {
  const m = raw.match(/^(.*?)\s*\(((?:Ctrl|Shift|Alt|⌘|Cmd)[^)]*|[A-Z0-9]|Delete|Esc)\)\s*$/);
  if (!m) return { text: raw, keys: [] };
  return { text: m[1], keys: m[2].split("+").map((k) => k.trim()).filter(Boolean) };
}

export default function Tooltips() {
  const [tip, setTip] = useState<Tip | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const current = useRef<Element | null>(null);

  useEffect(() => {
    const hide = () => {
      window.clearTimeout(timer.current);
      current.current = null;
      setTip(null);
    };
    const over = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const el = (e.target as Element | null)?.closest?.("[title],[data-tip]");
      if (!el || el === current.current) return;
      // Take over the native tooltip.
      const t = el.getAttribute("title");
      if (t !== null) {
        if (t) el.setAttribute("data-tip", t);
        el.removeAttribute("title");
        if (!el.getAttribute("aria-label") && !(el.textContent || "").trim()) el.setAttribute("aria-label", t);
      }
      const text = el.getAttribute("data-tip");
      if (!text) return;
      hide();
      current.current = el;
      timer.current = window.setTimeout(() => {
        if (current.current !== el || !el.isConnected) return;
        const r = el.getBoundingClientRect();
        const below = r.bottom + 44 < window.innerHeight;
        setTip({ ...parse(text), x: r.left + r.width / 2, y: below ? r.bottom + 8 : r.top - 8, below });
      }, 350);
    };
    const out = (e: PointerEvent) => {
      const el = current.current;
      if (el && !(e.relatedTarget instanceof Node && el.contains(e.relatedTarget))) hide();
    };
    document.addEventListener("pointerover", over);
    document.addEventListener("pointerout", out);
    window.addEventListener("pointerdown", hide, true);
    window.addEventListener("keydown", hide, true);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("blur", hide);
    return () => {
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerout", out);
      window.removeEventListener("pointerdown", hide, true);
      window.removeEventListener("keydown", hide, true);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("blur", hide);
    };
  }, []);

  const ref = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState(0);
  useEffect(() => {
    if (!tip || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const pad = 8;
    setShift(r.left < pad ? pad - r.left : r.right > window.innerWidth - pad ? window.innerWidth - pad - r.right : 0);
  }, [tip]);

  if (!tip) return null;
  return (
    <div
      ref={ref}
      role="tooltip"
      style={{ left: tip.x + shift, top: tip.y }}
      className={`lumen-tip pointer-events-none fixed z-[1000] w-max max-w-[260px] ${tip.below ? "" : "lumen-tip-up"}`}
    >
      <div className="relative flex items-center gap-2 rounded-lg bg-[#1d1b33] px-2.5 py-1.5 text-[12px] font-medium leading-snug text-white shadow-[0_6px_20px_rgba(15,13,35,0.28)] ring-1 ring-white/10">
        <span>{tip.text}</span>
        {tip.keys.length > 0 && (
          <span className="flex shrink-0 items-center gap-0.5">
            {tip.keys.map((k) => (
              <kbd key={k} className="rounded bg-white/15 px-1.5 py-px font-sans text-[10.5px] font-semibold text-white/90">
                {k}
              </kbd>
            ))}
          </span>
        )}
        <span
          style={{ left: `calc(50% - ${shift}px)` }}
          className={`absolute h-2 w-2 -translate-x-1/2 rotate-45 bg-[#1d1b33] ${tip.below ? "-top-1" : "-bottom-1"}`}
        />
      </div>
    </div>
  );
}
