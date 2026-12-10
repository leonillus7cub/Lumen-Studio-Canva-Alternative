/** "Magnet" snapping: pull a box's edges and centre onto the page and onto other elements. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** How close (screen px) an edge has to get before it sticks. */
export const SNAP = 10;

/** Vertical (xs) and horizontal (ys) lines to stick to. Page lines come first so they win ties. */
export function snapLines(others: Box[], pw: number, ph: number) {
  return {
    xs: [0, pw / 2, pw, ...others.flatMap((b) => [b.x, b.x + b.width / 2, b.x + b.width])],
    ys: [0, ph / 2, ph, ...others.flatMap((b) => [b.y, b.y + b.height / 2, b.y + b.height])],
  };
}

/** The smallest move that puts one of `edges` on one of `lines`, if any is within reach. */
export function nearest(edges: number[], lines: number[], threshold: number) {
  let delta = 0;
  let line: number | null = null;
  let best = threshold;
  for (const l of lines)
    for (const e of edges)
      if (Math.abs(l - e) < best) {
        best = Math.abs(l - e);
        delta = l - e;
        line = l;
      }
  return { delta, line };
}

export function snapBox(box: Box, lines: { xs: number[]; ys: number[] }, threshold: number) {
  const x = nearest([box.x, box.x + box.width / 2, box.x + box.width], lines.xs, threshold);
  const y = nearest([box.y, box.y + box.height / 2, box.y + box.height], lines.ys, threshold);
  return { dx: x.delta, dy: y.delta, v: x.line, h: y.line };
}
