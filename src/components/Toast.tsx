"use client";
import { useEffect, useRef, useState } from "react";
import { Check, AlertCircle, Trash2 } from "lucide-react";
import type { ConfirmOptions } from "@/lib/dialog";

type Pending = ConfirmOptions & { resolve: (v: boolean) => void };

/** In-app confirmation dialog. Open it with confirmDialog() from lib/dialog. */
function ConfirmHost() {
  const [q, setQ] = useState<Pending[]>([]);
  const okRef = useRef<HTMLButtonElement>(null);
  const cur = q[0];
  useEffect(() => {
    const on = (e: Event) => setQ((x) => [...x, (e as CustomEvent).detail as Pending]);
    window.addEventListener("lumen-confirm", on);
    return () => window.removeEventListener("lumen-confirm", on);
  }, []);
  const answer = (v: boolean) => {
    cur?.resolve(v);
    setQ((x) => x.slice(1));
  };
  useEffect(() => {
    if (!cur) return;
    okRef.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); cur.resolve(false); setQ((x) => x.slice(1)); }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [cur]);
  if (!cur) return null;
  return (
    <div className="lumen-fade fixed inset-0 z-[300] flex items-center justify-center bg-black/50 p-4" onMouseDown={() => answer(false)}>
      <div role="alertdialog" aria-modal="true" onMouseDown={(e) => e.stopPropagation()} className="lumen-pop w-full max-w-sm rounded-2xl bg-white p-5 text-[#1d1b33] shadow-2xl" style={{ background: "#ffffff", color: "#1d1b33" }}>
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ background: cur.danger ? "#fde8e8" : "#f1edff", color: cur.danger ? "#b42318" : "#5b3ff0" }}>
            {cur.danger ? <Trash2 size={18} /> : <AlertCircle size={18} />}
          </span>
          <div className="min-w-0">
            <p className="text-[15px] font-semibold leading-snug">{cur.title}</p>
            {cur.message && <p className="mt-1 text-sm" style={{ color: "#6b6785" }}>{cur.message}</p>}
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={() => answer(false)} className="rounded-lg px-4 py-2 text-sm font-medium" style={{ border: "1px solid #e7e5ef", background: "#ffffff", color: "#1d1b33" }}>
            Cancel
          </button>
          <button ref={okRef} onClick={() => answer(true)} className="rounded-lg px-4 py-2 text-sm font-semibold" style={{ background: cur.danger ? "#d92d20" : "#7c5cff", color: "#ffffff" }}>
            {cur.confirmText ?? (cur.danger ? "Delete" : "OK")}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Small bottom-center notice. Trigger with toast() from lib/clipboard. Also hosts the confirm dialog. */
export default function Toast() {
  const [t, setT] = useState<{ message: string; kind: "ok" | "error"; id: number } | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const on = (e: Event) => {
      const d = (e as CustomEvent).detail;
      setT({ ...d, id: Date.now() });
      clearTimeout(timer);
      timer = setTimeout(() => setT(null), d.kind === "error" ? 5000 : 2500);
    };
    window.addEventListener("lumen-toast", on);
    return () => {
      window.removeEventListener("lumen-toast", on);
      clearTimeout(timer);
    };
  }, []);
  return (
    <>
      <ConfirmHost />
      {t && (
        <div role="status" className="pointer-events-none fixed bottom-16 left-1/2 z-[200] -translate-x-1/2">
          <div key={t.id} className={`lumen-rise flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-white shadow-lg ${t.kind === "ok" ? "bg-[#1d1b33]" : "bg-[#b42318]"}`}>
            {t.kind === "ok" ? <Check size={16} /> : <AlertCircle size={16} />} {t.message}
          </div>
        </div>
      )}
    </>
  );
}
