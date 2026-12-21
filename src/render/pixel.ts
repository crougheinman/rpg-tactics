// Pure pixel-art helpers on plain arrays (no DOM): the master palette, nearest-colour snapping and ramps, palette limiting,
// stray-pixel cleanup, selective outlines, mirroring, blitting, seeded noise. Canvas glue lives in art.ts / scene.ts.
export type RGB = [number, number, number];
/** Indexed image: palette index per pixel, -1 = transparent. */
export interface Ix { w: number; h: number; px: Int16Array }

/** Master palette (37): muted sepia/anime ramps, dark to light, shadows leaning violet. Every sprite, tile and prop snaps to it. */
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

/** Master families, light -> dark. A material's tones are neighbours in its family, so shading never shifts hue (no warm light on steel). */
export const FAMILIES = [[7, 6, 5, 4, 3, 2, 1, 0], [36, 10, 9, 8, 1], [14, 13, 12, 11], [22, 21, 20, 19, 18], [15, 16, 17, 19], [25, 24, 23, 0], [28, 27, 26, 1], [32, 31, 30, 29], [34, 33, 24], [35, 14]];
export const SKIN_F = [15, 16, 17];
/** [light, base, shade] master indices for a colour: its nearest master entry (among `only`, if given) and that entry's family neighbours. */
export function ramp(c: RGB, only?: (i: number) => boolean): [number, number, number] {
  let b = -1, bd = Infinity;
  MASTER_RGB.forEach((m, i) => { const d = dist(c, m); if ((!only || only(i)) && d < bd) { bd = d; b = i; } });
  const f = FAMILIES.find(f => f.includes(b))!, i = f.indexOf(b), up = lum(MASTER_RGB[b]) < 64 ? 2 : 1; // dark materials light two steps up, or they flatten to a mass
  return [f[Math.max(0, i - up)], b, f[Math.min(f.length - 1, i + 1)]];
}

export const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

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
const sameFam = (a: number, b: number) => FAMILIES.some(f => f.includes(a) && f.includes(b));
/** Re-index a master-indexed image onto the kept sub-palette. A dropped colour goes to the nearest kept one, strongly preferring its own
 * family (a steel shade must not turn into beard brown) and never to the ink, which is reserved for the silhouette. */
export function remap(img: Ix, kept: number[]): Ix {
  const pool = kept.filter(k => k !== INK), lut = MASTER_RGB.map((c, i) => {
    if (kept.includes(i)) return kept.indexOf(i);
    let best = pool[0], bd = Infinity;
    for (const k of pool) { const d = dist(c, MASTER_RGB[k]) * (sameFam(i, k) ? 1 : 4); if (d < bd) { bd = d; best = k; } }
    return kept.indexOf(best);
  });
  return { ...img, px: img.px.map(v => (v < 0 ? -1 : lut[v])) };
}

/** Tone speckles: an inside pixel with no same-colour 8-neighbour, in the same family as the colour most of its neighbours share, joins them. */
export function despeckle(img: Ix, master: number[]): Ix {
  const { w, h } = img, px = img.px.slice(), at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : img.px[y * w + x]), ns = new Int16Array(8);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = at(x, y);
    if (v < 0 || at(x - 1, y) < 0 || at(x + 1, y) < 0 || at(x, y - 1) < 0 || at(x, y + 1) < 0) continue;
    let k = 0, has = false;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (i || j) { const n = at(x + i, y + j); ns[k++] = n; if (n === v) has = true; }
    if (has) continue;
    let m = ns[0], mc = 0; // the most common neighbour, the first one on a tie
    for (let a = 0; a < 8; a++) { let c = 0; for (let b = 0; b < 8; b++) if (ns[b] === ns[a]) c++; if (c > mc) { mc = c; m = ns[a]; } }
    if (m >= 0 && master[m] !== INK && sameFam(master[v], master[m])) px[y * w + x] = m;
  }
  return { ...img, px };
}

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** Remove orphans: a pixel unlike all 8 neighbours, which share one opaque value, takes that value (lines, even diagonal ones, survive). */
export function cleanup(img: Ix): Ix {
  const { w, h } = img, px = img.px.slice();
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const p = y * w + x, v = img.px[p - w - 1];
    if (v < 0 || v === img.px[p]) continue;
    let same = true;
    for (let j = -1; j <= 1 && same; j++) for (let i = -1; i <= 1; i++) if ((i || j) && img.px[p + j * w + i] !== v) { same = false; break; }
    if (same) px[p] = v;
  }
  return { ...img, px };
}

/** Dark partner of each master colour: the next darker entry of its own family, so contours never shift hue. Never the ink (that is
 * for the silhouette only): past a family's end, or where the next step is the ink, it is the darkest violet-grey (1). */
export const DARK = MASTER.map((_, i) => { const f = FAMILIES.find(f => f.includes(i))!, n = f[f.indexOf(i) + 1]; return i === INK ? INK : n === undefined || n === INK ? 1 : n; });

/**
 * Selective outline. Transparent pixels touching the figure (4-neighbourhood) become the ink: the darkest line is only ever on the
 * outer silhouette. Inside, a pixel of a part that touches a part drawn in front of it (higher id) becomes the dark partner of its
 * own colour, so internal contours are coloured lines rather than black ones. `bare` pixels (strings, trails) cast neither.
 */
export function outline(img: Ix, id: Int32Array, dark: number[], ink: number, bare?: Uint8Array): Ix {
  const { w, h } = img, px = img.px.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x, v = img.px[p];
    for (const [dx, dy] of N4) {
      const X = x + dx, Y = y + dy, q = Y * w + X;
      if (X < 0 || Y < 0 || X >= w || Y >= h || img.px[q] < 0 || bare?.[q]) continue;
      if (v < 0) { px[p] = ink; break; }
      if (!bare?.[p] && id[q] > id[p]) { px[p] = dark[v]; break; }
    }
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
