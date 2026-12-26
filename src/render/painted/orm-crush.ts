// Orm's part in his Soul Crush, Elemental Convergence: 150 frames on 48x48 cells (paintedCrush), frame f = his pose on the cinematic's frame f (elemental-time.ts; the stage shows clock(f)).
// Only posing, on the ground, facing right: his small steps are elemental.ts' leaderAt, the circles, the orbs and all light are its draw().
import { EIN, ELIN, EOUT, Key, Pt, smooth, track } from '../keys';
import type { Clip, Kit, Px, Rig } from './engine';
import { mix } from './ylva-bow';

export const GEM = ['.cc.', 'cwwC', 'awBbb', '.CBa', '.bB.']; // the crystal without its outline (from 21, 2 of the still)
const GRIP: Pt = [23, 18], NEAR: Pt = [10, 22], UP = -Math.PI / 2, R = Math.round, clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), rad = (deg: number) => (deg * Math.PI) / 180;
/** Along the staff from the middle of the grip: the crystal's heart, the lower end. The hand may have slid (Rig.tip > 0: down the staff). */
const HEART = 14, BUTT = -11.5;
const PALM = [['s.S', 'sSs', 'rss', '.R.'], ['.ss.', 'rsSs', 'rSS.', '.R..']], FIST = ['sSS', 'rSs', 'Rre']; // raised, held out; closed
/** How far the angle is from upright, whatever turns it has made. */
const off = (a: number) => Math.atan2(Math.sin(a - UP), Math.cos(a - UP));

/** Every frame of the crush but the first and the last (Rig.free): the parts of the still with wide sleeves, the hands, the cloak and (unless it stands upright) the staff redrawn.
 *  `two` the free hand's way to the staff, `arm[0]` px below the other one; `fx` that hand: 0 a fist, 1 raised open, 2 held out open; `wind` the cloak: [how far it flies, its flutter], `arm[1]` lifted from below (0-1); `back` 1 staff and arm behind him, 2 the free arm behind his head, 3 that and the staff in front of him. */
export function convene(k: Kit, p: Rig) {
  const { X, Y, cy, hd, H, ink, set, stamp, solid, bar } = k, c = Math.cos(p.ang), s = Math.sin(p.ang), slip = R(p.tip), at = (u: number): Pt => [H[0] + u * c, H[1] + u * s], upright = Math.abs(off(p.ang)) < 0.3;
  const letters = (rows: string[], [x, y]: Pt) => rows.flatMap((row, j) => [...row].flatMap((q, i): Px[] => (q === '.' ? [] : [[R(x) - 1 + i, R(y) - 1 + j, ink(q)]])));
  const nod = (x: number, y: number): Pt => [((15 - Math.max(2, y)) / 9) * p.nod, ((x - 15) / 8) * p.nod]; // the head turned about the neck by two small shears

  /** A wide sleeve, narrow at the shoulder, open at the wrist, its lower edge hanging. */
  const sleeve = (a: Pt, b: Pt, side: number) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.max(0.5, Math.hypot(dx, dy)), bend = side * Math.sqrt(Math.max(0, 36 - (d * d) / 4)) * 0.6, e: Pt = [a[0] + dx / 2 - (dy / d) * bend, a[1] + dy / 2 + (dx / d) * bend], out: Px[] = [];
    const bare = clamp((-dy / d - 0.55) / 0.35) * clamp((d - 10) / 5); // an arm held up: the sleeve slides back from the wrist
    for (const [o, q] of [[a, e], [e, b]] as const) {
      const l = Math.hypot(q[0] - o[0], q[1] - o[1]), t = Math.atan2(q[1] - o[1], q[0] - o[0]), low = Math.cos(t) < 0 ? -1 : 1, fore = q === b, hang = fore ? 1.6 * Math.abs(Math.cos(t)) : 0, end = fore ? mix(l - 0.8, l * 0.25, bare) : l;
      if (fore && bare > 0) out.push(...bar(o, t, (u, v) => (u < 0 || u > l || Math.abs(v) > 1.2 ? -1 : ink(v * low < -0.4 ? 's' : v * low < 0.6 ? 'S' : 'R'))));
      out.push(...bar(o, t, (u, v) => {
        const i = clamp(u / end), w = fore ? mix(1.9, 2.7, i) : 1.8, z = v * low;
        return u < -0.8 || u > end || z < -w || z > w + hang * i * i ? -1 : ink(fore && u > end - 1.3 ? (z < 0.6 ? 'w' : 'G') : z < 0.8 - w ? 'T' : z < 0.7 ? 't' : z < 1.7 ? 'u' : 'd');
      }));
    }
    solid(out.filter(([, y]) => y < 29));
  };
  const cloak = () => {
    const [w, t] = p.wind, px = new Map<string, Px>();
    if (w < 0.05) return;
    for (let i = 0; i <= 1; i += 0.03) for (let j = 0; j <= 1; j += 0.03) { // i down his back, j outward
      const wave = Math.sin(t - 4.5 * j + 2 * i) * 1.7 * j * w, x = R(mix(11 + X, 9 + X * 0.4, i) - j * w * mix(8, 13 - 2 * p.arm[1], i) + 0.5 * wave), y = R(mix(17 + cy, 27, i) - j * w * mix(2 + 8 * p.arm[1], 8 + 6 * p.arm[1], i) + wave), fold = Math.sin(t * 0.8 - 5 * j + 7 * i);
      if (x >= -4 && y <= 28) px.set(`${x},${y}`, [x, y, ink(j > 0.93 && w > 0.3 ? 'T' : fold > 0.45 ? 't' : fold > -0.35 ? 'u' : 'd')]);
    }
    solid([...px.values()]);
  };
  const staff = () => {
    const g = at(HEART + slip).map(R) as Pt, r = 2.4 + 1.9 * p.pull;
    if (upright) for (const part of ['Z', 'S']) stamp(part, 0, 0, (x, y) => { const q = GRIP[1] - clamp(y, 5, 27) + slip; return [H[0] + q * c + x - GRIP[0] - x, H[1] + (GRIP[1] - y + slip) * s - y]; });
    else {
      const lo = BUTT + slip, hi = HEART + slip - 3, o = at((lo + hi) / 2), half = (hi - lo) / 2;
      solid(bar(o, p.ang, (u, v) => (Math.abs(u) > half ? -1 : Math.abs(v) < 0.62 || (u > half - 3 && Math.abs(v) < 1.5) ? ink(u > half - 3 ? (v < 0 ? 'l' : 'o') : u > half - 6 ? 'o' : u > -2 ? 'e' : u > -half + 2 ? 'o' : 'q') : -1)).filter(([, y]) => y < 30));
    }
    if (p.pull > 0.5 && !p.nod) for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const e = (Math.abs(x) + Math.abs(y) + Math.max(Math.abs(x), Math.abs(y))) / 2; if (e <= r && g[1] + y < 30) set(g[0] + x, g[1] + y, ink(e > r - 1 ? 'a' : 'b')); }
    const gem = GEM.flatMap((row, j) => [...row].flatMap((q, i): Px[] => { const hot = p.pull * 3 - Math.hypot(i - 1.5, j - 1.5); return q === '.' ? [] : [[g[0] - 1 + i, g[1] - 2 + j, ink(hot > 0.7 ? 'w' : hot > -0.4 && q !== 'w' ? 'c' : q)]]; }));
    if (p.pull > 0.5 && !p.nod || upright) for (const [x, y, q] of gem) set(x, y, q); else solid(gem);
  };
  const fist = () => { if (upright) stamp('A', H[0] - GRIP[0], H[1] - GRIP[1]); else solid(letters(FIST, H)); };
  const casting = () => { // the arm with the staff
    const shoulder: Pt = [19 + X, 18.5 + cy], plain = upright && Math.hypot(H[0] - GRIP[0] - X, H[1] - GRIP[1] - cy) < 3;
    if (!plain) sleeve(shoulder, H, H[1] < 14 + cy ? -1 : 1);
    if (p.back !== 3) staff();
  };

  const painted = p.two < 0.02 && !p.fx && Math.hypot(...p.far) < 2.5, free: Pt = [NEAR[0] + p.far[0] + X, NEAR[1] + p.far[1] + cy], held = at(-p.arm[0]), h: Pt = [mix(free[0], held[0], p.two), mix(free[1], held[1], p.two)];
  const near = () => sleeve([11 + X + 3 * clamp((h[0] - X - 10) / 16), 18.5 + cy], h, h[1] < 12 + cy ? 1 : -1); // the free arm

  cloak();
  if (p.back === 1) { casting(); fist(); }
  stamp('R', R(p.ff[0]), 0);
  stamp('L', R(p.nf[0]), 0);
  if (p.ff[0] - p.nf[0] > 2) { // a wide stance: the robe drawn out behind its painted front
    const px: Px[] = [], top = 21 + Math.max(0, Y);
    for (let y = top; y <= 27; y++) { const t = (y - top) / (27 - top), a = R(mix(9 + X, 9 + 0.6 * p.nf[0] + 0.5 * p.sway[0], t)), b = R(mix(20 + X, 20 + 0.6 * p.ff[0], t)); for (let x = a; x <= b; x++) { const i = (x - a) / (b - a); px.push([x, y, ink(y === 27 ? 't' : i < 0.12 || (i > 0.45 && i < 0.55) ? 'd' : i < 0.3 || i > 0.8 ? 'u' : 't')]); } }
    solid(px);
  }
  stamp('G', 0, 0, (_, y) => { const t = clamp((y - 22) / 5); return [X * (1 - t) + p.sway[0] * t, Y * (1 - t) + Math.min(0, p.sway[1]) * t]; });
  stamp('B', X, cy);
  if (p.back !== 1 && !upright) casting(); // under the beard and behind the head: the face stays free
  if (p.back > 1 && !painted) near();
  stamp('H', hd[0], hd[1], nod);
  if (p.shut) for (const [x, y, q] of [[16, 10, 'R'], [18, 10, 'R'], [19, 10, 'e'], [16, 11, 'p'], [18, 11, 'p'], [19, 11, 'p']] as const) { const [i, j] = nod(x, y); set(x + hd[0] + R(i), y + hd[1] + R(j), ink(q)); }
  stamp('W', hd[0], hd[1], (x, y) => { const t = clamp((y - 14) / 4), [i, j] = nod(x, Math.min(y, 15)); return [i + p.tail[0] * t, j + (y > 15 ? p.tail[1] : 0)]; });
  if (p.back !== 1) { if (upright) casting(); if (p.back === 3) staff(); fist(); }
  if (painted) stamp('N', X, cy, (_, y) => { const t = clamp((y - 16) / 5); return [p.far[0] * t, p.far[1] * t]; });
  else {
    if (p.back < 2) near();
    solid(letters(p.fx && p.two < 0.5 ? PALM[p.fx - 1] : FIST, h));
  }
}

const p = (o: Partial<Rig>) => o;
const rest = p({ pull: 0.8 * smooth(0, 0.25) - 0.3 }); // idle frame 0
const G = { free: 1 } as const, wide = { nf: [-3, 0] as Pt, ff: [3, 0] as Pt };
/** The staff in the hand at h, pointing at deg (0 = ahead, -90 = up); the free hand at n. */
const hold = (h: Pt, deg: number, n: Pt, o: Partial<Rig> = {}) => p({ ...G, hand: h, ang: rad(deg), far: [n[0] - NEAR[0], n[1] - NEAR[1]], ...o });

// 1: the free hand open before his chest; up on his toes with the staff off the ground; the butt driven in; the call, hand held out to the target, the cloak flying
const vow = hold([24, 17], -90, [16, 17], { fx: 1 });
const heave = hold([24, 13], -86, [6, 15], { fx: 1, bob: -1, lean: -1, head: [0, -1], tip: 0, wind: [0.15, 0] });
const plant = hold([25, 18], -90, [4, 19], { bob: 4, lean: 2, head: [1, 0], shut: 1, sway: [-1, 0], tail: [0, 1], ...wide });
const call = hold([21, 17], -90, [30, 15], { fx: 2, bob: 1, lean: 1, nf: [-2, 0], ff: [1, 0], sway: [-2, -1], tail: [-1, 0], pull: 0.6, wind: [1, 0], arm: [0, 1] });

// 2: the crystal's way round him, clockwise, frames 32 to 60: down in front, behind him, and slowly over his head where it lights the orbs; the hand goes round before his shoulder
const ROUND = [-84, -66, -36, 2, 44, 86, 126, 160, 187, 209, 227, 243, 257, 269, 280, 290, 299, 308, 316, 324, 332, 340, 348, 355, 361, 366, 371, 375, 378];
const sweep = ROUND.map((deg, i): Key<Rig> => {
  const f = 32 + i, t = clamp((f - 31) / 3), c = Math.cos(rad(deg)), s = Math.sin(rad(deg)), free: Pt = f < 38 ? [mix(30, 14, (f - 31) / 7), mix(15, 21, (f - 31) / 7)] : f < 50 ? [mix(14, 5, (f - 38) / 12), mix(21, 17, (f - 38) / 12)] : [mix(5, 25, clamp((f - 50) / 8)), mix(17, 21, clamp((f - 50) / 8))];
  return [f, hold([mix(21, 17 + 7 * c, t), mix(16, (s < 0 ? 14 + 9 * s : 14 + 5 * s) + 4 * clamp((f - 47) / 8), t)], deg, free, { fx: 2, tip: -5 * t, back: +(f > 38 && f < 50), lean: 1.4 * c, bob: 2, wind: [0.75, 0], pull: 0.5, nf: [-2, 0], ff: [2, 0], sway: [-1.5 * c, -1] }), ELIN];
});
const ready = hold([23, 18], 18, [25, 11], { fx: 2, tip: -5, bob: 2, wind: [0.3, 0], pull: 0.4, ...wide });

// 3: the four commands, each its own stroke: down from over the shoulder, up from below, chopped down from on high, driven straight forward
const STROKES: [coil: Partial<Rig>, snap: Partial<Rig>][] = [
  [hold([12, 12], -138, [20, 19], { lean: -2, bob: 1, back: 1 }), hold([26, 16], -4, [27, 10], { fx: 2, lean: 2, bob: 2 })],
  [hold([17, 19], 48, [15, 14], { lean: -1, bob: 4 }), hold([25, 13], -42, [28, 20], { fx: 2, lean: 2, bob: 0 })],
  [hold([17, 5], -100, [21, 19], { lean: -2, bob: 1, back: 1 }), hold([26, 18], 24, [27, 8], { fx: 2, lean: 2, bob: 3 })],
  [hold([15, 17], -8, [24, 21], { fx: 2, lean: -2, bob: 3 }), hold([27, 15], -12, [2, 17], { fx: 2, lean: 3, bob: 3, nf: [-4, 0], ff: [4, 0] })],
];
const strokes = [66, 75, 83, 92].flatMap((f, i): Key<Rig>[] => {
  const [coil, snap] = STROKES[i], w = { ...wide, tip: -5 }, a = { ...w, ...coil, pull: 0.8, wind: [0.3, 0] as Pt, sway: [1, 0] as Pt }, b = { ...w, ...snap, pull: 1, wind: [0.75, 0] as Pt, sway: [-2, -1] as Pt, tail: [-1, 0] as Pt }, [x, y] = b.hand!;
  return [[f - 2, a, EOUT], [f - 1, { ...a, lean: a.lean! - 1 }, ELIN], [f, b, ELIN], [f + 1, { ...b, lean: b.lean! + 1, hand: [x, y + 1] }, ELIN], [f + 3, { ...b, pull: 0.6, hand: [x - 1, y] }, EOUT], [f + 4, { ...b, pull: 0.4, hand: [x - 1, y], lean: b.lean! - 1, wind: [0.6, 0] }]];
});

// 4: a turn of the staff into both hands; high over his head between them, eyes on the orb; the slow hold
const both = hold([24, 13], 270, NEAR, { two: 1, arm: [7, 0], tip: -3, bob: 1, pull: 0.5, wind: [0.4, 0], ...wide });
const high = hold([24, -3], -17, NEAR, { two: 1, arm: [18, 0.3], tip: -8, bob: 3, nod: -1.5, pull: 0.8, wind: [0.6, 0], ...wide });

// 5: back over the shoulder, down in front of him in both hands to the ground; held; up again
const drawn = hold([18, 2], -110, NEAR, { two: 1, arm: [-3.5, 0], back: 2, tip: -6, bob: 1, lean: -2, pull: 1, wind: [0.5, 0], ...wide });
const slam = hold([24, 18], 24, NEAR, { two: 1, arm: [7, 0.6], back: 3, tip: -5, bob: 5, lean: 3, head: [1, 1], pull: 1, wind: [1, 0], nf: [-5, 0], ff: [4, 0], sway: [-2, 0] });

const POSE: Rig = { bob: 0, lean: 0, br: 0, head: [0, 0], hand: GRIP, ang: UP, far: [0, 0], nf: [0, 0], ff: [0, 0], kneel: 0, sway: [0, 0], tail: [0, 0], tip: 0, shut: 0, rot: 0, fy: 0, flip: 0, two: 0, back: 0, wind: [0, 0], arm: [0, 0], nod: 0, free: 0, ground: 0, pull: 0, fx: 0 };
const posed = track(POSE, [
  [0, rest], [1, { ...rest, ...G, bob: 1 }, ELIN], [2, { ...vow, far: [2, -2], bob: 1 }, ELIN], [6, vow, EOUT], [10, { ...vow, br: 1, far: [5, -6] }],
  [14, heave, EOUT], [16, { ...heave, bob: -2.4, hand: [24, 12] }, ELIN], [17, { ...plant, bob: 1, lean: 1, tip: 3 }, ELIN], [18, plant, ELIN], [19, { ...plant, bob: 5 }, ELIN], [21, { ...plant, bob: 3, shut: 0 }],
  [25, call, EOUT], [30, { ...call, far: [21, -7], br: 1 }], [31, { ...call, lean: 0 }],
  ...sweep, [61, { ...sweep.at(-1)![1], ang: rad(19) }, ELIN], [63, ready],
  ...strokes,
  [98, { ...STROKES[3][1], ...G, tip: -5, wind: [0.5, 0], lean: 1, hand: [25, 15] }], [100, hold([22, 14], -2, [14, 20], { tip: -4, bob: 2, ...wide, wind: [0.4, 0] })], ...[52, 112, 172, 228].map((d, i): Key<Rig> => [101 + i, hold([22, 13], d, [15, 19], { tip: -2, bob: 1, ...wide, wind: [0.4, 0], pull: 0.4, two: i > 2 ? 0.6 : 0, arm: [7, 0] }), ELIN]), [105, both, ELIN],
  [106, { ...both, ang: UP, bob: 2 }, ELIN], [113, high, EOUT], [118, { ...high, bob: 2 }], [128, { ...high, ang: rad(-21), arm: [18, 1], bob: 3, nod: -1.9, wind: [1, 0], pull: 1 }],
  [129, { ...drawn, hand: [23, -2], ang: rad(-48), lean: -1, bob: 2, arm: [6, 0.6], pull: 0.4 }, ELIN], [131, drawn, EOUT], [132, { ...drawn, hand: [22, 7], ang: rad(-62), bob: 1, lean: 0 }, ELIN], [133, { ...slam, back: 0, hand: [25, 11], ang: rad(-6), bob: 3, lean: 2 }, ELIN], [134, { ...slam, ang: rad(20), bob: 4 }, ELIN], [135, slam, ELIN], [138, { ...slam, bob: 6 }, EOUT], [141, { ...slam, bob: 4, head: [1, 0], pull: 0.4, wind: [0.7, 0] }],
  [144, hold([25, 17], -30, [15, 22], { bob: 2, lean: 1, tip: -4, nf: [-3, 0], ff: [2, 0], wind: [0.3, 0] })], [146, hold([24, 17], -90, [12, 22], { bob: 1, wind: [0.1, 0], nf: [-1, 0], ff: [1, 0] }), ELIN], [147, { ...rest, ...G, bob: 1, nf: [-1, 0] }, ELIN], [148, { ...rest, ...G }, ELIN], [149, rest, ELIN],
], ['shut', 'fx', 'back', 'free']);

/** The pose of frame f: the butt stays on the ground while the staff stands on it, the staff slides through the hands where the cell ends, the cloak flutters all the time (slower in the hold). */
const pose = (f: number): Rig => {
  const q = posed(f), x = R(q.hand[0]) + R(q.lean), y = R(q.hand[1]) + R(q.bob), c = Math.cos(q.ang), s = Math.sin(q.ang), t = f < 119 ? 0.55 * f : f < 129 ? 0.55 * 119 + 0.32 * (f - 119) : 0.55 * 119 + 3.2 + 0.8 * (f - 129);
  let tip = f <= 10 || (f >= 18 && f <= 31) || f >= 146 ? y - GRIP[1] : q.tip;
  const fits = (n: number) => { const g = [x + (HEART + n) * c, y + (HEART + n) * s]; const e = q.pull > 0.5 ? 35 : 36; return g[0] <= e && g[0] >= 34 - e && g[1] >= (e < 36 ? -3 : -5) && g[1] <= 27; };
  while (tip > -9 && !fits(R(tip))) tip--;
  return { ...q, tip, wind: [q.wind[0], t] };
};
export const crush: Clip = Array.from({ length: 150 }, (_, f): Key<Rig> => [f, pose(f), ELIN]);

/** Where things are on frame f of the clip, in px from his soles (the anchor), x the way he looks, y up: the crystal's heart, the lower end of the staff, his free (left) hand, the place between his shoulders. */
export function placesAt(f: number): { tip: Pt; butt: Pt; left: Pt; back: Pt } {
  const q = pose(f), X = R(q.lean), Y = R(q.bob), cy = Y + R(q.br), n = R(q.tip), at = (x: number, y: number): Pt => [R(x) - 16, 30 - R(y)], on = (u: number): Pt => [R(q.hand[0]) + X + u * Math.cos(q.ang), R(q.hand[1]) + Y + u * Math.sin(q.ang)];
  const free: Pt = [NEAR[0] + q.far[0] + X, NEAR[1] + q.far[1] + cy], held = on(-q.arm[0]);
  return { tip: at(...on(HEART + n)), butt: at(...on(BUTT + n)), left: at(mix(free[0], held[0], q.two), mix(free[1], held[1], q.two)), back: at(11 + X, 18 + cy) };
}
