import { NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { r2Delete, r2Enabled, r2Put } from "@/lib/r2";

export const runtime = "nodejs";

const MAX_BYTES = 40 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/svg+xml": "svg", "image/avif": "avif" };

/** Is image storage on Cloudflare R2 available? (Never exposes the keys.) */
export async function GET() {
  return NextResponse.json({ r2: r2Enabled() });
}

/** Upload one image to R2. Form fields: file. Returns its public URL. */
export async function POST(req: Request) {
  if (!r2Enabled()) return NextResponse.json({ error: "R2 is not configured" }, { status: 501 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof Blob)) return NextResponse.json({ error: "No file" }, { status: 400 });
  const ext = TYPES[file.type];
  if (!ext) return NextResponse.json({ error: "Only image files can be uploaded" }, { status: 415 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "Image is larger than 40 MB" }, { status: 413 });
  const d = new Date();
  const key = `uploads/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${nanoid(16)}.${ext}`;
  try {
    const url = await r2Put(key, await file.arrayBuffer(), file.type);
    return NextResponse.json({ url, key });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}

/** Delete an uploaded image: /api/storage?key=uploads/... */
export async function DELETE(req: Request) {
  if (!r2Enabled()) return NextResponse.json({ error: "R2 is not configured" }, { status: 501 });
  const key = new URL(req.url).searchParams.get("key") ?? "";
  if (!/^uploads\/[\w/.-]+$/.test(key) || key.includes("..")) return NextResponse.json({ error: "Bad key" }, { status: 400 });
  try {
    await r2Delete(key);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
