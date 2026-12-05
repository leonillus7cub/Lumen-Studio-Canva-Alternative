"use client";
import { useEffect, useState } from "react";
import { Heart, Monitor, Moon, RefreshCw, Send, Sun } from "lucide-react";
import { apply, read, THEME_KEY, type Mode } from "@/components/ThemeToggle";
import DonateModal from "@/components/DonateModal";
import FolderStatus from "@/components/FolderStatus";
import { toast } from "@/lib/clipboard";

const MODES: { key: Mode; label: string; icon: React.ElementType }[] = [
  { key: "system", label: "Auto", icon: Monitor },
  { key: "light", label: "Light", icon: Sun },
  { key: "dark", label: "Dark", icon: Moon },
];

const H = "mb-2 mt-5 text-[11px] font-semibold uppercase tracking-wide text-[#8a86a0]";

/** Editor settings: appearance, where designs are saved, updates, and support. */
export default function SettingsPanel() {
  const [mode, setMode] = useState<Mode>("system");
  const [checking, setChecking] = useState(false);
  const [donate, setDonate] = useState(false);
  useEffect(() => setMode(read()), []);

  const pick = (m: Mode) => {
    try {
      if (m === "system") localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, m);
    } catch {}
    apply(m);
    setMode(m);
  };

  const checkUpdate = async () => {
    setChecking(true);
    try {
      const { id } = await (await fetch("/api/version", { cache: "no-store" })).json();
      const mine = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";
      if (mine !== "dev" && id !== mine) location.reload();
      else toast("You have the latest version.");
    } catch {
      toast("Could not check for updates.", "error");
    } finally {
      setChecking(false);
    }
  };

  return (
    <div>
      <h3 className="mb-1 text-[13px] font-semibold uppercase tracking-wide text-[#6b6785]">Settings</h3>

      <div className={H}>Appearance</div>
      <div className="grid grid-cols-3 gap-2">
        {MODES.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => pick(key)}
            aria-pressed={mode === key}
            className={`flex flex-col items-center gap-1 rounded-xl border py-3 text-xs font-medium transition ${mode === key ? "border-[#7c5cff] bg-[#f1edff] text-[#5b3ff0]" : "border-[#e7e5ef] hover:border-[#7c5cff]"}`}
          >
            <Icon size={18} />
            {label}
          </button>
        ))}
      </div>

      <div className={H}>Saving</div>
      <FolderStatus />

      <div className={H}>Updates</div>
      <button onClick={checkUpdate} disabled={checking} className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#e7e5ef] py-2.5 text-sm font-medium hover:border-[#7c5cff]">
        <RefreshCw size={15} className={checking ? "animate-spin" : ""} /> Check for updates
      </button>

      <div className={H}>About</div>
      <p className="text-xs leading-relaxed text-[#6b6785]">Lumen Studio is free. Made by <b>@benn369</b>.</p>
      <div className="mt-3 flex gap-2">
        <a href="https://t.me/benn369" target="_blank" rel="noopener noreferrer" className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#e7e5ef] py-2 text-xs font-medium hover:border-[#7c5cff]">
          <Send size={14} /> Telegram
        </a>
        <button onClick={() => setDonate(true)} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#e7e5ef] py-2 text-xs font-medium hover:border-[#7c5cff]">
          <Heart size={14} className="fill-current text-[#ef4444]" /> Donate
        </button>
      </div>
      <DonateModal open={donate} onClose={() => setDonate(false)} />
    </div>
  );
}
