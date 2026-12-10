"use client";
import { toast } from "@/lib/clipboard";
import { useEscape } from "@/lib/useEscape";
import { useMemo, useRef, useState } from "react";
import {
  X, Search, Sparkles, Presentation, Share2, Film, Printer, FileText, PenTool, Gem, Ruler, CloudUpload,
  Image as ImageIcon, BarChart3, SquarePlay as Youtube, Mail, Smartphone, Square, CreditCard, Megaphone, Award, Layout, Loader2,
} from "lucide-react";

export interface SizeOption {
  label: string;
  width: number;
  height: number;
  icon: React.ElementType;
  color: [string, string];
}

type Cat = { key: string; label: string; icon: React.ElementType; tint: string };

export const CATEGORIES: Cat[] = [
  { key: "foryou", label: "For you", icon: Sparkles, tint: "#7c5cff" },
  { key: "presentations", label: "Presentations", icon: Presentation, tint: "#f97316" },
  { key: "social", label: "Social media", icon: Share2, tint: "#ec4899" },
  { key: "video", label: "Videos", icon: Film, tint: "#a855f7" },
  { key: "print", label: "Print", icon: Printer, tint: "#3b82f6" },
  { key: "docs", label: "Docs", icon: FileText, tint: "#06b6d4" },
  { key: "whiteboard", label: "Whiteboards", icon: PenTool, tint: "#10b981" },
  { key: "brand", label: "Logos & web", icon: Gem, tint: "#f59e0b" },
  { key: "custom", label: "Custom size", icon: Ruler, tint: "#1d1b33" },
  { key: "upload", label: "Upload", icon: CloudUpload, tint: "#1d1b33" },
];

const S = (label: string, width: number, height: number, icon: React.ElementType, color: [string, string]): SizeOption => ({ label, width, height, icon, color });

export const SIZES: Record<string, SizeOption[]> = {
  presentations: [
    S("Presentation (16:9)", 1920, 1080, BarChart3, ["#fb923c", "#ea580c"]),
    S("Presentation (4:3)", 1024, 768, BarChart3, ["#fdba74", "#f97316"]),
    S("Mobile presentation", 1080, 1920, Smartphone, ["#fb7185", "#f97316"]),
  ],
  social: [
    S("Instagram Post (4:5)", 1080, 1350, ImageIcon, ["#f472b6", "#a855f7"]),
    S("Square Post (1:1)", 1080, 1080, Square, ["#ec4899", "#f97316"]),
    S("Story / Reel cover", 1080, 1920, Smartphone, ["#c084fc", "#ec4899"]),
    S("Facebook Post", 1200, 630, Share2, ["#60a5fa", "#2563eb"]),
    S("Facebook Cover", 1640, 624, Layout, ["#93c5fd", "#3b82f6"]),
    S("X / Twitter Post", 1600, 900, Share2, ["#64748b", "#0f172a"]),
    S("LinkedIn Post", 1200, 1200, Share2, ["#38bdf8", "#0369a1"]),
    S("YouTube Thumbnail", 1280, 720, Youtube, ["#f87171", "#dc2626"]),
    S("YouTube Banner", 2560, 1440, Youtube, ["#fca5a5", "#ef4444"]),
    S("Pinterest Pin", 1000, 1500, ImageIcon, ["#fb7185", "#be123c"]),
  ],
  video: [
    S("Landscape Video", 1920, 1080, Film, ["#e879f9", "#a855f7"]),
    S("Mobile Video", 1080, 1920, Film, ["#d8b4fe", "#9333ea"]),
  ],
  print: [
    S("Flyer (A4, Portrait)", 1240, 1754, Megaphone, ["#a78bfa", "#7c3aed"]),
    S("Poster (18×24 in)", 1800, 2400, Megaphone, ["#818cf8", "#4f46e5"]),
    S("Business Card", 1050, 600, CreditCard, ["#5eead4", "#0f766e"]),
    S("Postcard", 1800, 1200, Mail, ["#fcd34d", "#f59e0b"]),
    S("Invitation (5×7 in)", 1500, 2100, Mail, ["#f9a8d4", "#db2777"]),
    S("Certificate", 2000, 1414, Award, ["#fde68a", "#d97706"]),
  ],
  docs: [
    S("Document (A4, Portrait)", 1240, 1754, FileText, ["#60a5fa", "#4f46e5"]),
    S("Doc (Digital)", 816, 1056, FileText, ["#2dd4bf", "#0891b2"]),
    S("Resume", 1240, 1754, FileText, ["#94a3b8", "#334155"]),
    S("US Letter", 1275, 1650, FileText, ["#7dd3fc", "#0284c7"]),
  ],
  whiteboard: [S("Whiteboard", 4000, 2250, PenTool, ["#6ee7b7", "#059669"])],
  brand: [
    S("Logo", 500, 500, Gem, ["#38bdf8", "#2563eb"]),
    S("Email Header", 600, 200, Mail, ["#a5b4fc", "#6366f1"]),
    S("Website Banner", 1920, 600, Layout, ["#fdba74", "#ea580c"]),
  ],
};

const FOR_YOU = ["Presentation (16:9)", "Instagram Post (4:5)", "Document (A4, Portrait)", "Flyer (A4, Portrait)", "Landscape Video", "Doc (Digital)", "YouTube Thumbnail", "Logo"];
const ALL = Object.values(SIZES).flat();

/** Original illustration for a size card: a tilted mini "page" in the right proportions with an icon. */
function SizeArt({ o }: { o: SizeOption }) {
  const max = 92;
  const r = o.width / o.height;
  const w = r >= 1 ? max * 1.25 : Math.max(46, max * r);
  const h = r >= 1 ? Math.max(40, (max * 1.25) / r) : max;
  const Icon = o.icon;
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div
        className="flex items-center justify-center rounded-xl border-4 border-white shadow-[0_6px_18px_rgba(15,23,42,0.18)] transition group-hover:-translate-y-1 group-hover:rotate-[-2deg]"
        style={{ width: w, height: h, background: `linear-gradient(135deg, ${o.color[0]}, ${o.color[1]})` }}
      >
        <Icon size={Math.min(w, h) * 0.42} className="text-white" strokeWidth={2} />
      </div>
    </div>
  );
}

const UNITS = { px: 1, in: 96, cm: 37.795, mm: 3.7795 } as const;

export default function CreateDesignModal({
  open,
  onClose,
  onCreate,
  onUpload,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (label: string, w: number, h: number) => void;
  onUpload: (file: File) => Promise<void>;
}) {
  const [cat, setCat] = useState("foryou");
  const [q, setQ] = useState("");
  const [custom, setCustom] = useState({ w: 1080, h: 1080, unit: "px" as keyof typeof UNITS });
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const list = useMemo(() => {
    if (q.trim()) return ALL.filter((o) => o.label.toLowerCase().includes(q.toLowerCase()));
    if (cat === "foryou") return FOR_YOU.map((l) => ALL.find((o) => o.label === l)!).filter(Boolean);
    return SIZES[cat] ?? [];
  }, [cat, q]);

  useEscape(open, onClose);
  if (!open) return null;
  const catLabel = q.trim() ? `Results for “${q}”` : cat === "foryou" ? "Popular sizes" : CATEGORIES.find((c) => c.key === cat)?.label;

  return (
    <div className="lumen-fade fixed inset-0 z-[90] flex items-center justify-center bg-[#0d0b18]/50 p-4 backdrop-blur-[2px]" onMouseDown={onClose}>
      <div className="lumen-pop relative flex h-[min(820px,92vh)] w-[min(1440px,96vw)] overflow-hidden rounded-3xl bg-white shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <aside className="scroll-thin hidden w-72 shrink-0 overflow-y-auto px-6 py-7 md:block">
          <h2 className="mb-6 text-[28px] font-bold tracking-tight text-[#1d1b33]">Create a design</h2>
          <nav className="space-y-0.5">
            {CATEGORIES.map((c) => (
              <button
                key={c.key}
                onClick={() => {
                  setQ("");
                  if (c.key === "upload") fileRef.current?.click();
                  setCat(c.key);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] ${cat === c.key && !q ? "bg-[#f1edff] text-[#4b32d4]" : "text-[#2b2840] hover:bg-[#f4f3f8]"}`}
              >
                <c.icon size={18} style={{ color: c.tint }} />
                {c.label}
              </button>
            ))}
          </nav>
        </aside>
        <section className="scroll-thin flex min-w-0 flex-1 flex-col overflow-y-auto px-7 py-7">
          <div className="flex items-center gap-2 rounded-xl border-2 border-[#7c5cff] px-4 py-2.5">
            <Search size={18} className="text-[#8a86a0]" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="What would you like to create?" className="flex-1 bg-transparent text-[15px] outline-none" />
          </div>

          {cat === "custom" && !q.trim() ? (
            <div className="mt-8 max-w-md">
              <h3 className="mb-4 text-lg font-semibold">Custom size</h3>
              <div className="flex items-end gap-3">
                <label className="flex-1 text-xs text-[#6b6785]">
                  Width
                  <input type="number" min={1} value={custom.w} onChange={(e) => setCustom({ ...custom, w: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e7e5ef] px-3 py-2 text-sm text-[#1d1b33] outline-none focus:border-[#7c5cff]" />
                </label>
                <label className="flex-1 text-xs text-[#6b6785]">
                  Height
                  <input type="number" min={1} value={custom.h} onChange={(e) => setCustom({ ...custom, h: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e7e5ef] px-3 py-2 text-sm text-[#1d1b33] outline-none focus:border-[#7c5cff]" />
                </label>
                <select value={custom.unit} onChange={(e) => setCustom({ ...custom, unit: e.target.value as keyof typeof UNITS })} className="rounded-lg border border-[#e7e5ef] px-3 py-2 text-sm outline-none">
                  {Object.keys(UNITS).map((u) => (
                    <option key={u}>{u}</option>
                  ))}
                </select>
              </div>
              <p className="mt-2 text-xs text-[#8a86a0]">
                = {Math.round(custom.w * UNITS[custom.unit])} × {Math.round(custom.h * UNITS[custom.unit])} px
              </p>
              <button
                onClick={() => {
                  const w = Math.round(custom.w * UNITS[custom.unit]);
                  const h = Math.round(custom.h * UNITS[custom.unit]);
                  if (w >= 20 && h >= 20 && w <= 8000 && h <= 8000) onCreate("Untitled design", w, h);
                  else toast("Please choose a size between 20 and 8000 px on each side.", "error");
                }}
                className="mt-5 w-full rounded-xl bg-[#7c5cff] py-3 text-sm font-semibold text-white hover:bg-[#6a4cf0]"
              >
                Create new design
              </button>
            </div>
          ) : cat === "upload" && !q.trim() ? (
            <div
              className="mt-8 flex flex-1 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#d6d3e4] p-10 text-center"
              onDragOver={(e) => e.preventDefault()}
              onDrop={async (e) => {
                e.preventDefault();
                const f = e.dataTransfer.files[0];
                if (f?.type.startsWith("image/")) {
                  setBusy(true);
                  await onUpload(f);
                  setBusy(false);
                }
              }}
            >
              {busy ? <Loader2 className="animate-spin text-[#7c5cff]" size={36} /> : <CloudUpload className="text-[#7c5cff]" size={40} />}
              <p className="mt-3 font-semibold">Start from your own image</p>
              <p className="mt-1 text-sm text-[#6b6785]">Drop an image here, or choose a file. The design will match the image size.</p>
              <button onClick={() => fileRef.current?.click()} className="mt-5 rounded-xl bg-[#7c5cff] px-6 py-2.5 text-sm font-semibold text-white">
                Choose file
              </button>
            </div>
          ) : (
            <>
              <h3 className="mb-4 mt-7 text-lg font-semibold text-[#1d1b33]">{catLabel}</h3>
              {!list.length && <p className="text-sm text-[#8a86a0]">No sizes match. Try “Custom size”.</p>}
              <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
                {list.map((o) => (
                  <button key={o.label} onClick={() => onCreate(o.label, o.width, o.height)} className="group text-left">
                    <div className="aspect-[4/3] rounded-2xl bg-[#f4f3f8] transition group-hover:bg-[#ece9f8]">
                      <SizeArt o={o} />
                    </div>
                    <div className="mt-2 text-[14px] text-[#1d1b33]">{o.label}</div>
                    <div className="text-xs text-[#8a86a0]">
                      {o.width} × {o.height} px
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setBusy(true);
              await onUpload(f);
              setBusy(false);
            }}
          />
        </section>
        <button onClick={onClose} title="Close" className="absolute right-4 top-4 rounded-full bg-white p-2 text-[#4a4662] shadow hover:bg-[#f4f3f8]">
          <X size={20} />
        </button>
      </div>
    </div>
  );
}
