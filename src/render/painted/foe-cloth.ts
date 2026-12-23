// A recruit the player turned down fights in the ally's own still, its cloth dyed from blue and teal to the foes' crimson.
import { RGB } from '../pixel';

/** Pure: a saturated blue, teal or indigo as the crimson of the same rank: hue 345, a third darker (or the light blues turn pink), a little richer. Any other colour
 * comes back as it is: the outline's near-blacks (too little chroma), skin, leather and gold (other hues), and what is greyer than `minSat` (HSV): steel, white. */
export function crimson(c: RGB, minSat: number): RGB {
  const hi = Math.max(...c), lo = Math.min(...c), d = hi - lo, [r, g, b] = c;
  if (d < 30 || d / hi < minSat) return c;
  const hue = 60 * (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4);
  if (hue < 150 || hue > 260) return c;
  const l = (hi + lo) / 510, s = Math.min(1, d / 255 / (1 - Math.abs(2 * l - 1)) + 0.25), L = 0.72 * l, a = s * Math.min(L, 1 - L);
  return [0, 8, 4].map(n => { const k = (n + 345 / 30) % 12; return Math.round(255 * (L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }) as RGB; // HSL -> RGB
}

/** Pure: a copy of an RGBA still with the cloth dyed: only pixels in the spec's mask parts `parts`, so hair or a staff in the same blue keep their colour. */
export function foeCloth(rgba: ArrayLike<number>, mask: string[], parts: string, minSat: number): Uint8ClampedArray {
  const out = Uint8ClampedArray.from(rgba);
  mask.forEach((row, y) => [...row].forEach((k, x) => {
    const o = (y * row.length + x) * 4;
    if (parts.includes(k)) out.set(crimson([out[o], out[o + 1], out[o + 2]], minSat), o);
  }));
  return out;
}

/** The allies' stills that also serve a foe: key -> its cloth parts (mask letters) and foeCloth's minSat. Bersi's steel starts right under his; Svala has no steel there, only a lavender lining. */
export const FOE_CLOTH: Record<string, [string, number]> = { 'foe:Bersi': ['BKF', 0.36], 'foe:Svala': ['ABFK', 0.18] };
