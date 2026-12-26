// Sanctified Verdict, Hild's isolated Soul Crush, as pure data and maths (no DOM, no Three): where the two stand on every frame, what the camera frames, and every effect outside her sprite: the crest of her staff and its flare,
// the motes that wind up round her, the two sigils, the six ribbons and the cage they leave, the spiral back into the halo, the solar core, the pillar, its shards and sparkles. Phases, hits and the hit-stops are sanctified-time.ts,
// her own frames painted/hild-crush.ts, the contract crush-cine.ts. Frames are 1/30 s steps; lengths are whole stage pixels: x right, y up, the ground y = 0, the target's start x = 0. Bound by the Destiny Bead the light is violet-black.
import { Dot, Plot } from './arrow';
import type { Actor, CineSfx, CrushCine, Shot, StageLayer, StagePiece, Victim } from './crush-cine';
import { BEAD, INKS as LIGHT } from './hild-blast';
import { ANIM, EIN, EIO, EOUT, Pt } from './keys';
import { BAYER4, Ix, hash } from './pixel';
import { BARRAGE, COMMAND, END, FLIGHT, GATHER, HITS, LANDS, LEVITATE, PILLAR, RAISE, RIBBONS, SEAL, SOLAR, STEP, SURGE, TOUCHDOWN, clock } from './sanctified-time';

const R = (v: number) => Math.round(v) + 0, TAU = 2 * Math.PI, ramp = (f: number, a: number, b: number) => Math.max(0, Math.min(1, (f - a) / (b - a)));
/** The value of a curve on f: [frame, value] keys, eased from one to the next. */
const curve = (keys: Pt[], f: number, ease = (t: number) => t) => { const i = keys.findIndex(k => k[0] > f), b = keys[i], a = keys[i - 1]; return i < 0 ? keys[keys.length - 1][1] : i === 0 ? b[1] : a[1] + (b[1] - a[1]) * ease((f - a[0]) / (b[0] - a[0])); };
const last = (f: number) => Math.max(0, Math.min(END - 1, clock(f)));

/** The time of loose, slow things: a third of the speed while the solar core swells (109 to 122), every frame a new step. */
export const slow = (f: number) => f < SOLAR ? f : f < COMMAND ? SOLAR + (f - SOLAR) / 3 : f - (2 * (COMMAND - SOLAR)) / 3;

// ---------- the actors ----------

/** Hild: a small step forward as the sweep begins, off the ground from 96 until she touches down again (137 to 143). */
export function leaderAt(f: number): Actor {
  const c = last(f), hover = 1.4 * Math.sin(0.55 * (slow(c) - 103)) * ramp(c, 103, 105) * (1 - ramp(c, 122, 126));
  return { x: R(-66 + 4 * EIO(ramp(c, STEP, 38))), y: R(8 * EIO(ramp(c, LEVITATE, 103)) * (1 - EIO(ramp(c, TOUCHDOWN - 1, 143))) + hover), dir: 1, seen: true };
}

/** The target's chest over its soles: what the ribbons sear. */
export const CHEST: Pt = [0, 13];
const HIT = ANIM.hit[0], DEATH = ANIM.death[0], KO = ANIM.ko[0], TOSSED = DEATH + 18, KNEEL = DEATH + 14, DOWN = 142; // DOWN: it is on the floor again
/** The target: jolted by the ribbons where it stands, held bent under the halo, lifted by the pillar, dropped as the light goes out. */
export function victimAt(f: number, slain: boolean): Victim {
  const c = last(f), n = HITS.filter(h => h.f <= c).length, age = n ? c - HITS[n - 1].f : 99, side = n % 2 ? 1 : -1, at = (x: number, y: number, frame: number): Victim => ({ x: R(x), y: R(y), frame, flash: n > 0 && age < 2 });
  if (!n) return at(0, 0, ANIM.idle[c % ANIM.idle.length]);
  if (c < PILLAR) return at(n < 8 || age < 4 ? side * ([3, 2, 1][age] ?? 0) : c >= SOLAR ? R(0.8 * Math.sin(2.2 * slow(c))) : 0, 0, HIT + Math.min(5, age)); // pressed down by the core: it trembles
  if (c < DOWN) return at(c < 138 ? side * ([2, 1][age] ?? 0) : 0, c < 137 ? 30 * EOUT(ramp(c, PILLAR - 1, 136)) : 30 * (1 - EIN(ramp(c, 136, DOWN))), c < 131 ? DEATH + 16 : c < 138 ? TOSSED + (n % 2) : slain ? DEATH + 20 : TOSSED - 1);
  return at(0, 0, !slain ? KNEEL + Math.max(0, 144 - c) : c < 148 ? DEATH + 22 + (c - DOWN) : KO + (c - 148));
}
const chest = (f: number): Pt => { const v = victimAt(f, false); return [v.x + CHEST[0], v.y + CHEST[1]]; };

/** The luminous crest of her staff from her soles (x forward), key by key: before her chest in prayer, overhead, the wide sweep down and forward, levelled at the target and pulsing, drawn in, upright, then its tip to the ground.
 *  Her clip (painted/hild-crush.ts) is posed to these; tune them here if it differs. */
export const REST: Pt = [9, 21], RAISED: Pt = [6, 36], AIMED: Pt = [21, 17], STAFF_TIP: Pt = [17, 4];
export const CREST: [number, Pt][] = [[0, REST], [5, [6, 25]], [12, [6, 25]], [21, RAISED], [30, RAISED], [35, [17, 31]], [40, [23, 20]], [43, [22, 11]], [46, AIMED], [88, AIMED], [94, [6, 25]], [96, [6, 26]], [104, [6, 30]], [122, [6, 30]], [128, STAFF_TIP], [138, STAFF_TIP], [147, REST], [149, REST]];
export function crestAt(f: number): Pt {
  const c = last(f), i = RIBBONS.filter(r => r <= c).at(-1), up = i === undefined || c >= GATHER ? 0 : [2, 3, 2, 1][c - i] ?? 0; // the wrist pulse at every ribbon
  return [0, 1].map(k => R(curve(CREST.map(([at, p]) => [at, p[k]]), c, EIO) + k * up)) as Pt;
}
/** Her left palm, held out and up from 38 to 88: the small light over it. */
export const HAND: Pt = [10, 15];

// ---------- the camera ----------

export function shotAt(f: number): Shot {
  if (f < RAISE) return { x: -62, y: 20, w: 90, h: 70 };
  if (f < STEP) return { x: -58, y: R(24 + 4 * EIO(ramp(f, RAISE, 24))), ...(f < 20 ? { w: 104, h: 84 } : { w: 92, h: 74 }) };
  if (f < BARRAGE) { const u = EIO(ramp(f, STEP - 1, 38)); return { x: R(-58 + 30 * u), y: R(28 + 17 * u), ...(f < 33 ? { w: 110, h: 86 } : f < 36 ? { w: 130, h: 100 } : { w: 150, h: 112 }) }; }
  if (f < 76) return { x: R(-34 + 10 * EIO(ramp(f, BARRAGE, 75))), y: 46, w: 130, h: 112 }; // the orbit: a drift past the target, a cut nearer, a drift the other way
  if (f < GATHER) return { x: R(-18 - 12 * EIO(ramp(f, 76, 88))), y: 36, w: 108, h: 86 };
  if (f < LEVITATE) return { x: -28, y: 46, w: 126, h: 112 };
  if (f < SOLAR) return { x: -28, y: R(46 + 26 * EIO(ramp(f, LEVITATE - 1, 107))), w: 126, h: f < 98 ? 130 : 160 };
  if (f < COMMAND) return { x: 0, y: R(58 + 28 * EIO(ramp(f, SOLAR, 122))), ...(f < 113 ? { w: 124, h: 104 } : f < 118 ? { w: 108, h: 88 } : { w: 92, h: 74 }) };
  if (f < PILLAR) { const u = EIO(ramp(f, COMMAND - 1, 128)); return { x: R(-26 * u), y: R(86 - 26 * u), ...(f < 125 ? { w: 124, h: 104 } : { w: 150, h: 150 }) }; }
  const u = EIO(ramp(f, 140, 147));
  return { x: R(-26 - 10 * u), y: R(60 - 26 * u), ...(f < 142 ? { w: 150, h: 150 } : f < 144 ? { w: 146, h: 118 } : { w: 140, h: 90 }) };
}
const QUAKES: [number, number[]][] = [...HITS.slice(0, 8).map((h): [number, number[]] => [h.f, [1]]), [LANDS[5], [2, 1]], [PILLAR, [6, 9, 8]], [132, [7, 6]], [134, [6, 6]], [136, [6, 4, 3, 2, 2, 1, 1]]];
/** px of screen shake: a tremor per ribbon, the pillar hard; nothing in the slow climax. */
export const quakeAt = (f: number) => Math.max(0, ...QUAKES.map(([at, q]) => q[f - at] ?? 0));
/** White on two frames only, as the pillar strikes; black: in from the dark at the start, out at the end. */
export const veilAt = (f: number) => ({ white: f === PILLAR ? 0.85 : f === PILLAR + 1 ? 0.45 : 0, black: [0.7, 0.35][f] ?? (f >= END ? 1 : [0.35, 0.7, 1][f - END + 3] ?? 0) });

// ---------- colours and brushes ----------

/** Hild's light from white to dark and its dust, then the same for the Bead, whose light is black at heart: the very inks of her blast. */
export const INKS = LIGHT;
export { BEAD };
const WHITE = 0, HOT = 1, PALE = 2, GOLD = 3, AMBER = 4, DARK = 5;
const el = (tone: number, bead: boolean) => (bead ? BEAD : 0) + tone, lit = (tone: number, bead: boolean) => (bead ? BEAD + Math.max(1, tone) : tone); // lit: a speck or a line is never black, it would be lost

/** Dots built row by row, wide soft runs under narrow bright ones: far fewer quads than a Plot. */
class Rows { readonly out: Dot[] = []; span(y: number, from: number, to: number, ink: number, a: number) { const x = R(from), w = R(to) - x + 1; if (w > 0 && a > 0) this.out.push({ x, y, w, ink, a }); } }
/** A flat disc or ellipse of light. */
function glow(rows: Rows, rx: number, ry: number, ink: number, a: number, x = 0, y = 0) { for (let j = -Math.floor(ry); j <= ry; j++) { const w = rx * Math.sqrt(Math.max(0, 1 - (j / (ry + 0.3)) ** 2)); rows.span(R(y) + j, x - w, x + w, ink, a); } }
/** A star of light: long upright and level rays, short slanting ones. */
function star(p: Plot, x: number, y: number, ray: number, core: number, rim: number, slant = 0.5) {
  for (let j = -ray; j <= ray; j++) for (let i = -ray; i <= ray; i++) {
    const a = Math.abs(i), b = Math.abs(j), m = Math.max(a, b), long = Math.min(a, b) <= (1 - m / (ray + 0.5)) * 1.8, short = a === b && m <= ray * slant, round = Math.hypot(i, j) <= ray * 0.28;
    if (round || long || short) p.put(x + i, y + j, m > ray * 0.6 || (short && !round) ? rim : core);
  }
}
/** A ring lying flat, from its middle; near: the half before what stands in it. */
function hoop(p: Plot, rx: number, ry: number, ink: number, a: number, near?: boolean, gap = 0, seed = 0) {
  const n = Math.ceil(7 * rx);
  for (let k = 0; k < n; k++) { const th = (TAU * k) / n; if ((near === undefined || Math.sin(th) < 0 === near) && hash(R(k / 5), seed, 19) >= gap) p.put(R(rx * Math.cos(th)), R(ry * Math.sin(th)), ink, a); }
}

// ---------- phase 1: the crest and the motes ----------

/** The crest's glow: how far it reaches. A dim breath in prayer, the flare as it ignites (18 to 24), a beat at every ribbon, bright while light pours from it. */
const SHINE: Pt[] = [[0, 2], [12, 3], [17, 4], [19, 15], [21, 13], [25, 7], [46, 6], [88, 6], [95, 9], [98, 11], [122, 8], [128, 9], [138, 4], [147, 0]];
export const shineAt = (f: number) => curve(SHINE, f) + (RIBBONS.includes(f) ? 5 : RIBBONS.includes(f - 1) ? 3 : 0) + (f > 24 && f < COMMAND ? (f >> 1) % 2 : 0);
/** The light of the crest, from crestAt: a halo, a star, and at the flare two rings that run out and a wheel of thin rays. */
export function crestLight(f: number, bead: boolean): Dot[] {
  const r = shineAt(f), rows = new Rows(), p = new Plot(), age = f - 18;
  if (r < 1 || f >= END) return [];
  glow(rows, r * 0.9, r * 0.9, el(GOLD, bead), 0.16); glow(rows, r * 0.55, r * 0.55, el(PALE, bead), 0.3);
  if (age >= 0 && age < 9) {
    for (let k = 0; k < 12; k++) { const th = (TAU * (k + 0.5)) / 12 + 0.03 * age, a = 6 + 2.4 * age, b = a + (k % 2 ? 15 : 9) * (1 - age / 9); for (let d = a; d < b; d++) p.put(R(d * Math.cos(th)), R(d * Math.sin(th)), lit(d > b - 3 ? GOLD : PALE, bead), 0.9 - 0.06 * age); }
    for (const late of [0, 3]) if (age >= late) { const d = 5 + 22 * EOUT((age - late) / 9); hoop(p, d, d, lit(late ? GOLD : HOT, bead), 0.9 - 0.08 * age, undefined, 0.09 * (age - late), late); }
  }
  if (r > 2.5) star(p, 0, 0, R(r), lit(WHITE, bead), lit(GOLD, bead)); else p.put(0, 0, lit(HOT, bead));
  return [...rows.out, ...p.dots()];
}
/** The breeze of light round her, from her soles: golden motes that wind up in a helix, each with its tail; thin in prayer, thick from 25 and while she floats (slow from 109). near: those before her. */
export function motesAt(f: number, near: boolean, bead: boolean): Dot[] {
  const p = new Plot(), t = slow(f);
  for (let k = 0; k < 126; k++) {
    const h = (n: number) => hash(k, n, 61), born = k < 26 ? -8 + k * 5 : k < 80 ? 13 + (k - 26) * 0.5 : LEVITATE - 3 + (k - 80) * 0.45, life = 15 + 6 * h(1), u = (t - born) / life; // a few always, a gust from 13 to 40, another from 93 to the end of the slow motion
    if (u < 0 || u >= 1) continue;
    for (let tail = 4; tail >= 0; tail--) {
      const v = u - tail * 0.028, th = TAU * ((k * 0.382) % 1) + 6.5 * v, r = 9 + 7 * h(2) + 5 * v, y = R(-3 + (40 + 16 * h(3)) * v ** 1.2 + 0.25 * r * Math.sin(th));
      if (v < 0 || Math.sin(th) < 0 !== near) continue;
      p.put(R(r * Math.cos(th)), y, lit([u < 0.7 ? WHITE : PALE, PALE, GOLD, GOLD, AMBER][tail], bead), [1, 0.9, 0.7, 0.5, 0.35][tail] * (u > 0.8 ? 0.6 : 1));
    }
    if (h(5) < 0.3 && u > 0.2 && u < 0.7) { const th = TAU * ((k * 0.382) % 1) + 6.5 * u, r = 9 + 7 * h(2) + 5 * u, x = R(r * Math.cos(th)), y = R(-3 + (40 + 16 * h(3)) * u ** 1.2 + 0.25 * r * Math.sin(th)); if (Math.sin(th) < 0 === near) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.put(x + i, y + j, lit(GOLD, bead), 0.8); }
  }
  return p.dots();
}

// ---------- phase 2: the sweep and the two sigils ----------

/** The veil of light her crest leaves behind on the sweep (31 to 50) and as she lowers it (123 to 131), in stage coordinates. */
export function sweepAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), from = f < 60 ? STEP : COMMAND, to = f < 60 ? 46 : 128, c = Math.min(f, to), back = 7 - Math.max(0, f - to) * 1.6;
  if (f < from || f > to + 4) return [];
  for (let s = 0; s <= 1; s += 0.012) {
    const g = c - back * (1 - s), i = Math.floor(g), w = 3.4 * s;
    if (g < from) continue;
    const a = leaderAt(i), b = leaderAt(i + 1), [ax, ay] = crestAt(i), [bx, by] = crestAt(i + 1), x = R(a.x + ax + (b.x + bx - a.x - ax) * (g - i)), y = R(a.y + ay + (b.y + by - a.y - ay) * (g - i));
    for (let j = -Math.floor(w); j <= w; j++) for (let k = -Math.floor(w); k <= w; k++) if (Math.hypot(j, k) <= w) p.put(x + k, y + j, lit(Math.hypot(j, k) < w * 0.45 ? HOT : s > 0.6 ? PALE : GOLD, bead), 0.25 + 0.6 * s);
  }
  return p.dots();
}
/** The small light that hovers over her open palm (45 to 88). */
export function palmAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), on = f >= 45 && f < GATHER, y = 5 + R(Math.sin(0.4 * f));
  if (on) star(p, 0, y, f < 48 ? 1 : 3, lit(WHITE, bead), lit(GOLD, bead), 0.3);
  return p.dots();
}

/** The middles of the two seals: on the floor under the target, and high above it. */
export const FLOOR: Pt = [0, -5], HALO: Pt = [0, 90];
const POP = [0.35, 0.85, 1.22, 1.08], LOCK = 52; // the halo's first frame
const pop = (age: number) => (age < 0 ? 0 : POP[age] ?? 1);
/** How big each seal is on f (1 = 27 x 7 and 27 x 9 px): they snap in, the upper one swells with the core, both are gone after the pillar. */
export const sealAt = (f: number) => (f >= PILLAR ? 0 : pop(f - SEAL));
export const haloAt = (f: number) => f < LOCK || f > 143 ? 0 : f < 60 ? pop(f - LOCK) : curve([[SOLAR, 1], [122, 1.45], [128, 1.15], [129, 1.6], [143, 1.95]], f);
const spin = (f: number) => 0.045 * slow(f);
/** The sacred seal lying flat, from its middle: two rings with ticks between them, a six-pointed star with a light on every point, a ring and a sun at its heart. turn: how far it has turned (the halo mirrors the floor's). */
export function sigilAt(rx: number, ry: number, turn: number, bright: number, bead: boolean): Dot[] {
  const rows = new Rows(), p = new Plot(), a = Math.min(1, bright), pen = (u: number, v: number, ink: number, al: number) => p.put(R(u * rx), R(v * ry), lit(ink, bead), al * a);
  if (rx < 2) return [];
  const circle = (r: number, ink: number, al: number) => { const n = Math.ceil(7.5 * r * rx); for (let k = 0; k < n; k++) pen(r * Math.cos((TAU * k) / n), r * Math.sin((TAU * k) / n), ink, al); };
  const line = (th0: number, r0: number, th1: number, r1: number, ink: number, al: number) => { const n = Math.ceil(rx * 2); for (let k = 0; k <= n; k++) { const t = k / n; pen((1 - t) * r0 * Math.cos(th0) + t * r1 * Math.cos(th1), (1 - t) * r0 * Math.sin(th0) + t * r1 * Math.sin(th1), ink, al); } };
  glow(rows, rx * 1.18, ry * 1.25, el(AMBER, bead), 0.16 * a); glow(rows, rx, ry, el(GOLD, bead), 0.22 * a); glow(rows, rx * 0.45, ry * 0.45, el(PALE, bead), 0.3 * a);
  for (let k = 0; k < 12; k++) line(turn + (TAU * k) / 12, 0.84, turn + (TAU * k) / 12, 1, GOLD, 0.8);
  for (let k = 0; k < 6; k++) line(turn + (TAU * k) / 6, 0.8, turn + (TAU * (k + 2)) / 6, 0.8, GOLD, 1);
  circle(0.36, PALE, 0.9); circle(0.8, AMBER, 0.9); circle(1, HOT, 1);
  for (let k = 0; k < 6; k++) { const x = R(0.8 * rx * Math.cos(turn + (TAU * k) / 6)), y = R(0.8 * ry * Math.sin(turn + (TAU * k) / 6)); for (const [i, j] of [[-1, 0], [1, 0], [0, 0]]) p.put(x + i, y + j, lit(WHITE, bead), a); }
  for (let i = -2; i <= 2; i++) p.put(i, 0, lit(WHITE, bead), a); p.put(0, 1, lit(WHITE, bead), a); p.put(0, -1, lit(WHITE, bead), a);
  return [...rows.out, ...p.dots()];
}
/** The seals' birth, in stage coordinates: rings that leave each as it snaps in, and between them the shaft of light by which the lower one throws the upper into the sky (49 to 57). */
export function lockAt(f: number, bead: boolean): Dot[] {
  const rows = new Rows(), p = new Plot(), rise = ramp(f, 48, LOCK), u = (f - 49) / 9;
  if (u >= 0 && u < 1) for (let y = 0; y <= R(HALO[1] * rise); y++) { const w = 24 * (1 - 0.35 * u) * Math.sqrt(Math.min(1, (R(HALO[1] * rise) - y + 1) / 14)); rows.span(y, -w, w, el(GOLD, bead), 0.2 * (1 - u)); if (u < 0.8) rows.span(y, -2 * (1 - u), 2 * (1 - u), el(HOT, bead), 0.8 * (1 - u)); }
  for (const [from, [, cy], ry] of [[SEAL + 2, FLOOR, 0.26], [LOCK + 2, HALO, 0.34]] as [number, Pt, number][]) {
    const v = (f - from) / 6, q = new Plot();
    if (v < 0 || v >= 1) continue;
    hoop(q, 27 + 26 * EOUT(v), (27 + 26 * EOUT(v)) * ry, lit(v < 0.4 ? WHITE : v < 0.7 ? PALE : GOLD, bead), 0.95 - 0.6 * v, undefined, 0.4 * v);
    q.each((x, y, ink, a) => p.put(x, y + cy, ink, a));
  }
  return [...rows.out, ...p.dots()];
}

// ---------- phase 3: the ribbons, the cage, the spiral ----------

/** Where each ribbon leaves the halo (angle on its rim) and the x at which it runs through the target into the floor. */
const RIM = [2.75, 0.45, 5.6, 3.75, 1.35, 4.95], STRIKE = [-3, 3, -1, 4, -4, 1], rimAt = (i: number, turn = 0): Pt => [R(HALO[0] + 25 * Math.cos(RIM[i] + turn)), R(HALO[1] + 8 * Math.sin(RIM[i] + turn))];
/** The point of ribbon i on f: at the halo's rim as it is loosed, in the seal, through the target, exactly on LANDS[i], the frame before still over its head. */
export function ribbonHead(i: number, f: number): Pt {
  const u = curve([[0, 0], [1, 0.33], [2, 0.61], [FLIGHT, 1]], f - RIBBONS[i]), [x, y] = rimAt(i);
  return [R(x + (STRIKE[i] - x) * EOUT(u)), R(y + (FLOOR[1] - y) * u)];
}
/** Ribbon i in stage coordinates: a slender blinding strip that bows in over the target and waves a little, a gold thread wound about it; from the frame after the landing it wears thin and runs out from above. */
export function ribbonAt(i: number, f: number, bead: boolean): Dot[] {
  const rows = new Rows(), t = f - RIBBONS[i], old = Math.max(0, t - FLIGHT);
  if (t < 0 || old > 4 || f >= GATHER) return [];
  const [x0, y0] = rimAt(i), [x1, y1] = ribbonHead(i, LANDS[i]), head = ribbonHead(i, f)[1], wide = [1.5, 1.5, 1.2, 0.8, 0.3][old], top = R(y0 - (y0 - y1) * [0, 0, 0.15, 0.45, 0.75][old]);
  for (let y = top; y >= head; y--) {
    const v = (y0 - y) / (y0 - y1), x = x0 + (x1 - x0) * EOUT(v) + 2.4 * Math.sin(9 * v - 0.9 * f + i) * Math.sin(Math.PI * v) * (t < FLIGHT ? 1 : 0.7), w = Math.max(0, Math.min(wide, (y - head) * 0.5 + 0.6)), th = R(x + (w + 3) * Math.sin(0.33 * y + 1.3 * f + i));
    rows.span(y, x - w - 2, x + w + 2, el(GOLD, bead), 0.4); rows.span(y, x - w, x + w, el(old > 2 ? PALE : WHITE, bead), 1);
    if (old < 3) rows.span(y, th, th, lit(AMBER, bead), 0.9);
  }
  if (t < 2) { const p = new Plot(); star(p, x0, y0, 7 - 3 * t, lit(WHITE, bead), lit(GOLD, bead)); return [...rows.out, ...p.dots()]; }
  return rows.out;
}
/** The cage: every ribbon that has landed leaves an upright bar of light between the two rims; a brighter glint runs down it. near: the bars before the target. */
export function cageAt(f: number, near: boolean, bead: boolean): Dot[] {
  const rows = new Rows();
  if (f >= GATHER) return [];
  RIBBONS.forEach((from, i) => {
    const age = f - from - 1, [x, top] = rimAt(i);
    if (age < 0 || Math.sin(RIM[i]) < 0 !== near) return;
    const foot = R(FLOOR[1] + 6 * Math.sin(RIM[i])), low = R(top - (top - foot) * Math.min(1, (age + 1) / 3)), glint = top - ((f * 7 + i * 31) % (top - foot)), flick = hash(i, f >> 1, 13) < 0.2 ? 0.25 : 0.45;
    for (let y = top; y >= low; y--) { const on = Math.abs(y - glint) < 4; rows.span(y, x, x, lit(on ? WHITE : near ? PALE : GOLD, bead), on ? 0.95 : age < 3 ? 0.8 : flick); }
  });
  return rows.out;
}
/** What ribbon hit i (0 to 7) does to the target, from its chest: a star that sears, splinters thrown up and out; on the floor the seal flares in a small ring. */
export function searAt(i: number, f: number, bead: boolean): Dot[] {
  const age = clock(f) - HITS[i].f, p = new Plot(), u = age / 7;
  if (f < HITS[i].f || age < 0 || u >= 1) return [];
  hoop(p, 6 + 16 * EOUT(u), (6 + 16 * EOUT(u)) * 0.26, lit(u < 0.4 ? HOT : GOLD, bead), 0.9 - 0.6 * u); const floor = new Plot(); p.each((x, y, ink, a) => floor.put(x, y - CHEST[1] + FLOOR[1], ink, a));
  for (let k = 0; k < 12; k++) {
    const h = (n: number) => hash(i * 32 + k, n, 43), th = (TAU * (k + 0.8 * h(1))) / 12, d = 4 + 20 * (0.4 + 0.6 * h(2)) * EOUT(ramp(age + 1, 0, 7)), long = Math.max(1, R(4 * (1 - u)));
    for (let n = 0; n < long; n++) floor.put(R((d - n) * Math.cos(th)), R((d - n) * Math.sin(th) + 5 * u - 8 * u * u), lit(n > 1 ? GOLD : u < 0.45 ? WHITE : PALE, bead), n > 1 ? 0.8 : 1);
  }
  if (age < 3) star(floor, 0, 0, 10 - 3 * age, lit(WHITE, bead), lit(age ? GOLD : PALE, bead));
  return floor.dots();
}
/** 89 to 97: the six strands of light tear off the floor, wind upward and inward and run together in the middle of the halo. In stage coordinates. */
export function spiralAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), u = (f - GATHER + 1) / 8;
  if (u <= 0 || u > 1.25) return [];
  for (let i = 0; i < 6; i++) for (let s = 0; s <= 1; s += 0.008) {
    const q = 1.45 * u - 0.55 * (1 - s);
    if (q < 0 || q > 1) continue;
    const th = RIM[i] + 4.6 * q * q, r = 25 * (1 - q) ** 0.75, x = R(HALO[0] + r * Math.cos(th)), y = R(FLOOR[1] + (HALO[1] - FLOOR[1]) * Math.min(1, 1.12 * q) ** 0.8 + 0.3 * r * Math.sin(th)), w = s > 0.75 ? 2 : s > 0.4 ? 1 : 0;
    for (let k = 0; k <= w; k++) p.put(x + k, y, lit(s > 0.7 ? WHITE : s > 0.35 ? PALE : GOLD, bead), 0.35 + 0.65 * s);
  }
  return p.dots();
}

// ---------- phase 4: the light into the sky, the solar core ----------

/** The light that pours from her crest into the sky (96 to 124), from the crest up to `top` px above it. */
export function pourAt(f: number, top: number, bead: boolean): Dot[] {
  const rows = new Rows(), w = curve([[LEVITATE - 1, 0], [100, 5], [108, 6], [121, 3], [125, 0]], f), head = Math.min(top, R(40 * (f - LEVITATE + 1))), t = slow(f);
  if (w <= 0) return [];
  for (let y = 2; y <= head; y++) {
    const open = Math.min(1, 0.25 + y / 26), beat = 0.85 + 0.15 * Math.sin(0.3 * y - 1.7 * t), half = w * open;
    rows.span(y, -half * 1.9, half * 1.9, el(GOLD, bead), 0.14);
    rows.span(y, -half * beat, half * beat, el(PALE, bead), 0.45);
    rows.span(y, -half * 0.35, half * 0.35, el(bead || beat > 0.8 ? WHITE : HOT, bead), 0.95);
  }
  return rows.out;
}
/** The core's radius over the target: a seed as the spiral closes, then it swells and beats through the slow motion, and draws in just before it falls. */
export const coreAt = (f: number) => f < 93 || f >= PILLAR ? 0 : curve([[92, 0], [96, 5], [108, 8], [122, 25], [125, 24], [128, 13]], f) + (f >= SOLAR ? 1.5 * Math.sin(2.1 * slow(f)) : 0);
/** The blazing core and its flare, from HALO: a white disc in gold with a wreath of flames, waves of pressure, a great cross of light and the ghosts of a lens. */
export function solarAt(f: number, bead: boolean): Dot[] {
  const r = coreAt(f), rows = new Rows(), p = new Plot(), t = slow(f), full = ramp(f, SOLAR, 122);
  if (r <= 0) return [];
  glow(rows, r * 1.9 + 4, r * 1.9 + 4, el(AMBER, bead), 0.12); glow(rows, r * 1.45 + 2, r * 1.45 + 2, el(GOLD, bead), 0.2);
  if (f >= SOLAR) for (let k = 0; k < 2; k++) { const v = ((t - SOLAR) / 4 + k * 0.5) % 1, d = r + 4 + 26 * v; hoop(p, d, d, lit(v < 0.4 ? PALE : GOLD, bead), 0.7 * (1 - v), undefined, 0.3 * v, k); }
  const m = Math.ceil(r * 1.45), arms = 14;
  for (let y = -m; y <= m; y++) for (let x = -m; x <= m; x++) {
    const d = Math.hypot(x, y), th = Math.atan2(y, x), wave = 0.5 + 0.5 * Math.sin(arms * th + 0.5 * t + 1.4 * Math.sin(3 * th - 0.35 * t)), rim = r * (0.86 + (r > 7 ? 0.42 * wave ** 3 : 0));
    if (d <= rim) p.put(x, y, el(d < r * 0.62 ? WHITE : d < r * 0.74 ? HOT : d < r * 0.87 ? PALE : d < rim - 1.4 ? GOLD : AMBER, bead), 1);
  }
  const long = f < SOLAR ? 10 + 3 * (f - 93) : 40 + 44 * full + 5 * Math.sin(2.1 * t); // the flare: a level blade, an upright one, two slanting
  if (f >= 96) {
    for (let y = -2; y <= 2; y++) { const w = long * [1, 0.55, 0.22][Math.abs(y)]; rows.span(y, -w, w, lit(y ? PALE : HOT, bead), y ? 0.45 : 0.9); }
    for (let y = -R(long * 0.62); y <= long * 0.62; y++) { const w = 1.6 * (1 - Math.abs(y) / (long * 0.62)); rows.span(y, -w, w, lit(HOT, bead), 0.8); }
    for (let d = r; d < r + 5 + 15 * full; d++) for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) p.put(R(i * d * 0.71), R(j * d * 0.71), lit(PALE, bead), 0.7);
  }
  if (f >= SOLAR) for (const [k, d, s, ink] of [[0, 34, 3, PALE], [1, 47, 6, AMBER], [2, 60, 2, HOT], [3, -40, 4, GOLD]]) glow(rows, s, s, el(ink, bead), 0.3 * full, R(d * 0.8 + k), R(-d * 0.52)); // ghosts, along a line through the core
  return [...rows.out, ...p.dots()];
}
/** The pressure of the core on what is under it, from HALO down to the floor: a wide pale cone that draws together into a needle on 128. */
export function pressAt(f: number, bead: boolean): Dot[] {
  const rows = new Rows(), w = curve([[SOLAR, 3], [122, 17], [125, 12], [128, 1]], f), a = curve([[SOLAR, 0.1], [122, 0.24], [128, 0.85]], f);
  if (f < SOLAR || f >= PILLAR) return [];
  for (let y = 0; y <= HALO[1] + 3; y++) { const v = y / HALO[1], half = w * (0.7 + 0.5 * v); rows.span(-y, -half, half, el(PALE, bead), a); if (w > 3) rows.span(-y, -half * 0.45, half * 0.45, el(HOT, bead), a * 0.7); }
  return rows.out;
}
/** Dust of gold and white that streams down out of the halo (93 to 136), in stage coordinates; a third as fast in the slow motion. */
export function fallAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), t = slow(f), n = R(46 * ramp(f, 93, 104) * (1 - ramp(f, 131, 137)));
  for (let k = 0; k < n; k++) {
    const h = (i: number) => hash(k, i, 67), life = 16 + 14 * h(1), u = ((t + 40 * h(2)) % life) / life, x = R(62 * (h(3) - 0.5) * (0.6 + 0.6 * u) + 1.5 * Math.sin(0.3 * t + 6 * h(4))), y = R(HALO[1] - 2 - 90 * u ** 1.15), long = 1 + Math.floor(4 * h(5));
    for (let j = 0; j < long; j++) p.put(x, y + j, lit(j ? GOLD : h(6) < 0.5 ? WHITE : PALE, bead), (j ? 0.55 : 1) * (u > 0.85 ? 0.5 : 1));
    if (h(6) < 0.25) { p.put(x + 1, y, lit(GOLD, bead), 0.8); p.put(x - 1, y, lit(GOLD, bead), 0.8); }
  }
  return p.dots();
}

// ---------- phase 5: the pillar and what it leaves ----------

/** Half the breadth of the pillar: there from 129, it beats on every hit and closes from 137. */
export const pillarAt = (f: number) => f < PILLAR || f > 144 ? 0 : curve([[129, 27], [131, 31], [132, 35], [133, 31], [134, 35], [135, 31], [136, 34], [138, 25], [141, 11], [144, 1]], f);
/** The pillar from the floor's middle (x 0, y 0) to `top`: a white column with running edges of gold, flared at its foot; as it closes the target shows in it as a shadow. */
export function columnAt(f: number, top: number, bead: boolean): Dot[] {
  const rows = new Rows(), w = pillarAt(f), fade = 1 - 0.75 * ramp(f, 137, 145), core = f < 132 ? 1 : f < 137 ? 0.86 : 0.6 * fade;
  if (!w) return [];
  for (let y = -10; y <= top; y++) {
    const foot = y < 26 && f < 138 ? 15 * ((26 - y) / 36) ** 2.4 : 0, below = y < 0 ? Math.sqrt(Math.max(0, 1 - (y / 11) ** 2)) : 1; // it stands on the floor in a rounded foot
    const l = (w + foot + 0.9 * Math.sin(0.21 * y + 1.9 * f) + 1.2 * Math.sin(0.61 * y + 2.7 * f)) * below, r = (w + foot + 0.9 * Math.sin(0.19 * y + 2.1 * f + 2) + 1.2 * Math.sin(0.57 * y + 2.5 * f + 1)) * below;
    rows.span(y, -l * 1.18 - 3, r * 1.18 + 3, el(AMBER, bead), 0.2 * fade);
    rows.span(y, -l, r, el(GOLD, bead), 0.75 * fade); rows.span(y, -l * 0.84, r * 0.84, el(PALE, bead), 0.9 * fade); rows.span(y, -l * 0.68, r * 0.68, el(WHITE, bead), core);
  }
  for (let k = 0; k < 15; k++) { // streaks that rush down in it
    const x = R((k / 14 - 0.5) * 1.6 * w), y0 = Math.floor(top - ((f * 37 + 90 * hash(k, 1, 7)) % (top + 40))), long = 14 + R(24 * hash(k, 2, 7));
    for (let y = Math.max(0, y0); y < Math.min(top, y0 + long); y++) rows.span(y, x, x + (k % 3 ? 0 : 1), el(bead ? AMBER : k % 2 ? GOLD : PALE, bead), 0.7 * fade);
  }
  return rows.out;
}
/** The shock of the pillar over the floor, from FLOOR: two rings, the second on 134; near: the half before the target. On raw frames: they run on in the hit-stop. */
export function shockAt(f: number, near: boolean, bead: boolean): Dot[] {
  const p = new Plot();
  for (const [from, far] of [[PILLAR, 112], [134, 84]]) {
    const u = (f - from + 1) / 12, r = 18 + far * EOUT(Math.min(1, u));
    if (u <= 0 || u >= 1) continue;
    for (let d = 0; d < (u < 0.35 ? 4 : u < 0.7 ? 3 : 1); d++) hoop(p, r - d, (r - d) * 0.2, lit(d === 0 ? (u < 0.6 ? WHITE : PALE) : d === 1 ? PALE : GOLD, bead), 0.95 - 0.6 * u, near, u > 0.5 ? (u - 0.5) * 1.2 : 0, d);
  }
  return p.dots();
}
/** The burnt outline of the floor's seal, from FLOOR: it cools where the pillar struck it (129 to 147). */
export function scorchAt(f: number, bead: boolean): Dot[] {
  const age = clock(f) - PILLAR, p = new Plot();
  if (f < PILLAR || f >= 148) return [];
  for (const r of [27, 21.5]) hoop(p, r, r * 0.26, lit(age < 6 ? GOLD : age < 12 ? AMBER : DARK, bead), 0.8 * (1 - ramp(age, 8, 20)) + 0.05, undefined, 0.25 + 0.03 * age, r);
  return p.dots();
}
/** The floor's seal in pieces, from FLOOR: shards of it flung up and out, turning, falling back. They hang still in the hit-stop, and pass behind Hild. */
export function shardsAt(f: number, bead: boolean): Dot[] {
  const age = clock(f) - PILLAR, p = new Plot();
  if (f < PILLAR || f >= 148) return [];
  for (let k = 0; k < 56; k++) {
    const h = (n: number) => hash(k, n, 101), life = 12 + 9 * h(1), u = (age + 0.6) / life, th = (TAU * (k + 0.6 * h(2))) / 56, out = 38 + (12 + 60 * h(3)) * EOUT(Math.min(1, u)), x = R(out * Math.cos(th)), y = R(6 * Math.sin(th) + (70 + 90 * h(4)) * u * (1 - u)), size = u < 0.35 && k % 3 === 0 ? 5 : u < 0.6 ? 4 : 2, face = Math.floor(age * 0.7 + 4 * h(5)) % 4;
    if (u >= 1) continue;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (face === 0 ? i <= j : face === 1 ? i >= j : face === 2 ? j < size / 2 : i < size / 2) p.put(x + i, y + j, lit(i + j === 0 ? WHITE : u < 0.45 ? PALE : u < 0.8 ? GOLD : AMBER, bead), 1);
  }
  return p.dots();
}
/** Golden sparkles that the pillar leaves in the air (from 136 to the end), in stage coordinates: they drift down, sway and twinkle. */
export function sparklesAt(f: number, bead: boolean): Dot[] {
  const p = new Plot();
  for (let k = 0; k < 64; k++) {
    const h = (n: number) => hash(k, n, 71), age = f - 135 - Math.floor(6 * h(1)), x = R(70 * (h(2) - 0.5) + 2 * Math.sin(0.3 * f + 6 * h(3)) + (h(2) - 0.5) * 1.6 * age), y = R(4 + 120 * h(4) ** 1.3 - (0.5 + 0.8 * h(5)) * age), dim = (f + 3 * k) % 7;
    if (age < 0 || f >= END || y < -4) continue;
    p.put(x, y, lit(dim < 2 ? WHITE : dim < 5 ? PALE : GOLD, bead), age > 9 ? 0.75 : 1);
    if (k % 3 === 0 && dim < 4) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { p.put(x + i, y + j, lit(GOLD, bead), 0.85); if (dim === 0) p.put(x + 2 * i, y + 2 * j, lit(AMBER, bead), 0.7); }
  }
  return p.dots();
}
/** The light under her soles while she floats, on the floor from (her x, 0), and the soft ring as she touches down (142). */
export function hemAt(f: number, bead: boolean): Dot[] {
  const rows = new Rows(), p = new Plot(), a = ramp(f, LEVITATE, 101) * (1 - ramp(f, 138, 144)), u = (f - 142) / 7;
  if (a > 0) { glow(rows, 15, 4, el(GOLD, bead), 0.25 * a, 0, -3); glow(rows, 9, 2, el(PALE, bead), 0.35 * a, 0, -3); }
  if (u >= 0 && u < 1) hoop(p, 8 + 18 * EOUT(u), 2 + 4 * EOUT(u), lit(u < 0.5 ? HOT : GOLD, bead), 0.9 - 0.7 * u);
  return [...rows.out, ...p.dots().map(d => ({ ...d, y: d.y - 3 }))];
}

// ---------- the backdrop ----------

export const BACK_W = 256, BACK_H = 192;
/** Where the backdrop hangs: its column 128 is stage x = 0 (it repeats every 256), the row GROUND_ROW is the first below y = 0, the lit edge of the floor. */
export const BACK_X = 128, GROUND_ROW = 152;
/** A cathedral at dusk: dark piers with lancet windows between them (one every 64 px), rose-gold light low in the glass, soft slanting rays with dust in them, a pale marble floor that takes the light of the windows. First and last row are one colour each. */
export function backdrop(): Ix {
  const px = new Int16Array(BACK_W * BACK_H), BAY = 64, wall = [0, 0, 1, 1, 2, 3], glass = [1, 23, 19, 20, 17, 17], floor = [4, 3, 3, 2, 2, 1, 1];
  const mix = (tones: number[], v: number, x: number, y: number) => { const i = Math.floor(v), k = (v - i) * 16 > BAYER4[((y & 3) << 2) + (x & 3)] + 0.5 ? 1 : 0; return tones[Math.max(0, Math.min(tones.length - 1, i + k))]; };
  for (let row = 0; row < BACK_H; row++) for (let x = 0; x < BACK_W; x++) {
    const y = GROUND_ROW - 1 - row, X = ((x + BAY / 2) % BAY) - BAY / 2, a = Math.abs(X + 0.5), bay = Math.floor((x + BAY / 2) / BAY) % 4; // the middle of a window is X = 0: one is right behind the target
    let c: number;
    if (row >= GROUND_ROW) {
      const d = row - GROUND_ROW, u = d / (BACK_H - GROUND_ROW), pool = Math.max(0, 1 - Math.abs(X + 0.5 + d * 0.35) / (15 + d * 0.3)) * (1 - u);
      c = d === 0 ? 5 : mix(floor, u * 6.2 - 1.1 * pool, x, row);
      if (d > 0 && ([5, 13, 25].includes(d) || (x + (d < 5 ? 0 : d < 13 ? 16 : d < 25 ? 8 : 24)) % 32 === 0)) c = d < 13 ? 2 : 1; // the joints of the slabs
    } else {
      const arch = y > 84 ? Math.hypot(a + 14, y - 84) : 0, open = y > 22 && (y <= 84 ? a < 16 : arch < 30), frame = y > 19 && (y <= 84 ? a < 18.5 : Math.hypot(a + 14, y - 84) < 32.5); // a pointed arch: two circles about each other's side
      const beam = [0, 1].reduce((s, n) => { const e = ((x + 0.62 * y + 40 + 128 * n) % 256) - (n ? 122 : 128), w = n ? 13 : 22; return s + Math.max(0, 1 - Math.abs(e) / w); }, 0) * ramp(row, 12, 60); // two broad rays that slant down from the left, in every 256
      if (open) {
        c = mix(glass, 0.5 + 3.7 * ramp(y, 122, 24) ** 1.1 + 0.7 * beam + 0.25 * Math.sin(0.2 * y + bay), x, row);
        if (a < 1 || [40, 58, 76].includes(y) || (y > 84 && Math.abs(Math.hypot(a, y - 95) - 7) < 0.8)) c = 1; // the lead: a mullion, bars, a small rose
      } else if (frame) c = X < 0 ? 2 : 1;
      else c = mix(wall, 0.4 + 1.9 * ramp(row, 14, GROUND_ROW) + 2.5 * beam + (a > 28 ? 0.5 * (1 - (32 - a) / 4) : 0), x, row); // a round pier between the bays catches a little of it
      if (!open && !frame && y < 6) c = y === 5 ? 3 : 2; // the plinth
      if (row > 24 && beam > 0.15 && hash(x, row, 77) < 0.006) c = hash(x, row, 78) < 0.4 ? 16 : 17; // dust in the rays
    }
    px[row * BACK_W + x] = row === 0 ? 0 : row === BACK_H - 1 ? 1 : c;
  }
  return { w: BACK_W, h: BACK_H, px };
}

// ---------- the cinematic ----------

function draw(f: number, view: { w: number; h: number }, bead: boolean): StagePiece[] {
  if (f < 0 || f >= END) return [];
  const l = leaderAt(f), [cx, cy] = crestAt(f), out: StagePiece[] = [], add = (layer: StageLayer, dots: Dot[], x = 0, y = 0) => { if (dots.length) out.push({ layer, dots, x, y }); };
  const top = shotAt(f).y + Math.ceil(view.h / 2) + 12, seal = sealAt(f), halo = haloAt(f), hot = RIBBONS.some((r, i) => f >= LANDS[i] && f < LANDS[i] + 2) ? 1 : f === 56 || f === 57 ? 1 : 0.85; // both seals flash as they lock and as they are struck
  add('back', hemAt(f, bead), l.x);
  add('back', sigilAt(27 * seal, 7 * seal, spin(f), hot, bead), ...FLOOR);
  add('back', cageAt(f, false, bead));
  add('back', scorchAt(f, bead), ...FLOOR);
  add('back', shockAt(f, false, bead), ...FLOOR);
  add('mid', motesAt(f, false, bead), l.x, l.y);
  add('mid', lockAt(f, bead));
  add('mid', pourAt(f, top - l.y - cy, bead), l.x + cx, l.y + cy);
  add('mid', pressAt(f, bead), ...HALO);
  add('mid', shardsAt(f, bead), ...FLOOR);
  add('front', fallAt(f, bead));
  add('front', columnAt(f, top, bead));
  add('front', sigilAt(27 * halo, 9 * halo, -spin(f), hot * (1 - ramp(f, 133, 144)), bead), ...HALO);
  RIBBONS.forEach((_, i) => add('front', ribbonAt(i, f, bead)));
  add('front', cageAt(f, true, bead));
  for (let i = 0; i < 8; i++) add('front', searAt(i, f, bead), ...chest(HITS[i].f));
  add('front', spiralAt(f, bead));
  add('front', solarAt(f, bead), ...HALO);
  add('front', shockAt(f, true, bead), ...FLOOR);
  add('front', sparklesAt(f, bead));
  add('front', sweepAt(f, bead));
  add('front', palmAt(f, bead), l.x + HAND[0], l.y + HAND[1]);
  add('front', motesAt(f, true, bead), l.x, l.y);
  add('front', crestLight(f, bead), l.x + cx, l.y + cy);
  return out;
}

const cues: Partial<Record<number, CineSfx>> = { 0: 'charge', [RAISE]: 'swing', [STEP]: 'swing', [LEVITATE]: 'charge', [COMMAND]: 'swing' };
HITS.forEach((h, i) => { cues[h.f] = i % 2 ? 'chain' : 'hit'; });
for (const f of RIBBONS) cues[f] = 'zap'; // 66 and 71 are a second searing as well: the zap is its sound
cues[PILLAR] = 'sever';

export const sanctified: CrushCine = {
  title: 'SANCTIFIED VERDICT', end: END, inks: INKS, hits: HITS, cuts: [BARRAGE, 76, GATHER, SOLAR],
  captions: [{ f: 0, to: STEP, text: 'May the sacred light cleanse your soul...' }, { f: SOLAR, to: PILLAR, text: 'Finishing Strike! Sanctified Verdict!' }],
  banner: { f: SOLAR, to: PILLAR }, eyes: null, cues,
  clock, leaderAt, victimAt, shotAt, quakeAt, veilAt, draw, backdrop,
};
