/** Fonts bundled with the app in public/fonts/custom (see app/custom-fonts.css). */
export const LOCAL_FONT_GROUP = {
  label: "Your fonts",
  fonts: ["Roboto", "Roboto Thin", "Roboto Light", "Roboto Medium", "Roboto Black", "Roboto Condensed"],
};

/**
 * Licensed fonts that only exist on your own computer (public/fonts/private, excluded from deploys).
 * They show up in the font list only when their files are there.
 */
export const PRIVATE_FONTS = ["Gotham Rounded", "Gotham Rounded Light", "Gotham Rounded Medium", "Cambria"];
const PRIVATE_CSS = "/fonts/private/private-fonts.css";
let privateReady: boolean | null = null;
const privateSubs = new Set<() => void>();

export function loadPrivateFonts() {
  if (privateReady !== null || typeof window === "undefined") return;
  privateReady = false;
  fetch(PRIVATE_CSS, { method: "HEAD" })
    .then((r) => {
      if (!r.ok || !(r.headers.get("content-type") ?? "").includes("css")) return;
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = PRIVATE_CSS;
      link.onload = () => {
        privateReady = true;
        privateSubs.forEach((f) => f());
        window.dispatchEvent(new Event("lumen-fonts-changed"));
      };
      document.head.appendChild(link);
    })
    .catch(() => {});
}

export function subscribePrivateFonts(f: () => void) {
  loadPrivateFonts();
  privateSubs.add(f);
  return () => privateSubs.delete(f);
}
export const privateFontsReady = () => privateReady === true;

/** Fonts offered in the editor: your own fonts plus Google Fonts (free, open licenses). */
export const FONT_GROUPS: { label: string; fonts: string[]; local?: boolean }[] = [
  { ...LOCAL_FONT_GROUP, local: true },
  { label: "Khmer · ខ្មែរ", fonts: ["Noto Sans Khmer", "Noto Serif Khmer", "Kantumruy Pro", "Hanuman", "Battambang", "Nokora", "Content", "Suwannaphum", "Siemreap", "Moul", "Koulen", "Bayon", "Bokor", "Dangrek", "Angkor", "Metal", "Moulpali", "Odor Mean Chey", "Preahvihear", "Taprom", "Freehand", "Fasthand", "Chenla", "Khmer"] },
  { label: "Clean sans", fonts: ["Inter", "Poppins", "Montserrat", "Space Grotesk", "Raleway", "Nunito", "Work Sans", "Oswald"] },
  { label: "Serif", fonts: ["Playfair Display", "DM Serif Display", "Abril Fatface", "Lora", "Merriweather", "Roboto Slab"] },
  { label: "Bold display", fonts: ["Bebas Neue", "Anton", "Archivo Black", "Alfa Slab One", "Titan One", "Lilita One", "Bowlby One", "Russo One", "Black Ops One"] },
  { label: "Fun & playful", fonts: ["Bangers", "Luckiest Guy", "Fredoka", "Chewy", "Baloo 2", "Comfortaa", "Sniglet", "Boogaloo", "Coiny", "Bagel Fat One", "Cherry Bomb One", "Rubik Bubbles", "Creepster", "Nosifer"] },
  { label: "Retro & neon", fonts: ["Monoton", "Shrikhand", "Lobster", "Righteous", "Bungee", "Bungee Shade", "Rubik Mono One", "Audiowide", "Orbitron", "Faster One", "Press Start 2P", "Silkscreen", "Rubik Glitch", "Rampart One", "Fascinate"] },
  { label: "Script", fonts: ["Pacifico", "Dancing Script", "Great Vibes", "Sacramento", "Satisfy", "Kaushan Script", "Yellowtail", "Parisienne", "Allura"] },
  { label: "Handwriting", fonts: ["Caveat", "Permanent Marker", "Indie Flower", "Shadows Into Light", "Amatic SC", "Gloria Hallelujah", "Patrick Hand", "Gochi Hand", "Rock Salt", "Kalam", "Special Elite"] },
];

export const ALL_FONTS = FONT_GROUPS.flatMap((g) => g.fonts);

const WEIGHTED: Record<string, string> = {
  Inter: "ital,wght@0,400;0,700;1,400;1,700",
  Poppins: "ital,wght@0,400;0,700;1,400;1,700",
  Montserrat: "ital,wght@0,400;0,700;1,400;1,700",
  "Playfair Display": "ital,wght@0,400;0,700;1,400;1,700",
  "Space Grotesk": "wght@400;700",
  Oswald: "wght@400;700",
  "Roboto Slab": "wght@400;700",
  Caveat: "wght@400;700",
  "Dancing Script": "wght@400;700",
  Raleway: "ital,wght@0,400;0,700;1,400;1,700",
  Nunito: "ital,wght@0,400;0,700;1,400;1,700",
  "Work Sans": "wght@400;700",
  Lora: "ital,wght@0,400;0,700;1,400;1,700",
  Merriweather: "wght@400;700",
  Fredoka: "wght@400;700",
  Comfortaa: "wght@400;700",
  "Baloo 2": "wght@400;700",
  Kalam: "wght@400;700",
  "Noto Sans Khmer": "wght@400;700",
  "Noto Serif Khmer": "wght@400;700",
  "Kantumruy Pro": "wght@400;700",
  Hanuman: "wght@400;700",
  Battambang: "wght@400;700",
  Nokora: "wght@400;700",
  Content: "wght@400;700",
};

/** Split into a few stylesheet URLs so one bad family can never block all fonts. */
export function fontCssUrls(): string[] {
  return FONT_GROUPS.filter((g) => !g.local).map(
    (g) =>
      "https://fonts.googleapis.com/css2?" +
      g.fonts.map((f) => "family=" + f.replace(/ /g, "+") + (WEIGHTED[f] ? ":" + WEIGHTED[f] : "")).join("&") +
      "&display=swap"
  );
}
