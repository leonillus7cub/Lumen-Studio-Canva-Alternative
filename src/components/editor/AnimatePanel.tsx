"use client";
import { useState } from "react";
import { Play, Sparkles, X } from "lucide-react";
import { ADDON_ANIMS, GENERAL_ANIMS, PAGE_STYLES, TEXT_ANIMS, cancelPreview, isLoopAnim, previewElementAnimation } from "@/lib/animate";
import { useActivePage, useEditor } from "@/lib/store";
import type { Animation, AnimationType, DesignElement } from "@/lib/types";
import { previewAnimation } from "./ElementEditors";

const P = "#7c5cff";
const L = "#c9b8ff";

/** Small picture of what each animation does: a photo block and "ABC" with motion hints. */
function Icon({ type }: { type: AnimationType }) {
  const img = (x = 22, y = 8, o = 1, extra?: React.ReactNode) => (
    <g opacity={o}>
      <rect x={x} y={y} width={22} height={18} rx={3} fill={P} />
      <circle cx={x + 7} cy={y + 6} r={2.2} fill="#fff" opacity={0.8} />
      {extra}
    </g>
  );
  const abc = (x = 32, y = 46, o = 1, extra?: React.ReactNode) => (
    <text x={x} y={y} textAnchor="middle" fontSize={15} fontWeight={700} fill={P} opacity={o} fontFamily="sans-serif" {...(extra as object)}>ABC</text>
  );
  const arrow = (d: "up" | "right" | "down") =>
    d === "up" ? <path d="M54 22V10m-4 4 4-4 4 4" stroke={P} strokeWidth={2} fill="none" strokeLinecap="round" /> :
    d === "right" ? <path d="M42 56h16m-4-4 4 4-4 4" stroke={P} strokeWidth={2} fill="none" strokeLinecap="round" /> :
    <path d="M54 10v12m-4-4 4 4 4-4" stroke={P} strokeWidth={2} fill="none" strokeLinecap="round" />;
  const rings = (
    <g fill="none" stroke={P} strokeWidth={1.6} strokeLinecap="round">
      <path d="M12 38q-4 6 0 12M7 36q-7 8 0 16" />
      <path d="M52 38q4 6 0 12M57 36q7 8 0 16" />
    </g>
  );
  const corners = (
    <g stroke={P} strokeWidth={1.8} fill="none" strokeLinecap="round">
      <path d="M8 8l6 6M8 8h5M8 8v5M56 8l-6 6M56 8h-5M56 8v5M8 56l6-6M8 56h5M8 56v-5M56 56l-6-6M56 56h-5M56 56v-5" />
    </g>
  );
  const line = <line x1={32} y1={4} x2={32} y2={60} stroke={P} strokeWidth={1.8} />;
  let body: React.ReactNode;
  switch (type) {
    case "rise": case "ascend": case "drop": body = <>{img()}{abc()}{arrow(type === "drop" ? "down" : "up")}</>; break;
    case "pan": case "drift": case "tectonic": case "skate": case "shift":
      body = <>{img(14, 8, 0.25)}{img(18, 8, 0.5)}{img(22, 8)}{abc(26, 46, 0.5)}{arrow("right")}</>; break;
    case "fade": body = <>{img()}<rect x={22} y={26} width={22} height={6} fill="#fff" opacity={0.5} />{abc(32, 46, 0.5)}</>; break;
    case "blur": case "clarify": case "succession": body = <g style={{ filter: "blur(2px)" }}>{img(20, 12)}{abc(32, 50)}</g>; break;
    case "wipe": case "block": case "typewriter": body = <>{img(22, 8, 0.4)}{abc(32, 46, 0.4)}<rect x={32} y={6} width={14} height={56} fill="#fff" opacity={0.0} />{line}</>; break;
    case "pop": case "burst": case "stomp": case "breathe": case "neon": body = <>{img()}{abc()}{type === "pop" || type === "burst" ? rings : corners}</>; break;
    case "tumble": case "scrapbook": body = <><g transform="rotate(-18 32 18)">{img(22, 8, 0.4)}</g><g transform="rotate(10 32 18)">{img(22, 8, 0.7)}</g>{img()}{abc()}</>; break;
    case "baseline": case "roll": body = <>{img(22, 8, 0.4)}{img(22, 12)}{abc(32, 46, 0.6)}<line x1={8} y1={52} x2={56} y2={52} stroke={P} strokeWidth={1.6} /></>; break;
    case "bounce": body = <>{img(22, 8, 0.4)}{abc()}<path d="M14 26q6-12 12 0M26 26q4-8 8 0" stroke={P} fill="none" strokeWidth={1.6} /></>; break;
    case "merge": case "spread": body = <>{img()}<text x={32} y={44} textAnchor="middle" fontSize={11} fontWeight={700} fill={P}>A B C</text>{arrow("right")}</>; break;
    case "rotate": body = <><circle cx={32} cy={32} r={13} fill={P} /><path d="M12 22a22 22 0 0 1 18-14M52 42a22 22 0 0 1-18 14" stroke={P} fill="none" strokeWidth={2} strokeLinecap="round" /></>; break;
    case "flicker": body = <><circle cx={32} cy={32} r={14} fill={L} /><path d="M32 18a14 14 0 0 1 0 28z" fill={P} /></>; break;
    case "pulse": body = <><circle cx={32} cy={32} r={8} fill={P} /><circle cx={32} cy={32} r={14} fill="none" stroke={P} strokeWidth={2} /><circle cx={32} cy={32} r={20} fill="none" stroke={L} strokeWidth={2} /></>; break;
    case "wiggle": body = <><circle cx={32} cy={32} r={12} fill={P} /><path d="M10 48q3-3 6 0M48 14q3-3 6 0" stroke={P} fill="none" strokeWidth={2} /></>; break;
    default: body = <>{img()}{abc()}</>;
  }
  return <svg viewBox="0 0 64 64" className="h-14 w-14">{body}</svg>;
}

function Tile({ type, label, active, onClick, onEnter, onLeave }: { type: AnimationType; label: string; active?: boolean; onClick: () => void; onEnter: () => void; onLeave: () => void }) {
  return (
    <button onClick={onClick} onMouseEnter={onEnter} onMouseLeave={onLeave} className="group flex flex-col items-center gap-1">
      <span className={`flex h-[76px] w-full items-center justify-center rounded-lg border transition ${active ? "border-[#7c5cff] bg-[#f1edff]" : "border-[#e7e5ef] group-hover:border-[#7c5cff]/60 group-hover:bg-[#faf9ff]"}`}>
        <Icon type={type} />
      </span>
      <span className={`text-[11px] ${active ? "font-semibold text-[#5b3ff0]" : "text-[#4a4662]"}`}>{label}</span>
    </button>
  );
}

const Heading = ({ children }: { children: React.ReactNode }) => <p className="mb-2 mt-5 text-[13px] font-semibold text-[#2b2840]">{children}</p>;
const Grid = ({ children }: { children: React.ReactNode }) => <div className="grid grid-cols-3 gap-2">{children}</div>;

export default function AnimatePanel({ onClose }: { onClose: () => void }) {
  const page = useActivePage();
  const ids = useEditor((s) => s.selectedIds);
  const design = useEditor((s) => s.design);
  const [tab, setTab] = useState<"element" | "page">("element");
  const els: DesignElement[] = page ? page.elements.filter((e) => ids.includes(e.id)) : [];
  const allEls = page?.elements.filter((e) => !e.hidden) ?? [];
  const cur = els[0]?.anim;
  const hasText = els.some((e) => e.type === "text");
  const st = useEditor.getState();
  const pageId = page?.id ?? "";

  const prev = (list: DesignElement[], type: AnimationType, duration = 0.8) =>
    list.forEach((e) => previewElementAnimation(pageId, e.id, type, duration, design?.width, design?.height));
  const stop = (list: DesignElement[]) => list.forEach((e) => cancelPreview(e.id));

  const setOn = (list: DesignElement[], type: AnimationType | null, stagger = 0) => {
    list.forEach((e, i) => {
      const anim: Animation | undefined = type ? { type, duration: e.anim?.duration ?? 0.8, delay: stagger ? i * stagger : e.anim?.delay ?? 0 } : undefined;
      st.updateElement(e.id, { anim } as Partial<DesignElement>, i === 0);
    });
    if (type) setTimeout(() => prev(list, type), 40);
  };
  const patch = (p: Partial<Animation>, commit = false) => cur && els.forEach((e) => e.anim && st.updateElement(e.id, { anim: { ...e.anim, ...p } } as Partial<DesignElement>, commit));

  const magic = () => {
    const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
    allEls.forEach((e, i) => {
      const type = e.type === "text" ? pick(TEXT_ANIMS).type : pick(GENERAL_ANIMS).type;
      st.updateElement(e.id, { anim: { type, duration: 0.8, delay: i * 0.2 } } as Partial<DesignElement>, i === 0);
    });
    setTimeout(previewAnimation, 60);
  };

  const tile = (list: DesignElement[], a: { type: AnimationType; label: string }, active: (t: AnimationType) => boolean, stagger = 0) => (
    <Tile key={a.type} type={a.type} label={a.label} active={active(a.type)} onClick={() => setOn(list, a.type, stagger)} onEnter={() => prev(list, a.type, cur?.duration ?? 0.8)} onLeave={() => stop(list)} />
  );
  const noEls = !els.length;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-[15px] font-semibold text-[#2b2840]">Animate</h3>
        <button onClick={onClose} title="Close" className="rounded-md p-1 text-[#4a4662] hover:bg-[#f4f3f8]"><X size={18} /></button>
      </div>
      <div className="mb-1 grid grid-cols-2 border-b border-[#e7e5ef]">
        {(["element", "page"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`-mb-px border-b-2 py-2 text-sm font-medium ${tab === t ? "border-[#7c5cff] text-[#2b2840]" : "border-transparent text-[#6b6785]"}`}>
            {t === "page" ? "Page" : hasText ? "Text" : "Element"}
          </button>
        ))}
      </div>

      {tab === "page" ? (
        <>
          <Heading>Animate entire design</Heading>
          <button onClick={magic} className="flex w-full items-center gap-3 rounded-xl border border-[#e7e5ef] p-2 text-left hover:border-[#7c5cff]">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#7c5cff] to-[#c04bff] text-white"><Sparkles size={26} /></span>
            <span>
              <span className="block text-sm font-semibold text-[#2b2840]">Magic Animate <span className="ml-1 rounded-full bg-[#7c5cff] px-1.5 py-0.5 text-[10px] text-white">New</span></span>
              <span className="text-xs text-[#6b6785]">Instantly animate everything on this page with a mix of styles.</span>
            </span>
          </button>
          <Heading>Featured</Heading>
          <Grid>
            {PAGE_STYLES.map((a) => (
              <Tile key={a.key} type={a.type} label={a.label} onClick={() => { setOn(allEls, a.type, 0.15); setTimeout(previewAnimation, 80); }} onEnter={() => prev(allEls, a.type)} onLeave={() => stop(allEls)} />
            ))}
          </Grid>
          <Heading>General</Heading>
          <Grid>{GENERAL_ANIMS.map((a) => (
            <Tile key={a.type} type={a.type} label={a.label} onClick={() => setOn(allEls, a.type, 0.15)} onEnter={() => prev(allEls, a.type)} onLeave={() => stop(allEls)} />
          ))}</Grid>
          <button onClick={() => setOn(allEls, null)} className="mt-4 w-full rounded-md border border-[#e7e5ef] py-1.5 text-xs font-medium hover:border-red-400 hover:text-red-600">Remove all animations on this page</button>
          <button onClick={previewAnimation} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md border border-[#e7e5ef] py-1.5 text-xs font-medium hover:border-[#7c5cff]"><Play size={13} /> Preview page</button>
        </>
      ) : noEls ? (
        <p className="mt-4 text-sm text-[#6b6785]">Select something on the page to animate it, or use the Page tab to animate everything at once.</p>
      ) : (
        <>
          <button onClick={() => setOn(els, null)} className={`mt-3 w-full rounded-md border py-1.5 text-xs font-medium ${!cur ? "border-[#7c5cff] bg-[#f1edff] text-[#5b3ff0]" : "border-[#e7e5ef] hover:border-[#7c5cff]"}`}>No animation</button>
          {hasText && (
            <>
              <Heading>Suggested for text</Heading>
              <Grid>{TEXT_ANIMS.map((a) => tile(els, a, (t) => cur?.type === t))}</Grid>
            </>
          )}
          <Heading>General</Heading>
          <Grid>{GENERAL_ANIMS.map((a) => tile(els, a, (t) => cur?.type === t))}</Grid>
          <Heading>Add-on effects</Heading>
          <Grid>{ADDON_ANIMS.map((a) => tile(els, a, (t) => cur?.type === t))}</Grid>
          {cur && (
            <div className="mt-5 border-t border-[#e7e5ef] pt-3">
              {!isLoopAnim(cur.type) && (
                <>
                  <p className="mb-1 text-xs font-semibold text-[#4a4662]">Duration · {cur.duration.toFixed(1)} s</p>
                  <input type="range" min={0.2} max={3} step={0.1} value={cur.duration} onMouseDown={() => st.checkpoint()} onChange={(e) => patch({ duration: Number(e.target.value) })} onMouseUp={() => prev(els, cur.type, cur.duration)} className="w-full accent-[#7c5cff]" />
                </>
              )}
              <p className="mb-1 mt-3 text-xs font-semibold text-[#4a4662]">Start after · {cur.delay.toFixed(1)} s</p>
              <input type="range" min={0} max={5} step={0.1} value={cur.delay} onMouseDown={() => st.checkpoint()} onChange={(e) => patch({ delay: Number(e.target.value) })} className="w-full accent-[#7c5cff]" />
              <button onClick={previewAnimation} className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-md border border-[#e7e5ef] py-1.5 text-xs font-medium hover:border-[#7c5cff]"><Play size={13} /> Preview page</button>
              <p className="mt-2 text-[11px] text-[#8a86a0]">Plays in Present mode and in video downloads.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
