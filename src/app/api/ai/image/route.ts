/**
 * Text-to-image.
 * 1. Hugging Face (when HF_TOKEN is set): FLUX.1-schnell through the HF router, then Stable Diffusion 3 Medium.
 *    Free accounts get a small monthly credit; when it runs out we fall through to step 2.
 * 2. Pollinations (free, no key needed for basic use).
 * Proxied through our server so the result is same-origin (keeps PNG/PDF/video export working).
 * Optional POLLINATIONS_TOKEN raises rate limits; IMAGE_GEN_MODEL picks a model (default "flux").
 */
export const maxDuration = 120;
export const dynamic = "force-dynamic";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const HF = "https://router.huggingface.co";

/** Returns an image Response from Hugging Face, or a short reason it failed. */
async function huggingFace(prompt: string, width: number, height: number, seed: number): Promise<Response | string> {
  const token = process.env.HF_TOKEN;
  if (!token) return "no token";
  const auth = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const w = Math.round(width / 16) * 16;
  const h = Math.round(height / 16) * 16;
  const why = (status: number) =>
    status === 401 ? "Hugging Face token is invalid" : status === 402 ? "Hugging Face free credit used up this month" : status === 429 ? "Hugging Face is rate limiting" : `Hugging Face answered ${status}`;
  let reason = "";
  // FLUX.1-schnell (served by fal-ai through the HF router)
  try {
    const res = await fetch(`${HF}/fal-ai/${process.env.HF_IMAGE_MODEL || "fal-ai/flux/schnell"}`, {
      method: "POST",
      headers: auth,
      body: JSON.stringify({ prompt, image_size: { width: w, height: h }, num_inference_steps: 4, seed, sync_mode: true, enable_safety_checker: true }),
      signal: AbortSignal.timeout(60_000),
    });
    if (res.ok) {
      const j = (await res.json()) as { images?: { url?: string }[] };
      const u = j.images?.[0]?.url;
      if (u) {
        const img = await fetch(u, { signal: AbortSignal.timeout(30_000) });
        const type = img.headers.get("content-type") || "image/jpeg";
        if (img.ok && type.startsWith("image/")) return new Response(img.body, { headers: { "Content-Type": type, "Cache-Control": "no-store", "X-Image-Source": "huggingface-flux" } });
      }
      reason = "Hugging Face returned no image";
    } else reason = why(res.status);
  } catch (e) {
    reason = (e as Error).name === "TimeoutError" ? "Hugging Face took too long" : "Couldn't reach Hugging Face";
  }
  if (reason.includes("invalid")) return reason;
  // Stable Diffusion 3 Medium on HF's own inference servers
  try {
    const res = await fetch(`${HF}/hf-inference/models/stabilityai/stable-diffusion-3-medium-diffusers`, {
      method: "POST",
      headers: { ...auth, Accept: "image/png" },
      body: JSON.stringify({ inputs: prompt, parameters: { width: w, height: h, seed } }),
      signal: AbortSignal.timeout(60_000),
    });
    const type = res.headers.get("content-type") || "";
    if (res.ok && type.startsWith("image/")) return new Response(res.body, { headers: { "Content-Type": type, "Cache-Control": "no-store", "X-Image-Source": "huggingface-sd3" } });
    reason = why(res.status);
  } catch {
    /* keep the first reason */
  }
  return reason;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const prompt = (searchParams.get("prompt") || "").slice(0, 500);
  const width = Math.max(64, Math.min(1536, Number(searchParams.get("width")) || 1024));
  const height = Math.max(64, Math.min(1536, Number(searchParams.get("height")) || 1024));
  const seed = Number(searchParams.get("seed")) || Math.floor(Math.random() * 1e6);
  if (!prompt.trim()) return Response.json({ error: "Type a description first." }, { status: 400 });

  const hf = await huggingFace(prompt, width, height, seed);
  if (hf instanceof Response) return hf;
  if (hf !== "no token") console.warn("[ai/image] Hugging Face failed, using Pollinations:", hf);

  const base = process.env.IMAGE_GEN_BASE_URL || "https://image.pollinations.ai/prompt/";
  const headers: Record<string, string> = { "User-Agent": "LumenStudio/1.0" };
  if (process.env.POLLINATIONS_TOKEN) headers.Authorization = `Bearer ${process.env.POLLINATIONS_TOKEN}`;
  // Try the better model first, then the service default; retry once more when the service is busy.
  const models = [process.env.IMAGE_GEN_MODEL || "flux", "", ""];
  let last = "";
  for (let i = 0; i < models.length; i++) {
    const m = models[i];
    const url = `${base}${encodeURIComponent(prompt)}?width=${width}&height=${height}&seed=${seed + i}&nologo=true&private=true${m ? `&model=${m}` : ""}`;
    try {
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(55_000), cache: "no-store" });
      const type = res.headers.get("content-type") || "";
      if (res.ok && type.startsWith("image/")) {
        return new Response(res.body, { headers: { "Content-Type": type, "Cache-Control": "no-store", "X-Image-Source": "pollinations" } });
      }
      last = res.status === 429 ? "The free image service is busy right now." : `The image service answered ${res.status}.`;
      if (res.status === 400 || res.status === 403) last = "The image service refused this prompt. Try different words.";
    } catch (e) {
      last = (e as Error).name === "TimeoutError" ? "The image service took too long." : "Couldn't reach the image service.";
    }
    await sleep(1200 * (i + 1));
  }
  return Response.json({ error: `${last} Please try again in a moment.` }, { status: 502 });
}
