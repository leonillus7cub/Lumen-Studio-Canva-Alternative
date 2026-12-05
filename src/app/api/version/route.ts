export const dynamic = "force-dynamic";

/** Build id of the running deployment; the client compares it to the one it loaded with. */
export function GET() {
  return Response.json({ id: process.env.NEXT_PUBLIC_BUILD_ID ?? "dev" }, { headers: { "Cache-Control": "no-store" } });
}
