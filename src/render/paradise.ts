// The white paradise behind the farewell of the Plume's chosen: a very bright low-res pixel painting (soft rays, a pale sky, banks of cloud) and the feather that
// drifts through it. Pure, no DOM: ui.ts puts it on a canvas. Its pastels are its own; the MASTER palette has nothing this light.
import { BAYER4, hash } from './pixel';

const HEX = ['#ffffff', '#fffdf6', '#fff8e6', '#fdf0cf', '#f6fafd', '#eaf2fa', '#dbe7f4', '#cddcee'];
export const PASTELS = HEX.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
const GOLD = [0, 1, 2, 3], BLUE = [0, 4, 5, 6, 7]; // ramps, from white

/** w x h RGBA. Light falls from a point above the middle: gold-tinged rays near it, pale blue toward the corners, three banks of cloud across the lower third. */
export function paradise(w: number, h: number) {
  const out = new Uint8ClampedArray(w * h * 4), cx = w / 2, cy = h * 0.4, R = Math.hypot(w / 2, h * 0.6), unit = Math.max(10, Math.min(w, h) / 9);
  const banks = [0.7, 0.8, 0.92].map((y0, l) => { // each bank: overlapping round tops along a line that sinks toward the middle, so the light stands between them
    const n = Math.ceil(w / (unit * 0.8)) + 3;
    const tops = Array.from({ length: n }, (_, i) => {
      const x = (i - 1 + hash(i, l, 11) * 0.8) * unit * 0.8, r = unit * (0.55 + 0.75 * hash(i, l, 12)) * (0.8 + 0.3 * l), out = Math.abs(x / w - 0.5) * 2;
      return { x, y: h * y0 + unit * (0.9 - 1.8 * out * out) + unit * 0.4 * hash(i, l, 13), r };
    });
    return Array.from({ length: w }, (_, x) => Math.min(h, ...tops.filter(t => Math.abs(x - t.x) < t.r).map(t => t.y - Math.sqrt(t.r ** 2 - (x - t.x) ** 2)))); // the bank's upper edge at column x
  });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dither = (BAYER4[(y % 4) * 4 + (x % 4)] + 0.5) / 16 - 0.5, pick = (ramp: number[], v: number) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.round(v + dither)))];
    let c: number;
    const bank = y >= banks[2][x] ? 2 : y >= banks[1][x] ? 1 : y >= banks[0][x] ? 0 : -1; // the nearest bank covers the others
    if (bank >= 0) {
      const d = (y - banks[bank][x]) / unit;
      c = d < 0.08 ? 0 : d < 0.16 ? 2 : pick(BLUE, d * 2.1 - bank * 0.25); // a white rim, a thread of gold, then blue shade
    } else {
      const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) / R, a = Math.atan2(dy, dx) * 9 / Math.PI, i = Math.floor(a), u = a - i;
      const ray = Math.max(0, 1 - Math.abs(u - 0.5) / (0.2 + 0.25 * hash(i, 3, 21))); // 18 rays of uneven width
      c = d < 0.12 ? 0 : d < 0.5 || ray > 0.35 ? pick(GOLD, (0.5 + 2 * ray) * Math.min(1, d * 4) * Math.max(0, 1 - d * 0.9)) : pick(BLUE, (d - 0.45) * 4);
    }
    out.set(PASTELS[c], (y * w + x) * 4); out[(y * w + x) * 4 + 3] = 255;
  }
  return out;
}

/** A small feather: o outline, w vane, s shade, g quill. */
export const FEATHER = ['......oo.', '....oowo.', '...owwwo.', '..owwgwo.', '..owgwso.', '.owgwwo..', '.owgwso..', '.ogwso...', '.ogoo....', 'og.......', 'g........'];
export const FEATHER_INK: Record<string, string> = { o: '#b9c9de', w: '#ffffff', s: '#dbe7f4', g: '#d8b25a' };
