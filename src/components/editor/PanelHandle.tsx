"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Small tab on a panel edge that hides or shows the panel. */
export default function PanelHandle({ side, open, onClick, label }: { side: "left" | "right"; open: boolean; onClick: () => void; label: string }) {
  // Left panel: handle sits on its right edge. Right panel: on its left edge.
  const pointLeft = side === "left" ? open : !open;
  return (
    <button
      onClick={onClick}
      title={`${open ? "Hide" : "Show"} ${label} (Ctrl+\\)`}
      className={`absolute top-1/2 z-20 flex h-14 w-4 -translate-y-1/2 items-center justify-center border border-[#e7e5ef] bg-white text-[#8a86a0] shadow-sm transition-colors hover:bg-[#f1edff] hover:text-[#5b3ff0] ${
        side === "left" ? "-right-4 rounded-r-lg border-l-0" : "-left-4 rounded-l-lg border-r-0"
      }`}
    >
      {pointLeft ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
    </button>
  );
}
