// The Soul Crush cinematic as pure data and maths (no DOM, no Three): its 3 s timeline, the soul wisps that ring the target, the blows' slashes and shards,
// the freed souls, their pixels, and the split of the damage. scene.ts draws it, main.ts cues sound and DOM by frame. Frames are 1/30 s steps; lengths are buffer pixels, y up.
import { Ix, hash } from './pixel';
import { EIN, EIO, EOUT } from './keys';
import { CELL, CineState } from './plume';

/** 0 everything stops and dims; FREEZE the souls leave the band; SWING the attack clips start (of whoever has a combo: its last move); CHARGE the ring collapses; HOLD it is gone: white flash, 4 frames of
 *  hit-stop; IMPACT every blow lands (clip frame 12: 16 frames after SWING, for the hit-stop takes 4); LIFT the dark lifts, the HUD returns; END over. CALM: where the reduced-motion version (HOLD onward) ends. */
export const FREEZE = 6, SWING = 32, CHARGE = 36, HOLD = 44, IMPACT = 48, CALM = 60, LIFT = 64, END = 90;
const ramp = (f: number, a: number, b: number) => Math.max(0, Math.min(1, (f - a) / (b - a)));

/** lift is the band's, sway the target's trembling; hold = the sprites' clocks stand still. calm (prefers-reduced-motion): only the flash, softer, and a 1 px jolt. */
export function crushAt(f: number, calm = false): CineState & { hold: boolean } {
  const hold = f < FREEZE || (f >= HOLD && f < IMPACT), flash = f === HOLD ? 1 : f === HOLD + 1 ? 0.6 : 0;
  if (calm) return { dark: 0, disc: 1, white: flash / 2, lift: 0, sway: 0, quake: f >= IMPACT && f < IMPACT + 4 ? 1 : 0, glow: 0, hold };
  const g = Math.min(f, HOLD - 1), tremble = ramp(g, 12, 16) + ramp(g, CHARGE - 1, CHARGE);
  return {
    dark: 0.72 * ramp(f, 0, FREEZE) * (1 - ramp(f, LIFT, END - 4)), disc: 1, white: flash,
    lift: f < IMPACT ? Math.round(3 * EOUT(ramp(f, FREEZE, FREEZE + 10))) : 0, // they come down with the blow
    sway: f < IMPACT ? Math.round((hash(g >> 1, 3, 7) * 2 - 1) * tremble) : 0,
    quake: f < IMPACT ? 0 : Math.round(6 * (1 - ramp(f, IMPACT, IMPACT + 14))),
    glow: 1, hold,
  };
}
/** The gold glow of the i-th lit figure: 0 the target (it swells until the blow), 1.. the band, one after the other; theirs is spent with the blow. */
export const glowAt = (f: number, i: number) => i ? 1.1 * ramp(f, i, i + 10) * (1 - ramp(f, IMPACT, IMPACT + 12)) : f < IMPACT ? 1.4 * ramp(f, FREEZE, HOLD) : 1.4 * (1 - ramp(f, IMPACT + 4, LIFT + 10));

/** Radius of the wisps' ring round the target: tightening, then falling in. */
export const ringAt = (f: number) => f < CHARGE ? 30 - 8 * ramp(f, 14, CHARGE) : 22 * (1 - EIN(ramp(f, CHARGE, HOLD - 1)));
export const WISPS = 10; // per ally
/** Wisp i of ally m at frame f, relative to the target's chest, or null: from the ally's body (sx, sy) on a bow to its place on the ring, once round and in.
 *  behind: it is passing behind the target. */
export function wispAt(m: number, i: number, f: number, sx: number, sy: number) {
  const k = m * WISPS + i, h = (n: number) => hash(k, n, 53), start = FREEZE + 1 + Math.floor(i * 1.2) + (m % 3), join = start + 13;
  if (f < start || f >= HOLD) return null;
  const e = EIO(ramp(f, start, join)), th = k * 0.618034 * 2 * Math.PI + 0.19 * f + 2.4 * EIN(ramp(f, CHARGE, HOLD - 1)), r = ringAt(f);
  const x0 = sx + (h(1) - 0.5) * 12, y0 = sy + (h(2) - 0.4) * 16, bow = (10 + 16 * h(3)) * Math.sin(Math.PI * e);
  return { x: x0 + (r * Math.cos(th) - x0) * e, y: y0 + (r * 0.5 * Math.sin(th) - y0) * e + bow, a: Math.min(1, (f - start + 1) / 3), behind: e === 1 && Math.sin(th) > 0 };
}

export type Rect = [x: number, y: number, w: number, h: number, cell: number];
const CUTS = [1.5, -1.3, 0.5, -2.6, 2.8, -0.4]; // px across per px up, one per ally
/** The i-th ally's blow: a streak drawn through the target's chest in two frames, white then gold, thinning from its tail; pixel rows. */
export function slashAt(i: number, f: number): Rect[] {
  const age = f - IMPACT - i, s = CUTS[i % CUTS.length], half = Math.round(30 / Math.hypot(1, s)), out: Rect[] = [];
  if (age < 0 || age > 7) return out;
  const head = age === 0 ? 0.6 : 1, tail = Math.max(0, (age - 3) / 5), fat = age < 3 ? 7 : 7 - (age - 2);
  for (let y = half; y >= -half; y--) {
    const t = (half - y) / (2 * half);
    if (t < tail || t > head) continue;
    const step = Math.max(1, Math.ceil(Math.abs(s))), w = Math.max(step, Math.round(fat * Math.sin(Math.PI * t))), x = Math.round(y * s) + ((i * 5) % 7) - 3;
    out.push([x - (w >> 1) - 1, y, w + 2, 1, age < 4 ? GOLD : AMBER]);
    if (age < 5) out.push([x - (w >> 1), y, w, 1, age < 3 ? WHITE_CELL : GOLD]);
  }
  return out;
}
/** Splinters of light thrown out by the blow, slowing and falling. */
export function shardAt(i: number, f: number): Rect | null {
  const age = f - IMPACT, life = 8 + 7 * hash(i, 1, 61), u = age / life;
  if (age < 0 || u >= 1) return null;
  const a = (i / SHARDS + 0.03 * hash(i, 2, 61)) * 2 * Math.PI, d = 8 + (20 + 22 * hash(i, 3, 61)) * EOUT(u), size = u < 0.4 ? 3 : u < 0.75 ? 2 : 1;
  return [d * Math.cos(a), d * 0.8 * Math.sin(a) - 10 * u * u, size, size, u < 0.3 ? WHITE_CELL : u < 0.7 ? GOLD : AMBER];
}
export const SHARDS = 18;

/** Freed soul i at frame f, from the target's chest, or null: it rises, swaying and shrinking; with (tx, ty) it lifts off and is drawn there instead. All are gone before END. */
export function soulAt(i: number, f: number, to?: { x: number; y: number } | null) {
  const h = (n: number) => hash(i, n, 71), born = IMPACT + 3 + ((i * 7) % 15), life = 18 + Math.floor(5 * h(1)), u = (f - born) / life;
  if (u < 0 || u >= 1) return null;
  const x = (h(2) - 0.5) * 26 + 4 * Math.sin(f * 0.25 + 6.28 * h(3)), y = (h(4) - 0.6) * 14 + (22 + 30 * h(5)) * EOUT(u);
  if (to) { const e = EIN(ramp(u, 0.2, 1)); return { x: x + (to.x - x) * e, y: y + (to.y - y) * e, cell: u < 0.35 ? FLAME + ((f >> 2) & 1) : ORB, a: 1 }; }
  return { x, y, cell: u < 0.55 ? FLAME + (((f + i) >> 2) & 1) : u < 0.8 ? ORB : MOTE, a: u < 0.7 ? 1 : 0.6 };
}

/** The total split by ATK, whole numbers that add up to it (an ally who did not join has weight 0; if none did, all of it is the first one's: the leader). */
export function shares(atk: number[], total: number) {
  const sum = atk.reduce((a, b) => a + b, 0), w = sum ? atk : atk.map((_, i) => (i ? 0 : 1));
  let cum = 0, given = 0;
  return w.map(a => { const upTo = Math.round((total * (cum += a)) / (sum || 1)), part = upTo - given; given = upTo; return part; });
}
export const COUNT = 12; // frames of the total's count-up
export const countUp = (total: number, k: number) => Math.round(total * EOUT(ramp(k, 0, COUNT)));

// ---------- pixels ----------

export const FLAME = 0, ORB = 2, MOTE = 3, EMBER = 4, WHITE_CELL = 5, GOLD = 6, AMBER = 7;
const INKS: Record<string, number> = { w: 7, y: 34, g: 22, o: 33 }; // cream white, flame, gold, ember
const STAMPS = [
  ['...o....', '..og....', '..ogo...', '.ogyo.o.', '.oyyggo.', 'ogywyyo.', 'oywwwygo', 'oywwwyo.', '.oyyyo..', '..ooo...'],
  ['....o...', '....go..', '.o.ogo..', '.ogygo..', '.ogyyyo.', '.oyywygo', 'ogywwwyo', '.oywwwyo', '..oyyyo.', '...ooo..'],
  ['.ogo.', 'oywyo', 'gwwwg', 'oywyo', '.ogo.'],
  ['.g.', 'gwg', '.g.'],
  ['oo', 'oo'],
];
/** 16x16 cells in MASTER indices: two flicker frames of a soul's flame, an orb, a mote, an ember, then solid white, gold and amber for the streaks. */
export function soulGlyphs(): Ix[] {
  const cell = (at: (x: number, y: number) => number): Ix => ({ w: CELL, h: CELL, px: Int16Array.from({ length: CELL * CELL }, (_, p) => at(p % CELL, Math.floor(p / CELL))) });
  return [...STAMPS.map(s => cell((x, y) => INKS[s[y - ((CELL - s.length) >> 1)]?.[x - ((CELL - s[0].length) >> 1)] ?? '.'] ?? -1)), ...[7, 34, 33].map(ink => cell(() => ink))];
}
