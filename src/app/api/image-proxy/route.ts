/**
 * Fetches a public image by URL so a pasted image link can be added to a design
 * without tainting the canvas (export, copy and video need same-origin pixels).
 * Only http(s), only public hosts, only image responses up to 20 MB.
 */
export const dynamic = "force-dynamic";

const MAX = 20 * 1024 * 1024;

function isPrivateHost(h: string) {
  const host = h.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return true;
  if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
  if (host === "::1" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80")) return host.includes(":");
  return false;
}

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("url") || "";
  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return Response.json({ error: "That isn't a valid link." }, { status: 400 });
  }
  if (!/^https?:$/.test(target.protocol) || isPrivateHost(target.hostname)) {
    return Response.json({ error: "Only public http(s) image links can be pasted." }, { status: 400 });
  }
  try {
    const res = await fetch(target, { redirect: "follow", signal: AbortSignal.timeout(20_000), headers: { Accept: "image/*" } });
    const type = res.headers.get("content-type") || "";
    if (!res.ok) return Response.json({ error: `The image link answered ${res.status}.` }, { status: 502 });
    if (!type.startsWith("image/") || type.includes("svg")) return Response.json({ error: "That link isn't a picture (PNG, JPG, GIF or WebP)." }, { status: 415 });
    const len = Number(res.headers.get("content-length") || 0);
    if (len > MAX) return Response.json({ error: "That image is over 20 MB." }, { status: 413 });
    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX) return Response.json({ error: "That image is over 20 MB." }, { status: 413 });
    return new Response(buf, { headers: { "Content-Type": type, "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Couldn't download that image." }, { status: 502 });
  }
}
