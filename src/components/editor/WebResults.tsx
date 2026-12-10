"use client";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { TileSkeleton } from "@/components/Skeletons";
import { toast } from "@/lib/clipboard";
import { uploadImage } from "@/lib/storage";
import { fetchPhoto, searchIcons, searchPhotos, type WebPhoto } from "@/lib/websearch";
import type { GraphicPreset } from "@/lib/graphics";
import { addImageToPage, imageSize } from "./helpers";

type Found<T> = { items: T[] } | { error: string } | null; // null = still searching

/** Results from the internet for what was typed in the Elements search box. */
export default function WebResults({ query, renderIcon }: { query: string; renderIcon: (g: GraphicPreset) => React.ReactNode }) {
  const [photos, setPhotos] = useState<Found<WebPhoto>>(null);
  const [icons, setIcons] = useState<Found<GraphicPreset>>(null);
  const [adding, setAdding] = useState<string | null>(null);

  useEffect(() => {
    setPhotos(null);
    setIcons(null);
    const abort = new AbortController();
    const run = <T,>(search: Promise<T[]>, set: (f: Found<T>) => void) =>
      search.then(
        (items) => !abort.signal.aborted && set({ items }),
        (e) => !abort.signal.aborted && set({ error: e instanceof TypeError ? "No internet connection." : e.message })
      );
    // wait for a pause in typing before sending anything
    const timer = setTimeout(() => {
      run(searchPhotos(query, abort.signal), setPhotos);
      run(searchIcons(query, abort.signal), setIcons);
    }, 700);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [query]);

  const addPhoto = async (p: WebPhoto) => {
    setAdding(p.id);
    try {
      const blob = await fetchPhoto(p);
      const item = await uploadImage(blob, `${p.title.slice(0, 40)}.jpg`, { listed: false });
      const { w, h } = await imageSize(item.url);
      addImageToPage(item.url, w, h);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setAdding(null);
    }
  };

  const section = <T,>(title: string, found: Found<T>, cols: string, count: number, draw: (item: T) => React.ReactNode) => (
    <section className="mb-6">
      <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-[#6b6785]">{title}</h3>
      {!found ? (
        <TileSkeleton count={count} className={cols} />
      ) : "error" in found ? (
        <p className="text-xs text-[#8a86a0]">{found.error}</p>
      ) : !found.items.length ? (
        <p className="text-xs text-[#8a86a0]">Nothing found. English words work best.</p>
      ) : (
        <div className={`grid gap-2 ${cols}`}>{found.items.map(draw)}</div>
      )}
    </section>
  );

  return (
    <>
      {section("Photos from the web", photos, "grid-cols-3", 9, (p) => (
        <button key={p.id} title={p.title} disabled={!!adding} onClick={() => addPhoto(p)} className="relative aspect-square overflow-hidden rounded-lg bg-[#f4f3f8] ring-[#7c5cff] hover:ring-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.thumb} alt={p.title} loading="lazy" className="h-full w-full object-cover" />
          {adding === p.id && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-white">
              <Loader2 size={20} className="animate-spin" />
            </span>
          )}
        </button>
      ))}
      {section("Icons from the web", icons, "grid-cols-6", 18, renderIcon)}
      <p className="mb-3 text-[11px] leading-relaxed text-[#8a86a0]">Web results come from Openverse (public domain photos) and Iconify (open-licence icons). Your search words are sent to them. Brand logos remain their owners’ trademarks.</p>
    </>
  );
}
