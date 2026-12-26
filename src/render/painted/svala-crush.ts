// Svala's part in her Soul Crush, Blackwing Hex: 150 frames on 48x48 cells (paintedCrush), frame f = her pose on the cinematic's frame f (blackwing-time.ts; the
// stage shows clock(f)). Only posing, facing right, her soles on the ground throughout: crows, sigil, swarm and all light are blackwing.ts' draw(). Her staff is in the near hand.
import { EIN, ELIN, EOUT, Key, Pt, track } from '../keys';
import { END, FOCUS, SHRED, SIGIL } from '../blackwing-time';
import type { Clip, Kit, Px, Rig } from './engine';

const UP = -Math.PI / 2, R = Math.round, clamp = (t: number) => Math.min(1, Math.max(0, t)), mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The staff alone, columns 9-13 of rows 1-30 of the still: crook and crystal, silver binding, shaft. svala.ts draws with it too. */
export const STAFF = ['..ab', '..ef', '.ef.e', 'ef..e', '.pqrw', '.vssw', '.ezs', '...C', '...C', '..CF', '..eJ', ...'wCCpwCCwCpCwCCwCwCC'].map(r => r.padStart(r.length > 1 ? 0 : 4, '.').padEnd(5, '.'));
export const HAND = ['HHS', 'TPS'], GLOW = ['', 'E', 'M', 'N', 's', 'r']; // the fist round the staff; how bright a spark is
/** The loose sparks around the staff in the still: x, y, brightness (GLOW), the way it flares (1 rising, -1 falling at frame 0). */
export const SPARKS = [[8, 5, 3, 1], [14, 5, 4, -1], [8, 9, 1, 1], [10, 9, 4, 1], [10, 10, 4, -1], [10, 14, 2, -1], [13, 13, 4, 1], [13, 14, 3, -1], [14, 14, 4, -1]];
/** How bright a spark is on tick t of its 30. */
export const flare = (lit: number, way: number, t: number) => R(2.4 + 2.4 * Math.cos((2 * Math.PI * t) / 30 - way * Math.acos((lit - 2.4) / 2.4)));

// Her own use of the Rig here: arm = the free hand's shift from where it hangs, fx = how she holds it (FREE), two = how far it has come to the staff (which it holds far[0] px above the other one), back = 1 staff and arm behind her, 2 the staff
// stands on the ground and the hand slides on it; tip = how far the hand has slid up the staff; fy = how much the staff is foreshortened (0-1); wind = [how hard the robe blows 0-1, its clock]; pull = the sparks' clock
const FREE = [['.HH', 'SPP'], ['H.H', 'HHP', '.SP'], ['.HH', 'HPH', 'SP.'], ['H.H.', 'HHH.', '.PHH', '.S..'], ['HSHS', 'HHHP', 'TTST']]; // hanging, two of the weaving, a claw, a fist
const HUNG: Pt = [22, 24]; // the free hand of the still
/** The robe from the belt to the hem, spread out: rows 22-28, columns 8-22. */
const ROBE = ['c2Vcm3112FJd34X', '12Vcm3114FnyG4X', '11V3m3214FnyG44', '211cm3114FgyG41', '211Vc3144FnyG41', 'c2V1cm1X4FGV441', 'd2211cZ14FFG421'];

type Hold = Pick<Rig, 'bob' | 'lean' | 'hand' | 'ang' | 'tip' | 'fy' | 'back'>;
/** The staff as she holds it: the hand, the grip's place on it, and how far along it (px, + = towards the crystal) its parts are; seen shorter where it would leave the cell or the ground. */
function staffOf(p: Hold) {
  const H: Pt = [R(p.hand[0]) + R(p.lean), R(p.hand[1]) + R(p.bob)], c = Math.cos(p.ang), s = Math.sin(p.ang), tip = p.back === 2 ? (30 - H[1]) / Math.max(0.5, -s) - 11 : p.tip;
  const room = (d: number, sign: number) => Math.min(...([[H[0], c, -3, 37], [H[1], s, -6, 30]] as const).map(([o, v, lo, hi]) => { const w = v * sign * d; return w > 0.01 ? (hi - o) / w : w < -0.01 ? (lo - o) / w : 9; }));
  const q = Math.max(0.3, Math.min(1 - p.fy, room(18 - tip, 1), p.back === 2 ? 1 : room(11 + tip, -1))), big = Math.max(q, 0.62), neck = q * (9 - tip); // the head of it hardly shrinks
  return { H, c, s, q, tip, big, neck, top: neck + 9 * big, crystal: neck + 4 * big, butt: -q * (11 + tip), at: (u: number): Pt => [H[0] + u * c, H[1] + u * s] };
}

/** The elbow between two bones, always the low way round; an arm too short to reach is stretched. */
const elbow = (a: Pt, b: Pt, l1 = 5.5, l2 = 6): Pt => {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.max(0.1, Math.hypot(dx, dy)), t = d > l1 + l2 ? (d * l1) / (l1 + l2) : (d * d + l1 * l1 - l2 * l2) / (2 * d), h = (dx > 1 ? 1 : -1) * Math.sqrt(Math.max(0, l1 * l1 - t * t));
  return [a[0] + (dx * t - dy * h) / d, a[1] + (dy * t + dx * h) / d];
};
/** An arm in its wide sleeve from the shoulder to the wrist; when it is raised the sleeve slides down to the elbow. */
function arm({ bar, ink }: Kit, from: Pt, to: Pt): Px[] {
  const e = elbow(from, to), bare = 0.6 * clamp((from[1] - to[1] - 5) / 6);
  const bone = (a: Pt, b: Pt, tex: (t: number, v: number, u: number, len: number) => string) => { const an = Math.atan2(b[1] - a[1], b[0] - a[0]), len = Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1])), lit = Math.cos(an) + 0.3 < 0 ? -1 : 1; return bar(a, an, (u, v) => { const q = u >= -0.5 && u <= len ? tex(u / len, v * lit, u, len) : ''; return q ? ink(q) : -1; }); };
  return [
    ...bone(from, e, (_, v) => (Math.abs(v) < 1.4 ? (v < -0.5 ? 'V' : v < 0.5 ? '1' : '2') : '')),
    ...bone(e, to, (t, v, u, len) => { const cuff = 1 - bare, w = Math.abs(v); return t > cuff ? (w < 0.9 ? (v < 0 ? 'H' : 'P') : '') : w < 1.3 + (0.9 * t) / cuff ? (u > cuff * len - 1.4 ? 'X' : v < -0.5 ? 'V' : v < 0.6 ? '1' : '2') : ''; }),
  ];
}

/** Every frame of the crush but the first and the last (Rig.free): the parts of the still over a bent body, the robe spread and blown, both arms and the staff wherever the painted ones cannot follow. */
export function weave(k: Kit, p: Rig) {
  const { X, Y, cy, hd, ink, set, stamp, solid, bar, legs } = k, st = staffOf(p), { H, s } = st, nod = (x: number, y: number): Pt => [((14 - Math.max(2, y)) / 8) * p.nod, ((x - 16) / 9) * p.nod];
  const upright = p.back !== 1 && Math.abs(p.ang - UP) < 0.06 && Math.abs(H[0] - X - 12) < 3 && Math.abs(H[1] - Y - 19) < 5 && st.q > 0.97, hung = Math.abs(p.arm[0]) < 2.5 && Math.abs(p.arm[1]) < 2.5 && p.two < 0.1 && p.fx === 0;
  const near: Pt = [13 + X, 18.5 + cy], far: Pt = [19 + X, 19 + cy], grip = st.at(p.far[0] * st.q), F: Pt = [mix(HUNG[0] + p.arm[0] + X, grip[0], p.two), mix(HUNG[1] + p.arm[1] + cy, grip[1], p.two)].map(R) as Pt;

  const staff = () => {
    const m = (st.top + st.butt) / 2;
    solid(bar(st.at(m), p.ang, (u, v) => { u += m; const r = u >= st.neck ? 9 - (u - st.neck) / st.big : 18 - st.tip - u / st.q, q = STAFF[R(r)]?.[R(v) + 3] ?? '.'; return q === '.' ? -1 : ink(q); }).filter(([, y]) => y < 30));
    for (const [x, y, lit, way] of SPARKS) { // they turn with the staff
      const b = flare(lit, way, p.pull), along = 19 - y, u = along > 9 ? st.neck + (along - 9) * st.big : (along - st.tip) * st.q, [i, j] = st.at(u);
      if (b > 0) set(R(i - (x - 12) * s), R(j + (x - 12) * st.c), ink(GLOW[b]));
    }
    const tw = p.pull % 15, [i, j] = st.at(st.crystal);
    if (tw > 7 && tw < 13) set(R(i), R(j), ink('n'));
  };
  const fist = () => solid(HAND.flatMap((row, j) => [...row].map((q, i): Px => [H[0] + i - 1, H[1] + j, ink(q)])));
  const holding = () => {
    if (upright) { stamp('A', H[0] - 12, H[1] - 19); staff(); stamp('N', H[0] - 12, H[1] - 19); return; }
    staff(); solid(arm(k, near, [H[0], H[1] + 0.5])); fist();
  };
  const free = () => {
    if (hung) { stamp('F', X + R(p.arm[0]), cy + R(p.arm[1])); return; }
    const hand = p.two > 0.6 ? HAND : FREE[p.fx];
    solid([...arm(k, far, F), ...hand.flatMap((row, j) => [...row].flatMap((q, i): Px[] => (q === '.' ? [] : [[F[0] + i - 1, F[1] + j - 1, ink(q)]])))]);
  };

  if (p.back === 1) holding();
  stamp('U', hd[0], hd[1], nod);
  stamp('T', hd[0], hd[1], (x, y) => { const t = clamp(((x < 8 ? 12 : y) - 4) / 9) * clamp((14 - x) / 3), n = nod(x, y); return [n[0] + p.tail[0] * t, n[1] + p.tail[1] * t]; });
  legs();
  if (p.wind[0] < 0.04 && Y < 2 && Math.max(...p.nf.map(Math.abs), ...p.ff.map(Math.abs)) < 3.2) stamp('K', 0, 0, (_, y) => { const t = clamp((y - 21) / 6); return [mix(X, X * 0.7 + p.sway[0], t), Y * (1 - t)]; });
  else robe(k, p);
  stamp('B', X, cy);
  if (p.two < 0.1) free();
  stamp('H', hd[0], hd[1], nod);
  if (p.shut) for (const [x, y, q] of [[15, 12, 'P'], [20, 12, 'P'], [15, 13, 'c'], [16, 13, 'c'], [19, 13, 'c'], [20, 13, 'c'], [15, 14, 'P'], [20, 14, 'H']] as const) { const [i, j] = nod(x, y); set(x + hd[0] + R(i), y + hd[1] + R(j), ink(q)); }
  if (p.back !== 1) holding();
  if (p.two >= 0.1) free();
}

/** The robe drawn anew from the belt to the hem: wider the harder it blows and the deeper she crouches, over both feet, its hem in waves; the pale stole down its middle swings a beat behind (tail). */
function robe({ X, Y, solid, ink }: Kit, p: Rig) {
  const [blow, t0] = p.wind, top = 22 + Y, low = Math.min(29.5, 28 + Math.max(0, Y) * 0.5), light = Math.min(1, Math.max(0.5, 1.4 - Y * 0.25)), px: Px[] = [], wave = (x: number, d: number) => Math.sin(t0 * 0.55 + x * 0.55 + d);
  for (let y = top - 1; y < 30; y++) for (let x = -5; x < 38; x++) {
    const hem = low - light * blow * (1.6 + 1.6 * wave(x, 0) + Math.abs(x - 15 - X * 0.5) * 0.12) + p.sway[1] * 0.5, t = clamp((y - top) / Math.max(2, hem - top)), t2 = t ** 1.4;
    if (y > hem) continue;
    const l = 10 + X * (1 - t) - t2 * (2 + Math.max(0, Y) * 0.7 + blow * (3.5 + 1.2 * wave(y * 2, 1))) + t2 * (p.sway[0] + Math.min(0, p.nf[0] + 1)), r = 21 + X * (1 - t) + t2 * (1 + Math.max(0, Y) * 0.5 + blow * (1.5 + wave(y * 2, 3))) + t2 * (p.sway[0] + Math.max(0, p.ff[0]) * 0.6);
    if (x < l || x > r) continue;
    const c = ((x - l) / (r - l)) * 14, bend = p.tail[0] * 0.8 * t * Math.max(0, 1 - Math.abs(c - 9) / 5);
    px.push([x, y, ink(ROBE[R(t * 6)][R(Math.min(14, Math.max(0, c - bend)))])]);
  }
  solid(px);
}

const p = (o: Partial<Rig>) => o, G = { free: 1, ground: 1 } as const;
/** The free hand at (x, y) of the still's grid, before the body's own shift. */
const at = (x: number, y: number): Pt => [x - HUNG[0], y - HUNG[1]];
const back2 = { nf: [-2, 0] as Pt, ff: [-1, 0] as Pt }; // the step back she stands on

// 1: the staff lifted and tapped down; planted while the free hand weaves; both arms up as the feathers rise
const lifted = p({ ...G, ...back2, lean: -1, hand: [12, 15], tip: 0, arm: at(24, 19) });
const tapped = p({ ...G, ...back2, lean: -1, bob: 1, hand: [12, 18], back: 2, arm: at(26, 15), fx: 1 });
const weaving = p({ ...tapped, bob: 0, hand: [12, 18] });
const risen = p({ ...G, ...back2, lean: -1, head: [0, -1], nod: -1, hand: [8, 11], ang: UP - 0.25, tip: 1, arm: at(28, 9), fx: 3, wind: [0.7, 0], sway: [0, -1], tail: [-1, -2] });

// 2: over the shoulder and across to the front; from high in front back across her; drawn back and straight ahead. The free hand curls before each and is flung open with it
const cock1 = p({ ...G, bob: 2, lean: -2, hand: [9, 13], ang: -2.3, tip: 3, nf: [-3, 0], ff: [0, 0], arm: at(23, 18), fx: 1, wind: [0.2, 0], sway: [2, 0], tail: [1, 0] });
const slash1 = p({ ...G, bob: 2, lean: 3, hand: [22, 18], ang: -0.28, tip: 4, nf: [-4, 0], ff: [3, 0], arm: at(27, 7), fx: 3, wind: [0.35, 0], sway: [-2, 0], tail: [-2, -1] });
const cock2 = p({ ...G, bob: 0, lean: 2, hand: [25, 14], ang: -0.85, tip: 3, nf: [-4, 0], ff: [3, 0], arm: at(23, 19), fx: 1, wind: [0.2, 0], sway: [-1, 0] });
const slash2 = p({ ...G, bob: 3, lean: 1, hand: [8, 21], ang: -3.28, tip: 5, nf: [-4, 0], ff: [3, 0], arm: at(31, 16), fx: 3, wind: [0.35, 0], sway: [2, -1], tail: [2, -1] });
const cock3 = p({ ...G, bob: 3, lean: -2, hand: [8, 19], ang: -0.06, tip: -2, nf: [-4, 0], ff: [1, 0], arm: at(26, 13), fx: 1, wind: [0.2, 0], sway: [2, 0], tail: [1, 0] });
const lunge = p({ ...G, bob: 4, lean: 4, head: [1, 0], hand: [22, 17], ang: -0.16, tip: 3, nf: [-3, 0], ff: [6, 0], arm: at(26, 6), fx: 3, wind: [0.25, 0], sway: [0, -1], tail: [-3, -2] });
const caught = p({ ...G, bob: 0, lean: 0, hand: [25, 22], ang: UP, tip: -2, nf: [-3, 0], ff: [2, 0], two: 1, far: [5, 0], arm: at(24, 18), wind: [0.1, 0] });

// 3: the staff turns over her head (WHIRL), the free hand winds upward, then claws at the target while the storm grows
const over = p({ ...G, bob: 2, lean: -1, nod: -1, hand: [11, 3], ang: 0, tip: 3.5, nf: [-3, 0], ff: [2, 0], arm: at(28, 7), fx: 3, wind: [0.35, 0] });
const storm = p({ ...over, bob: 3, lean: 1, head: [1, 0], arm: at(30, 14) });

// 4: both hands on the staff, held across her; in the slow frames everything only drifts
const across = p({ ...G, bob: 2, lean: 0, hand: [15, 22], ang: -0.85, tip: -5, two: 1, far: [7, 0], nf: [-4, 0], ff: [4, 0], arm: at(22, 18), wind: [0.8, 0], sway: [-1, -1], tail: [-2, -2] });
const drift = p({ ...across, bob: 1, lean: -1, head: [0, -1], hand: [16, 21.6], ang: -0.96, far: [6, 0], wind: [1, 0], sway: [-2, -2], tail: [-3, -4] });

// 5: up, and the butt into the ground; the fist; the wind of the burst; and rest
const heave = p({ ...G, bob: -1, lean: -1, head: [0, -1], nod: -1, hand: [9, 11], ang: UP, tip: 1, nf: [-4, 0], ff: [3, 0], arm: at(28, 10), fx: 3, wind: [0.6, 0], sway: [0, 1], tail: [0, 1] });
const slam = p({ ...G, bob: 5, lean: 2, head: [1, 1], nod: 1, hand: [6, 16], ang: UP, back: 2, nf: [-4, 0], ff: [5, 0], arm: at(28, 17), fx: 4, wind: [1, 0], sway: [-1, -2], tail: [-3, -5] });

const keys: Key<Rig>[] = [
  [0, {}], [1, { ...G, bob: 1, hand: [12, 18] }, ELIN], [4, { ...G, lean: -1, hand: [12, 16], nf: [-2, 1.4], arm: [0, -1] }], [6, { ...G, lean: -1, hand: [12, 15], nf: [-2, 0], ff: [-1, 1], arm: [2, -3] }], [8, lifted], [9, { ...lifted, hand: [12, 16] }, EIN], [10, tapped, ELIN], [11, tapped], [13, weaving], [24, weaving],
  [26, { ...weaving, back: 0, tip: 1, bob: 2, hand: [11, 17], arm: at(25, 20), wind: [0.1, 0] }], [30, risen, EOUT],
  [33, cock1], [34, slash1, ELIN], [35, { ...slash1, ang: 0.08 }, ELIN], [38, { ...slash1, ang: 0.2, hand: [21, 18], lean: 2, arm: at(28, 12), sway: [0, 0], tail: [0, 0] }, EOUT], [44, cock2], [45, { ...cock2, ang: -0.7, hand: [25, 13] }],
  [46, slash2, ELIN], [47, { ...slash2, ang: -3.36 }, ELIN], [50, { ...slash2, ang: -3.4, hand: [8, 20], arm: at(30, 18), sway: [0, 0], tail: [0, 0] }, EOUT], [53, { ...cock3, bob: 2, lean: -1, hand: [8, 15], ang: -1.8, tip: 1 }], [56, cock3], [57, { ...cock3, hand: [7, 20], lean: -3 }],
  [58, lunge, ELIN], [59, { ...lunge, br: 1 }], [61, { ...lunge, lean: 3, bob: 3, arm: at(27, 11) }], [62, { ...lunge, lean: 2, bob: 2, hand: [21, 19], ang: 0.35, nf: [-3, 0], ff: [4, 0], arm: at(27, 13) }, ELIN],
  [63, { ...lunge, lean: 1, bob: 1, hand: [20, 17], ang: 1, tip: 5, back: 1, nf: [-3, 0], ff: [3, 0], arm: at(27, 14), sway: [0, 0] }, ELIN], [64, { ...lunge, lean: 1, bob: 1, hand: [13, 17], ang: 2, tip: 6, back: 1, nf: [-3, 0], ff: [2, 0], arm: at(27, 15) }, ELIN],
  [65, { ...lunge, lean: 0, bob: 1, hand: [12, 19], ang: 2.8, tip: 4, back: 1, nf: [-3, 0], ff: [2, 0], arm: at(27, 15) }, ELIN], [66, { ...lunge, lean: 0, bob: 1, hand: [12, 18], ang: 3.75, tip: 3.5, back: 1, nf: [-3, 0], ff: [2, 0], arm: at(26, 16) }, ELIN], [67, { ...caught, two: 0, hand: [23, 20], ang: 4.45, tip: 0, arm: at(27, 18), bob: 1 }, ELIN], [68, { ...caught, ang: UP + 2 * Math.PI, bob: 1 }, ELIN],
  [69, caught], [70, { ...caught, two: 0.5, hand: [24, 15], ang: -1.2 }, ELIN], [71, { ...over, bob: 1, hand: [18, 6], ang: -0.4, fx: 0, arm: at(25, 21) }, ELIN], [72, { ...over, bob: 1, hand: [12, 5], fx: 0, arm: at(26, 20) }], [80, over], [84, storm], [105, { ...storm, wind: [0.95, 0] }],
  [107, { ...storm, bob: 2, hand: [10, 12], ang: -0.9, tip: -1, wind: [0.8, 0], arm: at(27, 15), nod: 0, head: [0, 0] }], [110, across, EOUT], [115, { ...across, bob: 3, lean: 1, wind: [0.9, 0] }], [124, { ...drift }, ELIN],
  [125, { ...drift, two: 0, tip: -2, hand: [10, 19], ang: -1.1, arm: at(24, 17) }], [127, heave, EOUT], [128, { ...heave, bob: 1, hand: [8, 14], sway: [-1, -2], tail: [-3, -6] }, ELIN], [129, { ...slam, bob: 4, wind: [0.5, 0] }, ELIN], [130, { ...slam, wind: [0.8, 0] }], [131, slam, ELIN],
  [134, { ...slam, bob: 4, wind: [0.8, 0], tail: [-3, -3], arm: at(27, 17) }], [138, { ...slam, bob: 3, lean: 1, nod: 0, wind: [0.3, 0], tail: [-1, 0], sway: [0, 0], arm: at(27, 18) }],
  [142, { ...G, bob: 1, lean: 0, hand: [10, 18], back: 2, nf: [-2, 0], ff: [2, 0], arm: at(25, 21), fx: 0, wind: [0, 0], tail: [0, 1] }], [145, { ...G, hand: [12, 18], back: 2, nf: [-1, 0], ff: [0, 0], arm: [1, -1] }], [148, G], [149, {}],
];

const REST: Rig = { bob: 0, lean: 0, br: 0, head: [0, 0], hand: [12, 19], ang: UP, nf: [0, 0], ff: [0, 0], sway: [0, 0], tail: [0, 0], tip: 0, shut: 0, rot: 0, fy: 0, flip: 0, kneel: 0, two: 0, back: 0, wind: [0, 0], arm: [0, 0], far: [0, 0], nod: 0, free: 0, ground: 0, pull: 0, fx: 0 };
const posed = track(REST, keys, ['fx', 'back', 'free', 'ground', 'shut']);
/** The staff turning level over her head, seen from a little below: a whole turn on 72-80, one and a half more, ever faster, on 81-105. */
const whirl = (f: number) => { const u = (f - 80) / 25, a = 2 * Math.PI * (f < 80 ? (f - 72) / 8 : 1.5 * u * (0.6 + 0.4 * u)), x = Math.cos(a), y = 0.34 * Math.sin(a); return { ang: Math.atan2(y, x), fy: 1 - Math.hypot(x, y) }; };
/** One pose a frame: the keyed one with the turning staff, the weaving and winding hand, the storm in the robe and the sparks' clock over it. */
function poseAt(f: number): Rig {
  const q = { ...posed(f) }, add = (x: number, y: number) => { q.arm = [q.arm[0] + x, q.arm[1] + y]; };
  q.pull = f < END - 1 ? f : 0;
  if (!q.free) return q;
  q.wind = [q.wind[0], f < 116 ? f : f < 125 ? 116 + (f - 116) / 3 + 0.2 : f - 6]; // a third of the speed while she holds
  if (f > 9 && f < 27) { const a = (2 * Math.PI * (f - 10)) / 8, r = clamp((f - 9) / 3) * clamp((27 - f) / 2); add(2.4 * r * Math.sin(a), 2 * r * (1 - Math.cos(a))); q.fx = f < SIGIL ? 1 : 1 + (((f - SIGIL) >> 2) & 1); }
  if (f > 71 && f < 106) Object.assign(q, whirl(f));
  if (f > 69 && f < 81) { const u = (f - 69) / 11, a = 4 * Math.PI * u; add(4 * Math.sin(a) * (1 - u * 0.6), 0); if (f > 71) q.fx = 1 + ((f >> 1) & 1); }
  if (f >= SHRED && f < FOCUS) { const u = (f - SHRED) / 24; add((1 + u) * Math.sin(f * 1.9), (0.6 + u) * Math.cos(f * 1.3)); q.lean += 1.1 * Math.sin(f * 0.42); q.bob += 0.6 * Math.sin(f * 0.84); q.tail = [-2 + 1.5 * Math.sin(f * 0.5), -1 - 3 * u + Math.cos(f * 0.5)]; q.sway = [1.4 * Math.sin(f * 0.42 - 1), -u]; }
  if (f >= FOCUS && f < 116) { q.tail = [q.tail[0] + Math.sin(f * 0.8), q.tail[1] + 0.8 * Math.cos(f * 0.8)]; }
  return q;
}

export const crush: Clip = Array.from({ length: END }, (_, f): Key<Rig> => [f, poseAt(f), ELIN]);

/** Where things are on frame f of the clip, in px from her soles (the anchor), x the way she looks, y up: the staff's upper end, its crystal, its butt, the free (left) hand, and the middle of her back. */
export function placesAt(f: number): { tip: Pt; crystal: Pt; butt: Pt; hand: Pt; back: Pt } {
  const q = poseAt(Math.min(END - 1, Math.max(0, R(f)))), st = staffOf(q), X = R(q.lean), cy = R(q.bob) + R(q.br), px = ([x, y]: Pt): Pt => [R(x) - 16, 30 - R(y)], grip = st.at(q.far[0] * st.q);
  return { tip: px(st.at(st.top)), crystal: px(st.at(st.crystal)), butt: px(st.at(st.butt)), hand: px([mix(HUNG[0] + q.arm[0] + X, grip[0], q.two), mix(HUNG[1] + q.arm[1] + cy, grip[1], q.two)]), back: px([11 + X, 19 + cy]) };
}
