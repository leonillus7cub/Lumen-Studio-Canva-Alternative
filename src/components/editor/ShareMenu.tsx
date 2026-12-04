"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Share2, Globe, Lock, Link2, Check, Copy, FileDown, Loader2, ChevronDown, ClipboardCopy } from "lucide-react";
import { copyPageImage } from "@/lib/clipboard";
import { useEditor } from "@/lib/store";
import { getShareInfo, makeCopy, setShareAccess, type ShareAccess, type ShareInfo } from "@/lib/storage";
import { supabaseEnabled } from "@/lib/supabase";
import Floating from "./Floating";
import { exportDesignFile } from "@/components/DesignFiles";

export default function ShareMenu({ sharedToken }: { sharedToken?: string }) {
  const router = useRouter();
  const design = useEditor((s) => s.design)!;
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [info, setInfo] = useState<ShareInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!open || sharedToken) return;
    setErr("");
    getShareInfo(design.id).then(setInfo).catch((e) => setErr(e.message));
  }, [open, design.id, sharedToken]);

  const linkAccess: "restricted" | "link" = info?.access && info.access !== "private" ? "link" : "restricted";
  const perm: "view" | "edit" = info?.access === "edit" ? "edit" : "view";
  const link = sharedToken
    ? `${typeof window !== "undefined" ? window.location.origin : ""}/share/${sharedToken}`
    : info?.token
      ? `${typeof window !== "undefined" ? window.location.origin : ""}/share/${info.token}`
      : "";

  const change = async (access: ShareAccess) => {
    setBusy(true);
    setErr("");
    try {
      setInfo(await setShareAccess(useEditor.getState().design!, access));
    } catch (e) {
      setErr((e as Error).message + " (Did you run the latest supabase/schema.sql?)");
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async () => {
    let url = link;
    if (!sharedToken && linkAccess === "restricted") {
      // Turning on link sharing is what "Copy link" implies
      setBusy(true);
      try {
        const i = await setShareAccess(useEditor.getState().design!, "view");
        setInfo(i);
        url = `${window.location.origin}/share/${i.token}`;
      } catch (e) {
        setErr((e as Error).message);
        setBusy(false);
        return;
      }
      setBusy(false);
    }
    await navigator.clipboard.writeText(url).catch(() => prompt("Copy this link:", url));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const copyDesign = async () => {
    setBusy(true);
    try {
      const id = await makeCopy(useEditor.getState().design!);
      router.push(`/editor/${id}`);
      setOpen(false);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const downloadFile = () => exportDesignFile();

  const canShare = !sharedToken && info?.available;

  return (
    <div ref={ref}>
      <button onClick={() => setOpen(!open)} className="flex items-center gap-1.5 rounded-md bg-white/15 px-4 py-2 text-sm font-semibold text-white hover:bg-white/25">
        <Share2 size={16} /> Share
      </button>
      {open && (
        <Floating anchor={ref.current} onClose={() => setOpen(false)} width={380}>
          <div className="p-1">
            <p className="mb-3 text-base font-semibold">Share this design</p>

            {sharedToken ? (
              <p className="mb-3 rounded-lg bg-[#f4f3f8] p-3 text-xs text-[#4a4662]">
                You opened this design from a shared link. Anyone with the link can edit it, and your changes save for everyone. Use <b>Make a copy</b> for your own version.
              </p>
            ) : supabaseEnabled && info && !info.available ? (
              <p className="mb-3 rounded-lg bg-[#fff7e6] p-3 text-xs text-[#7a5200]">Sign in (top bar, “Sign in to sync”) to share designs by link.</p>
            ) : null}

            {(canShare || sharedToken) && (
              <>
                <p className="mb-2 text-sm font-semibold">Access level</p>
                <div className="mb-4 flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f4f3f8]">
                    {linkAccess === "link" || sharedToken ? <Globe size={20} /> : <Lock size={18} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    {sharedToken ? (
                      <p className="text-sm">Anyone with the link</p>
                    ) : (
                      <div className="relative">
                        <select
                          value={linkAccess}
                          disabled={busy}
                          onChange={(e) => change(e.target.value === "link" ? perm : "private")}
                          className="w-full appearance-none bg-transparent pr-6 text-sm outline-none"
                        >
                          <option value="restricted">Only you</option>
                          <option value="link">Anyone with the link</option>
                        </select>
                        <ChevronDown size={14} className="pointer-events-none absolute right-0 top-1 text-[#4a4662]" />
                      </div>
                    )}
                    <p className="text-xs text-[#8a86a0]">{linkAccess === "link" || sharedToken ? "Must have link to access" : "Only you can open this design"}</p>
                  </div>
                  {!sharedToken && linkAccess === "link" && (
                    <div className="relative">
                      <select
                        value={perm}
                        disabled={busy}
                        onChange={(e) => change(e.target.value as ShareAccess)}
                        className="appearance-none rounded-md bg-transparent py-1 pl-2 pr-6 text-sm outline-none hover:bg-[#f4f3f8]"
                      >
                        <option value="view">Can view</option>
                        <option value="edit">Can edit</option>
                      </select>
                      <ChevronDown size={14} className="pointer-events-none absolute right-1 top-2 text-[#4a4662]" />
                    </div>
                  )}
                  {busy && <Loader2 size={16} className="animate-spin text-[#7c5cff]" />}
                </div>
                <button
                  onClick={copyLink}
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#7c5cff] py-2.5 text-sm font-semibold text-white hover:bg-[#6a4cf0] disabled:opacity-60"
                >
                  {copied ? <Check size={17} /> : <Link2 size={17} />} {copied ? "Link copied!" : "Copy link"}
                </button>
                {link && (linkAccess === "link" || sharedToken) && <p className="mt-2 truncate text-[11px] text-[#8a86a0]">{link}</p>}
              </>
            )}

            {err && <p className="mt-2 text-xs text-red-600">{err}</p>}

            <div className="mt-4 border-t border-[#efedf5] pt-4">
              <button
                onClick={async () => {
                  const st = useEditor.getState();
                  if (st.activePageId) await copyPageImage(st.activePageId, st.design?.name);
                }}
                title="Copy this page as an image (Ctrl+Shift+C), then paste it anywhere"
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#e7e5ef] py-2 text-sm font-medium hover:border-[#7c5cff]"
              >
                <ClipboardCopy size={15} /> Copy to clipboard
              </button>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button onClick={copyDesign} disabled={busy} className="flex items-center justify-center gap-2 rounded-lg border border-[#e7e5ef] py-2 text-sm hover:border-[#7c5cff]">
                <Copy size={15} /> Make a copy
              </button>
              <button onClick={downloadFile} className="flex items-center justify-center gap-2 rounded-lg border border-[#e7e5ef] py-2 text-sm hover:border-[#7c5cff]">
                <FileDown size={15} /> Design file
              </button>
            </div>
          </div>
        </Floating>
      )}
    </div>
  );
}
