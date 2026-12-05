import { makeShape, makeText } from "./elements";
import type { Template } from "./templates";
import type { DesignElement } from "./types";

/** Thin bars that read as a barcode. */
function barcode(x: number, y: number, w: number, h: number, color = "#111827"): DesignElement[] {
  const out: DesignElement[] = [];
  let cx = x;
  let i = 0;
  while (cx < x + w) {
    const bw = [3, 6, 3, 9, 4, 3, 7][i % 7];
    if (i % 2 === 0) out.push(makeShape("rect", { x: cx, y, width: bw, height: h, fill: color }));
    cx += bw + 3;
    i++;
  }
  return out;
}

export const MORE_TEMPLATES: Template[] = [
  // ---------- ID cards ----------
  {
    key: "id-employee",
    title: "Employee ID Card",
    category: "ID Card",
    build: () => ({
      name: "Employee ID",
      width: 1011,
      height: 638,
      background: "#ffffff",
      elements: [
        makeShape("rect", { x: 0, y: 0, width: 1011, height: 150, fill: "#1e3a8a" }),
        makeText({ text: "YOUR COMPANY", x: 40, y: 48, width: 700, height: 56, fontFamily: "Montserrat", fontSize: 44, fontStyle: "bold", fill: "#ffffff", letterSpacing: 4 }),
        makeText({ text: "EMPLOYEE", x: 700, y: 62, width: 280, height: 40, fontFamily: "Montserrat", fontSize: 28, fill: "#bfdbfe", align: "right", letterSpacing: 6 }),
        makeShape("circle", { x: 50, y: 190, width: 250, height: 250, fill: "#e5e7eb", stroke: "#1e3a8a", strokeWidth: 8 }),
        makeText({ text: "PHOTO", x: 50, y: 297, width: 250, height: 40, fontFamily: "Inter", fontSize: 30, fill: "#9ca3af", align: "center" }),
        makeText({ text: "Alex Morgan", x: 340, y: 195, width: 640, height: 70, fontFamily: "Montserrat", fontSize: 58, fontStyle: "bold", fill: "#0f172a" }),
        makeText({ text: "Product Designer", x: 342, y: 275, width: 640, height: 44, fontFamily: "Inter", fontSize: 34, fill: "#1e3a8a" }),
        makeText({ text: "ID No.   EMP-2026-0142\nDept.    Design\nPhone   +1 555 010 0000", x: 342, y: 345, width: 640, height: 130, fontFamily: "Inter", fontSize: 28, fill: "#475569", lineHeight: 1.55 }),
        ...barcode(50, 500, 440, 90),
        makeText({ text: "Valid until 12/2027", x: 560, y: 545, width: 400, height: 40, fontFamily: "Inter", fontSize: 26, fill: "#64748b", align: "right" }),
      ],
    }),
  },
  {
    key: "id-student",
    title: "Student ID Card",
    category: "ID Card",
    build: () => ({
      name: "Student ID",
      width: 638,
      height: 1011,
      background: "#fff7ed",
      elements: [
        makeShape("rect", { x: 0, y: 0, width: 638, height: 330, fill: "#ea580c" }),
        makeShape("circle", { x: 400, y: -120, width: 360, height: 360, fill: "#fb923c" }),
        makeText({ text: "CITY UNIVERSITY", x: 40, y: 50, width: 560, height: 48, fontFamily: "Montserrat", fontSize: 36, fontStyle: "bold", fill: "#ffffff", letterSpacing: 3 }),
        makeText({ text: "STUDENT ID", x: 40, y: 104, width: 560, height: 36, fontFamily: "Inter", fontSize: 26, fill: "#ffedd5", letterSpacing: 8 }),
        makeShape("rect", { x: 169, y: 190, width: 300, height: 340, fill: "#e5e7eb", stroke: "#ffffff", strokeWidth: 10, cornerRadius: 24 }),
        makeText({ text: "PHOTO", x: 169, y: 340, width: 300, height: 40, fontFamily: "Inter", fontSize: 30, fill: "#9ca3af", align: "center" }),
        makeText({ text: "Sophea Chan", x: 30, y: 570, width: 578, height: 66, fontFamily: "Montserrat", fontSize: 54, fontStyle: "bold", fill: "#1c1917", align: "center" }),
        makeText({ text: "Computer Science · Year 2", x: 30, y: 645, width: 578, height: 40, fontFamily: "Inter", fontSize: 28, fill: "#c2410c", align: "center" }),
        makeText({ text: "ID  2026-CS-0481", x: 30, y: 705, width: 578, height: 40, fontFamily: "Inter", fontSize: 30, fill: "#44403c", align: "center" }),
        ...barcode(99, 800, 440, 110),
        makeText({ text: "If found, please return to the university office.", x: 40, y: 935, width: 558, height: 40, fontFamily: "Inter", fontSize: 20, fill: "#78716c", align: "center" }),
      ],
    }),
  },
  {
    key: "id-visitor",
    title: "Visitor Badge",
    category: "ID Card",
    build: () => ({
      name: "Visitor Badge",
      width: 638,
      height: 1011,
      background: "#0f172a",
      elements: [
        makeShape("rect", { x: 219, y: 40, width: 200, height: 36, fill: "#1e293b", cornerRadius: 18 }),
        makeText({ text: "VISITOR", x: 40, y: 150, width: 558, height: 130, fontFamily: "Bebas Neue", fontSize: 170, fill: "#fbbf24", align: "center", letterSpacing: 6 }),
        makeShape("rect", { x: 80, y: 340, width: 478, height: 6, fill: "#fbbf24" }),
        makeText({ text: "Name", x: 80, y: 400, width: 478, height: 30, fontFamily: "Inter", fontSize: 24, fill: "#94a3b8", letterSpacing: 4 }),
        makeText({ text: "Your Name", x: 80, y: 435, width: 478, height: 70, fontFamily: "Montserrat", fontSize: 56, fontStyle: "bold", fill: "#ffffff" }),
        makeText({ text: "Visiting", x: 80, y: 560, width: 478, height: 30, fontFamily: "Inter", fontSize: 24, fill: "#94a3b8", letterSpacing: 4 }),
        makeText({ text: "Host name · Floor 3", x: 80, y: 595, width: 478, height: 50, fontFamily: "Inter", fontSize: 38, fill: "#e2e8f0" }),
        makeShape("rect", { x: 80, y: 720, width: 478, height: 190, fill: "#ffffff", cornerRadius: 20 }),
        ...barcode(110, 745, 418, 140, "#0f172a"),
        makeText({ text: "Wear this badge at all times", x: 40, y: 940, width: 558, height: 36, fontFamily: "Inter", fontSize: 22, fill: "#64748b", align: "center" }),
      ],
    }),
  },

  // ---------- Slides ----------
  {
    key: "slide-title-dark",
    title: "Slide: Big Title",
    category: "Presentation",
    build: () => ({
      name: "Title Slide",
      width: 1920,
      height: 1080,
      background: "#0f0d1c",
      elements: [
        makeShape("circle", { x: 1250, y: -250, width: 1000, height: 1000, fill: "#7c5cff" }),
        makeShape("circle", { x: 1500, y: 560, width: 620, height: 620, fill: "#ff6b9d" }),
        makeText({ text: "YOUR PRESENTATION", x: 140, y: 260, width: 1100, height: 40, fontFamily: "Montserrat", fontSize: 30, fill: "#a78bfa", letterSpacing: 10 }),
        makeText({ text: "Big ideas,\nclearly told", x: 140, y: 330, width: 1200, height: 340, fontFamily: "Poppins", fontSize: 150, fontStyle: "bold", fill: "#ffffff", lineHeight: 1.05 }),
        makeText({ text: "Presented by Your Name · 2026", x: 144, y: 760, width: 1000, height: 50, fontFamily: "Inter", fontSize: 38, fill: "#c4b5fd" }),
      ],
    }),
  },
  {
    key: "slide-agenda",
    title: "Slide: Agenda",
    category: "Presentation",
    build: () => ({
      name: "Agenda Slide",
      width: 1920,
      height: 1080,
      background: "#f8fafc",
      elements: [
        makeShape("rect", { x: 0, y: 0, width: 640, height: 1080, fill: "#1d4ed8" }),
        makeText({ text: "Agenda", x: 90, y: 400, width: 500, height: 150, fontFamily: "Poppins", fontSize: 120, fontStyle: "bold", fill: "#ffffff" }),
        makeText({ text: "What we will cover today", x: 92, y: 560, width: 480, height: 80, fontFamily: "Inter", fontSize: 34, fill: "#bfdbfe" }),
        ...[
          ["01", "Introduction"],
          ["02", "Where we are now"],
          ["03", "Our plan"],
          ["04", "Questions"],
        ].flatMap(([n, t], i) => [
          makeText({ text: n, x: 760, y: 190 + i * 200, width: 160, height: 100, fontFamily: "Bebas Neue", fontSize: 110, fill: "#93c5fd" }),
          makeText({ text: t, x: 940, y: 205 + i * 200, width: 880, height: 70, fontFamily: "Poppins", fontSize: 56, fontStyle: "bold", fill: "#0f172a" }),
          makeShape("rect", { x: 760, y: 310 + i * 200, width: 1060, height: 3, fill: "#e2e8f0" }),
        ]),
      ],
    }),
  },
  {
    key: "slide-two-col",
    title: "Slide: Two Columns",
    category: "Presentation",
    build: () => ({
      name: "Two Column Slide",
      width: 1920,
      height: 1080,
      background: "#ffffff",
      elements: [
        makeText({ text: "Why it matters", x: 120, y: 90, width: 1600, height: 110, fontFamily: "Poppins", fontSize: 88, fontStyle: "bold", fill: "#0f172a" }),
        makeShape("rect", { x: 124, y: 215, width: 140, height: 10, fill: "#f97316" }),
        makeShape("rect", { x: 120, y: 300, width: 780, height: 640, fill: "#fff7ed", cornerRadius: 36 }),
        makeText({ text: "The problem", x: 170, y: 350, width: 680, height: 60, fontFamily: "Poppins", fontSize: 46, fontStyle: "bold", fill: "#c2410c" }),
        makeText({ text: "Describe the challenge in two or three short lines. Keep it simple so everyone can follow along.", x: 170, y: 440, width: 680, height: 400, fontFamily: "Inter", fontSize: 38, fill: "#44403c", lineHeight: 1.5 }),
        makeShape("rect", { x: 1020, y: 300, width: 780, height: 640, fill: "#eff6ff", cornerRadius: 36 }),
        makeText({ text: "Our answer", x: 1070, y: 350, width: 680, height: 60, fontFamily: "Poppins", fontSize: 46, fontStyle: "bold", fill: "#1d4ed8" }),
        makeText({ text: "Explain your solution here. Add a number, a result, or one clear promise people will remember.", x: 1070, y: 440, width: 680, height: 400, fontFamily: "Inter", fontSize: 38, fill: "#1e293b", lineHeight: 1.5 }),
      ],
    }),
  },
  {
    key: "slide-stats",
    title: "Slide: Key Numbers",
    category: "Presentation",
    build: () => ({
      name: "Numbers Slide",
      width: 1920,
      height: 1080,
      background: "#064e3b",
      elements: [
        makeText({ text: "Our year in numbers", x: 120, y: 100, width: 1600, height: 110, fontFamily: "Poppins", fontSize: 88, fontStyle: "bold", fill: "#ecfdf5" }),
        ...[
          ["120K", "Visitors"],
          ["38%", "Growth"],
          ["4.9", "Rating"],
        ].flatMap(([n, l], i) => [
          makeShape("rect", { x: 120 + i * 590, y: 340, width: 540, height: 560, fill: "#065f46", cornerRadius: 40 }),
          makeText({ text: n, x: 120 + i * 590, y: 480, width: 540, height: 200, fontFamily: "Bebas Neue", fontSize: 240, fill: "#6ee7b7", align: "center" }),
          makeText({ text: l, x: 120 + i * 590, y: 730, width: 540, height: 60, fontFamily: "Inter", fontSize: 44, fill: "#d1fae5", align: "center" }),
        ]),
      ],
    }),
  },
  {
    key: "slide-thanks",
    title: "Slide: Thank You",
    category: "Presentation",
    build: () => ({
      name: "Thank You Slide",
      width: 1920,
      height: 1080,
      background: "#fde68a",
      elements: [
        makeShape("circle", { x: -200, y: 600, width: 800, height: 800, fill: "#fbbf24" }),
        makeShape("circle", { x: 1450, y: -200, width: 700, height: 700, fill: "#f59e0b" }),
        makeText({ text: "Thank you!", x: 160, y: 330, width: 1600, height: 250, fontFamily: "Poppins", fontSize: 230, fontStyle: "bold", fill: "#451a03", align: "center" }),
        makeText({ text: "Questions? Reach me at hello@example.com", x: 160, y: 650, width: 1600, height: 60, fontFamily: "Inter", fontSize: 46, fill: "#78350f", align: "center" }),
      ],
    }),
  },

  // ---------- Other popular formats ----------
  {
    key: "certificate",
    title: "Certificate",
    category: "Certificate",
    build: () => ({
      name: "Certificate",
      width: 1754,
      height: 1240,
      background: "#fffdf5",
      elements: [
        makeShape("rect", { x: 50, y: 50, width: 1654, height: 1140, fill: "transparent", stroke: "#b45309", strokeWidth: 10 }),
        makeShape("rect", { x: 80, y: 80, width: 1594, height: 1080, fill: "transparent", stroke: "#d97706", strokeWidth: 3 }),
        makeText({ text: "CERTIFICATE", x: 150, y: 190, width: 1454, height: 140, fontFamily: "Playfair Display", fontSize: 128, fontStyle: "bold", fill: "#78350f", align: "center", letterSpacing: 10 }),
        makeText({ text: "OF ACHIEVEMENT", x: 150, y: 350, width: 1454, height: 50, fontFamily: "Montserrat", fontSize: 40, fill: "#b45309", align: "center", letterSpacing: 14 }),
        makeText({ text: "This certificate is proudly presented to", x: 150, y: 490, width: 1454, height: 50, fontFamily: "Inter", fontSize: 36, fill: "#57534e", align: "center" }),
        makeText({ text: "Recipient Name", x: 150, y: 570, width: 1454, height: 140, fontFamily: "Great Vibes", fontSize: 130, fill: "#1c1917", align: "center" }),
        makeShape("rect", { x: 477, y: 730, width: 800, height: 3, fill: "#b45309" }),
        makeText({ text: "for outstanding effort, dedication and results.", x: 250, y: 770, width: 1254, height: 50, fontFamily: "Inter", fontSize: 36, fill: "#57534e", align: "center" }),
        makeShape("rect", { x: 250, y: 1000, width: 400, height: 3, fill: "#78350f" }),
        makeText({ text: "Date", x: 250, y: 1015, width: 400, height: 36, fontFamily: "Inter", fontSize: 28, fill: "#78350f", align: "center" }),
        makeShape("rect", { x: 1104, y: 1000, width: 400, height: 3, fill: "#78350f" }),
        makeText({ text: "Signature", x: 1104, y: 1015, width: 400, height: 36, fontFamily: "Inter", fontSize: 28, fill: "#78350f", align: "center" }),
        makeShape("circle", { x: 777, y: 930, width: 200, height: 200, fill: "#d97706" }),
        makeText({ text: "★", x: 777, y: 985, width: 200, height: 100, fontFamily: "Inter", fontSize: 90, fill: "#fffbeb", align: "center" }),
      ],
    }),
  },
  {
    key: "invite-party",
    title: "Party Invitation",
    category: "Instagram Post",
    build: () => ({
      name: "Invitation",
      width: 1080,
      height: 1350,
      background: "#2e1065",
      elements: [
        makeShape("circle", { x: -200, y: -200, width: 640, height: 640, fill: "#7c3aed" }),
        makeShape("circle", { x: 700, y: 1000, width: 600, height: 600, fill: "#db2777" }),
        makeText({ text: "YOU'RE INVITED", x: 90, y: 260, width: 900, height: 50, fontFamily: "Montserrat", fontSize: 40, fill: "#f0abfc", align: "center", letterSpacing: 10 }),
        makeText({ text: "Birthday\nParty", x: 90, y: 340, width: 900, height: 420, fontFamily: "Pacifico", fontSize: 170, fill: "#ffffff", align: "center", lineHeight: 1.15 }),
        makeText({ text: "Saturday, 20 December · 6 PM", x: 90, y: 840, width: 900, height: 56, fontFamily: "Poppins", fontSize: 44, fontStyle: "bold", fill: "#fde68a", align: "center" }),
        makeText({ text: "Your address here · RSVP 012 345 678", x: 90, y: 920, width: 900, height: 50, fontFamily: "Inter", fontSize: 34, fill: "#e9d5ff", align: "center" }),
      ],
    }),
  },
  {
    key: "fb-cover",
    title: "Facebook Cover",
    category: "Facebook Cover",
    build: () => ({
      name: "Facebook Cover",
      width: 1640,
      height: 624,
      background: "#0ea5e9",
      elements: [
        makeShape("circle", { x: 1150, y: -250, width: 800, height: 800, fill: "#0284c7" }),
        makeShape("circle", { x: 1350, y: 300, width: 500, height: 500, fill: "#38bdf8" }),
        makeText({ text: "Your page name", x: 100, y: 190, width: 1100, height: 120, fontFamily: "Poppins", fontSize: 108, fontStyle: "bold", fill: "#ffffff" }),
        makeText({ text: "A short line about what you do", x: 104, y: 330, width: 1100, height: 60, fontFamily: "Inter", fontSize: 46, fill: "#e0f2fe" }),
      ],
    }),
  },
  {
    key: "linkedin-banner",
    title: "LinkedIn Banner",
    category: "Banner",
    build: () => ({
      name: "LinkedIn Banner",
      width: 1584,
      height: 396,
      background: "#111827",
      elements: [
        makeShape("rect", { x: 0, y: 0, width: 24, height: 396, fill: "#34d399" }),
        makeText({ text: "Alex Morgan", x: 120, y: 105, width: 1000, height: 100, fontFamily: "Space Grotesk", fontSize: 90, fontStyle: "bold", fill: "#ffffff" }),
        makeText({ text: "Product designer · I make complex things simple", x: 124, y: 225, width: 1200, height: 50, fontFamily: "Inter", fontSize: 40, fill: "#6ee7b7" }),
      ],
    }),
  },
  {
    key: "resume",
    title: "Clean Resume",
    category: "Resume",
    build: () => ({
      name: "Resume",
      width: 1240,
      height: 1754,
      background: "#ffffff",
      elements: [
        makeShape("rect", { x: 0, y: 0, width: 400, height: 1754, fill: "#1f2937" }),
        makeShape("circle", { x: 100, y: 100, width: 200, height: 200, fill: "#4b5563" }),
        makeText({ text: "CONTACT", x: 50, y: 380, width: 300, height: 34, fontFamily: "Montserrat", fontSize: 26, fontStyle: "bold", fill: "#fbbf24", letterSpacing: 4 }),
        makeText({ text: "+1 555 010 0000\nalex@example.com\nCity, Country", x: 50, y: 430, width: 310, height: 160, fontFamily: "Inter", fontSize: 25, fill: "#e5e7eb", lineHeight: 1.6 }),
        makeText({ text: "SKILLS", x: 50, y: 660, width: 300, height: 34, fontFamily: "Montserrat", fontSize: 26, fontStyle: "bold", fill: "#fbbf24", letterSpacing: 4 }),
        makeText({ text: "Design\nResearch\nPrototyping\nTeamwork", x: 50, y: 710, width: 310, height: 220, fontFamily: "Inter", fontSize: 25, fill: "#e5e7eb", lineHeight: 1.7 }),
        makeText({ text: "Alex Morgan", x: 460, y: 110, width: 720, height: 90, fontFamily: "Playfair Display", fontSize: 76, fontStyle: "bold", fill: "#111827" }),
        makeText({ text: "Product Designer", x: 462, y: 210, width: 720, height: 44, fontFamily: "Inter", fontSize: 34, fill: "#b45309" }),
        makeText({ text: "PROFILE", x: 460, y: 340, width: 720, height: 34, fontFamily: "Montserrat", fontSize: 26, fontStyle: "bold", fill: "#111827", letterSpacing: 4 }),
        makeShape("rect", { x: 460, y: 384, width: 720, height: 3, fill: "#e5e7eb" }),
        makeText({ text: "A short paragraph about who you are, what you do best, and what you are looking for next.", x: 460, y: 410, width: 720, height: 140, fontFamily: "Inter", fontSize: 27, fill: "#4b5563", lineHeight: 1.55 }),
        makeText({ text: "EXPERIENCE", x: 460, y: 620, width: 720, height: 34, fontFamily: "Montserrat", fontSize: 26, fontStyle: "bold", fill: "#111827", letterSpacing: 4 }),
        makeShape("rect", { x: 460, y: 664, width: 720, height: 3, fill: "#e5e7eb" }),
        makeText({ text: "Senior Designer · Company\n2022 – Now", x: 460, y: 695, width: 720, height: 90, fontFamily: "Inter", fontSize: 30, fontStyle: "bold", fill: "#111827", lineHeight: 1.4 }),
        makeText({ text: "What you did and the result it had.", x: 460, y: 800, width: 720, height: 60, fontFamily: "Inter", fontSize: 26, fill: "#4b5563" }),
        makeText({ text: "Designer · Studio\n2019 – 2022", x: 460, y: 900, width: 720, height: 90, fontFamily: "Inter", fontSize: 30, fontStyle: "bold", fill: "#111827", lineHeight: 1.4 }),
        makeText({ text: "What you did and the result it had.", x: 460, y: 1005, width: 720, height: 60, fontFamily: "Inter", fontSize: 26, fill: "#4b5563" }),
        makeText({ text: "EDUCATION", x: 460, y: 1180, width: 720, height: 34, fontFamily: "Montserrat", fontSize: 26, fontStyle: "bold", fill: "#111827", letterSpacing: 4 }),
        makeShape("rect", { x: 460, y: 1224, width: 720, height: 3, fill: "#e5e7eb" }),
        makeText({ text: "Bachelor of Design · University\n2015 – 2019", x: 460, y: 1255, width: 720, height: 90, fontFamily: "Inter", fontSize: 30, fontStyle: "bold", fill: "#111827", lineHeight: 1.4 }),
      ],
    }),
  },
  {
    key: "menu",
    title: "Cafe Menu",
    category: "Poster",
    build: () => ({
      name: "Menu",
      width: 1240,
      height: 1754,
      background: "#fef3c7",
      elements: [
        makeShape("rect", { x: 60, y: 60, width: 1120, height: 1634, fill: "transparent", stroke: "#78350f", strokeWidth: 6 }),
        makeText({ text: "CAFE MENU", x: 100, y: 150, width: 1040, height: 130, fontFamily: "Playfair Display", fontSize: 120, fontStyle: "bold", fill: "#78350f", align: "center" }),
        makeText({ text: "fresh · warm · made daily", x: 100, y: 290, width: 1040, height: 44, fontFamily: "Inter", fontSize: 34, fill: "#92400e", align: "center", letterSpacing: 6 }),
        ...[
          ["Espresso", "2.50"],
          ["Latte", "3.50"],
          ["Iced coffee", "3.00"],
          ["Matcha latte", "4.00"],
          ["Croissant", "2.80"],
          ["Cheesecake", "4.50"],
          ["Avocado toast", "5.50"],
        ].flatMap(([n, p], i) => [
          makeText({ text: n, x: 170, y: 440 + i * 150, width: 700, height: 60, fontFamily: "Poppins", fontSize: 52, fill: "#451a03" }),
          makeText({ text: "$" + p, x: 870, y: 440 + i * 150, width: 200, height: 60, fontFamily: "Poppins", fontSize: 52, fontStyle: "bold", fill: "#b45309", align: "right" }),
          makeShape("rect", { x: 170, y: 520 + i * 150, width: 900, height: 2, fill: "#d6b370" }),
        ]),
      ],
    }),
  },
  {
    key: "welcome-khmer",
    title: "Welcome Sign (Khmer)",
    category: "Poster",
    build: () => ({
      name: "Welcome Sign",
      width: 1240,
      height: 1754,
      background: "#7f1d1d",
      elements: [
        makeShape("rect", { x: 60, y: 60, width: 1120, height: 1634, fill: "transparent", stroke: "#fbbf24", strokeWidth: 8 }),
        makeShape("circle", { x: 420, y: 330, width: 400, height: 400, fill: "#fbbf24" }),
        makeText({ text: "សូមស្វាគមន៍", x: 100, y: 860, width: 1040, height: 220, fontFamily: "Moul", fontSize: 130, fill: "#fef3c7", align: "center" }),
        makeText({ text: "WELCOME", x: 100, y: 1120, width: 1040, height: 120, fontFamily: "Playfair Display", fontSize: 110, fontStyle: "bold", fill: "#fbbf24", align: "center", letterSpacing: 12 }),
        makeText({ text: "Thank you for being with us today", x: 100, y: 1300, width: 1040, height: 50, fontFamily: "Inter", fontSize: 38, fill: "#fecaca", align: "center" }),
      ],
    }),
  },
];
