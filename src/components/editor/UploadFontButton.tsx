"use client";
import { useRef, useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { toast } from "@/lib/clipboard";
import { addUserFont, FONT_FILE_TYPES } from "@/lib/userFonts";

/** Choose font files from the computer. `onAdded` gets the name of the first one that worked. */
export default function UploadFontButton({ onAdded, className }: { onAdded?: (name: string) => void; className: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const add = async (files: File[]) => {
    setBusy(true);
    const added: string[] = [];
    for (const file of files) {
      try {
        added.push(await addUserFont(file));
      } catch (e) {
        toast((e as Error).message, "error");
      }
    }
    setBusy(false);
    if (!added.length) return;
    toast(added.length === 1 ? `Added the font “${added[0]}”.` : `Added ${added.length} fonts.`);
    onAdded?.(added[0]);
  };

  return (
    <>
      <input
        ref={input}
        type="file"
        accept={FONT_FILE_TYPES}
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = ""; // so the same file can be chosen again
          if (files.length) add(files);
        }}
      />
      <button type="button" disabled={busy} onClick={() => input.current?.click()} className={className}>
        {busy ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />} Upload a font
      </button>
    </>
  );
}
