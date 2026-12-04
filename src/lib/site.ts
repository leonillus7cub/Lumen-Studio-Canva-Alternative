/** Public address of the site (used for canonical links, sitemap and social previews). */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
  "https://lumen-studio-gamma-weld.vercel.app"
).replace(/\/$/, "");

export const SITE_NAME = "Lumen Studio";
export const SITE_TITLE = "Lumen Studio: free online design editor";
export const SITE_DESCRIPTION =
  "Design social posts, slides, posters, thumbnails and videos for free. Magic Eraser, background remover, AI upscaling and animations that run right in your browser.";
