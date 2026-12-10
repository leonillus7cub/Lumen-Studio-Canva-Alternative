import { makeShape, makeText } from "./elements";
import { MORE_TEMPLATES } from "./templatesMore";
import { PLUS_TEMPLATES } from "./templatesPlus";
import type { DesignElement } from "./types";

export interface TemplateData {
  name: string;
  width: number;
  height: number;
  background: string;
  elements: DesignElement[];
}

export interface Template {
  key: string;
  title: string;
  category: string;
  build: () => TemplateData;
}

export const TEMPLATES: Template[] = [
  {
    key: "sale-post",
    title: "Weekend Sale",
    category: "Instagram Post",
    build: () => ({
      name: "Weekend Sale",
      width: 1080,
      height: 1080,
      background: "#fff4e6",
      elements: [
        makeShape("circle", { x: 620, y: -120, width: 620, height: 620, fill: "#ff7a59" }),
        makeShape("circle", { x: -160, y: 760, width: 420, height: 420, fill: "#ffd166" }),
        makeText({ text: "WEEKEND", x: 90, y: 300, width: 900, height: 140, fontFamily: "Bebas Neue", fontSize: 150, fill: "#1d1b33" }),
        makeText({ text: "SALE", x: 90, y: 430, width: 900, height: 260, fontFamily: "Bebas Neue", fontSize: 280, fill: "#ff5a36" }),
        makeText({ text: "Up to 50% off everything in store", x: 96, y: 720, width: 800, height: 60, fontFamily: "Poppins", fontSize: 42, fill: "#1d1b33" }),
        makeShape("rect", { x: 96, y: 820, width: 340, height: 90, fill: "#1d1b33", cornerRadius: 45 }),
        makeText({ text: "Shop now", x: 96, y: 842, width: 340, height: 50, fontFamily: "Poppins", fontSize: 38, fontStyle: "bold", fill: "#ffffff", align: "center" }),
      ],
    }),
  },
  {
    key: "quote-post",
    title: "Calm Quote",
    category: "Instagram Post",
    build: () => ({
      name: "Quote",
      width: 1080,
      height: 1080,
      background: "#1e3a34",
      elements: [
        makeShape("rect", { x: 60, y: 60, width: 960, height: 960, fill: "transparent", stroke: "#cfe8d5", strokeWidth: 4 }),
        makeText({ text: "“", x: 90, y: 120, width: 300, height: 260, fontFamily: "Playfair Display", fontSize: 320, fill: "#9fd3b0" }),
        makeText({ text: "Small steps every day add up to big change.", x: 140, y: 380, width: 800, height: 300, fontFamily: "Playfair Display", fontSize: 76, fill: "#f4faf5", align: "center", lineHeight: 1.25 }),
        makeText({ text: "— Your Name", x: 140, y: 800, width: 800, height: 50, fontFamily: "Montserrat", fontSize: 36, fill: "#9fd3b0", align: "center", letterSpacing: 4 }),
      ],
    }),
  },
  {
    key: "yt-thumb",
    title: "Bold Thumbnail",
    category: "YouTube Thumbnail",
    build: () => ({
      name: "YouTube Thumbnail",
      width: 1280,
      height: 720,
      background: "#111827",
      elements: [
        makeShape("rect", { x: 0, y: 0, width: 560, height: 720, fill: "#facc15" }),
        makeShape("triangle", { x: 470, y: 0, width: 260, height: 720, fill: "#facc15", rotation: 0 }),
        makeText({ text: "10 TIPS", x: 50, y: 170, width: 600, height: 200, fontFamily: "Bebas Neue", fontSize: 200, fill: "#111827" }),
        makeText({ text: "you wish you knew sooner", x: 56, y: 390, width: 520, height: 140, fontFamily: "Poppins", fontSize: 56, fontStyle: "bold", fill: "#111827", lineHeight: 1.1 }),
        makeShape("star", { x: 900, y: 220, width: 280, height: 280, fill: "#ef4444" }),
        makeText({ text: "NEW", x: 900, y: 330, width: 280, height: 70, fontFamily: "Bebas Neue", fontSize: 72, fill: "#ffffff", align: "center" }),
      ],
    }),
  },
  {
    key: "pitch-slide",
    title: "Pitch Title Slide",
    category: "Presentation",
    build: () => ({
      name: "Presentation",
      width: 1920,
      height: 1080,
      background: "#f8fafc",
      elements: [
        makeShape("rect", { x: 0, y: 0, width: 24, height: 1080, fill: "#4f46e5" }),
        makeShape("circle", { x: 1300, y: 200, width: 700, height: 700, fill: "#e0e7ff" }),
        makeShape("circle", { x: 1450, y: 350, width: 400, height: 400, fill: "#4f46e5" }),
        makeText({ text: "Project Aurora", x: 160, y: 340, width: 1100, height: 160, fontFamily: "Space Grotesk", fontSize: 140, fontStyle: "bold", fill: "#0f172a" }),
        makeText({ text: "Quarterly review · 2026", x: 166, y: 530, width: 1000, height: 70, fontFamily: "Inter", fontSize: 52, fill: "#475569" }),
        makeShape("line", { x: 166, y: 660, width: 220, height: 0, stroke: "#4f46e5", strokeWidth: 10 }),
      ],
    }),
  },
  {
    key: "event-poster",
    title: "Music Night Poster",
    category: "Poster",
    build: () => ({
      name: "Event Poster",
      width: 1240,
      height: 1754,
      background: "#2b1055",
      elements: [
        makeShape("circle", { x: 270, y: 200, width: 700, height: 700, fill: "#ff6ec7" }),
        makeShape("circle", { x: 370, y: 300, width: 500, height: 500, fill: "#ffb86b" }),
        makeShape("rect", { x: 0, y: 760, width: 1240, height: 994, fill: "#2b1055" }),
        makeText({ text: "MUSIC NIGHT", x: 80, y: 900, width: 1080, height: 240, fontFamily: "Bebas Neue", fontSize: 230, fill: "#ffffff", align: "center" }),
        makeText({ text: "Live bands · Food trucks · Good vibes", x: 80, y: 1150, width: 1080, height: 70, fontFamily: "Montserrat", fontSize: 48, fill: "#ffb86b", align: "center" }),
        makeText({ text: "SAT 12 DEC · 7 PM\nCity Park Stage", x: 80, y: 1360, width: 1080, height: 200, fontFamily: "Montserrat", fontSize: 64, fontStyle: "bold", fill: "#ffffff", align: "center", lineHeight: 1.4 }),
      ],
    }),
  },
  {
    key: "biz-card",
    title: "Minimal Business Card",
    category: "Business Card",
    build: () => ({
      name: "Business Card",
      width: 1050,
      height: 600,
      background: "#ffffff",
      elements: [
        makeShape("rect", { x: 700, y: 0, width: 350, height: 600, fill: "#0f766e" }),
        makeText({ text: "Alex Morgan", x: 70, y: 170, width: 600, height: 90, fontFamily: "Playfair Display", fontSize: 72, fill: "#0f172a" }),
        makeText({ text: "Product Designer", x: 72, y: 265, width: 600, height: 50, fontFamily: "Inter", fontSize: 34, fill: "#0f766e" }),
        makeText({ text: "alex@example.com\n+1 555 010 0000", x: 72, y: 380, width: 600, height: 100, fontFamily: "Inter", fontSize: 28, fill: "#475569", lineHeight: 1.5 }),
        makeText({ text: "AM", x: 700, y: 240, width: 350, height: 120, fontFamily: "Space Grotesk", fontSize: 110, fontStyle: "bold", fill: "#ffffff", align: "center" }),
      ],
    }),
  },
  {
    key: "story-promo",
    title: "Story Promo",
    category: "Instagram Story",
    build: () => ({
      name: "Story",
      width: 1080,
      height: 1920,
      background: "#ecfeff",
      elements: [
        makeShape("rect", { x: 80, y: 260, width: 920, height: 1100, fill: "#06b6d4", cornerRadius: 60 }),
        makeText({ text: "NEW\nDROP", x: 140, y: 400, width: 800, height: 500, fontFamily: "Bebas Neue", fontSize: 260, fill: "#ffffff", lineHeight: 0.95 }),
        makeText({ text: "Swipe up to see the collection", x: 140, y: 1150, width: 800, height: 60, fontFamily: "Poppins", fontSize: 44, fill: "#ecfeff" }),
        makeShape("arrow", { x: 540, y: 1740, width: 180, height: 0, stroke: "#0e7490", strokeWidth: 14, rotation: -90 }),
      ],
    }),
  },
  ...MORE_TEMPLATES,
  ...PLUS_TEMPLATES,
];
