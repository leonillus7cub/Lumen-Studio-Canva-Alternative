"use client";
/**
 * "Lumen" folder storage: each design is a .lumen.json file in a folder on the user's computer
 * (Documents\Lumen by default).
 *
 *  - Desktop app (Electron): the preload script exposes `window.lumenDesktop`, which reads and
 *    writes Documents\Lumen directly. No prompts.
 *  - Browser (Chrome / Edge): the File System Access API. The user picks the folder once; we keep
 *    the folder handle in IndexedDB. Browsers ask again for permission after a restart, so the
 *    home page shows a one-click "Reconnect" button when that happens.
 *  - Other browsers (Firefox, Safari): not supported, designs stay in browser storage.
 */
import { idbDel, idbGet, idbSet } from "./idb";

export interface DesktopBridge {
  isDesktop: true;
  folderPath: string;
  list(): Promise<{ name: string; text: string }[]>;
  read(name: string): Promise<string | null>;
  write(name: string, text: string): Promise<void>;
  remove(name: string): Promise<void>;
  openFolder(): Promise<void>;
}

declare global {
  interface Window {
    lumenDesktop?: DesktopBridge;
    showDirectoryPicker?: (opts?: { id?: string; mode?: "read" | "readwrite"; startIn?: string }) => Promise<FileSystemDirectoryHandle>;
  }
}

type PermHandle = FileSystemDirectoryHandle & {
  queryPermission?: (o: { mode: "readwrite" }) => Promise<PermissionState>;
  requestPermission?: (o: { mode: "readwrite" }) => Promise<PermissionState>;
  entries?: () => AsyncIterableIterator<[string, FileSystemHandle]>;
};

const HANDLE_KEY = "folder:handle";
const OFF_KEY = "folder:off";
export const FOLDER_NAME = "Lumen";

export type FolderState =
  | { kind: "desktop"; path: string }
  | { kind: "connected"; name: string }
  | { kind: "needs-permission"; name: string }
  | { kind: "not-set" }
  | { kind: "unsupported" };

const desktop = () => (typeof window !== "undefined" ? window.lumenDesktop : undefined);
export const folderSupported = () => typeof window !== "undefined" && (!!desktop() || typeof window.showDirectoryPicker === "function");

let cachedHandle: PermHandle | null | undefined;
async function storedHandle(): Promise<PermHandle | null> {
  if (cachedHandle !== undefined) return cachedHandle;
  cachedHandle = ((await idbGet<PermHandle>(HANDLE_KEY).catch(() => undefined)) as PermHandle | undefined) ?? null;
  return cachedHandle;
}

const listeners = new Set<() => void>();
export const onFolderChange = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
const emit = () => listeners.forEach((f) => f());

export async function folderState(): Promise<FolderState> {
  const d = desktop();
  if (d) return { kind: "desktop", path: d.folderPath };
  if (!folderSupported()) return { kind: "unsupported" };
  const h = await storedHandle();
  if (!h) return { kind: "not-set" };
  const p = (await h.queryPermission?.({ mode: "readwrite" })) ?? "granted";
  return p === "granted" ? { kind: "connected", name: h.name } : { kind: "needs-permission", name: h.name };
}

/** True when designs should be read from / written to the folder right now. */
export async function folderActive(): Promise<boolean> {
  const s = await folderState();
  return s.kind === "desktop" || s.kind === "connected";
}

/** Ask the user to choose (or create) their Lumen folder. Must run from a click. */
export async function pickFolder(): Promise<FolderState> {
  if (!window.showDirectoryPicker) return { kind: "unsupported" };
  let h = (await window.showDirectoryPicker({ id: "lumen-designs", mode: "readwrite", startIn: "documents" })) as PermHandle;
  // If they picked Documents itself, make (or reuse) a "Lumen" folder inside it.
  if (h.name.toLowerCase() !== FOLDER_NAME.toLowerCase() && /^(documents|my documents|documentos|dokumente)$/i.test(h.name)) {
    h = (await h.getDirectoryHandle(FOLDER_NAME, { create: true })) as PermHandle;
  }
  await idbSet(HANDLE_KEY, h);
  await idbDel(OFF_KEY);
  cachedHandle = h;
  emit();
  return folderState();
}

/** After a browser restart: one click to allow access again. */
export async function reconnectFolder(): Promise<FolderState> {
  const h = await storedHandle();
  if (!h) return pickFolder();
  await h.requestPermission?.({ mode: "readwrite" });
  emit();
  return folderState();
}

export async function forgetFolder() {
  await idbDel(HANDLE_KEY);
  await idbSet(OFF_KEY, true);
  cachedHandle = null;
  emit();
}

export async function folderDismissed() {
  return !!(await idbGet<boolean>(OFF_KEY).catch(() => false));
}

// ---------------------------------------------------------------------------
// File access

const isDesignFile = (n: string) => /\.json$/i.test(n);

export async function listFolderFiles(): Promise<{ name: string; text: string }[]> {
  const d = desktop();
  if (d) return d.list();
  const h = await storedHandle();
  if (!h?.entries) return [];
  const out: { name: string; text: string }[] = [];
  for await (const [name, entry] of h.entries()) {
    if (entry.kind !== "file" || !isDesignFile(name)) continue;
    try {
      out.push({ name, text: await (await (entry as FileSystemFileHandle).getFile()).text() });
    } catch {
      /* unreadable file: skip */
    }
  }
  return out;
}

export async function readFolderFile(name: string): Promise<string | null> {
  const d = desktop();
  if (d) return d.read(name);
  const h = await storedHandle();
  if (!h) return null;
  try {
    return await (await (await h.getFileHandle(name)).getFile()).text();
  } catch {
    return null;
  }
}

export async function writeFolderFile(name: string, text: string): Promise<void> {
  const d = desktop();
  if (d) return d.write(name, text);
  const h = await storedHandle();
  if (!h) throw new Error("No Lumen folder connected.");
  const f = await h.getFileHandle(name, { create: true });
  const w = await f.createWritable();
  await w.write(text);
  await w.close();
}

export async function removeFolderFile(name: string): Promise<void> {
  const d = desktop();
  if (d) return d.remove(name);
  const h = await storedHandle();
  await h?.removeEntry(name).catch(() => {});
}

export async function openFolderInExplorer() {
  await desktop()?.openFolder();
}
