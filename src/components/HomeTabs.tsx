"use client";
import { useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { FileImage, Home, Plus, X } from "lucide-react";
import { closeTab, getServerTabs, getTabs, subscribeTabs } from "@/lib/tabs";

/**
 * Browser-style tab row for the home page: "Home" is the current tab (joined to the header below it),
 * and every open design is a tab you can jump back into.
 */
export default function HomeTabs({ onNew }: { onNew?: () => void }) {
  const router = useRouter();
  const tabs = useSyncExternalStore(subscribeTabs, getTabs, getServerTabs);
  if (!tabs.length) return null;
  return (
    <div className="flex h-11 shrink-0 items-end gap-1 bg-[#0f0d1c] px-3 pt-2">
      <div className="flex h-9 shrink-0 items-center gap-2 rounded-t-xl bg-[#17152b] px-4 text-[13px] font-semibold text-white">
        <Home size={15} /> Home
      </div>
      <div className="scroll-thin flex min-w-0 items-end gap-1 overflow-x-auto">
        {tabs.map((t) => (
          <div
            key={t.id}
            title={t.name}
            onClick={() => router.push(`/editor/${t.id}`)}
            onMouseDown={(e) => e.button === 1 && (e.preventDefault(), closeTab(t.id))}
            className="group mb-0 flex h-8 w-48 min-w-[110px] shrink cursor-pointer items-center gap-2 rounded-t-lg bg-white/[0.06] pl-3 pr-1.5 text-[13px] text-white/70 transition-colors hover:bg-white/[0.14] hover:text-white"
          >
            <FileImage size={14} className="shrink-0 opacity-70" />
            <span className="min-w-0 flex-1 truncate">{t.name || "Untitled design"}</span>
            <button
              title="Close tab"
              onClick={(e) => {
                e.stopPropagation();
                closeTab(t.id);
              }}
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-white/60 hover:bg-white/20 hover:text-white"
            >
              <X size={13} />
            </button>
          </div>
        ))}
      </div>
      {onNew && (
        <button title="New design" onClick={onNew} className="mb-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white/70 hover:bg-white/10 hover:text-white">
          <Plus size={16} />
        </button>
      )}
    </div>
  );
}
