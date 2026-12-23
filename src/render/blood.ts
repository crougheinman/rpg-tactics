// The blood of the farewell (see plume.ts for the timeline): bursts that break out of the chosen while the runes leave, the drops' flight, the splats and the pool
// on the ground, and the crimson copy of a sprite sheet that slowly takes the figure over. Pure, no DOM, no Three. Pixels, y up, from the spot on the ground beneath it.
import { RGB, hash, hexRgb, lum } from './pixel';
import { EOUT } from './keys';
import { DROP, LAND, OUT, OVER, farewellAt } from './plume';

// Its own crimson, dark to light: MASTER's three reds lean to violet, and on the darkened field they read as pink.
const CRIMSON = ['#28060b', '#520c14', '#7e121a', '#a41a20', '#c62a28'];
export const BRIGHT = CRIMSON[4], BLOOD = CRIMSON[2], DARK_BLOOD = CRIMSON[1];
const G = 0.2; // px per step squared
/** Where the skin breaks: chest, shoulders, sides of the head, belly, arms, legs, on a ~28 px figure. */
const WOUNDS = [[0, 14], [-5, 17], [5, 17], [-6, 21], [6, 21], [1, 9], [-7, 12], [7, 12], [-3, 5], [3, 5]];
export interface Burst { at: number; x: number; y: number; n: number }
export interface Drop { born: number; x: number; y: number; vx: number; vy: number; gy: number; land: number; big: boolean }

/** 13 bursts over the 5 s of the runes at uneven moments, closer together and heavier toward the end, then the heavy one as the body drops. Same seed, same blood. */
export function bleed(seed: number) {
  const bursts: Burst[] = [], drops: Drop[] = [];
  for (let i = 0, spot = -1; i < 14; i++) {
    const h = (k: number) => hash(i, k, seed), u = i / 13, last = i === 13;
    const at = last ? DROP : OUT + 5 + Math.round(141 * (1 - (1 - i / 13) ** 1.4) + (h(1) - 0.5) * 5 * (1 - u));
    spot = (spot + 1 + Math.floor(h(2) * (WOUNDS.length - 1))) % WOUNDS.length; // never the same spot twice running
    const [wx, wy] = last ? WOUNDS[0] : WOUNDS[spot], { lift, sway } = farewellAt(at), b = { at, x: wx + sway!, y: wy + lift, n: last ? 20 : 8 + Math.floor(9 * u + 2 * h(3)) };
    bursts.push(b);
    for (let j = 0; j < b.n; j++) {
      const d = (k: number) => hash(i * 32 + j, k, seed + 7), side = wx ? (d(1) < 0.85 ? Math.sign(wx) : -Math.sign(wx)) : j % 2 ? 1 : -1; // mostly away from the body
      const vy = (0.2 + 1.7 * d(2)) * (0.75 + 0.5 * u), gy = Math.round(d(3) * 7) - 5, t = (vy + Math.sqrt(vy * vy + 2 * G * (b.y - gy))) / G;
      drops.push({ born: at, x: b.x, y: b.y, vx: (side * (2 + d(4) * (9 + 11 * u))) / t, vy, gy, land: at + Math.ceil(t), big: d(5) < 0.2 + 0.3 * u });
    }
  }
  return { bursts, drops };
}
/** A drop at frame f, on whole pixels: null before its burst, `down` once it lies on the ground. */
export function dropAt(d: Drop, f: number) {
  if (f < d.born) return null;
  const down = f >= d.land, t = Math.min(f, d.land) - d.born;
  return { x: Math.round(d.x + d.vx * t), y: down ? d.gy : Math.round(d.y + d.vy * t - (G * t * t) / 2), down };
}
/** The pool that spreads under the fallen body: [x, y, width] rows, none before it lands. */
export function poolAt(f: number): [number, number, number][] {
  if (f < LAND + 6) return [];
  const w = 4 + 13 * EOUT(Math.min(1, (f - LAND - 6) / (OVER - LAND - 6)));
  return [-5, -4, -3, -2, -1].map(y => { const r = Math.round(w * Math.sqrt(1 - ((y + 3) / 3) ** 2)), x = Math.round(2 - r + hash(y, 1, 5) * 3); return [x, y, 2 * r - 1]; });
}

const SOAK = CRIMSON.map(hexRgb);
/** A sprite sheet soaked in red (RGBA in, rows bottom to top out, for a DataTexture): each pixel of the figure takes the crimson of its own brightness, so light and shadow stay. */
export function redSheet(src: ArrayLike<number>, w: number, h: number) {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4;
    if (src[i + 3] <= 128) continue; // empty, or the contact shadow
    const l = lum([src[i], src[i + 1], src[i + 2]] as RGB);
    data.set(SOAK[l < 38 ? 0 : l < 78 ? 1 : l < 122 ? 2 : l < 180 ? 3 : 4], o);
    data[o + 3] = 255;
  }
  return data;
}
