// Arsenal of War, Bersi's isolated Soul Crush, as pure data and maths (no DOM, no Three): where the two stand on every frame, what the camera frames, and every effect outside his sprite: the charge, the blows of the shield, the sword,
// the great axe and the two hand axes, the four flashes in which one weapon falls to sparks and the next is in his hands, the light that runs up the long sword, the great crescent and the crater it leaves. The weapons themselves are in
// his clip (painted/bersi-crush.ts). Phases, hits, swaps and hit-stops are arsenal-time.ts, the contract crush-cine.ts. Frames are 1/30 s steps; lengths are whole stage pixels: x right, y up, the ground y = 0, the target's start x = 0.
// Bound by the Destiny Bead steel and gold are violet-black.
import { BASH, CLEAVE, CRATER, END, HIGH, HITS, HOLD, RUSH, SETTLE, SUNDER, SWAP1, SWAP3, SWAPS, WINDUP, clock } from './arsenal-time';
import { Dot, Plot } from './arrow';
import type { Actor, CineSfx, CrushCine, Shot, StageLayer, StagePiece, Victim } from './crush-cine';
import { ANIM, EIN, EIO, EOUT, Pt } from './keys';
import { placesAt } from './painted/bersi-crush';
import { BAYER4, Ix, hash } from './pixel';

const R = (v: number) => Math.round(v) + 0, ramp = (f: number, a: number, b: number) => Math.max(0, Math.min(1, (f - a) / (b - a))), TAU = 2 * Math.PI;
/** The value of a stepped curve on f: [frame, value] keys, straight lines between them. */
const curve = (keys: Pt[], f: number) => { const i = keys.findIndex(k => k[0] > f), b = keys[i], a = keys[i - 1]; return i < 0 ? keys[keys.length - 1][1] : i === 0 ? b[1] : a[1] + ((b[1] - a[1]) * (f - a[0])) / (b[0] - a[0]); };

// ---------- the actors ----------

/** Bersi's way over the ground, [frame, x]: coils back, charges into the target, half a pace back, a step into the cleave, the rush, a rooted stance, one last heavy step, and out of the crater. */
const WAY: Pt[] = [[0, -62], [3, -62], [8, -65], [BASH, -59], [10, -50], [11, -39], [12, -30], [13, -24], [18, -23], [21, -20], [25, -20], [26, -17], [SWAP1 - 1, -18], [32, -27], [38, -32], [CLEAVE, -32], [47, -24], [51, -22], [55, -22], [62, -26], [RUSH, -25], [66, -21], [67, -19], [70, -20], [72, -18],
  [76, -19], [78, -18], [80, -17], [84, -18], [85, -17], [87, -16], [SWAP3, -18], [92, -25], [95, -30], [SUNDER - 1, -30], [120, -27], [123, -21], [125, -19], [SETTLE, -19], [147, -30]];
/** He keeps to the ground and faces the target all the time. */
export const leaderAt = (f: number): Actor => ({ x: R(curve(WAY, Math.max(0, Math.min(END - 1, clock(f))))), y: 0, dir: 1, seen: true });

// Where his hands and weapons are, from his soles, x the way he looks, comes from the clip itself (placesAt): a pose changed there takes its effects along.
type Line = [from: Pt, to: Pt];
/** The point u px along a line from its start. */
const along = ([[x0, y0], [x1, y1]]: Line, u: number): Pt => { const d = Math.hypot(x1 - x0, y1 - y0) || 1; return [x0 + ((x1 - x0) * u) / d, y0 + ((y1 - y0) * u) / d]; };
/** What he holds on frame f, a line per weapon: each blade or haft from the hand to its end, the shield from its lower to its upper edge. */
export function armsAt(f: number): Line[] {
  const { right, left, tip, tipL, shield: s } = placesAt(f);
  return s ? [[right, tip], [[s[0], Math.max(0, s[1] - 9)], [s[0], s[1] + 9]]] : tipL[0] !== tip[0] || tipL[1] !== tip[1] ? [[right, tip], [left, tipL]] : [[right, tip]];
}
/** A spot of the clip on frame f in stage pixels. */
const stage = (f: number, [x, y]: Pt): Pt => [leaderAt(f).x + x, y];
/** Where the shield strikes on 13 (its face, a little before its middle), and where the last cut goes into the earth on 126. */
export const RAMMED: Pt = stage(13, [placesAt(13).shield![0] + 3, placesAt(13).shield![1] + 1]), STRUCK = stage(CRATER, placesAt(CRATER).tip)[0];

/** The target's chest over its soles: what every blow aims at. */
export const CHEST: Pt = [0, 13];
const HIT = ANIM.hit[0], DEATH = ANIM.death[0], KO = ANIM.ko[0], TOSSED = DEATH + 18, KNEEL = DEATH + 14, DOWN = 101; // DOWN: back on the ground, on its knees
const PUSHED: Pt[] = [[13, 0], [15, 4], [21, 4], [23, 6], [26, 5], [28, 7], [WINDUP, 5], [CLEAVE, 1], [47, 0], [49, 4], [51, 4], [53, 8], [55, 10], [58, 10], [64, 5], [67, 3], [69, 6], [72, 4], [74, 6], [78, 4], [82, 5], [85, 3], [CRATER, 4], [131, 10], [136, 12]];
const TOSS: Pt[] = [[51, 0], [53, 5], [54, 6], [55, 5], [57, 0], [85, 0], [87, 9], [89, 18], [90, 27], [91, 33], [92, 37], [93, 39], [95, 40], [96, 39], [HIGH, 36], [98, 30], [99, 21], [100, 11], [DOWN, 0], [CRATER, 0], [129, 4], [131, 7], [133, 5], [135, 0]];
/** The target: staggered by the shield, thrown back a little by the axe, popped into the air by the two uppercuts, on its knees before the raised sword, cut down on 126. */
export function victimAt(f: number, slain: boolean): Victim {
  const c = Math.max(0, Math.min(END - 1, clock(f))), n = HITS.filter(h => h.f <= c).length, age = n ? c - HITS[n - 1].f : 99, jolt = n > 5 && c < 85 ? [2, -1, 1][age] ?? 0 : c < DOWN && c >= 93 ? 0 : n > 11 && c < CRATER ? [2, -1][age] ?? 0 : 0;
  const at = (frame: number): Victim => ({ x: R(curve(PUSHED, c)) + jolt, y: R(curve(TOSS, c)), frame, flash: n > 0 && age < 2 });
  if (!n) return at(ANIM.idle[c]);
  if (c < 85) return at(HIT + Math.min(5, age));
  if (c < DOWN) return at(c < 87 ? HIT + 5 : c < 99 ? TOSSED + (c < 90 ? -1 : 0) : DEATH + 17);
  if (c < CRATER) return at(KNEEL + (n > 11 ? (n % 2 ? 1 : 2) : c < DOWN + 2 ? 1 : 0));
  if (c < 135) return at(DEATH + (c < 130 ? 18 : slain ? 20 : 17));
  return at(!slain ? KNEEL + Math.max(0, 137 - c) : c < 143 ? DEATH + 22 + (c - 135) : KO + (c - 143));
}
const chest = (f: number): Pt => { const v = victimAt(f, false); return [v.x + CHEST[0], v.y + CHEST[1] - (f >= DOWN ? 3 : 0)]; };

// ---------- the camera ----------

/** The hold lives at a third of the speed from 107 to 118. */
export const slow = (f: number) => f < HOLD ? f : f < SUNDER ? HOLD + (f - HOLD) / 3 : f - (2 * (SUNDER - HOLD)) / 3;

export function shotAt(f: number): Shot {
  if (f < BASH) return { x: -56, y: 25, w: 100, h: 70 };
  if (f < WINDUP) return { x: R(curve([[BASH, -44], [13, -12], [21, -8], [SWAP1, -8], [WINDUP, -12]], f)), y: 30, w: 130, h: 80 };
  if (f < RUSH) return { x: R(curve([[CLEAVE, -14], [47, -8], [51, -5], [RUSH, -8]], f)), y: 30, w: 130, h: 80 };
  if (f < SWAP3) { const i = HITS.findIndex((h, k) => k > 4 && f >= h.f && f < h.f + 4), kick = i < 0 ? [0, 0] : [[4, 1], [-4, 2], [4, -2], [-3, 2], [1, 5], [2, 9]][i - 5]; return { x: kick[0] - 8, y: 30 + kick[1] + (f > 88 ? 5 : 0), w: 120, h: 80 }; } // punched along with every blow
  if (f < HIGH) return { x: R(-8 - 4 * ramp(f, SWAP3, 94)), y: 38, w: 150, h: 90 };
  if (f < SUNDER) return { x: -26, y: 46 - R(4 * ramp(f, 112, SUNDER)), w: 100, h: 100 }; // low, he stands against the sky: his eyes' band goes above the sword
  if (f < SETTLE) return { x: -8, y: 38, w: 150, h: 100 };
  return { x: -12, y: 34, w: 140, h: 90 };
}
const QUAKES: [number, number[]][] = [[3, [1]], [13, [6, 5, 4, 3, 2, 1]], [21, [2, 1]], [26, [3, 2, 1]], [30, [1]], [47, [6, 5, 3, 2]], [51, [7, 6, 5, 4, 3, 2, 1]], ...[67, 72, 78, 80].map((f): [number, number[]] => [f, [3, 3, 2]]), [85, [4, 3]], [87, [5, 4, 3, 2, 1]], [92, [1]], [DOWN, [2, 1]], [119, [1]], [122, [4, 3]], [124, [5, 4]], [CRATER, [9, 9, 8, 8, 7, 7, 6, 5, 3, 2, 1]]];
/** px of screen shake: heavy on the shield, the axe and the last cut, a hand-held jitter all through the flurry, none in the hold. */
export const quakeAt = (f: number) => Math.max(f >= RUSH && f < SWAP3 ? 1 : 0, ...QUAKES.map(([at, q]) => q[f - at] ?? 0));
/** White on two frames only, as the sword meets the earth; black: in from the dark at the start, out at the end. */
export const veilAt = (f: number) => ({ white: f === CRATER ? 0.85 : f === CRATER + 1 ? 0.45 : 0, black: [0.7, 0.35][f] ?? (f >= END ? 1 : [0.35, 0.7, 1][f - END + 3] ?? 0) });

// ---------- colours ----------

/** [hot, light, mid, dark] of steel and of gold; the same two once more, both the Bead's violet-black; then what never changes: white, black, three of dust, three of broken earth, two bloods. */
const OWN = ['#f2fbff', '#b9d8ee', '#6f97bf', '#33486c', '#fff3bc', '#ffd045', '#e5812a', '#7c3516'], CURSED = ['#f0d8ff', '#bc62ff', '#7430c8', '#2a0f4c'];
export const INKS = [...OWN, ...OWN.map((_, i) => CURSED[i % 4]), '#ffffff', '#0a0709', '#c2ab90', '#8b715c', '#51413a', '#8f7159', '#543f33', '#271c1b', '#d2283c', '#7a1428'];
export const BEAD = OWN.length; // the first ink of the Bead's half
const HOT = 0, LIGHT = 1, MID = 2, DARK = 3, STEEL = 0, GOLD = 4, WHITE = 2 * BEAD, BLACK = WHITE + 1, DUST = WHITE + 2, EARTH = WHITE + 5, BLOOD = WHITE + 8, GORE = WHITE + 9;
const el = (bead: boolean) => (bead ? BEAD : 0), thin = (x: number, y: number, u: number) => BAYER4[((y & 3) << 2) + (x & 3)] < u * 16;

// ---------- brushes ----------

/** A star of light: four long rays, a small round heart. */
function star(p: Plot, x: number, y: number, ray: number, core: number, rim: number) {
  for (let j = -ray; j <= ray; j++) for (let i = -ray; i <= ray; i++) {
    const a = Math.abs(i), b = Math.abs(j), long = Math.min(a, b) <= (1 - Math.max(a, b) / (ray + 0.5)) * 1.9;
    if (long || Math.hypot(i, j) <= ray * 0.36) p.put(x + i, y + j, Math.max(a, b) > ray * 0.62 ? rim : core);
  }
}
/** Dust that leaves (x, 0) on frame `born`: n balls thrown to the sides (lean -1 or 1: only that way), rolling out low over the floor; big: how large they are. */
function kick(p: Plot, f: number, born: number, x: number, n: number, far: number, lean: number, seed: number, big = 1) {
  for (let k = 0; k < n; k++) {
    const h = (i: number) => hash(seed * 32 + k, i, 97), u = (f - born) / ((8 + Math.floor(5 * h(1))) * (0.7 + 0.3 * big)), side = lean || (k % 2 ? 1 : -1);
    if (u < 0 || u >= 1) continue;
    const r = (1.6 + 2.2 * h(4)) * (0.6 + 0.7 * u) * big, m = Math.ceil(r), X = R(x + side * far * (0.25 + 0.75 * h(2)) * EOUT(u)), Y = R(1 + (3 + 6 * h(3)) * EOUT(u) * big);
    for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const d = Math.hypot(i, j) / r; if (d <= 1 && Y + j >= -3 && !thin(X + i, Y + j, ramp(u, 0.35, 1) * (0.5 + d * 0.8))) p.put(X + i, Y + j, DUST + (j > r * 0.35 ? 0 : j > -r * 0.35 ? 1 : 2), u < 0.5 ? 0.9 : 0.65); }
  }
}
/** A straight cut through (x, y): it shoots along its way in two frames, is thickest in its middle and closes from its tail. deg: which way it runs; low: nothing under this row. */
function cut(p: Plot, x: number, y: number, low: number, deg: number, long: number, wide: number, age: number, life: number, inks: number) {
  if (age < 0 || age >= life) return;
  const th = (deg * Math.PI) / 180, c = Math.cos(th), s = Math.sin(th), head = [0.7, 1][age] ?? 1, tail = 0.95 * EIN(ramp(age, 2, life)), m = Math.ceil(long / 2), old = age / life;
  for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) {
    const t = (i * c + j * s) / long + 0.5, o = Math.abs(j * c - i * s), v = (t - tail) / (head - tail);
    if (v < 0 || v > 1 || y + j < low) continue;
    const w = (wide / 2) * Math.sin(Math.PI * v ** 1.2) ** 0.7 * (1 - 0.5 * old);
    if (o <= w + 0.3) p.put(x + i, y + j, o < w * 0.5 + 0.3 ? (old < 0.6 ? WHITE : inks + HOT) : inks + (o < w * 0.78 ? LIGHT : MID), old < 0.6 ? 1 : 0.8);
  }
}

/** A swung edge: part of a tilted ellipse round `at`, swept from angle a0 to a1 in `sweep` frames from f on; w = its greatest breadth; inks: STEEL or GOLD. */
interface Arc { at: Pt; rx: number; ry: number; tilt: number; a0: number; a1: number; w: number; f: number; sweep: number; life: number; inks: number }
/** An arc hung on the clip: at angle th its edge is `over` px beyond the end of the weapon (left: the left axe) as it is on frame `on`. */
const swing = (on: number, th: number, over: number, a: Omit<Arc, 'at'>, left = false): Arc => {
  const { tip, tipL } = placesAt(on), [x, y] = stage(on, left ? tipL : tip), px = a.rx * Math.cos(th), py = a.ry * Math.sin(th), dx = px * Math.cos(a.tilt) - py * Math.sin(a.tilt), dy = px * Math.sin(a.tilt) + py * Math.cos(a.tilt), k = 1 - over / Math.hypot(dx, dy);
  return { ...a, at: [R(x - dx * k), R(y - dy * k)] };
};
/** The rising cut (26); the great axe, overhead (47) and flat through (51); right hook over the top (67), left cross, flat (72); the double uppercut (85, 87); the long sword coming down (122, 124), until the great crescent takes over. */
export const ARCS: Arc[] = [
  swing(26, 0.75, 7, { rx: 29, ry: 25, tilt: 0.2, a0: -1.9, a1: 1.3, w: 9, f: 24, sweep: 3, life: 8, inks: STEEL }),
  swing(47, 0.1, 11, { rx: 37, ry: 34, tilt: 0, a0: 2.9, a1: -0.55, w: 16, f: 44, sweep: 4, life: 9, inks: STEEL }),
  swing(51, 5.4, 16, { rx: 45, ry: 16, tilt: -0.1, a0: 3.7, a1: 6.75, w: 15, f: 49, sweep: 3, life: 9, inks: STEEL }),
  swing(67, 0.2, 9, { rx: 26, ry: 20, tilt: 0, a0: 2.6, a1: -0.6, w: 9, f: 65, sweep: 3, life: 7, inks: STEEL }),
  swing(72, 6.4, 8, { rx: 28, ry: 12, tilt: 0.2, a0: 3.4, a1: 6.9, w: 8, f: 70, sweep: 3, life: 7, inks: GOLD }, true),
  swing(85, 0.3, 7, { rx: 24, ry: 31, tilt: 0, a0: -2.1, a1: 1.5, w: 9, f: 83, sweep: 3, life: 7, inks: STEEL }),
  swing(87, 0.5, 13, { rx: 25, ry: 35, tilt: -0.1, a0: -2.1, a1: 1.6, w: 9, f: 85, sweep: 3, life: 7, inks: GOLD }, true),
  swing(124, -0.1, 11, { rx: 31, ry: 30, tilt: 0, a0: 2.6, a1: -0.62, w: 12, f: 120, sweep: 6, life: 6, inks: GOLD }),
];
/** A crescent between two angles: from s = tail to head of the way, w broad, with a white edge, its colours running back from it. */
function crescent(p: Plot, { at: [cx, cy], rx, ry, tilt, a0, a1, w, inks }: Omit<Arc, 'f' | 'sweep' | 'life'>, head: number, tail: number, old: number, back = inks) {
  const m = Math.ceil(Math.max(rx, ry)) + 1, turn = Math.sign(a1 - a0), span = Math.abs(a1 - a0), cos = Math.cos(tilt), sin = Math.sin(tilt);
  for (let y = Math.max(-m, -4 - cy); y <= m; y++) for (let x = -m; x <= m; x++) {
    const nx = (x * cos + y * sin) / rx, ny = (y * cos - x * sin) / ry, rho = Math.hypot(nx, ny);
    if (rho > 1 || rho < 0.3) continue;
    const s = ((((Math.atan2(ny, nx) - a0) * turn) % TAU) + TAU) % TAU / span;
    if (s > head || s < tail) continue;
    const t = (s - tail) / (head - tail || 1), deep = (1 - rho) * Math.hypot(x, y) / rho, wide = w * (1 - 0.6 * old) * Math.sin(Math.PI * t ** 1.4) ** 0.8, k = deep / wide;
    if (k > 1 || (k > 0.6 && thin(cx + x, cy + y, (k - 0.6) * 1.6 + 0.3 * old))) continue;
    p.put(cx + x, cy + y, deep < Math.max(1.6, w * 0.16) - old ? (old < 0.7 ? WHITE : inks + HOT) : k < 0.4 ? inks + (old < 0.4 ? HOT : LIGHT) : k < 0.7 ? (old < 0.4 ? inks + LIGHT : back + MID) : back + (old < 0.5 ? MID : DARK), deep < 1.6 ? 1 : (k < 0.4 ? 0.95 : k < 0.7 ? 0.8 : 0.65) * (1 - 0.3 * old));
  }
}
/** Arc i, age frames after it began: it shoots out, then closes from its tail and cools. */
export function arcAt(i: number, age: number, bead: boolean): Dot[] {
  const a = ARCS[i], p = new Plot();
  if (age >= 0 && age < a.life) crescent(p, { ...a, inks: a.inks + el(bead) }, Math.min(1, (age + 1) / a.sweep), 0.9 * EIN(ramp(age, a.sweep - 1, a.life)), ramp(age, a.sweep, a.life));
  return p.dots();
}

// ---------- phase 1: the charge and the shield ----------

/** Lines of speed past him in the charge and, shorter, in the rush before the flurry. */
export function rushAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), second = f >= RUSH - 1, born = second ? RUSH - 1 : BASH, v = (second ? 0.6 : 1) * (f < born ? 0 : f < born + 4 ? 1 : 1 - (f - born - 3) / 4), at = leaderAt(f).x;
  if (v <= 0) return [];
  for (let k = 0; k < 40; k++) {
    const h = (n: number) => hash(k, n, 11), floor = k < 24, y = floor ? -1 - Math.floor(11 * h(1)) : 3 + Math.floor(44 * h(1)), long = R((floor ? 16 + 34 * h(2) : 10 + 26 * h(2)) * v), x = at + 95 - R(((f - born) * (24 + 10 * h(3)) + 190 * h(4)) % 190);
    for (let i = 0; i < long; i++) p.put(x + i, y, floor ? DUST + (y > -5 ? 0 : 1) : e + (h(5) < 0.6 ? LIGHT : MID), (floor ? 0.55 : 0.45) * (i < long * 0.3 ? 1 : i < long * 0.65 ? 0.7 : 0.4));
  }
  return p.dots();
}
/** All the dust his boots and the blows tear up, in stage coordinates; it does not stop with the figures. */
export function dustAt(f: number): Dot[] {
  const p = new Plot();
  kick(p, f, 3, -62, 6, 14, 0, 1); // he plants his boots
  for (let b = BASH; b < 13; b++) kick(p, f, b, leaderAt(b).x - 8, b === BASH ? 7 : 3, 17, -1, b);
  kick(p, f, 13, -8, 8, 22, 0, 20); kick(p, f, 29, -14, 4, 12, 1, 21); kick(p, f, CLEAVE + 1, -40, 4, 14, -1, 22);
  kick(p, f, 47, 0, 9, 26, 0, 23, 1.2); kick(p, f, 51, 6, 14, 40, 0, 24, 1.5); kick(p, f, 57, 10, 5, 16, 1, 25);
  kick(p, f, RUSH, -34, 6, 16, -1, 26); [67, 72, 78].forEach((b, i) => kick(p, f, b, -18, 3, 12, 0, 27 + i));
  kick(p, f, 85, -2, 8, 20, 0, 30, 1.2); kick(p, f, 94, -30, 6, 18, 0, 31); kick(p, f, DOWN, 3, 8, 20, 0, 32); // rooted; the target is back on the ground
  kick(p, f, 119, -34, 5, 14, -1, 33); kick(p, f, 123, -18, 6, 14, 0, 34); kick(p, f, 135, 12, 7, 20, 0, 35); kick(p, f, 142, -26, 3, 9, 0, 36);
  return p.dots();
}
/** The shield bash: a shock ring seen from the side, tall and narrow, and rays thrown on past the target; from RAMMED. age: raw frames after 13. */
export function bashAt(age: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), u = age / 6;
  if (age < 0 || u >= 1) return [];
  const rx = 6 + 14 * EOUT(u), ry = 11 + 26 * EOUT(u), fat = 4.4 * (1 - u) + 0.6;
  for (let y = -Math.ceil(ry); y <= ry; y++) for (let x = -Math.ceil(rx); x <= rx; x++) {
    const rho = Math.hypot(x / rx, y / ry), deep = (1 - rho) * Math.hypot(x, y) / (rho || 1);
    if (rho <= 1 && deep <= fat && y >= -12 && !thin(x, y, ramp(u, 0.45, 1) * 0.8)) p.put(x, y, deep < 1.3 ? (u < 0.5 ? WHITE : e + HOT) : e + (u < 0.4 ? LIGHT : MID), u < 0.6 ? 0.95 : 0.65);
  }
  if (age < 5) for (let k = 0; k < 11; k++) {
    const th = -1.15 + (2.3 * k) / 10 + 0.2 * (hash(k, 1, 13) - 0.5), a = 8 + 6 * age, b = a + (14 + 10 * hash(k, 2, 13)) * (1 - age / 6);
    for (let d = a; d < b; d++) { const x = R(d * Math.cos(th)), y = R(d * Math.sin(th)); if (y >= -12) { p.put(x, y, d < a + 6 ? WHITE : e + HOT, 0.95); if (k % 3 === 0) p.put(x, y + 1, e + GOLD + LIGHT, 0.9); } }
  }
  if (age < 4) star(p, 0, 0, [17, 15, 10, 6][age], WHITE, e + HOT);
  return p.dots();
}
/** The sword goes straight in: a lance of light on from its point as it is on 21, from there. age: frames after 20. */
export function lanceAt(age: number, bead: boolean): Dot[] { const p = new Plot(); cut(p, 6, 0, -99, 0, 58, 6, age, 6, el(bead) + STEEL); return p.dots(); }

/** The sparks of hit i, from the target's chest, on frame f: a star, splinters of steel and gold flung out and falling, chips of plate under the heavy ones, blood where an edge went in. */
export function sparksAt(i: number, f: number, bead: boolean): Dot[] {
  const h = HITS[i], age = clock(f) - h.f, low = -3 - chest(h.f)[1], p = new Plot(), heavy = !!h.heavy, e = el(bead), life = heavy ? 12 : 8, n = heavy ? 30 : 15;
  if (age < 0 || age >= life || f < h.f) return [];
  const u = age / life;
  for (let k = 0; k < n; k++) {
    const r = (c: number) => hash(i * 64 + k, c, 43), blood = i > 0 && k % 4 === 0, chip = heavy && k % 4 === 1, th = TAU * ((k + 0.8 * r(1)) / n), d = 5 + (heavy ? 40 : 23) * (0.4 + 0.6 * r(2)) * EOUT(ramp(age + 1, 0, life)), q = e + (k % 2 ? GOLD : STEEL), long = blood || chip ? 1 : Math.max(1, R((heavy ? 7 : 5) * (1 - u)));
    for (let j = 0; j < long; j++) {
      const x = R((d - j) * Math.cos(th)), y = R((d - j) * Math.sin(th) - (heavy ? 16 : 9) * u * u);
      if (y < low) continue;
      p.put(x, y, blood ? (u < 0.5 ? BLOOD : GORE) : chip ? e + LIGHT : u < 0.3 ? WHITE : q + (j > long / 2 ? MID : u < 0.55 ? HOT : LIGHT));
      if (blood && u < 0.6) p.put(x + 1, y, GORE);
      if (chip && u < 0.8) { p.put(x + 1, y, e + MID); p.put(x, y - 1, e + MID); p.put(x + 1, y - 1, e + DARK); }
    }
  }
  if (age < 3) star(p, 0, 0, Math.max(2, (heavy ? 14 : 9) - 3 * age), WHITE, e + (i % 2 ? GOLD + LIGHT : STEEL + (age ? LIGHT : HOT)));
  return p.dots();
}

// ---------- the swaps ----------

const FLASH = 12;
/** Swap i, from his soles, age raw frames after SWAPS[i]: the old weapon comes apart in sparks along its whole length, a ring and a star at each hand flash, and a gleam runs up the new one. The last is quiet. */
export function swapAt(i: number, age: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), calm = i === 3, u = age / FLASH, { right: [ax, ay], left: [bx, by] } = placesAt(SWAPS[i]), mx = R((ax + bx) / 2), my = R((ay + by) / 2);
  if (age < 0 || u >= 1) return [];
  if (age < 6) { // the ring
    const r = (calm ? 7 : 9) + (calm ? 14 : 23) * EOUT((age + 1) / 6), fat = (calm ? 2 : 3.6) * (1 - age / 6) + 0.5, m = Math.ceil(r);
    for (let y = Math.max(-m, -3 - my); y <= m; y++) for (let x = -m; x <= m; x++) { const d = r - Math.hypot(x, y); if (d >= 0 && d < fat && !thin(mx + x, my + y, ramp(age, 2, 6) * 0.8)) p.put(mx + x, my + y, d < 1.2 ? (age < 3 ? WHITE : e + HOT) : e + (age < 2 ? GOLD + LIGHT : MID), 1 - 0.1 * age); }
  }
  armsAt(SWAPS[i] - 1).forEach(([[x0, y0], [x1, y1]], w) => { const n = R(Math.hypot(x1 - x0, y1 - y0) * (calm ? 0.8 : 1.8)); for (let k = 0; k < n; k++) {
    const h = (c: number) => hash(64 * i + 32 * w + k, c, 59), t = k / n, life = 5 + 7 * h(1), v = age / life;
    if (v >= 1) continue;
    const th = Math.atan2(y1 - y0, x1 - x0) + (h(2) < 0.5 ? 1 : -1) * (0.5 + 1.2 * h(3)), d = (4 + (calm ? 9 : 19) * h(4)) * EOUT(v), x = x0 + (x1 - x0) * t + d * Math.cos(th), y = y0 + (y1 - y0) * t + d * Math.sin(th) + 5 * v - (calm ? 10 : 20) * v * v, long = Math.max(1, R((calm ? 2 : 4) * (1 - v))), q = e + (k % 3 ? GOLD : STEEL);
    if (y < -3) continue;
    for (let j = 0; j < long; j++) p.put(R(x - j * Math.cos(th)), R(y - j * Math.sin(th)), v < 0.25 ? WHITE : q + (j ? MID : v < 0.55 ? HOT : v < 0.8 ? LIGHT : MID));
    if (v < 0.5 && k % 2) p.put(R(x) + 1, R(y), q + LIGHT);
  } });
  if (age < 7) for (const [[x0, y0], [x1, y1]] of armsAt(SWAPS[i])) { // the gleam
    const n = 2 * Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), from = Math.max(0, (age - 2) / 5), to = Math.min(1, (age + 1) / 3);
    for (let k = 0; k <= n; k++) { const t = k / n, x = R(x0 + (x1 - x0) * t), y = R(y0 + (y1 - y0) * t); if (t < from || t > to) continue; if (age < 3 && !calm) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!p.has(x + a, y + b)) p.put(x + a, y + b, e + (age ? LIGHT : GOLD + LIGHT), 0.9); p.put(x, y, WHITE); }
    if (age > 0 && age < 6) star(p, x1, y1, calm ? [0, 3, 4, 3, 2, 1][age] : [0, 5, 8, 6, 4, 2][age], WHITE, e + GOLD + LIGHT);
  }
  const ray = (calm ? [6, 5, 3, 2] : [12, 10, 7, 4, 2])[age] ?? 0;
  if (ray) { star(p, ax, ay, ray, WHITE, e + GOLD + LIGHT); star(p, bx, by, Math.max(2, ray - 2), WHITE, e + STEEL + HOT); }
  return p.dots();
}

// ---------- phase 2 and 3: the axes ----------

/** The spinning X-rend: two diagonals that cross where the two axes meet, the first with 78, the second with 80 (the clip chops with both at once, the X is only here); from CROSS. */
export const CROSS: Pt = (({ tip, tipL }): Pt => stage(78, [R((tip[0] + tipL[0]) / 2), R((tip[1] + tipL[1]) / 2) + 3]))(placesAt(78));
export function rendAt(f: number, bead: boolean): Dot[] { const p = new Plot(), c = clock(f), e = el(bead), low = -4 - CROSS[1]; cut(p, 0, 0, low, -47, 66, 9, c - 77, 8, e + STEEL); cut(p, 0, 0, low, 227, 66, 9, c - 79, 6, e + GOLD); return p.dots(); }
/** The way up the uppercuts send the target: streaks under it that thin from below, in stage coordinates. */
export function liftAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), c = clock(f), v = victimAt(f, false);
  if (c < 85 || c > 95) return [];
  const top = v.y + 20, low = 66 * EIN(ramp(c, 87, 96));
  for (let k = 0; k < 11; k++) {
    const h = (n: number) => hash(k, n, 31), x = v.x - 2 + (k - 5) * 3 + R(2 * h(1)), a = R(low * (0.6 + 0.6 * h(2)) + 8 * h(4)), b = R(top - 16 * h(3)), w = k % 3 === 1 ? 2 : 1, q = e + (k % 2 ? GOLD : STEEL);
    for (let y = a; y < b; y++) { const t = (y - a) / (b - a); for (let i = 0; i < w; i++) p.put(x + i, y, t > 0.75 ? WHITE : q + (t > 0.45 ? HOT : t > 0.2 ? LIGHT : MID), Math.max(0.25, R(8 * t) / 8)); }
  }
  return p.dots();
}

// ---------- phase 4: the high guard ----------

const LIT = HIGH + 6, lit = (f: number) => ramp(f, LIT - 1, HOLD + 3); // LIT: the sword is all but up
/** The blade on frame f, from his soles: where it leaves the crossguard, which way it points, how long it is. */
const bladeAt = (f: number) => { const { right, tip } = placesAt(f), guard = along([right, tip], 4), dx = tip[0] - guard[0], dy = tip[1] - guard[1], len = Math.hypot(dx, dy) || 1; return { gx: R(guard[0]), gy: R(guard[1]), c: dx / len, s: dy / len, len }; };
/** The long sword lights up as it is in the guard: a flame of steel and gold round the blade that outgrows it; behind him, from his soles. In the hold at a third of the speed. */
export function flameAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), t = slow(f), { gx, gy, c, s, len } = bladeAt(f), full = lit(f), long = len + 3 + 22 * EIO(ramp(f, HOLD, SUNDER - 3)), m = Math.ceil(long) + 6;
  if (f < LIT || f >= SUNDER) return [];
  for (let y = -m; y <= m; y++) for (let x = -m; x <= m; x++) {
    const a = (x * c + y * s) / long, o = Math.abs(y * c - x * s);
    if (a < 0 || a > 1) continue;
    const w = full * (2.2 + 6 * Math.sin(Math.PI * Math.min(1, a * 0.75 + 0.2)) + 1.4 * Math.sin(a * 13 - t * 2.1) + Math.sin(a * 29 - t * 3.7)) * (a > 0.72 ? (1 - a) / 0.28 : 1), k = o / Math.max(0.1, w);
    if (k <= 1) p.put(gx + x, gy + y, k < 0.36 ? (bead ? BLACK : WHITE) : e + (k < 0.58 ? HOT : k < 0.8 ? GOLD + LIGHT : GOLD + MID), k < 0.58 ? 0.95 : 0.8);
  }
  return p.dots();
}
/** Before him: sparks of gold and white that run from the crossguard to the tip and off it, and a star at the tip as the gleam that runs up the blade (the clip draws it, 107 to 118) gets there; from his soles. */
export function surgeAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), t = slow(f), { gx, gy, c, s } = bladeAt(f), full = lit(f), ray = [5, 9, 13][f - SUNDER + 3];
  if (f < LIT || f >= SUNDER) return [];
  for (let k = 0; k < 46; k++) {
    const h = (n: number) => hash(k, n, 67), life = 4 + 4 * h(1), run = (t + 20 * h(2)) / life, v = run - Math.floor(run), d = 40 * v, side = (h(3) - 0.5) * (7 + 34 * v * v), x = R(gx + d * c - side * s), y = R(gy + d * s + side * c + 10 * v * v), q = e + (k % 3 ? GOLD : STEEL);
    if (h(4) > full + 0.1) continue;
    p.put(x, y, v < 0.5 ? (bead ? q + HOT : WHITE) : q + (v < 0.8 ? HOT : LIGHT));
    if (h(5) < 0.6) for (let j = 1; j < 5; j++) p.put(R(x - j * c), R(y - j * s), q + (j < 3 ? LIGHT : MID), 0.95);
  }
  if (ray) star(p, ...placesAt(f).tip, ray, bead ? e + HOT : WHITE, e + GOLD + LIGHT);
  return p.dots();
}
/** The air is pressed out round his boots: flat rings that run over the ground, and grit that lifts off it; from between his boots. half: 1 the far side, -1 the near one. */
export function ringsAt(f: number, bead: boolean, half: number): Dot[] {
  const p = new Plot(), e = el(bead), t = slow(f) - HOLD;
  if (t < 0 || f >= SUNDER) return [];
  for (let k = 0; k < 4; k++) {
    const u = (t - k * 1.15 + 1) / 3.4, rx = 9 + 40 * EOUT(Math.max(0, u)), n = R(rx * 6);
    if (u <= 0 || u >= 1) continue;
    for (let i = 0; i < n; i++) { const th = TAU * (i / n), S = Math.sin(th), x = R(rx * Math.cos(th)), y = R(-2 + rx * 0.2 * S); if (S >= 0 !== half > 0 || thin(x, y, ramp(u, 0.5, 1) * 0.7)) continue; p.put(x, y, u < 0.35 ? WHITE : e + (u < 0.7 ? HOT : LIGHT), 1 - 0.5 * u); p.put(x, y - 1, e + MID, 0.7 - 0.4 * u); }
  }
  if (half < 0) for (let k = 0; k < 22; k++) { const h = (n: number) => hash(k, n, 71), u = (t - 1.4 * h(1)) / (2 + 2 * h(2)), x = R(56 * (h(3) - 0.5)), y = R(-3 + (12 + 14 * h(4)) * u); if (u > 0 && u < 1) { p.put(x, y, EARTH); if (h(5) < 0.5) { p.put(x + 1, y, EARTH + 1); p.put(x, y - 1, EARTH + 2); p.put(x + 1, y - 1, EARTH + 2); } } }
  return p.dots();
}

// ---------- phase 5: the crescent and the crater ----------

/** The great crescent of steel-light, from the sky through the target into the ground, in stage coordinates; it goes on opening while the figures stand still. age: raw frames after 126. */
export function sunderAt(age: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), LIFE = 10;
  if (age < 0 || age >= LIFE) return [];
  const r = 55 + 11 * EOUT(age / LIFE), old = ramp(age, 3, LIFE);
  crescent(p, { at: [STRUCK - 48 + 2 * age, 20], rx: r, ry: r * 1.05, tilt: 0, a0: 2.25, a1: -0.5, w: 27, inks: e + GOLD }, 1, 0.85 * EIN(ramp(age, 3, LIFE)), old, e + STEEL);
  return p.dots();
}
const CRACKS = 15;
/** The crater: a dark bowl in the floor with its far rim lit, cracks that shoot out from it and glow until they have cooled; behind the figures, from (STRUCK, 0). There from 126 to the end. */
export function craterAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), age = f - CRATER, CY = -6;
  if (age < 0) return [];
  const grow = [0.55, 0.9][age] ?? 1, heat = 1 - ramp(age, 5, 18), rx = R(31 * grow), ry = 5 * grow;
  for (let k = 0; k < CRACKS; k++) {
    const h = (n: number) => hash(k, n, 79), th = TAU * ((k + 0.5 * (h(1) - 0.5)) / CRACKS), far = (46 + 40 * h(2)) * ([0.5, 0.85][age] ?? 1), n = R(far);
    let bend = 0;
    for (let d = 14; d < n; d++) {
      if (d % 6 === 0) bend += (hash(k, d, 80) - 0.5) * 6;
      const x = R(d * Math.cos(th) - bend * Math.sin(th)), y = R(CY + (d * Math.sin(th) + bend * Math.cos(th)) * 0.21), v = d / far, hot = heat * (1.25 - v);
      if (y > -1 || y < -22) continue;
      p.put(x, y, hot > 0.85 ? WHITE : hot > 0.6 ? e + GOLD + HOT : hot > 0.38 ? e + GOLD + LIGHT : hot > 0.18 ? e + GOLD + MID : hot > 0.06 ? e + GOLD + DARK : BLACK);
      if (v < 0.7) p.put(x, y - 1, v < 0.4 && hot > 0.5 ? e + GOLD + MID : BLACK);
    }
  }
  for (let y = -Math.ceil(ry); y <= ry; y++) for (let x = -rx; x <= rx; x++) { // the bowl
    const d = Math.hypot(x / rx, y / (ry + 0.4)), jag = 0.9 + 0.12 * Math.sin(x * 0.9) * Math.sin(x * 0.37 + 1);
    if (d > jag) continue;
    p.put(x, CY + y, d > jag - 0.16 ? EARTH + (y > 0 ? 1 : 0) : d < 0.45 * heat + 0.12 ? e + GOLD + (heat > 0.7 ? HOT : heat > 0.4 ? LIGHT : heat > 0.15 ? MID : DARK) : d < 0.7 * heat + 0.1 ? e + GOLD + (heat > 0.6 ? MID : DARK) : y > ry * 0.2 ? EARTH + 2 : BLACK);
  }
  for (let k = 0; k < 13; k++) { // slabs broken up at its rim
    const h = (n: number) => hash(k, n, 83), th = TAU * ((k + 0.4 * h(1)) / 13), x = R(rx * 1.08 * Math.cos(th)), y = R(CY + (ry + 1) * Math.sin(th)), w = 3 + Math.floor(4 * h(2)), up = R((3 + 5 * h(3)) * grow * (Math.sin(th) > 0 ? 1 : 0.7)), lean = Math.cos(th) > 0 ? 1 : -1;
    for (let j = 0; j <= up; j++) for (let i = 0; i < w - (j >> 1); i++) p.put(x + lean * (i + (j >> 1)), y + j, j === up || i === 0 ? EARTH : j > up / 2 ? EARTH + 1 : EARTH + 2);
  }
  return p.dots();
}
/** What the blow throws up, before the figures, from (STRUCK, 0): a fan of light out of the ground, the shock that runs along the floor, rocks and splinters of light that stand still in the hit-stop, and great dust. */
export function burstAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), age = f - CRATER, c = clock(f) - CRATER;
  if (age < 0) return [];
  kick(p, f, CRATER + 1, 0, 22, 74, 0, 40, 2); kick(p, f, CRATER + 5, 0, 12, 46, 0, 41, 1.7);
  if (age < 9) for (let k = 0; k < 17; k++) { // the fan
    const h = (n: number) => hash(k, n, 89), th = Math.PI * (0.05 + (0.9 * (k + 0.5 * h(1))) / 17), a = 8 + 9 * age, b = a + (30 + 34 * h(2)) * (1 - age / 9), q = e + (k % 2 ? GOLD : STEEL);
    for (let d = a; d < b; d++) { const v = (d - a) / (b - a), w = age < 4 && v < 0.5 ? 1 : 0; for (let o = 0; o <= w; o++) p.put(R(d * Math.cos(th)) + o, R(-4 + d * Math.sin(th)), v < 0.35 && age < 5 ? WHITE : q + (v < 0.6 ? HOT : v < 0.85 ? LIGHT : MID), 0.95); }
  }
  const run = age / 10; // the shock
  if (run < 1) for (const far of [104, 72]) { const rx = 16 + far * EOUT(run), fat = 1 + 4 * (1 - run), n = R(rx * 6); for (let i = 0; i < n; i++) { const th = TAU * (i / n), x = R(rx * Math.cos(th)), y = R(-6 + rx * 0.13 * Math.sin(th)); if (Math.sin(th) > 0.2 || thin(x, y, ramp(run, 0.4, 1))) continue; for (let o = 0; o < fat; o++) p.put(x, y + o, o ? e + (o < 2 ? GOLD + LIGHT : MID) : run < 0.5 ? WHITE : e + HOT, 1 - 0.4 * run); } }
  for (let k = 0; k < 54; k++) {
    const h = (n: number) => hash(k, n, 101), rock = k % 5 < 3, u = (c + 1) / (11 + 9 * h(1)), th = Math.PI * (0.1 + 0.8 * ((k + 0.7 * h(2)) / 54)), d = 10 + (36 + 62 * h(3)) * (1 - (1 - Math.min(1, u)) ** 2), x = R(d * Math.cos(th)), y = R(d * Math.sin(th) - 88 * u * u), size = rock ? 2 + Math.floor(3 * h(4)) : u < 0.4 ? 2 : 1;
    if (u >= 1 || y < -10) continue;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (!(rock && size > 2 && (i === 0 || i === size - 1) && j === (k & 1 ? 0 : size - 1))) p.put(x + i, y + j, rock ? EARTH + (j === size - 1 ? 0 : i < size - 1 && j ? 1 : 2) : u < 0.25 ? WHITE : e + (k % 2 ? GOLD : STEEL) + (u < 0.5 ? HOT : u < 0.8 ? LIGHT : MID));
    if (rock && u < 0.55) p.put(x + size, y + size - 1, EARTH + 2);
  }
  return p.dots();
}
/** The last of it comes down: ash and golden sparks over the whole field, in stage coordinates. */
export function settleAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), age = f - SETTLE + 3;
  if (age < 0) return [];
  for (let k = 0; k < 60; k++) {
    const h = (n: number) => hash(k, n, 127), u = (age - 9 * h(1)) / (8 + 7 * h(2)), x = R(-84 + 160 * h(3) + 3 * Math.sin(age * 0.5 + 6 * h(4))), y = R(4 + 62 * h(5) - (12 + 10 * h(6)) * u), ash = k % 3 === 0;
    if (u < 0 || u >= 1 || y < -8 || (h(7) > 0.6 && (age + k) % 3 === 0)) continue;
    p.put(x, y, ash ? DUST + (k & 1) : e + (k % 2 ? GOLD : STEEL) + (u < 0.5 ? HOT : LIGHT), ash ? 0.8 : 1);
    if (!ash && h(8) < 0.4 && u < 0.6) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.put(x + i, y + j, e + GOLD + MID, 0.7);
  }
  return p.dots();
}

// ---------- the backdrop ----------

export const BACK_W = 256, BACK_H = 192;
/** Where the backdrop hangs: its column 128 is stage x = 0 (it repeats every 256), the row GROUND_ROW is the first below y = 0, the lit edge of the floor. */
export const BACK_X = 128, GROUND_ROW = 152;
const BANNERS: [x: number, tall: number, lean: number, cloth: number][] = [[18, 62, 0.12, 24], [48, 40, -0.2, 8], [96, 55, -0.08, 24], [170, 47, 0.18, 8], [206, 66, -0.1, 24], [240, 36, 0.3, 24]]; // pole foot, height, lean; none right behind the target
/** A siege field at dusk: ash-grey smoke over a smouldering horizon, columns of smoke, far fires, a broken palisade with torn banners between its stakes, and trampled earth with a lit edge. First and last row are one colour each. */
export function backdrop(): Ix {
  const px = new Int16Array(BACK_W * BACK_H), sky = [0, 1, 2, 2, 3, 20, 17], floor = [19, 18, 18, 1, 0], tau = TAU / BACK_W, row0 = GROUND_ROW;
  const wave = (x: number, y: number) => Math.sin(2 * tau * x + y * 0.08 + 1) + 0.6 * Math.sin(5 * tau * x - y * 0.12 + 3) + 0.4 * Math.sin(11 * tau * x + y * 0.05); // repeats every 256
  const band = (tones: number[], v: number, x: number, y: number) => { const i = Math.floor(v), k = Math.max(0, (v - i - 0.45) / 0.55) * 16 > BAYER4[((y & 3) << 2) + (x & 3)] + 0.5 ? 1 : 0; return tones[Math.max(0, Math.min(tones.length - 1, i + k))]; };
  const set = (x: number, row: number, c: number) => { if (row >= 0 && row < BACK_H) px[row * BACK_W + (((x % BACK_W) + BACK_W) % BACK_W)] = c; }, get = (x: number, row: number) => px[row * BACK_W + (((x % BACK_W) + BACK_W) % BACK_W)];
  for (let row = 0; row < BACK_H; row++) for (let x = 0; x < BACK_W; x++) {
    if (row >= row0) { set(x, row, row === row0 ? 21 : band(floor, (row - row0) / 6.5 + 0.16 * wave(x * 2, row), x, row)); continue; }
    set(x, row, band(sky, (row / row0) ** 1.35 * 6.1 + 0.22 * wave(x, row) * ramp(row, 0, 30), x, row));
    if (row > row0 - 15 && Math.sin(3 * tau * x + 1) + 0.5 * Math.sin(8 * tau * x) > 0.25 + (row0 - row) * 0.09 && !thin(x, row, 0.55 - ramp(row, row0 - 13, row0) * 0.4)) set(x, row, 33); // it still burns there
  }
  for (const [x0, w0, seed] of [[62, 5, 1], [152, 4, 2], [222, 6, 3]]) for (let row = row0 - 4; row > 6; row--) { // columns of smoke, leaning with the wind
    const up = row0 - row, w = w0 + up * 0.13 + 1.6 * Math.sin(up * 0.21 + seed), mid = x0 + up * 0.22 + 3 * Math.sin(up * 0.07 + seed * 2), rare = ramp(up, 60, 140);
    for (let i = -Math.ceil(w); i <= w; i++) { const d = Math.abs(i) / w; if (d <= 1 && !thin(R(mid) + i, row, d * 0.6 + rare * 0.8)) set(R(mid) + i, row, i < -w * 0.35 && up < 46 ? 19 : up < 80 ? 2 : 1); }
  }
  for (let x = 0; x < BACK_W; x++) { const y = R(5 + 2.4 * Math.sin(3 * tau * x) + 1.7 * Math.sin(7 * tau * x + 2)); for (let j = 1; j <= y; j++) set(x, row0 - j, j === y ? 18 : 1); } // the far earthwork
  for (let k = 0; k < 43; k++) { // the palisade: pointed stakes, some of them down
    const h = (n: number) => hash(k, n, 141), x = k * 6 + (k > 20 ? -1 : 0), gap = Math.abs(x + 2 - BACK_X) < 16, tall = h(1) < 0.24 || gap ? 3 + Math.floor(4 * h(2)) : 15 + Math.floor(8 * h(2)), snapped = h(3) < 0.35;
    for (let j = 0; j < tall; j++) for (let i = 0; i < 4; i++) { if (j >= tall - 2 && (snapped ? (i + j + k) % 3 === 0 : i === 0 || i === 3)) continue; set(x + i, row0 - 1 - j, i === 0 ? 18 : i === 3 ? 0 : 1); }
    if (tall > 10 && h(4) < 0.7) for (let i = -1; i < 6; i++) set(x + i, row0 - 10, 0); // the cross beam
  }
  for (const [x, tall, lean, cloth] of BANNERS) { // torn banners on leaning poles
    for (let j = 0; j < tall; j++) { set(x + R(j * lean), row0 - 1 - j, 0); set(x + 1 + R(j * lean), row0 - 1 - j, 18); }
    const top = tall - 3, long = R(tall * 0.42), side = lean > 0 ? -1 : 1;
    for (let j = 0; j < long; j++) { const fray = 9 + 2 * Math.sin(j * 0.4 + x) - (j > long - 9 ? (hash(x, j >> 1, 5) * 9) : 0); for (let i = 1; i < fray; i++) { if (j > 5 && hash((x + i) >> 1, j >> 1, 6) < 0.1 + (j / long) * 0.2) continue; const c = Math.sin(i * 0.8 + j * 0.16) > 0.45 ? cloth : cloth === 24 ? 23 : 1; set(x + R((top - j) * lean) + side * i + (side > 0 ? 1 : 0), row0 - 1 - top + j, j === 0 ? 0 : i === 4 && j > 3 && j < long * 0.6 ? 20 : c); } }
  }
  for (let k = 0; k < 40; k++) { const x = R(256 * hash(k, 1, 151)), row = R(row0 - 6 - 100 * hash(k, 2, 151) ** 1.6); if (get(x, row) !== 0) set(x, row, hash(k, 3, 151) < 0.35 ? 34 : 33); } // embers in the air
  for (let k = 0; k < 46; k++) { const h = (n: number) => hash(k, n, 157), x = R(256 * h(1)), row = row0 + 2 + Math.floor(20 * h(2)), w = 2 + Math.floor((3 + (row - row0) * 0.4) * h(3)); for (let i = 0; i < w; i++) { set(x + i, row, h(4) < 0.5 ? 20 : 19); set(x + i, row + 1, 0); } } // clods and footprints
  for (const [x, row, dir] of [[34, 7, 1], [84, 12, -1], [196, 6, 1], [232, 14, -1]]) for (let i = 0; i < 11; i++) { set(x + i, row0 + row - (dir > 0 ? i >> 2 : (10 - i) >> 2), i > 8 ? (dir > 0 ? 24 : 9) : 21); } // spent arrows
  return { w: BACK_W, h: BACK_H, px: px.map((v, i) => i < BACK_W || i >= BACK_W * (BACK_H - 1) ? 0 : v) };
}

// ---------- the cinematic ----------

function draw(f: number, _view: { w: number; h: number }, bead: boolean): StagePiece[] {
  if (f < 0 || f >= END) return [];
  const out: StagePiece[] = [], add = (layer: StageLayer, dots: Dot[], x = 0, y = 0) => { if (dots.length) out.push({ layer, dots, x, y }); }, l = leaderAt(f), c = clock(f);
  add('back', rushAt(f, bead));
  add('back', craterAt(f, bead), STRUCK);
  add('back', ringsAt(f, bead, 1), l.x);
  add('back', liftAt(f, bead));
  add('mid', flameAt(f, bead), l.x);
  add('front', surgeAt(f, bead), l.x);
  add('front', ringsAt(f, bead, -1), l.x);
  add('front', dustAt(f));
  add('front', bashAt(f - 13, bead), ...RAMMED);
  add('front', lanceAt(c - 20, bead), ...stage(21, placesAt(21).tip));
  ARCS.forEach((a, i) => add('front', arcAt(i, c - a.f, bead)));
  add('front', rendAt(f, bead), ...CROSS);
  add('front', sunderAt(f - CRATER, bead));
  HITS.forEach((h, i) => { add('front', sparksAt(i, f, bead), ...(i ? chest(h.f) : RAMMED)); });
  add('front', burstAt(f, bead), STRUCK);
  SWAPS.forEach((s, i) => add('front', swapAt(i, f - s, bead), l.x));
  add('front', settleAt(f, bead));
  return out;
}

const cues: Partial<Record<number, CineSfx>> = {};
HITS.forEach((h, i) => { cues[h.f] = h.heavy || i % 2 ? 'hit' : 'chain'; });
for (const f of [BASH, CLEAVE + 1, RUSH, SUNDER]) cues[f] = 'swing';
for (const f of SWAPS) cues[f] = 'zap';
cues[0] = cues[HIGH] = 'charge'; cues[CRATER] = 'sever';

export const arsenal: CrushCine = {
  title: 'ARSENAL OF WAR', end: END, inks: INKS, hits: HITS, cuts: [HIGH, SUNDER],
  captions: [{ f: 0, to: WINDUP - 1, text: 'Steel answers all!' }, { f: HIGH, to: CRATER, text: 'Finishing Strike! Arsenal of War!' }],
  banner: { f: HOLD, to: CRATER }, eyes: { f: HIGH, to: 105 }, cues, // the eyes: over the raised sword, before its light outgrows it
  clock, leaderAt, victimAt, shotAt, quakeAt, veilAt, draw, backdrop,
};
