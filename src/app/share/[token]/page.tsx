"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Eye, Loader2, Sparkles } from "lucide-react";
import { SharedSkeleton } from "@/components/Skeletons";
import Editor from "@/components/editor/Editor";
import { getSharedDesign, makeCopy, saveSharedDesign, type SharedDesign } from "@/lib/storage";
import { useEditor } from "@/lib/store";

const CanvasStage = dynamic(() => import("@/components/editor/CanvasStage"), { ssr: false });

export default function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const router = useRouter();
  const [shared, setShared] = useState<SharedDesign | null | undefined>(undefined);
  const [err, setErr] = useState("");

  useEffect(() => {
    getSharedDesign(token)
      .then((s) => {
        if (s?.isOwner) router.replace(`/editor/${s.design.id}`);
        else setShared(s);
      })
      .catch((e) => {
        setErr(e.message);
        setShared(null);
      });
  }, [token, router]);

  const onSave = useCallback((d: Parameters<typeof saveSharedDesign>[1]) => saveSharedDesign(token, d), [token]);

  if (shared === undefined) return <SharedSkeleton />;
  if (shared === null)
    return (
      <Center>
        <p className="font-semibold text-[#1d1b33]">This link isn’t available</p>
        <p className="mt-1 max-w-sm text-center text-sm">{err || "The owner may have turned off link sharing."}</p>
        <Link href="/" className="mt-4 font-semibold text-[#5b3ff0]">Go to Lumen Studio</Link>
      </Center>
    );
  if (shared.access === "edit") return <Editor initial={shared.design} onSave={onSave} sharedToken={token} />;
  return <Viewer shared={shared} />;
}

function Center({ children }: { children: React.ReactNode }) {
  return <div className="flex h-screen flex-col items-center justify-center text-sm text-[#6b6785]">{children}</div>;
}

function Viewer({ shared }: { shared: SharedDesign }) {
  const router = useRouter();
  const design = useEditor((s) => s.design);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    useEditor.getState().load(shared.design);
    const fit = () => {
      const d = shared.design;
      useEditor.getState().setZoom(Math.min((window.innerWidth - 80) / d.width, (window.innerHeight - 140) / d.height, 1));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [shared]);

  const copy = async () => {
    setBusy(true);
    try {
      const id = await makeCopy(shared.design);
      router.push(`/editor/${id}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f1f0f6]">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-3 bg-gradient-to-r from-[#1d1b33] via-[#3a2a7a] to-[#7c5cff] px-4 text-white">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#7c5cff] to-[#ff7a59]">
            <Sparkles size={15} />
          </span>
          <span className="hidden font-bold sm:inline">Lumen Studio</span>
        </Link>
        <span className="h-6 w-px bg-white/20" />
        <span className="truncate text-sm font-medium">{shared.design.name}</span>
        <span className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-xs text-white/80">
          <Eye size={13} /> View only
        </span>
        <span className="flex-1" />
        <button onClick={copy} disabled={busy} className="flex items-center gap-1.5 rounded-md bg-white px-4 py-2 text-sm font-semibold text-[#1d1b33] hover:bg-white/90">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Copy size={16} />} Make a copy
        </button>
      </header>
      <main className="flex flex-col items-center gap-6 px-4 py-8">
        {design?.id === shared.design.id &&
          design.pages
            .filter((p) => !p.hidden)
            .map((p) => <CanvasStage key={p.id} page={p} readOnly />)}
      </main>
    </div>
  );
}
