// Ylva's bow, arrow and arms, redrawn in the still's colours wherever the painted ones cannot follow the pose: shared by her attack, her combo (ylva.ts) and her Soul Crush (ylva-crush.ts).
import type { Pt } from '../keys';
import type { Kit, Px } from './engine';

export const NEAR: Pt = [10, 23]; // the near (drawing) hand of the still
const BOW = 'KyiiviiE'; // one limb, grip to tip
const SLEEVE = ['66a', 'cck', '7d7', '3d7', '773'], HAND = ['11', '1q']; // elbow to wrist, 3 px across; the fist
const UP = -Math.PI / 2;

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const half = (a: number) => 7.5 - 4 * Math.min(0.5, Math.abs(a - UP)); // half its length: longest in profile, foreshortened towards the still's angle
/** The limbs curve back towards her. taut (0-1): the whole bow in profile at any angle, bent the harder the further it is drawn. */
const shape = (a: number, taut?: number) => { const h = taut === undefined ? half(a) : 9 - taut, c = taut === undefined ? 3 : 3 + 3 * taut; return { h, bend: (u: number) => 1 - c * (u / h) ** 2, thick: (u: number) => (taut === undefined ? 0.6 : 0.6 * Math.hypot(1, (2 * c * u) / (h * h))) }; };
export function bow({ bar, solid, ink }: Kit, o: Pt, a: number, taut?: number) {
  const { h, bend, thick } = shape(a, taut);
  solid(bar(o, a, (u, v) => (Math.abs(u) < h && Math.abs(v - bend(u)) < thick(u) ? ink(BOW[Math.floor((Math.abs(u) / h) * BOW.length)]) : -1)));
}
/** The string, tip to tip, through the drawing hand `n` if it holds it. */
export function string({ set, ink }: Kit, o: Pt, a: number, n: Pt | null, c: string, taut?: number) {
  const { h, bend } = shape(a, taut), [t0, t1] = [-1, 1].map((s): Pt => { const u = s * (h - 1), v = bend(u) - 0.6; return [Math.round(o[0] + u * Math.cos(a) - v * Math.sin(a)), Math.round(o[1] + u * Math.sin(a) + v * Math.cos(a))]; });
  for (const [p, q] of n ? [[t0, n], [n, t1]] : [[t0, t1]]) {
    const m = Math.max(1, Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1]));
    for (let i = 0; i <= m; i++) set(Math.round(mix(p[0], q[0], i / m)), Math.round(mix(p[1], q[1], i / m)), ink(c));
  }
}
export function arrow({ solid, bar, set, ink }: Kit, o: Pt, a: number, len = 12.5, glow = false) {
  if (glow) for (const [w, c] of [[1, 'N'], [0, 'p']] as const) for (const [x, y] of bar(o, a, (u, v) => (u >= -w && u < len + w && Math.abs(v) <= w + 0.5 && u - len + Math.abs(v) < 1 ? 0 : -1))) set(x, y, ink(c));
  else solid(bar(o, a, (u, v) => (u >= 0 && u < len && Math.abs(v) <= 0.5 ? ink(u > len - 2 ? 'p' : u < 3 ? 'c' : 'h') : -1)));
}
/** A 3 px limb between two points, its colours running from one to the other; ends `cut` px short. */
export const limb = ({ bar, ink }: Pick<Kit, 'bar' | 'ink'>, from: Pt, to: Pt, tones: string[], cut: number) => {
  const a = Math.atan2(to[1] - from[1], to[0] - from[0]), len = Math.max(2, Math.hypot(to[0] - from[0], to[1] - from[1]) - cut), n = tones.length;
  return bar(from, a, (u, v) => (u >= -0.5 && u < len && Math.abs(v) < 1.1 ? ink(tones[Math.min(n - 1, Math.max(0, Math.floor((u / len) * n)))][Math.min(2, Math.floor(1.5 - v))]) : -1));
};
export const hand = ({ ink }: Kit, h: Pt, dx: number) => HAND.flatMap((row, j) => [...row].map((c, i): Px => [h[0] + i + dx, h[1] + j, ink(c)]));
export const sleeve = (k: Kit, e: Pt, h: Pt) => k.solid([...limb(k, e, h, SLEEVE.slice(2), 0), ...hand(k, h, 0)]);
export const far = (k: Kit, s: Pt, h: Pt) => k.solid([...limb(k, s, h, SLEEVE, 0.5), ...hand(k, h, -1)]);
export const fist = (k: Kit, h: Pt) => { for (const [x, y, c] of hand(k, h, -1)) k.set(x, y, c); };
