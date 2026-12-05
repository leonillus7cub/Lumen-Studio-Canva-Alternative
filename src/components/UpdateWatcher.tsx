"use client";
import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

const MINE = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";

/** Checks for a newer deployment and offers a one-click reload so everyone gets the latest version. */
export default function UpdateWatcher() {
  const [stale, setStale] = useState(false);
  useEffect(() => {
    if (MINE === "dev") return;
    let stop = false;
    const check = async () => {
      try {
        const r = await fetch("/api/version", { cache: "no-store" });
        const { id } = await r.json();
        if (!stop && id && id !== MINE) setStale(true);
      } catch {}
    };
    const onVis = () => document.visibilityState === "visible" && check();
    const t = setInterval(check, 60_000);
    document.addEventListener("visibilitychange", onVis);
    check();
    return () => {
      stop = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);
  if (!stale) return null;
  return (
    <div className="lumen-rise fixed bottom-4 left-1/2 z-[300] flex -translate-x-1/2 items-center gap-3 rounded-xl bg-[#17152b] px-4 py-2.5 text-sm text-white shadow-2xl ring-1 ring-white/15">
      <RefreshCw size={16} className="text-[#a78bfa]" />
      <span>A new version of Lumen Studio is ready.</span>
      <button onClick={() => location.reload()} className="rounded-lg bg-[#7c5cff] px-3 py-1 font-semibold hover:bg-[#6a49f0]">Update now</button>
      <button onClick={() => setStale(false)} className="text-white/60 hover:text-white" aria-label="Later">Later</button>
    </div>
  );
}
