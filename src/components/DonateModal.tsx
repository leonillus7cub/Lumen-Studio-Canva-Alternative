"use client";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Coffee, Heart, Send, X } from "lucide-react";

/** Friendly donation popup with the KHQR code. */
export default function DonateModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  // Rendered on <body> so no panel or transformed parent can clip or offset it.
  return createPortal(
    <div className="lumen-fade fixed inset-0 z-[400] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose} role="dialog" aria-modal="true" aria-label="Support Lumen Studio">
      <div className="relative w-full max-h-[94vh] max-w-sm overflow-y-auto rounded-3xl bg-[#1d1a33] text-white shadow-2xl ring-1 ring-white/10" onClick={(e) => e.stopPropagation()}>
        <div className="relative bg-gradient-to-br from-[#7c5cff] via-[#9b6bff] to-[#ff6b9d] px-6 pb-12 pt-7 text-center">
          <button onClick={onClose} aria-label="Close" className="absolute right-3 top-3 rounded-full p-1.5 text-white/80 hover:bg-white/20 hover:text-white"><X size={18} /></button>
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-white/20 ring-4 ring-white/20">
            <Heart size={28} className="fill-white text-white" />
          </div>
          <h2 className="text-xl font-bold">Enjoying Lumen Studio?</h2>
          <p className="mt-1.5 text-sm text-white/90">It&apos;s free and always will be. If it helped you create something nice, you can buy me a coffee.</p>
        </div>
        <div className="relative -mt-8 px-6 pb-6">
          <div className="rounded-2xl bg-white p-3 shadow-xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/donate-khqr.png" alt="KHQR donation code" className="mx-auto w-full rounded-lg" />
          </div>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-white/70">
            <Coffee size={14} /> Scan with any KHQR-supported banking app
          </p>
          <p className="mt-3 text-center text-sm text-white/90">Every bit helps me keep building new features. Thank you for your kindness! 💜</p>
          <a href="https://t.me/benn369" target="_blank" rel="noopener noreferrer" className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-white/10 py-2.5 text-sm font-medium hover:bg-white/20">
            <Send size={15} /> Say hi on Telegram @benn369
          </a>
          <button onClick={onClose} className="mt-2 w-full rounded-xl py-2 text-xs text-white/60 hover:text-white">Maybe later</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
