// Elemental Convergence, Orm's isolated Soul Crush, as pure data and maths (no DOM, no Three): where the two stand on every frame, what the camera frames, and every effect outside his sprite: the ground circles, the four orbs with
// their own circles, their flight, what each bursts into (fire, ice, lightning, wind), the Grand Orb they are fused into with its three rings, and the pillar it goes up in. Phases, hits and hit-stops are elemental-time.ts,
// his own frames painted/orm-crush.ts, the contract crush-cine.ts. Frames are 1/30 s steps; lengths are whole stage pixels: x right, y up, the ground y = 0, the target's start x = 0. Bound by the Destiny Bead all of it is violet-black.
import { Dot, Plot } from './arrow';
import type { Actor, CineSfx, CrushCine, Shot, StageLayer, StagePiece, Victim } from './crush-cine';
import { ASCEND, BARRAGE, CHANNEL, DETONATE, END, FLICKS, FLIGHT, HITS, HOLD, LANDS, LOCK, PIVOT, RECOVER, SLASH, SWEEP, clock } from './elemental-time';
import { ANIM, EIN, EIO, EOUT, Pt } from './keys';
import { placesAt } from './painted/orm-crush';
import { BAYER4, Ix, hash } from './pixel';

const R = (v: number) => Math.round(v) + 0, ramp = (f: number, a: number, b: number) => Math.max(0, Math.min(1, (f - a) / (b - a))), TAU = 2 * Math.PI;
/** The value of a stepped curve on f: [frame, value] keys, straight lines between them. */
const curve = (keys: Pt[], f: number) => { const i = keys.findIndex(k => k[0] > f), b = keys[i], a = keys[i - 1]; return i < 0 ? keys[keys.length - 1][1] : i === 0 ? b[1] : a[1] + ((b[1] - a[1]) * (f - a[0])) / (b[0] - a[0]); };

// ---------- the actors ----------

/** Where Orm stands, and the frame the butt of his staff meets the ground: the circles are there from it on. */
export const HOME = -62, PLANTED = 18;
const LUNGE = [1, 3, 3, 2, 2, 1], COMMAND: Pt[] = [[SLASH, 0], [132, 4], [134, 4], [135, 2], [138, -1], [141, -2], [146, 0]];
/** Orm: on the ground, facing the target all the time. He leans into every flick, steps into the last command and is pushed back by its blast. */
export function leaderAt(f: number): Actor {
  const c = Math.max(0, Math.min(END - 1, clock(f))), i = FLICKS.filter(k => k <= c).length - 1;
  return { x: HOME + R(c >= SLASH ? curve(COMMAND, c) : i < 0 ? 0 : LUNGE[c - FLICKS[i]] ?? 0), y: 0, dir: 1, seen: true };
}
/** What his clip says of every frame (orm-crush.ts): the crystal and his free left hand from his soles, x the way he looks. */
const AT = Array.from({ length: END }, (_, f) => placesAt(f));
const place = (part: 'tip' | 'left', f: number): Pt => { const c = Math.max(0, Math.min(END - 1, clock(f))), [x, y] = AT[c][part], l = leaderAt(f); return [l.x + x, l.y + y]; };
/** The crystal of his staff and his free hand, in stage pixels. */
export const tipAt = (f: number) => place('tip', f), handAt = (f: number) => place('left', f);

/** The target's chest over its soles: what every orb aims at. */
export const CHEST: Pt = [0, 13];
const HIT = ANIM.hit[0], DEATH = ANIM.death[0], KO = ANIM.ko[0], KNEEL = DEATH + 14, FALLEN = 145;
const TOSS: Pt[] = [[134, 0], [135, 14], [138, 28], [139, 35], [140, 40], [141, 41], [142, 39], [143, 32], [144, 18], [FALLEN, 0]], GUST: Pt[] = [[94, 0], [95, 2], [97, 5], [99, 7], [102, 4], [104, 0]];
/** The target: it stands at x = 0 and recoils from every tick, is lifted a little by the wind, reels while its strength is drawn out, and is thrown up and held by the pillar. */
export function victimAt(f: number, slain: boolean): Victim {
  const c = Math.max(0, Math.min(END - 1, clock(f))), n = HITS.filter(h => h.f <= c).length, age = n ? c - HITS[n - 1].f : 99, at = (x: number, y: number, frame: number): Victim => ({ x: R(x), y: R(y), frame, flash: n > 0 && age < 2 });
  if (!n) return at(0, 0, ANIM.idle[c % 30]);
  if (c < ASCEND) return at([3, 2, 1][age] ?? 0, curve(GUST, c), HIT + Math.min(5, age));
  if (c < DETONATE) return at((c >> 1) % 3 === 0 ? 1 : 0, 0, HIT + 5); // it cannot get away: a shudder
  if (c < FALLEN) return at(n % 2 ? 0 : 1, curve(TOSS, c), DEATH + (c < 142 ? (n % 2 ? 17 : 18) : slain ? 19 : 17));
  return at(0, 0, !slain ? KNEEL + Math.max(0, 147 - c) : c < END - 1 ? DEATH + 22 + 2 * (c - FALLEN) : KO);
}
const chest = (f: number): Pt => { const v = victimAt(f, false); return [v.x + CHEST[0], v.y + CHEST[1]]; };

// ---------- the camera ----------

/** The hold lives at a third of the speed from 119 to 128. */
export const slow = (f: number) => f < HOLD ? f : f < SLASH ? HOLD + (f - HOLD) / 3 : f - (2 * (SLASH - HOLD)) / 3;

/** The Grand Orb hangs over the target at this height. */
export const HIGH = 100;
export function shotAt(f: number): Shot {
  if (f < PLANTED - 1) return { x: HOME + 6, y: 20, w: 100, h: 70 };
  if (f < SWEEP) { const u = EIO(ramp(f, PLANTED + 1, 29)); return { x: R(HOME + 6 + 25 * u), y: R(20 + 2 * u), w: f < 22 ? 100 : f < 25 ? 125 : 150, h: f < 22 ? 70 : f < 25 ? 80 : 90 }; }
  if (f < BARRAGE) return { x: -31, y: 22, w: 150, h: 90 };
  if (f < PIVOT) { // thrown after every orb, drifting back to him for the next
    const i = FLICKS.filter(k => k <= f).length - 1, t = f - FLICKS[i];
    return { x: R(t <= FLIGHT ? -42 + 24 * EOUT(t / FLIGHT) : f < LANDS[3] ? -18 - 24 * EIO(ramp(f, LANDS[i] + 2, FLICKS[i + 1] ?? 999)) : -18), y: 28, w: 120, h: 80 };
  }
  if (f < HOLD) return { x: R(-18 - 4 * ramp(f, PIVOT, ASCEND)), y: R(28 + 28 * EIO(ramp(f, PIVOT, 110))), w: f < 103 ? 120 : 130, h: f < 103 ? 80 : f < ASCEND ? 110 : 140 }; // from his soles to the Grand Orb: he is under it with the staff up
  if (f < SLASH) return { x: 0, y: 92, w: 112, h: 110 };
  if (f < 144) return { x: -24, y: R(54 - 12 * ramp(f, SLASH, 133) + 18 * EOUT(ramp(f, DETONATE - 1, 138)) - 16 * EIO(ramp(f, RECOVER - 1, 144))), w: 160, h: 150 };
  return { x: -31, y: f < 146 ? 38 : 32, w: 140, h: 90 };
}
const QUAKES: [number, number[]][] = [[PLANTED, [2, 1, 1]], ...LANDS.flatMap((l): [number, number[]][] => [[l, [2, 1]], [l + 2, [1]], [l + 4, [1]]]), [133, [1, 2]], [DETONATE, [6, 9, 8, 7, 7, 6, 4, 3, 2, 1, 1]]];
/** px of screen shake: a thump as the staff is planted, subtle on every tick of the orbs, none in the hold, heavy on the pillar. */
export const quakeAt = (f: number) => Math.max(0, ...QUAKES.map(([at, q]) => q[f - at] ?? 0));
/** White on two frames only, as the Grand Orb goes up; black: in from the dark at the start, out at the end. */
export const veilAt = (f: number) => ({ white: f === DETONATE ? 0.85 : f === DETONATE + 1 ? 0.45 : 0, black: [0.7, 0.35][f] ?? (f >= END ? 1 : [0.35, 0.7, 1][f - END + 3] ?? 0) });

// ---------- colours ----------

/** [hot, light, mid, dark] of fire, ice, lightning (light: gold, mid: violet), wind and the arcane circles; the same five once more, all of them the Bead's violet-black; then what never changes: white, black, three dusts. */
const OWN = [
  '#ffeeb0', '#ff9a34', '#e0302c', '#741226',
  '#ecffff', '#86e6ff', '#3a98e4', '#1c3f88',
  '#fff8c4', '#ffd63e', '#a45cff', '#47209c',
  '#e8ffcc', '#74ee84', '#1cae6c', '#0c5644',
  '#eef0ff', '#a6b2ff', '#6464dc', '#2c2a7c',
], CURSED = ['#f0d8ff', '#bc62ff', '#7430c8', '#2a0f4c'];
export const INKS = [...OWN, ...OWN.map((_, i) => CURSED[i % 4]), '#ffffff', '#07030d', '#a49cb4', '#6c6684', '#403c5c'];
export const BEAD = OWN.length; // the first ink of the Bead's half
const HOT = 0, LIGHT = 1, MID = 2, DARK = 3, FIRE = 0, ICE = 4, BOLT = 8, WIND = 12, RUNE = 16, WHITE = 2 * BEAD, BLACK = WHITE + 1, DUST = WHITE + 2;
const el = (bead: boolean) => (bead ? BEAD : 0), thin = (x: number, y: number, u: number) => BAYER4[((y & 3) << 2) + (x & 3)] < u * 16;

// ---------- brushes ----------

/** A star of light: four long rays, a small round heart. */
function star(p: Plot, x: number, y: number, ray: number, core: number, rim: number) {
  for (let j = -ray; j <= ray; j++) for (let i = -ray; i <= ray; i++) {
    const a = Math.abs(i), b = Math.abs(j), long = Math.min(a, b) <= (1 - Math.max(a, b) / (ray + 0.5)) * 1.9;
    if (long || Math.hypot(i, j) <= ray * 0.36) p.put(x + i, y + j, Math.max(a, b) > ray * 0.62 ? rim : core);
  }
}
/** Dust that leaves (x, 0) on frame `born`: n balls thrown to both sides, rolling out low over the floor. */
function kick(p: Plot, f: number, born: number, x: number, n: number, far: number, seed: number) {
  for (let k = 0; k < n; k++) {
    const h = (i: number) => hash(seed * 32 + k, i, 97), u = (f - born) / (8 + Math.floor(5 * h(1))), r = (1.6 + 2.2 * h(4)) * (0.6 + 0.7 * u), m = Math.ceil(r), X = R(x + (k % 2 ? 1 : -1) * far * (0.25 + 0.75 * h(2)) * EOUT(Math.max(0, u))), Y = R(1 + (3 + 6 * h(3)) * EOUT(Math.max(0, u)));
    if (u < 0 || u >= 1) continue;
    for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const d = Math.hypot(i, j) / r; if (d <= 1 && Y + j >= -3 && !thin(X + i, Y + j, ramp(u, 0.35, 1) * (0.5 + d * 0.8))) p.put(X + i, Y + j, DUST + (j > r * 0.35 ? 0 : j > -r * 0.35 ? 1 : 2), u < 0.5 ? 0.85 : 0.6); }
  }
}
/** Lightning: a jagged line from a to b with a glow on both sides; w: 1 thin, 2 a thick one. */
function bolt(p: Plot, [ax, ay]: Pt, [bx, by]: Pt, seed: number, inks: [number, number, number], w: number, a = 1) {
  const len = Math.hypot(bx - ax, by - ay) || 1, n = Math.max(3, R(len / 13)), node = (i: number): Pt => { const o = i === 0 || i === n ? 0 : (hash(seed, i, 29) - 0.5) * 15, t = i / n; return [ax + (bx - ax) * t - ((by - ay) / len) * o, ay + (by - ay) * t + ((bx - ax) / len) * o]; }, line: Pt[] = [];
  for (let i = 0; i < n; i++) { const [x0, y0] = node(i), [x1, y1] = node(i + 1), m = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let k = 0; k <= m; k++) line.push([R(x0 + ((x1 - x0) * k) / m), R(y0 + ((y1 - y0) * k) / m)]); }
  for (let o = w + 1; o >= 0; o--) for (const [x, y] of line) for (const [i, j] of o ? [[o, 0], [-o, 0], [0, o], [0, -o]] : [[0, 0]]) p.put(x + i, y + j, o > w ? inks[2] : o ? (o < w ? inks[0] : inks[1]) : inks[0], (o > w ? 0.6 : 1) * a);
}
/** One turn (0-1) of a circle, asked for its ink and strength; null: nothing there. */
type Tint = (turn: number, tone: number) => [ink: number, a: number] | null;
const GLYPHS = [[7, 1, 7], [3, 6, 2], [5, 7, 1], [2, 7, 4], [6, 3, 6], [1, 5, 7]]; // three columns of three bits, outer edge first
/** A rune circle that lies flat, seen from the side: two outer lines, a band of runes between them, an inner line, and (star) two triangles in it. half: 1 the far half, -1 the near one, 0 both. It turns by `spin` (0-1). */
function circle(p: Plot, cx: number, cy: number, rx: number, ry: number, spin: number, tint: Tint, half = 0, starred = false) {
  const put = (turn: number, r: number, tone: number) => {
    turn -= Math.floor(turn);
    const y = Math.sin(TAU * turn), t = half && (y >= 0) !== half > 0 ? null : tint(turn, tone);
    if (t) p.put(R(cx + rx * r * Math.cos(TAU * turn)), R(cy + ry * r * y), t[0], t[1]);
  };
  const n = R(rx * 7), band = 0.2, runes = R(rx / 2.6);
  if (starred) for (const at of [0, 0.5]) for (let i = 0; i < n; i++) { const k = Math.floor((i / n) * 3), t = (i / n) * 3 - k, [a, b] = [k, k + 1].map(c => TAU * (c / 3 + at + spin)), x = Math.cos(a) * (1 - t) + Math.cos(b) * t, y = Math.sin(a) * (1 - t) + Math.sin(b) * t; put(Math.atan2(y, x) / TAU, Math.hypot(x, y) * (1 - band - 0.1), MID); }
  for (let i = 0; i < n; i++) { put(i / n, 1 - band - 0.08, MID); put(i / n, 1, LIGHT); if (rx > 24) put(i / n, 1 + 2 / rx, DARK); }
  for (let k = 0; k < runes; k++) for (let c = 0; c < 9; c++) if (GLYPHS[k % GLYPHS.length][Math.floor(c / 3)] >> (c % 3) & 1) put(spin + (k + 0.55 * (Math.floor(c / 3) / 3)) / runes, 1 - band * (0.25 + 0.28 * (c % 3)), HOT);
}

// ---------- phase 1: the ground circles ----------

/** The circles on the ground: under Orm, under the target, and the great one round both. */
export const CIRCLES = [{ x: HOME, y: -7, rx: 31, ry: 9 }, { x: 0, y: -7, rx: 31, ry: 9 }, { x: HOME / 2, y: -12, rx: 84, ry: 14 }];
/** Orb i takes shape on IGNITE[i], one after the other as the staff passes; its circle blooms before it on LOCKS[i]. */
export const IGNITE = [40, 43, 48, 53], LOCKS = [56, 58, 60, 62];
/** Flashed into being by the staff; from then on they turn. A quarter takes the colour of each orb as it is lit and flares when that orb strikes; from 141 on they are shards (motesAt). */
export function groundAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), age = f - PLANTED, t = slow(f);
  if (age < 0 || f >= RECOVER) return [];
  [2, 0, 1].forEach(i => {
    const { x, y, rx, ry } = CIRCLES[i], old = age - (i === 2 ? 3 : i), pop = [0.4, 0.85, 1.08, 1.03][old] ?? 1;
    if (old < 0) return;
    if (i < 2) for (let row = -ry; row <= ry; row++) { const w = R(rx * pop * Math.sqrt(1 - (row / (ry + 0.5)) ** 2)); for (let k = -w; k <= w; k++) p.put(x + k, y + row, old < 2 ? e + RUNE + HOT : e + RUNE + (Math.abs(k) < w * 0.6 ? MID : DARK), old < 2 ? 0.8 : old < 5 ? 0.55 : 0.32); } // a breath of light over the floor inside
    circle(p, x, y, rx * pop, ry * pop, (i % 2 ? -1 : 1) * t * (i === 2 ? 0.002 : 0.006), (turn, tone) => {
      const q = Math.floor(turn * 4), lit = i < 2 && f >= IGNITE[q] + 2, flare = LANDS.some((l, k) => k === q && f >= l && f < l + 6 && i), hot = old < 3 || (lit && f < IGNITE[q] + 5) || flare || f >= SLASH;
      return [old < 2 ? WHITE : e + (lit ? 4 * q : RUNE) + (hot ? Math.max(HOT, tone - 1) : tone), hot ? 1 : i === 2 ? 0.45 : 0.85];
    }, 0, i < 2);
  });
  return p.dots();
}
/** The surge of mana: threads of light and small runes that rise from the circles while he channels. */
export function surgeAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead) + RUNE;
  for (let k = 0; k < 44; k++) {
    const h = (n: number) => hash(k, n, 53), born = PLANTED + (k < 16 ? 0 : 1 + Math.floor(14 * h(1))), life = 8 + 6 * h(2), u = (f - born) / life, c = CIRCLES[k % 3 ? 0 : 1];
    if (u < 0 || u >= 1) continue;
    const x = c.x + R(c.rx * 0.95 * (2 * h(3) - 1)), y = R(-4 + (26 + 26 * h(4)) * EOUT(u)), long = R((6 + 9 * h(5)) * (1 - u) + 1);
    if (h(6) < 0.25) { GLYPHS[k % 6].forEach((col, i) => { for (let j = 0; j < 3; j++) if (col >> j & 1) p.put(x + i, y + j, e + (u < 0.6 ? HOT : LIGHT), 1 - 0.6 * u); }); continue; }
    for (let i = 0; i < long; i++) p.put(x, y - i, e + (i < 2 ? HOT : i < long / 2 ? LIGHT : MID), (1 - 0.5 * u) * (i < long / 2 ? 0.9 : 0.55));
  }
  kick(p, f, PLANTED, HOME + 11, 8, 22, 1);
  return p.dots();
}

// ---------- phase 2: the orbs ----------

/** Where orb i has its place in the half ring behind his shoulders, from HOME, 0; and the way from there to the target's chest, length 1. */
export const SEATS = [155, 111, 67, 24].map((d): Pt => [R(30 * Math.cos((d * Math.PI) / 180)), R(24 + 30 * Math.sin((d * Math.PI) / 180))]);
const aim = (i: number): Pt => { const x = CHEST[0] - HOME - SEATS[i][0], y = CHEST[1] - SEATS[i][1], d = Math.hypot(x, y); return [x / d, y / d]; };
/** The middle of orb i in stage pixels and its radius: it floats, snaps forward as its circle locks, and is at the target's chest exactly on LANDS[i]. null: not there. */
export function orbAt(i: number, f: number): { x: number; y: number; r: number } | null {
  const age = f - IGNITE[i], t = f - FLICKS[i];
  if (age < 0 || t > FLIGHT) return null;
  const s = f - LOCKS[i], snap = s < 0 ? 0 : [2, 7, 8, 7][s] ?? 6, [ux, uy] = aim(i), bob = t < -3 ? R(1.3 * Math.sin(0.35 * f + 1.7 * i)) : 0, x = HOME + SEATS[i][0] + snap * ux, y = SEATS[i][1] + snap * uy, u = Math.max(0, t) / FLIGHT, [tx, ty] = chest(LANDS[i]);
  return { x: R(x + (tx - x) * u), y: R(y + (ty - y) * u) + bob, r: [2, 5, 8, 7][age] ?? 6 };
}
/** The middle of orb i's own circle, 11 px before it. */
const gate = (i: number): Pt => { const [ux, uy] = aim(i); return [R(HOME + SEATS[i][0] + 17 * ux), R(SEATS[i][1] + 17 * uy)]; };
/** Orb i as a ball of its element round (x, y): a flame, a cut crystal, a knot of lightning, a curl of wind; the Bead's have a black heart. */
function ball(p: Plot, i: number, x: number, y: number, r: number, f: number, bead: boolean) {
  const e = el(bead) + 4 * i, m = Math.ceil(r) + 5, beat = (f >> 1) & 1;
  for (let b = -m; b <= m; b++) for (let a = -m; a <= m; a++) {
    const d = Math.hypot(a, b), th = Math.atan2(b, a), lit = (b - a) / r;
    const edge = i === 0 && b > 0 ? r * (1 + 0.42 * Math.max(0, Math.sin(3 * th + 0.9 * f)) * (b / r)) : i === 1 ? r * (0.86 + 0.3 * Math.abs(Math.cos(3 * th))) : r; // tongues; six points
    if (d > edge) { if (d <= edge + 1.2 + beat) p.put(x + a, y + b, e + MID, 0.5); else if (d <= edge + 3.4 && r > 4) p.put(x + a, y + b, e + DARK, 0.45); continue; }
    if (bead) { p.put(x + a, y + b, d < r * 0.55 ? BLACK : d < r * 0.8 ? e + MID : lit > 0.4 ? e + HOT : e + LIGHT); continue; }
    const q = d / edge, curl = Math.sin(2 * th - q * 4 + 0.6 * f * (i === 3 ? 1 : 0.4));
    p.put(x + a, y + b, i === 1 ? (q > 0.85 ? e + HOT : lit > 0.5 ? e + HOT : lit > -0.5 ? e + LIGHT : e + MID) : i === 3 ? (q < 0.3 ? WHITE : curl > 0.35 ? e + HOT : curl > -0.4 ? e + LIGHT : e + MID) : i === 2 ? (q < 0.4 ? WHITE : q < 0.62 ? e + HOT : e + MID) : q < 0.42 ? WHITE : q < 0.66 ? e + HOT : q < 0.88 ? e + LIGHT : e + MID);
  }
  if (i === 2 && r > 4) for (let k = 0; k < 3; k++) { const s = (f >> 1) * 8 + k, th = TAU * (k / 3 + hash(s, 1, 3)); let a = 0, b = 0; for (let n = 1; n < r + 5; n++) { a = R(n * Math.cos(th) + 1.6 * (hash(s, n >> 1, 5) - 0.5)); b = R(n * Math.sin(th) + 1.6 * (hash(s, n >> 1, 6) - 0.5)); p.put(x + a, y + b, n < r ? WHITE : e + LIGHT); } }
}
/** The light the crystal leaves on its way round, and the four orbs, floating. */
export function orbsAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead);
  if (f > SWEEP && f < LOCK + 4) for (let k = 119; k >= 0; k--) { // up to 12 frames back along the way of the staff
    const back = k / 10, g = f - back;
    if (g < SWEEP || g > 55) continue;
    const n = Math.floor(g), [a, b] = [tipAt(n), tipAt(n + 1)], [x, y] = [a[0] + (b[0] - a[0]) * (g - n), a[1] + (b[1] - a[1]) * (g - n)], q = Math.max(0, IGNITE.filter(c => c <= g + 2).length - 1), w = back < 3 ? 2 : back < 8 ? 1 : 0;
    for (let o = -w; o <= w; o++) p.put(R(x), R(y) + o, back < 1.5 || (!o && back < 5) ? WHITE : e + 4 * q + (o ? (back < 5 ? LIGHT : MID) : back < 9 ? HOT : LIGHT), 1 - back / 15);
  }
  for (let i = 0; i < 4; i++) {
    const o = f < FLICKS[i] ? orbAt(i, f) : null, age = f - IGNITE[i];
    if (!o) continue;
    ball(p, i, o.x, o.y, o.r, f, bead);
    if (age < 3) star(p, o.x, o.y, [6, 13, 9][age], WHITE, e + 4 * i + LIGHT);
    else if (age < 8) for (let k = 0; k < 8; k++) { const th = TAU * (k / 8) + 0.3, d = 8 + 2.5 * (age - 2); p.put(R(o.x + d * Math.cos(th)), R(o.y + d * Math.sin(th)), e + 4 * i + (age < 5 ? HOT : LIGHT)); }
  }
  return p.dots();
}
/** The orbs' own circles: rune rings that stand upright, seen nearly edge on, each square to its orb's way. They spring open too wide, spin, flare as the orb is shot through, and fly apart. */
export function gatesAt(f: number, bead: boolean): Dot[] {
  const p = new Plot();
  for (let i = 0; i < 4; i++) {
    const age = f - LOCKS[i], shot = f - FLICKS[i] - 1, [ux, uy] = aim(i), [cx, cy] = gate(i), e = el(bead) + 4 * i;
    if (age < 0 || shot > 5) continue;
    const r = 11 * ([0.35, 0.95, 1.3, 1.12][age] ?? 1) * (shot < 0 ? 1 : 1.25 + 0.28 * shot), spin = (i % 2 ? -1 : 1) * f * 0.045;
    const put = (turn: number, k: number, ink: number, a = 1) => { const c = Math.cos(TAU * turn) * r * k * 0.36, s = Math.sin(TAU * turn) * r * k, x = R(cx + ux * c - uy * s), y = R(cy + uy * c + ux * s); if (shot < 1 || !thin(x, y, shot / 6)) p.put(x, y, ink, a); };
    for (let k = 0; k < 90; k++) { const u = k / 90, on = (u + spin) * 6 - Math.floor((u + spin) * 6); put(u, 1, age < 2 || shot >= 0 ? WHITE : e + HOT); if (on < 0.5) put(u, 0.8, e + LIGHT); put(u, 0.5, e + MID); }
    for (let k = 0; k < 4; k++) for (let d = 0.5; d < 0.8; d += 0.08) put(spin + k / 4, d, e + LIGHT);
  }
  return p.dots();
}

// ---------- phase 3: the barrage ----------

/** Orb i on its way, and the comet's tail it leaves, up to 3 frames back; at the chest on LANDS[i], where the element takes over. */
export function flightAt(i: number, f: number, bead: boolean): Dot[] {
  const p = new Plot(), t = f - FLICKS[i], e = el(bead) + 4 * i, a = orbAt(i, FLICKS[i])!, b = orbAt(i, LANDS[i])!;
  if (t < 0 || t > FLIGHT + 2) return [];
  for (let k = 90; k >= 0; k--) {
    const back = (k / 90) * 3, u = (t - back) / FLIGHT, w = 5 * (1 - back / 3) ** 0.8;
    if (u < 0 || u > 1) continue;
    const x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u, wild = i === 2 ? R(5 * (hash(k >> 2, f, 8) - 0.5)) : i === 3 ? R(3 * Math.sin(k * 0.3 + f)) : 0;
    for (let o = -Math.ceil(w); o <= w; o++) p.put(R(x), R(y) + o + wild, Math.abs(o) < w * 0.4 && back < 1.3 ? WHITE : e + (Math.abs(o) > w * 0.75 ? (back < 1.5 ? MID : DARK) : back < 1 ? HOT : back < 2 ? LIGHT : MID), 1 - 0.25 * back);
    if (k % 6 === 0) p.put(R(x + 8 * (hash(k, f, 3) - 0.5)), R(y + 14 * (hash(k, f, 4) - 0.5)), e + HOT, 0.9);
  }
  if (t <= FLIGHT) { const o = orbAt(i, f)!; ball(p, i, o.x, o.y, o.r, f, bead); }
  if (t === 0) star(p, ...gate(i), 9, WHITE, e + LIGHT);
  return p.dots();
}
/** The ticks of element i: how old each is on frame f (the hit-stops hold them); not begun: < 0. */
const ticks = (i: number, f: number) => [0, 2, 4].map(d => clock(f) - LANDS[i] - d);

/** Fire: three balls of flame go up one over the other, white at heart, eaten away as they cool; embers sail up out of them. */
export function fireAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead) + FIRE, [cx, cy] = chest(LANDS[0]), first = ticks(0, f)[0], LIFE = 11;
  if (first < 0 || first > 22) return [];
  ticks(0, f).forEach((age, k) => {
    if (age < 0 || age >= LIFE) return;
    const u = age / LIFE, [ox, oy, big] = [[0, 0, 19], [-10, 5, 14], [9, 9, 17]][k], r = big * (0.5 + 0.5 * EOUT(ramp(age, -1, 5))), X = cx + ox, Y = cy + oy + R(11 * u), m = Math.ceil(r * 1.7);
    for (let y = -m; y <= m; y++) for (let x = -m; x <= m; x++) {
      const d = Math.hypot(x, y > 0 ? y * 0.68 : y * 1.1), th = Math.atan2(y, x), q = d / (r * (0.84 + 0.13 * Math.sin(3 * th + 0.8 * age + 2 * k) + 0.12 * Math.sin(8 * th - 1.3 * age + k) * (0.4 + 0.9 * ramp(y, -r, r)) + 0.06 * Math.sin(17 * th + 2 * age))), gone = ramp(u, 0.4, 1);
      if (q > 1 || Y + y < -4 || (gone > 0 && hash((X + x) >> 1, (Y + y - age) >> 1, 61 + k) < gone * (0.35 + 0.95 * q))) continue;
      const heat = 1 - q - 0.75 * u;
      p.put(X + x, Y + y, heat > 0.5 ? (!bead ? WHITE : k === 2 ? BLACK : e + HOT) : e + (heat > 0.28 ? HOT : heat > 0.02 ? LIGHT : heat > -0.3 ? MID : DARK), heat > -0.3 ? 1 : 0.8);
    }
  });
  for (let k = 0; k < 26; k++) {
    const h = (n: number) => hash(k, n, 71), u = (first - 5 * h(1)) / (10 + 9 * h(2)), x = R(cx + 44 * (h(3) - 0.5) * (0.4 + u) + 3 * Math.sin(first * 0.5 + 6 * h(4))), y = R(cy + 14 * (h(5) - 0.5) + 44 * EOUT(Math.max(0, u)) * (0.5 + 0.5 * h(6)));
    if (u < 0 || u >= 1) continue;
    p.put(x, y, e + (u < 0.45 ? HOT : u < 0.75 ? LIGHT : MID)); if (h(7) < 0.5 && u < 0.7) { p.put(x + 1, y, e + LIGHT); p.put(x, y - 1, e + LIGHT); p.put(x + 1, y - 1, e + MID); }
  }
  return p.dots();
}
const SPIKES: [deg: number, long: number, wide: number, tick: number][] = [[96, 31, 5, 0], [38, 26, 5, 0], [146, 27, 5, 0], [2, 22, 4, 0], [184, 21, 4, 0], [66, 33, 4, 1], [121, 29, 4, 1], [18, 27, 3, 1], [165, 28, 3, 1], [-32, 19, 3, 1], [212, 19, 3, 1]];
/** Ice: crystals shoot out of the target in two bursts, lit on one face, dark on the other; with the third tick they break and the splinters fall. */
export function iceAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead) + ICE, [cx, cy] = chest(LANDS[1]), t = ticks(1, f), LIFE = 13;
  if (t[0] < 0 || t[2] >= LIFE) return [];
  if (t[2] < 0) for (const [deg, long, wide, tick] of SPIKES) {
    const age = t[tick], th = (deg * Math.PI) / 180, c = Math.cos(th), s = Math.sin(th), n = long * ([0.55, 1.08][age] ?? 1), m = Math.ceil(n) + 1;
    if (age < 0) continue;
    for (let y = -m; y <= m; y++) for (let x = -m; x <= m; x++) {
      const a = (x * c + y * s) / n, o = y * c - x * s, w = wide * (a < 0.3 ? 0.5 + a / 0.6 : (1 - a) / 0.7);
      if (a < 0 || a > 1 || Math.abs(o) > w || cy + y < -4) continue;
      const lit = c >= 0 ? o : -o;
      p.put(cx + x, cy + y, Math.abs(o) > w - 1 ? (lit > 0 ? WHITE : e + DARK) : age === 0 ? e + HOT : lit > w * 0.3 ? e + HOT : lit > -0.6 ? e + LIGHT : e + MID, 0.95);
    }
  } else {
    const u = t[2] / LIFE;
    for (let k = 0; k < 40; k++) {
      const h = (n: number) => hash(k, n, 83), [deg, long] = SPIKES[k % SPIKES.length], th = ((deg + 24 * (h(1) - 0.5)) * Math.PI) / 180, d = long * (0.35 + 0.6 * h(2)) + (12 + 30 * h(3)) * EOUT(u), x = R(cx + d * Math.cos(th)), y = Math.max(-3, R(cy + d * Math.sin(th) - 58 * u * u)), a = Math.ceil((h(4) < 0.4 ? 4.5 : 3) * (1 - 0.75 * u)), lean = h(5) < 0.5 ? 1 : -1;
      if (y === -3 && u > 0.5 && k % 2) continue;
      for (let j = -a; j <= a; j++) { const w = (a - Math.abs(j)) >> 1; for (let i = -w; i <= w; i++) p.put(x + i + ((lean * j) >> 1), y + j, i < 0 ? e + HOT : i ? e + MID : j > 0 ? WHITE : e + LIGHT); }
    }
    for (let k = 0; k < 24; k++) { const th = TAU * (k / 24), d = 12 + 34 * EOUT(u); if (u < 0.6) for (let n = 0; n < 4 - 6 * u; n++) p.put(R(cx + (d - n) * Math.cos(th)), R(cy + (d - n) * Math.sin(th)), n ? e + LIGHT : WHITE); }
  }
  for (let i = -30; i <= 30; i++) if (hash(i >> 1, 2, 9) > ramp(t[0], 6, 17) && Math.abs(i) < 30 * EOUT(ramp(t[0], -1, 3))) { p.put(cx + i, -1, e + HOT, 0.9); p.put(cx + i, -2 - (Math.abs(i) >> 3 & 1), e + LIGHT, 0.7); } // frost over the floor
  if (t[0] < 2) star(p, cx, cy, 12 - 4 * t[0], WHITE, e + LIGHT);
  return p.dots();
}
/** Lightning: every tick a thick bolt out of the sky into the target, forks beside it, arcs that crawl away over the floor; a new shape every frame. */
export function boltsAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead) + BOLT, [cx, cy] = chest(LANDS[2]), t = ticks(2, f);
  if (t[0] < 0 || t[2] > 8) return [];
  t.forEach((age, k) => {
    if (age < 0 || age > 5) return;
    const s = 100 * k + (clock(f) >> 1), top: Pt = [cx + [-26, 30, 4][k], 150], live = 1 - age / 6, main: [number, number, number] = age < 3 ? [WHITE, e + LIGHT, e + MID] : [e + LIGHT, e + MID, e + DARK];
    for (let j = 0; j < 4; j++) { // over the body and out
      const side = j % 2 ? 1 : -1, th = 0.2 + 1.1 * hash(s, j, 15), d = (20 + 18 * hash(s, j, 16)) * (0.6 + 0.4 * live);
      bolt(p, [cx, cy], j < 2 ? [cx + side * d, cy + d * Math.sin(th)] : [cx + side * (d + 12), -3], s * 8 + j, [age < 3 ? e + HOT : e + LIGHT, e + MID, e + DARK], 0, 0.95);
    }
    if (age < 4) bolt(p, top, [cx, cy], 7000 + k, main, age < 2 ? 2 : age < 3 ? 1 : 0);
    if (age < 3) bolt(p, [cx + [-14, 15, 8][k], 74], [cx + [-46, 48, 38][k], 34], 7100 + k, [e + HOT, e + MID, e + DARK], 0, 0.9);
    if (age < 3) star(p, cx, cy, 13 - 3 * age, WHITE, e + LIGHT);
  });
  if (t[0] < 13) for (let k = 0; k < 18; k++) { // sparks that jump on the floor
    const h = (n: number) => hash(k, n, 91), u = ramp(t[0] - 4 * h(1), 0, 9), x = R(cx + (k % 2 ? 1 : -1) * (8 + 40 * h(2) * EOUT(u))), y = Math.max(-3, R(cy * (1 - u) + 26 * u * (1 - u) * 2 * h(3) - 3 * u));
    if (u > 0 && u < 1) { p.put(x, y, e + (u < 0.6 ? HOT : LIGHT)); p.put(x + 1, y, e + (u < 0.4 ? LIGHT : MID)); }
  }
  return p.dots();
}
/** Wind: a funnel of rings that turns round the target, wider with every tick, with leaves of light in it. half: 1 the far side of it, -1 the near one. */
export function windAt(f: number, bead: boolean, half: number): Dot[] {
  const p = new Plot(), e = el(bead) + WIND, t = ticks(3, f), LIFE = 15, grown = [0, 1, 2].reduce((n, k) => n + 0.33 * EOUT(ramp(t[k], -1, 2)), 0), gone = ramp(t[0], 8, LIFE);
  if (t[0] < 0 || t[0] >= LIFE) return [];
  const spin = t[0] * 0.19, cx = 0;
  for (let j = 0; j < 9; j++) {
    const y = R(1 + 6.8 * j * (0.5 + 0.5 * grown) + 14 * gone), rx = (7 + 3.1 * j) * (0.45 + 0.6 * grown + 0.5 * gone), ry = 1.5 + 0.13 * rx, n = R(rx * 7), sway = 2 * Math.sin(j * 0.7 + t[0] * 0.6);
    for (let k = 0; k < n; k++) {
      const u = k / n, s = Math.sin(TAU * u), w = (u + spin + j * 0.17) * 2, run = w - Math.floor(w);
      if (s >= 0 !== half > 0 || run < 0.38 + 0.5 * gone) continue;
      const v = (run - 0.38) / 0.62, x = R(cx + sway + rx * Math.cos(TAU * u)), Y = R(y + ry * s); // v: 1 at the head of the gust
      p.put(x, Y, half > 0 ? e + (v > 0.6 ? MID : DARK) : v > 0.8 ? WHITE : e + (v > 0.55 ? HOT : v > 0.25 ? LIGHT : MID), 0.95 - 0.5 * gone);
      if (v > 0.35) p.put(x, Y - 1, e + (half > 0 ? DARK : v > 0.7 ? LIGHT : MID), 0.85 - 0.5 * gone);
    }
  }
  for (let k = 0; k < 20; k++) { // leaves
    const h = (n: number) => hash(k, n, 37), th = TAU * (h(1) + spin * (0.7 + 0.4 * h(2))), y = 4 + 56 * h(3) * grown + 20 * gone, r = (12 + y * 0.42) * (0.6 + 0.6 * h(4)) * (1 + gone), x = R(cx + r * Math.cos(th)), Y = R(y + 0.2 * r * Math.sin(th)), flat = (t[0] + k) % 4 < 2;
    if (Math.sin(th) >= 0 !== half > 0 || (gone > 0 && h(5) < gone)) continue;
    for (const [a, b, c] of flat ? [[-1, 0, LIGHT], [0, 0, HOT], [1, 0, LIGHT], [0, -1, MID]] : [[0, 1, LIGHT], [0, 0, HOT], [1, 0, MID], [1, -1, MID]]) p.put(x + a, Y + b, e + c);
  }
  if (half < 0) t.forEach((age, k) => { // each tick a crescent cut right across it
    if (age < 0 || age > 3) return;
    const lean = [0.35, -0.4, 0.1][k], r = 24 + 4 * age;
    for (let i = -40; i <= 40; i++) { const a = (i / 40) * 1.25, w = 3.4 * Math.cos(a * 1.25) * (1 - age / 4.5); for (let o = 0; o < w; o++) { const x = (r - o) * Math.sin(a) * 1.25, y = -(r - o) * Math.cos(a) * 0.45 + 6; p.put(R(cx + x), R(CHEST[1] + 4 + y + x * lean), o < 1.4 ? WHITE : e + HOT); } }
  });
  return p.dots();
}

// ---------- phase 4: the Grand Orb ----------

/** What is left of the four elements winds up from round the target into the Grand Orb. half as in windAt. */
export function spiralAt(f: number, bead: boolean, half: number): Dot[] {
  const p = new Plot(), e = el(bead), head = 1.12 * EIO(ramp(f, PIVOT - 1, 111)), tail = 1.12 * EIN(ramp(f, 108, HOLD + 1));
  if (head <= 0 || tail >= 1) return [];
  for (let i = 0; i < 4; i++) for (let k = 0; k <= 200; k++) {
    const s = k / 200, near = head - s, th = TAU * (i / 4 + 1.7 * s) - 0.33 * f, r = 25 * (1 - s) ** 0.7 + 2, w = near < 0.06 ? 2 : near < 0.45 ? 1 : 0;
    if (s > head || s < tail || Math.sin(th) >= 0 !== half > 0) continue;
    const x = R(r * Math.cos(th)), y = R(3 + (HIGH - 3) * s + 0.16 * r * Math.sin(th));
    for (let o = -w; o <= w; o++) p.put(x, y + o, near < 0.06 && !o ? WHITE : e + 4 * i + (half > 0 ? (o ? DARK : MID) : near < 0.2 ? HOT : o ? MID : LIGHT), 1);
    if (hash(k, f, 12 + i) < 0.05) p.put(x + R(7 * (hash(k, f, 13) - 0.5)), y + 3, e + 4 * i + HOT);
  }
  return p.dots();
}
const DROP = [101, 102, 97, 79, 53, 24], SHRUNK = [13, 14, 12, 10, 9, 8];
/** The Grand Orb: its height and radius (0: not there). It swells unsteadily, is pressed together in the hold, and drops into the target with the command. */
export function grandAt(f: number): { y: number; r: number } {
  if (f < ASCEND || f >= DETONATE) return { y: HIGH, r: 0 };
  if (f >= SLASH) return { y: DROP[f - SLASH], r: SHRUNK[f - SLASH] };
  return { y: HIGH, r: f < HOLD ? R(2 + 17 * EOUT(ramp(f, ASCEND, HOLD - 1)) + (f > 109 ? 1.4 * Math.sin(f * 1.9) : 0)) : R(18 - 6 * ramp(f, HOLD, SLASH - 1)) };
}
/** The orb from its middle: four colours that chase each other round a white heart, ragged while it is unsteady; the heart grows and the rim tightens as it is pressed together. The Bead's heart is black. */
export function coreAt(f: number, bead: boolean): Dot[] {
  const { r } = grandAt(f), p = new Plot(), e = el(bead), t = slow(f), wild = 1 - ramp(f, 112, 122), press = ramp(f, HOLD, SLASH), m = r + 7;
  if (!r) return [];
  if (f >= HOLD && f < SLASH) star(p, 0, 0, R(r + 12 + 5 * Math.sin(1.7 * t)), bead ? e + HOT : WHITE, e + RUNE + LIGHT); // blinding
  for (let y = -m; y <= m; y++) for (let x = -m; x <= m; x++) {
    const d = Math.hypot(x, y), th = Math.atan2(y, x), edge = r + wild * (1.5 * Math.sin(4 * th + 0.8 * t) + 1.1 * Math.sin(7 * th - 1.3 * t)) + 0.3, q = d / edge, w = th / TAU * 4 + 1.5 * q - 0.16 * t, c = 4 * (((Math.floor(w) % 4) + 4) % 4), part = w - Math.floor(w), heart = 0.34 + 0.26 * press;
    if (q > 1) { if (d < edge + 2.2) p.put(x, y, e + c + LIGHT, 0.75); else if (d < edge + 4.8 - ((f >> 1) & 1)) p.put(x, y, e + c + MID, 0.4); continue; }
    p.put(x, y, q < heart ? (bead ? BLACK : WHITE) : q < heart + 0.13 ? e + c + HOT : q > 0.9 ? (bead ? e + HOT : WHITE) : e + c + (part < 0.3 ? HOT : part < 0.7 ? LIGHT : MID));
  }
  return p.dots();
}
/** Streaks of the four colours pulled into it from all sides, from its middle, in the hold at a third of the speed. */
export function pullAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), t = slow(f), { r } = grandAt(f);
  if (f < ASCEND + 2 || f > SLASH + 1) return [];
  for (let k = 0; k < 44; k++) {
    const h = (n: number) => hash(k, n, 19), life = 7 + 5 * h(1), run = (t + 20 * h(2)) / life, u = run - Math.floor(run), th = TAU * (k / 44 + 0.13 * hash(k, Math.floor(run), 20)) + 0.5 * u, d = r + 3 + 56 * (1 - EIN(u)), long = 3 + 9 * u;
    if (t - u * life < ASCEND) continue; // not in the middle of its way on the first frame
    for (let n = 0; n < long; n++) { const x = R((d + n) * Math.cos(th)), y = R((d + n) * Math.sin(th)); p.put(x, y, e + 4 * (k % 4) + (n < 2 ? HOT : n < long / 2 ? LIGHT : MID), Math.min(1, 0.25 + 1.5 * u)); if (k % 3 === 0 && n < 4) p.put(x, y + 1, e + 4 * (k % 4) + LIGHT); }
  }
  return p.dots();
}
/** Ring k (0 the lowest) of the three round the Grand Orb: height, half width, how far it has turned (0-1): each against its neighbours. null: not there. */
export function ringAt(k: number, f: number): { y: number; rx: number; spin: number } | null {
  const age = f - HOLD - k, fall = ramp(f, SLASH, 132);
  if (age < 0 || f >= DETONATE) return null;
  return { y: R(grandAt(f).y + (k - 1) * (27 - 6 * ramp(f, HOLD, SLASH)) * (1 - fall)), rx: R([34, 44, 34][k] * ([0.4, 1.12, 1.05][age] ?? 1) * (1 - 0.6 * fall)), spin: (k % 2 ? -1 : 1) * slow(f) * 0.05 };
}
/** The three rings; half as in windAt. */
export function ringsAt(f: number, bead: boolean, half: number): Dot[] {
  const p = new Plot(), e = el(bead);
  for (let k = 0; k < 3; k++) {
    const g = ringAt(k, f);
    if (!g) continue;
    const fresh = f - HOLD - k < 2 || f >= SLASH;
    circle(p, 0, g.y, g.rx, g.rx * 0.27, g.spin, (turn, tone) => { const w = (turn - g.spin) * 4, q = ((Math.floor(w) % 4) + 4) % 4; return [half > 0 ? e + 4 * q + Math.min(DARK, tone + 1) : fresh && tone < MID ? WHITE : e + 4 * q + tone, half > 0 ? 0.8 : 1]; }, half);
  }
  return p.dots();
}

// ---------- phase 5: the pillar ----------

/** Half the width of the pillar on raw frame f, for the light does not stop with the figures. 0: not there. */
export const pillarAt = (f: number) => [9, 18, 24, 25, 24, 25, 19, 11, 6, 3, 1][f - DETONATE] ?? 0;
/** The pillar of light from under the floor up to `top`: a white heart, the four colours in bands on both sides, a violet glow; it ripples upward. Above y = 170, which only an upright screen shows, it has fewer bands (7 runs a row in place of 9). */
export function columnAt(f: number, top: number, bead: boolean): Dot[] {
  const half = pillarAt(f), e = el(bead), out: Dot[] = [];
  if (!half) return out;
  const bands: [number, number, number][] = [[-1.3, e + RUNE + MID, 0.45], [-1, e + ICE + MID, 1], [-0.84, e + ICE + LIGHT, 1], [-0.68, e + WIND + LIGHT, 1], [-0.5, bead ? e + HOT : WHITE, 1], [0.5, e + BOLT + LIGHT, 1], [0.68, e + FIRE + LIGHT, 1], [0.84, e + FIRE + MID, 1], [1, bead ? BLACK : e + BOLT + MID, 0.45], [1.3, -1, 0]];
  const far = bands.filter((_, i) => i !== 2 && i !== 6);
  for (let y = -9; y <= top; y++) {
    const w = half + (half > 4 ? 1.6 * Math.sin(y * 0.19 - 1.3 * f) + 0.9 * Math.sin(y * 0.47 - 2.1 * f) : 0) + half * 0.75 * Math.exp(-Math.max(0, y + 2) / 5) * (y < -2 ? Math.sqrt(Math.max(0, 1 - ((y + 2) / 8) ** 2)) : 1), set = y > 170 ? far : bands;
    for (let i = 0; i < set.length - 1; i++) { const a = R(set[i][0] * w), b = R(set[i + 1][0] * w); if (b > a) out.push({ x: a, y, w: b - a, ink: set[i][1], a: set[i][2] }); }
  }
  return out;
}
/** What moves in and round the pillar, in front of the target: threads of light that race up, a ring that runs up it with every tick, sparks of the four colours, the shock along the floor. */
export function blastAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), age = f - DETONATE, c = clock(f) - DETONATE, half = pillarAt(f);
  if (age < 0) return [];
  if (half > 5) for (let k = 0; k < 18; k++) {
    const h = (n: number) => hash(k, n, 41), x = R(half * 1.15 * (2 * h(1) - 1)), y0 = R(((age * (13 + 8 * h(2)) + 190 * h(3)) % 190) - 10), long = R(8 + 14 * h(4));
    for (let i = 0; i < long; i++) p.put(x, y0 + i, Math.abs(x) < half * 0.5 ? e + 4 * (k % 4) + LIGHT : bead ? e + HOT : WHITE, i < 4 ? 0.5 : 0.9);
  }
  [0, 1, 3, 4, 5].forEach((born, k) => { // rings run up
    const u = (age - born) / 6, rx = half * 1.25 + 8 + 16 * u;
    if (u < 0 || u >= 1 || half < 5) return;
    for (let i = 0; i < R(rx * 4); i++) { const th = -Math.PI * (i / R(rx * 4)), x = R(rx * Math.cos(th)), y = R(6 + 118 * EOUT(u) + rx * 0.24 * Math.sin(th)); if (!thin(x, y, ramp(u, 0.4, 1))) { p.put(x, y, WHITE); p.put(x, y - 1, e + 4 * (k % 4) + LIGHT); p.put(x, y - 2, e + 4 * (k % 4) + MID, 0.8); } }
  });
  const run = age / 9; // the shock along the floor
  if (run < 1) for (const [far, seed] of [[96, 1], [70, 2]]) { const rx = 14 + far * EOUT(run), fat = 1 + 3 * (1 - run); for (let i = 0; i < R(rx * 7); i++) { const th = TAU * (i / R(rx * 7)), x = R(rx * Math.cos(th)), y = R(-6 + rx * 0.13 * Math.sin(th)); if (y > 1 || thin(x, y, ramp(run, 0.5, 1))) continue; const q = 4 * (Math.floor((th / TAU) * 8 + seed) % 4); for (let o = 0; o < fat; o++) p.put(x, y - o, o ? e + q + (o < 2 ? LIGHT : MID) : run < 0.5 ? WHITE : e + q + HOT, 1 - 0.4 * run); } }
  for (let k = 0; k < 46; k++) { // sparks; they stand still in the hit-stop
    const h = (n: number) => hash(k, n, 101), u = (c + 1) / (9 + 5 * h(1)), th = Math.PI * (0.06 + 0.88 * ((k + 0.7 * h(2)) / 46)), d = 14 + (40 + 60 * h(3)) * EOUT(Math.min(1, u)), x = R(d * Math.cos(th)), y = Math.max(-3, R(8 + d * Math.sin(th) - 46 * u * u)), q = e + 4 * (k % 4), size = u < 0.35 ? 3 : u < 0.7 ? 2 : 1;
    if (u >= 1) continue;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) p.put(x + i, y + j, u < 0.3 && !i && !j ? WHITE : q + (u < 0.45 ? HOT : u < 0.75 ? LIGHT : MID));
    if (u < 0.5) for (let n = 3; n < 8; n++) p.put(R((d - n) * Math.cos(th)), R(8 + (d - n) * Math.sin(th) - 46 * u * u), q + LIGHT, 0.7);
  }
  kick(p, f, DETONATE + 1, 0, 14, 60, 2); kick(p, f, FALLEN, 0, 6, 20, 3);
  return p.dots();
}
/** The circles break: pieces of their lines and runes lift off the floor, turn to motes and go out. */
export function motesAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), age = f - RECOVER;
  if (age < 0) return [];
  CIRCLES.forEach(({ x, y, rx, ry }, c) => { for (let k = 0; k < (c === 2 ? 30 : 18); k++) {
    const h = (n: number) => hash(k + 40 * c, n, 113), turn = (k + 0.6 * h(1)) / (c === 2 ? 30 : 18), u = age / (6 + 5 * h(2)), long = R((c === 2 ? 13 : 8) * (1 - u)), q = e + 4 * Math.floor(turn * 4);
    if (u >= 1) continue;
    for (let i = 0; i < Math.max(1, long); i++) { const th = TAU * (turn + i / (rx * 6)), X = R(x + rx * (1 + 0.12 * u) * Math.cos(th) + 5 * (h(3) - 0.5) * age * 0.5), Y = R(y + ry * Math.sin(th) + (10 + 34 * h(4)) * EOUT(u) + i * (h(5) - 0.5) * u * 1.6); p.put(X, Y, age < 1 ? WHITE : q + (u < 0.4 ? HOT : u < 0.75 ? LIGHT : MID), 1 - 0.55 * u); if (long > 4) p.put(X, Y - 1, q + MID, 0.8 - 0.5 * u); }
  } });
  for (let k = 0; k < 54; k++) { // the light of the pillar comes down as motes
    const h = (n: number) => hash(k, n, 127), u = (age - 2 * h(1)) / (7 + 5 * h(2)), x = R(-104 + 150 * h(3) + 3 * Math.sin(age * 0.6 + 6 * h(4))), y = R(2 + 74 * h(5) + (k % 3 ? 9 : -7) * u);
    if (u < 0 || u >= 1 || (h(6) > 0.6 && (age + k) % 3 === 0)) continue;
    const q = e + 4 * (k % 4); p.put(x, y, q + (u < 0.6 ? HOT : LIGHT)); if (h(7) < 0.45 && u < 0.6) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.put(x + i, y + j, q + LIGHT, 0.7);
  }
  return p.dots();
}

/** The crystal's light at the tip of his staff, from tipAt: a glint while he channels, a flash with every flick, four colours when it is high. */
export function gleamAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), i = FLICKS.findIndex(k => f >= k && f < k + 4), n = f >= PLANTED && f < SWEEP ? [7, 9, 8, 6, 5, 4][f - PLANTED] ?? 3 : i >= 0 ? [9, 7, 5, 3][f - FLICKS[i]] : f >= ASCEND && f < SLASH ? 4 + (f >> 1) % 3 : f >= 132 && f < 138 ? [5, 8, 11, 9, 6, 4][f - 132] : 0;
  if (n) star(p, 0, 0, n, bead ? e + HOT : WHITE, e + (i >= 0 ? 4 * i : f < SWEEP ? RUNE : 4 * ((f >> 1) % 4)) + LIGHT);
  return p.dots();
}
/** The call: rings of light that leave his open hand toward the target while he channels, in stage pixels. */
export function callAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead) + RUNE;
  for (const born of [22, 25, 28]) {
    const u = (f - born) / 8, r = 3 + 7 * u, [hx, hy] = handAt(f);
    if (u >= 0 && u < 1) for (let k = 0; k < 40; k++) { const th = TAU * (k / 40), x = R(hx + 5 + 34 * u + r * 0.36 * Math.cos(th)), y = R(hy + r * Math.sin(th)); if (!thin(x, y, ramp(u, 0.4, 1))) p.put(x, y, e + (u < 0.4 ? HOT : LIGHT), 1 - 0.5 * u); }
  }
  return p.dots();
}

// ---------- the backdrop ----------

export const BACK_W = 256, BACK_H = 192;
/** Where the backdrop hangs: its column 128 is stage x = 0 (it repeats every 256), the row GROUND_ROW is the first below y = 0, the lit edge of the floor. */
export const BACK_X = 128, GROUND_ROW = 152;
const STONES: [x: number, w: number, tall: number][] = [[14, 9, 34], [44, 7, 22], [92, 8, 27], [150, 7, 24], [186, 9, 38], [222, 7, 19]]; // of a ring of standing stones far behind; none right behind the target
/** An arcane night: deep indigo above, teal toward the horizon in dithered bands, a dim vault of dotted arcs with stars where they cross, runes that float in the air, far standing stones, and a dark floor with runes cut into it and
 *  a lit edge. First and last row are one colour each. */
export function backdrop(): Ix {
  const px = new Int16Array(BACK_W * BACK_H), sky = [0, 1, 26, 11, 11, 12], floor = [12, 11, 11, 0, 0], tau = TAU / BACK_W, row0 = GROUND_ROW;
  const wave = (x: number, y: number) => Math.sin(2 * tau * x + y * 0.07 + 2) + 0.6 * Math.sin(5 * tau * x - y * 0.11) + 0.4 * Math.sin(11 * tau * x + 1.4); // repeats every 256
  const band = (tones: number[], v: number, x: number, y: number) => { const i = Math.floor(v), k = Math.max(0, (v - i - 0.45) / 0.55) * 16 > BAYER4[((y & 3) << 2) + (x & 3)] + 0.5 ? 1 : 0; return tones[Math.max(0, Math.min(tones.length - 1, i + k))]; };
  const set = (x: number, row: number, c: number) => { px[row * BACK_W + (((x % BACK_W) + BACK_W) % BACK_W)] = c; };
  for (let row = 0; row < BACK_H; row++) for (let x = 0; x < BACK_W; x++) {
    if (row >= row0) { set(x, row, row === row0 ? 14 : band(floor, (row - row0) / 7 + 0.14 * wave(x * 2, row), x, row)); continue; }
    set(x, row, band(sky, (row / row0) ** 1.1 * 5.3 + 0.2 * wave(x, row) * ramp(row, 0, 30), x, row));
    if (row > 3 && row < 110 && hash(x, row, 77) < 0.0045) set(x, row, hash(x, row, 78) < 0.35 ? 35 : 13);
  }
  for (const [cx, r] of [[0, 128], [128, 128], [64, 92], [192, 92], [0, 64], [128, 64]]) for (let k = 0; k <= 90; k++) { // the vault: arcs that spring from the horizon and cross
    const th = (Math.PI * k) / 90, x = R(cx + r * Math.cos(th)), row = R(132 - r * 0.98 * Math.sin(th));
    if (row > 2 && k % 3 !== 2) set(x, row, row < 60 ? 12 : 13);
    if (k % 15 === 0 && row > 4) { for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) set(x + i, row + j, 13); set(x, row, 35); }
  }
  for (const [x, w, tall] of STONES) for (let y = 0; y < tall; y++) for (let i = 0; i < w; i++) { // black against the glow, a rune alight on each
    const lean = R(y * 0.06), top = y > tall - 3 && (i < tall - y - 1 ? false : i > w - 2);
    if (!top) set(x + i + lean, row0 - 1 - y, i === 0 ? 12 : i === w - 1 ? 0 : 1);
    if (y >= tall - 13 && y < tall - 8 && i > 1 && i < 6 && GLYPHS[x % 6][Math.min(2, i >> 1)] >> ((y - tall + 13) >> 1) & 1) set(x + i + lean, row0 - 1 - y, 14);
  }
  for (let k = 0; k < 26; k++) { const h = (n: number) => hash(k, n, 141), x = R(256 * ((k + 0.7 * h(1)) / 26)), row = R(18 + 104 * h(2)), c = h(3) < 0.3 ? 14 : 13; GLYPHS[k % 6].forEach((col, i) => { for (let j = 0; j < 3; j++) if (col >> j & 1) { set(x + i, row + j, c); if (k % 3 === 0) set(x + i, row + j + 3 * (j ? 1 : 0), c); } }); } // floating runes
  for (let x = 0; x < BACK_W; x++) { set(x, row0 + 9, 13); if (x % 4 < 3) set(x, row0 + 17, 12); } // the floor: two cut lines, runes between them, joints running toward the viewer
  for (let k = 0; k < 16; k++) { GLYPHS[(k * 5) % 6].forEach((col, i) => { for (let j = 0; j < 3; j++) if (col >> j & 1) for (const o of [0, 1]) set(16 * k + 5 + 2 * i + o, row0 + 12 + j, 13); }); for (let j = 1; j < 9; j++) if (k % 2) set(16 * k + (((k - 8) * j) >> 3), row0 + j, 0); }
  return { w: BACK_W, h: BACK_H, px: px.map((v, i) => i < BACK_W || i >= BACK_W * (BACK_H - 1) ? 0 : v) };
}

// ---------- the cinematic ----------

function draw(f: number, view: { w: number; h: number }, bead: boolean): StagePiece[] {
  if (f < 0 || f >= END) return [];
  const out: StagePiece[] = [], add = (layer: StageLayer, dots: Dot[], x = 0, y = 0) => { if (dots.length) out.push({ layer, dots, x, y }); }, g = grandAt(f);
  add('back', groundAt(f, bead));
  add('back', windAt(f, bead, 1));
  add('back', spiralAt(f, bead, 1));
  add('back', ringsAt(f, bead, 1));
  add('back', columnAt(f, shotAt(f).y + Math.ceil(view.h / 2) + 10, bead));
  add('mid', orbsAt(f, bead));
  for (let i = 0; i < 4; i++) add('mid', flightAt(i, f, bead));
  add('mid', gatesAt(f, bead));
  add('front', surgeAt(f, bead));
  add('front', callAt(f, bead));
  add('front', fireAt(f, bead));
  add('front', iceAt(f, bead));
  add('front', boltsAt(f, bead));
  add('front', windAt(f, bead, -1));
  add('front', spiralAt(f, bead, -1));
  add('front', pullAt(f, bead), 0, g.y);
  add('front', coreAt(f, bead), 0, g.y);
  add('front', ringsAt(f, bead, -1));
  add('front', blastAt(f, bead));
  add('front', motesAt(f, bead));
  add('front', gleamAt(f, bead), ...tipAt(f));
  return out;
}

const cues: Partial<Record<number, CineSfx>> = {};
HITS.forEach((h, i) => { cues[h.f] = h.heavy || i % 3 === 0 ? 'hit' : 'chain'; }); // the first tick of each orb a hit, the others the chain's ring
for (const f of [PLANTED - 1, ...FLICKS, SLASH]) cues[f] = 'swing';
cues[0] = cues[ASCEND] = 'charge'; cues[DETONATE] = 'sever';

export const elemental: CrushCine = {
  title: 'ELEMENTAL CONVERGENCE', end: END, inks: INKS, hits: HITS, cuts: [HOLD, SLASH],
  captions: [{ f: 0, to: CHANNEL + 10, text: 'Heed the primal call...' }, { f: ASCEND, to: DETONATE, text: 'Finishing Strike! Elemental Convergence!' }],
  banner: { f: HOLD, to: SLASH }, eyes: { f: 104, to: 112 }, cues, // the eyes: while the staff goes up, before there is much of the Grand Orb, which hangs over the band
  clock, leaderAt, victimAt, shotAt, quakeAt, veilAt, draw, backdrop,
};
