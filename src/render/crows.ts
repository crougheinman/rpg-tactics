// Svala's crows outside her sprite, as pure maths (no DOM, no Three): the three black birds she flings out of her backflip, the green dust they trail, and the screen of smoke each bursts into at the target.
// Bound by the Bead the green is violet and the smoke darker. For scene.ts to draw like Orm's spell (spell.ts); painted/svala-attack.ts is her own part.
// Frames are 1/30 s steps from the press; lengths are whole buffer pixels, y up. crowAt: from (0, 0), the crow as she lets it go, to (dx, dy), its spot on the target; burstAt, smokeAt: round that spot.
import { Dot, Plot } from './arrow';
import { EOUT, Pt } from './keys';
import { BAYER4, hash } from './pixel';

/** Her clip is CAST frames (1.2 s). Crow i leaves her hand on RELEASES[i] and strikes on IMPACTS[i], FLIGHT frames later however far the target is; its dust hangs in the air for TRAIL more, its smoke is gone SMOKE frames after the
 *  strike, the last of it at END: all is over. */
export const CAST = 36, FLIGHT = 3, HITS = 3, TRAIL = 10, SMOKE = 20, RELEASES = [14, 17, 20], IMPACTS = RELEASES.map(f => f + FLIGHT), END = IMPACTS[HITS - 1] + SMOKE;

/** Where crow i appears, from the middle of her soles on the tile (not lifted, not slid), x toward the target: at the hand the flip carries past on RELEASES[i]. */
export const FROM: Pt[] = [[14, 32], [11, 38], [4, 31]];
/** Where crow i strikes the target, from its chest: not three times the same spot. */
export const SPOTS: Pt[] = [[-3, 5], [4, 0], [-1, -4]];

/** The damage in HITS whole parts that add up to it, the larger ones first: 22 is 8, 7, 7 and 1 is 1, 0, 0. */
export const split = (total: number) => Array.from({ length: HITS }, (_, i) => Math.floor(total / HITS) + +(i < total % HITS));

/** Twice (green, then the Bead's violet): the aura and dust from hot to dark, the crow's black, its sheen, the smoke from light to dark; then white and the beak. */
export const INKS = [
  '#e8ffc8', '#8cf268', '#3cae4c', '#1a5636', '#080b0d', '#1d322c', '#93a586', '#657a62', '#435447', '#26332c',
  '#f0d8ff', '#bc62ff', '#7430c8', '#32125a', '#08050f', '#2c1a3e', '#857a90', '#5b5168', '#3d3549', '#231c2d',
  '#ffffff', '#a8b0a4',
];
export const BEAD = 10; // the first ink of the Bead's half
const HOT = 0, LIGHT = 1, MID = 2, DARK = 3, BLACK = 4, SHEEN = 5, GREY = 6, WHITE = 20, BEAK = 21;
const ramp = (f: number, a: number, b: number) => Math.max(0, Math.min(1, (f - a) / (b - a))), R = Math.round;

// ---------- the crows ----------

/** A crow from the side, flying right: wings up, wings down, wings laid back in the dive. # black, o sheen, e eye, b beak; its middle is CENTRE. */
const CROW = [
  ['..#.......##.....', '..##.....###.....', '..###...###......', '...###.o###......', '...####oo#..###..', '#...###oo#.##e##.', '###..##########bb', '.#############...', '...########......', '.....####........'],
  ['............###..', '##...#####.##e##.', '###############bb', '..##oo#######....', '.....#oo####.....', '.....##.oo##.....', '....##..##o......', '....#...###......', '.......##........', '.......#.........'],
  ['#................', '###..............', '.#####...........', '..##oo###........', '....#oooo##.###..', '##...#######e###.', '###############bb', '..###########....', '....#####........'],
];
const CENTRE: Pt = [8, 5], BOW = [5, 8, -4]; // px each crow's way bulges off the straight line
function bird(p: Plot, x: number, y: number, pose: number, dir: number, el: number, flare: boolean) {
  const b = new Plot(), ink: Record<string, number> = { '#': el + BLACK, o: el + SHEEN, e: el + HOT, b: BEAK };
  CROW[pose].forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.') b.put(dir * (i - CENTRE[0]), CENTRE[1] - j, ink[c]); }));
  b.ring(el + LIGHT, 0.9).ring(el + MID, flare ? 0.55 : 0.3);
  b.each((i, j, ink, a) => p.put(x + i, y + j, ink, a));
}
/** Crow i and its dust: it spreads its wings at (0, 0) on RELEASES[i], is on its way for the next two frames and at (dx, dy) exactly on its impact, whatever the distance, a crow no more; the dust sinks, spreads and thins out. */
export function crowAt(i: number, dx: number, dy: number, f: number, bead: boolean): Dot[] {
  const t = f - RELEASES[i], long = Math.max(Math.abs(dx), Math.abs(dy)), p = new Plot(), el = bead ? BEAD : 0, tall = Math.abs(dx) >= Math.abs(dy), bow = BOW[i] * Math.min(1, long / 48);
  if (t < 0 || t >= FLIGHT + TRAIL) return [];
  const head = (n: number) => Math.min(FLIGHT, n) / FLIGHT, at = (u: number): Pt => { const o = 4 * bow * u * (1 - u); return [R(dx * u + (tall ? 0 : o)), R(dy * u + (tall ? o : 0))]; };
  for (let s = 0; s <= long; s++) {
    const u = s / (long || 1), h = (n: number) => hash(i * 512 + s, n, 37);
    if (u > head(t)) break;
    let age = 0; // frames since it passed here
    while (age < t && head(t - age - 1) >= u) age++;
    if (t > FLIGHT) age = Math.max(age, t - FLIGHT);
    const [x, y] = at(u);
    if (age < 2) for (let o = -1; o <= 1; o++) if (!o || !age) p.put(x + (tall ? 0 : o), y + (tall ? o : 0), el + (o ? MID : age ? MID : LIGHT), o ? 0.5 : 0.7); // the wake
    for (let k = 0; k < 3; k++) { // grains
      const life = 5 + (TRAIL - 5) * h(3 * k), v = age / life, wide = 2 + 3.4 * EOUT(Math.min(1, v));
      if (v >= 1 || h(3 * k + 1) < 0.25) continue;
      const off = (2 * h(3 * k + 2) - 1) * wide, gx = x + R((tall ? 0.3 : 1) * off), gy = y + R((tall ? 1 : 0.3) * off - 0.35 * age), c = el + (v < 0.2 ? HOT : v < 0.45 ? LIGHT : v < 0.75 ? MID : DARK), a = v < 0.5 ? 1 : v < 0.75 ? 0.8 : 0.55;
      p.put(gx, gy, c, a);
      if (k === 0 && v < 0.55 && s % 3 === 0) { p.put(gx + 1, gy, c, a); p.put(gx, gy - 1, el + MID, a); p.put(gx + 1, gy - 1, el + MID, a); } // a coarser one
    }
  }
  if (t < FLIGHT) bird(p, ...at(head(t)), t, dx < 0 ? -1 : 1, el, !t);
  return p.dots();
}

// ---------- the impact ----------

const BLAST = 9, FEATHERS = 7;
/** Crow i bursts, age frames after it struck, round the spot: a flash, a ragged ring of its aura, black feathers flung out. */
export function burstAt(i: number, age: number, bead: boolean): Dot[] {
  const p = new Plot(), el = bead ? BEAD : 0;
  if (age < 0 || age >= BLAST) return [];
  const u = age / BLAST, r = 5 + 11 * EOUT(u);
  for (let y = -17; y <= 17; y++) for (let x = -17; x <= 17; x++) {
    const d = Math.hypot(x, y), th = Math.atan2(y, x), star = d * (1 + 0.45 * Math.cos(4 * th + 0.6 * i)), ragged = d + (1.6 * Math.sin(3 * th + 2 * i) + 1.2 * Math.sin(7 * th + i)) * u;
    if (age < 3 && star < [5, 7, 4][age]) { const deep = star / [5, 7, 4][age]; p.put(x, y, deep < [0.6, 0.35, 0][age] ? WHITE : el + (deep < 0.75 ? HOT : LIGHT)); }
    else if (age && Math.abs(ragged - r) < (age < 4 ? 1.2 : 0.7) && hash(R(th * 6), i, 41) > (age - 3) / 6) p.put(x, y, el + (age < 3 ? LIGHT : age < 6 ? MID : DARK), 0.9);
  }
  if (age) for (let k = 0; k < FEATHERS; k++) {
    const h = (n: number) => hash(i * FEATHERS + k, n, 53), th = 2 * Math.PI * ((k + 0.7 * h(1)) / FEATHERS), d = 5 + (9 + 7 * h(2)) * EOUT(u), x = R(d * Math.cos(th)), y = R(d * Math.sin(th) - 5 * u * u), tilt = h(3) < 0.5 ? 1 : -1;
    for (let n = -1; n <= 1; n++) { p.put(x + n, y + (n === 0 ? 0 : n * tilt), el + (n ? BLACK : SHEEN)); if (n < 1) p.put(x + n, y + 1 + (n === 0 ? 0 : n * tilt), el + (age < 6 ? LIGHT : MID), 0.9); }
  }
  return p.dots();
}

const PUFFS = 11;
/** Puff k of the smoke of crow i, age frames after it struck: it swells out of the spot at once, hangs before the target like a screen, then drifts up and thins. null: not there. */
export function puffAt(i: number, k: number, age: number) {
  const h = (n: number) => hash(i * PUFFS + k, n, 71), born = k % 3, life = SMOKE - born - Math.floor(4 * h(1)), u = (age - born) / life;
  if (u < 0 || u >= 1) return null;
  const th = 2 * Math.PI * ((k + 0.6 * h(2)) / PUFFS), out = (k % 3 ? 11 : 4) * (0.8 + 0.4 * h(3)) * EOUT(Math.min(1, 1.8 * u));
  return { x: R(0.95 * out * Math.cos(th) - SPOTS[i][0] / 2 + 1.4 * Math.sin(0.28 * age + 6 * h(4))), y: R(1.05 * out * Math.sin(th) - SPOTS[i][1] / 2 + (5 + 9 * h(5)) * u * u), r: (3.4 + 1.8 * h(6)) * (0.6 + 0.7 * EOUT(Math.min(1, 2 * u))), u };
}
/** The smoke of crow i: dark green-grey billows lit from the upper left, their rims glowing in the aura's colour at first; ragged at the edge, they thin out pixel by pixel. */
export function smokeAt(i: number, age: number, bead: boolean): Dot[] {
  const p = new Plot(), el = bead ? BEAD : 0;
  for (let k = 0; k < PUFFS; k++) {
    const q = puffAt(i, k, age);
    if (!q) continue;
    for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) {
      const X = q.x + x, Y = q.y + y, d = Math.hypot(x, y) / q.r, lit = (1.2 * y - 0.8 * x) / q.r;
      if (d > 1 || BAYER4[((Y & 3) << 2) + (X & 3)] < 16 * ramp(q.u, 0.5, 1) * (0.45 + d)) continue;
      const tone = lit > 0.75 ? 0 : lit > 0.05 ? 1 : lit > -0.75 ? 2 : 3;
      p.put(X, Y, age < 7 && tone === 3 ? el + (age < 4 ? MID : DARK) : el + GREY + tone, q.u < 0.45 ? 0.92 : q.u < 0.7 ? 0.78 : 0.55);
    }
  }
  return p.dots();
}
