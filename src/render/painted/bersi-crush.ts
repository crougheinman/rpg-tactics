// Bersi's part in his Soul Crush, Arsenal of War: 150 frames on 48x48 cells (paintedCrush), frame f = his pose on the cinematic's frame f (arsenal-time.ts; the
// stage shows clock(f)). Only posing, facing right and always on the ground: where he stands is arsenal.ts' leaderAt, and all sparks, arcs and dust are its draw().
// The weapon in his hands changes on SWAPS. Every steel, haft and guard is made of the still's own steels, leathers and golds.
import { SWAPS } from '../arsenal-time';
import { EIN, ELIN, EOUT, Key, Pt, track } from '../keys';
import type { Clip, Kit, Px, Rig } from './engine';

const mix = (a: number, b: number, t: number) => a + (b - a) * t, clamp = (t: number) => Math.min(1, Math.max(0, t)), R = Math.round;
const NEAR: Pt = [10, 19], FAR: Pt = [20, 19]; // the shoulders
const FLOOR = 30; // the last row a weapon is drawn on: what goes deeper is in the earth

/** The elbow of an arm of two bones, bent to the back (side -1) or to the front (1). */
const joint = (a: Pt, b: Pt, l1: number, l2: number, side: number): Pt => {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.max(0.01, Math.hypot(dx, dy)), t = Math.min(l1, (d * d + l1 * l1 - l2 * l2) / (2 * d)), h = Math.sqrt(Math.max(0, l1 * l1 - t * t));
  return [a[0] + (dx * t) / d - (side * dy * h) / d, a[1] + (dy * t) / d + (side * dx * h) / d];
};
const bone = ({ bar, ink }: Kit, a: Pt, b: Pt, tones: string[], w = 1.5): Px[] => {
  const len = Math.max(1.5, Math.hypot(b[0] - a[0], b[1] - a[1])), n = tones.length;
  return bar(a, Math.atan2(b[1] - a[1], b[0] - a[0]), (u, v) => (u >= -0.7 && u < len && Math.abs(v) < w ? ink(tones[Math.min(n - 1, Math.max(0, Math.floor((u / len) * n)))][Math.min(2, Math.floor(1.5 - v))]) : -1));
};
const GLOVE = ['cCC', 'BcC', 'bBc'], GLOVE2 = ['ccB', 'Bcb', 'bBb']; // the near fist, the far one in the shade
const glove = ({ ink }: Kit, h: Pt, rows: string[]) => rows.flatMap((row, j) => [...row].map((c, i): Px => [h[0] + i - 1, h[1] + j - 1, ink(c)]));
/** Shoulder to wrist: mail to the elbow, plate below it. */
const sleeve = (k: Kit, s: Pt, h: Pt, side: number, far: boolean) => {
  const e = joint(s, h, 5.5, 5.5, side);
  k.solid([...bone(k, s, e, far ? ['mqe'] : ['eng', 'end'], far ? 1.2 : 1.5), ...bone(k, e, h, far ? ['ddg', 'tdg'] : ['gLh', 'dLh', 'gLL'], far ? 1.2 : 1.5), ...glove(k, h, far ? GLOVE2 : GLOVE)]);
};

/** A weapon's length ahead of the hand and where its head sits, for placesAt too. */
const SWORD = 14, AXE = 11, HATCHET = 7, LONG = 20;
/** Draws a weapon from its middle `m` (a bar reaches 17 px each way), `short` of its length lost to foreshortening; nothing below the ground. */
const wield = ({ bar, solid }: Kit, o: Pt, a: number, m: number, short: number, tex: (u: number, v: number) => number) => {
  const z = 1 - short, c: Pt = [o[0] + m * z * Math.cos(a), o[1] + m * z * Math.sin(a)];
  solid(bar(c, a, (u, v) => tex(u / z + m, v)).filter(q => q[1] <= FLOOR));
};
const arming = (k: Kit, o: Pt, a: number, short: number) => { const lit = Math.cos(a) < 0 ? -1 : 1; wield(k, o, a, 5, short, (u, v) => { const w = Math.abs(v); return u < -3 || u > SWORD ? -1 : u < 1.5 ? (w < 0.8 ? k.ink(u < -1.8 ? 'G' : 'B') : -1) : u < 3 ? (w < 2.6 ? k.ink(w > 1.5 ? 'y' : 'G') : -1) : w < Math.min(1.1, 0.4 + (SWORD - u) * 0.4) ? k.ink(v * lit < -0.4 ? 'w' : v * lit < 0.5 ? 'h' : 't') : -1; }); };
/** The hand-and-a-half sword; `glint` how far up the blade a gleam has run (0 = none). */
const bastard = (k: Kit, o: Pt, a: number, short: number, glint: number) => {
  const lit = Math.cos(a) < 0 ? -1 : 1;
  wield(k, o, a, 6, short, (u, v) => {
    const w = Math.abs(v);
    if (u < -8 || u > LONG) return -1;
    if (u < -6) return w < 1.4 ? k.ink('G') : -1;
    if (u < 2) return w < 0.8 ? k.ink(Math.floor(u) % 2 ? 'B' : 'c') : -1;
    if (u < 3.5) return w < 4.2 ? k.ink(w > 3 ? 'y' : 'G') : -1;
    return w < Math.min(1.6, 0.4 + (LONG - u) * 0.4) ? k.ink(glint && Math.abs(u - glint) < 1.6 ? 'w' : w < 0.55 ? (u < 15 ? 't' : 'u') : v * lit < 0 ? 'h' : 'l') : -1;
  });
};
/** An axe head on the side `s` of the haft it cuts with: at `c` along it, `depth` px deep, `half` px from its middle to a horn of the crescent. */
const bit = (k: Kit, d: number, v: number, depth: number, half: number) => {
  const t = (v - 0.6) / (depth - 0.6), edge = depth - (d / half) ** 2 * depth * 0.4;
  return v < 0.6 || v > edge || Math.abs(d) > mix(half * 0.26, half, t ** 1.5) ? -1 : k.ink(v > edge - 1.3 ? 'w' : v > edge - 2.6 ? 'u' : t < 0.3 ? 'd' : 't');
};
const great = (k: Kit, o: Pt, a: number, short: number, s: number) => wield(k, o, a, 3, short, (u, v0) => {
  const v = v0 * s, w = Math.abs(v), d = u - AXE, b = bit(k, d, v, 7, 6);
  if (b >= 0) return b;
  if (v < 0 && v > -3.6 && Math.abs(d) < 1.6 + v * 0.35) return k.ink('t'); // the spike at the back
  if (u < -9 || u > AXE + 3.2) return -1;
  return w < (Math.abs(d) < 2 ? 1.2 : 0.8) ? k.ink(u < -7.6 ? 'G' : Math.abs(d) < 2 ? 'd' : u > AXE + 1.8 ? 'u' : Math.floor(u / 2) % 3 ? 'c' : 'B') : -1;
});
const hatchet = (k: Kit, o: Pt, a: number, short: number, s: number) => wield(k, o, a, 3, short, (u, v0) => {
  const v = v0 * s, b = bit(k, u - HATCHET, v, 4.8, 3.6);
  return b >= 0 ? b : u < -3 || u > HATCHET + 2 || Math.abs(v) >= 0.8 ? -1 : k.ink(Math.abs(u - HATCHET) < 1.4 ? 'd' : u < -2 ? 'B' : 'c');
});

const MAIL = ['dtdgdtdgK', 'gdtdgdtdK', 'dgdtdgdgK', 'gdgdtdggK', 'dgdgdgdgK', 'gdgdgdgK.', 'KgdgdgK..']; // the back of the helm's neck guard, over the face
/** The shield turned to us, held across the chest. */
const KITE = ['.KKKKKKK.', 'KwwwuuulK', 'KwhhuuutK', 'KwhhuuutK', 'KwhGGuudK', 'KGGGGGGyK', 'KyGGGGyyK', 'KwhGGuudK', 'KwhGyutdK', '.KhGytdK.', '..KGydK..', '..KuudK..', '...KdK...', '....K....'];
const HELM = 14.5; // the helm's middle column

/** Every frame of the crush but the first and the last (Rig.free): the parts of the still over a bent body, both arms and the weapons redrawn. What the fields mean here:
 *  fx 1 sword and shield (`two` 1: the shield turned to us), 2 great axe, 3 hand axes, 4 bastard sword; hand / ang the right hand and its weapon; far the shield's shift (1) or arm the left hand (3, and 4 while `pull` < 1);
 *  pull 1 = the left hand on the haft, `two` px along it from the right one; tip the left axe's angle (3), the gleam on the blade (4); wind [foreshortening, side the axes cut with (0 the one a downward swing leads with, -1 the other, 2 the other for the left one only)];
 *  back 1 = seen from behind, 2 = looking over the other shoulder (the spin). */
export function armed(k: Kit, p: Rig) {
  const { X, Y, cy, hd, H, ink, set, stamp } = k, hips = X * 0.5, short = p.wind[0], side = p.wind[1] < 0 ? -1 : 1, left = p.wind[1] > 1.5 ? -1 : side, S: Pt = [NEAR[0] + X, NEAR[1] + cy], F: Pt = [FAR[0] + X, FAR[1] + cy];
  const waist = (y: number) => mix(X, hips, clamp((y - 18) / 6)), nod = (x: number, y: number): Pt => [((16 - y) / 9) * p.nod, ((x - 15) / 8) * p.nod];
  const hem = (_: number, y: number): Pt => { const t = clamp((y - 22) / 4); return [waist(y) + p.sway[0] * t, Y * (1 - 0.6 * clamp((y - 21) / 5)) + p.sway[1] * t]; }; // the skirt folds up as he crouches
  const L: Pt = p.fx === 1 ? [22 + X + R(p.far[0]), 20 + Y + R(p.far[1])] : [R(mix(p.arm[0] + X, H[0] + p.two * (1 - short) * Math.cos(p.ang), p.pull)), R(mix(p.arm[1] + Y, H[1] + p.two * (1 - short) * Math.sin(p.ang), p.pull))];
  const grid = (rows: string[], x: number, y: number) => rows.forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.') set(x + i, y + j, ink(c)); }));
  stamp('U', 0, 0, hem);
  k.legs();
  stamp('B', 0, cy, (_, y) => [waist(y), 0]);
  stamp('K', 0, 0, hem);
  if (p.back === 1) for (const [x, y] of [[17, 19], [16, 20], [17, 21], [18, 20]]) set(x + R(waist(y)), y + cy, ink('k'));
  if (p.fx === 3) hatchet(k, L, p.tip, short, left);
  if (p.fx > 1) sleeve(k, F, L, 1, true); else k.solid([...bone(k, F, L, ['mqe', 'ddg'], 1.2)]);
  stamp('H', hd[0], hd[1], p.back === 2 ? x => [2 * (HELM - x), 0] : nod);
  if (p.back === 1) grid(MAIL, 12 + hd[0], 10 + hd[1]);
  if (p.shut && !p.back) for (const x of [15, 16]) { const [i, j] = nod(x, 12); set(x + hd[0] + R(i), 12 + hd[1] + R(j), ink('v')); }
  if (p.fx === 1) { if (p.two > 0.5) grid(KITE, L[0] - 2, L[1] - 5); else stamp('V', X + R(p.far[0]), Y + R(p.far[1] + p.tail[1])); arming(k, H, p.ang, short); }
  if (p.fx === 2) great(k, H, p.ang, short, side);
  if (p.fx === 3) hatchet(k, H, p.ang, short, side);
  if (p.fx === 4) bastard(k, H, p.ang, short, p.tip);
  if (p.pull > 0.9) for (const [x, y, c] of glove(k, L, GLOVE2)) set(x, y, c);
  sleeve(k, S, H, H[1] < S[1] - 4 ? -1 : 1, false);
  stamp('P', X, cy);
}

const p = (o: Partial<Rig>) => o, G = { free: 1, ground: 1 } as const;
const wide = (n: number, f: number) => ({ nf: [-n, 0] as Pt, ff: [f, 0] as Pt });

// 1: sword and shield
const SS = { ...G, fx: 1 } as const;
const guard = p({ ...SS, bob: 4, lean: 1, head: [1, 1], nod: 1, two: 1, far: [-5, -1], hand: [6, 21], ang: 2.6, ...wide(4, 3), sway: [1, 0] });
const charge = p({ ...SS, bob: 4, lean: 5, head: [1, 1], nod: 1, far: [-2, 0], hand: [5, 21], ang: 2.85, ...wide(7, 4), sway: [-3, -1] });
const bash = p({ ...charge, bob: 5, lean: 6, far: [6, -2], hand: [4, 20], ang: 2.95, ...wide(8, 6), sway: [-3, -2] });
const cocked = p({ ...SS, bob: 3, lean: 0, far: [-5, 1], hand: [5, 19], ang: 0, ...wide(5, 5), sway: [1, 0] });
const thrust = p({ ...SS, bob: 4, lean: 6, head: [1, 0], far: [-8, 0], hand: [19, 18], ang: 0, ...wide(7, 6), sway: [-2, -1] });
const under = p({ ...SS, bob: 4, lean: 2, head: [1, 1], nod: 1, far: [-1, 0], hand: [7, 21], ang: 2.3, wind: [0.1, 0], ...wide(5, 5), sway: [1, 0] });
const rise = p({ ...SS, bob: 1, lean: 4, head: [0, 0], far: [-2, 2], hand: [21, 12], ang: -0.8, ...wide(6, 6), sway: [-1, 0] });

// 2: the great axe
const GA = { ...G, fx: 2, pull: 1, two: -6 } as const;
const clamped = p({ ...GA, bob: 2, lean: -1, hand: [17, 20], ang: -0.9, ...wide(3, 2) });
const wound = p({ ...GA, bob: 4, lean: -3, head: [2, 1], hand: [13, 21], ang: 2.75, ...wide(4, 6), sway: [2, 0] });
const over = p({ ...GA, bob: 1, lean: 1, hand: [12, 9], ang: 4.5, ...wide(5, 5), sway: [2, -1] });
const cleave = p({ ...GA, bob: 2, lean: 4, head: [1, 0], hand: [19, 13], ang: 5.8, ...wide(6, 5), sway: [-2, -1] });
const rip = p({ ...GA, bob: 4, lean: 6, head: [0, 0], nod: 1, hand: [18, 17], ang: 6.4, ...wide(8, 6), sway: [-3, -1] });

// 3: the hand axes
const DA = { ...G, fx: 3 } as const;
const ready = p({ ...DA, bob: 2, lean: 1, hand: [11, 23], ang: -0.35, arm: [24, 21], tip: -0.6, ...wide(4, 4) });
const cockR = p({ ...DA, bob: 3, lean: 0, hand: [4, 15], ang: -2.2, arm: [24, 19], tip: -0.9, ...wide(4, 5), sway: [2, 0] });
const hook = p({ ...DA, bob: 4, lean: 6, head: [1, 0], hand: [22, 16], ang: -0.9, arm: [17, 19], tip: -1.9, ...wide(8, 6), sway: [-3, -1] });
const cockL = p({ ...DA, bob: 3, lean: 1, hand: [8, 20], ang: -2, arm: [22, 17], tip: -1.9, ...wide(6, 6) });
const cross = p({ ...DA, bob: 4, lean: 6, head: [1, 0], hand: [6, 21], ang: -2.2, arm: [25, 16], tip: -1, ...wide(8, 5), sway: [-3, -1] });
const crossed = p({ ...DA, bob: 4, lean: 5, head: [0, 1], nod: 0, hand: [25, 18], ang: -1.12, arm: [25, 13], tip: 1.12, wind: [0, 2], ...wide(7, 6), sway: [-3, -1] });
const rend = p({ ...DA, bob: 3, lean: 5, head: [0, 0], hand: [21, 9], ang: -1, arm: [24, 20], tip: 0.7, ...wide(7, 6), sway: [2, -2] });
const dip = p({ ...DA, bob: 5, lean: 1, head: [1, 1], nod: 1, hand: [5, 17], ang: 2.4 - 2 * Math.PI, arm: [15, 20], tip: 1.9, wind: [0, -1], ...wide(6, 5), sway: [0, 1] });
const upper = p({ ...DA, bob: 0, lean: 5, head: [0, 0], hand: [22, 13], ang: -0.4, arm: [26, 13], tip: -0.5, wind: [0, -1], ...wide(6, 5), sway: [-1, 1] });
const peak = p({ ...DA, bob: -2, lean: 4, head: [0, -1], nod: -1, hand: [18, 6], ang: -1.2, arm: [25, 6], tip: -1.2, wind: [0, -1], ...wide(6, 4), sway: [0, 2] });

// 4: the bastard sword
const BS = { ...G, fx: 4 } as const;
const snap = p({ ...BS, bob: 4, lean: 0, hand: [18, 20], ang: -0.8, arm: [26, 22], pull: 0, two: -5, ...wide(6, 6), sway: [2, 0] });
const joined = p({ ...snap, pull: 1 });
const roof = p({ ...BS, bob: 5, lean: 0, hand: [14, 1], ang: -2.4, wind: [0.08, 0], pull: 1, two: -5, ...wide(6, 6), sway: [0, 0] });
const sunder = p({ ...BS, bob: 5, lean: 6, head: [1, 0], nod: 1, hand: [17, 18], ang: 0.46, pull: 1, two: -5, ...wide(8, 6), sway: [-3, -2] });

const [AT2, AT3, AT4, AT1] = SWAPS;
export const crush: Clip = [
  [0, {}], [1, { ...SS, wind: [0.45, 0], ang: 1.2, bob: 1 }, ELIN], [5, guard, EOUT], [8, { ...guard, bob: 5, lean: -1, far: [-5, -2], sway: [2, 0] }],
  [9, { ...charge, lean: 2, hand: [8, 21] }, ELIN], [12, { ...charge, far: [-3, 0], sway: [-4, -2] }], [13, bash, ELIN], [15, { ...bash, far: [6, -1], sway: [-1, -1] }], [18, { ...bash, lean: 4, far: [2, -1], hand: [5, 20], ...wide(7, 5) }],
  [19, cocked, ELIN], [20, { ...cocked, lean: 3, hand: [10, 19] }, ELIN], [21, thrust, ELIN], [22, { ...thrust, lean: 5, hand: [18, 18] }], [23, { ...under, lean: 3, hand: [13, 19], ang: 1.5, wind: [0.2, 0] }, ELIN], [24, under, ELIN], [25, { ...under, bob: 3, lean: 3, hand: [17, 21], ang: 0.35, wind: [0, 0] }, ELIN], [26, rise, ELIN], [28, { ...rise, bob: 0, hand: [20, 9], ang: -1.25 }, EOUT],
  [AT2 - 1, { ...rise, bob: 1, lean: 0, hand: [16, 16], ang: -1.1, far: [-3, 0], ff: [2, 0], nf: [-4, 0] }, ELIN], [AT2, clamped, ELIN], [33, { ...clamped, bob: 3, hand: [15, 20], ang: -0.6 }],
  [35, { ...wound, bob: 3, lean: 0, hand: [16, 14], ang: 1.1, wind: [0.2, 0] }], [36, { ...wound, bob: 3, lean: -1, hand: [13, 16], ang: 1.9, wind: [0.2, 0] }, ELIN], [39, { ...wound, bob: 4, hand: [15, 21], ang: 2.6 }, EOUT], [42, { ...wound, lean: -4, bob: 5, hand: [16, 21] }],
  [43, { ...wound, lean: -3, hand: [12, 16], ang: 3.4 }, ELIN], [45, over, ELIN], [47, cleave, ELIN], [49, { ...cleave, bob: 3, hand: [19, 15], ang: 6.1 }, ELIN], [51, rip, ELIN], [53, { ...rip, hand: [18, 18], ang: 6.6, wind: [0.15, 0] }, EOUT], [AT3 - 1, { ...rip, lean: 4, hand: [17, 19], ang: 6.7, wind: [0.3, 0] }],
  [AT3, { ...ready, bob: 4, lean: 3, hand: [14, 22], ang: 0.1, arm: [24, 21], tip: -0.2 }, ELIN], [61, ready], [65, cockR], [66, { ...cockR, lean: 3, hand: [12, 14], ang: -1.7, ...wide(7, 6) }, ELIN], [67, hook, ELIN], [68, hook], [69, { ...cockL, lean: 3, hand: [14, 21], ang: -2.6, arm: [20, 18] }, ELIN], [70, cockL], [71, { ...cockL, lean: 4, hand: [7, 20], arm: [23, 16], tip: -1.5 }, ELIN], [72, cross, ELIN], [73, cross],
  [74, { ...DA, bob: 4, lean: 2, hand: [10, 18], ang: 3.1, arm: [27, 18], tip: 0, nf: [0, 0], ff: [0, 0], sway: [2, 0] }, ELIN], [75, { ...DA, back: 1, bob: 4, lean: 1, hand: [5, 17], ang: 3.1, arm: [27, 17], tip: 0, nf: [4, 0], ff: [-4, 0], sway: [3, -1] }, ELIN],
  [76, { ...DA, back: 2, bob: 4, lean: 1, hand: [4, 15], ang: -2.8, arm: [26, 14], tip: -0.4, nf: [2, 0], ff: [-1, 0], sway: [3, -1] }, ELIN], [77, { ...DA, bob: 2, lean: 3, hand: [9, 9], ang: -2, arm: [24, 7], tip: -1.2, ...wide(5, 5) }, ELIN], [78, crossed, ELIN], [79, crossed], [80, rend, ELIN], [81, rend],
  [84, dip], [85, upper, ELIN], [86, upper], [87, peak, ELIN], [89, { ...peak, bob: -1 }], [AT4 - 1, { ...DA, bob: 4, lean: 1, hand: [5, 19], ang: 2.8 - 2 * Math.PI, arm: [27, 19], tip: 0.2, ...wide(6, 6), sway: [0, -2] }],
  [AT4, snap, ELIN], [95, joined], [97, { ...joined, bob: 5, hand: [18, 19], ang: -0.86 }], [101, { ...roof, hand: [22, 9], ang: -1.55, bob: 5, wind: [0.06, 0] }], [104, { ...roof, hand: [17, 5], ang: -2.05, wind: [0.1, 0] }, ELIN], [106, roof], [118, { ...roof, bob: 5.4, hand: [13, 1], ang: -2.6, tip: 20, sway: [2, -3] }, ELIN],
  [119, { ...roof, lean: 1, hand: [13, 1], ang: -2.6, sway: [2, -2] }], [120, { ...roof, bob: 3, lean: 2, hand: [18, 4], ang: -2.1, wind: [0.25, 0] }, ELIN], [121, { ...sunder, bob: 2, lean: 4, hand: [19, 7], ang: -1.3, wind: [0.25, 0] }, ELIN], [122, { ...sunder, bob: 2, hand: [19, 7], ang: -0.6, nod: 0, wind: [0.15, 0] }, ELIN], [124, { ...sunder, bob: 4, hand: [15, 15], ang: 0, wind: [0.15, 0] }, ELIN], [125, { ...sunder, hand: [16, 17], ang: 0.25, wind: [0.1, 0] }, ELIN], [126, sunder, ELIN],
  [128, sunder], [130, { ...sunder, sway: [3, -1] }], [132, { ...sunder, br: 1, sway: [-1, 0] }], [134, { ...sunder, lean: 5, br: 1 }], [137, { ...sunder, bob: 3, lean: 2, hand: [16, 19], ang: 0.1, wind: [0.1, 0], nod: 0, ...wide(5, 4) }], [AT1 - 1, { ...joined, bob: 2, lean: 1, hand: [16, 19], ang: -0.7, ...wide(3, 3) }],
  [AT1, { ...SS, bob: 2, lean: 1, far: [-2, 0], hand: [14, 21], ang: 0.2, ...wide(2, 2) }, ELIN], [146, { ...SS, bob: 1, hand: [10, 23], ang: 0.95, wind: [0.4, 0] }], [147, { ...SS, wind: [0.45, 0], hand: [10, 24], ang: 1.03 }, ELIN], [148, {}, ELIN], [149, {}],
];

const PLACES = { bob: 0, lean: 0, br: 0, hand: [10, 24] as Pt, ang: 1.03, far: [0, 0] as Pt, arm: [0, 0] as Pt, two: 0, pull: 0, tip: 0, wind: [0, 0] as Pt, nf: [0, 0] as Pt, ff: [0, 0] as Pt, fx: 0 };
const placed = track(PLACES, (crush as Key<Rig>[]).map(([f, o, e]): Key<typeof PLACES> => [f, Object.fromEntries(Object.entries(o).filter(([k]) => k in PLACES)), e]), ['fx']);
/** Where things are on frame f of the clip, in px from his soles (the anchor), x the way he looks, y up: the end of the weapon in his right hand (the sword's point, the middle of an axe's edge), that of the left
 *  axe (without one: the same), both hands, the shield's middle (null while he has none), the soles of both boots, and the way the right weapon points (radians, 0 = ahead, negative = down). */
export function placesAt(f: number): { tip: Pt; tipL: Pt; right: Pt; left: Pt; shield: Pt | null; boots: [Pt, Pt]; aim: number } {
  const p = placed(f), X = R(p.lean), Y = R(p.bob), H: Pt = [R(p.hand[0]) + X, R(p.hand[1]) + Y], z = 1 - p.wind[0], s = p.wind[1] < 0 ? -1 : 1, sl = p.wind[1] > 1.5 ? -1 : s, at = (x: number, y: number): Pt => [R(x) - 16, 31 - Math.min(31, R(y))];
  const end = (o: Pt, a: number, s: number): Pt => { const [u, v] = [[SWORD, 0], [SWORD, 0], [AXE, 6], [HATCHET, 4], [LONG, 0]][p.fx]; return at(o[0] + u * z * Math.cos(a) - v * s * Math.sin(a), o[1] + u * z * Math.sin(a) + v * s * Math.cos(a)); };
  const L: Pt = p.fx < 2 ? [22 + X + R(p.far[0]), 20 + Y + R(p.far[1])] : [R(mix(p.arm[0] + X, H[0] + p.two * z * Math.cos(p.ang), p.pull)), R(mix(p.arm[1] + Y, H[1] + p.two * z * Math.sin(p.ang), p.pull))];
  const tip = end(H, p.ang, s);
  return { tip, tipL: p.fx === 3 ? end(L, p.tip, sl) : tip, right: at(...H), left: at(...L), shield: p.fx < 2 ? at(25 + X + R(p.far[0]), 20 + Y + R(p.far[1])) : null, boots: [at(12.5 + p.nf[0], 31), at(19.5 + p.ff[0], 31)], aim: Math.atan2(-Math.sin(p.ang), Math.cos(p.ang)) };
}
