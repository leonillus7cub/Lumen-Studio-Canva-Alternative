"use client";
import { confirmDialog } from "@/lib/dialog";
import dynamic from "next/dynamic";
import { usePanels } from "@/lib/panels";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { activePage, MAX_ZOOM, pageSize, useEditor } from "@/lib/store";
import { copyPageImage, toast, LUMEN_CLIP, pasteImageBlob, pasteImageUrl } from "@/lib/clipboard";
import Toast from "@/components/Toast";
import { DesignDropZone } from "@/components/DesignFiles";
import { saveDesign } from "@/lib/storage";
import { exportDataUrl } from "@/lib/stageRef";
import { useMarquee } from "./useMarquee";
import { pointOnPage } from "@/lib/pointer";
import type { Design, Page, TextElement } from "@/lib/types";
import Sidebar, { addShape } from "./Sidebar";
import { makeText } from "@/lib/elements";
import TopBar, { type SaveState } from "./TopBar";
import PropertiesPanel from "./PropertiesPanel";
import ContextToolbar from "./ContextToolbar";
import CropModal from "./CropModal";
import CanvasMenu from "./CanvasMenu";
import MagicEraser from "./MagicEraser";
import BottomBar from "./BottomBar";
import EditorSkeleton from "./EditorSkeleton";
import { ChevronUp, ChevronDown, Eye, EyeOff, Lock, Unlock, CopyPlus, Trash2, FilePlus2, Plus } from "lucide-react";

/** Single-key shortcuts that drop a new element in the middle of the page. */
function addCenteredText() {
  const d = useEditor.getState().pageDesign()!;
  const w = Math.round(d.width * 0.6);
  const fontSize = Math.round(d.width / 18);
  const id = useEditor.getState().addElement(
    makeText({ text: "Your text here", fontSize, fontFamily: "Inter", width: w, x: (d.width - w) / 2, y: d.height / 2 - fontSize / 2, align: "center" })
  );
  useEditor.getState().setEditingText(id); // start typing right away
}
const QUICK_KEYS: Record<string, () => void> = {
  t: addCenteredText,
  r: () => addShape({ type: "rect" }),
  o: () => addShape({ type: "circle" }),
  l: () => addShape({ type: "line" }),
  a: () => addShape({ type: "arrow" }),
  s: () => addShape({ type: "path", kind: "star", starPoints: 5, innerRatio: 0.45 }),
  p: () => addShape({ type: "path", kind: "polygon", sides: 6 }),
  h: () => addShape({ type: "path", kind: "heart" }),
  v: () => {
    useEditor.getState().setEditingText(null);
    useEditor.getState().select([]);
  },
};

const CanvasStage = dynamic(() => import("./CanvasStage"), { ssr: false });

/** Autosave waits for this long without any action... */
const AUTOSAVE_IDLE_MS = 15_000;
/** ...but saves at least this often while you keep working. */
const AUTOSAVE_MAX_MS = 120_000;

export default function Editor({ initial, onSave, sharedToken }: { initial: Design; onSave?: (d: Design) => Promise<void>; sharedToken?: string }) {
  const design = useEditor((s) => s.design);
  const dirty = useEditor((s) => s.dirty);
  const zoom = useEditor((s) => s.zoom);
  const [saving, setSaving] = useState<SaveState>("saved");
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const areaRef = useRef<HTMLDivElement>(null);
  const { marquee, start: startMarquee } = useMarquee(areaRef);
  const zoomAtRef = useRef<(factor: number, clientX?: number, clientY?: number) => void>(() => {});

  useEffect(() => {
    useEditor.getState().load(initial);
  }, [initial]);
  useEffect(() => {
    usePanels.getState().init();
  }, []);

  const fit = useCallback(() => {
    const d = useEditor.getState().pageDesign();
    const area = areaRef.current;
    if (!d || !area) return;
    const z = Math.min((area.clientWidth - 100) / d.width, (area.clientHeight - 150) / d.height);
    useEditor.getState().setZoom(Math.max(0.05, z));
  }, []);

  useEffect(() => {
    if (!design) return;
    fit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [design?.id, design?.width, design?.height, fit]);

  // Remember where you were (page, zoom, scroll) so reopening a tab puts you back there.
  const viewKey = `lumen-view:${initial.id}`;
  const viewRestored = useRef(false);
  const viewTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastView = useRef<{ page: string; zoom: number; top: number; left: number } | null>(null);
  const saveView = useCallback(() => {
    const area = areaRef.current;
    const st = useEditor.getState();
    if (area && st.design?.id === initial.id) lastView.current = { page: st.activePageId, zoom: st.zoom, top: area.scrollTop, left: area.scrollLeft };
    if (lastView.current && viewRestored.current) {
      try { localStorage.setItem(viewKey, JSON.stringify(lastView.current)); } catch {}
    }
  }, [initial.id, viewKey]);
  useEffect(() => {
    if (!design || design.id !== initial.id || viewRestored.current) return;
    let v: { page?: string; zoom?: number; top?: number; left?: number } | null = null;
    try { v = JSON.parse(localStorage.getItem(viewKey) || "null"); } catch {}
    if (!v || typeof v.page !== "string" || !design.pages.some((pg) => pg.id === v!.page)) { viewRestored.current = true; return; }
    const st = useEditor.getState();
    if (typeof v.zoom === "number") st.setZoom(v.zoom);
    st.setActivePage(v.page);
    const saved = v;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const area = areaRef.current;
      if (area) {
        if (saved.top) { area.scrollTop = saved.top; area.scrollLeft = saved.left ?? 0; }
        else document.querySelector(`[data-page="${saved.page}"]`)?.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
      }
      viewRestored.current = true;
    }));
  }, [design, initial.id, viewKey]);
  const activePageId = useEditor((s) => s.activePageId);
  useEffect(() => { saveView(); }, [saveView, activePageId, zoom]);
  useEffect(() => {
    window.addEventListener("pagehide", saveView);
    return () => { window.removeEventListener("pagehide", saveView); saveView(); };
  }, [saveView]);

  useEffect(() => {
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [fit]);

  // Save the design now (nothing to do when there are no changes)
  const save = useCallback(async () => {
    const st = useEditor.getState();
    const design = st.design;
    if (!st.dirty || !design || design.id !== initial.id) return;
    setSaving("saving");
    let thumbnail = design.thumbnail;
    try {
      const first = pageSize(design, design.pages[0]);
      thumbnail = exportDataUrl(design.pages[0].id, { pixelRatio: 360 / Math.max(first.width, first.height), mimeType: "image/jpeg", quality: 0.7 }) ?? thumbnail;
    } catch {
      /* tainted canvas: keep the old thumbnail */
    }
    try {
      await (onSave ?? saveDesign)({ ...design, thumbnail });
      // changed again while saving: those changes still need their own save
      if (useEditor.getState().design !== design) return setSaving("unsaved");
      st.markSaved();
      setSaving("saved");
    } catch (e) {
      console.error(e);
      setSaving("error");
    }
  }, [initial.id, onSave]);

  // Autosave once nothing has happened for a while: any click, key or scroll starts the wait again
  useEffect(() => {
    if (!dirty || !design) return;
    setSaving("unsaved");
    let t = setTimeout(save, AUTOSAVE_IDLE_MS);
    const wait = () => {
      clearTimeout(t);
      t = setTimeout(save, AUTOSAVE_IDLE_MS);
    };
    const events = ["pointerdown", "pointerup", "keydown", "wheel"] as const;
    events.forEach((name) => window.addEventListener(name, wait, { capture: true, passive: true }));
    return () => {
      clearTimeout(t);
      events.forEach((name) => window.removeEventListener(name, wait, { capture: true }));
    };
  }, [design, dirty, save]);

  // ...but never go longer than this without saving while you keep working
  useEffect(() => {
    if (!dirty) return;
    const t = setInterval(save, AUTOSAVE_MAX_MS);
    return () => clearInterval(t);
  }, [dirty, save]);

  // Save straight away on Ctrl+S, and when leaving this design (switching tabs, going home, closing the window)
  useEffect(() => {
    const desktopApp = navigator.userAgent.includes("Electron");
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "s") return;
      e.preventDefault(); // not the browser's "save web page"
      save();
    };
    const onHidden = () => document.visibilityState === "hidden" && save();
    // A browser may close before the save finishes, so it asks first. The desktop app can't show that
    // question, so it saves as soon as the mouse or focus leaves the window instead.
    const onClose = (e: BeforeUnloadEvent) => {
      if (!useEditor.getState().dirty) return;
      save();
      if (!desktopApp) e.preventDefault();
    };
    const leave = () => desktopApp && save();
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("beforeunload", onClose);
    window.addEventListener("pagehide", save);
    window.addEventListener("blur", leave);
    document.documentElement.addEventListener("mouseleave", leave);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("beforeunload", onClose);
      window.removeEventListener("pagehide", save);
      window.removeEventListener("blur", leave);
      document.documentElement.removeEventListener("mouseleave", leave);
      save();
    };
  }, [save]);

  // Copy, cut and paste: our own elements, plus images (screenshots, files, image links) from other apps
  useEffect(() => {
    let lastCopyText = "";
    const editable = (t: EventTarget | null) => {
      const el = t as HTMLElement | null;
      return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
    };
    const onCopy = (e: ClipboardEvent, cut = false) => {
      if (editable(e.target)) return;
      const s = useEditor.getState();
      // A leftover text highlight in the page must not block copying the selected layers.
      if (!s.selectedIds.length && window.getSelection()?.toString()) return;
      const n = s.selectedIds.length;
      const page = s.design?.pages.find((p) => p.id === s.activePageId);
      const chosen = page?.elements.filter((x) => s.selectedIds.includes(x.id)) ?? [];
      if (!s.copySelected()) return;
      e.preventDefault();
      // Put the real text on the clipboard (so it pastes nicely into other apps); remember it to recognise our own copy.
      const plain = chosen.every((x) => x.type === "text") ? chosen.map((x) => (x as TextElement).text).join("\n") : "";
      lastCopyText = plain.trim() || LUMEN_CLIP + Date.now();
      e.clipboardData?.setData("text/plain", plain || lastCopyText);
      if (cut) s.removeSelected();
      else toast(`Copied ${n > 1 ? n + " items" : "1 item"}. Click a page and press Ctrl+V to paste.`);
    };
    const onCut = (e: ClipboardEvent) => onCopy(e, true);
    const onPaste = async (e: ClipboardEvent) => {
      if (editable(e.target)) return;
      const s = useEditor.getState();
      if (!s.design) return;
      const dt = e.clipboardData;
      const at = pointOnPage(); // read now: the mouse may move while a picture is still uploading
      // the middle of what gets pasted: under the mouse, else the middle of the page (on that page)
      const textSpot = (d: { width: number; height: number }) => {
        if (at) s.setActivePage(at.pageId);
        return at ?? { x: d.width / 2, y: d.height / 2 };
      };
      const text = dt?.getData("text/plain")?.trim() ?? "";
      if (text.startsWith(LUMEN_CLIP) || (lastCopyText && text === lastCopyText)) {
        e.preventDefault();
        s.paste(at);
        return;
      }
      const files = Array.from(dt?.files ?? []).filter((f) => f.type.startsWith("image/"));
      if (files.length) {
        e.preventDefault();
        for (const [i, f] of files.entries()) await pasteImageBlob(f, f.name && f.name !== "image.png" ? f.name : `pasted-${Date.now()}.png`, at && { ...at, x: at.x + i * 30, y: at.y + i * 30 });
        return;
      }
      const html = dt?.getData("text/html") ?? "";
      const imgInHtml = html.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1];
      const url = /^https?:\/\/\S+$/i.test(text) ? text : imgInHtml && /^(https?:|data:image\/)/i.test(imgInHtml) ? imgInHtml : "";
      if (url) {
        e.preventDefault();
        await pasteImageUrl(url, at);
        return;
      }
      // text copied from another app (a Canva text box, a web page…): becomes a text box on the page
      if (text) {
        e.preventDefault();
        const spot = textSpot(s.pageDesign()!);
        const d = useEditor.getState().pageDesign()!;
        const style = html.match(/style=["']([^"']*)["']/i)?.[1] ?? "";
        const color = style.match(/(?:^|;)\s*color:\s*(#[0-9a-f]{3,8}|rgba?\([^)]*\))/i)?.[1];
        const size = Number(style.match(/font-size:\s*([\d.]+)px/i)?.[1]);
        const fontSize = size >= 8 && size <= 400 ? Math.max(24, Math.round(size)) : Math.round(d.width / 20);
        const body = text.slice(0, 5000);
        const lines = body.split("\n");
        const longest = Math.max(...lines.map((l) => l.length));
        const width = Math.min(d.width * 0.8, 900, Math.max(fontSize * 2, Math.round(longest * fontSize * 0.6)));
        const id = s.addElement(makeText({ text: body, x: Math.round(spot.x - width / 2), y: Math.round(spot.y - (fontSize * 1.4 * lines.length) / 2), width, height: Math.round(fontSize * 1.4 * lines.length), fontSize, ...(color ? { fill: color } : {}) }));
        s.select([id]);
        toast("Pasted as a text box.");
        return;
      }
      // Nothing readable in the paste event: try the async clipboard (some apps only offer images there)
      const types = Array.from(dt?.types ?? []);
      {
        e.preventDefault();
        try {
          const items = await Promise.race([navigator.clipboard.read(), new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), 1500))]);
          for (const it of items) {
            const imgType = it.types.find((t) => t.startsWith("image/"));
            if (imgType) {
              await pasteImageBlob(await it.getType(imgType), undefined, at);
              return;
            }
            if (it.types.includes("text/plain")) {
              const t = (await (await it.getType("text/plain")).text()).trim();
              if (t && !t.startsWith(LUMEN_CLIP)) {
                const spot = textSpot(s.pageDesign()!);
                const d = useEditor.getState().pageDesign()!;
                const fontSize = Math.round(d.width / 20);
                const width = Math.min(d.width * 0.8, 900);
                const id = s.addElement(makeText({ text: t.slice(0, 5000), x: Math.round(spot.x - width / 2), y: Math.round(spot.y - fontSize * 0.7), width, height: Math.round(fontSize * 1.4), fontSize }));
                s.select([id]);
                toast("Pasted as a text box.");
                return;
              }
            }
          }
        } catch {
          /* permission denied or unsupported */
        }
        if (!types.length || types.includes("text/plain")) if (s.paste(at)) return; // elements copied inside Lumen
        const other = types.filter((t) => t !== "Files");
        toast(
          other.length
            ? "Couldn't paste that: the app you copied from keeps its content in a private format (Canva does this for design elements). Download it as a PNG and drop it here, or copy just a text box or image."
            : "Nothing to paste. Copy an image (or a screenshot), or select something here and press Ctrl+C.",
          "error",
        );
        return;
      }
      // nothing useful from other apps: paste what was copied inside Lumen
      e.preventDefault();
      if (!s.paste(at)) toast("Nothing to paste. Copy an image (or a screenshot), or select something here and press Ctrl+C.");
    };
    document.addEventListener("copy", onCopy);
    document.addEventListener("cut", onCut);
    document.addEventListener("paste", onPaste);
    return () => {
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("cut", onCut);
      document.removeEventListener("paste", onPaste);
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
        // Esc leaves the field; press it again to deselect
        if (e.key === "Escape") (e.target as HTMLElement).blur();
        return;
      }
      const s = useEditor.getState();
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) s.redo();
        else s.undo();
      } else if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        s.redo();
      } else if (mod && e.shiftKey && e.key.toLowerCase() === "c") {
        e.preventDefault();
        if (s.activePageId) copyPageImage(s.activePageId, s.design?.name);
      } else if (mod && !e.shiftKey && (e.key.toLowerCase() === "c" || e.key.toLowerCase() === "x" || e.key.toLowerCase() === "v")) {
        // handled by the copy / cut / paste events below, so the system clipboard works too
        return;
      } else if (mod && e.code === "Backslash") {
        e.preventDefault();
        usePanels.getState().toggleBoth();
      } else if (mod && (e.code === "BracketRight" || e.code === "BracketLeft")) {
        // Ctrl+] forward, Ctrl+[ backward, add Shift (or Alt) for front / back
        if (!s.selectedIds.length) return;
        e.preventDefault();
        const up = e.code === "BracketRight";
        const all = e.shiftKey || e.altKey;
        s.reorderSelected(up ? (all ? "top" : "up") : all ? "bottom" : "down");
        toast(up ? (all ? "Brought to front" : "Brought forward") : all ? "Sent to back" : "Sent backward");
      } else if (mod && e.code === "KeyG") {
        e.preventDefault(); // the browser's "find next" would open otherwise
        if (e.shiftKey) {
          if (s.ungroupSelected()) toast("Ungrouped");
        } else if (s.groupSelected()) toast("Grouped");
      } else if (mod && e.key.toLowerCase() === "d") {
        e.preventDefault();
        s.duplicateSelected();
      } else if (mod && e.key.toLowerCase() === "a") {
        e.preventDefault();
        s.select(activePage(s)?.elements.map((x) => x.id) ?? []);
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (s.selectedIds.length) {
          e.preventDefault();
          s.removeSelected();
        }
      } else if (e.key === "Escape") {
        if (s.frameEditId) return s.setFrameEdit(null);
        s.select([]);
        s.setStyleClip(null);
      } else if (!mod && !e.altKey && !e.repeat && QUICK_KEYS[e.key.toLowerCase()]) {
        e.preventDefault();
        QUICK_KEYS[e.key.toLowerCase()]();
      } else if (e.key.startsWith("Arrow") && s.selectedIds.length) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        s.updatePage((p) => ({
          ...p,
          elements: p.elements.map((x) => (s.selectedIds.includes(x.id) && !x.locked ? { ...x, x: x.x + dx, y: x.y + dy } : x)),
        }));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Ctrl/⌘ + wheel (and trackpad pinch) zooms the canvas around the cursor, never the browser page.
  // Must be a native non-passive listener: React's onWheel can't preventDefault the browser zoom.
  useEffect(() => {
    const zoomAt = (zoomAtRef.current = (factor: number, clientX?: number, clientY?: number) => {
      const s = useEditor.getState();
      const area = areaRef.current;
      const pagesEls = Array.from(area?.querySelectorAll<HTMLElement>("[data-page]") ?? []);
      const canvas =
        (clientY !== undefined && pagesEls.find((p) => { const r = p.getBoundingClientRect(); return clientY >= r.top - 40 && clientY <= r.bottom + 40; })) ||
        pagesEls.find((p) => p.dataset.page === s.activePageId) ||
        pagesEls[0];
      const oldZoom = s.zoom;
      const newZoom = Math.min(MAX_ZOOM, Math.max(0.05, oldZoom * factor));
      if (!area || !canvas || newZoom === oldZoom) return s.setZoom(newZoom);
      const areaRect = area.getBoundingClientRect();
      const cx = clientX ?? areaRect.left + areaRect.width / 2;
      const cy = clientY ?? areaRect.top + areaRect.height / 2;
      const r = canvas.getBoundingClientRect();
      const px = (cx - r.left) / oldZoom; // point under cursor, in page units
      const py = (cy - r.top) / oldZoom;
      flushSync(() => s.setZoom(newZoom));
      const r2 = canvas.getBoundingClientRect();
      area.scrollLeft += r2.left + px * newZoom - cx;
      area.scrollTop += r2.top + py * newZoom - cy;
    });
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault(); // stop the browser/app from zooming
      const area = areaRef.current;
      if (!area || !area.contains(e.target as Node)) return; // only the workspace zooms
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      const factor = Math.exp(-Math.max(-100, Math.min(100, delta)) * 0.0025);
      zoomAt(factor, e.clientX, e.clientY);
    };
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key === "=" || e.key === "+") {
        e.preventDefault();
        zoomAt(1.2);
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        zoomAt(1 / 1.2);
      } else if (e.key === "0") {
        e.preventDefault();
        fit();
      }
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
    };
  }, [fit]);

  if (!design || design.id !== initial.id) return <EditorSkeleton />;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#f1f0f6]">
      <TopBar saving={saving} onSave={save} onFit={fit} sharedToken={sharedToken} />
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
        <main
          ref={areaRef}
          onContextMenu={(e) => {
            // Our menu on the pages and the space around them; text fields and buttons keep the browser's own.
            const t = e.target as HTMLElement;
            if (t.closest("input, textarea, select, button") || (t !== e.currentTarget && !t.closest("[data-canvas-area]"))) return;
            e.preventDefault();
            setMenu({ x: e.clientX, y: e.clientY });
          }}
          onMouseDownCapture={startMarquee}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.canvasArea) useEditor.getState().select([]);
          }}
          onScroll={(e) => {
            clearTimeout(viewTimer.current);
            viewTimer.current = setTimeout(saveView, 200);
            const st = useEditor.getState();
            if (st.selectedIds.length || st.editingTextId) return;
            const area = e.currentTarget;
            const mid = area.getBoundingClientRect().top + area.clientHeight / 2;
            let best: string | null = null;
            let dist = Infinity;
            area.querySelectorAll<HTMLElement>("[data-page]").forEach((p) => {
              const r = p.getBoundingClientRect();
              const d = Math.abs(r.top + r.height / 2 - mid);
              if (d < dist) {
                dist = d;
                best = p.dataset.page!;
              }
            });
            if (best && best !== st.activePageId) st.setActivePage(best);
          }}
          className="scroll-thin relative min-h-0 min-w-0 flex-1 overflow-auto"
        >
          <ContextToolbar />
          <div data-canvas-area="1" className="flex min-h-full min-w-full flex-col items-center gap-2 px-10 pb-16 pt-4" style={{ width: "max-content" }}>
            {design.pages.map((p, i) => (
              <div key={p.id} data-canvas-area="1" className="flex flex-col items-center" onMouseDown={() => useEditor.getState().setActivePage(p.id)}>
                <PageHeader page={p} index={i} count={design.pages.length} width={Math.max(260, pageSize(design, p).width * zoom)} compact={pageSize(design, p).width * zoom < 360} />
                <CanvasStage page={p} />
              </div>
            ))}
            <button
              onClick={() => useEditor.getState().addPage()}
              className="mt-4 flex items-center gap-2 rounded-lg border border-[#d6d3e4] bg-white px-6 py-2.5 text-sm font-medium text-[#4a4662] hover:border-[#7c5cff] hover:text-[#5b3ff0]"
              style={{ width: Math.max(160, Math.min(560, pageSize(design, design.pages[design.pages.length - 1]).width * zoom)) }}
            >
              <span className="mx-auto flex items-center gap-2">
                <Plus size={16} /> Add page
              </span>
            </button>
          </div>
        </main>
        <BottomBar zoomTo={(z) => zoomAtRef.current(z / useEditor.getState().zoom)} fit={fit} />
        </div>
        <PropertiesPanel />
      </div>
      {menu && <CanvasMenu at={menu} onClose={closeMenu} addText={addCenteredText} />}
      {marquee && <div style={marquee} className="pointer-events-none fixed z-[60] border border-[#7c5cff] bg-[#7c5cff]/15" />}
      <CropModal />
      <MagicEraser />
      <Toast />
      <DesignDropZone />
    </div>
  );
}

function PageHeader({ page, index, count, width, compact }: { page: Page; index: number; count: number; width: number; compact: boolean }) {
  const active = useEditor((s) => s.activePageId === page.id);
  const st = useEditor.getState();
  const I = ({ title, onClick, disabled, children, on }: { title: string; onClick: () => void; disabled?: boolean; on?: boolean; children: React.ReactNode }) => (
    <button
      title={title}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`rounded-md p-1.5 disabled:opacity-30 ${on ? "bg-[#f1edff] text-[#5b3ff0]" : "text-[#6b6785] hover:bg-white hover:text-[#1d1b33]"}`}
    >
      {children}
    </button>
  );
  return (
    <div className="flex h-9 items-center gap-0.5 text-[13px]" style={{ width }}>
      <span className={`shrink-0 font-semibold ${active ? "text-[#1d1b33]" : "text-[#6b6785]"}`}>Page {index + 1}</span>
      {!compact && <span className="text-[#8a86a0]">-</span>}
      <input
        value={page.title ?? ""}
        placeholder={compact ? "Title" : "Add page title"}
        onChange={(e) => st.updatePage((p) => ({ ...p, title: e.target.value }), false, page.id)}
        className="min-w-0 flex-1 rounded bg-transparent px-1 py-0.5 text-[#4a4662] outline-none placeholder:text-[#8a86a0] hover:bg-white focus:bg-white"
      />
      <I title="Move page up" disabled={index === 0} onClick={() => st.movePage(page.id, -1)}><ChevronUp size={16} /></I>
      <I title="Move page down" disabled={index === count - 1} onClick={() => st.movePage(page.id, 1)}><ChevronDown size={16} /></I>
      <I title={page.hidden ? "Show page (include in downloads)" : "Hide page (skip in downloads)"} on={page.hidden} onClick={() => st.updatePage((p) => ({ ...p, hidden: !p.hidden }), true, page.id)}>
        {page.hidden ? <EyeOff size={16} /> : <Eye size={16} />}
      </I>
      <I title={page.locked ? "Unlock page" : "Lock page"} on={page.locked} onClick={() => st.updatePage((p) => ({ ...p, locked: !p.locked }), true, page.id)}>
        {page.locked ? <Lock size={16} /> : <Unlock size={16} />}
      </I>
      <I title="Duplicate page" onClick={() => st.duplicatePage(page.id)}><CopyPlus size={16} /></I>
      <I title={count === 1 ? "Clear page" : "Delete page"} onClick={async () => { if (page.elements.length === 0 || (await confirmDialog({ title: count === 1 ? "Clear this page?" : "Delete this page?", message: "You can undo this with Ctrl+Z.", danger: true, confirmText: count === 1 ? "Clear" : "Delete" }))) st.deletePage(page.id); }}><Trash2 size={16} /></I>
      <I title="Add page after" onClick={() => st.addPage(page.id)}><FilePlus2 size={16} /></I>
    </div>
  );
}
