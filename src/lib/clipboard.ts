"use client";
import { exportDataUrl } from "./stageRef";
import type { PagePoint } from "./pointer";

export function toast(message: string, kind: "ok" | "error" = "ok") {
  window.dispatchEvent(new CustomEvent("lumen-toast", { detail: { message, kind } }));
}

/**
 * Copy a page as a PNG image to the system clipboard so it can be pasted anywhere.
 * Falls back to downloading the PNG when the browser won't allow writing images.
 */
export async function copyPageImage(pageId: string, name = "design"): Promise<"copied" | "downloaded" | "failed"> {
  let url: string | null;
  try {
    url = exportDataUrl(pageId, { pixelRatio: 1 });
  } catch {
    toast("Couldn't copy: an image on this page blocks exporting (it comes from a site without CORS).", "error");
    return "failed";
  }
  if (!url) {
    toast("Couldn't find this page to copy.", "error");
    return "failed";
  }
  const blob = fetch(url).then((r) => r.blob());
  try {
    if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") throw new Error("unsupported");
    // Passing a promise keeps the click's "user gesture" in Safari
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    toast("Copied! Paste it anywhere with Ctrl+V");
    return "copied";
  } catch {
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name.replace(/[^\w\- ]+/g, "").trim() || "design"}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast("Your browser blocked copying images, so the PNG was downloaded instead.", "error");
    return "downloaded";
  }
}

/** Marker we put on the system clipboard when you copy elements inside Lumen. */
export const LUMEN_CLIP = "lumen-studio-elements:";

/** Upload a pasted image and put it on the current page (or into the selected frame). */
export async function pasteImageBlob(blob: Blob, name = `pasted-${Date.now()}.png`, at?: PagePoint | null) {
  const [{ uploadImage }, { addImageToPage, imageSize }] = await Promise.all([import("./storage"), import("@/components/editor/helpers")]);
  try {
    toast("Adding pasted image…");
    const item = await uploadImage(blob, name);
    const { w, h } = await imageSize(item.url);
    addImageToPage(item.url, w, h, at);
    toast("Image pasted onto the page.");
  } catch (e) {
    toast("Couldn't paste that image: " + (e as Error).message, "error");
  }
}

/** Download an image link (through our server, so exports keep working) and paste it. */
export async function pasteImageUrl(url: string, at?: PagePoint | null) {
  try {
    toast("Downloading image…");
    let blob: Blob;
    if (url.startsWith("data:image/")) blob = await (await fetch(url)).blob();
    else {
      const res = await fetch(`/api/image-proxy?url=${encodeURIComponent(url)}`);
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? `error ${res.status}`);
      blob = await res.blob();
    }
    const ext = (blob.type.split("/")[1] || "png").replace("jpeg", "jpg");
    await pasteImageBlob(blob, `pasted-${Date.now()}.${ext}`, at);
  } catch (e) {
    toast("Couldn't paste that link: " + (e as Error).message, "error");
  }
}
