"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronDown, Search, Check } from "lucide-react";
import { FONT_GROUPS, PRIVATE_FONTS, privateFontsReady, subscribePrivateFonts } from "@/lib/fonts";
import Floating from "./Floating";

/** Font dropdown that previews every font name in its own typeface. */
export default function FontPicker({ value, onChange, className = "" }: { value: string; onChange: (f: string) => void; className?: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    setQ("");
    // scroll current font into view
    setTimeout(() => listRef.current?.querySelector("[data-current]")?.scrollIntoView({ block: "center" }), 30);
  }, [open]);
  const hasPrivate = useSyncExternalStore(subscribePrivateFonts, privateFontsReady, () => false);
  const all = hasPrivate ? FONT_GROUPS.map((g) => (g.local ? { ...g, fonts: [...g.fonts, ...PRIVATE_FONTS] } : g)) : FONT_GROUPS;
  const groups = all.map((g) => ({ ...g, fonts: g.fonts.filter((f) => f.toLowerCase().includes(q.toLowerCase())) })).filter((g) => g.fonts.length);
  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <button
        onClick={() => setOpen(!open)}
        title="Font"
        className="flex h-8 w-full items-center justify-between gap-2 rounded-md border border-[#e7e5ef] bg-white px-2 text-[14px] hover:border-[#c9c3e6]"
      >
        <span className="truncate" style={{ fontFamily: `"${value}"` }}>
          {value}
        </span>
        <ChevronDown size={14} className="shrink-0 text-[#8a86a0]" />
      </button>
      {open && (
        <Floating anchor={wrapRef.current} onClose={() => setOpen(false)} width={288}>
          <div className="-m-3 flex max-h-[60vh] flex-col">
            <div className="flex items-center gap-2 border-b border-[#efedf5] px-3 py-2">
              <Search size={15} className="text-[#8a86a0]" />
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search fonts" className="flex-1 text-sm outline-none" />
            </div>
            <div ref={listRef} className="scroll-thin overflow-y-auto py-1">
              {groups.map((g) => (
                <div key={g.label}>
                  <p className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-wider text-[#8a86a0]">{g.label}</p>
                  {g.fonts.map((f) => (
                    <button
                      key={f}
                      data-current={f === value ? "1" : undefined}
                      onClick={() => {
                        onChange(f);
                        setOpen(false);
                      }}
                      className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-[19px] leading-tight hover:bg-[#f4f3f8] ${f === value ? "bg-[#f1edff]" : ""}`}
                      style={{ fontFamily: `"${f}"` }}
                    >
                      <span className="truncate">{f}</span>
                      {f === value && <Check size={15} className="shrink-0 text-[#5b3ff0]" />}
                    </button>
                  ))}
                </div>
              ))}
              {!groups.length && <p className="px-3 py-4 text-sm text-[#8a86a0]">No fonts match.</p>}
            </div>
          </div>
        </Floating>
      )}
    </div>
  );
}
