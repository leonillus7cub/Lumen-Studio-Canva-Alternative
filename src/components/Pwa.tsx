"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useEscape } from "@/lib/useEscape";
import { AppWindow, Check, Download, MonitorDown, X } from "lucide-react";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

let deferred: InstallEvent | null = null;
let installed = false;
const subs = new Set<() => void>();
const notify = () => subs.forEach((f) => f());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    installed = true;
    notify();
  });
}

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};

/** Registers the service worker (once, on the client). */
export function PwaSetup() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (location.hostname === "localhost" && process.env.NODE_ENV !== "production") return; // keep dev hot reload clean
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}

/** Download link for the Windows app. Set NEXT_PUBLIC_DESKTOP_DOWNLOAD_URL to override. */
export const DESKTOP_DOWNLOAD_URL = process.env.NEXT_PUBLIC_DESKTOP_DOWNLOAD_URL || "/download/Lumen-Setup.exe";

/** "Get the app" button: install as an app from the browser, or download the Windows app. Hidden inside the desktop app. */
export function GetAppButton({ className = "" }: { className?: string }) {
  const canInstall = useSyncExternalStore(subscribe, () => !!deferred, () => false);
  const justInstalled = useSyncExternalStore(subscribe, () => installed, () => false);
  const [open, setOpen] = useState(false);
  useEscape(open, () => setOpen(false));
  const [hide, setHide] = useState(true);
  const [hasExe, setHasExe] = useState<boolean | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Not shown in the desktop app or when already running as an installed app.
    setHide(!!window.lumenDesktop || window.matchMedia("(display-mode: standalone)").matches);
  }, []);
  useEffect(() => {
    if (!open || hasExe !== null) return;
    fetch(DESKTOP_DOWNLOAD_URL, { method: "HEAD" })
      .then((r) => setHasExe(r.ok && !(r.headers.get("content-type") || "").includes("text/html")))
      .catch(() => setHasExe(false));
  }, [open, hasExe]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [open]);

  if (hide) return null;
  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice.catch(() => null);
    deferred = null;
    setOpen(false);
  };
  const item = "flex w-full items-start gap-3 rounded-lg p-2.5 text-left hover:bg-[#f4f3f8]";
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(!open)} className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap ${className}`}>
        <MonitorDown size={16} /> Get the app
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-50 w-80 rounded-xl border border-[#e7e5ef] bg-white p-2 text-[#1d1b33] shadow-xl">
          <div className="flex items-center justify-between px-2.5 pb-1 pt-1">
            <span className="text-sm font-semibold">Use Lumen as a desktop app</span>
            <button onClick={() => setOpen(false)} className="rounded p-1 text-[#6b6785] hover:bg-[#f4f3f8]">
              <X size={14} />
            </button>
          </div>
          {hasExe === false ? (
            <div className={item}>
              <Download size={18} className="mt-0.5 shrink-0 text-[#8a86a0]" />
              <span>
                <span className="block text-sm font-semibold text-[#6b6785]">Windows app: coming soon</span>
                <span className="block text-xs text-[#6b6785]">For now, install from this browser below. It works the same way.</span>
              </span>
            </div>
          ) : (
          <a href={DESKTOP_DOWNLOAD_URL} download className={item}>
              <Download size={18} className="mt-0.5 shrink-0 text-[#7c5cff]" />
              <span>
                <span className="block text-sm font-semibold">Download for Windows</span>
                <span className="block text-xs text-[#6b6785]">Lumen Setup .exe. Saves every design to Documents\Lumen automatically.</span>
              </span>
            </a>
          )}
          {justInstalled ? (
            <div className={item}>
              <Check size={18} className="mt-0.5 shrink-0 text-green-600" />
              <span className="text-sm">Installed. Open Lumen from your Start menu or desktop.</span>
            </div>
          ) : canInstall ? (
            <button onClick={install} className={item}>
              <AppWindow size={18} className="mt-0.5 shrink-0 text-[#7c5cff]" />
              <span>
                <span className="block text-sm font-semibold">Install from this browser</span>
                <span className="block text-xs text-[#6b6785]">Quick and small. Opens in its own window, works on any computer.</span>
              </span>
            </button>
          ) : (
            <div className={item}>
              <AppWindow size={18} className="mt-0.5 shrink-0 text-[#7c5cff]" />
              <span>
                <span className="block text-sm font-semibold">Install from this browser</span>
                <span className="block text-xs text-[#6b6785]">In Chrome or Edge, click the install icon at the right end of the address bar.</span>
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
