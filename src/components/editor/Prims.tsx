"use client";
import { Path, Text } from "react-konva";
import type { Prim } from "@/lib/prims";

/** Draw primitives on the Konva canvas. */
export function KonvaPrims({ prims }: { prims: Prim[] }) {
  return (
    <>
      {prims.map((p, i) =>
        p.t === "path" ? (
          <Path
            key={i}
            data={p.d}
            fill={p.fill && p.fill !== "none" ? p.fill : undefined}
            stroke={p.stroke}
            strokeWidth={p.sw ?? 0}
            opacity={p.opacity ?? 1}
            fillRule={p.rule ?? "evenodd"}
            lineCap={p.cap ?? "round"}
            lineJoin="round"
            shadowEnabled={!!p.shadow}
            shadowColor="rgba(15,23,42,0.28)"
            shadowBlur={p.shadow ? 16 : 0}
            shadowOffsetY={p.shadow ? 5 : 0}
            listening={false}
            perfectDrawEnabled={false}
          />
        ) : (
          <Text
            key={i}
            x={p.x}
            y={p.y}
            width={Math.max(1, p.w)}
            text={p.text}
            fontSize={p.size}
            fontFamily={p.family}
            fontStyle={p.bold ? "bold" : "normal"}
            fill={p.fill}
            align={p.align}
            height={p.h}
            verticalAlign={p.h ? "middle" : "top"}
            wrap={p.h ? "word" : "none"}
            ellipsis
            listening={false}
          />
        )
      )}
    </>
  );
}

/** Same primitives as SVG, for thumbnails and previews. */
export function SvgPrims({ prims }: { prims: Prim[] }) {
  return (
    <>
      {prims.map((p, i) =>
        p.t === "path" ? (
          <path
            key={i}
            d={p.d}
            fill={p.fill ?? "none"}
            stroke={p.stroke}
            strokeWidth={p.sw}
            opacity={p.opacity}
            fillRule={p.rule ?? "evenodd"}
            strokeLinecap={p.cap ?? "round"}
            strokeLinejoin="round"
          />
        ) : (
          <text
            key={i}
            x={p.align === "center" ? p.x + p.w / 2 : p.align === "right" ? p.x + p.w : p.x}
            y={p.h ? p.y + p.h / 2 + p.size * 0.35 : p.y + p.size * 0.85}
            fontSize={p.size}
            fontFamily={p.family}
            fontWeight={p.bold ? 700 : 400}
            fill={p.fill}
            textAnchor={p.align === "center" ? "middle" : p.align === "right" ? "end" : "start"}
          >
            {p.text}
          </text>
        )
      )}
    </>
  );
}
