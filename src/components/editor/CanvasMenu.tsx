"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useEscape } from "@/lib/useEscape";
import {
  ArrowDownToLine, ArrowUpToLine, BoxSelect, ChevronDown, ChevronUp, ClipboardPaste, Copy, CopyPlus, Crop, Eraser,
  FilePlus2, FlipHorizontal2, FlipVertical2, Group, Lock, Scissors, Trash2, Type, Ungroup, Unlock,
} from "lucide-react";
import { activePage, useEditor } from "@/lib/store";
import { LUMEN_CLIP, toast } from "@/lib/clipboard";
import { pointOnPage } from "@/lib/pointer";
import { openMagicEraser } from "./MagicEraser";

type Item = { label: string; icon: React.ElementType; keys?: string; danger?: boolean; run: () => void };

/** Copy like Ctrl+C does: remember the elements and mark the system clipboard, so Ctrl+V pastes them too. */
function copy() {
  if (!useEditor.getState().copySelected()) return false;
  navigator.clipboard?.writeText(LUMEN_CLIP + Date.now()).catch(() => {});
  return true;
}

/** The actions for whatever is selected (or for the page when nothing is), in separate blocks. */
function menuItems(at: { x: number; y: number }, addText: () => void): Item[][] {
  const s = useEditor.getState();
  const page = activePage(s);
  if (!page) return [];
  const sel = page.elements.filter((e) => s.selectedIds.includes(e.id));
  const paste: Item = {
    label: "Paste", icon: ClipboardPaste, keys: "Ctrl+V",
    run: () => { if (!s.paste(pointOnPage(at))) toast("Nothing copied in Lumen yet. For images and text from other apps, press Ctrl+V."); },
  };
  const selectAll: Item = { label: "Select all", icon: BoxSelect, keys: "Ctrl+A", run: () => s.select(page.elements.map((e) => e.id)) };
  const addPage: Item = { label: "Add page", icon: FilePlus2, run: () => s.addPage(page.id) };

  if (!sel.length) {
    if (page.locked) return [[addPage]];
    return [[paste, selectAll], [{ label: "Add text", icon: Type, keys: "T", run: addText }, addPage]];
  }

  const one = sel.length === 1 ? sel[0] : null;
  const oneGroup = !!sel[0].groupId && sel.every((e) => e.groupId === sel[0].groupId);
  const locked = sel.every((e) => e.locked);
  const change = (key: "locked" | "flipX" | "flipY", value?: boolean) =>
    s.updatePage((p) => ({ ...p, elements: p.elements.map((e) => (s.selectedIds.includes(e.id) ? { ...e, [key]: value ?? !e[key] } : e)) }));

  const grouping: Item[] = [];
  if (sel.length > 1 && !oneGroup) grouping.push({ label: "Group", icon: Group, keys: "Ctrl+G", run: s.groupSelected });
  if (sel.some((e) => e.groupId)) grouping.push({ label: "Ungroup", icon: Ungroup, keys: "Ctrl+Shift+G", run: s.ungroupSelected });

  const extra: Item[] = [];
  if (one?.type === "text") extra.push({ label: "More text tools…", icon: Type, run: () => window.dispatchEvent(new CustomEvent("lumen-text-menu", { detail: at })) });
  if (one?.type === "image" && !one.locked) {
    extra.push({ label: "Crop", icon: Crop, run: () => s.setCrop(one.id) });
    extra.push({ label: "Magic eraser", icon: Eraser, run: () => openMagicEraser(one.id) });
  }

  return [
    [
      { label: "Copy", icon: Copy, keys: "Ctrl+C", run: copy },
      { label: "Cut", icon: Scissors, keys: "Ctrl+X", run: () => { if (copy()) s.removeSelected(); } },
      paste,
      { label: "Duplicate", icon: CopyPlus, keys: "Ctrl+D", run: s.duplicateSelected },
      { label: "Delete", icon: Trash2, keys: "Del", danger: true, run: s.removeSelected },
    ],
    grouping,
    [
      { label: "Bring to front", icon: ArrowUpToLine, keys: "Ctrl+Shift+]", run: () => s.reorderSelected("top") },
      { label: "Bring forward", icon: ChevronUp, keys: "Ctrl+]", run: () => s.reorderSelected("up") },
      { label: "Send backward", icon: ChevronDown, keys: "Ctrl+[", run: () => s.reorderSelected("down") },
      { label: "Send to back", icon: ArrowDownToLine, keys: "Ctrl+Shift+[", run: () => s.reorderSelected("bottom") },
    ],
    [
      { label: locked ? "Unlock" : "Lock", icon: locked ? Unlock : Lock, run: () => change("locked", !locked) },
      { label: "Flip horizontal", icon: FlipHorizontal2, run: () => change("flipX") },
      { label: "Flip vertical", icon: FlipVertical2, run: () => change("flipY") },
    ],
    extra,
    [selectAll],
  ];
}

/** Right-click menu of the workspace. */
export default function CanvasMenu({ at, onClose, addText }: { at: { x: number; y: number }; onClose: () => void; addText: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(at);
  useEscape(true, onClose);

  // Keep the whole menu on screen
  useLayoutEffect(() => {
    const { offsetWidth: w, offsetHeight: h } = ref.current!;
    setPos({ x: Math.max(8, Math.min(at.x, window.innerWidth - w - 8)), y: Math.max(8, Math.min(at.y, window.innerHeight - h - 8)) });
  }, [at]);

  useEffect(() => {
    const away = (e: Event) => !ref.current?.contains(e.target as Node) && onClose();
    const key = (e: KeyboardEvent) => e.key !== "Shift" && e.key !== "Control" && onClose();
    window.addEventListener("pointerdown", away, true);
    window.addEventListener("wheel", away, true);
    window.addEventListener("keydown", key);
    window.addEventListener("resize", onClose);
    return () => {
      window.removeEventListener("pointerdown", away, true);
      window.removeEventListener("wheel", away, true);
      window.removeEventListener("keydown", key);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      role="menu"
      style={{ left: pos.x, top: pos.y }}
      onContextMenu={(e) => e.preventDefault()}
      className="scroll-thin fixed z-[300] max-h-[calc(100vh-16px)] w-60 overflow-y-auto rounded-xl border border-[#e7e5ef] bg-white p-1 text-[#2b2840] shadow-xl"
    >
      {menuItems(at, addText)
        .filter((block) => block.length)
        .map((block, i) => (
          <div key={i} className={i ? "mt-1 border-t border-[#e7e5ef] pt-1" : ""}>
            {block.map(({ label, icon: Icon, keys, danger, run }) => (
              <button
                key={label}
                role="menuitem"
                onClick={() => {
                  onClose();
                  run();
                }}
                className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] ${danger ? "hover:bg-red-50 hover:text-red-600" : "hover:bg-[#f4f3f8]"}`}
              >
                <Icon size={15} />
                <span className="flex-1">{label}</span>
                {keys && <span className="text-[11px] text-[#8a86a0]">{keys}</span>}
              </button>
            ))}
          </div>
        ))}
    </div>
  );
}
