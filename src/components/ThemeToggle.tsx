"use client";
import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export type Mode = "system" | "light" | "dark";
export const THEME_KEY = "lumen-theme";

/** Runs before the page paints, so there's no flash of the wrong theme. */
export const themeScript = `(function(){try{var m=localStorage.getItem("${THEME_KEY}")||"system";var d=m==="dark"||(m==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;

export function apply(mode: Mode) {
  const dark = mode === "dark" || (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function read(): Mode {
  try {
    const m = localStorage.getItem(THEME_KEY);
    return m === "light" || m === "dark" ? m : "system";
  } catch {
    return "system";
  }
}

/** One click switches between light and dark. Until you pick, it follows your system setting. */
export default function ThemeToggle({ className = "", showLabel = true }: { className?: string; showLabel?: boolean }) {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (read() !== "system") return;
      apply("system");
      setDark(document.documentElement.classList.contains("dark"));
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const toggle = () => {
    const m: Mode = dark ? "light" : "dark";
    try {
      localStorage.setItem(THEME_KEY, m);
    } catch {}
    apply(m);
    setDark(!dark);
  };
  const Icon = dark ? Sun : Moon;
  const label = dark ? "Light mode" : "Dark mode";
  return (
    <button
      onClick={toggle}
      title={dark ? "Switch to the light theme" : "Switch to the dark theme (easier on your eyes at night)"}
      aria-label={label}
      aria-pressed={dark}
      className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap ${className}`}
    >
      <Icon size={16} />
      {showLabel && <span className="text-sm font-medium">{label}</span>}
    </button>
  );
}
