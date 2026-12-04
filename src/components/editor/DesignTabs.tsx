"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileImage, Home, Plus, X } from "lucide-react";
import { useEditor } from "@/lib/store";
import { closeTab, getServerTabs, getTabs, moveTab, openTab, subscribeTabs } from "@/lib/tabs";
import { createBlank, createFromImage } from "@/lib/newDesign";
import CreateDesignModal from "../CreateDesignModal";
import { toast } from "@/lib/clipboard";

/** Top row of the editor: Home, one tab per open design, and + for a new design. */
export default function DesignTabs({ shared }: { shared?: boolean }) {
  const router = useRouter();
  const design = useEditor((s) => s.design)!;
  const tabs = useSyncExternalStore(subscribeTabs, getTabs, getServerTabs);
  const [creating, setCreating] = useState(false);
  const [drag, setDrag] = useState<string | null>(null);

  useEffect(() => {
    if (!shared) openTab(design.id, design.name || "Untitled design");
  }, [design.id, design.name, shared]);

  const go = (id: string) => id !== design.id && router.push(`/editor/${id}`);
  const close = (id: string) => {
    const next = closeTab(id);
    if (id === design.id) router.push(next ? `/editor/${next.id}` : "/");
  };
  const newTab = async (make: () => Promise<string>) => {
    const id = await make();
    openTab(id, "Untitled design", design.id);
    setCreating(false);
    router.push(`/editor/${id}`);
  };

  const list = shared ? [{ id: design.id, name: design.name }] : tabs;

  return (
    <div className="flex h-10 shrink-0 items-end gap-1 px-2 pt-1.5">
      <Link href="/" title="Home" className="mb-1 flex h-7 w-8 shrink-0 items-center justify-center rounded-md text-white/85 hover:bg-white/10">
        <Home size={16} />
      </Link>
      <span className="mb-2 mr-1 h-4 w-px shrink-0 bg-white/20" />
      <div className="scroll-thin flex min-w-0 items-end gap-1 overflow-x-auto">
        {list.map((t, i) => {
          const active = t.id === design.id;
          return (
            <div
              key={t.id}
              draggable={!shared}
              onDragStart={() => setDrag(t.id)}
              onDragOver={(e) => drag && e.preventDefault()}
              onDrop={() => {
                if (drag) moveTab(drag, i);
                setDrag(null);
              }}
              onDragEnd={() => setDrag(null)}
              onMouseDown={(e) => e.button === 1 && (e.preventDefault(), close(t.id))}
              onClick={() => go(t.id)}
              title={t.name}
              className={`group flex h-8 w-52 min-w-[120px] shrink cursor-pointer items-center gap-2 rounded-t-lg pl-3 pr-1.5 text-[13px] transition-colors ${
                active ? "bg-white/20 font-semibold text-white" : "text-white/75 hover:bg-white/10 hover:text-white"
              }`}
            >
              <FileImage size={14} className="shrink-0 opacity-80" />
              <span className="min-w-0 flex-1 truncate">{(active ? design.name : t.name) || "Untitled design"}</span>
              {!shared && (
                <button
                  title="Close tab"
                  onClick={(e) => {
                    e.stopPropagation();
                    close(t.id);
                  }}
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded hover:bg-white/20 ${active ? "" : "opacity-0 group-hover:opacity-100"}`}
                >
                  <X size={13} />
                </button>
              )}
            </div>
          );
        })}
      </div>
      {!shared && (
        <button title="New design in a new tab" onClick={() => setCreating(true)} className="mb-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white/85 hover:bg-white/10">
          <Plus size={17} />
        </button>
      )}
      <CreateDesignModal
        open={creating}
        onClose={() => setCreating(false)}
        onCreate={(label, w, h) => newTab(() => createBlank(w, h, label)).catch((e) => toast((e as Error).message, "error"))}
        onUpload={(file) => newTab(() => createFromImage(file))}
      />
    </div>
  );
}
