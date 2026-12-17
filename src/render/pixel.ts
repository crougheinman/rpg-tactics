// Pure pixel-art helpers on plain arrays (no DOM): the master palette, nearest-colour snapping, block downsampling,
// Bayer dithering, stray-pixel cleanup, selective outlines and metal glints. Canvas glue lives in art.ts / scene.ts.
export type RGB = [number, number, number];
/** Indexed image: palette index per pixel, -1 = transparent. */
export interface Ix { w: number; h: number; px: Int16Array }

/**
 * Master palette (44): sepia/anime ramps, dark to light, shadows leaning violet, plus saturated costume ramps (royal blue,
 * vivid red, auburn, green) so the characters read as clean anime colour against the muted terrain. Every sprite, tile and prop snaps to it.
 */
export const MASTER = [
  '#16121c', '#2c2433', '#463b44', '#6a5c5e', '#968779', '#c4b49c', '#ece2cc', '#fffaf0', // 0-7 ink, sepia greys, parchment, white
  '#3c4658', '#66748a', '#9eacbc', // 8-10 steel
  '#1c2a3a', '#2c4660', '#3f6a86', '#5f9cb0', // 11-14 teal (allies, water)
  '#f4d6bc', '#dcaa8a', '#b07a5e', // 15-17 skin
  '#3a2820', '#5e402c', '#8a6240', '#b88c58', '#e6c46a', // 18-22 wood, leather, gold
  '#3c1820', '#6c2230', '#a8363c', // 23-25 crimson (foes)
  '#3a2848', '#5c4078', '#8a6aae', // 26-28 plum / violet
  '#26321f', '#435630', '#6a8248', '#a0b46a', // 29-32 moss
  '#e0642a', '#ffc65e', '#8ee4f0', // 33-35 ember, flame, rune glow
  '#d2dce4', // 36 steel highlight
  '#24367e', '#3e66c8', '#86b0f0', // 37-39 royal blue (ally costume)
  '#c8302c', '#f08050', // 40-41 vivid red (foe costume), auburn light
  '#3a8a40', '#86c860', // 42-43 green costume
];
export const hexRgb = (h: string): RGB => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as RGB;
export const MASTER_RGB = MASTER.map(hexRgb);
export const INK = 0, WHITE = 7;
export const lum = (c: RGB) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** "Redmean" weighted RGB distance: cheap and much closer to perception than plain RGB. */
export function dist(a: RGB, b: RGB) {
  const rm = (a[0] + b[0]) / 2, dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2];
  return (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
}
export function nearest(c: RGB, pal: RGB[], skip = -1) {
  let best = -1, bd = Infinity;
  pal.forEach((p, i) => { const d = i === skip ? Infinity : dist(c, p); if (d < bd) { bd = d; best = i; } });
  return best;
}

/** Cel ramp snapped to the master: [light, mid, shade] are three distinct entries when the palette allows (light brighter, shade darker than mid). */
export function rampOf(light: RGB, mid: RGB, shade: RGB, pal = MASTER_RGB): [number, number, number] {
  const m = nearest(mid, pal), lm = lum(pal[m]);
  // aim halfway between the snapped mid and the ideal tone: the master's own ramps win, so skin shades stay warm
  const side = (t: RGB, ok: (l: number) => boolean) => {
    const c = t.map((v, i) => (v + pal[m][i]) / 2) as RGB, cands = pal.map((p, i) => [i, p] as const).filter(([, p]) => ok(lum(p)));
    return cands.length ? cands.reduce((a, b) => (dist(c, b[1]) < dist(c, a[1]) ? b : a))[0] : m;
  };
  return [side(light, l => l > lm + 6), m, side(shade, l => l < lm - 6)];
}

export const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export interface Down { img: Ix; mean: Float32Array; id: Int32Array; flat: Uint8Array }
/**
 * k x k block downsample of a hi-res render. `rgba` is the colour render, `ids` a part-id render (R channel, 0 = none, higher = drawn later).
 * A block is opaque when >= 7/16 of it is; its part is the front-most id covering >= 6/16 (so thin front parts like blades survive),
 * else the most common one; its colour is the mode of that part's sub-pixels snapped to `pal`. Also returns the part's mean colour
 * and whether the block is internally flat (no hard cel edge inside), for dithering.
 */
export function downsample(rgba: Uint8ClampedArray, ids: Uint8ClampedArray, W: number, k: number, pal: RGB[]): Down {
  const H = rgba.length / 4 / W, w = Math.floor(W / k), h = Math.floor(H / k), n = w * h, kk = k * k;
  const img: Ix = { w, h, px: new Int16Array(n).fill(-1) }, mean = new Float32Array(n * 3), id = new Int32Array(n), flat = new Uint8Array(n);
  const memo = new Map<number, number>();
  const snap = (o: number) => {
    const key = (rgba[o] << 16) | (rgba[o + 1] << 8) | rgba[o + 2];
    let v = memo.get(key);
    if (v === undefined) memo.set(key, (v = nearest([rgba[o], rgba[o + 1], rgba[o + 2]], pal)));
    return v;
  };
  const subs: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    subs.length = 0;
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) {
      const o = ((y * k + j) * W + x * k + i) * 4;
      if (rgba[o + 3] >= 128) subs.push(o);
    }
    if (subs.length * 16 < kk * 7) continue;
    const cnt = new Map<number, number>();
    for (const o of subs) cnt.set(ids[o], (cnt.get(ids[o]) ?? 0) + 1);
    let pid = -1, best = -1;
    for (const [v, c] of cnt) if (c * 16 >= kk * 6 && v > pid) pid = v;
    if (pid < 0) for (const [v, c] of cnt) if (c > best) { best = c; pid = v; }
    const votes = new Map<number, number>();
    let r = 0, g = 0, b = 0, m = 0, lo = [255, 255, 255], hi = [0, 0, 0];
    for (const o of subs) {
      if (ids[o] !== pid) continue;
      const q = snap(o);
      votes.set(q, (votes.get(q) ?? 0) + 1);
      r += rgba[o]; g += rgba[o + 1]; b += rgba[o + 2]; m++;
      for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], rgba[o + c]); hi[c] = Math.max(hi[c], rgba[o + c]); }
    }
    let q = -1; best = -1;
    for (const [v, c] of votes) if (c > best) { best = c; q = v; }
    const p = y * w + x;
    img.px[p] = q; id[p] = pid;
    mean[p * 3] = r / m; mean[p * 3 + 1] = g / m; mean[p * 3 + 2] = b / m;
    flat[p] = hi[0] - lo[0] + hi[1] - lo[1] + hi[2] - lo[2] <= 30 ? 1 : 0;
  }
  return { img, mean, id, flat };
}

/**
 * Keep at most `max` palette entries (`keep` always). Others are dropped one at a time, cheapest first, where cost =
 * pixels x distance to the nearest surviving colour: rare colours close to another one go, rare but distinct accents stay.
 * Returns the kept indices (into the old palette).
 */
export function limitPalette(counts: number[], max: number, keep: number[] = [], pal = MASTER_RGB) {
  const kept = [...new Set([...keep, ...counts.flatMap((c, i) => (c > 0 ? [i] : []))])];
  while (kept.length > max) {
    let worst = -1, wc = Infinity;
    for (const i of kept) {
      if (keep.includes(i)) continue;
      const d = Math.min(...kept.filter(j => j !== i).map(j => dist(pal[i], pal[j])));
      if (counts[i] * Math.sqrt(d) < wc) { wc = counts[i] * Math.sqrt(d); worst = i; }
    }
    if (worst < 0) break;
    kept.splice(kept.indexOf(worst), 1);
  }
  return kept;
}
/** Re-index an image onto a sub-palette: each old index goes to the nearest kept colour. */
export function remap(img: Ix, pal: RGB[], kept: number[]): Ix {
  const sub = kept.map(i => pal[i]), lut = pal.map((c, i) => (kept.includes(i) ? kept.indexOf(i) : nearest(c, sub)));
  return { ...img, px: img.px.map(v => (v < 0 ? -1 : lut[v])) };
}

/** Soft-gradient mask: flat block whose same-part 4-neighbours differ a little (a gradient), not 0 (flat) and not a hard edge. */
export function softMask(d: Down) {
  const { w, h } = d.img, out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x;
    if (d.img.px[p] < 0 || !d.flat[p]) continue;
    let mx = 0;
    for (const [dx, dy] of N4) {
      const X = x + dx, Y = y + dy, q = Y * w + X;
      if (X < 0 || Y < 0 || X >= w || Y >= h || d.img.px[q] < 0 || d.id[q] !== d.id[p]) continue;
      mx = Math.max(mx, Math.abs(d.mean[p * 3] - d.mean[q * 3]) + Math.abs(d.mean[p * 3 + 1] - d.mean[q * 3 + 1]) + Math.abs(d.mean[p * 3 + 2] - d.mean[q * 3 + 2]));
    }
    out[p] = mx >= 1 && mx <= 60 ? 1 : 0;
  }
  return out;
}

/** Ordered 4x4 Bayer dither, only on soft pixels: pick between the two nearest palette colours by the pixel's position along them. */
export function dither(img: Ix, mean: Float32Array, soft: Uint8Array, pal: RGB[]): Ix {
  const px = img.px.slice();
  for (let p = 0; p < px.length; p++) {
    if (!soft[p] || px[p] < 0) continue;
    const c: RGB = [mean[p * 3], mean[p * 3 + 1], mean[p * 3 + 2]], a = nearest(c, pal), b = nearest(c, pal, a);
    if (b < 0) { px[p] = a; continue; }
    const A = pal[a], B = pal[b], ab = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
    const t = Math.max(0, Math.min(1, ((c[0] - A[0]) * ab[0] + (c[1] - A[1]) * ab[1] + (c[2] - A[2]) * ab[2]) / L2));
    const off = Math.hypot(c[0] - A[0] - t * ab[0], c[1] - A[1] - t * ab[1], c[2] - A[2] - t * ab[2]);
    const x = p % img.w, y = (p / img.w) | 0;
    px[p] = off < 0.5 * Math.sqrt(L2) && t * 16 > BAYER4[(y & 3) * 4 + (x & 3)] + 0.5 ? b : a;
  }
  return { ...img, px };
}

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** Remove orphans: a pixel whose 4 neighbours (off-image = transparent) all share one other value takes that value. Masked pixels are left alone. */
export function cleanup(img: Ix, skip?: Uint8Array): Ix {
  const { w, h } = img, px = img.px.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x;
    if (skip?.[p]) continue;
    const ns = N4.map(([dx, dy]) => (x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h ? -1 : img.px[p + dy * w + dx]));
    if (ns.every(v => v === ns[0]) && ns[0] !== img.px[p]) px[p] = ns[0];
  }
  return { ...img, px };
}

/** For each palette colour, a darker entry of the same palette leaning toward the ink (fallback: the ink itself). */
export function darkPartners(pal: RGB[], ink: number) {
  return pal.map(c => {
    const target: RGB = [c[0] * 0.55 + pal[ink][0] * 0.45, c[1] * 0.55 + pal[ink][1] * 0.45, c[2] * 0.55 + pal[ink][2] * 0.45];
    let best = ink, bd = Infinity;
    pal.forEach((p, i) => { if (lum(p) < lum(c) - 12 && dist(p, target) < bd) { bd = dist(p, target); best = i; } });
    return best;
  });
}

/**
 * Selective outline. Transparent pixels touching the figure (4-neighbourhood) become the ink: the darkest line is only ever on the
 * outer silhouette. Inside, a pixel of a part that touches a part drawn in front of it (higher id) becomes the dark partner of its
 * own colour, so internal contours are coloured lines rather than black ones.
 */
export function outline(img: Ix, id: Int32Array, dark: number[], ink: number): Ix {
  const { w, h } = img, px = img.px.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x, v = img.px[p];
    for (const [dx, dy] of N4) {
      const X = x + dx, Y = y + dy, q = Y * w + X;
      if (X < 0 || Y < 0 || X >= w || Y >= h || img.px[q] < 0) continue;
      if (v < 0) { px[p] = ink; break; }
      if (id[q] > id[p]) { px[p] = dark[v]; break; }
    }
  }
  return { ...img, px };
}

/** Metal glints: the top-left corner pixel of each patch of the light metal tone turns white (2 px when the patch is wide). */
export function glints(img: Ix, light: number, white: number): Ix {
  const { w } = img, px = img.px.slice(), at = (p: number) => (p >= 0 && p < img.px.length ? img.px[p] : -1);
  for (let p = 0; p < px.length; p++) {
    const x = p % w;
    if (img.px[p] !== light || (x > 0 && at(p - 1) === light) || at(p - w) === light) continue;
    px[p] = white;
    if (x + 3 < w && at(p + 1) === light && at(p + 2) === light && at(p + 3) === light) px[p + 1] = white;
  }
  return { ...img, px };
}

export const flipX = (img: Ix): Ix => ({ ...img, px: img.px.map((_, p) => img.px[(p - (p % img.w)) + img.w - 1 - (p % img.w)]) });

/** Indexed -> RGBA, written at (ox, oy) into a larger RGBA buffer of width `W`. */
export function blit(img: Ix, pal: RGB[], out: Uint8ClampedArray, W: number, ox = 0, oy = 0) {
  for (let p = 0; p < img.px.length; p++) {
    const v = img.px[p];
    if (v < 0) continue;
    const o = ((oy + ((p / img.w) | 0)) * W + ox + (p % img.w)) * 4;
    out[o] = pal[v][0]; out[o + 1] = pal[v][1]; out[o + 2] = pal[v][2]; out[o + 3] = 255;
  }
}

// ---------- seeded noise for textures ----------

/** Integer hash -> [0, 1). */
export const hash = (x: number, y: number, s: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Smooth value noise on a lattice of `cell` pixels. */
export function noise(x: number, y: number, s: number, cell: number) {
  const gx = x / cell, gy = y / cell, ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), v = (a: number, b: number) => hash(ix + a, iy + b, s);
  return (v(0, 0) * (1 - sx) + v(1, 0) * sx) * (1 - sy) + (v(0, 1) * (1 - sx) + v(1, 1) * sx) * sy;
}
