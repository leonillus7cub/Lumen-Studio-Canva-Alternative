"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { useEscape } from "@/lib/useEscape";
import { createPortal } from "react-dom";

/**
 * A popover rendered into <body> with fixed positioning, anchored under (or above) its trigger.
 * Never clipped by scrolling/overflow containers such as the toolbar.
 */
export default function Floating({
  anchor,
  onClose,
  width,
  children,
  placement = "below",
}: {
  anchor: HTMLElement | null;
  onClose: () => void;
  width: number;
  children: React.ReactNode;
  placement?: "below" | "above";
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    if (!anchor) return;
    const place = () => {
      const r = anchor.getBoundingClientRect();
      const h = panel.current?.offsetHeight ?? 200;
      let left = r.left + r.width / 2 - width / 2;
      left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
      let top = placement === "below" ? r.bottom + 8 : r.top - h - 8;
      if (placement === "below" && top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 8);
      if (placement === "above" && top < 8) top = r.bottom + 8;
      setPos({ left, top });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [anchor, width, placement]);
  useEscape(true, onClose);
  if (typeof document === "undefined") return null;
  return createPortal(
    <>
      <div className="fixed inset-0 z-[60]" onMouseDown={onClose} />
      <div
        ref={panel}
        className="fixed z-[61] rounded-xl border border-[#e7e5ef] bg-white p-3 text-[#1d1b33] shadow-xl"
        style={{ width, left: pos?.left ?? -9999, top: pos?.top ?? -9999 }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </>,
    document.body
  );
}
