// Server-only module: never import this from client components (it reads the R2 secret).
import { AwsClient } from "./vendor/aws4fetch";

/** Cloudflare R2 (S3-compatible) settings, read on the server only. */
function config() {
  const bucket = process.env.R2_BUCKET?.trim();
  let endpoint = process.env.R2_ENDPOINT?.trim().replace(/\/+$/, "");
  const publicUrl = process.env.R2_PUBLIC_URL?.trim().replace(/\/+$/, "");
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  if (!bucket || !endpoint || !publicUrl || !accessKeyId || !secretAccessKey) return null;
  // Accept the endpoint with or without the bucket name on the end
  if (endpoint.endsWith("/" + bucket)) endpoint = endpoint.slice(0, -bucket.length - 1);
  return { bucket, endpoint, publicUrl, client: new AwsClient({ accessKeyId, secretAccessKey, service: "s3", region: "auto" }) };
}

export const r2Enabled = () => !!config();

const objectUrl = (c: NonNullable<ReturnType<typeof config>>, key: string) =>
  `${c.endpoint}/${c.bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;

export async function r2Put(key: string, body: ArrayBuffer, contentType: string) {
  const c = config();
  if (!c) throw new Error("R2 is not configured");
  const res = await c.client.fetch(objectUrl(c, key), {
    method: "PUT",
    body,
    headers: { "Content-Type": contentType, "Cache-Control": "public, max-age=31536000, immutable" },
  });
  if (!res.ok) throw new Error(`R2 upload failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  return `${c.publicUrl}/${key}`;
}

export async function r2Delete(key: string) {
  const c = config();
  if (!c) throw new Error("R2 is not configured");
  const res = await c.client.fetch(objectUrl(c, key), { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw new Error(`R2 delete failed (${res.status})`);
}
