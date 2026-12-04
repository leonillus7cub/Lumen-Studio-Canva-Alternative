"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileDown, FileUp, Loader2 } from "lucide-react";
import { useEditor } from "@/lib/store";
import { designToFile, importDesignFile } from "@/lib/storage";
import { toast } from "@/lib/clipboard";

const isDesignFile = (f: File) => /\.json$/i.test(f.name) || f.type === "application/json";

/** Download the open design as a .lumen.json file a friend can import. */
export async function exportDesignFile() {
  const d = useEditor.getState().design;
  if (!d) return;
  const blob = await designToFile(d);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${d.name.replace(/[^\w\- ]+/g, "").replace(/\s+/g, " ").trim() || "design"}.lumen.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast("Design file saved. Send it to a friend and they can use Import design.");
}

function useImporter() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const run = async (f: File) => {
    setBusy(true);
    try {
      const id = await importDesignFile(f);
      router.push(`/editor/${id}`);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

/** Button that opens a .lumen.json file. */
export function ImportDesignButton({ className, label = "Import design", iconOnly }: { className?: string; label?: string; iconOnly?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const { busy, run } = useImporter();
  return (
    <>
      <input
        ref={input}
        type="file"
        accept=".json,.lumen.json,application/json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) run(f);
        }}
      />
      <button title="Open a .lumen.json design file (you can also drop it anywhere on this page)" onClick={() => input.current?.click()} className={className}>
        {busy ? <Loader2 size={16} className="animate-spin" /> : <FileUp size={16} />}
        {!iconOnly && label}
      </button>
    </>
  );
}

export function ExportDesignButton({ className, label = "Export file" }: { className?: string; label?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      title="Save this design as a .lumen.json file to send to a friend"
      onClick={async () => {
        setBusy(true);
        await exportDesignFile().finally(() => setBusy(false));
      }}
      className={className}
    >
      {busy ? <Loader2 size={16} className="animate-spin" /> : <FileDown size={16} />} {label}
    </button>
  );
}

/** Drop a .lumen.json anywhere on the page to open it. Shows an overlay while dragging a file. */
export function DesignDropZone() {
  const [over, setOver] = useState(false);
  const { run } = useImporter();
  useEffect(() => {
    let depth = 0;
    const hasFile = (e: DragEvent) => Array.from(e.dataTransfer?.items ?? []).some((i) => i.kind === "file" && (i.type === "application/json" || i.type === ""));
    const enter = (e: DragEvent) => {
      if (!hasFile(e)) return;
      depth++;
      setOver(true);
    };
    const leave = () => {
      depth = Math.max(0, depth - 1);
      if (!depth) setOver(false);
    };
    const overFn = (e: DragEvent) => hasFile(e) && e.preventDefault();
    const drop = (e: DragEvent) => {
      depth = 0;
      setOver(false);
      const f = Array.from(e.dataTransfer?.files ?? []).find(isDesignFile);
      if (!f) return;
      e.preventDefault();
      run(f);
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", overFn);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("dragover", overFn);
      window.removeEventListener("drop", drop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!over) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-[150] flex items-center justify-center bg-[#7c5cff]/15 backdrop-blur-[1px]">
      <div className="rounded-2xl border-2 border-dashed border-[#7c5cff] bg-white px-8 py-6 text-center shadow-xl">
        <FileUp className="mx-auto mb-2 text-[#7c5cff]" size={28} />
        <p className="font-semibold text-[#1d1b33]">Drop a .lumen.json design file to open it</p>
        <p className="mt-1 text-xs text-[#6b6785]">Images go to Uploads instead when you drop them on a page</p>
      </div>
    </div>
  );
}
