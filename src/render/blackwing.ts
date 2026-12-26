// Blackwing Hex, Svala's isolated Soul Crush, as pure data and maths (no DOM, no Three): where the two stand on every frame, what the camera frames, and every effect outside her sprite: the rune sigils on the floor, the smoke and the
// crows that perch round her shoulders, three streams of crows on swooping ways, the swarm that rises out of the target's shadow and turns into a tornado, the black sphere it is pressed into, its burst into hundreds of crows, and
// the feathers and embers that are left. Phases, hits and the hit-stops are blackwing-time.ts, her own frames painted/svala-crush.ts, the contract crush-cine.ts.
// Frames are 1/30 s steps; lengths are whole stage pixels: x right, y up, the ground y = 0, the target's start x = 0. Bound by the Destiny Bead the green turns violet (the inks are those of her battle crows, crows.ts).
import { Dot, Plot } from './arrow';
import { BURST, END, FEATHERS, FOCUS, HITS, HOLD, INVOKE, LANDS, SHRED, SIGIL, SNAP, SPIN, STREAMS, SUMMON, VOLLEY, clock } from './blackwing-time';
import type { Actor, CineSfx, CrushCine, Shot, StageLayer, StagePiece, Victim } from './crush-cine';
import { BEAD, INKS } from './crows';
import { ANIM, EIN, EIO, EOUT, Pt } from './keys';
import { placesAt } from './painted/svala-crush';
import { BAYER4, Ix, hash } from './pixel';

const R = (n: number) => Math.round(n) + 0, TAU = 2 * Math.PI, ramp = (f: number, a: number, b: number) => Math.max(0, Math.min(1, (f - a) / (b - a))), mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** The value of a curve on f: [frame, value] keys, straight lines (or `ease`) between them. */
const curve = (keys: Pt[], f: number, ease = (t: number) => t) => { const i = keys.findIndex(k => k[0] > f), b = keys[i], a = keys[i - 1]; return i < 0 ? keys[keys.length - 1][1] : i === 0 ? b[1] : mix(a[1], b[1], ease((f - a[0]) / (b[0] - a[0]))); };
/** The swarm's own time: a third of the speed from HOLD to SNAP, then as fast as before (6 frames behind). No two frames alike. */
export const slow = (f: number) => f < HOLD ? f : f < SNAP ? HOLD + (f - HOLD) / 3 : f - (2 * (SNAP - HOLD)) / 3;

// ---------- the actors ----------

export const SLAMMED = 129; // the butt strikes the floor
/** Where her clip has the staff and her free hand on a frame of the cinematic, from her soles. */
const held = (f: number) => placesAt(clock(f)), PLANTED = placesAt(SIGIL).butt[0]; // PLANTED: the butt's x while it stands on the floor, the middle of her sigil

const STEPS: Pt[] = [[INVOKE, -58], [8, -62], [31, -62], [34, -58], [40, -60], [43, -61], [46, -57], [52, -59], [55, -61], [58, -54], [62, -54], [68, -62]]; // back, then a short step into each stroke, the deepest into the thrust
/** Svala: beside the target all the time, the staff her only weapon; a few px off the floor in the apex, down again with the slam. */
export function leaderAt(f: number): Actor {
  const c = Math.max(0, Math.min(END - 1, clock(f))), up = 5 * EIO(ramp(c, FOCUS, HOLD)) * (1 - EIN(ramp(c, SNAP, SLAMMED))), bob = c > HOLD && c < SNAP ? Math.sin((c - HOLD) * 0.5) : 0;
  return { x: R(curve(STEPS, c, EOUT)), y: Math.max(0, R(up + bob)), dir: 1, seen: true };
}

/** The target's chest over its soles: what the crows aim at, the heart of the sphere. */
export const CHEST: Pt = [0, 13];
const HIT = ANIM.hit[0], DEATH = ANIM.death[0], KO = ANIM.ko[0], TOSSED = DEATH + 18, KNEEL = DEATH + 14, DOWN = 143; // DOWN: hurled away, it strikes the floor
/** The target: jolted by the pierces, torn off its feet by the swarm and thrown about in it, held in the sphere, hurled away by the burst. */
export function victimAt(f: number, slain: boolean): Victim {
  const c = Math.max(0, Math.min(END - 1, clock(f))), n = HITS.filter(h => h.f <= c).length, age = n ? c - HITS[n - 1].f : 99, side = n % 2 ? 1 : -1, at = (x: number, y: number, frame: number): Victim => ({ x: R(x), y: R(y), frame, flash: n > 0 && age < (c < SHRED ? 2 : 1) });
  if (c < LANDS[0]) return at(0, 0, ANIM.idle[c % 30]);
  if (c < SHRED + 2) return at([3, 4, 3, 2, 1][age] ?? 0, 0, HIT + Math.min(29, age < 6 ? age : 2 * age - 5));
  const y = 20 * EIO(ramp(c, SHRED + 2, 97));
  if (c < FOCUS) return at(side * ([3, 2, -1][age] ?? 0), y + ([2, 1, -1][age] ?? 0), c < 89 ? HIT + Math.min(5, age) : TOSSED + (age < 2 ? side : 0));
  if (c < BURST) return at(c >= SNAP ? side * (c % 2 ? 1 : -1) : 0, 20, TOSSED); // it trembles in the sphere's grip
  const u = ramp(c, BURST, DOWN), x = 22 * EOUT(u);
  if (c < DOWN) return at(x, 20 + 34 * u - 54 * u * u, !slain ? DEATH + (c < 138 ? 19 : 17) : DEATH + (c < 138 ? 19 : 20));
  return at(x, 0, !slain ? KNEEL + Math.max(0, DOWN + 1 - c) : c < 148 ? DEATH + 22 + (c - DOWN) : KO + (c - 148));
}
const chest = (f: number): Pt => { const v = victimAt(f, false); return [v.x + CHEST[0], v.y + CHEST[1]]; };

// ---------- the camera ----------

const TICKS = HITS.slice(6, 15).map(h => h.f), PIERCES = HITS.slice(0, 6).map(h => h.f);
export function shotAt(f: number): Shot {
  if (f < SIGIL) return { x: -58, y: 22, w: 100, h: 70 };
  if (f < 19) return { x: -60, y: f < 16 ? 17 : 18, ...(f < 16 ? { w: 84, h: 58 } : { w: 70, h: 48 }) }; // low, and closer to the crystal in two steps
  if (f < VOLLEY) return { x: -28, y: 28, w: 150, h: 90 };
  if (f < 43) return { x: -30, y: 30, w: 150, h: 90 };
  if (f < 55) return { x: -24, y: 27, w: 130, h: 90 };
  if (f < SUMMON) return { x: -30, y: 32, w: 150, h: 90 };
  if (f < SHRED) return { x: -44, y: 28, w: 110, h: 80 };
  if (f < FOCUS) { const a = (f - SHRED) * 0.26; return { x: -20 + R(4 * Math.sin(a)), y: 52 + R(3 * Math.cos(a)), w: 110, h: 120 }; } // the ring round the tornado, seen flat: a slow sway
  if (f < HOLD) return { x: -54, y: 24, w: 100, h: 70 };
  if (f < SNAP) return { x: 0, y: 34, w: f < 121 ? 110 : 90, h: f < 121 ? 120 : 100 };
  if (f < BURST) return { x: -30, y: 28, w: 134, h: 84 };
  return f < 141 ? { x: -18, y: 54, w: 150, h: 132 } : { x: -20, y: 33, w: 140, h: 90 };
}
const QUAKES: [number, number[]][] = [...PIERCES.map((f, i): [number, number[]] => [f, i % 2 ? [1] : [2, 1]]), ...TICKS.map((f): [number, number[]] => [f, [2, 1]]), [SLAMMED, [2, 1]], [BURST, [9, 8, 8, 7, 6, 5, 4, 3, 2, 1]]];
/** px of screen shake: small on the pierces, a jitter that never quite stops in the swarm, none in the slow hold, the burst the hardest. */
export const quakeAt = (f: number) => Math.max(f >= SHRED && f < FOCUS ? 1 - (f % 2) : 0, ...QUAKES.map(([at, q]) => q[f - at] ?? 0));
/** White on two frames only, as the sphere bursts; black: in from the dark at the start, out at the end. */
export const veilAt = (f: number) => ({ white: f === BURST ? 0.85 : f === BURST + 1 ? 0.4 : 0, black: [0.7, 0.35][f] ?? (f >= END ? 1 : [0.35, 0.7, 1][f - END + 3] ?? 0) });

// ---------- colours and brushes ----------

export { BEAD, INKS };
const HOT = 0, LIGHT = 1, MID = 2, DARK = 3, BLACK = 4, SHEEN = 5, GREY = 6, WHITE = 20, BEAK = 21;
const el = (bead: boolean) => (bead ? BEAD : 0), thin = (x: number, y: number, u: number) => BAYER4[((y & 3) << 2) + (x & 3)] < u * 16;

/** Crows from the side, flying right, by size: # black, o sheen, e the glowing eye, b beak. Two wing beats each (up, down), the large one also with its wings laid back in the dive. */
const BIG = [
  ['..##.........', '..###........', '...####......', '...#oo##.###.', '#..#ooo###e#.', '############b', '..########...', '....####.....'],
  ['.........###.', '###..#####e#.', '############b', '..##ooo###...', '....#oo###...', '....#oo##....', '...##.##.....', '...#..#......'],
  ['#............', '###..........', '.#####.......', '..##ooo##.##.', '#...#ooo###e#', '############b', '...######....'],
];
const SMALL = [['.##.....', '..##.##.', '###o##e#', '..####..'], ['#...##..', '######e#', '..#oo#..', '...##...']];
const TINY = [['#...#', '##.##', '..#..'], ['.###.', '#.#.#']];
type Bird = string[];
/** The outline of a crow with its wings spread, seen as it goes past the camera: x, y from its middle, flying right (wings raised; mirrored in y they beat down). */
const PASSING: Pt[] = [[22, 1], [15, 4], [9, 4], [5, 9], [2, 19], [-4, 25], [-4, 20], [-9, 21], [-8, 15], [-13, 14], [-9, 8], [-10, 3], [-22, 5], [-20, 1], [-23, -3], [-11, -3], [2, -5], [6, -10], [4, -15], [12, -9], [12, -3], [16, -1]];
/** It, filled row by row, k times as large. */
function passing(p: Plot, x: number, y: number, k: number, dir: number, up: number, ink: number, eye: number) {
  const pts = PASSING.map(([a, b]): Pt => [a * k, b * k * up]), m = Math.ceil(26 * k);
  for (let j = -m; j <= m; j++) {
    const cut = pts.flatMap(([ax, ay], i) => { const [bx, by] = pts[(i + 1) % pts.length]; return (ay <= j) !== (by <= j) ? [mix(ax, bx, (j - ay) / (by - ay))] : []; }).sort((a, b) => a - b);
    for (let i = 0; i + 1 < cut.length; i += 2) for (let a = R(cut[i]); a <= R(cut[i + 1]); a++) p.put(R(x) + dir * a, R(y) + j, ink);
  }
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) p.put(R(x) + dir * (R(14 * k) + i), R(y) + R(1.5 * k * up) + j, eye);
}
/** A crow with its middle on (x, y), flying to dir, its head raised (slope > 0) or lowered; glow: the strength of a rim of its aura. */
function crow(p: Plot, art: Bird, x: number, y: number, dir: number, e: number, slope = 0, glow = 0) {
  const q = glow ? new Plot() : p, cx = art[0].length >> 1, cy = art.length >> 1;
  art.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const c = row[i]; if (c !== '.') { const X = dir * (i - cx), Y = cy - j + R(slope * (i - cx)); q.put(glow ? X : R(x) + X, glow ? Y : R(y) + Y, c === 'o' ? e + SHEEN : c === 'e' ? e + (glow ? HOT : LIGHT) : c === 'b' ? BEAK : e + BLACK); } } });
  if (glow) q.ring(e + MID, glow).each((i, j, ink, a) => p.put(R(x) + i, R(y) + j, ink, a));
}
/** A feather, 5 px, turned by a: glowing, or black with a lit edge. */
function feather(p: Plot, x: number, y: number, a: number, ink: number, edge: number, alpha = 1, long = 2) {
  for (let i = -long; i <= long; i++) { const X = R(x + i * Math.cos(a)), Y = R(y + i * Math.sin(a) * 0.8); p.put(X, Y, ink, alpha); if (Math.abs(i) < long) p.put(X, Y + 1, edge, alpha); }
}
/** A line of whole pixels. */
function line(p: Plot, [ax, ay]: Pt, [bx, by]: Pt, ink: number, a = 1, wide = 0, rim = ink) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)))), flat = Math.abs(bx - ax) >= Math.abs(by - ay);
  for (let s = 0; s <= n; s++) { const x = R(mix(ax, bx, s / n)), y = R(mix(ay, by, s / n)); for (let o = -wide; o <= wide; o++) if (o) { if (!p.has(x + (flat ? 0 : o), y + (flat ? o : 0))) p.put(x + (flat ? 0 : o), y + (flat ? o : 0), rim, a * 0.6); } else p.put(x, y, ink, a); }
}
/** A star of light: four long rays, a small round heart. */
function star(p: Plot, x: number, y: number, ray: number, core: number, rim: number) {
  for (let j = -ray; j <= ray; j++) for (let i = -ray; i <= ray; i++) {
    const a = Math.abs(i), b = Math.abs(j);
    if (Math.hypot(i, j) <= ray * 0.36 || Math.min(a, b) <= (1 - Math.max(a, b) / (ray + 0.5)) * 1.9) p.put(x + i, y + j, Math.max(a, b) > ray * 0.62 ? rim : core);
  }
}
/** Lightning: a jagged line from a to b, bright with a glow at its sides, drawn into p where `inside` lets it. */
function bolt(p: Plot, a: Pt, b: Pt, seed: number, core: number, glow: number, jag = 0.5, n = 5) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, node = (i: number): Pt => { const o = i === 0 || i === n ? 0 : (hash(seed, i, 29) - 0.5) * len * jag, t = i / n; return [mix(a[0], b[0], t) - ((b[1] - a[1]) / len) * o, mix(a[1], b[1], t) + ((b[0] - a[0]) / len) * o]; };
  for (let i = 0; i < n; i++) line(p, node(i), node(i + 1), core, 1, 1, glow);
}

// ---------- phase 1: the sigils, the smoke, the crows that perch ----------

const FLAT = 0.29, FLOOR = -4; // the floor seen from low: a circle's height by its width, and its middle's y
type Stroke = Pt[];
/** The sigil on its own round plate, radius 1: a jagged ring and six staves in it that end in forks and bars by turns, as on an old stave of binding. */
const STAVES: Stroke[] = (() => {
  const on = (r: number, a: number): Pt => [r * Math.cos(a), r * Math.sin(a)], out: Stroke[] = [Array.from({ length: 25 }, (_, i) => on(i % 2 ? 0.86 : 1, (i * TAU) / 24))];
  for (let k = 0; k < 6; k++) {
    const a = (k * TAU) / 6, at = (r: number, s: number): Pt => { const [x, y] = on(r, a); return [x - s * Math.sin(a), y + s * Math.cos(a)]; };
    out.push([at(0, 0), at(0.7, 0)]);
    if (k % 2) out.push([at(0.42, -0.14), at(0.42, 0.14)]);
    else out.push([at(0.4, 0), at(0.66, 0.26)], [at(0.4, 0), at(0.66, -0.26)]);
  }
  return out;
})();
/** A sigil from its middle: r = its radius, turn, hot 0-1 (how brightly it burns), live = the frame its sparks run by. */
export function sigilAt(r: number, turn: number, hot: number, live: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), c = Math.cos(turn), s = Math.sin(turn), at = ([x, y]: Pt): Pt => [r * (x * c - y * s), r * FLAT * (x * s + y * c)], ry = Math.ceil(r * FLAT);
  if (r < 2) return [];
  for (let y = -ry; y <= ry; y++) { const w = Math.floor(r * Math.sqrt(Math.max(0, 1 - (y / (r * FLAT + 0.5)) ** 2))); for (let x = -w; x <= w; x++) p.put(x, y, e + BLACK, 0.8); }
  STAVES.forEach((line_, k) => line_.forEach((b, i) => { if (i) line(p, at(line_[i - 1]), at(b), e + (k === 0 ? (hot > 0.75 ? HOT : hot > 0.4 ? LIGHT : MID) : hot > 0.75 ? LIGHT : MID), 0.6 + 0.4 * hot); }));
  for (let k = 0; k < 7; k++) { const h = hash(k, live >> 1, 19), [x, y] = at([0.93 * Math.cos(TAU * h), 0.93 * Math.sin(TAU * h)]); if (hash(k, live >> 1, 20) < 0.3 + hot * 0.6) { p.put(R(x), R(y), WHITE); p.put(R(x), R(y) + 1, e + HOT); } }
  return p.dots();
}
/** How brightly the target's sigil burns: it blooms on 20 to 24, smoulders through the volley, flares as she calls the swarm, and is gone with the burst. */
export const burnAt = (f: number) => curve([[19, 0], [22, 1], [28, 0.5], [36, 0.3], [SUMMON, 0.3], [75, 1], [SHRED + 4, 1], [92, 0.6], [SNAP, 0.6], [SLAMMED, 1], [BURST + 3, 1], [140, 0]], f);
/** The two sigils, and the crack of light that runs from hers to the target's: [the dots, x]. */
export function floorAt(f: number, bead: boolean): [Dot[], number][] {
  if (f < SIGIL || f > 140) return [];
  const e = el(bead), t = slow(f), own = curve([[SIGIL, 1], [19, 0.6], [34, 0.3], [SUMMON, 0.35], [75, 0.8], [FOCUS, 0.6], [SLAMMED, 1], [140, 0]], f), mine = -62 + PLANTED, out = 1 - ramp(f, 134, 141), run = new Plot();
  const reach = f < 30 ? EOUT(ramp(f, 15, 21)) : EOUT(ramp(f, SLAMMED - 1, BURST)), head = R(mix(mine + 14, -20, reach)), live = f < 34 ? 1 - ramp(f, 26, 34) : f >= SLAMMED && f < 134 ? 1 : 0;
  if (live && reach) for (let x = mine + 14, y = 0; x < head; x += 3) { const n = R(3 * (hash(x, f >> 1, 23) * 2 - 1)); line(run, [x, y + FLOOR], [x + 3, n + FLOOR], live > 0.6 ? e + HOT : e + LIGHT, live > 0.3 ? 1 : 0.6, 1, e + MID); y = n; }
  return [[run.dots(), 0], [sigilAt(25 * EOUT(ramp(f, SIGIL - 1, 18)) * (0.4 + 0.6 * out), 0.035 * t, own, f, bead), mine], [sigilAt(31 * EOUT(ramp(f, 19, 25)) * (0.4 + 0.6 * out), -0.045 * t, burnAt(f), f, bead), 0]];
}

/** The runes that stand up out of a sigil and walk round it while it burns: r = its radius, on = 0-1 (they come and go with it), back: those behind the figure. From its middle. */
export function circleAt(f: number, r: number, on: number, turn: number, back: boolean, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead);
  if (on > 0.05) for (let k = 0; k < 7; k++) { const a = (k * TAU) / 7 + turn; if (Math.sin(a) > 0 === back) rune(p, k, r * Math.cos(a), r * FLAT * Math.sin(a) + 1 + 7 * on + Math.sin(f * 0.5 + 2 * k), e + (back ? MID : on > 0.6 ? HOT : LIGHT), back ? 0.8 : 1); }
  return p.dots();
}

/** Dark smoke out of her sigil from 24 on, lit from above, its foot glowing; it climbs round her robes and thins. From (her x, 0). */
export function smokeAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead);
  for (let k = 0; k < 14; k++) {
    const h = (n: number) => hash(k, n, 71), u = (f - 24 - 5 * h(1)) / (11 + 7 * h(2)), a = (k * TAU) / 14, r = 3.6 + 3.8 * h(3) * EOUT(Math.min(1, 2 * Math.max(0, u)));
    if (u < 0 || u >= 1) continue;
    const x = R(20 * Math.cos(a) * (1 - 0.35 * u)), y = R(4 * Math.sin(a) + 1 + (18 + 24 * h(4)) * EOUT(u));
    for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const d = Math.hypot(i, j) / r; if (d <= 1 && !thin(x + i, y + j, ramp(u, 0.65, 1) * (0.4 + d))) p.put(x + i, y + j, j < -0.45 * r && u < 0.45 ? e + DARK : e + GREY + (j > 0.35 * r ? 1 : j > -0.3 * r ? 2 : 3), 0.95 - 0.35 * u); }
  }
  return p.dots();
}
/** Glowing feathers that burst up out of the sigil with the smoke, turning as they rise. From (her x, 0). */
export function risingAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead);
  for (let k = 0; k < 22; k++) {
    const h = (n: number) => hash(k, n, 73), u = (f - FEATHERS - 6 * h(1)) / (9 + 8 * h(2));
    if (u < 0 || u >= 1) continue;
    feather(p, 44 * (h(3) - 0.5) * (1 + 0.3 * u) + 2 * Math.sin(f * 0.5 + k), 2 + (24 + 32 * h(4)) * EOUT(u), f * 0.35 + 6 * h(5), e + (u < 0.35 ? HOT : u < 0.75 ? LIGHT : MID), e + (u < 0.5 ? LIGHT : MID), u < 0.7 ? 1 : 0.7);
  }
  return p.dots();
}
/** Where the six crows hang round her shoulders, from her soles, clear of the staff's strokes; two of them leave with each stream. */
export const PERCHES: Pt[] = [[-17, 24], [14, 42], [-14, 38], [28, 33], [0, 48], [32, 16]];
/** Crow i on its perch in mid-air: out of the smoke on 26 to 30, bobbing, beating its wings; [] once it is loosed. */
export function perchAt(i: number, f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), born = 26 + (i >> 1) * 2, c = clock(f);
  if (f < born || c >= STREAMS[i >> 1]) return [];
  if (f < born + 2) { star(p, 0, 0, 3 + f - born, e + HOT, e + MID); return p.dots(); }
  crow(p, BIG[(f + 3 * i) % 8 < 4 ? 0 : 1], 0, R(1.4 * Math.sin(f * 0.4 + i)), 1, e, 0, 0.75);
  return p.dots();
}
/** The crystal's light, from the crystal: it beats, brighter where she works the weave (on: 0-1). */
export function crystalAt(f: number, on: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), n = on > 0 ? R(2 + 3 * on + 1.2 * Math.sin(f * 0.7)) : 0;
  if (n < 2) return [];
  for (let k = 0; k < 6; k++) { const u = (f * 0.09 + k / 6) % 1, a = 2.4 * k + f * 0.1, d = 16 * (1 - u); if (u < 0.85) p.put(R(d * Math.cos(a)), R(d * Math.sin(a)), e + (u > 0.5 ? HOT : LIGHT)); } // motes drawn in
  star(p, 0, 0, n, e + HOT, e + LIGHT);
  return p.dots();
}
/** How strongly the crystal burns, 0-1: it charges for the tap, flares with each stroke, glimmers as it turns over her head, is brightest in the hold and goes out with the slam. */
export const litAt = (f: number) => curve([[0, 0.35], [4, 0.35], [SIGIL, 1], [19, 1], [VOLLEY, 0.5], ...STREAMS.flatMap((s): Pt[] => [[s - 1, 0.1], [s, 0.6], [s + 5, 0.1]]), [SUMMON, 0.1], [76, 0.4], [FOCUS, 0.5], [HOLD, 1], [SLAMMED, 1], [SLAMMED + 5, 0]], clock(f));
/** The thread of light behind her free hand as it weaves, behind the crystal as it turns over her head, and the arcs of the two slashes (round her, not through her) and the streak of the thrust: where hand or crystal were in the last frames. From her soles. */
export function threadAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), c = clock(f), s = STREAMS.findIndex(n => c >= n && c < n + 4), weave = c > INVOKE + 9 && c < 27, turn = c > SUMMON + 2 && c < FOCUS;
  if (s < 0 && !weave && !turn) return [];
  const part = weave ? 'hand' : 'crystal', long = weave ? 7 : 4, mid: Pt = [-1, 13], polar = ([x, y]: Pt): Pt => [Math.hypot(x - mid[0], y - mid[1]), Math.atan2(y - mid[1], x - mid[0])];
  if (s >= 0 && s < 2) { // from where the stroke began to where it ends, all of it in one frame: a crescent, thickest at the crystal
    const age = c - STREAMS[s], [ra, ta] = polar(placesAt(STREAMS[s] - 1).crystal), [rb, tb] = polar(placesAt(STREAMS[s]).crystal), way = ((tb - ta + 5 * Math.PI) % TAU) - Math.PI;
    for (let i = age * 30; i <= 120; i++) { const t = i / 120, th = ta + way * t, d = Math.max(mix(ra, rb, t), 16) + 2, fat = (5 - age) * t; for (let w = 0; w <= fat; w += 0.5) p.put(R(mid[0] + (d - w) * Math.cos(th)), R(mid[1] + (d - w) * Math.sin(th)), e + (w < 1 && age < 2 ? HOT : w < fat * 0.6 && age < 3 ? LIGHT : MID), 0.95 - 0.15 * age); }
  } else for (let g = Math.min(long, s < 0 ? long : c - STREAMS[s] + 1); g > 0; g--) line(p, placesAt(c - g)[part], placesAt(c - g + 1)[part], e + (g < 2 ? HOT : g < 4 ? LIGHT : MID), 1 - (g - 1) / (long + 1), 1, e + MID);
  return p.dots();
}

// ---------- phase 2: the volley ----------

/** The crows of each stream: the perch they leave (or null: her crystal at the end of the stroke; in stream 2, whose stroke ends behind her, her free hand), how far their way bulges from the straight line, [near her, near the target], up positive (none crosses her); late: 1 = the second pierce. */
interface Way { from: number | null; bow: Pt; late?: 1 }
export const WAYS: Way[][] = [
  [{ from: 0, bow: [30, 44] }, { from: null, bow: [-6, 30] }, { from: 1, bow: [26, -10], late: 1 }, { from: null, bow: [16, 52], late: 1 }], // stream 1: down from above
  [{ from: 2, bow: [18, -20] }, { from: null, bow: [-12, -22] }, { from: 3, bow: [-10, -14], late: 1 }, { from: null, bow: [14, -20], late: 1 }], // 2: up from below
  [{ from: null, bow: [8, -8] }, { from: 4, bow: [22, -14] }, { from: null, bow: [-14, 12] }, { from: 5, bow: [20, 4], late: 1 }, { from: null, bow: [26, 20], late: 1 }], // 3: all of them, straight through
];
const EXIT = 4; // frames a crow flies on behind the target
/** Crow k of stream s on (clock) frame c: its place, how it is headed, t = frames since it was loosed. It is at the target's chest (a few px beside it, but the first of each pierce) exactly on its landing; null: not in the air. */
export function flightAt(s: number, k: number, c: number): { at: Pt; way: Pt; t: number; land: number } | null {
  const { from, bow, late } = WAYS[s][k], loosed = STREAMS[s] + (late ? 1 : 0), land = LANDS[s] + (late ? 2 : 0), t = c - loosed, u = t / (land - loosed);
  if (t < 0 || c > land + EXIT) return null;
  const l = leaderAt(loosed), o = from === null ? held(loosed)[s === 1 ? 'hand' : 'crystal'] : PERCHES[from], first = WAYS[s].findIndex(w => w.late === late) === k, a: Pt = [l.x + o[0], l.y + o[1]], z: Pt = [CHEST[0] + (first ? 0 : R(6 * hash(s, k, 7) - 3)), CHEST[1] + (first ? 0 : R(8 * hash(s, k, 8) - 4))];
  const b: Pt = [mix(a[0], z[0], 0.3), Math.max(3, mix(a[1], z[1], 0.3) + bow[0])], d: Pt = [mix(a[0], z[0], 0.72), Math.max(3, mix(a[1], z[1], 0.72) + bow[1])]; // a Bezier curve; never into the floor
  if (u <= 1) { const v = 1 - u, on = (i: 0 | 1) => v ** 3 * a[i] + 3 * v * v * u * b[i] + 3 * v * u * u * d[i] + u ** 3 * z[i], to = (i: 0 | 1) => v * v * (b[i] - a[i]) + 2 * v * u * (d[i] - b[i]) + u * u * (z[i] - d[i]); return { at: [R(on(0)), R(on(1))], way: [to(0), to(1)], t, land }; }
  const n = Math.hypot(z[0] - d[0], z[1] - d[1]) || 1, way: Pt = [(z[0] - d[0]) / n, (z[1] - d[1]) / n], far = 13 * (c - land), rise = 1.1 * (c - land) ** 2; // through it and on, curving up
  return { at: [R(z[0] + way[0] * far), Math.max(4, R(z[1] + way[1] * far * 0.7 + rise))], way: [way[0], way[1] + 0.2 * (c - land)], t, land };
}
/** Stream s: its crows like darts, each with a glowing wake that frays, sinks and sheds feathers of light for 7 frames more. Stage coordinates. */
export function streamAt(s: number, f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), c = clock(f), HANGS = 7;
  if (c < STREAMS[s] || c > LANDS[s] + 2 + EXIT + HANGS) return [];
  WAYS[s].forEach((_, k) => { // the wakes first
    for (let g = Math.max(STREAMS[s], c - HANGS - 1); g < c; g++) {
      if (!flightAt(s, k, g) || !flightAt(s, k, g + 0.01)) continue;
      for (let i = 0; i < 22; i++) {
        const q = flightAt(s, k, g + i / 22);
        if (!q) break;
        const age = c - g - i / 22, u = age / HANGS, seed = R((g + i / 22) * 22) + 97 * k, h = (n: number) => hash(seed, n, 37 + s), w = age < 1.2 ? 1 : 0, y = q.at[1] - R(0.25 * age);
        if (u >= 1) continue;
        if (u < 0.6 || h(1) < 0.5) for (let o = -w; o <= w; o++) p.put(q.at[0], y + o, e + (o ? MID : age < 1.6 ? HOT : age < 3 ? LIGHT : MID), o ? 0.6 : 1 - 0.6 * u);
        if (h(2) < 0.22 && u > 0.12) p.put(q.at[0] + R(6 * h(3) - 3), y + R((h(4) * 2 - 1) * (2 + 7 * u)), e + (u < 0.4 ? LIGHT : MID));
        if (i === 7 && g % 2 === 0) feather(p, q.at[0], y - R(1.2 * age) + 4, 5 * h(5) + age * 0.3, e + (u < 0.4 ? HOT : LIGHT), e + MID, 1 - 0.5 * u);
      }
    }
  });
  WAYS[s].forEach((_, k) => {
    const q = flightAt(s, k, c);
    if (!q) return;
    const past = c - q.land, dir = q.way[0] < 0 ? -1 : 1, tilt = Math.max(-0.5, Math.min(0.5, (q.way[1] / Math.abs(q.way[0] || 1)) * 0.6));
    if (past < 3) crow(p, BIG[q.t < 1 ? 0 : 2], ...q.at, dir, e, tilt, 0.85); else crow(p, SMALL[c & 1], ...q.at, dir, e, 0, 0.6);
  });
  return p.dots();
}
/** Hit i's mark, from the target's chest: a star of the aura, a ragged ring, black feathers torn loose; for the swarm's ticks a slash of light across it, each from another side. age: frames after it struck. */
export function pierceAt(i: number, age: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), tick = i > 5, life = tick ? 5 : 8, u = age / life;
  if (age < 0 || age >= life || i > 14) return [];
  if (tick) {
    const a = [0.6, 2.5, 1.2, -0.2, 2.0, 0.3, 2.8, 0.9, 1.7][i - 6], long = [17, 21, 18, 12, 6][age], bend = i % 2 ? 5 : -5;
    for (let n = -long; n <= long; n++) { const v = n / 21, w = R((age < 3 ? 2 : 1) * (1 - Math.abs(n) / (long + 1))), o = bend * (1 - v * v), x = n * Math.cos(a) - o * Math.sin(a), y = n * Math.sin(a) + o * Math.cos(a); for (let k = -w; k <= w; k++) p.put(R(x), R(y) + k, Math.abs(k) < w || !w ? (age < 2 ? WHITE : e + HOT) : e + LIGHT, age < 3 ? 1 : 0.8); }
  } else {
    const r = 4 + 13 * EOUT(u);
    if (age > 0) for (let n = 0; n < 40; n++) { const th = (n * TAU) / 40, d = r + 1.6 * Math.sin(5 * th + i); if (hash(n, i, 41) > u) p.put(R(d * Math.cos(th)), R(d * Math.sin(th)), e + (age < 3 ? LIGHT : MID), 0.9); }
    if (age < 4) star(p, 0, 0, (i % 2 ? 9 : 12) - 3 * age, age < 2 ? WHITE : e + HOT, e + (age ? LIGHT : HOT));
  }
  for (let k = 0; k < (tick ? 5 : 8); k++) { const h = (n: number) => hash(16 * i + k, n, 53), th = TAU * ((k + 0.7 * h(1)) / (tick ? 5 : 8)), d = 6 + (12 + 10 * h(2)) * EOUT(u); feather(p, d * Math.cos(th), d * Math.sin(th) - 7 * u * u, th + age * 0.4, k % 3 ? e + BLACK : e + HOT, e + (k % 3 ? LIGHT : MID), 1, 1); }
  return p.dots();
}

// ---------- phase 3 and 4: the swarm ----------

/** The radius of the sphere: closed by 119, it beats, and draws in for the burst. 0: not there. */
export const radiusAt = (f: number) => f < 111 || f >= BURST ? 0 : f >= SNAP ? R(mix(17, 13, EIN(ramp(f, SNAP, BURST - 1)))) + (f % 2) : R(mix(27, 17, EIO(ramp(f, 111, 119)))) + [0, 0, 1, 2, 1][(f - 111) % 5];
/** How far the tornado is pressed into the sphere, 0-1. */
const gripAt = (f: number) => EIO(ramp(f, 109, 118));
/** The swarm's shape on f: at height v (0 the foot, 1 the top) the middle and the breadth of its ring, stage coordinates. */
export function shapeAt(f: number) {
  const t = slow(f), g = gripAt(f), up = EOUT(ramp(f, SHRED - 1, SHRED + 8)), [cx, cy] = chest(f), rs = Math.max(11, radiusAt(f));
  return (v: number) => { const s = 2 * v - 1; return { x: mix((1 + 4 * v) * Math.sin(4.2 * v - 0.4 * t), cx, g), y: mix(-3 + 104 * up * v, cy + rs * s, g), r: mix((6 + 26 * v ** 0.8) * (0.45 + 0.55 * up) * (1 + 0.09 * Math.sin(11 * v + 0.8 * t)), rs * Math.sqrt(Math.max(0, 1 - s * s)), g) }; };
}
/** The shadow at the target's feet that the swarm comes out of: it spreads as she calls, eyes open in it, and closes behind the last crow. From (0, FLOOR). */
export function shadowAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), w = R(26 * EOUT(ramp(f, 74, SHRED)) * (1 - 0.75 * ramp(f, 108, 120)));
  if (f < 74 || f >= BURST || w < 3) return [];
  for (let y = -5; y <= 5; y++) { const n = R(w * Math.sqrt(1 - (y / 5.5) ** 2) + Math.sin(y * 2 + f)); for (let x = -n; x <= n; x++) p.put(x, y, Math.abs(x) > n - 2 ? e + MID : e + BLACK, Math.abs(x) > n - 2 ? 0.9 : 0.92); }
  if (f < SHRED + 3) for (let k = 0; k < 7; k++) { const x = R((hash(k, 1, 83) * 2 - 1) * (w - 8)), y = R(hash(k, 2, 83) * 5 - 2.5); if (f > 75 + k * 0.8 && (f + 3 * k) % 9) for (const i of [0, 3]) { p.put(x + i, y, e + HOT); p.put(x + i, y + 1, e + LIGHT); } }
  return p.dots();
}
/** The tornado's body: bands of dark light that wind up it; as the sphere closes it fills with black under a burning rim. back: its far wall; the near one is only its brightest threads. */
export function hazeAt(f: number, back: boolean, bead: boolean): Dot[] {
  if (f < SHRED || f >= BURST) return [];
  const p = new Plot(), e = el(bead), t = slow(f), at = shapeAt(f), g = gripAt(f), full = g > 0.7;
  for (let i = 0, last = NaN; i <= 220; i++) {
    const v = i / 220, q = at(v), y = R(q.y), w = R(q.r), x0 = R(q.x);
    if (y === last || w < 1) continue;
    last = y;
    for (let x = -w; x <= w; x++) {
      const n = x / (w + 0.5), Y = y + R((back ? 0.17 : -0.17) * (1 - g) * w * Math.sqrt(1 - n * n)), a = Math.asin(n), s = Math.sin(2 * (back ? Math.PI - a : a) + 17 * v - 0.75 * t), edge = Math.abs(x) >= w - 1;
      if (full) { if (back) p.put(x0 + x, Y, e + (edge ? LIGHT : BLACK)); else if (edge) p.put(x0 + x, Y, e + (f % 5 === 2 ? HOT : MID)); else p.put(x0 + x, Y, s > 0.75 ? e + DARK : e + BLACK, 0.86); }
      else if (back && s > 3 * v - 3.2) p.put(x0 + x, Y, e + (s > 0.8 ? LIGHT : s > 0.25 ? MID : s > -0.4 ? DARK : BLACK), s > 0.8 ? 0.85 : 0.72);
      else if (back) continue; else if (s > 0.94) p.put(x0 + x, Y, e + LIGHT, 0.9); else if (s > 0.72) p.put(x0 + x, Y, e + MID, 0.6); else if (s < -0.55) p.put(x0 + x, Y, e + BLACK, 0.5);
    }
  }
  return p.dots();
}
export const SWARM = 170; // crows in the tornado
/** The crows of the swarm, all round it: the far half small behind the target, the near half before it, some on wider rounds; feathers of light between them. */
export function swarmAt(f: number, back: boolean, bead: boolean): Dot[] {
  if (f < SHRED || f >= BURST) return [];
  const p = new Plot(), e = el(bead), t = slow(f) - SHRED, at = shapeAt(f), g = gripAt(f), up = ramp(f, SHRED - 1, SHRED + 6);
  for (let k = 0; k < SWARM; k++) {
    const h = (n: number) => hash(k, n, 61), a = TAU * h(1) + t * (0.3 + 0.16 * h(2)) + (k % 7 ? 0 : 0.3 * Math.sin(t)), far = Math.sin(a) > 0, v = (h(3) + t * (0.008 + 0.016 * h(4))) % 1;
    if (far !== back || h(6) > 0.3 + 0.7 * up) continue;
    const q = at(v), wide = k % 6 ? 0.8 + 0.3 * h(5) : 1.25 + 0.3 * h(5) * (1 - g), x = q.x + q.r * wide * Math.cos(a), y = q.y + (1 - g) * 3 * Math.sin(t * 0.5 + k) + (1 - g) * q.r * 0.16 * -Math.sin(a), beat = Math.floor(t * 0.5 + 3 * h(7)) & 1, dir = back ? -1 : 1;
    if (y < 1) continue;
    if (k % 5 === 0) feather(p, x, y, a + t * 0.3, e + (k % 2 ? HOT : LIGHT), e + MID, 0.95, 1);
    else if (back ? k % 3 === 0 : k % 4 === 1 && g < 0.5) crow(p, back ? SMALL[beat] : BIG[beat], x, y, dir, e, 0.25);
    else crow(p, back ? TINY[beat] : SMALL[beat], x, y, dir, e, back ? 0 : 0.2);
  }
  return p.dots();
}
/** Runes, 5 x 7, of the kind that are cut and not written. */
const RUNES = [['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'], ['..#..', '.###.', '#.#.#', '..#..', '..#..', '..#..', '..#..'], ['#....', '##...', '#.#..', '##...', '#.#..', '#..#.', '#...#'], ['..#..', '..##.', '..#.#', '..##.', '..#..', '..#..', '..#..'], ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'], ['..#..', '..#..', '..#..', '#.#.#', '.###.', '..#..', '..#..'], ['.##..', '#..#.', '..#..', '.#...', '#.#..', '...#.', '...#.']];
/** Rune k with its middle on (x, y). */
function rune(p: Plot, k: number, x: number, y: number, ink: number, a = 1) { RUNES[k % RUNES.length].forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') p.put(R(x) + i - 2, R(y) + 3 - j, ink, a); })); }
/** What binds the sphere, from its middle: lightning that forks over it like a web, more with every beat, and runes that circle it (back: those behind). */
export function hexAt(f: number, back: boolean, bead: boolean): Dot[] {
  const r = radiusAt(f), p = new Plot(), e = el(bead), t = slow(f), dark = flashAt(f) > 0;
  if (f < 117 || !r) return [];
  if (!back) {
    const strike = Math.floor((f - 117) / 2), forks = Math.min(5, 3 + (f - 117 >> 1)), q = new Plot();
    for (let k = 0; k < forks; k++) {
      const s = strike * 16 + k, a = TAU * ((k + 0.5 * hash(s, 1, 17)) / forks) + 0.7 * strike, tip: Pt = [(r + 1) * Math.cos(a), (r + 1) * Math.sin(a)], knee: Pt = [tip[0] * 0.55, tip[1] * 0.55];
      bolt(q, [2 * Math.cos(a), 2 * Math.sin(a)], tip, s, e + HOT, e + MID, 0.6);
      if (k % 2 === 0) for (const o of [0.6, -0.55]) bolt(q, knee, [r * Math.cos(a + o), r * Math.sin(a + o)], s + 300 + o * 100, e + MID, e + DARK, 0.5, 3);
    }
    q.each((x, y, ink, a) => { if (Math.hypot(x, y) <= r + 1) p.put(x, y, ink, a); });
  }
  for (let k = 0; k < 7; k++) { const a = (k * TAU) / 7 + 0.22 * t, w = (r + 13) * ramp(f, 116, 120) * (f >= SNAP ? 1 - 0.25 * ramp(f, SNAP, BURST) : 1); if (Math.sin(a) > 0 === back) rune(p, k, w * Math.cos(a), -0.32 * w * Math.sin(a) + 3 * Math.sin(k * 2.4), back ? e + MID : dark ? WHITE : e + HOT, back ? 0.8 : 1); }
  return p.dots();
}
/** The flash behind the black sphere: the whole night the colour of her magic for two frames, 1 then 0.6. */
export const flashAt = (f: number) => f === 118 ? 1 : f === 119 ? 0.6 : 0;
/** That night, from the middle of the picture: a flat field, brighter round the sphere (which is at (0, cy) of it). */
export function nightAt(f: number, w: number, h: number, cy: number, bead: boolean): Dot[] {
  const a = flashAt(f), e = el(bead), W = Math.ceil(w / 2) + 2, H = Math.ceil(h / 2) + 2, out: Dot[] = [];
  if (a) for (let y = -H; y <= H; y++) { out.push({ x: -W, y, w: 2 * W, ink: e + MID, a }); for (const [r, ink] of [[60, LIGHT], [38, HOT]]) { const n = R(Math.sqrt(Math.max(0, r * r - (y - cy) ** 2))); if (n) out.push({ x: -n, y, w: 2 * n, ink: e + ink, a }); } }
  return out;
}
/** What the staff wakes over her head as she turns it, a rising coil of light round her, and the dark wind of the apex. From her soles. */
export function windAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead);
  if (f >= SUMMON && f < SHRED + 3) {
    const top = EOUT(ramp(f, SUMMON, 80)), low = EIN(ramp(f, 77, SHRED + 3));
    for (const near of [false, true]) for (let i = 0; i < 420; i++) { const v = i / 420, a = v * 19 - f * 0.55, r = 15 + 10 * v; if (v > top || v < low || Math.sin(a) < 0 !== near) continue; const x = R(r * Math.cos(a)), y = R(4 + 48 * v + 6 * Math.sin(a)); p.put(x, y, e + (near ? (v > top - 0.2 ? HOT : LIGHT) : MID), near ? 1 : 0.8); p.put(x, y - 1, e + (near ? MID : DARK), 0.8); }
  }
  if (f >= FOCUS && f < SNAP + 3) for (let k = 0; k < 26; k++) {
    const h = (n: number) => hash(k, n, 11), y0 = 2 + 50 * h(1), u = (slow(f) * (0.07 + 0.05 * h(2)) + h(3)) % 1, x = mix(-46, 34, u), long = R((8 + 12 * h(4)) * Math.sin(Math.PI * u)), black = k % 2;
    for (let i = 0; i < long; i++) p.put(R(x + i), R(y0 + 3 * Math.sin((x + i) * 0.09 + k)), black ? e + BLACK : i > long - 4 ? e + LIGHT : e + MID, black ? 0.8 : 0.75);
    if (k % 6 === 0 && long > 9) feather(p, x + long + 3, y0, f * 0.3 + k, e + BLACK, e + MID);
  }
  return p.dots();
}

// ---------- phase 5: the slam, the burst, what is left ----------

/** The butt of the staff strikes the floor: a flat ring of light and splinters of stone. age: frames after SLAMMED, from the butt. */
export function slamAt(age: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), u = age / 7;
  if (age < 0 || u >= 1) return [];
  const r = 6 + 26 * EOUT(u);
  for (let k = 0; k < 90; k++) { const a = (k * TAU) / 90, x = R(r * Math.cos(a)), y = R(FLOOR + r * FLAT * Math.sin(a)); p.put(x, y, u < 0.5 ? e + HOT : e + LIGHT); p.put(x, y - 1, e + MID, 0.7); }
  if (age < 3) star(p, 0, 1, 8 - 2 * age, WHITE, e + LIGHT);
  for (let k = 0; k < 10; k++) { const h = (n: number) => hash(k, n, 97), a = Math.PI * (0.1 + 0.08 * k), d = (10 + 16 * h(1)) * EOUT(u); p.put(R(d * Math.cos(a)), Math.max(0, R(d * Math.sin(a) - 12 * u * u)), k % 2 ? e + LIGHT : e + GREY); }
  return p.dots();
}
/** The light the burst leaves in the air behind all, from its heart: three flat discs that shrink. age: raw frames after BURST. */
export function glowAt(age: number, bead: boolean): Dot[] {
  const p: Dot[] = [], e = el(bead);
  if (age < 0 || age > 9) return p;
  for (const [r, ink, a] of [[92 - 5 * age, DARK, 0.75], [66 - 6 * age, MID, 0.7], [40 - 7 * age, LIGHT, 0.75]]) for (let y = -45; y <= r; y++) { const n = Math.abs(y) < r ? R(Math.sqrt(r * r - y * y)) : 0; if (n) p.push({ x: -n, y, w: 2 * n + 1, ink: e + ink, a: a * (1 - age * 0.07) }); }
  return p;
}
const HEART: Pt = [0, 20 + CHEST[1]]; // where the sphere bursts
/** The shockwave, from the same heart: a black ring with a burning edge that runs out over the picture, and its flat twin along the floor. It does not stop with the figures. */
export function waveAt(age: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), u = age / 9;
  if (age < 0 || u >= 1) return [];
  const r = 34 + 84 * EOUT(u), fat = 15 * (1 - u) ** 0.8 + 1, row = (y: number, a: number, b: number, ink: number, al: number) => { for (const s of [-1, 1]) for (let x = a; x <= b; x++) p.put(s * x, y, ink, al); };
  for (let y = 1 - HEART[1]; y <= r; y++) { const at = (d: number) => R(Math.sqrt(Math.max(0, (r - d) ** 2 - y * y))), o = at(0); row(y, at(fat), at(fat * 0.55), e + (u < 0.5 ? LIGHT : MID), 0.8 - 0.4 * u); row(y, at(fat * 0.55), at(2), e + BLACK, 0.95 - 0.4 * u); row(y, at(2), o, age < 4 ? WHITE : e + HOT, 1 - 0.4 * u); }
  const w = 30 + 110 * EOUT(u);
  const rim = (k: number): Pt => [w * Math.cos((k * TAU) / 48), FLOOR - HEART[1] + w * 0.12 * Math.sin((k * TAU) / 48)];
  if (age < 6) for (let k = 0; k < 48; k++) line(p, rim(k), rim(k + 1), e + (u < 0.4 ? HOT : LIGHT), 1 - 0.5 * u);
  return p.dots();
}
const SIDE = leaderAt(BURST).x;
export const SCATTER = 230; // crows the burst flings out
/** The crows of the burst, from its heart, on frame f of the figures' clock: already flung wide on 131, held there, then on and away in all directions, the far ones small behind (back); each breaks into feathers and embers by 145. */
export function scatterAt(f: number, back: boolean, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), age = clock(f) - BURST;
  if (age < 0 || age > 15) return [];
  for (let k = 0; k < SCATTER; k++) {
    const h = (n: number) => hash(k, n, 131), size = k % 3 === 0 ? 0 : k % 7 === 1 ? 2 : 1, life = 8 + 7 * h(1);
    if ((size === 0) !== back || age > life) continue;
    const th = TAU * ((k * 0.618) % 1), way = (n: number) => { const d = (12 + 30 * h(2)) + (3 + 5.5 * h(3)) * n * (size ? 1.15 : 0.8); return [d * Math.cos(th + 0.02 * n * (h(4) - 0.5) * 6), d * 0.92 * Math.sin(th) + 0.12 * n * n] as Pt; }, [x, y] = way(age), dir = Math.cos(th) < 0 ? -1 : 1;
    if (y < 2 - HEART[1] || (size && Math.abs(x - SIDE) < 15 && y < 30 - HEART[1])) continue; // not into the floor, nor across her: there they pass behind
    if (size) { const [bx, by] = way(age - (size > 1 ? 2.2 : 1.6)); line(p, [bx, by], [x, y], age < 6 ? e + LIGHT : e + MID, 0.75); }
    if (age > life - 2.5) feather(p, x, y, 5 * h(5), k % 2 ? e + BLACK : e + LIGHT, e + MID, 1, 1);
    else crow(p, size > 1 ? BIG[(age + k) & 1] : size ? SMALL[(age + k) & 1] : TINY[(age + k) & 1], x, y, dir, e, 0.6 * Math.sin(th), size && age > 4 && y > 32 ? 0.8 : 0); // lit round the edge once they are out in the black sky
  }
  return p.dots();
}
/** A few that come right past the camera on 134 to 140, black and large, from the middle of the picture outward (screen layer: a row of one is a run, so they cost little). */
export function nearAt(f: number, w: number, h: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), least = Math.min(w, h * 1.3);
  if (f < 134 || f > 140) return [];
  for (let k = 0; k < 5; k++) { const th = [0.55, 2.6, 3.6, 5.6, 1.7][k], u = (f - 133 - (k % 3) * 0.8) / 6; if (u > 0 && u < 1.2) passing(p, Math.cos(th) * least * (0.22 + 0.5 * u), Math.sin(th) * least * (0.16 + 0.42 * u), 0.45 + 0.75 * u, Math.cos(th) < 0 ? -1 : 1, (f + k) >> 1 & 1 ? 1 : -0.7, e + BLACK, e + HOT); }
  return p.ring(e + MID, 0.7).dots().filter(d => Math.abs(d.y) <= h / 2 + 2 && Math.abs(d.x) < w);
}
/** Black feathers with a lit edge that rock down to the floor and lie there, and green embers that rise and go out, from 137 to the end. Stage coordinates. */
export function driftAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), t = f - 136;
  if (t <= 0 || f >= END) return [];
  for (let k = 0; k < 46; k++) {
    const h = (n: number) => hash(k, n, 151), born = 6 * h(1), n = t - born, y = 14 + 88 * h(2) - n * (2.2 + 1.8 * h(3));
    if (n < 0) continue;
    const lies = y < -2 - 9 * h(4), rock = lies ? 0 : 5 * Math.sin(n * 0.45 + 6 * h(5));
    feather(p, -20 + 180 * (h(6) - 0.5) + rock, lies ? -2 - 9 * h(4) : y, lies ? 0 : 0.7 * Math.sin(n * 0.45 + 6 * h(5) + 1.5), e + BLACK, e + (h(7) < 0.35 && t < 9 ? LIGHT : t < 11 ? MID : DARK), 1, k % 3 ? 1 : 2);
  }
  for (let k = 0; k < 44; k++) { const h = (n: number) => hash(k, n, 157), life = 8 + 9 * h(1), u = (t - 4 * h(2)) / life; if (u <= 0 || u >= 1) continue; const x = R(-16 + 170 * (h(3) - 0.5) + 3 * Math.sin(t * 0.4 + k)), y = R(2 + 84 * h(4) + 14 * u); p.put(x, y, e + (u < 0.3 ? HOT : u < 0.65 ? LIGHT : MID), u < 0.7 ? 1 : 0.6); if (k % 3 === 0 && u < 0.5) p.put(x + 1, y, e + LIGHT); }
  return p.dots();
}

// ---------- the backdrop ----------

export const BACK_W = 256, BACK_H = 192;
/** Where the backdrop hangs: its column 128 is stage x = 0 (it repeats every 256), the row GROUND_ROW is the first below y = 0, the lit edge of the floor. */
export const BACK_X = 128, GROUND_ROW = 152;
/** Bare trees: stage x, height, lean, how thick, the colour (0 near, 11 far in the mist). None stands behind Svala or the target. */
const TREES = [[-34, 58, 0.1, 1.4, 11], [40, 66, -0.12, 1.6, 11], [94, 54, 0.1, 1.3, 11], [-116, 62, -0.08, 1.6, 11], [-98, 104, 0.12, 3.4, 0], [66, 92, -0.14, 3, 0], [118, 112, 0.1, 3.6, 0]];
/** A blighted fen at midnight, no moon: black above, a sick green toward the horizon, bands of low mist, bare black trees, a scorched floor with old rune marks and a faint lit edge. First and last row are one colour each. */
export function backdrop(): Ix {
  const px = new Int16Array(BACK_W * BACK_H), tau = TAU / BACK_W, sky = [0, 0, 0, 11, 29, 29, 30], floor = [29, 29, 0, 0, 0];
  const wave = (x: number, y: number) => Math.sin(2 * tau * x + y * 0.07) + 0.6 * Math.sin(3 * tau * x - y * 0.16 + 1) + 0.4 * Math.sin(7 * tau * x + 2.4); // repeats every 256
  const dith = (x: number, y: number) => BAYER4[((y & 3) << 2) + (x & 3)], band = (ramp: number[], v: number, x: number, y: number) => { const i = Math.floor(v); return ramp[Math.max(0, Math.min(ramp.length - 1, i + ((v - i - 0.4) / 0.6 * 16 > dith(x, y) + 0.5 ? 1 : 0)))]; };
  for (let row = 0; row < BACK_H; row++) for (let x = 0; x < BACK_W; x++)
    px[row * BACK_W + x] = row >= GROUND_ROW ? band(floor, (row - GROUND_ROW) / 7 + 0.18 * wave(x * 2, row), x, row) : band(sky, (row / GROUND_ROW) ** 1.15 * 6 + 0.22 * wave(x, row) * ramp(row, 0, 30), x, row);
  const set = (X: number, y: number, c: number) => { const row = GROUND_ROW - 1 - y, x = (((R(X) + BACK_X) % BACK_W) + BACK_W) % BACK_W; if (row > 0 && row < BACK_H - 1) px[row * BACK_W + x] = c; };
  const mist = (from: number, thick: number, c: number, seed: number) => { for (let x = 0; x < BACK_W; x++) { const mid = from + 3 * Math.sin(2 * tau * x + seed) + 2 * Math.sin(5 * tau * x + 2 * seed), half = thick * (0.65 + 0.35 * Math.sin(3 * tau * x + 3 * seed)); for (let y = Math.floor(mid - half); y <= mid + half; y++) if (y >= 0 && (1 - Math.abs(y - mid) / (half + 1)) * 26 > dith(x, y)) set(x - BACK_X, y, c); } };
  const limb = (x: number, y: number, a: number, len: number, w: number, c: number, seed: number) => { // a crooked bough and what grows from it
    for (let s = 0; s < len; s++) { a += (hash(seed, s >> 2, 5) - 0.5) * 0.16; x += Math.cos(a); y += Math.sin(a); const t = Math.max(0.5, w * (1 - s / len)); for (let o = -t; o < t; o++) set(x + o, R(y), c); }
    if (len > 9) for (const o of [0.5, -0.55]) limb(x, y, a + o + 0.3 * (hash(seed, 9, 6) - 0.5), len * (0.56 + 0.14 * hash(seed, o > 0 ? 1 : 2, 6)), w * 0.5, c, seed * 2 + (o > 0 ? 1 : 0));
  };
  const tree = ([X, high, lean, w, c]: number[], i: number) => { limb(X, -1, Math.PI / 2 + lean, high * 0.42, w, c, 40 * i + 7); limb(X + lean * -high * 0.2, high * 0.24, Math.PI / 2 + (lean > 0 ? -0.95 : 0.95), high * 0.22, w * 0.5, c, 40 * i + 23); for (let o = -w - 1; o <= w + 1; o++) for (let y = 0; y < 3 - Math.abs(o) * 0.5; y++) set(X + o, y, c); };
  TREES.filter(t => t[4]).forEach(tree);
  mist(30, 9, 30, 1); mist(12, 8, 30, 2.6);
  TREES.filter(t => !t[4]).forEach((t, i) => tree(t, i + 8));
  mist(3, 2.5, 31, 4.1);
  for (let k = 0; k < 30; k++) { const X = R(256 * hash(k, 1, 91)) - 128, y = -4 - R(26 * hash(k, 2, 91)); if (k % 3 === 0) for (let i = 0; i < 9; i++) set(X + i, y - (i % 4 < 2 ? 0 : 1), 30); else for (let i = 0; i < 4; i++) set(X + i, y, k % 2 ? 11 : 0); } // old marks burnt into the ground, cracks
  for (let x = 0; x < BACK_W; x++) { px[x] = 0; px[(BACK_H - 1) * BACK_W + x] = 0; px[GROUND_ROW * BACK_W + x] = 31; }
  return { w: BACK_W, h: BACK_H, px };
}

// ---------- the cinematic ----------

function draw(f: number, view: { w: number; h: number }, bead: boolean): StagePiece[] {
  if (f < 0 || f >= END) return [];
  const [cx, cy] = chest(f), l = leaderAt(f), s = shotAt(f), out: StagePiece[] = [], add = (layer: StageLayer, dots: Dot[], x = 0, y = 0) => { if (dots.length) out.push({ layer, dots, x, y }); };
  add('back', nightAt(f, view.w, view.h, cy - s.y, bead), s.x, s.y);
  add('back', glowAt(f - BURST, bead), ...HEART);
  for (const [dots, x] of floorAt(f, bead)) add('back', dots, x, dots.length && x ? FLOOR : 0);
  add('back', shadowAt(f, bead), 0, FLOOR);
  for (const back of [true, false]) {
    add(back ? 'back' : 'front', circleAt(f, 24, f < 40 ? ramp(f, 15, 19) * (1 - ramp(f, 30, 36)) : 0, 0.09 * f, back, bead), l.x + PLANTED, FLOOR);
    add(back ? 'back' : 'front', circleAt(f, 32, f < 50 ? ramp(f, 21, 25) * (1 - ramp(f, 31, 37)) : ramp(f, SUMMON, 74) * (1 - ramp(f, SHRED, SHRED + 5)), -0.12 * f, back, bead), 0, FLOOR);
  }
  add('back', hexAt(f, true, bead), cx, cy);
  add('back', hazeAt(f, true, bead));
  add('back', swarmAt(f, true, bead));
  add('back', scatterAt(f, true, bead), ...HEART);
  add('mid', smokeAt(f, bead), l.x, 0);
  add('mid', windAt(f, bead), l.x, l.y);
  add('mid', risingAt(f, bead), l.x, 0);
  PERCHES.forEach(([x, y], i) => add(i % 2 ? 'front' : 'mid', perchAt(i, f, bead), l.x + x, l.y + y));
  add('front', threadAt(f, bead), l.x, l.y);
  add(f >= SPIN && f < SPIN + 4 ? 'mid' : 'front', crystalAt(f, litAt(f), bead), l.x + held(f).crystal[0], l.y + held(f).crystal[1]);
  STREAMS.forEach((_, i) => add('front', streamAt(i, f, bead)));
  add('front', hazeAt(f, false, bead));
  add('front', swarmAt(f, false, bead));
  add('front', hexAt(f, false, bead), cx, cy);
  HITS.forEach((h, i) => add('front', f < h.f ? [] : pierceAt(i, clock(f) - h.f, bead), ...chest(h.f)));
  add('front', slamAt(f - SLAMMED, bead), l.x + held(SLAMMED).butt[0], held(SLAMMED).butt[1]);
  add('front', waveAt(f - BURST, bead), ...HEART);
  add('front', scatterAt(f, false, bead), ...HEART);
  add('front', driftAt(f, bead));
  add('screen', nearAt(f, view.w, view.h, bead));
  return out;
}

const cues: Partial<Record<number, CineSfx>> = {};
HITS.forEach((h, i) => { cues[h.f] = i % 2 ? 'chain' : 'hit'; });
for (const f of [12, ...STREAMS, SNAP]) cues[f] = 'swing';
cues[0] = cues[SUMMON] = 'charge'; cues[SIGIL] = cues[118] = 'zap'; cues[BURST] = 'sever';

export const blackwing: CrushCine = {
  title: 'BLACKWING HEX', end: END, inks: INKS, hits: HITS, cuts: [19, VOLLEY, 43, 55, SUMMON, SHRED, FOCUS, HOLD, SNAP, BURST, 141],
  captions: [{ f: 0, to: 30, text: 'Hear the dark weave...' }, { f: FOCUS, to: BURST, text: 'Finishing Strike! Blackwing Hex!' }],
  banner: { f: HOLD, to: BURST }, eyes: { f: FOCUS, to: 114 }, cues,
  clock, leaderAt, victimAt, shotAt, quakeAt, veilAt, draw, backdrop,
};
