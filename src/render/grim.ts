// Ruinous Grudge, Aldric's isolated Soul Crush, as pure data and maths (no DOM, no Three): where the two stand on every frame, what the camera frames, and every effect outside his sprite: the dash, the ram's ring, five sword arcs,
// the Bead of Sin and the electric sphere it bursts into, the leap, the hang before the moon, the dive and the white X across the whole screen. Phases, hits and the hit-stops are grim-time.ts, his own frames painted/aldric-grim.ts,
// the contract crush-cine.ts. Frames are 1/30 s steps; lengths are whole stage pixels: x right, y up, the ground y = 0, the target's start x = 0. Bound by the Destiny Bead the electricity and the aura turn violet-black.
import { Dot, Plot } from './arrow';
import type { Actor, CineSfx, CrushCine, Shot, StageLayer, StagePiece, Victim } from './crush-cine';
import { APPEAR, BURST, CUT3, DASH, DIVE, END, HANG, HITS, LAND, LEAP, RAM, RELEASE, SEVER, THROW, ZAPS, clock } from './grim-time';
import { ANIM, EIN, EIO, EOUT, Pt } from './keys';
import { BAYER4, Ix, hash } from './pixel';

const R = Math.round, ramp = (f: number, a: number, b: number) => Math.max(0, Math.min(1, (f - a) / (b - a)));
/** The value of a stepped curve on f: [frame, value] keys, straight lines (or `ease`) between them. */
const curve = (keys: Pt[], f: number, ease = (t: number) => t) => { const i = keys.findIndex(k => k[0] > f), b = keys[i], a = keys[i - 1]; return i < 0 ? keys[keys.length - 1][1] : i === 0 ? b[1] : a[1] + (b[1] - a[1]) * ease((f - a[0]) / (b[0] - a[0])); };

// ---------- the actors ----------

/** Frame by frame, from frame `at` on: the ways that are more than a line. */
const DASHED = [-69, -57, -48, -40, -33, -27, -21, -16];
const LAUNCH: Pt[] = [[-4, 0], [-2, 0], [0, 0], [2, 0], [4, 2], [4, 2], [18, 9], [31, 14], [43, 12], [52, 5], [54, 0], [55, 0], [54, 0], [53, 0], [52, 0]]; // from CUT3: past the target, and on landing a little too far
const LEAPT: Pt[] = [[52, 4], [50, 36], [48, 84], [46, 130], [44, 170]];
const DIVED: Pt[] = [[27, 98], [22, 90], [17, 82], [12, 74], [8, 68], [3, 61], [-2, 55], [-6, 49], [-10, 44]];
const PASSED: Pt[] = [[-16, 38], [-23, 29], [-31, 18], [-38, 8], [-44, 0]]; // 125 to 129: the X is cut, he comes down beyond

/** Aldric. seen: false only on 90, out of the picture between the leap and the hang. */
export function leaderAt(f: number): Actor {
  const c = Math.max(0, Math.min(END - 1, clock(f))), at = (x: number, y: number, dir: 1 | -1, seen = true): Actor => ({ x: R(x) + 0, y: R(y) + 0, dir, seen });
  if (c < DASH) return at(-96 - 4 * EOUT(c / 6), 0, 1);
  if (c < RAM) return at(DASHED[c - DASH], 0, 1);
  if (c < CUT3) return at(curve([[17, -16], [21, -11], [27, -10], [32, -5], [37, -4]], c), 0, c === 29 || c === 30 ? -1 : 1); // his back turned: half of the spin
  if (c < THROW) return at(...LAUNCH[c - CUT3], c < 48 ? 1 : -1);
  if (c < LEAP) return at(52, 0, -1);
  if (c < APPEAR) return at(...LEAPT[c - LEAP], -1, c < APPEAR - 1);
  if (c < DIVE) return at(30, curve([[97, 107], [98, 106], [103, 105], [108, 104]], c, t => Math.floor(t)), -1);
  if (c < SEVER) return at(...DIVED[c - DIVE], -1);
  return c < LAND ? at(...PASSED[c - 125], -1) : at(-44, 0, -1);
}

/** The target's chest over its soles: what every blow, the Bead and the sphere aim at. */
export const CHEST: Pt = [0, 13];
const HIT = ANIM.hit[0], DEATH = ANIM.death[0], KO = ANIM.ko[0], TOSSED = DEATH + 18, KNEEL = DEATH + 14;
/** The target: it recoils on the ground, is launched on 42, hangs in the air from 52 on (jolted by every zap) and falls when the X is cut. */
export function victimAt(f: number, slain: boolean): Victim {
  const c = Math.max(0, Math.min(END - 1, clock(f))), n = HITS.filter(h => h.f <= c).length, age = n ? c - HITS[n - 1].f : 99, flash = n > 0 && age < 2, at = (x: number, y: number, frame: number): Victim => ({ x: R(x) + 0, y: R(y) + 0, frame, flash });
  if (c < RAM) return at(0, 0, ANIM.idle[c]);
  if (c < 44) return at(curve([[17, 0], [18, 4], [19, 6], [21, 8], [24, 9], [28, 10], [32, 12]], c), 0, HIT + (c === 42 ? 4 : Math.min(5, age)));
  if (c <= 52) return at(12 + 2 * ramp(c, 43, 49), 52 * EOUT(ramp(c, 43, 52)), DEATH + Math.min(18, 16 + ((c - 44) >> 1)));
  if (c < LEAP) {
    const j = n > 7 ? age : 99, bob = R(1.2 * Math.sin(c * 0.3)); // thrown about by the six ticks, one way and the other
    return at(14 + (j < 4 ? [1, -1, 1, 0][j] : 0), 52 + (j < 4 ? [3, -2, 2, -1][j] : bob), j < 6 ? TOSSED + (n % 2 ? -1 : 1) : TOSSED);
  }
  if (c < 125) return at(14, 52 + (c < DIVE ? R(1.2 * Math.sin(slow(c) * 0.3)) : age === 0 ? -2 : 0), c < 116 ? TOSSED : TOSSED + (n % 2 ? -1 : 1));
  const down = ramp(c, 124, 136), y = 52 * (1 - down * down), x = 14 + 4 * down;
  if (c < 136) return at(x, y, slain ? DEATH + (c < 130 ? 19 : 20) : DEATH + (c < 132 ? 18 : 17));
  return at(18, 0, !slain ? KNEEL + Math.max(0, 138 - c) : c < 144 ? DEATH + 22 + (c - 136) : KO + (c - 144));
}
const chest = (f: number): Pt => { const v = victimAt(f, false); return [v.x + CHEST[0], v.y + CHEST[1]]; };

// ---------- the camera ----------

/** The loose, slow things of the hang (aura, embers) live at a third of the speed from 98 to 112. */
export const slow = (f: number) => f < HANG ? f : f < DIVE ? HANG + (f - HANG) / 3 : f - (2 * (DIVE - HANG)) / 3;

const WIDE = { w: 170, h: 116 };
export function shotAt(f: number): Shot {
  if (f < RAM) return { x: leaderAt(f).x + 26, y: 22, w: 120, h: 64 };
  if (f < CUT3) return { x: 2, y: 26, w: 130, h: 76 };
  if (f < APPEAR) return { x: 20, y: 48, ...WIDE };
  if (f < HANG) return { x: 24, y: 112, w: 110, h: 76 };
  if (f < 105) return { x: 32, y: 120, w: 80, h: 56 };
  if (f < 107) return { x: 28, y: 108, w: 100, h: 70 };
  if (f < 109) return { x: 24, y: 96, w: 130, h: 90 };
  if (f < LAND) return { x: 20, y: R(84 - 24 * EIO(ramp(f, DIVE - 1, 121))), ...WIDE };
  return { x: -14, y: 34, w: 150, h: 90 };
}
const QUAKES: [number, number[]][] = [[RAM, [5, 4, 3, 2, 1, 1]], [22, [2, 1]], [24, [1]], [32, [2, 1]], [34, [1]], [42, [5, 4, 3, 2, 1]], [BURST, [2, 1]], ...[65, 67, 73, 75, 81, 83].map((z, i): [number, number[]] => [z, i % 2 ? [2, 1] : [3, 2]]), [116, [3, 2, 1]], [119, [3, 2]], [121, [6, 9, 8, 7, 5, 4, 3, 2, 1]], [LAND, [3, 2, 1]], [136, [1]]];
/** px of screen shake: the ram and the launcher hard, the second cut of the X the hardest. */
export const quakeAt = (f: number) => Math.max(0, ...QUAKES.map(([at, q]) => q[f - at] ?? 0));
/** White on two frames only, as the X is cut; black: in from the dark at the start, out at the end. */
export const veilAt = (f: number) => ({ white: f === SEVER ? 0.85 : f === SEVER + 1 ? 0.45 : 0, black: [0.7, 0.35][f] ?? (f >= END ? 1 : [0.35, 0.7, 1][f - END + 3] ?? 0) });

// ---------- colours ----------

/** Twice, from hot to dark (cold violet lightning, then the Bead's violet-black); then what never changes: white, black, two steels, two bloods, three dusts. */
export const INKS = ['#e4fbff', '#8fe6ff', '#9a72ff', '#6330d0', '#2c1262', '#f0d8ff', '#c470ff', '#7a26cc', '#35106a', '#07030d', '#ffffff', '#08050f', '#c6d6e4', '#7f8fb0', '#d2283c', '#7a1428', '#b7a6b4', '#7d6c86', '#4d3f5c'];
export const BEAD = 5; // the first ink of the Bead's half
const HOT = 0, CYAN = 1, ELEC = 2, VIOL = 3, DEEP = 4, WHITE = 10, STEEL = 12, IRON = 13, BLOOD = 14, GORE = 15, DUST = 16;
const el = (bead: boolean) => (bead ? BEAD : 0), thin = (x: number, y: number, u: number) => BAYER4[((y & 3) << 2) + (x & 3)] < u * 16;

// ---------- brushes ----------

/** Aldric's sword arc: part of a tilted ellipse, swept from angle a0 to a1; w = its greatest breadth. */
interface Arc { at: Pt; rx: number; ry: number; tilt: number; a0: number; a1: number; w: number; f: number; sweep: number; life: number }
/** On raw frame order: the rising cut (22, 24), the backhand (32, 34), the launcher (42, 45) and the two of the X (116; 119, 121). */
export const ARCS: Arc[] = [
  { at: [-6, 15], rx: 25, ry: 25, tilt: 0, a0: -2.3, a1: 1.25, w: 11, f: 20, sweep: 3, life: 7 },
  { at: [0, 15], rx: 33, ry: 12, tilt: 0.14, a0: 0.5, a1: -3.7, w: 12, f: 30, sweep: 3, life: 7 },
  { at: [4, 24], rx: 27, ry: 36, tilt: -0.1, a0: -1.9, a1: 1.9, w: 14, f: 40, sweep: 3, life: 7 },
  { at: [-22, 100], rx: 50, ry: 50, tilt: 0, a0: 0.15, a1: -1.45, w: 10, f: 114, sweep: 2, life: 7 },
  { at: [50, 100], rx: 50, ry: 50, tilt: 0, a0: 2.99, a1: 4.59, w: 12, f: 119, sweep: 2, life: 7 },
];
/** Arc i, age frames after it began: a crescent with a white edge that shoots out, then closes from its tail and cools to violet. */
export function arcAt(i: number, age: number): Dot[] {
  const { at: [cx, cy], rx, ry, tilt, a0, a1, w, sweep, life } = ARCS[i], p = new Plot();
  if (age < 0 || age >= life) return [];
  const head = Math.min(1, (age + 1) / sweep), tail = 0.9 * EIN(ramp(age, sweep - 1, life)), old = ramp(age, sweep, life), m = Math.ceil(Math.max(rx, ry)) + 1, turn = Math.sign(a1 - a0), span = Math.abs(a1 - a0), cos = Math.cos(tilt), sin = Math.sin(tilt);
  for (let y = -m; y <= m; y++) for (let x = -m; x <= m; x++) {
    const nx = (x * cos + y * sin) / rx, ny = (y * cos - x * sin) / ry, rho = Math.hypot(nx, ny);
    if (rho > 1 || rho < 0.3 || cy + y < -4) continue; // the floor
    const s = ((((Math.atan2(ny, nx) - a0) * turn) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) / span;
    if (s > head || s < tail) continue;
    const t = (s - tail) / (head - tail || 1), deep = (1 - rho) * Math.hypot(x, y) / rho, wide = w * (1 - 0.6 * old) * Math.sin(Math.PI * t ** 1.4) ** 0.8;
    if (deep > wide) continue;
    const k = deep / wide;
    p.put(cx + x, cy + y, deep < 1.6 - old ? (old < 0.7 ? WHITE : CYAN) : k < 0.4 ? (old < 0.4 ? HOT : CYAN) : k < 0.72 ? (old < 0.4 ? CYAN : ELEC) : ELEC, deep < 1.6 ? 1 : (k < 0.4 ? 0.85 : k < 0.72 ? 0.6 : 0.35) * (1 - 0.4 * old));
  }
  return p.dots();
}

/** A star of light: four long rays, a small round heart. */
function star(p: Plot, x: number, y: number, ray: number, core: number, rim: number) {
  for (let j = -ray; j <= ray; j++) for (let i = -ray; i <= ray; i++) {
    const a = Math.abs(i), b = Math.abs(j), long = Math.min(a, b) <= (1 - Math.max(a, b) / (ray + 0.5)) * 1.9, round = Math.hypot(i, j) <= ray * 0.36;
    if (round || long) p.put(x + i, y + j, Math.max(a, b) > ray * 0.62 ? rim : core);
  }
}
/** A ball of dust, lit from above, that thins out as u runs to 1. */
function puff(p: Plot, x: number, y: number, r: number, u: number) {
  const m = Math.ceil(r);
  for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) {
    const d = Math.hypot(i, j) / r, X = R(x) + i, Y = R(y) + j;
    if (d <= 1 && Y >= -3 && !thin(X, Y, ramp(u, 0.35, 1) * (0.5 + d * 0.8))) p.put(X, Y, DUST + (j > r * 0.35 ? 0 : j > -r * 0.35 ? 1 : 2), u < 0.5 ? 0.9 : 0.7);
  }
}
/** Dust that leaves (x, 0) on frame `born`: n balls thrown to the sides (lean -1..1: which one), rolling out low over the floor. */
function kick(p: Plot, f: number, born: number, x: number, n: number, far: number, lean: number, seed: number) {
  for (let k = 0; k < n; k++) {
    const h = (i: number) => hash(seed * 32 + k, i, 97), life = 8 + Math.floor(5 * h(1)), u = (f - born) / life, side = lean || (k % 2 ? 1 : -1);
    if (u < 0 || u >= 1) continue;
    puff(p, x + side * far * (0.25 + 0.75 * h(2)) * EOUT(u), 1 + (3 + 6 * h(3)) * EOUT(u), (1.6 + 2.2 * h(4)) * (0.6 + 0.7 * u), u);
  }
}
/** Lightning: a jagged line from a to b, white-hot with a glow on both sides. */
function bolt(p: Plot, [ax, ay]: Pt, [bx, by]: Pt, seed: number, core: number, glow: number, a = 1) {
  const n = 5, len = Math.hypot(bx - ax, by - ay) || 1, node = (i: number): Pt => { const o = i === 0 || i === n ? 0 : (hash(seed, i, 29) - 0.5) * len * 0.55, t = i / n; return [ax + (bx - ax) * t - ((by - ay) / len) * o, ay + (by - ay) * t + ((bx - ax) / len) * o]; }, line: Pt[] = [];
  for (let i = 0; i < n; i++) { const [x0, y0] = node(i), [x1, y1] = node(i + 1), m = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let k = 0; k <= m; k++) line.push([R(x0 + ((x1 - x0) * k) / m), R(y0 + ((y1 - y0) * k) / m)]); }
  for (const [x, y] of line) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.put(x + i, y + j, glow, 0.7 * a);
  for (const [x, y] of line) p.put(x, y, core, a);
}

// ---------- phase 1 and 2: the dash, the ram, the blows ----------

/** Lines of speed that rush past him while he dashes (they come with the camera), over the floor and, fewer, through the air. */
export function rushAt(f: number): Dot[] {
  const p = new Plot(), v = f < DASH ? 0 : f < RAM ? 1 : 1 - (f - RAM + 1) / 4, at = leaderAt(f).x;
  if (v <= 0) return [];
  for (let k = 0; k < 46; k++) {
    const h = (n: number) => hash(k, n, 11), floor = k < 28, y = floor ? -1 - Math.floor(11 * h(1)) : 3 + Math.floor(44 * h(1)), long = R((floor ? 16 + 34 * h(2) : 10 + 26 * h(2)) * v), x = at + 95 - R(((f - DASH) * (24 + 10 * h(3)) + 190 * h(4)) % 190);
    for (let i = 0; i < long; i++) p.put(x + i, y, floor ? (y > -5 ? STEEL : IRON) : h(5) < 0.5 ? HOT : ELEC, (floor ? 0.55 : 0.4) * (i < long * 0.3 ? 1 : i < long * 0.65 ? 0.7 : 0.4));
  }
  return p.dots();
}
/** The dust his boots tear up: a scrape as he coils, a wake through the dash, a skid at the ram. */
export function wakeAt(f: number): Dot[] {
  const p = new Plot();
  kick(p, f, 3, -106, 4, 12, -1, 1);
  for (let b = DASH; b < RAM; b++) kick(p, f, b, leaderAt(b).x - (b === DASH ? 22 : 6), b < 10 ? 5 : 2, 15, -1, b);
  kick(p, f, RAM, -12, 5, 16, 1, 20); kick(p, f, 41, 0, 7, 20, 0, 21); kick(p, f, 48, 52, 5, 14, 1, 22);
  return p.dots();
}
/** The ram's shock ring, seen from the side: tall and narrow, it runs out along the ground from where the shoulder struck. age: frames after 15. */
export function shockAt(age: number): Dot[] {
  const p = new Plot(), u = age / 7;
  if (age < 0 || u >= 1) return [];
  const rx = 5 + 13 * EOUT(u), ry = 9 + 23 * EOUT(u), fat = 3.4 * (1 - u) + 0.6;
  for (let y = -Math.ceil(ry); y <= ry; y++) for (let x = -Math.ceil(rx); x <= rx; x++) {
    const rho = Math.hypot(x / rx, y / ry), deep = (1 - rho) * Math.hypot(x, y) / (rho || 1);
    if (rho <= 1 && deep <= fat && y >= -18 && !thin(x, y, ramp(u, 0.45, 1) * 0.8)) p.put(x, y, deep < 1.2 ? (u < 0.5 ? WHITE : HOT) : u < 0.4 ? CYAN : ELEC, u < 0.6 ? 0.95 : 0.6);
  }
  if (age < 4) for (let k = 0; k < 9; k++) { // rays thrown on in the direction of the blow
    const th = -1.1 + (2.2 * k) / 8 + 0.2 * (hash(k, 1, 13) - 0.5), a = 7 + 5 * age, b = a + (12 + 8 * hash(k, 2, 13)) * (1 - age / 5);
    for (let d = a; d < b; d++) p.put(R(d * Math.cos(th)), R(d * Math.sin(th)), d < a + 4 ? WHITE : HOT, 0.9);
  }
  return p.dots();
}
/** The sparks of hit i, from the target's chest, on frame f: a star, splinters flung out and falling; the sword draws blood. The zaps' stay inside the sphere. */
export function sparksAt(i: number, f: number): Dot[] {
  const h = HITS[i], age = clock(f) - h.f, low = -3 - chest(h.f)[1], p = new Plot(), heavy = !!h.heavy, zap = i > 6 && i < 13, life = heavy ? 11 : 7;
  if (age < 0 || age >= life || f < h.f) return [];
  const u = age / life;
  if (!zap) for (let k = 0; k < (heavy ? 22 : 11); k++) {
    const r = (n: number) => hash(i * 64 + k, n, 43), blood = i > 0 && k % 3 === 0, th = 2 * Math.PI * ((k + 0.8 * r(1)) / (heavy ? 22 : 11)), d = 4 + (heavy ? 34 : 20) * (0.4 + 0.6 * r(2)) * EOUT(ramp(age + 1, 0, life)), long = blood ? 1 : Math.max(1, R((heavy ? 6 : 4) * (1 - u)));
    for (let n = 0; n < long; n++) { const x = R((d - n) * Math.cos(th)), y = R((d - n) * Math.sin(th) - 9 * u * u); if (y < low) continue; p.put(x, y, blood ? (u < 0.5 ? BLOOD : GORE) : n > long / 2 ? ELEC : u < 0.4 ? WHITE : u < 0.7 ? HOT : CYAN); if (blood && u < 0.6) p.put(x + 1, y, GORE); }
  }
  if (age < 3) star(p, 0, 0, Math.max(2, (heavy ? 13 : zap ? 6 : 9) - 3 * age), WHITE, age ? CYAN : HOT);
  return p.dots();
}

// ---------- phase 3: the Bead and the sphere ----------

/** His left hand as he lets the Bead go, from his soles, x the way he looks. */
export const HAND: Pt = [17, 19];
/** The Bead's middle on the way: in his hand on RELEASE, at the target's chest exactly on BURST, on a low bow. */
export function beadAt(f: number): Pt {
  const u = ramp(f, RELEASE, BURST), l = leaderAt(RELEASE), [tx, ty] = chest(BURST), x = l.x + l.dir * HAND[0], y = l.y + HAND[1];
  return [R(x + (tx - x) * u), R(y + (ty - y) * u + 9 * 4 * u * (1 - u))];
}
/** The Bead of Sin in flight, black at heart in a rim of light, and its tail. */
export function throwAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead);
  if (f < RELEASE || f > BURST + 2) return [];
  for (let k = 0; k <= 60; k++) { // the tail: the way it came, up to two frames back, thinning
    const back = (k / 60) * 2.6, g = f - back, u = back / 2.6;
    if (g < RELEASE || g > BURST) continue;
    const [x, y] = beadAt(g), w = R(2.4 * (1 - u));
    for (let o = -w; o <= w; o++) p.put(x + (o >> 1), y + o, e + (Math.abs(o) < w ? (u < 0.35 ? HOT : CYAN) : u < 0.5 ? ELEC : VIOL), 1 - 0.6 * u);
    if (k % 4 === 0) p.put(x + R(7 * (hash(k, f, 3) - 0.5)), y + R(9 * (hash(k, f, 4) - 0.5)), e + CYAN, 0.9);
  }
  if (f > BURST) return p.dots();
  const [x, y] = beadAt(f);
  for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const d = Math.hypot(i, j); if (d <= 5) p.put(x + i, y + j, d < 1.5 ? e + DEEP : d < 2.6 ? WHITE : d < 3.6 ? e + CYAN : e + ELEC, d < 3.6 ? 1 : 0.55); }
  p.put(x - 1, y + 1, WHITE);
  return p.dots();
}

/** The sphere's radius: it opens on 62, is 18 wide, beats out to 26 on every zap; after the third it shrinks to a net of sparks that still holds the target, until the X cuts it. 0: not there. */
export function radiusAt(f: number) {
  if (f < BURST || f >= SEVER) return 0;
  const z = ZAPS.filter(z => z <= f).at(-1);
  if (z === undefined) return [6, 12, 16][f - BURST];
  return f >= LEAP ? R(18 - 5 * ramp(f, LEAP, APPEAR)) : [26, 25, 23, 21, 20, 19][f - z] ?? 18;
}
/** The half of the sphere behind the target: a violet haze with dark clouds turning in it (the Bead's is black at heart). */
export function hazeAt(f: number, bead: boolean): Dot[] {
  const r = radiusAt(f), p = new Plot(), e = el(bead), idle = f >= APPEAR;
  if (!r) return [];
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = Math.hypot(x, y) / (r + 0.4);
    if (d > 1) continue;
    const swirl = Math.sin(3 * Math.atan2(y, x) + 5 * d - 0.45 * f) * 0.16, k = d + swirl;
    if (idle) { if (d > 0.72 && !thin(x, y, 0.5)) p.put(x, y, e + VIOL, 0.5); } else p.put(x, y, e + (k > 0.86 ? ELEC : k > 0.55 ? VIOL : DEEP), bead ? 0.75 : 0.62);
  }
  return p.dots();
}
/** The half before it: the crackling rim, a cold gleam, and five forks of lightning that strike a new way every second frame. Nothing leaves the radius. */
export function sphereAt(f: number, bead: boolean): Dot[] {
  const r = radiusAt(f), p = new Plot(), e = el(bead), shape = f >> 1, idle = f >= LEAP, beat = !idle && r > 20;
  if (!r) return [];
  for (let k = 0; k < 220; k++) {
    const th = (2 * Math.PI * k) / 220, n = hash(R(k / 6), shape, 7), d = r - (n > 0.72 ? 2 : n > 0.4 ? 1 : 0), x = R(d * Math.cos(th)), y = R(d * Math.sin(th));
    if (idle ? n > 0.35 : n < 0.1) continue;
    p.put(R((d - 1) * Math.cos(th)), R((d - 1) * Math.sin(th)), e + ELEC, 0.7);
    p.put(x, y, beat ? (n > 0.5 ? WHITE : e + HOT) : e + (n > 0.6 ? HOT : CYAN), idle ? 0.7 : 1);
  }
  if (!idle) for (let k = 0; k < 40; k++) { const th = 1.9 + k / 40, x = R(r * 0.8 * Math.cos(th)), y = R(r * 0.8 * Math.sin(th)); p.put(x, y, WHITE, 0.9); } // the gleam of a glass ball
  const forks = idle ? (f < APPEAR ? 3 : 2) : 5;
  for (let k = 0; k < forks; k++) {
    const s = shape * 8 + k, th = 2 * Math.PI * ((k + 0.7 * hash(s, 1, 17)) / forks) + 0.5 * shape, a = r * (idle ? 0.55 : 0.12), b = r - 2.5, tip: Pt = [b * Math.cos(th + (idle ? 0.8 : 0)), b * Math.sin(th + (idle ? 0.8 : 0))], q = new Plot();
    bolt(q, [a * Math.cos(th), a * Math.sin(th)], tip, s, beat ? WHITE : e + HOT, e + (beat ? CYAN : ELEC));
    if (beat) bolt(q, [tip[0] * 0.55, tip[1] * 0.55], [b * Math.cos(th + 0.6), b * Math.sin(th + 0.6)], s + 400, e + HOT, e + ELEC, 0.9);
    q.each((x, y, ink, al) => { if (Math.hypot(x, y) <= r) p.put(x, y, ink, al); });
  }
  return p.dots();
}

// ---------- phase 4: the leap and the hang ----------

/** What he leaves behind as he springs out of the picture: streaks straight up his way, thinning from below, from (his x, 0). */
export function leapAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), age = f - LEAP;
  if (age < 0 || age > 6) return [];
  const top = age < 5 ? LEAPT[age][1] + 24 : 194, low = age < 2 ? 0 : 194 * EIN((age - 1) / 6);
  for (let k = 0; k < 7; k++) {
    const h = (n: number) => hash(k, n, 31), x = 48 + (k - 3) * 3 + R(2 * h(1)), a = R(low + 26 * h(2)), b = R(top - 34 * h(3) * (k === 3 ? 0 : 1)), w = k === 3 ? 5 : k % 2 ? 1 : 2;
    for (let y = a; y < b; y++) { const t = (y - a) / (b - a); for (let i = 0; i < w; i++) p.put(x + i, y, k === 3 && i > 0 && i < 4 ? (t > 0.6 ? WHITE : e + HOT) : e + (t > 0.6 ? CYAN : t > 0.25 ? ELEC : VIOL), Math.max(0.25, R(8 * t) / 8) * (1 - age * 0.08)); }
  }
  kick(p, f, LEAP, 50, 8, 20, 0, 23);
  return p.dots();
}
/** The flash he comes out of, from his soles, high up: a column of light that closes. age: frames after 91. */
export function appearAt(age: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead);
  if (age < 0 || age > 5) return [];
  const w = [9, 6, 4, 2, 1, 1][age], h = 30 + 7 * age;
  for (let y = -h; y <= h; y++) { const n = R(w * Math.sqrt(1 - (y / h) ** 2)); for (let x = -n; x <= n; x++) p.put(x, y + 15, Math.abs(x) < n - 1 && age < 3 ? WHITE : e + (Math.abs(x) < n ? HOT : ELEC), age < 3 ? 0.95 : 0.6); }
  for (let k = 0; k < 14; k++) { const th = 2 * Math.PI * (k / 14 + hash(k, 1, 5) * 0.05), d = 14 + 6 * age * (0.6 + hash(k, 2, 5)); for (let n = 0; n < 5 - age; n++) p.put(R((d + n) * Math.cos(th)), 15 + R((d + n) * Math.sin(th)), e + (n ? CYAN : HOT)); }
  return p.dots();
}
/** The aura round him while he hangs, from his soles: tongues of violet fire and embers, from 98 on at a third of the speed. */
export function auraAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), t = slow(f), full = ramp(f, APPEAR + 1, HANG);
  if (f <= APPEAR || f >= DIVE + 2) return [];
  for (let y = -6; y <= 46; y++) for (let x = -19; x <= 19; x++) { // the fire: a flame's outline, licked by three waves
    const v = (y + 6) / 52, half = (13 * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.12)) ** 0.7 + 2.6 * Math.sin(y * 0.33 - t * 0.9 + (x > 0 ? 2 : 0)) + 1.6 * Math.sin(y * 0.8 - t * 1.6)) * full, d = Math.abs(x) / Math.max(0.1, half);
    if (d < 1 && !thin(x, y, ramp(v, 0.55, 1.05))) p.put(x, y, e + (d > 0.8 ? CYAN : d > 0.55 ? ELEC : d > 0.3 ? VIOL : DEEP), d > 0.8 ? 0.8 : d > 0.55 ? 0.7 : 0.55);
  }
  for (let k = 0; k < 26; k++) {
    const h = (n: number) => hash(k, n, 67), life = 12 + 8 * h(1), u = ((t + 30 * h(2)) % life) / life, x = R(46 * (h(3) - 0.5) * (1 + 0.6 * u) + 3 * Math.sin(t * 0.3 + 6 * h(4))), y = R(-14 + 30 * h(5) + 40 * u);
    if (u > 0.85) continue;
    p.put(x, y, u < 0.4 ? e + HOT : e + CYAN); if (h(6) < 0.5) { p.put(x + 1, y, e + CYAN); p.put(x, y - 1, e + ELEC); p.put(x + 1, y - 1, e + ELEC); }
  }
  return p.dots();
}
/** The tip of the sword drawn back over his shoulder, from his soles, x the way he looks: where the gleam sits. */
export const TIP: Pt = [-13, 38];
export function glintAt(f: number): Dot[] {
  const p = new Plot(), n = [0, 3, 6, 9, 11, 9, 7, 5, 4, 3, 2][f - HANG - 1] ?? 0;
  if (n) star(p, 0, 0, n, WHITE, ELEC);
  return p.dots();
}

// ---------- phase 5: the dive, the X, the landing ----------

/** The streak of his fall: five lines through where he just was, in stage coordinates; it stands still with him in the hit-stop. */
export function diveAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), c = clock(f), way = Array.from({ length: 5 }, (_, i) => leaderAt(Math.max(DIVE - 1, c - i)));
  if (f < DIVE || c > 127) return [];
  for (let k = 0; k < 5; k++) for (let i = 0; i < 4; i++) {
    const a = way[i], b = way[i + 1], n = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)), o = (k - 2) * 5, up = [8, 18, 26, 20, 10][k];
    for (let s = 0; s < n; s++) { const u = (i + s / n) / 4, w = k === 2 ? 3 : 2; if (u < 0.55 + 0.45 * hash(k, 1, 23)) for (let j = 0; j < w; j++) p.put(R(a.x + ((b.x - a.x) * s) / n) + o + j, R(a.y + ((b.y - a.y) * s) / n) + up, u < 0.2 ? WHITE : e + (u < 0.45 ? HOT : u < 0.7 ? CYAN : ELEC), 0.9 - 0.6 * u); }
  }
  return p.dots();
}
/** The end of the sphere under the second cut: its ring bursts out, splinters after it, from the target's chest. age: raw frames after 121, for nothing of it stops. */
export function burstAt(age: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), u = age / 9;
  if (age < 0 || u >= 1) return [];
  const r = 14 + 34 * EOUT(u), fat = 5 * (1 - u) + 0.8, m = Math.ceil(r);
  for (let y = -m; y <= m; y++) for (let x = -m; x <= m; x++) { const d = r - Math.hypot(x, y); if (d >= 0 && d < fat && !thin(x, y, ramp(u, 0.3, 1) * 0.85)) p.put(x, y, d < 1.5 ? (u < 0.5 ? WHITE : e + HOT) : e + (d < 3 ? CYAN : ELEC), u < 0.5 ? 0.95 : 0.65); }
  for (let k = 0; k < 24; k++) {
    const h = (n: number) => hash(k, n, 101), th = 2 * Math.PI * ((k + 0.6 * h(1)) / 24), d = 12 + (30 + 40 * h(2)) * EOUT(u), size = u < 0.4 ? 3 : u < 0.75 ? 2 : 1, x = R(d * Math.cos(th)), y = R(d * Math.sin(th) - 16 * u * u);
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) p.put(x + i, y + j, k % 4 === 0 ? (u < 0.5 ? BLOOD : GORE) : u < 0.3 ? WHITE : e + (u < 0.6 ? CYAN : ELEC));
  }
  return p.dots();
}

export const SLICE = 8; // frames of the X: 122 to 129
/** The white X over the whole screen, from its middle: corner to corner, first from the upper right to the lower left, then from the upper left to the lower right; it opens in two frames and closes from the tails.
 *  A row of each diagonal is two runs (violet, white over it), so even the tallest phone stays under 4 x (h + 2) quads. */
export function sliceAt(f: number, w: number, h: number, bead: boolean): Dot[] {
  const age = f - SEVER, out: Dot[] = [], e = el(bead);
  if (age < 0 || age >= SLICE) return out;
  const H = Math.ceil(h / 2), W = Math.ceil(w / 2), s = W / H, lean = Math.hypot(1, s), fat = [5, 11, 13, 11, 8, 6, 4, 2][age] * Math.max(0.8, Math.min(1.5, Math.min(w, h) / 120));
  for (const [i, dir] of [[0, 1], [1, -1]]) {
    const head = age ? 1 : [0.75, 0.45][i], tail = [0, 0, 0, 0, 0.12, 0.3, 0.52, 0.76][age];
    for (let y = H; y >= -H; y--) {
      const t = (H - y) / (2 * H);
      if (t > head || t < tail) continue;
      const v = (t - tail) / (head - tail), thick = fat * (0.3 + 0.7 * Math.sin(Math.PI * v)), white = Math.max(1, Math.ceil(thick * lean * 0.6), Math.ceil(s)), rim = Math.max(1, R(thick * lean * 0.22)), x = R(dir * y * s) - (white >> 1);
      out.push({ x: x - rim, y, w: white + 2 * rim, ink: e + ELEC, a: 0.9 }, { x, y, w: white, ink: WHITE, a: 1 });
    }
  }
  return out;
}
/** Dust of the landings: his (130, a long skid and a ring) and the target's (136), in stage coordinates. */
export function landAt(f: number): Dot[] {
  const p = new Plot(), u = (f - LAND) / 7;
  kick(p, f, LAND, -44, 14, 34, 0, 24); kick(p, f, LAND + 1, -48, 6, 30, -1, 25); kick(p, f, 136, 18, 8, 22, 0, 26);
  if (u >= 0 && u < 1) for (let s = -1; s <= 1; s += 2) for (let i = 0; i < R(16 * (1 - u)); i++) p.put(-44 + s * R(12 + 34 * EOUT(u) - i), 0, i < 5 ? HOT : IRON, 0.8); // the shock runs out along the floor
  return p.dots();
}

// ---------- the backdrop ----------

export const BACK_W = 256, BACK_H = 192;
/** Where the backdrop hangs: its column 128 is stage x = 0 (it repeats every 256), the row GROUND_ROW is the first below y = 0, the lit edge of the floor. */
export const BACK_X = 128, GROUND_ROW = 152;
/** The moon: middle in stage px, radius. He hangs before it. */
export const MOON = { x: 30, y: 118, r: 27 };
/** Dusk: near-black above, violet in dithered bands down to a thin glow on the horizon, the pale moon with thin clouds across it, a bare floor with a lit edge. First and last row are one colour each. */
export function backdrop(): Ix {
  const px = new Int16Array(BACK_W * BACK_H), sky = [0, 0, 1, 26, 26, 27], floor = [27, 26, 1, 0, 0], tau = (2 * Math.PI) / BACK_W;
  const wave = (x: number, y: number) => Math.sin(2 * tau * x + y * 0.09) + 0.6 * Math.sin(5 * tau * x - y * 0.13 + 1) + 0.4 * Math.sin(9 * tau * x + 2.4); // repeats every 256
  const band = (ramp: number[], v: number, x: number, y: number) => { const i = Math.floor(v), k = Math.max(0, (v - i - 0.45) / 0.55) * 16 > BAYER4[((y & 3) << 2) + (x & 3)] + 0.5 ? 1 : 0; return ramp[Math.max(0, Math.min(ramp.length - 1, i + k))]; };
  for (let row = 0; row < BACK_H; row++) for (let x = 0; x < BACK_W; x++) {
    const X = x - BACK_X, y = GROUND_ROW - 1 - row; // stage px
    let c: number;
    if (row >= GROUND_ROW) c = row === GROUND_ROW ? 28 : band(floor, (row - GROUND_ROW) / 6.5 + 0.12 * wave(x * 2, row), x, row);
    else {
      c = band(sky, (row / GROUND_ROW) ** 1.25 * 5.2 + 0.16 * wave(x, row) * ramp(row, 0, 30), x, row);
      const far = Math.min(Math.abs(X - MOON.x), BACK_W - Math.abs(X - MOON.x)), d = Math.hypot(far, y - MOON.y), cloud = Math.sin(0.55 * y + 1.1 * Math.sin(3 * tau * x + 1)) + 0.35 * wave(x, 0);
      if (row > 2 && row < 96 && d > MOON.r * 1.7 && hash(x, row, 77) < 0.003) c = hash(x, row, 78) < 0.4 ? 10 : 28; // stars
      if (d <= MOON.r) {
        const crater = [[-9, 8, 6], [7, -4, 7], [-5, -13, 4], [13, 10, 4], [-16, -3, 3]].some(([a, b, r]) => Math.hypot(X - MOON.x - a, y - MOON.y - b) < r), lit = (X - MOON.x) * -0.5 + (y - MOON.y) * 0.8;
        c = d > MOON.r - 1.2 && lit < 0 ? 10 : crater ? (thin(x, row, 0.5) ? 10 : 36) : lit > 4 ? 7 : lit > -2 ? (thin(x, row, 0.5) ? 7 : 36) : 36;
        if (y < MOON.y - 9 && cloud > 0.95) c = 28;
      } else if (d < MOON.r * 1.9 && (1 - (d - MOON.r) / (MOON.r * 0.9)) * 13 * ramp(row, 0, 9) > BAYER4[((row & 3) << 2) + (x & 3)]) c = d < MOON.r + 6 ? 27 : 26;
    }
    px[row * BACK_W + x] = c;
  }
  return { w: BACK_W, h: BACK_H, px: px.map((v, i) => i < BACK_W ? 0 : i >= BACK_W * (BACK_H - 1) ? 0 : v) };
}

// ---------- the cinematic ----------

function draw(f: number, view: { w: number; h: number }, bead: boolean): StagePiece[] {
  if (f < 0 || f >= END) return [];
  const [cx, cy] = chest(f), l = leaderAt(f), out: StagePiece[] = [], add = (layer: StageLayer, dots: Dot[], x = 0, y = 0) => { if (dots.length) out.push({ layer, dots, x, y }); };
  add('back', rushAt(f));
  add('back', hazeAt(f, bead), cx, cy);
  add('mid', leapAt(f, bead));
  add('mid', auraAt(f, bead), l.x, l.y);
  add('mid', diveAt(f, bead));
  add('front', wakeAt(f));
  add('front', sphereAt(f, bead), cx, cy);
  add('front', shockAt(f - RAM), -6, 15);
  ARCS.forEach((a, i) => add('front', arcAt(i, clock(f) - a.f)));
  HITS.forEach((h, i) => add('front', sparksAt(i, f), ...chest(h.f)));
  add('front', burstAt(f - 121, bead), ...chest(121));
  add('front', throwAt(f, bead));
  add('front', appearAt(f - APPEAR, bead), l.x, l.y);
  add('front', glintAt(f), l.x + l.dir * TIP[0], l.y + TIP[1]);
  add('front', landAt(f));
  add('screen', sliceAt(f, view.w, view.h, bead));
  return out;
}

const cues: Partial<Record<number, CineSfx>> = {};
HITS.forEach((h, i) => { cues[h.f] = h.heavy ? 'hit' : i % 2 ? 'hit' : 'chain'; }); // the first of each pair a hit, the second the chain's ring
for (const f of [7, 21, 31, 41, 53, 86, 113]) cues[f] = 'swing';
for (const f of [BURST, ...ZAPS]) cues[f] = 'zap';
cues[0] = cues[HANG] = 'charge'; cues[SEVER] = 'sever';

export const grim: CrushCine = {
  title: 'RUINOUS GRUDGE', end: END, inks: INKS, hits: HITS, cuts: [CUT3, APPEAR, HANG, LAND],
  captions: [{ f: 0, to: 40, text: 'Suffer my pain!' }, { f: THROW, to: 85, text: 'Finishing Strike!' }],
  banner: { f: HANG, to: DIVE }, eyes: { f: 105, to: 113 }, cues,
  clock, leaderAt, victimAt, shotAt, quakeAt, veilAt, draw, backdrop,
};
