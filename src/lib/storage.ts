"use client";
import { nanoid } from "nanoid";
import { getSupabase } from "./supabase";
import { idbDel, idbGet, idbKeys, idbSet } from "./idb";
import { folderActive, listFolderFiles, readFolderFile, removeFolderFile, writeFolderFile } from "./folder";
import { normalizeDesign, type Design, type DesignInput } from "./types";

/**
 * Storage layer, in order of preference:
 *  1. Supabase (table `designs` + bucket `uploads`) when configured AND the user is signed in.
 *  2. The "Lumen" folder on the computer (Documents\Lumen): one .lumen.json file per design.
 *     Always on in the desktop app; in Chrome/Edge once the user has picked the folder.
 *  3. This browser's IndexedDB.
 */

async function remoteUser() {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.user ?? null;
}

export async function storageMode(): Promise<"cloud" | "local"> {
  return (await remoteUser()) ? "cloud" : "local";
}

export type DesignSummary = Pick<Design, "id" | "name" | "width" | "height" | "thumbnail" | "updatedAt">;

export async function listDesigns(): Promise<DesignSummary[]> {
  const user = await remoteUser();
  if (user) {
    const { data, error } = await getSupabase()!
      .from("designs")
      .select("id,name,width,height,thumbnail,updated_at")
      .order("updated_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((r) => ({
      id: r.id,
      name: r.name,
      width: r.width,
      height: r.height,
      thumbnail: r.thumbnail ?? undefined,
      updatedAt: new Date(r.updated_at).getTime(),
    }));
  }
  const all = (await folderActive()) ? await folderDesigns() : await idbDesigns();
  return all
    .map((d) => ({ id: d.id, name: d.name, width: d.width, height: d.height, thumbnail: d.thumbnail, updatedAt: d.updatedAt }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

async function idbDesigns(): Promise<Design[]> {
  const keys = (await idbKeys()).filter((k) => String(k).startsWith("design:"));
  const all = await Promise.all(keys.map((k) => idbGet<DesignInput>(String(k))));
  return all.filter(Boolean).map((d) => normalizeDesign(d!));
}

// ---------------------------------------------------------------------------
// Lumen folder (Documents\Lumen)

/** design id -> file name in the folder, filled while listing */
const fileOf = new Map<string, string>();

const safeFileName = (s: string) => s.replace(/[<>:"/\\|?*\u0000-\u001f]+/g, "").replace(/\s+/g, " ").trim().slice(0, 80) || "Untitled design";
const fileNameFor = (d: Design) => `${safeFileName(d.name)} (${d.id.slice(0, 6)}).lumen.json`;

function parseDesignFile(text: string): Design | null {
  try {
    const j = JSON.parse(text);
    const raw = j?.format === "lumen-studio" ? j.design : null;
    if (!raw?.id || !raw?.pages && !raw?.elements) return null;
    return normalizeDesign(raw);
  } catch {
    return null;
  }
}

async function folderDesigns(): Promise<Design[]> {
  await migrateBrowserDesigns();
  const files = await listFolderFiles();
  fileOf.clear();
  const out: Design[] = [];
  for (const f of files.sort((a, b) => a.name.localeCompare(b.name))) {
    const d = parseDesignFile(f.text);
    if (!d || fileOf.has(d.id)) continue;
    fileOf.set(d.id, f.name);
    out.push(d);
  }
  return out;
}

async function findFile(id: string): Promise<string | undefined> {
  if (!fileOf.has(id)) await folderDesigns();
  return fileOf.get(id);
}

/** Designs made before the folder was connected are copied into it once (the browser copy stays as a backup). */
let migrating: Promise<void> | null = null;
function migrateBrowserDesigns() {
  migrating ??= (async () => {
    if (await idbGet<boolean>("folder:migrated").catch(() => false)) return;
    const existing = new Set<string>();
    for (const f of await listFolderFiles()) {
      const d = parseDesignFile(f.text);
      if (d) existing.add(d.id);
    }
    for (const d of await idbDesigns()) if (!existing.has(d.id)) await writeFolderFile(fileNameFor(d), await serializeDesign(d, true));
    await idbSet("folder:migrated", true);
  })().catch((e) => {
    migrating = null;
    console.warn("Could not copy browser designs into the Lumen folder", e);
  });
  return migrating;
}

/** Call when a new folder is connected so older designs get copied into it. */
export async function resetFolderMigration() {
  migrating = null;
  fileOf.clear();
  await idbDel("folder:migrated");
}

async function saveToFolder(d: Design) {
  const name = fileNameFor(d);
  const old = await findFile(d.id).catch(() => undefined);
  await writeFolderFile(name, await serializeDesign(d, true));
  fileOf.set(d.id, name);
  if (old && old !== name) await removeFolderFile(old);
}

export async function getDesign(id: string): Promise<Design | null> {
  const user = await remoteUser();
  if (user) {
    const { data, error } = await getSupabase()!.from("designs").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    if (data) {
      return normalizeDesign({
        ...(data.data as Omit<DesignInput, "id">),
        id: data.id,
        name: data.name,
        width: data.width,
        height: data.height,
        thumbnail: data.thumbnail ?? undefined,
        updatedAt: new Date(data.updated_at).getTime(),
      });
    }
  }
  if (await folderActive()) {
    const name = await findFile(id);
    const text = name ? await readFolderFile(name) : null;
    const d = text ? parseDesignFile(text) : null;
    if (d) return d;
  }
  const local = await idbGet<DesignInput>(`design:${id}`);
  return local ? normalizeDesign(local) : null;
}

export async function saveDesign(d: Design): Promise<void> {
  const user = await remoteUser();
  if (user) {
    const { id, name, width, height, thumbnail, ...rest } = d;
    const { error } = await getSupabase()!.from("designs").upsert({
      id,
      user_id: user.id,
      name,
      width,
      height,
      thumbnail: thumbnail ?? null,
      data: { ...rest, width, height, name },
      updated_at: new Date(d.updatedAt).toISOString(),
    });
    if (error) throw error;
    return;
  }
  if (await folderActive()) return saveToFolder(d);
  await idbSet(`design:${d.id}`, d);
}

export async function deleteDesign(id: string): Promise<void> {
  const user = await remoteUser();
  if (user) {
    const { error } = await getSupabase()!.from("designs").delete().eq("id", id);
    if (error) throw error;
    return;
  }
  if (await folderActive()) {
    const name = await findFile(id);
    if (name) await removeFolderFile(name);
    fileOf.delete(id);
  }
  await idbDel(`design:${id}`);
}

export interface UploadItem {
  id: string;
  url: string;
  name: string;
  createdAt: number;
}

const fileToDataUrl = (f: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(f);
  });

// ---------------------------------------------------------------------------
// Cloudflare R2 image storage (through our own /api/storage route; keys stay on the server)

let r2Check: Promise<boolean> | null = null;
export function r2Available(): Promise<boolean> {
  r2Check ??= fetch("/api/storage")
    .then((r) => (r.ok ? r.json() : { r2: false }))
    .then((j) => !!j.r2)
    .catch(() => false);
  return r2Check;
}

async function uploadToR2(file: Blob): Promise<{ url: string; key: string } | null> {
  if (!(await r2Available())) return null;
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/storage", { method: "POST", body: form });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.warn("R2 upload failed, keeping the image locally instead:", j.error);
    return null;
  }
  return j;
}

const R2_PREFIX = "r2:";

/**
 * Store an image and return a URL for it. `listed: false` keeps it out of the Uploads panel
 * (used for results that go straight onto the page, like upscaled or cut-out images).
 */
export async function uploadImage(file: Blob, name = "image.png", opts: { listed?: boolean } = {}): Promise<UploadItem> {
  const user = await remoteUser();
  const id = nanoid(10);
  if (opts.listed === false && !user && !(await r2Available())) {
    return { id, url: await fileToDataUrl(file), name, createdAt: Date.now() };
  }
  const r2 = await uploadToR2(file);
  if (r2) {
    if (user) {
      await getSupabase()!.from("uploads").insert({ id, user_id: user.id, path: R2_PREFIX + r2.key, name, url: r2.url });
    } else {
      await idbSet(`upload:${id}`, { id, url: r2.url, name, createdAt: Date.now(), key: r2.key });
    }
    window.dispatchEvent(new Event("lumen-uploads-changed"));
    return { id, url: r2.url, name, createdAt: Date.now() };
  }
  if (user) {
    const sb = getSupabase()!;
    const ext = (name.split(".").pop() || "png").toLowerCase();
    const path = `${user.id}/${id}.${ext}`;
    const { error } = await sb.storage.from("uploads").upload(path, file, { contentType: file.type || "image/png" });
    if (error) throw error;
    const { data } = sb.storage.from("uploads").getPublicUrl(path);
    await sb.from("uploads").insert({ id, user_id: user.id, path, name, url: data.publicUrl });
    window.dispatchEvent(new Event("lumen-uploads-changed"));
    return { id, url: data.publicUrl, name, createdAt: Date.now() };
  }
  const item: UploadItem = { id, url: await fileToDataUrl(file), name, createdAt: Date.now() };
  await idbSet(`upload:${id}`, item);
  window.dispatchEvent(new Event("lumen-uploads-changed"));
  return item;
}

export async function listUploads(): Promise<UploadItem[]> {
  const user = await remoteUser();
  if (user) {
    const { data, error } = await getSupabase()!
      .from("uploads")
      .select("id,url,name,created_at")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((r) => ({ id: r.id, url: r.url, name: r.name, createdAt: new Date(r.created_at).getTime() }));
  }
  const keys = (await idbKeys()).filter((k) => String(k).startsWith("upload:"));
  const all = await Promise.all(keys.map((k) => idbGet<UploadItem>(String(k))));
  return (all.filter(Boolean) as UploadItem[]).sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteUpload(id: string): Promise<void> {
  const user = await remoteUser();
  if (user) {
    const sb = getSupabase()!;
    const { data } = await sb.from("uploads").select("path").eq("id", id).maybeSingle();
    if (data?.path?.startsWith(R2_PREFIX)) await fetch(`/api/storage?key=${encodeURIComponent(data.path.slice(R2_PREFIX.length))}`, { method: "DELETE" });
    else if (data?.path) await sb.storage.from("uploads").remove([data.path]);
    await sb.from("uploads").delete().eq("id", id);
    return;
  }
  const item = await idbGet<UploadItem & { key?: string }>(`upload:${id}`);
  if (item?.key) await fetch(`/api/storage?key=${encodeURIComponent(item.key)}`, { method: "DELETE" }).catch(() => {});
  await idbDel(`upload:${id}`);
}

// ---------------------------------------------------------------------------
// Sharing & copies

export type ShareAccess = "private" | "view" | "edit";

export interface ShareInfo {
  available: boolean; // Supabase configured and signed in
  reason?: string;
  access: ShareAccess;
  token?: string;
}

const newToken = () => {
  const a = new Uint8Array(18);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 24);
};

export async function getShareInfo(id: string): Promise<ShareInfo> {
  const sb = getSupabase();
  if (!sb) return { available: false, reason: "no-supabase", access: "private" };
  const user = await remoteUser();
  if (!user) return { available: false, reason: "signed-out", access: "private" };
  const { data } = await sb.from("designs").select("share_access,share_token").eq("id", id).maybeSingle();
  return { available: true, access: (data?.share_access as ShareAccess) ?? "private", token: data?.share_token ?? undefined };
}

/** Make sure the design exists in the cloud, then set who can open its link. */
export async function setShareAccess(design: Design, access: ShareAccess): Promise<ShareInfo> {
  const sb = getSupabase()!;
  await saveDesign(design);
  const cur = await getShareInfo(design.id);
  const token = cur.token ?? newToken();
  const { error } = await sb.from("designs").update({ share_access: access, share_token: token }).eq("id", design.id);
  if (error) throw error;
  return { available: true, access, token };
}

export interface SharedDesign {
  design: Design;
  access: "view" | "edit";
  isOwner: boolean;
}

export async function getSharedDesign(token: string): Promise<SharedDesign | null> {
  const sb = getSupabase();
  if (!sb) throw new Error("Sharing needs Supabase to be set up.");
  const { data, error } = await sb.rpc("get_shared_design", { p_token: token });
  if (error) throw error;
  const r = Array.isArray(data) ? data[0] : data;
  if (!r) return null;
  return {
    access: r.share_access,
    isOwner: !!r.is_owner,
    design: normalizeDesign({ ...(r.data as Omit<DesignInput, "id">), id: r.id, name: r.name, width: r.width, height: r.height, updatedAt: new Date(r.updated_at).getTime() }),
  };
}

export async function saveSharedDesign(token: string, d: Design): Promise<void> {
  const sb = getSupabase()!;
  const { id: _id, name, width, height, thumbnail, ...rest } = d;
  void _id;
  const { data, error } = await sb.rpc("update_shared_design", {
    p_token: token,
    p_name: name,
    p_width: width,
    p_height: height,
    p_data: { ...rest, width, height, name },
    p_thumbnail: thumbnail ?? null,
  });
  if (error) throw error;
  if (data === false) throw new Error("This link no longer allows editing.");
}

/** Save a brand-new copy of a design into the current user's space. Returns the new id. */
export async function makeCopy(d: Design, name?: string): Promise<string> {
  const copy: Design = JSON.parse(JSON.stringify(d));
  copy.id = nanoid(12);
  copy.name = name ?? `Copy of ${d.name}`;
  copy.updatedAt = Date.now();
  await saveDesign(copy);
  return copy.id;
}

/** Portable design file (.lumen.json) for sharing without Supabase. Uploaded images are embedded when they are local. */
const blobToDataUrl = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });

/**
 * A .lumen.json file with everything a friend needs: all pages, animations and settings.
 * Images that only live in this browser (blob: links) are embedded; data: images are already inside;
 * web links (R2, Supabase) stay as links because they work anywhere.
 */
export async function designToFile(d: Design): Promise<Blob> {
  return new Blob([await serializeDesign(d, false)], { type: "application/json" });
}

async function serializeDesign(d: Design, keepThumbnail: boolean): Promise<string> {
  const copy: Design = JSON.parse(JSON.stringify(d));
  if (!keepThumbnail) delete copy.thumbnail;
  const cache = new Map<string, string>();
  for (const page of copy.pages)
    for (const el of page.elements) {
      const e = el as { src?: string };
      if (!e.src?.startsWith("blob:")) continue;
      if (!cache.has(e.src)) cache.set(e.src, await fetch(e.src).then((r) => r.blob()).then(blobToDataUrl).catch(() => e.src!));
      e.src = cache.get(e.src);
    }
  return JSON.stringify({ format: "lumen-studio", version: 1, exportedAt: new Date().toISOString(), design: copy });
}

export async function importDesignFile(file: File): Promise<string> {
  let json: { format?: string; design?: DesignInput };
  try {
    json = JSON.parse(await file.text());
  } catch {
    throw new Error("This file isn't a Lumen Studio design (it should end in .lumen.json).");
  }
  if (json?.format !== "lumen-studio" || !json.design) throw new Error("This is not a Lumen Studio design file.");
  return makeCopy(normalizeDesign(json.design), json.design.name.replace(/^Copy of /, ""));
}
