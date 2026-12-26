// Ylva's part in her Soul Crush, Luminous Drift: 150 frames on 48x48 cells (paintedCrush), frame f = her pose on the cinematic's frame f (luminous-time.ts; the
// stage shows clock(f)). Only posing, facing right: where she hovers is luminous.ts' leaderAt, and the wings on her back, the arrows in flight and all light are its draw().
import { EIN, ELIN, EOUT, Key, Pt, track } from '../keys';
import { SHOTS } from '../luminous-time';
import type { Clip, Kit, Rig } from './engine';
import { NEAR, bow, far, fist, hand, limb, mix, string } from './ylva-bow';

const THIGH = ['K33', '377', '373'], SHIN = ['7d3', '7d3', '373', '733']; // hip to knee, knee to ankle

/** The middle joint of a limb of two bones, bent to the back (side -1) or to the front (1). */
const joint = (a: Pt, b: Pt, l1: number, l2: number, side: number): Pt => {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.max(0.01, Math.hypot(dx, dy)), t = Math.min(l1, Math.max(0, (d * d + l1 * l1 - l2 * l2) / (2 * d))), h = Math.sqrt(Math.max(0, l1 * l1 - t * t)), s = side * Math.sign(dy || 1);
  return [a[0] + (dx * t) / d + (s * dy * h) / d, a[1] + (dy * t) / d - (s * dx * h) / d];
};

/** An arrow of light on the string, longer than the bow is deep, with golden barbs and feathers. */
function bolt({ bar, solid, ink }: Kit, o: Pt, a: number, len: number, shaft: string) {
  const m = len / 2, mid: Pt = [o[0] + m * Math.cos(a), o[1] + m * Math.sin(a)]; // drawn from its middle: twice as far as a bar reaches
  solid(bar(mid, a, (u, v) => { const w = Math.abs(v), d = m - u; return u < -m || d < 0 ? -1 : w <= 0.5 ? ink(d < 5 ? 'p' : shaft) : (d >= 1 && d < 5 && w <= 0.3 + d * 0.5) || (u < 3 - m && w <= 1.5) ? ink('N') : -1; }));
}

/** Every frame of the crush but the first and the last (Rig.free): the parts of the still over a bent body, both arms, the whole bow and, in the air (free 2), the legs redrawn.
 *  `ang` is the bow's axis, so she aims a quarter turn on from it; `pull` how far it is bent; `fx` 2 an arrow on the string, 3 the longer last one, 4 the string still trembling; `two` the crouch. */
export function aloft(k: Kit, p: Rig) {
  const { X, Y, cy, hd, H, ink, set, stamp, solid } = k, down = p.two >= 0.5, air = p.free > 1, N: Pt = [NEAR[0] + Math.round(p.far[0]) + X, NEAR[1] + Math.round(p.far[1]) + cy];
  const S: Pt = [12 + X, 19 + cy], F: Pt = [19 + X, 19 + cy], drawn = p.fx === 2 || p.fx === 3, hips = X * 0.4, dir = p.ang + Math.PI / 2;
  const waist = (y: number) => mix(X, hips, Math.min(1, Math.max(0, (y - 19) / 5))), nod = (x: number, y: number): Pt => [((13 - Math.max(2, y)) / 8) * p.nod, ((p.nod > 0 ? Math.max(15, x) : x) - 15) / 8 * p.nod]; // the head turned about the neck by two small shears
  const leg = (at: number, foot: Pt, knee?: Pt) => { const hip: Pt = [at + hips, Math.min(27, 25 + Y)], j = knee ?? joint(hip, foot, 5, 5.5, 1); solid([...limb(k, hip, j, THIGH, 0), ...limb(k, j, foot, SHIN, 0)]); };
  const bowArm = () => {
    bow(k, H, p.ang, p.pull);
    solid([...limb(k, F, joint(F, H, 5, 5.5, 1), ['66a', 'cck'], 0), ...limb(k, joint(F, H, 5, 5.5, 1), H, ['7d7', '3d7', '773'], 0.5), ...hand(k, H, -1)]);
    if (!drawn) string(k, H, p.ang, null, p.fx === 4 ? 'p' : 'm', p.pull);
  };
  const low = air && Math.sin(dir) > 0.3; // she aims down: the bow is in front of her skirt and legs
  stamp('C', 0, 0, (_, y) => { const t = Math.max(0, (y - 21) / 5); return [mix(X, hips, t) - p.sway[0] * t * 0.5, cy * (air ? 1 : 1 - 0.6 * Math.min(1, t)) + p.sway[1] * t]; });
  stamp('Q', X, cy);
  if (!low) bowArm();
  if (air) { leg(18.5, [18.5 + p.ff[0], 30 - p.ff[1]]); leg(13.5, [13.5 + p.nf[0], 30 - p.nf[1]]); }
  else if (down) { // on one knee: the far foot planted in front, the near shin on the ground behind
    leg(18.5, [25, 29.4], [25.5, 23.5]); solid([[27, 29, ink('7')], [28, 29, ink('3')]]); solid(limb(k, [14, 28.5], [5, 28.5], ['373', '7d3', '733'], 0));
  } else k.legs();
  stamp('B', 0, cy, (_, y) => [waist(y), 0]);
  stamp('K', 0, 0, (_, y) => { const t = Math.max(0, (y - 23) / 3); return [waist(y) - (air ? p.sway[0] * t * 0.4 : 0), air ? Y : Y * (1 - (down ? 0.5 : 0.7) * Math.min(1, Math.max(0, (y - 21) / 4)))]; });
  stamp('G', 0, cy, (_, y) => { const t = Math.max(0, (y - 15) / 4); return [waist(y) + p.tail[0] * t * 0.5, p.tail[1] * Math.min(1, t)]; });
  if (low) bowArm();
  if (drawn) { string(k, H, p.ang, N, 'm', p.pull); bolt(k, N, dir, Math.hypot(H[0] - N[0], H[1] - N[1]) + (p.fx === 3 ? 6 : 4), p.fx === 3 ? 'p' : 'N'); fist(k, H); }
  stamp('H', hd[0], hd[1], nod);
  if (p.shut) for (const [x, y, c] of [[14, 11, 'l'], [15, 11, 'f'], [16, 11, 'f'], [20, 11, '1'], [14, 12, 'K'], [15, 12, 'K'], [16, 12, 'K'], [20, 12, 'K']] as const) { const [i, j] = nod(x, y); set(x + hd[0] + Math.round(i), y + hd[1] + Math.round(j), ink(c)); }
  const e = joint(S, N, 5.5, 6, -1);
  solid([...limb(k, S, e, ['66a', 'cck'], 0), ...limb(k, e, N, ['7d7', '3d7', '773'], 0), ...hand(k, N, 0)]);
  stamp('P', X, cy);
}

const p = (o: Partial<Rig>) => o, rad = (deg: number) => (deg * Math.PI) / 180;
const G = { free: 1, ground: 1 } as const, AIR = { free: 2 } as const; // on the ground / off it
/** The hand on the string at n, the bow r px from it in the direction of deg (0 = forward, 90 = straight down). */
const aim = (deg: number, n: Pt, r: number, o: Partial<Rig> = {}) => p({ ang: rad(deg - 90), hand: [n[0] + r * Math.cos(rad(deg)), n[1] + r * Math.sin(rad(deg))], far: [n[0] - NEAR[0], n[1] - NEAR[1]], ...o });
/** The bow hand at h, the bow aiming at deg, the drawing hand at n. */
const hold = (h: Pt, deg: number, n: Pt, o: Partial<Rig> = {}) => p({ ang: rad(deg - 90), hand: h, far: [n[0] - NEAR[0], n[1] - NEAR[1]], ...o });
const rest = p({ sway: [0, -1] }); // idle frame 0, hem and all
const QUIVER: Pt = [7, 13];

// 1: she gathers herself, then shoulders back, chest out and chin up as the wings burst open; the dip, the push off, up and backward with the legs still reaching for the ground in front
const gather = hold([25, 18], 5, [9, 24], { ...G, bob: 2, lean: 1, head: [1, 0], nod: 1, nf: [-1, 0], ff: [1, 0] });
const chest = hold([27, 20], 15, [4, 23], { ...G, lean: 2, head: [-3, 0], nod: -1, nf: [-2, 0], ff: [2, 0], sway: [3, -1], tail: [-1, 0] });
const dip = hold([26, 18], 30, [6, 25], { ...G, bob: 3, lean: 1, head: [1, 0], nod: 1, nf: [-3, 0], ff: [3, 0], sway: [-1, -2] });
const push = hold([25, 20], 25, [5, 25], { ...AIR, bob: -2, lean: 0, head: [0, -1], nod: -1, nf: [0, 0], ff: [0, 0], sway: [0, 1], tail: [0, 1] });
const soar = hold([27, 19], 10, [5, 24], { ...AIR, bob: -2, lean: -2, head: [-1, 0], nod: -1, nf: [5, 0], ff: [6, 3], sway: [-1, 1], tail: [-1, 1] });

// 2: the volley. Bent over the target she takes an arrow from the quiver, nocks it, snaps it back to her cheek and lets go on SHOTS, aiming (STEEP, degrees below level) at the target from where luminous.ts' arc has her then; the legs tread the air
const CHEEK: Pt = [12, 16], REACH = 15, STEEP = [51, 57, 65, 73, 80];
const tread = (f: number) => { const a = (Math.PI * (f - 30)) / 8; return { ...AIR, nf: [-8 + 1.5 * Math.sin(a), 2 + 1.2 * Math.cos(a)] as Pt, ff: [-1 + 2 * Math.cos(a), 3 + 1.5 * Math.sin(a)] as Pt, bob: 0.7 * Math.sin(a / 2), sway: [1.5 + Math.sin(a), 1 * Math.cos(a)] as Pt, tail: [0, 0.8 * Math.sin(a)] as Pt }; };
const volley = SHOTS.flatMap((s, i): Key<Rig>[] => {
  const deg = STEEP[i], at = (r: number): Pt => [CHEEK[0] + r * Math.cos(rad(deg)), CHEEK[1] + r * Math.sin(rad(deg))], bowAt = at(REACH), tuck = i === 4 ? { nf: [-4, 4] as Pt, ff: [3, 6] as Pt } : {}; // under the last shot she already draws up her legs for the kick
  const key = (f: number, n: Pt, o: Partial<Rig>, e?: Key<Rig>[2]): Key<Rig> => [f, hold(bowAt, deg, n, { ...tread(f), lean: 4, nod: 1, ...o }), e];
  return [
    key(s - 6, QUIVER, { lean: 3, head: [-1, 0] }, ELIN), key(s - 5, at(9), { lean: 5, fx: 2 }, ELIN), key(s - 2, CHEEK, { pull: 0.8, fx: 2 }, EOUT), key(s - 1, at(-0.6), { ...tuck, pull: 1, fx: 2, lean: 3 }),
    key(s, at(-5), { ...tuck, fx: 4, lean: 5 }, ELIN), key(s + 1, at(-8), { ...tuck, fx: 4, lean: 2, head: [-1, 0], bob: -1 }, ELIN),
  ];
});
const kick = hold([29, 10], -50, [5, 24], { ...AIR, bob: -1, lean: -3, head: [-1, 0], nod: -2, nf: [12, 4], ff: [11, 8], sway: [-2, -2], tail: [1, 1] });

// 3: quite still at the top; then, slowly, the bow straight down, the last arrow on the string and back to her cheek, the body wound up over it
const apex = hold([26, 20], 5, [5, 21], { ...AIR, bob: -1, nf: [1, -2], ff: [-3, -2], sway: [1, -2] });
const over = { ...AIR, lean: 7, nod: 1.6, head: [0, 1] as Pt, nf: [-10, 3] as Pt, ff: [-9, 4] as Pt };
const full = aim(90, [13, 16], 14, { ...over, pull: 1, fx: 3 });

// 4: the hand flies back, she is thrown up a little, and hangs there looking after the arrow
const loosed = hold([13, 31], 90, [-3, 7], { ...over, bob: -3, lean: 6, nod: 1, fx: 4, sway: [3, -2], tail: [-1, -2] });
const after = hold([16, 29], 80, [0, 16], { ...AIR, lean: 5, nod: 1.6, head: [0, 1], nf: [-8, 2], ff: [-6, 5] });

// 5: the wings are gone: she comes loose, drops feet first, lands on one knee with the bow angled down, rises
const limp = hold([25, 23], 55, [4, 20], { ...AIR, lean: 2, nod: 0, head: [0, 0], nf: [-3, -1], ff: [-1, 2], sway: [1, 0] });
const drop = hold([25, 16], 20, [3, 14], { ...AIR, bob: -1, lean: 1, nod: 1, head: [0, 0], nf: [-1, -2], ff: [0, -1], sway: [0, -4], tail: [0, -3] });
const kneel = hold([30, 19], 55, [6, 21], { ...G, two: 1, bob: 4, lean: 2, nod: 1 });

export const crush: Clip = [
  [0, rest], [1, { ...gather, bob: 1, nod: 0, head: [0, 0] }, ELIN], [3, gather], [7, chest, EOUT], [12, { ...chest, head: [-3, -1], far: [-7, -2], hand: [28, 18], tail: [-1, 1], sway: [4, -3] }],
  [16, dip], [21, { ...dip, bob: 4, far: [-6, -1], hand: [26, 17], head: [2, 0], sway: [1, -3] }], [22, { ...dip, bob: 2 }, ELIN], [23, push, ELIN], [26, soar, EOUT], [30, { ...soar, lean: 0, bob: -1, nod: 0, nf: [0, 0], ff: [3, 2] }],
  ...volley, [72, { ...kick, lean: 0, nod: -1, hand: [27, 17], ang: rad(-90), nf: [4, 3], ff: [7, 5] }, ELIN], [74, kick, EOUT], [75, { ...kick, bob: -2 }],
  [78, apex, EOUT], [85, apex], [90, hold([21, 26], 60, QUIVER, { ...over, lean: 4, nf: [-6, 0], ff: [-5, 1] })], [94, hold([13, 30], 90, [13, 23], { ...over, lean: 6, nf: [-9, 2], ff: [-7, 4], fx: 3, sway: [2, -1] })], [103, { ...full, tail: [0.6, 1], sway: [0.4, 0] }], [105, { ...full, far: [3, -8], tail: [1, 1], sway: [-1, 1], nf: [-10.8, 3.8] }, ELIN],
  [106, { ...loosed, bob: -1, far: [-6, -11], lean: 7 }, ELIN], [108, loosed, EOUT], [112, { ...loosed, bob: -2, far: [-13, -12] }], [117, { ...after, bob: -1 }], [122, after], [128, { ...after, far: [-8, -4], hand: [17, 28], br: 1, tail: [0, 1] }],
  [136, limp], [138, drop, EIN], [139, { ...drop, bob: 0, nf: [-1, 0], ff: [1, 0], hand: [25, 18] }, ELIN], [140, { ...kneel, bob: 5, hand: [30, 20], far: [-6, -4], sway: [0, -3], tail: [0, -2] }, ELIN], [142, { ...kneel, bob: 5, shut: 1 }], [144, kneel],
  [145, { ...kneel, bob: 3, nod: 0 }], [146, hold([26, 18], 35, [9, 23], { ...G, bob: 3, lean: 1, nf: [-2, 0], ff: [3, 0], sway: [0, -1] }), ELIN], [147, hold([24, 19], 20, [10, 23], { ...G, bob: 1, sway: [0, -1] }), ELIN], [148, rest, ELIN], [149, rest],
];

const PLACES = { bob: 0, lean: 0, br: 0, hand: [22, 22] as Pt, ang: -1.03, far: [0, 0] as Pt };
const placed = track(PLACES, (crush as Key<Rig>[]).map(([f, o, e]): Key<typeof PLACES> => [f, Object.fromEntries(Object.entries(o).filter(([k]) => k in PLACES)), e]), []);
/** Where things are on frame f of the clip, in px from her soles (the anchor), x the way she looks, y up: the bow hand, the drawing hand (the arrow's nock while it is on the string), the place between
 *  her shoulders where the wings grow, and the way she aims (radians, 0 = ahead, negative = down). The point of a nocked arrow is 4 px past the bow hand, that of the last one 6. */
export function placesAt(f: number): { bow: Pt; hand: Pt; back: Pt; aim: number } {
  const p = placed(f), X = Math.round(p.lean), Y = Math.round(p.bob), cy = Y + Math.round(p.br), at = (x: number, y: number): Pt => [x - 17, 30 - y];
  return { bow: at(Math.round(p.hand[0]) + X, Math.round(p.hand[1]) + Y), hand: at(NEAR[0] + Math.round(p.far[0]) + X, NEAR[1] + Math.round(p.far[1]) + cy), back: at(10 + X, 19 + cy), aim: -p.ang - Math.PI / 2 };
}
