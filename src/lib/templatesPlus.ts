/** Original Lumen layouts for common jobs: passes, slides, office papers and small-shop promos. */
import { makeShape, makeText } from "./elements";
import type { Template } from "./templates";
import type { DesignElement, TextElement } from "./types";

/** A text line: position, width, size, color; the box height follows the text. */
function t(text: string, x: number, y: number, width: number, fontSize: number, fill: string, more: Partial<TextElement> = {}) {
  const lineHeight = more.lineHeight ?? 1.2;
  return makeText({ text, x, y, width, height: Math.ceil(fontSize * lineHeight * text.split("\n").length), fontFamily: "Inter", fontSize, fill, ...more });
}
const bold = (family = "Montserrat"): Partial<TextElement> => ({ fontFamily: family, fontStyle: "bold" });
const center: Partial<TextElement> = { align: "center" };
const right: Partial<TextElement> = { align: "right" };

const box = (x: number, y: number, width: number, height: number, fill: string, cornerRadius = 0) => makeShape("rect", { x, y, width, height, fill, cornerRadius });
const dot = (x: number, y: number, size: number, fill: string) => makeShape("circle", { x, y, width: size, height: size, fill });

function template(key: string, title: string, category: string, width: number, height: number, background: string, elements: () => DesignElement[]): Template {
  return { key, title, category, build: () => ({ name: title, width, height, background, elements: elements() }) };
}

export const PLUS_TEMPLATES: Template[] = [
  // ---------- ID cards and passes ----------
  template("id-staff-modern", "Staff ID (Modern)", "ID Card", 638, 1011, "#ffffff", () => [
    box(0, 0, 638, 250, "#0f766e"),
    t("YOUR SHOP", 40, 60, 558, 40, "#ffffff", { ...bold(), ...center, letterSpacing: 6 }),
    dot(169, 140, 300, "#ccfbf1"),
    t("PHOTO", 169, 272, 300, 30, "#0f766e", center),
    t("Dara Sok", 30, 490, 578, 58, "#134e4a", { ...bold(), ...center }),
    t("Sales Assistant", 30, 570, 578, 30, "#0f766e", center),
    box(219, 630, 200, 6, "#14b8a6", 3),
    t("ID: STF-0027\nBlood type: O\nPhone: 012 000 000", 60, 680, 518, 28, "#475569", { ...center, lineHeight: 1.7 }),
    box(0, 940, 638, 71, "#0f766e"),
    t("www.yourshop.com", 30, 960, 578, 24, "#ffffff", center),
  ]),
  template("id-event-pass", "Event Pass", "ID Card", 638, 1011, "#18181b", () => [
    box(219, 40, 200, 36, "#3f3f46", 18),
    dot(-120, 120, 420, "#7c3aed"),
    dot(400, 480, 380, "#db2777"),
    t("TECH MEETUP", 40, 160, 558, 70, "#ffffff", { fontFamily: "Bebas Neue", ...center, letterSpacing: 6 }),
    t("2026", 40, 250, 558, 150, "#fbbf24", { fontFamily: "Bebas Neue", ...center }),
    box(70, 480, 498, 220, "#ffffff", 24),
    t("Your Name", 90, 530, 458, 52, "#18181b", { ...bold(), ...center }),
    t("Company or school", 90, 610, 458, 28, "#52525b", center),
    box(70, 760, 498, 110, "#fbbf24", 20),
    t("SPEAKER", 70, 780, 498, 62, "#18181b", { fontFamily: "Bebas Neue", ...center, letterSpacing: 10 }),
    t("Phnom Penh · Hall A", 40, 930, 558, 26, "#a1a1aa", center),
  ]),

  // ---------- Presentation ----------
  template("slide-timeline", "Slide: Timeline", "Presentation", 1920, 1080, "#0f172a", () => [
    t("Our roadmap", 140, 120, 1640, 88, "#ffffff", bold("Poppins")),
    box(200, 560, 1520, 8, "#334155", 4),
    ...["Research", "Design", "Build", "Launch"].flatMap((step, i) => {
      const x = 200 + i * 430;
      return [
        dot(x, 524, 80, "#38bdf8"),
        t(String(i + 1), x, 540, 80, 40, "#0f172a", { ...bold(), ...center }),
        t(`Q${i + 1}`, x - 100, 420, 280, 40, "#38bdf8", { ...bold(), ...center }),
        t(step, x - 130, 660, 340, 48, "#ffffff", { ...bold("Poppins"), ...center }),
        t("One short line about\nthis step", x - 150, 735, 380, 30, "#94a3b8", { ...center, lineHeight: 1.4 }),
      ];
    }),
  ]),
  template("slide-team", "Slide: Meet the Team", "Presentation", 1920, 1080, "#faf5ff", () => [
    t("Meet the team", 140, 110, 1640, 92, "#3b0764", { ...bold("Poppins"), ...center }),
    ...[["Sophea", "Founder"], ["Dara", "Developer"], ["Lina", "Designer"]].flatMap(([name, role], i) => {
      const x = 200 + i * 540;
      return [
        box(x, 320, 440, 620, "#ffffff", 32),
        dot(x + 90, 380, 260, "#e9d5ff"),
        t("PHOTO", x + 90, 492, 260, 30, "#7e22ce", center),
        t(name, x, 700, 440, 56, "#3b0764", { ...bold(), ...center }),
        t(role, x, 780, 440, 34, "#7e22ce", center),
      ];
    }),
  ]),
  template("slide-quote", "Slide: Quote", "Presentation", 1920, 1080, "#7c2d12", () => [
    t("“", 180, 120, 400, 360, "#fdba74", { fontFamily: "Playfair Display" }),
    t("Make it simple enough\nthat your customer smiles.", 200, 400, 1520, 92, "#fff7ed", { fontFamily: "Playfair Display", ...center, lineHeight: 1.3 }),
    box(860, 720, 200, 6, "#fdba74", 3),
    t("A happy customer", 200, 770, 1520, 36, "#fed7aa", { ...center, letterSpacing: 4 }),
  ]),
  template("slide-pricing", "Slide: Pricing", "Presentation", 1920, 1080, "#f8fafc", () => [
    t("Choose your plan", 140, 100, 1640, 84, "#0f172a", { ...bold("Poppins"), ...center }),
    ...[["Basic", "$9"], ["Standard", "$19"], ["Premium", "$39"]].flatMap(([name, price], i) => {
      const x = 200 + i * 540;
      const main = i === 1;
      const ink = main ? "#ffffff" : "#0f172a";
      return [
        box(x, 280, 440, 680, main ? "#4f46e5" : "#ffffff", 32),
        t(name, x, 340, 440, 48, ink, { ...bold(), ...center }),
        t(price, x, 430, 440, 130, ink, { ...bold("Poppins"), ...center }),
        t("per month", x, 590, 440, 30, main ? "#c7d2fe" : "#64748b", center),
        t("First benefit\nSecond benefit\nThird benefit", x, 690, 440, 34, ink, { ...center, lineHeight: 1.9 }),
      ];
    }),
  ]),

  // ---------- Office papers ----------
  template("invoice", "Simple Invoice", "Invoice", 1240, 1754, "#ffffff", () => [
    box(0, 0, 1240, 24, "#2563eb"),
    t("YOUR BUSINESS", 90, 110, 600, 40, "#111827", bold()),
    t("Street 000, Phnom Penh\n012 000 000", 90, 175, 600, 26, "#6b7280", { lineHeight: 1.5 }),
    t("INVOICE", 640, 100, 510, 80, "#2563eb", { fontFamily: "Bebas Neue", ...right }),
    t("No. INV-0001\nDate: 10/12/2026", 640, 200, 510, 26, "#6b7280", { ...right, lineHeight: 1.5 }),
    t("Bill to\nCustomer name\nCustomer address", 90, 340, 600, 28, "#111827", { lineHeight: 1.6 }),
    box(90, 540, 1060, 70, "#eff6ff", 8),
    t("Description", 120, 560, 500, 28, "#1e3a8a", bold()),
    t("Qty", 640, 560, 120, 28, "#1e3a8a", { ...bold(), ...right }),
    t("Price", 780, 560, 150, 28, "#1e3a8a", { ...bold(), ...right }),
    t("Amount", 940, 560, 180, 28, "#1e3a8a", { ...bold(), ...right }),
    ...[["Website design", "1", "$150", "$150"], ["Hosting (1 year)", "1", "$60", "$60"], ["Support (hours)", "4", "$10", "$40"]].flatMap(([d, q, p, a], i) => {
      const y = 650 + i * 90;
      return [t(d, 120, y, 500, 28, "#111827"), t(q, 640, y, 120, 28, "#111827", right), t(p, 780, y, 150, 28, "#111827", right), t(a, 940, y, 180, 28, "#111827", right), box(90, y + 58, 1060, 2, "#e5e7eb")];
    }),
    t("Total", 640, 960, 290, 44, "#111827", { ...bold(), ...right }),
    t("$250", 940, 960, 180, 44, "#2563eb", { ...bold(), ...right }),
    t("Thank you for your business!", 90, 1600, 1060, 30, "#6b7280", center),
  ]),
  template("certificate-appreciation", "Certificate of Appreciation", "Certificate", 1754, 1240, "#0b1f3a", () => [
    box(60, 60, 1634, 1120, "#fdfaf3", 8),
    box(100, 100, 1554, 6, "#b8860b"),
    box(100, 1134, 1554, 6, "#b8860b"),
    t("CERTIFICATE", 100, 190, 1554, 110, "#0b1f3a", { fontFamily: "Playfair Display", fontStyle: "bold", ...center, letterSpacing: 10 }),
    t("OF APPRECIATION", 100, 340, 1554, 36, "#b8860b", { ...center, letterSpacing: 14 }),
    t("This is proudly presented to", 100, 460, 1554, 30, "#475569", center),
    t("Recipient Name", 100, 530, 1554, 100, "#0b1f3a", { fontFamily: "Playfair Display", fontStyle: "italic", ...center }),
    box(500, 680, 754, 3, "#b8860b"),
    t("for outstanding effort and dedication", 100, 720, 1554, 32, "#475569", center),
    dot(792, 870, 170, "#b8860b"),
    t("★", 792, 910, 170, 70, "#fdfaf3", center),
    box(260, 1000, 360, 3, "#0b1f3a"),
    t("Date", 260, 1020, 360, 28, "#475569", center),
    box(1134, 1000, 360, 3, "#0b1f3a"),
    t("Signature", 1134, 1020, 360, 28, "#475569", center),
  ]),
  template("gift-voucher", "Gift Voucher", "Voucher", 1200, 600, "#831843", () => [
    dot(820, -180, 560, "#be185d"),
    dot(980, 340, 360, "#f9a8d4"),
    t("GIFT VOUCHER", 70, 90, 800, 110, "#ffffff", { fontFamily: "Bebas Neue", letterSpacing: 6 }),
    t("$20", 70, 220, 600, 180, "#fbcfe8", bold("Poppins")),
    t("Code: GIFT-0001 · Valid until 31/12/2027", 74, 470, 800, 28, "#fce7f3"),
    t("Your Shop Name", 74, 520, 800, 28, "#ffffff", bold()),
  ]),

  // ---------- Shop promos and invitations ----------
  template("flyer-opening", "Grand Opening Flyer", "Flyer", 1240, 1754, "#fef08a", () => [
    dot(-200, -200, 700, "#f97316"),
    dot(860, 1360, 620, "#f97316"),
    t("GRAND", 70, 330, 1100, 240, "#7c2d12", { fontFamily: "Bebas Neue", ...center }),
    t("OPENING", 70, 560, 1100, 240, "#ea580c", { fontFamily: "Bebas Neue", ...center }),
    box(270, 880, 700, 120, "#7c2d12", 60),
    t("Saturday · 9:00 AM", 270, 914, 700, 44, "#ffffff", { ...bold(), ...center }),
    t("Free drinks for the first 50 guests\n20% off all day", 120, 1090, 1000, 44, "#431407", { ...center, lineHeight: 1.7 }),
    t("Street 000, Phnom Penh\n012 000 000", 120, 1340, 1000, 36, "#7c2d12", { ...center, lineHeight: 1.6 }),
  ]),
  template("food-promo", "Food Promo", "Instagram Post", 1080, 1080, "#111827", () => [
    dot(240, 250, 600, "#374151"),
    t("PHOTO", 240, 525, 600, 40, "#9ca3af", center),
    t("TODAY’S SPECIAL", 60, 80, 960, 110, "#facc15", { fontFamily: "Bebas Neue", ...center, letterSpacing: 4 }),
    dot(740, 640, 260, "#ef4444"),
    t("only", 740, 695, 260, 34, "#ffffff", center),
    t("$3.50", 740, 745, 260, 70, "#ffffff", { ...bold("Poppins"), ...center }),
    t("Order now: 012 000 000", 60, 960, 960, 36, "#ffffff", { ...bold(), ...center }),
  ]),
  template("hiring-post", "We Are Hiring", "Instagram Post", 1080, 1080, "#4f46e5", () => [
    dot(700, -200, 600, "#6366f1"),
    t("WE ARE", 90, 130, 900, 120, "#c7d2fe", { fontFamily: "Bebas Neue" }),
    t("HIRING", 90, 250, 900, 280, "#ffffff", { fontFamily: "Bebas Neue" }),
    box(90, 580, 900, 270, "#ffffff", 28),
    t("• Junior Web Developer\n• Graphic Designer\n• Sales Assistant", 150, 625, 800, 44, "#1e1b4b", { lineHeight: 1.8 }),
    t("Send your CV to jobs@yourcompany.com", 90, 930, 900, 34, "#e0e7ff", center),
  ]),
  template("wedding-invite", "Wedding Invitation", "Invitation", 1050, 1500, "#fdf6f0", () => [
    box(50, 50, 950, 4, "#b76e79"),
    box(50, 1446, 950, 4, "#b76e79"),
    t("TOGETHER WITH THEIR FAMILIES", 70, 230, 910, 28, "#9f6b6f", { ...center, letterSpacing: 6 }),
    t("Dara\n&\nSophea", 70, 380, 910, 130, "#7a3e48", { fontFamily: "Playfair Display", fontStyle: "italic", ...center, lineHeight: 1.2 }),
    t("invite you to celebrate their wedding", 70, 930, 910, 34, "#6b5b5e", center),
    t("14 FEBRUARY 2027", 70, 1040, 910, 50, "#7a3e48", { ...bold(), ...center, letterSpacing: 6 }),
    t("5:00 PM · Venue name\nPhnom Penh", 70, 1140, 910, 32, "#6b5b5e", { ...center, lineHeight: 1.6 }),
  ]),
];
