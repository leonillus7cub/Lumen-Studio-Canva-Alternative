"use client";
import { useEffect, useState } from "react";
import { FolderOpen, FolderSync, HardDrive, Loader2, X } from "lucide-react";
import {
  folderDismissed,
  folderState,
  forgetFolder,
  onFolderChange,
  openFolderInExplorer,
  pickFolder,
  reconnectFolder,
  type FolderState,
} from "@/lib/folder";
import { resetFolderMigration } from "@/lib/storage";
import { toast } from "@/lib/clipboard";

/** Shows where designs are saved, and lets the user connect their Documents\Lumen folder. */
export default function FolderStatus({ onChange }: { onChange?: () => void }) {
  const [state, setState] = useState<FolderState | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const load = () => folderState().then(setState);
    load();
    folderDismissed().then(setDismissed);
    // Not connected (missed or dismissed): fall back to browser storage and ask the browser not to clear it.
    navigator.storage?.persist?.().catch(() => {});
    return onFolderChange(load);
  }, []);

  if (!state || state.kind === "unsupported") return null;

  const run = async (fn: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    try {
      await fn();
      setState(await folderState());
      onChange?.();
      if (done) toast(done);
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  const connect = () =>
    run(async () => {
      await resetFolderMigration();
      const s = await pickFolder();
      if (s.kind === "connected" && s.name.toLowerCase() !== "lumen")
        toast(`Saving to the "${s.name}" folder. Tip: a folder called Lumen inside Documents keeps things tidy.`);
    }, "Folder connected. Your designs now save there as .lumen.json files.");

  const box = "mb-5 flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 text-sm";
  const btn = "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold";

  if (state.kind === "desktop")
    return (
      <div className={`${box} border-[#e7e5ef] bg-white`}>
        <HardDrive size={18} className="text-[#7c5cff]" />
        <span className="flex-1">
          Designs save automatically to <b className="break-all">{state.path}</b>
        </span>
        <button onClick={() => openFolderInExplorer()} className={`${btn} border border-[#d6d3e4] bg-white hover:border-[#7c5cff]`}>
          <FolderOpen size={15} /> Open folder
        </button>
      </div>
    );

  if (state.kind === "connected")
    return (
      <div className={`${box} border-[#e7e5ef] bg-white`}>
        <HardDrive size={18} className="text-[#7c5cff]" />
        <span className="flex-1">
          Designs save automatically to the <b>{state.name}</b> folder on this computer.
        </span>
        <button disabled={busy} onClick={connect} className={`${btn} border border-[#d6d3e4] bg-white hover:border-[#7c5cff]`}>
          Change folder
        </button>
        <button
          disabled={busy}
          onClick={() => run(forgetFolder, "Stopped saving to the folder. Your files are still there.")}
          className={`${btn} text-[#6b6785] hover:bg-[#f4f3f8]`}
        >
          Stop
        </button>
      </div>
    );

  if (state.kind === "needs-permission")
    return (
      <div className={`${box} border-amber-300 bg-amber-50 text-amber-900`}>
        <FolderSync size={18} />
        <span className="flex-1">
          Allow access to your <b>{state.name}</b> folder again to see and save your designs there.
        </span>
        <button disabled={busy} onClick={() => run(reconnectFolder)} className={`${btn} bg-[#7c5cff] text-white hover:bg-[#6a4af0]`}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : <FolderSync size={15} />} Reconnect folder
        </button>
      </div>
    );

  if (dismissed)
    return (
      <button disabled={busy} onClick={connect} className="mb-4 inline-flex items-center gap-1.5 text-sm text-[#5b3ff0] hover:underline">
        <FolderOpen size={15} /> Save designs to a folder on this PC
      </button>
    );
  return (
    <div className={`${box} border-[#d6d3e4] bg-[#f1edff]`}>
      <HardDrive size={18} className="text-[#7c5cff]" />
      <span className="flex-1 text-[#1d1b33]">
        Save your designs as files on your PC. Choose <b>Documents</b> and Lumen makes a <b>Lumen</b> folder there for you.
      </span>
      <button disabled={busy} onClick={connect} className={`${btn} bg-[#7c5cff] text-white hover:bg-[#6a4af0]`}>
        {busy ? <Loader2 size={15} className="animate-spin" /> : <FolderOpen size={15} />} Choose folder
      </button>
      <button
        title="Not now"
        onClick={() => {
          setDismissed(true);
          toast("No problem. Your designs are saved safely in this browser. You can pick a folder any time.");
          forgetFolder();
        }}
        className="rounded-md p-1 text-[#6b6785] hover:bg-white"
      >
        <X size={16} />
      </button>
    </div>
  );
}
