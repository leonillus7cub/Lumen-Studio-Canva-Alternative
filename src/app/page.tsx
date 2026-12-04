"use client";
import { confirmDialog } from "@/lib/dialog";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { nanoid } from "nanoid";
import { Plus, Trash2, Sparkles, Search, Copy } from "lucide-react";
import AuthButton from "@/components/AuthButton";
import ThemeToggle from "@/components/ThemeToggle";
import { TemplatePreview } from "@/components/editor/Sidebar";
import { deleteDesign, getDesign, listDesigns, makeCopy, saveDesign, type DesignSummary } from "@/lib/storage";
import { TEMPLATES } from "@/lib/templates";
import { SIZE_PRESETS, normalizeDesign, type Design, type DesignInput } from "@/lib/types";
import { uploadImage } from "@/lib/storage";
import { makeImage } from "@/lib/elements";
import CreateDesignModal from "@/components/CreateDesignModal";
import { DesignDropZone, ImportDesignButton } from "@/components/DesignFiles";
import Toast from "@/components/Toast";
import FolderStatus from "@/components/FolderStatus";
import { GetAppButton } from "@/components/Pwa";
import { closeTab } from "@/lib/tabs";

export default function Home() {
  const router = useRouter();
  const [designs, setDesigns] = useState<DesignSummary[] | null>(null);
  const [q, setQ] = useState("");

  const refresh = useCallback(() => {
    listDesigns().then(setDesigns).catch(() => setDesigns([]));
  }, []);
  useEffect(refresh, [refresh]);

  const [modal, setModal] = useState(false);
  const create = async (partial: DesignInput | Omit<DesignInput, "id" | "updatedAt">) => {
    const d: Design = normalizeDesign({ ...partial, id: nanoid(12), updatedAt: Date.now() } as DesignInput);
    await saveDesign(d);
    router.push(`/editor/${d.id}`);
  };
  const blank = (w: number, h: number, name = "Untitled design") => create({ name, width: w, height: h, background: "#ffffff", elements: [] });

  const templates = TEMPLATES.filter((t) => (t.title + t.category).toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="min-h-screen">
      <DesignDropZone />
      <Toast />
      <header className="flex h-16 items-center justify-between bg-[#17152b] px-6">
        <Link href="/" className="flex items-center gap-2 text-white">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#7c5cff] to-[#ff7a59]">
            <Sparkles size={18} />
          </span>
          <span className="text-lg font-bold tracking-tight">Lumen Studio</span>
        </Link>
        <div className="flex items-center gap-2">
          <GetAppButton className="h-9 rounded-full border border-white/25 px-3 text-sm text-white/90 hover:bg-white/10" />
          <ThemeToggle className="h-9 rounded-full border border-white/25 px-3 text-white/90 hover:bg-white/10" />
          <AuthButton onChange={refresh} />
        </div>
      </header>

      <section className="bg-gradient-to-br from-[#1d1b33] via-[#3a2a7a] to-[#7c5cff] px-6 pb-14 pt-12 text-center text-white">
        <h1 className="text-4xl font-bold tracking-tight md:text-5xl">What will you design today?</h1>
        <p className="mx-auto mt-3 max-w-xl text-white/75">Free forever. Templates, text, shapes, your photos, and AI upscaling that runs right in your browser.</p>
        <div className="mx-auto mt-6 flex max-w-lg items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[#1d1b33]">
          <Search size={18} className="text-[#8a86a0]" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search templates" className="flex-1 bg-transparent text-sm outline-none" />
        </div>
        <button
          onClick={() => setModal(true)}
          className="mt-7 inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-[#1d1b33] shadow-lg hover:bg-white/90"
        >
          <Plus size={18} /> Create a design
        </button>
        <ImportDesignButton className="ml-3 mt-7 inline-flex items-center gap-2 rounded-xl border border-white/40 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur hover:bg-white/20" />
        <p className="mt-2 text-xs text-white/60">Got a design from a friend? Click Import design or drop the .lumen.json file anywhere here.</p>
        <div className="mx-auto mt-6 flex max-w-5xl flex-wrap justify-center gap-3">
          {SIZE_PRESETS.slice(0, 6).map((p) => (
            <button key={p.label} onClick={() => blank(p.width, p.height, p.label)} className="rounded-xl bg-white/10 px-4 py-2.5 text-sm backdrop-blur hover:bg-white/20">
              <div className="font-semibold">{p.label}</div>
              <div className="text-xs text-white/60">{p.width}×{p.height}</div>
            </button>
          ))}
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <h2 className="mb-4 text-xl font-bold">Templates</h2>
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
          {templates.map((t) => (
            <button key={t.key} onClick={() => create(t.build())} className="group text-left">
              <TemplatePreview d={t.build()} />
              <div className="mt-2 text-sm font-semibold">{t.title}</div>
              <div className="text-xs text-[#8a86a0]">{t.category}</div>
            </button>
          ))}
        </div>

        <div className="mb-4 mt-12 flex items-center justify-between">
          <h2 className="text-xl font-bold">Your designs</h2>
          <ImportDesignButton className="flex items-center gap-1.5 rounded-lg border border-[#d6d3e4] bg-white px-3 py-1.5 text-sm hover:border-[#7c5cff]" />
        </div>
        <FolderStatus onChange={refresh} />
        {designs === null ? (
          <p className="text-sm text-[#8a86a0]">Loading…</p>
        ) : (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
            <button onClick={() => setModal(true)} className="flex aspect-square flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#d6d3e4] text-sm text-[#6b6785] hover:border-[#7c5cff] hover:text-[#5b3ff0]">
              <Plus size={28} /> New design
            </button>
            {designs.map((d) => (
              <div key={d.id} className="group relative">
                <Link href={`/editor/${d.id}`} className="block">
                  <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-[#e7e5ef] bg-white p-2 transition group-hover:ring-2 group-hover:ring-[#7c5cff]">
                    {d.thumbnail ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={d.thumbnail} alt={d.name} className="max-h-full max-w-full object-contain shadow-sm" />
                    ) : (
                      <span className="text-xs text-[#8a86a0]">No preview</span>
                    )}
                  </div>
                  <div className="mt-2 truncate text-sm font-semibold">{d.name}</div>
                  <div className="text-xs text-[#8a86a0]">
                    {d.width}×{d.height} · {new Date(d.updatedAt).toLocaleDateString()}
                  </div>
                </Link>
                <button
                  title="Make a copy"
                  onClick={async () => {
                    const full = await getDesign(d.id);
                    if (full) {
                      await makeCopy(full);
                      refresh();
                    }
                  }}
                  className="absolute right-10 top-2 hidden rounded-md bg-white/95 p-1.5 text-[#4a4662] shadow group-hover:block"
                >
                  <Copy size={14} />
                </button>
                <button
                  title="Delete design"
                  onClick={async () => {
                    if (!(await confirmDialog({ title: `Delete "${d.name}"?`, message: "This design will be removed. This can't be undone.", danger: true }))) return;
                    await deleteDesign(d.id);
                    closeTab(d.id);
                    refresh();
                  }}
                  className="absolute right-2 top-2 hidden rounded-md bg-white/95 p-1.5 text-red-600 shadow group-hover:block"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </main>
      <CreateDesignModal
        open={modal}
        onClose={() => setModal(false)}
        onCreate={(label, w, h) => blank(w, h, label)}
        onUpload={async (file) => {
          const item = await uploadImage(file, file.name);
          const { w, h } = await new Promise<{ w: number; h: number }>((res) => {
            const i = new Image();
            i.onload = () => res({ w: i.naturalWidth, h: i.naturalHeight });
            i.src = item.url;
          });
          const k = Math.min(1, 4000 / Math.max(w, h));
          const W = Math.round(w * k);
          const H = Math.round(h * k);
          await create({ name: file.name.replace(/\.[^.]+$/, ""), width: W, height: H, background: "#ffffff", elements: [makeImage(item.url, W, H, { x: 0, y: 0 })] });
        }}
      />
      <footer className="pb-10 text-center text-xs text-[#8a86a0]">Lumen Studio · open, free and yours.</footer>
    </div>
  );
}
