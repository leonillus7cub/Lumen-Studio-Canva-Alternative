"use client";
import { useState } from "react";
import DonateModal from "@/components/DonateModal";
import { Heart } from "lucide-react";

/** Small credit line with a Telegram link and a KHQR donation popup. */
export default function Credit() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <span>
        Made by{" "}
        <a href="https://t.me/benn369" target="_blank" rel="noopener noreferrer" className="font-medium text-[#7c5cff] hover:underline">@benn369</a>
        {" · "}
        <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1 hover:text-[#7c5cff]">
          <Heart size={11} className="fill-current" /> Support
        </button>
      </span>
      <DonateModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
