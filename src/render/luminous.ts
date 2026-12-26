// Luminous Drift, Ylva's isolated Soul Crush, as pure data and maths (no DOM, no Three): where the two stand on every frame, what the camera frames, and every effect outside her sprite: the wings of light on her back, five glowing
// arrows, the light that gathers at the last arrowhead, the beam it becomes, the burst and its shockwave, the wings falling to white dust. Phases, hits and the hit-stops are luminous-time.ts, her own frames painted/ylva-crush.ts,
// the contract crush-cine.ts. Frames are 1/30 s steps; lengths are whole stage pixels: x right, y up, the ground y = 0, the target's start x = 0. Bound by the Destiny Bead the gold turns violet and the wings violet-black.
import { Dot, Plot } from './arrow';
import type { Actor, CineSfx, CrushCine, Shot, StageLayer, StagePiece, Victim } from './crush-cine';
import { ANIM, EIN, EIO, EOUT, Pt } from './keys';
import { APEX, ASCENT, DESCENT, DISPERSE, DRAW, END, FINAL, HITS, IMPACT, LANDS, PIVOT, RELEASE, SHOTS, TRAVEL, VOLLEY, WINDUP, clock } from './luminous-time';
import { BAYER4, Ix, hash } from './pixel';

const R = (n: number) => Math.round(n) + 0, ramp = (f: number, a: number, b: number) => Math.max(0, Math.min(1, (f - a) / (b - a))), mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** The value of a stepped curve on f: [frame, value] keys, straight lines (or `ease`) between them. */
const curve = (keys: Pt[], f: number, ease = (t: number) => t) => { const i = keys.findIndex(k => k[0] > f), b = keys[i], a = keys[i - 1]; return i < 0 ? keys[keys.length - 1][1] : i === 0 ? b[1] : mix(a[1], b[1], ease((f - a[0]) / (b[0] - a[0]))); };

// ---------- the actors ----------

/** From her soles, x the way she looks (measured on painted/ylva-crush.ts): the string as she lets go of each arrow of the volley; the head of the last one, drawn straight down; the roots of the near and the far wing. */
export const STRINGS: Pt[] = [[5, 6], [4, 6], [3, 7], [2, 7], [1, 7]], TIP: Pt = [3, -7], ROOTS: [Pt, Pt] = [[-5, 14], [0, 15]];
export const TOUCHDOWN = 140; // her soles are on the ground again

// Over the volley her shots go down at 50, 57, 64, 70 and 76 degrees, as her clip aims them: the drift slows as it nears the target.
const X: Pt[] = [[22, -60], [30, -80], [32, -79], [38, -68], [46, -50], [54, -37], [62, -28], [70, -19], [77, -TIP[0]], [112, -TIP[0]], [128, -14], [134, -14], [TOUCHDOWN, -44]];
const Y: Pt[] = [[22, 0], [30, 86], [38, 82], [51, 77], [70, 86], [73, 100], [76, 129], [79, 132], [RELEASE - 1, 132], [109, 137], [128, 136], [134, 136]];
const BEAT = 15; // frames of one wingbeat while she hovers: three of them from 30 to 75
const lift = (c: number) => Math.sin((2 * Math.PI * (c - 30 - 2)) / BEAT) * ramp(c, 30, 34) * (1 - ramp(c, PIVOT - 1, 74)); // up as the wings come down

/** Ylva: on the ground at first, thrown up and back by one beat, a wide arc on the wing with her face to the target, straight above it for the last arrow, down beside it once the wings are gone. */
export function leaderAt(f: number): Actor {
  const c = Math.max(0, Math.min(END - 1, clock(f))), x = curve(X, c, c < 30 ? EOUT : undefined);
  const y = c >= 134 ? 136 * (1 - ramp(c, 134, TOUCHDOWN) ** 1.8) : curve(Y, c, c < 30 ? EOUT : c < 73 && c >= 70 ? EIN : c >= RELEASE && c < 110 ? EOUT : undefined) + 3 * lift(c) + (c > TRAVEL && c < DISPERSE ? Math.sin((c - TRAVEL) * 0.4) : 0);
  return { x: R(x), y: R(y), dir: 1, seen: true };
}

/** The target's chest over its soles: what every arrow aims at. */
export const CHEST: Pt = [0, 13];
const HIT = ANIM.hit[0], DEATH = ANIM.death[0], KO = ANIM.ko[0];
/** The target: pinned where it stands and jolted by every hit; the last one staggers it, and it sinks to its knees or falls. */
export function victimAt(f: number, slain: boolean): Victim {
  const c = Math.max(0, Math.min(END - 1, clock(f))), n = HITS.filter(h => h.f <= c).length, age = n ? c - HITS[n - 1].f : 99, at = (x: number, frame: number): Victim => ({ x: R(x), y: 0, frame, flash: n > 0 && age < (c < IMPACT ? 1 : 2) });
  if (c < IMPACT) return n && age < 30 ? at([2, 1][age] ?? 0, HIT + age) : at(0, ANIM.idle[c % ANIM.idle.length]);
  const x = 6 * EOUT(ramp(c, IMPACT + 1, IMPACT + 9));
  if (!slain) return at(x, c < 134 ? HIT + Math.min(8, 3 + age) : DEATH + Math.min(14, c - 134 + 3));
  return c < 127 ? at(x, HIT + 3 + age) : c < 146 ? at(x, DEATH + Math.min(29, R((c - 125) * 1.45))) : at(x, KO + (c - 146));
}
const chest = (f: number): Pt => { const v = victimAt(f, false); return [v.x + CHEST[0], v.y + CHEST[1]]; };

// ---------- the camera ----------

const SETTLE = 139; // the last cut: down to the ground, where she lands
const TALL = { x: -8, y: 88, w: 120, h: 196 };
export function shotAt(f: number): Shot {
  const l = leaderAt(f);
  if (f < WINDUP) return { x: -60, y: [36, 33, 31][Math.min(2, f >> 2)], ...(f < 4 ? { w: 130, h: 96 } : f < 8 ? { w: 114, h: 86 } : { w: 104, h: 76 }) }; // three steps closer as the wings unfold
  if (f < ASCENT) return { x: -60, y: 31, w: 104, h: 76 };
  if (f < VOLLEY) return { x: l.x, y: R(l.y + 29 - 9 * ramp(f, ASCENT, 30)), w: 130, h: 96 };
  if (f < 74) return { x: -34, y: 66, w: 170, h: 150 };
  if (f < DRAW) return { x: R(mix(-34, -8, EIO(ramp(f, 73, 79)))), y: R(mix(66, 146, EIO(ramp(f, 73, 79)))), w: 170, h: 130 };
  if (f < RELEASE) return { x: l.x + 2, y: l.y + 9, ...(f < 96 ? { w: 84, h: 60 } : { w: 70, h: 50 }) };
  if (f < TRAVEL) return TALL;
  if (f < IMPACT) return { x: 0, y: Math.max(28, headAt(f) + 8), w: 90, h: 76 };
  return f < SETTLE ? TALL : { x: -22, y: 40, w: 150, h: 110 };
}
const QUAKES: [number, number[]][] = [[ASCENT, [2, 2, 1]], ...HITS.slice(0, -1).map((h): [number, number[]] => [h.f, LANDS.includes(h.f) ? [2, 1] : [1]]), [RELEASE, [4, 3, 2, 1]], [IMPACT, [9, 8, 7, 6, 5, 4, 3, 2, 1]], [TOUCHDOWN, [2, 1]]];
/** px of screen shake; the last impact the hardest, none while she draws. */
export const quakeAt = (f: number) => Math.max(0, ...QUAKES.map(([at, q]) => q[f - at] ?? 0));
/** White on two frames only, as the last arrow lands; black: in from the dark at the start, out at the end. */
export const veilAt = (f: number) => ({ white: f === IMPACT ? 0.6 : f === IMPACT + 1 ? 0.3 : 0, black: [0.7, 0.35][f] ?? (f >= END ? 1 : [0.35, 0.7, 1][f - END + 3] ?? 0) });

// ---------- colours ----------

/** Twice, from hot to dark: the light (white-gold; the first four are arrow.ts's), then the feathers (lit, plain, shade, rim, outline). First as they are, then the Bead's violet-black. At last what never changes: the dusk, three dusts. */
export const INKS = ['#ffffff', '#fff3c4', '#ffd75e', '#e08a28', '#8f4c18', '#ffffff', '#fdf3dc', '#d9b877', '#f0c25c', '#7a5230', '#f8eaff', '#dcaeff', '#a35cf2', '#5f2aac', '#1c0b30', '#7d59ab', '#4a3170', '#2b1a44', '#c684ff', '#12081e', '#3a2440', '#fff8ea', '#dcc8a4', '#a88e70'];
export const BEAD = 10; // the first ink of the Bead's half
const HOT = 0, PALE = 1, GOLD = 2, AMBER = 3, LIT = 5, PLAIN = 6, SHADE = 7, RIM = 8, LINE = 9, DUSK = 20, DUST = 21;
const el = (bead: boolean) => (bead ? BEAD : 0), thin = (x: number, y: number, u: number) => BAYER4[((y & 3) << 2) + (x & 3)] < u * 16;

// ---------- brushes ----------

/** A star of light: four long rays, a small round heart. */
function star(p: Plot, x: number, y: number, ray: number, core: number, rim: number) {
  for (let j = -ray; j <= ray; j++) for (let i = -ray; i <= ray; i++) {
    const a = Math.abs(i), b = Math.abs(j), long = Math.min(a, b) <= (1 - Math.max(a, b) / (ray + 0.5)) * 1.9, round = Math.hypot(i, j) <= ray * 0.36;
    if (round || long) p.put(x + i, y + j, Math.max(a, b) > ray * 0.62 ? rim : core);
  }
}
/** A ring of light round (0, 0), `fat` px thick inward from radius r, white-hot at its edge; u runs 0-1 over its life and thins it; nothing under y = low. */
function ring(p: Plot, r: number, fat: number, u: number, e: number, low = -999) {
  const m = Math.ceil(r);
  for (let y = Math.max(low, -m); y <= m; y++) for (let x = -m; x <= m; x++) {
    const d = r - Math.hypot(x, y);
    if (d >= 0 && d < fat && !thin(x, y, ramp(u, 0.45, 1) * 0.8)) p.put(x, y, e + (d < 1 ? (u < 0.6 ? AMBER : GOLD) : d < 1 + fat * 0.45 ? (u < 0.6 ? HOT : PALE) : GOLD), u < 0.5 ? 0.95 : 0.7);
  }
}
/** Dust off the ground from (x, 0) on frame `born`: n balls lit from above, rolling out low to both sides and thinning. */
function kick(p: Plot, f: number, born: number, x: number, n: number, far: number, seed: number) {
  for (let k = 0; k < n; k++) {
    const h = (i: number) => hash(seed * 32 + k, i, 97), u = (f - born) / (8 + Math.floor(5 * h(1))), cx = x + (k % 2 ? 1 : -1) * far * (0.25 + 0.75 * h(2)) * EOUT(Math.max(0, u)), cy = 1 + (3 + 5 * h(3)) * EOUT(Math.max(0, u)), r = (1.6 + 2.2 * h(4)) * (0.6 + 0.7 * u), m = Math.ceil(r);
    if (u < 0 || u >= 1) continue;
    for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const d = Math.hypot(i, j) / r, a = R(cx) + i, b = R(cy) + j; if (d <= 1 && b >= -3 && !thin(a, b, ramp(u, 0.35, 1) * (0.5 + d * 0.8))) p.put(a, b, DUST + (j > r * 0.35 ? 0 : j > -r * 0.35 ? 1 : 2), u < 0.5 ? 0.9 : 0.7); }
  }
}

// ---------- the wings ----------

/** open: 0 folded on her back, 1 the full span; up: 1 raised high, 0 level, -1 beaten down; flex: how far the feathers' tips lag behind the beat. */
export interface Pose { open: number; up: number; flex: number }
const UP: Pt[] = [[0, 0.1], [12, 0.45], [13, 0.4], [19, 1.1], [22, 1.15], [27, -1], [30, -0.65]];
const upAt = (c: number) => c <= 30 ? curve(UP, c, c > 22 && c < 27 ? EIN : EIO) : c < APEX ? 0.05 - 0.7 * Math.cos((2 * Math.PI * (c - 30)) / BEAT) : c < RELEASE ? mix(-0.65, 0.5, EOUT(ramp(c, 75, 78))) : 0.5 + ([0.2, 0.3, 0.24, 0.15, 0.07][c - RELEASE] ?? 0) + (c > TRAVEL ? 0.1 * Math.sin((Math.min(c, DISPERSE - 1) - TRAVEL) * 0.4) : 0);
/** null: no wings: folded out of sight on frame 0, dust from 137 on. */
export function wingsAt(f: number): Pose | null {
  const c = clock(f);
  return c <= 0 || c >= DESCENT ? null : { open: EOUT(ramp(c, 0, 11)), up: upAt(c), flex: Math.max(-0.35, Math.min(0.5, 1.3 * (upAt(c - 1) - upAt(c)))) };
}
const PRIMARY = [24, 28, 30, 29, 27, 25, 23], SECOND = [21.5, 20.5, 19.5, 18, 16.5], THIRD = [14, 11.5, 9];
/** One wing from its root (0, 0), spread to +x; wide < 1: foreshortened. An arm of three bones, a fan of long feathers from the hand, shorter ones along the arm, a row of coverts over their roots. */
function wing({ open: o, up, flex }: Pose, wide: number): Plot {
  const p = new Plot(), a1 = 0.7 + 0.45 * up, a2 = 0.15 + 0.75 * up, go = ([x, y]: Pt, a: number, len: number): Pt => [x + len * Math.cos(a), y + len * Math.sin(a)], on = (a: Pt, b: Pt, t: number): Pt => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
  const root: Pt = [0, 0], elbow = go(root, mix(1.7, a1, o), mix(5, 9, o)), wrist = go(elbow, mix(-0.9, a2, o), mix(6, 12, o)), end = go(wrist, mix(-1.5, a2 - 0.2, o), mix(2, 5, o));
  const feathers: { at: Pt; a: number; len: number; w: number }[] = [];
  const add = (lens: number[], from: Pt, to: Pt, a: number, b: number, w: number) => lens.forEach((len, i) => { const t = i / (lens.length - 1); feathers.push({ at: on(from, to, t), a: mix(-1.55 + 0.1 * t, mix(a, b, t), o), len: len * mix(0.45, 1, o), w }); });
  add(PRIMARY, end, wrist, a2 + 0.55 + flex, a2 - 0.85 + 0.6 * flex, 2.3);
  add(SECOND, wrist, elbow, a2 - 1.05 + 0.5 * flex, a1 - 2 + 0.2 * flex, 2.3);
  add(THIRD, elbow, root, a1 - 2.1, a1 - 2.4, 2.1);
  const feather = ({ at: [ax, ay], a, len, w }: typeof feathers[0], covert: boolean) => {
    const c = Math.cos(a), s = Math.sin(a), tip = go([ax, ay], a, len), m = w + 1;
    for (let y = Math.floor(Math.min(ay, tip[1]) - m); y <= Math.max(ay, tip[1]) + m; y++) for (let x = Math.max(-3, Math.floor((Math.min(ax, tip[0]) - m) * wide)); x <= (Math.max(ax, tip[0]) + m) * wide; x++) {
      const X = x / wide - ax, u = X * c + (y - ay) * s, v = (y - ay) * c - X * s, half = w * Math.min(1, (len - u) / 9 + 0.25);
      if (u < -1 || u > len || Math.abs(v) > half) continue;
      p.put(x, y, covert ? (u > len - 1.8 ? SHADE : LIT) : v < 0.6 - half ? SHADE : u > len - 5 ? RIM : v > half * 0.35 ? LIT : PLAIN);
    }
  };
  for (const q of feathers) feather(q, false);
  for (const q of feathers) feather({ ...q, len: q.len * 0.36, w: q.w * 0.95 }, true);
  for (const [a, b, r] of [[root, elbow, 1.9], [elbow, wrist, 1.7], [wrist, end, 1.3]] as const) for (let t = 0; t <= 1; t += 0.04) { const [x, y] = on(a, b, t); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.hypot(i, j) <= r) p.put(R(x * wide) + i, R(y) + j, j > r - 1.6 ? LIT : PLAIN); }
  return p;
}
/** Both wings, from her soles, as she faces right: every pixel once, the far wing behind the near one. */
function pair(pose: Pose): Plot {
  const p = new Plot();
  for (const near of [0, 1]) {
    const [rx, ry] = ROOTS[1 - near], w = wing(pose, near ? 1 : 0.8).ring(LINE, 1);
    w.each((x, y, ink) => p.put(rx + (near ? -x : x), ry + y, ink));
  }
  return p;
}
const cast = (p: Plot, dir: number, bead: boolean) => { const q = new Plot(); p.each((x, y, ink, a) => q.put(dir * x, y, el(bead) + ink, a)); return q; };
/** The whole wings on frame f from her soles, in a breath of glow; from 129 on only what has not crumbled yet. */
export function wingDots(f: number, bead: boolean, dir: 1 | -1 = 1): Dot[] {
  const pose = wingsAt(f);
  if (!pose) return [];
  if (f < DISPERSE) return cast(pair(pose), dir, bead).ring(el(bead) + GOLD, clock(f) % 4 < 2 ? 0.35 : 0.5).dots();
  const p = new Plot();
  crumbs().forEach(g => { if (f < g.go) p.put(g.x, g.y, f >= g.go - 2 ? LIT : g.ink); });
  return cast(p, dir, bead).dots();
}
/** Every pixel of the wings as they stop, and the frame it comes loose: the tips first, the roots last (136 at most), in ragged clumps. */
interface Crumb { x: number; y: number; ink: number; go: number; i: number }
let loose: Crumb[] | undefined;
function crumbs(): Crumb[] {
  if (loose) return loose;
  const out: Crumb[] = [];
  let i = 0;
  pair(wingsAt(DISPERSE - 1)!).each((x, y, ink) => { const far = Math.min(1, Math.hypot(x + 2, y - 14) / 50); out.push({ x, y, ink, i: i++, go: DISPERSE + Math.max(0, Math.min(7, R(6.2 * (1 - far) + 3.2 * hash(x >> 2, y >> 2, 61) - 1))) }); });
  return (loose = out);
}
/** White dust, in stage coordinates: the wings' crumbs drift up and out and fade, the wind of her fall draws a trail of them down after her, the rest snows down where she lands. Only 129 to 149. */
export function dustAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), l = leaderAt(DISPERSE), e = el(bead);
  if (f < DISPERSE || f >= END) return [];
  const fleck = (x: number, y: number, u: number, big: boolean, warm: boolean) => { const ink = bead ? e + (u < 0.4 ? PALE : GOLD) : u < 0.7 && !warm ? HOT : warm ? GOLD : PALE, a = u < 0.4 ? 1 : u < 0.7 ? 0.8 : 0.5; p.put(x, y, ink, a); if (big && u < 0.6) { p.put(x + 1, y, ink, a); p.put(x, y - 1, e + PALE, a); p.put(x + 1, y - 1, e + PALE, a); } };
  for (const g of crumbs()) {
    const h = (n: number) => hash(g.i, n, 83), t = f - g.go, life = 9 + Math.floor(12 * h(1));
    if (t < 0 || t >= life || (t > 0 && h(2) < 0.72)) continue;
    const out = Math.sign(g.x + 2);
    fleck(l.x + g.x + R(out * t * (0.3 + 2.1 * h(3)) + 1.8 * Math.sin(t * 0.45 + 6 * h(4))), l.y + g.y + R(t * (2 * h(5) - 0.6)), t / life, h(6) < 0.3, h(7) < 0.25);
  }
  for (let k = 0; k < 170; k++) {
    const h = (n: number) => hash(k, n, 89), born = DESCENT - 1 + 7 * Math.sqrt(h(1)), t = f - born, life = 6 + 7 * h(2);
    if (t < 0 || t >= life) continue;
    const from = leaderAt(Math.floor(born)), side = h(3) * 2 - 1;
    fleck(from.x + R(side * (9 + 1.6 * t) + 1.5 * Math.sin(t * 0.5 + 6 * h(4))), Math.max(0, from.y + R(6 + 34 * h(5) - 0.5 * t)), t / life, h(6) < 0.45, h(7) < 0.4);
  }
  for (let k = 0; k < 110; k++) { // and the rest of the cloud snows down round her
    const h = (n: number) => hash(k, n, 107), born = DESCENT + 4 * h(1), t = f - born, life = 7 + 6 * h(2);
    if (t >= 0 && t < life) fleck(R(-46 + 120 * (h(3) - 0.5) + 2 * Math.sin(t * 0.4 + 6 * h(4))), R(34 + 76 * h(5) - (0.8 + 1.2 * h(8)) * t), t / life, h(6) < 0.45, h(7) < 0.3);
  }
  return p.dots();
}
/** The wind of a beat: thin arcs pressed down under the wings as they strike (23 on, and softly on every beat of the hover), from her soles. */
export function gustAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), c = clock(f), e = el(bead), strong = c >= ASCENT + 1 && c < ASCENT + 7, t = strong ? c - ASCENT - 1 : c > 30 && c < APEX ? (c - 30 + 4) % BEAT : 99, u = t / 6;
  if (u >= 1) return [];
  for (const s of [-1, 1]) for (let k = 0; k < (strong ? 3 : 2); k++) for (let i = -8; i <= 8; i++) {
    if (Math.abs(i) > 9 - 5 * u) continue;
    p.put(-2 + s * (20 + 9 * k) + i, R(4 - 9 * k * 0.4 - (strong ? 22 : 13) * EOUT(u) + i * i * 0.05), e + (k ? PALE : HOT), (strong ? 0.8 : 0.55) * (1 - 0.6 * u));
  }
  return p.dots();
}

// ---------- the volley ----------

/** Where arrow i leaves the bow and where it goes in, stage px. */
export const flightOf = (i: number): { from: Pt; to: Pt } => { const l = leaderAt(SHOTS[i]); return { from: [l.x + l.dir * STRINGS[i][0], l.y + STRINGS[i][1]], to: chest(LANDS[i]) }; };
const SHAFT = 17, TAIL = 4; // the arrow's length; frames until its trail is gone
/** How far (px) the point of arrow i is on its way on frame f, of d in all: from the string to the target exactly from SHOTS[i] to LANDS[i]. */
export const reachAt = (i: number, f: number) => { const { from, to } = flightOf(i), d = Math.hypot(to[0] - from[0], to[1] - from[1]); return { d, at: mix(SHAFT, d, ramp(clock(f), SHOTS[i], LANDS[i])) }; };
/** An arrow of light with its point at (x, y), flying along (c, s): a white shaft in a rim of gold, a broad bright head, three feathers' width at the nock. */
function dart(p: Plot, x: number, y: number, c: number, s: number, e: number, len = SHAFT, off = 0, a = 1) {
  const b = new Plot(), m = len + 5;
  for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) {
    const X = R(x) + i, Y = R(y) + j, u = off - (X - x) * c - (Y - y) * s, v = Math.abs((Y - y) * c - (X - x) * s); // u: back from the point
    if (u < -0.4 + off || u > len) continue;
    if (v <= (u < 6 ? 0.4 + u * 0.55 : u > len - 4 ? 1.7 : 0.75)) b.put(X, Y, e + (u < 6 && v > 1.5 ? PALE : u > len - 4 && v > 0.8 ? PALE : HOT), a);
  }
  b.ring(e + GOLD, a).ring(e + AMBER, 0.75 * a).each((X, Y, ink, al) => p.put(X, Y, ink, al));
}
/** Arrow i on its way and the light it leaves behind, in stage coordinates: loosed on SHOTS[i], in the target on LANDS[i]. */
export function shotDots(i: number, f: number, bead: boolean): Dot[] {
  const { from, to } = flightOf(i), e = el(bead), p = new Plot(), t = clock(f) - SHOTS[i], { d, at } = reachAt(i, f), c = (to[0] - from[0]) / d, s = (to[1] - from[1]) / d;
  if (t < 0 || t >= LANDS[i] - SHOTS[i] + TAIL) return [];
  for (let u = 0; u < Math.min(d - 6, at - 8); u += 0.8) { // the trail: the way it came, thinning from its beginning
    let age = 0;
    while (age < t && reachAt(i, clock(f) - age - 1).at - SHAFT > u) age++;
    age += Math.max(0, clock(f) - LANDS[i]);
    if (age >= TAIL) continue;
    const x = R(from[0] + c * u), y = R(from[1] + s * u), a = 1 - age / TAIL;
    if (age < 2) for (const [m, n] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!p.has(x + m, y + n)) p.put(x + m, y + n, e + (age ? GOLD : AMBER), 0.7 * a);
    p.put(x, y, e + (age < 2 ? HOT : PALE), a);
  }
  if (clock(f) < LANDS[i]) dart(p, from[0] + c * at, from[1] + s * at, c, s, e);
  if (t < 3) star(p, from[0], from[1], 5 - 2 * t, e + HOT, e + GOLD); // the string sings
  return p.dots();
}
/** Arrow i stands in the target, from its chest, for a few frames after it went in, trembling, then goes out like a candle. */
export function stuckAt(i: number, f: number, bead: boolean): Dot[] {
  const t = clock(f) - LANDS[i], { from, to } = flightOf(i), d = Math.hypot(from[0] - to[0], from[1] - to[1]), turn = [0.1, -0.1, 0.06, -0.04][t] ?? 0, a = Math.atan2(to[1] - from[1], to[0] - from[0]) + turn, p = new Plot();
  if (t < 0 || t > 5 || !d) return [];
  dart(p, 0, 0, Math.cos(a), Math.sin(a), el(bead), SHAFT, 6, t > 3 ? 0.55 : 1); // its head is in the flesh
  return p.dots();
}
/** Hit i of the volley where it struck, from the target's chest: a star, a ring that runs out, splinters of light. */
export function pinAt(i: number, f: number, bead: boolean): Dot[] {
  const age = clock(f) - HITS[i].f, p = new Plot(), e = el(bead), first = LANDS.includes(HITS[i].f), u = age / 7;
  if (age < 0 || age >= 7) return [];
  if (first && age < 5) ring(p, 7 + 14 * EOUT(age / 5), 3 - 0.5 * age, age / 5, e, -CHEST[1] - 2);
  for (let k = 0; k < 10; k++) {
    const h = (n: number) => hash(i * 16 + k, n, 43), th = 2 * Math.PI * ((k + 0.8 * h(1)) / 10), d = 4 + 20 * (0.4 + 0.6 * h(2)) * EOUT(ramp(age + 1, 0, 7));
    for (let n = 0; n < Math.max(1, 4 - age); n++) { const y = R((d - n) * Math.sin(th) - 8 * u * u); if (y > -CHEST[1] - 2) p.put(R((d - n) * Math.cos(th)), y, e + (n ? AMBER : u < 0.5 ? HOT : GOLD)); }
  }
  if (age < 3) star(p, 0, 0, (first ? 10 : 7) - 3 * age, e + HOT, e + GOLD);
  return p.dots();
}

// ---------- the last arrow ----------

/** Her draw runs in slow motion: everything that gathers lives at a third of the speed from 86 on. */
const slow = (f: number) => (f - DRAW) / 3;
/** How dark the sky is: she draws the light out of it, and the impact gives it back. */
export const duskAt = (f: number) => f < DRAW || f >= IMPACT ? 0 : 0.5 * EOUT(ramp(f, DRAW - 1, DRAW + 8));
const NOCK = 93; // the arrow is on the string: until then only the motes come
/** The light at the arrowhead while she draws, from its point: motes that spiral into it, a glow that swells, a star at full draw. */
export function chargeAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), t = slow(f), full = ramp(f, NOCK, RELEASE - 3), beat = 0.5 + 0.5 * Math.sin(t * 3.2);
  if (f < DRAW || f >= RELEASE) return [];
  const r = 4 + 9 * full + beat, core = 1 + 2.4 * full;
  if (f >= NOCK) for (let y = -14; y <= 14; y++) for (let x = -14; x <= 14; x++) { const d = Math.hypot(x, y); if (d <= r && (d < core + 1.5 || !thin(x, y, ramp(d, core, r) * 0.95))) p.put(x, y, e + (d < core ? HOT : d < core + 1.5 ? PALE : d < r * 0.62 ? GOLD : AMBER), d < core + 1.5 ? 1 : d < r * 0.62 ? 0.7 : 0.45); }
  for (let k = 0; k < 26; k++) { // motes, each with its tail
    const h = (n: number) => hash(k, n, 67), life = 2.4 + 1.6 * h(1), u = ((t + 9 * h(2)) % life) / life, far = 17 + 16 * h(3);
    if (t < u * life) continue; // none that would have come before the draw
    for (let n = 0; n < 4; n++) { const v = u - n * 0.05; if (v < 0) break; const d = far * (1 - EIN(v)) + core, th = 2 * Math.PI * h(4) + 2.8 * v; p.put(R(d * Math.cos(th)), R(d * Math.sin(th)), e + (n === 0 ? HOT : n < 2 ? PALE : GOLD), 1 - 0.22 * n); }
  }
  if (full > 0.35) star(p, 0, 0, R(3 + 7 * ramp(full, 0.35, 1) + beat), e + HOT, e + PALE);
  return p.dots();
}
const DROP: Pt[] = [[RELEASE - 1, 0], [RELEASE, 0.1], [107, 0.19], [109, 0.29], [TRAVEL, 0.42], [IMPACT, 1]];
/** The point of the last arrow, y in stage px: it leaves the bow on 106 and is in the target's chest exactly on 123. Straight down over the target. */
export const headAt = (f: number) => R(mix(leaderAt(RELEASE - 1).y + TIP[1], CHEST[1], curve(DROP, Math.min(IMPACT, f))));
/** The last arrow as a beam from the bow down to its point, in stage coordinates: white core, gold about it, two strands of light winding round it; it thins from above, and once it is in, all of it goes out. */
export function beamAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), over = f - IMPACT, x0 = CHEST[0], head = headAt(f), top = leaderAt(RELEASE - 1).y + 1;
  if (f < FINAL.from || over > 5) return [];
  for (let y = head; y <= top; y++) {
    let age = 0; // frames since the point passed here
    while (age < 20 && f - age > RELEASE && headAt(f - age - 1) <= y) age++;
    const k = (over < 0 ? Math.max(0.12, 1 - age / 15) : Math.max(0, 1 - over / 5.5) * 1.3) * (0.85 + 0.3 * hash(y >> 2, f, 7)) * Math.min(1, (top - y + 3) / 16), glow = R(8 * k), gold = R(4.6 * k), core = R(2.2 * k);
    if (over >= 0 && k < 0.1) continue;
    for (let x = -glow; x <= glow; x++) { const d = Math.abs(x); if (d > gold && thin(x, y + 2 * f, 0.4)) continue; p.put(x0 + x, y, e + (d <= core ? HOT : d <= gold ? (d === core + 1 ? PALE : GOLD) : AMBER), d <= core ? 1 : d <= gold ? 0.9 : 0.5); }
    if (over < 0) for (const s of [0, Math.PI]) { const x = R((5 + 4 * k) * Math.sin(y * 0.24 + f * 0.9 + s)); p.put(x0 + x, y, e + PALE, Math.min(1, 0.35 + 0.6 * k)); }
  }
  if (over >= 0) return p.dots();
  const arrow = new Plot(); // the arrowhead, and the air it splits
  for (let j = 0; j < 18; j++) { const w = j < 8 ? j * 0.8 : j < 10 ? 2.5 : 1.4; for (let i = -Math.floor(w); i <= w; i++) arrow.put(x0 + i, head + j, e + (Math.abs(i) > w - 1 && j < 10 ? PALE : HOT)); }
  arrow.ring(e + GOLD, 1).ring(e + AMBER, 0.8);
  for (let s = 0; s < 22; s++) for (const side of [-1, 1]) for (let i = 0; i < 2; i++) if (hash(s >> 1, f, 19 + side) > 0.2) p.put(x0 + side * (4 + R(s * 0.62) + i), head - 4 + s, e + (s < 8 ? HOT : s < 15 ? PALE : GOLD), 0.95 - s * 0.03);
  arrow.each((x, y, ink, a) => p.put(x, y, ink, a));
  return p.dots();
}
/** The air rushing up past the arrow while the camera falls with it, in stage coordinates. */
export function rushAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), mid = shotAt(f).y;
  if (f < TRAVEL || f >= IMPACT) return [];
  for (let k = 0; k < 30; k++) {
    const h = (n: number) => hash(k, n, 11), x = R((k % 2 ? 1 : -1) * (12 + 62 * h(1))), long = R(16 + 26 * h(2)), y = mid - 90 + R(((f - TRAVEL) * (30 + 14 * h(3)) + 180 * h(4)) % 180);
    for (let i = 0; i < long; i++) if (y - i > 1) p.put(x, y - i, e + (h(5) < 0.4 ? HOT : h(5) < 0.7 ? PALE : GOLD), i < long * 0.35 ? 0.75 : i < long * 0.7 ? 0.5 : 0.25);
  }
  return p.dots();
}
/** The last arrow is in: a white-gold star, two shockwave rings, rays, the shock along the floor, from the target's chest. age: raw frames after 123, for nothing of it stops. */
export function blastAt(age: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), low = -CHEST[1] - 2;
  if (age < 0 || age > 11) return [];
  for (const [late, far, fat] of [[2, 52, 4], [0, 92, 8]]) { const u = (age - late) / 9; if (u >= 0 && u < 1) ring(p, 10 + far * EOUT(u), fat * (1 - u) + 1, u, e, low); }
  if (age < 8) for (let k = 0; k < 18; k++) { // rays
    const th = (2 * Math.PI * (k + 0.5 * hash(k, 1, 13))) / 18, a = 12 + 7 * age, b = a + (22 + 14 * hash(k, 2, 13)) * (1 - age / 8);
    for (let d = a; d < b; d += 0.8) { const x = R(d * Math.cos(th)), y = R(d * Math.sin(th)); if (y < low) continue; p.put(x, y, e + (d < a + 9 ? HOT : GOLD)); if (age < 4) p.put(x + 1, y, e + (d < a + 9 ? PALE : AMBER)); }
  }
  if (age < 6) { // the heart of it
    const r = [13, 19, 21, 17, 11, 5][age];
    for (let y = Math.max(low, -r); y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.hypot(x, y) / (r + 0.3) + 0.09 * Math.sin(7 * Math.atan2(y, x) + age); if (d <= 1 && !(age > 2 && thin(x, y, 0.35 * d * (age - 2)))) p.put(x, y, e + (d < 0.55 ? HOT : d < 0.75 ? PALE : d < 0.9 ? GOLD : AMBER)); }
    const ray = [30, 40, 36, 26, 16, 8][age];
    for (let i = -ray; i <= ray; i++) for (let j = -2; j <= 2; j++) if (Math.abs(j) <= 2.4 * (1 - Math.abs(i) / ray)) { p.put(i, j, e + (Math.abs(i) > ray * 0.7 ? PALE : HOT)); if (i > low) p.put(j, i, e + (Math.abs(i) > ray * 0.7 ? PALE : HOT)); }
  }
  for (let s = -1; s <= 1; s += 2) for (let i = 0; i < R(26 * (1 - age / 12)); i++) for (let j = 0; j < 2; j++) p.put(s * R(14 + 90 * EOUT(age / 12) - i), -CHEST[1] + j, e + (i < 8 ? HOT : j ? PALE : GOLD), 0.9);
  return p.dots();
}
/** Sparks the blast leaves behind, 124 to 137, in stage coordinates: thrown up, falling, dying where they land. */
export function embersAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), e = el(bead), t = f - IMPACT;
  if (t < 1 || t > 14) return [];
  for (let k = 0; k < 60; k++) {
    const h = (n: number) => hash(k, n, 101), life = 8 + 8 * h(1), u = t / life, th = Math.PI * (0.04 + 0.92 * h(2)), v = 4 + 7 * h(3), wide = k % 3 === 0 && u < 0.6;
    if (u >= 1) continue;
    const at = (t: number): Pt => { const drag = (1 - 0.86 ** t) / 0.14; return [v * Math.cos(th) * drag, Math.max(0, CHEST[1] + v * Math.sin(th) * drag - 0.24 * t * t)]; }, a = at(t), b = at(Math.max(0, t - 1.3 + u)), n = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1])));
    for (let i = n; i >= 0; i--) { const x = R(mix(a[0], b[0], i / n)), y = R(mix(a[1], b[1], i / n)), ink = e + (i > n * 0.6 ? AMBER : i > n * 0.25 || u > 0.7 ? GOLD : u < 0.45 ? HOT : PALE); p.put(x, y, ink); if (wide) p.put(x + 1, y, ink); }
  }
  return p.dots();
}

// ---------- the backdrop ----------

export const BACK_W = 256, BACK_H = 192;
/** Where the backdrop hangs: its column 128 is stage x = 0 (it repeats every 256), the row GROUND_ROW is the first below y = 0, the lit edge of the floor. */
export const BACK_X = 128, GROUND_ROW = 152;
/** The low sun: middle in stage px, radius. */
export const SUN = { x: 54, y: 26, r: 15 };
/** The banks of cloud: height, half length, thickness, middle column, colour, colour of the lit underside. */
const CLOUDS: [number, number, number, number, number, number][] = [[112, 46, 9, 40, 36, 6], [103, 30, 6, 92, 36, 6], [118, 38, 8, 190, 36, 6], [84, 54, 10, 150, 6, 7], [70, 40, 7, 222, 6, 7], [60, 34, 6, 20, 7, 22], [46, 50, 7, 96, 7, 22], [38, 30, 5, 210, 7, 22]];
/** Dawn: a clear steel-blue height that pales in dithered bands to cream and gold over the horizon, long clouds lit from below, a low white sun in its halo, a pale floor with a lit edge. First and last row are one colour each. */
export function backdrop(): Ix {
  const px = new Int16Array(BACK_W * BACK_H), sky = [10, 10, 36, 36, 6, 15, 6], floor = [6, 5, 5, 4, 4], tau = (2 * Math.PI) / BACK_W;
  const wave = (x: number, y: number) => Math.sin(2 * tau * x + y * 0.09) + 0.6 * Math.sin(5 * tau * x - y * 0.13 + 1) + 0.4 * Math.sin(9 * tau * x + 2.4); // repeats every 256
  const band = (tones: number[], v: number, x: number, y: number) => { const i = Math.floor(v), k = Math.max(0, (v - i - 0.45) / 0.55) * 16 > BAYER4[((y & 3) << 2) + (x & 3)] + 0.5 ? 1 : 0; return tones[Math.max(0, Math.min(tones.length - 1, i + k))]; };
  for (let row = 0; row < BACK_H; row++) for (let x = 0; x < BACK_W; x++) {
    const X = x - BACK_X, y = GROUND_ROW - 1 - row; // stage px
    let c: number;
    if (row >= GROUND_ROW) c = row === GROUND_ROW ? 7 : band(floor, (row - GROUND_ROW) / 9 + 0.12 * wave(x * 2, row), x, row);
    else {
      c = band(sky, (row / GROUND_ROW) ** 1.15 * 6 + 0.14 * wave(x, row) * ramp(row, 0, 30), x, row);
      const far = Math.min(Math.abs(X - SUN.x), BACK_W - Math.abs(X - SUN.x)), d = Math.hypot(far, y - SUN.y);
      if (d < SUN.r * 5) { const glow = 1 - (d - SUN.r) / (SUN.r * 4), dot = BAYER4[((row & 3) << 2) + (x & 3)]; c = (1.55 - d / (1.6 * SUN.r)) * 17 > dot && d < SUN.r * 3 ? 7 : glow * 17 > dot ? 6 : c; }
      for (const [at, long, fat, phase, tone, lit] of CLOUDS) { // long banks: a flat lit belly, a ragged top
        const w = ((((x - phase) % BACK_W) + BACK_W * 1.5) % BACK_W) - BACK_W / 2, u = Math.abs(w) / long, up = y - at, puff = Math.abs(Math.sin(w * 0.13 + phase)) * 0.55 + Math.abs(Math.sin(w * 0.31 + 2 * phase)) * 0.2 + 0.25, top = fat * Math.sqrt(1 - Math.min(1, u * u)) * puff, low = -2.4 * (1 - u) * (0.6 + 0.4 * Math.sin(w * 0.2 + phase));
        if (u < 1 && up >= low && up <= top) c = up < low + 1 ? (thin(x, row, 1.4 * (1 - u)) ? lit : c) : u > 0.7 && !thin(x, row, 3.2 * (1 - u)) ? c : tone;
      }
      if (d <= SUN.r) c = 7;
    }
    px[row * BACK_W + x] = c;
  }
  return { w: BACK_W, h: BACK_H, px: px.map((v, i) => i < BACK_W ? 10 : i >= BACK_W * (BACK_H - 1) ? 4 : v) };
}

// ---------- the cinematic ----------

function draw(f: number, view: { w: number; h: number }, bead: boolean): StagePiece[] {
  if (f < 0 || f >= END) return [];
  const l = leaderAt(f), s = shotAt(f), dusk = duskAt(f), out: StagePiece[] = [], add = (layer: StageLayer, dots: Dot[], x = 0, y = 0) => { if (dots.length) out.push({ layer, dots, x, y }); };
  if (dusk) { const w = Math.ceil(view.w) + 24, h = Math.ceil(view.h) + 24; add('back', Array.from({ length: h }, (_, j) => ({ x: 0, y: j, w, ink: DUSK, a: dusk })), s.x - (w >> 1), s.y - (h >> 1)); } // a run is as wide as the screen: one quad a row
  add('back', rushAt(f, bead));
  add('mid', gustAt(f, bead), l.x, l.y);
  add('mid', wingDots(f, bead, l.dir), l.x, l.y);
  add('mid', dustAt(f, bead));
  const ground = new Plot();
  kick(ground, f, ASCENT, -60, 14, 34, 1); kick(ground, f, IMPACT + 1, 0, 14, 48, 2); kick(ground, f, TOUCHDOWN, -46, 10, 26, 3);
  add('front', ground.dots());
  SHOTS.forEach((_, i) => add('front', shotDots(i, f, bead)));
  HITS.slice(0, -1).forEach((h, i) => add('front', pinAt(i, f, bead), ...chest(h.f)));
  SHOTS.forEach((_, i) => add('front', stuckAt(i, f, bead), ...chest(f)));
  add('front', chargeAt(f, bead), l.x + l.dir * TIP[0], l.y + TIP[1]);
  add('front', beamAt(f, bead));
  add('front', embersAt(f, bead));
  add('front', blastAt(f - IMPACT, bead), ...chest(IMPACT));
  return out;
}

const cues: Partial<Record<number, CineSfx>> = {};
HITS.forEach((h, i) => { cues[h.f] = i % 2 ? 'chain' : 'hit'; });
for (const f of [WINDUP, ASCENT, ...SHOTS, RELEASE]) cues[f] = 'swing';
cues[0] = cues[DRAW] = 'charge'; cues[IMPACT] = 'sever';

export const luminous: CrushCine = {
  title: 'LUMINOUS DRIFT', end: END, inks: INKS, hits: HITS, cuts: [VOLLEY, DRAW, RELEASE, TRAVEL, IMPACT, SETTLE],
  captions: [{ f: 0, to: 30, text: 'Dissolve into the wind...' }, { f: APEX, to: RELEASE, text: 'Finishing Strike! Luminous Drift!' }],
  banner: { f: DRAW, to: RELEASE }, eyes: { f: RELEASE, to: 114 }, cues,
  clock, leaderAt, victimAt, shotAt, quakeAt, veilAt, draw, backdrop,
};
