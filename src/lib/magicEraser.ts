"use client";

/**
 * Magic eraser engine. Works on a canvas + a mask (alpha > 127 = "erase here").
 * Only masked pixels are ever changed, so the area around them stays exactly as it was.
 */

/** Grow the mask by `r` pixels (also catches the soft halo around what was painted). */
export function dilate(mask: Uint8Array, W: number, H: number, r: number): Uint8Array {
  if (r <= 0) return mask;
  let cur = mask;
  for (let it = 0; it < r; it++) {
    const next = new Uint8Array(cur);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const p = y * W + x;
        if (cur[p]) continue;
        if ((x > 0 && cur[p - 1]) || (x < W - 1 && cur[p + 1]) || (y > 0 && cur[p - W]) || (y < H - 1 && cur[p + W])) next[p] = 1;
      }
    cur = next;
  }
  return cur;
}

const tick = () => new Promise<void>((r) => setTimeout(r, 0));

interface Level { w: number; h: number; img: Float32Array; hole: Uint8Array } // img: RGBA floats

const downLevel = (l: Level): Level => {
  const w = Math.max(1, l.w >> 1), h = Math.max(1, l.h >> 1);
  const img = new Float32Array(w * h * 4);
  const hole = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let n = 0, nAll = 0, anyHole = 0;
      const acc = [0, 0, 0, 0], accAll = [0, 0, 0, 0];
      for (let dy = 0; dy < 2; dy++)
        for (let dx = 0; dx < 2; dx++) {
          const sx = Math.min(l.w - 1, x * 2 + dx), sy = Math.min(l.h - 1, y * 2 + dy);
          const p = sy * l.w + sx;
          nAll++;
          for (let c = 0; c < 4; c++) accAll[c] += l.img[p * 4 + c];
          if (l.hole[p]) anyHole = 1;
          else { n++; for (let c = 0; c < 4; c++) acc[c] += l.img[p * 4 + c]; }
        }
      const o = y * w + x;
      hole[o] = anyHole;
      for (let c = 0; c < 4; c++) img[o * 4 + c] = n ? acc[c] / n : accAll[c] / nAll;
    }
  return { w, h, img, hole };
};

/** Fill the hole from its borders by repeated neighbour averaging (a rough first guess). */
function diffuse(l: Level) {
  const { w, h, img } = l;
  const known = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) known[i] = l.hole[i] ? 0 : 1;
  let frontier: number[] = [];
  const grow = () => {
    const next: number[] = [];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        if (known[p]) continue;
        let n = 0;
        const a = [0, 0, 0, 0];
        for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1])
          if (q >= 0 && known[q]) { n++; for (let c = 0; c < 4; c++) a[c] += img[q * 4 + c]; }
        if (n) { for (let c = 0; c < 4; c++) img[p * 4 + c] = a[c] / n; next.push(p); }
      }
    for (const p of next) known[p] = 1;
    return next.length;
  };
  frontier = [];
  while (grow()) { /* peel inwards */ }
  void frontier;
}

/**
 * Remove an object: every marked pixel is rebuilt from the picture around it.
 * Multi-scale patch synthesis (PatchMatch): the hole is first filled roughly at low resolution, then each
 * finer pass replaces every patch with its best-matching patch from outside the hole, so textures,
 * edges and lines continue across it. Only the marked area (plus a hair of edge) is ever changed.
 */
export type FillStyle = "auto" | "smooth" | "texture";

/** Solve a small linear system (Gaussian elimination, partial pivoting). */
function solveLinear(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let piv = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[piv][i])) piv = r;
    if (Math.abs(M[piv][i]) < 1e-9) return null;
    [M[i], M[piv]] = [M[piv], M[i]];
    for (let r = i + 1; r < n; r++) {
      const f = M[r][i] / M[i][i];
      for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c];
    }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let v = M[i][n];
    for (let c = i + 1; c < n; c++) v -= M[i][c] * x[c];
    x[i] = v / M[i][i];
  }
  return x;
}

/**
 * Smooth fill for flat colours and gradients.
 *  1. Fit the background's colour surface (a gentle quadratic per channel) to the picture around the hole,
 *     ignoring outliers: leftover text edges, glows and neighbouring objects can't pull the colour off.
 *  2. Outlier pixels hugging the marked area (halos, anti-aliased text edges) are removed along with it.
 *  3. What the surface misses at the border is blended inward, and matching noise is added back.
 */
async function smoothFill(canvas: HTMLCanvasElement, maskIn: Uint8Array, onProgress?: (p: number) => void, strict = false): Promise<boolean> {
  const W = canvas.width, H = canvas.height;
  const ctx = canvas.getContext("2d")!;
  const mask = dilate(maskIn, W, H, 3);
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (mask[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < x0) return true;
  const BAND = 30;
  const pad = BAND + 6;
  const rx0 = Math.max(0, x0 - pad), ry0 = Math.max(0, y0 - pad), rx1 = Math.min(W - 1, x1 + pad), ry1 = Math.min(H - 1, y1 + pad);
  const rw = rx1 - rx0 + 1, rh = ry1 - ry0 + 1;
  const data = ctx.getImageData(rx0, ry0, rw, rh);
  const orig = new Float32Array(rw * rh * 4);
  const hole = new Uint8Array(rw * rh);
  for (let y = 0; y < rh; y++)
    for (let x = 0; x < rw; x++) {
      const p = y * rw + x;
      hole[p] = mask[(y + ry0) * W + x + rx0];
      for (let c = 0; c < 4; c++) orig[p * 4 + c] = data.data[p * 4 + c];
    }

  // --- 1. robust colour-surface fit on the band around the hole
  const near = dilate(hole, rw, rh, BAND);
  const px: number[] = [];
  for (let p = 0; p < rw * rh; p++) if (near[p] && !hole[p]) px.push(p);
  const basis = (x: number, y: number) => { const u = (x / rw) * 2 - 1, v = (y / rh) * 2 - 1; return [1, u, v, u * v, u * u, v * v]; };
  const stride = Math.max(1, Math.floor(px.length / 12000));
  const fitPts = px.filter((_, i) => i % stride === 0);
  let coef: number[][] | null = null;
  let weights = new Float32Array(fitPts.length).fill(1);
  if (fitPts.length > 60) {
    const B = fitPts.map((p) => basis(p % rw, (p / rw) | 0));
    for (let it = 0; it < 8; it++) {
      const cs: number[][] = [];
      let ok = true;
      for (let ch = 0; ch < 3 && ok; ch++) {
        const A = Array.from({ length: 6 }, () => new Array(6).fill(0));
        const bb = new Array(6).fill(0);
        fitPts.forEach((p, i) => {
          const w = weights[i];
          if (w < 1e-4) return;
          const bi = B[i], val = orig[p * 4 + ch];
          for (let r = 0; r < 6; r++) { bb[r] += w * bi[r] * val; for (let c = 0; c < 6; c++) A[r][c] += w * bi[r] * bi[c]; }
        });
        for (let r = 0; r < 6; r++) A[r][r] += 1e-6;
        const sol = solveLinear(A, bb);
        if (!sol) ok = false; else cs.push(sol);
      }
      if (!ok) { coef = null; break; }
      coef = cs;
      const res = fitPts.map((p, i) => {
        let e = 0;
        for (let ch = 0; ch < 3; ch++) { const d = orig[p * 4 + ch] - B[i].reduce((a, bv, k) => a + bv * cs[ch][k], 0); e += d * d; }
        return Math.sqrt(e / 3);
      });
      const sorted = [...res].sort((a, b) => a - b);
      const sigma = Math.max(2.5, 1.4826 * sorted[sorted.length >> 1]);
      const c = 3.5 * sigma;
      weights = Float32Array.from(res, (r) => (r >= c ? 0 : (1 - (r / c) ** 2) ** 2)); // Tukey
    }
  }
  const surf = (p: number, ch: number) => (coef ? basis(p % rw, (p / rw) | 0).reduce((a, bv, k) => a + bv * coef![ch][k], 0) : 0);
  // inlier check over the whole band
  const out3 = new Float32Array(rw * rh * 3);
  let thr = 12;
  if (coef) {
    const errs: number[] = [];
    for (const p of px) {
      let e = 0;
      for (let ch = 0; ch < 3; ch++) { const f = surf(p, ch); out3[p * 3 + ch] = f; e += (orig[p * 4 + ch] - f) ** 2; }
      errs.push(Math.sqrt(e / 3));
    }
    const sorted = [...errs].sort((a, b) => a - b);
    thr = Math.max(9, 3.2 * Math.max(2.5, 1.4826 * sorted[sorted.length >> 1]));
    const inl = errs.filter((e) => e < thr).length / errs.length;
    const sigma = Math.max(2.5, 1.4826 * sorted[sorted.length >> 1]);
    // Auto mode only trusts a smooth fill when most of the surroundings really are a plain gradient
    if (strict && (inl < 0.55 || sigma > 6)) return false;
    if (inl < 0.45) coef = null; // the background isn't a simple gradient here: fall back to plain blending
  }

  // --- 2. grow the hole over outlier pixels that touch it (halos, leftover text edges)
  const hole2 = new Uint8Array(hole);
  if (coef) {
    const isOut = (p: number) => {
      let e = 0;
      for (let ch = 0; ch < 3; ch++) e += (orig[p * 4 + ch] - surf(p, ch)) ** 2;
      return Math.sqrt(e / 3) > thr;
    };
    let frontier: number[] = [];
    for (let p = 0; p < rw * rh; p++) if (hole[p]) frontier.push(p);
    for (let step = 0; step < 24; step++) {
      const next: number[] = [];
      for (const p of frontier) {
        const x = p % rw, y = (p / rw) | 0;
        for (const q of [x > 0 ? p - 1 : -1, x < rw - 1 ? p + 1 : -1, y > 0 ? p - rw : -1, y < rh - 1 ? p + rw : -1])
          if (q >= 0 && !hole2[q] && isOut(q)) { hole2[q] = 1; next.push(q); }
      }
      frontier = next;
      if (!frontier.length) break;
    }
  }

  // --- 3. blend what the surface misses at the border inward, on the residual
  const base: Level = { w: rw, h: rh, img: new Float32Array(rw * rh * 4), hole: hole2 };
  for (let p = 0; p < rw * rh; p++) {
    for (let ch = 0; ch < 3; ch++) base.img[p * 4 + ch] = orig[p * 4 + ch] - (coef ? surf(p, ch) : 0);
    base.img[p * 4 + 3] = orig[p * 4 + 3];
  }
  // noise of the real picture beside the hole
  let nSum = 0, nCnt = 0;
  for (let y = 1; y < rh - 1; y++)
    for (let x = 1; x < rw - 1; x++) {
      const p = y * rw + x;
      if (!near[p] || hole2[p] || hole2[p - 1] || hole2[p + 1] || hole2[p - rw] || hole2[p + rw]) continue;
      const a = (base.img[(p - 1) * 4 + 1] + base.img[(p + 1) * 4 + 1] + base.img[(p - rw) * 4 + 1] + base.img[(p + rw) * 4 + 1]) / 4;
      nSum += Math.abs(base.img[p * 4 + 1] - a);
      nCnt++;
    }
  const noise = Math.min(4, nCnt ? (nSum / nCnt) * 0.9 : 0);

  const levels: Level[] = [base];
  while (levels.length < 7) {
    const l = levels[levels.length - 1];
    if (l.w < 16 || l.h < 16) break;
    levels.push(downLevel(l));
  }
  for (let li = levels.length - 1; li >= 0; li--) {
    const L = levels[li];
    const { w, h, img, hole: hl } = L;
    if (li === levels.length - 1) diffuse(L);
    else {
      const prev = levels[li + 1];
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          if (!hl[y * w + x]) continue;
          const fx = Math.max(0, Math.min(prev.w - 1, (x + 0.5) / 2 - 0.5)), fy = Math.max(0, Math.min(prev.h - 1, (y + 0.5) / 2 - 0.5));
          const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const ix1 = Math.min(prev.w - 1, ix + 1), iy1 = Math.min(prev.h - 1, iy + 1);
          for (let c = 0; c < 4; c++) {
            const g = (xx: number, yy: number) => prev.img[(yy * prev.w + xx) * 4 + c];
            img[(y * w + x) * 4 + c] = g(ix, iy) * (1 - tx) * (1 - ty) + g(ix1, iy) * tx * (1 - ty) + g(ix, iy1) * (1 - tx) * ty + g(ix1, iy1) * tx * ty;
          }
        }
    }
    const idx: number[] = [];
    for (let i = 0; i < w * h; i++) if (hl[i]) idx.push(i);
    const iters = Math.max(10, Math.min(80, Math.round(3e6 / Math.max(1, idx.length))));
    for (let it = 0; it < iters; it++) {
      for (const p of idx) {
        const x = p % w, y = (p / w) | 0;
        const l = x > 0 ? p - 1 : p, r = x < w - 1 ? p + 1 : p, u = y > 0 ? p - w : p, d = y < h - 1 ? p + w : p;
        for (let c = 0; c < 4; c++) img[p * 4 + c] = (img[l * 4 + c] + img[r * 4 + c] + img[u * 4 + c] + img[d * 4 + c]) / 4;
      }
      if (it % 20 === 19) await tick();
    }
    onProgress?.((levels.length - li) / levels.length);
    await tick();
  }
  const L0 = levels[0];
  const inner = dilate(maskIn, W, H, 2);
  const out = ctx.getImageData(rx0, ry0, rw, rh);
  for (let y = 0; y < rh; y++)
    for (let x = 0; x < rw; x++) {
      const pl = y * rw + x;
      if (!hole2[pl]) continue;
      const gq = (y + ry0) * W + x + rx0;
      const wgt = !mask[gq] || inner[gq] ? 1 : 0.6;
      const n = noise ? (Math.random() + Math.random() + Math.random() - 1.5) * noise * 1.6 : 0;
      const p = pl * 4;
      for (let c = 0; c < 3; c++) {
        const v = L0.img[p + c] + (coef ? surf(pl, c) : 0) + n;
        out.data[p + c] = Math.max(0, Math.min(255, out.data[p + c] * (1 - wgt) + v * wgt));
      }
      out.data[p + 3] = Math.max(0, Math.min(255, out.data[p + 3] * (1 - wgt) + L0.img[p + 3] * wgt));
    }
  ctx.putImageData(out, rx0, ry0);
  onProgress?.(1);
  return true;
}

export async function inpaint(canvas: HTMLCanvasElement, maskIn: Uint8Array, onProgress?: (p: number) => void, style: FillStyle = "auto") {
  if (style === "smooth") { await smoothFill(canvas, maskIn, onProgress); return; }
  if (style === "auto" && (await smoothFill(canvas, maskIn, onProgress, true))) return;
  const W = canvas.width, H = canvas.height;
  const ctx = canvas.getContext("2d")!;
  const mask = dilate(maskIn, W, H, 3);
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (mask[y * W + x]) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < x0) return;
  const holeDim = Math.max(x1 - x0 + 1, y1 - y0 + 1);
  const pad = Math.max(40, Math.round(holeDim * 1.2));
  const rx0 = Math.max(0, x0 - pad), ry0 = Math.max(0, y0 - pad), rx1 = Math.min(W - 1, x1 + pad), ry1 = Math.min(H - 1, y1 + pad);
  const rw = rx1 - rx0 + 1, rh = ry1 - ry0 + 1;
  const full = ctx.getImageData(rx0, ry0, rw, rh);

  // level 0 = the region as is (or shrunk for big holes so it stays fast)
  let base: Level = { w: rw, h: rh, img: new Float32Array(rw * rh * 4), hole: new Uint8Array(rw * rh) };
  for (let y = 0; y < rh; y++)
    for (let x = 0; x < rw; x++) {
      const p = y * rw + x, q = ((y + ry0) * W + x + rx0);
      base.hole[p] = mask[q];
      for (let c = 0; c < 4; c++) base.img[p * 4 + c] = full.data[p * 4 + c];
    }
  const shrink = Math.max(0, Math.ceil(Math.log2(holeDim / 300)));
  const work0 = base;
  for (let i = 0; i < shrink; i++) base = downLevel(base);
  const levels: Level[] = [base];
  const nLev = Math.max(1, Math.min(5, Math.floor(Math.log2(Math.max(8, holeDim / 2 ** shrink) / 8)) + 1));
  for (let i = 1; i < nLev; i++) {
    const nx = downLevel(levels[i - 1]);
    if (nx.w < 12 || nx.h < 12) break;
    levels.push(nx);
  }

  const P = 3; // patch radius (7x7)
  const total = levels.length;
  let prevNNF: { idx: Int32Array; w: number } | null = null;
  for (let li = levels.length - 1; li >= 0; li--) {
    const L = levels[li];
    const { w, h, img, hole } = L;
    if (li === levels.length - 1) diffuse(L);
    else {
      const prev = levels[li + 1];
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const p = y * w + x;
          if (!hole[p]) continue;
          const q = Math.min(prev.h - 1, y >> 1) * prev.w + Math.min(prev.w - 1, x >> 1);
          for (let c = 0; c < 4; c++) img[p * 4 + c] = prev.img[q * 4 + c];
        }
    }
    // valid sources: whole patch inside the picture and free of hole pixels
    const acc = new Int32Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) acc[(y + 1) * (w + 1) + x + 1] = hole[y * w + x] + acc[y * (w + 1) + x + 1] + acc[(y + 1) * (w + 1) + x] - acc[y * (w + 1) + x];
    const okSrc = new Uint8Array(w * h);
    const srcList: number[] = [];
    for (let y = P; y < h - P; y++)
      for (let x = P; x < w - P; x++) {
        const c = acc[(y + P + 1) * (w + 1) + x + P + 1] - acc[(y - P) * (w + 1) + x + P + 1] - acc[(y + P + 1) * (w + 1) + x - P] + acc[(y - P) * (w + 1) + x - P];
        if (c === 0) { okSrc[y * w + x] = 1; srcList.push(y * w + x); }
      }
    if (!srcList.length) throw new Error("There isn't enough picture around the marked area to fill it. Try marking less.");
    // patch centres: any pixel whose patch touches the hole
    const centers: number[] = [];
    for (let y = P; y < h - P; y++)
      for (let x = P; x < w - P; x++) {
        let touch = false;
        for (let dy = -P; dy <= P && !touch; dy++) for (let dx = -P; dx <= P; dx++) if (hole[(y + dy) * w + x + dx]) { touch = true; break; }
        if (touch) centers.push(y * w + x);
      }
    if (!centers.length) continue;
    const nnf = new Int32Array(w * h).fill(-1);
    const dst = new Float32Array(w * h);
    for (const c of centers) {
      let s = -1;
      if (prevNNF) {
        const px = Math.min(prevNNF.w - 1, (c % w) >> 1), py = (((c / w) | 0) >> 1);
        const ps = prevNNF.idx[py * prevNNF.w + px];
        if (ps >= 0) {
          const sx = Math.max(P, Math.min(w - P - 1, (ps % prevNNF.w) * 2)), sy = Math.max(P, Math.min(h - P - 1, ((ps / prevNNF.w) | 0) * 2));
          if (okSrc[sy * w + sx]) s = sy * w + sx;
        }
      }
      nnf[c] = s >= 0 ? s : srcList[(Math.random() * srcList.length) | 0];
    }
    const dist = (t: number, s: number, cap: number) => {
      const tx = t % w, ty = (t / w) | 0, sx = s % w, sy = (s / w) | 0;
      let sum = 0;
      for (let dy = -P; dy <= P; dy++) {
        let a = ((ty + dy) * w + tx - P) * 4, b = ((sy + dy) * w + sx - P) * 4;
        for (let dx = -P; dx <= P; dx++, a += 4, b += 4) {
          const r = img[a] - img[b], g = img[a + 1] - img[b + 1], bl = img[a + 2] - img[b + 2], al = img[a + 3] - img[b + 3];
          sum += r * r + g * g + bl * bl + al * al * 0.5;
        }
        if (sum >= cap) return sum;
      }
      return sum;
    };
    const iters = li === 0 ? 3 : li === 1 ? 4 : 6;
    for (let it = 0; it < iters; it++) {
      for (const c of centers) dst[c] = dist(c, nnf[c], Infinity);
      for (let pass = 0; pass < 2; pass++) {
        const fwd = pass % 2 === 0;
        const n = centers.length;
        for (let k = 0; k < n; k++) {
          const c = centers[fwd ? k : n - 1 - k];
          const cx = c % w, cy = (c / w) | 0;
          let best = nnf[c], bd = dst[c];
          const tryS = (s: number) => {
            if (s < 0 || s >= w * h || !okSrc[s]) return;
            const d = dist(c, s, bd);
            if (d < bd) { bd = d; best = s; }
          };
          const nb = fwd ? [c - 1, c - w] : [c + 1, c + w];
          const off = fwd ? [1, w] : [-1, -w];
          for (let j = 0; j < 2; j++) {
            const q = nb[j];
            if (q >= 0 && q < w * h && nnf[q] >= 0) {
              const s = nnf[q] + off[j];
              const sx = s % w;
              if (Math.abs(sx - (nnf[q] % w)) <= 1) tryS(s);
            }
          }
          for (let r = Math.max(w, h) >> 1; r >= 1; r >>= 1) {
            const sx = (best % w) + Math.round((Math.random() * 2 - 1) * r), sy = ((best / w) | 0) + Math.round((Math.random() * 2 - 1) * r);
            if (sx >= P && sx < w - P && sy >= P && sy < h - P) tryS(sy * w + sx);
          }
          if (Math.random() < 0.15) tryS(srcList[(Math.random() * srcList.length) | 0]);
          nnf[c] = best;
          dst[c] = bd;
          void cx; void cy;
        }
      }
      // vote: each hole pixel becomes the average of what the overlapping patches say
      const sum = new Float32Array(w * h * 4), cnt = new Float32Array(w * h);
      for (const c of centers) {
        const s = nnf[c], cx = c % w, cy = (c / w) | 0, sx = s % w, sy = (s / w) | 0;
        for (let dy = -P; dy <= P; dy++)
          for (let dx = -P; dx <= P; dx++) {
            const t = (cy + dy) * w + cx + dx;
            if (!hole[t]) continue;
            const u = ((sy + dy) * w + sx + dx) * 4;
            for (let ch = 0; ch < 4; ch++) sum[t * 4 + ch] += img[u + ch];
            cnt[t]++;
          }
      }
      for (let t = 0; t < w * h; t++)
        if (hole[t] && cnt[t]) for (let ch = 0; ch < 4; ch++) img[t * 4 + ch] = sum[t * 4 + ch] / cnt[t];
      onProgress?.(((total - 1 - li) + (it + 1) / iters) / total);
      await tick();
    }
    prevNNF = { idx: nnf, w };
  }

  // write the solved hole back at full size (bilinear when it was solved at a smaller size)
  const L0 = levels[0];
  const scale = 2 ** shrink;
  const sample = (x: number, y: number, c: number) => {
    const fx = Math.max(0, Math.min(L0.w - 1, (x + 0.5) / scale - 0.5)), fy = Math.max(0, Math.min(L0.h - 1, (y + 0.5) / scale - 0.5));
    const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const ix1 = Math.min(L0.w - 1, ix + 1), iy1 = Math.min(L0.h - 1, iy + 1);
    const g = (xx: number, yy: number) => L0.img[(yy * L0.w + xx) * 4 + c];
    return g(ix, iy) * (1 - tx) * (1 - ty) + g(ix1, iy) * tx * (1 - ty) + g(ix, iy1) * (1 - tx) * ty + g(ix1, iy1) * tx * ty;
  };
  void work0;
  const out = ctx.getImageData(rx0, ry0, rw, rh);
  const inner = dilate(maskIn, W, H, 1); // fully replaced
  for (let y = 0; y < rh; y++)
    for (let x = 0; x < rw; x++) {
      const gq = (y + ry0) * W + x + rx0;
      if (!mask[gq]) continue;
      const p = (y * rw + x) * 4;
      const wgt = inner[gq] ? 1 : 0.5; // outermost ring blends into the original
      for (let c = 0; c < 4; c++) {
        const v = shrink ? sample(x, y, c) : L0.img[(y * rw + x) * 4 + c];
        out.data[p + c] = Math.max(0, Math.min(255, out.data[p + c] * (1 - wgt) + v * wgt));
      }
    }
  ctx.putImageData(out, rx0, ry0);
  onProgress?.(1);
}

/** Make the masked pixels transparent (with a 1px soft edge). */
export function eraseToTransparent(canvas: HTMLCanvasElement, mask: Uint8Array) {
  const W = canvas.width, H = canvas.height;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  const grown = dilate(mask, W, H, 1);
  for (let i = 0; i < W * H; i++) {
    if (mask[i]) d[i * 4 + 3] = 0;
    else if (grown[i]) d[i * 4 + 3] = Math.round(d[i * 4 + 3] * 0.5);
  }
  ctx.putImageData(img, 0, 0);
}

/** Select the connected area around (x, y) whose colour is close to the clicked pixel. */
export function magicSelect(canvas: HTMLCanvasElement, x: number, y: number, tolerance: number, mask: Uint8Array) {
  const W = canvas.width, H = canvas.height;
  const d = canvas.getContext("2d")!.getImageData(0, 0, W, H).data;
  const p0 = y * W + x;
  const r0 = d[p0 * 4], g0 = d[p0 * 4 + 1], b0 = d[p0 * 4 + 2];
  const max = (tolerance / 100) * 442;
  const seen = new Uint8Array(W * H);
  const stack = [p0];
  seen[p0] = 1;
  while (stack.length) {
    const p = stack.pop()!;
    const i = p * 4;
    if (Math.hypot(d[i] - r0, d[i + 1] - g0, d[i + 2] - b0) > max) continue;
    mask[p] = 1;
    const px = p % W;
    if (px > 0 && !seen[p - 1]) { seen[p - 1] = 1; stack.push(p - 1); }
    if (px < W - 1 && !seen[p + 1]) { seen[p + 1] = 1; stack.push(p + 1); }
    if (p >= W && !seen[p - W]) { seen[p - W] = 1; stack.push(p - W); }
    if (p < W * (H - 1) && !seen[p + W]) { seen[p + W] = 1; stack.push(p + W); }
  }
}
