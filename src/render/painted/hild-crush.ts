// Hild's part in her Soul Crush, Sanctified Verdict: 150 frames on 48x48 cells (paintedCrush), frame f = her pose on the cinematic's frame f (sanctified-time.ts; the stage shows clock(f)).
// Only posing, facing right: where she stands and floats is sanctified.ts' leaderAt, and all light, on the staff's head and over her palm too, is its draw(). The staff's head follows that module's CREST.
import { ELIN, EOUT, Key, Pt, track } from '../keys';
import { COMMAND, GATHER, RIBBONS, SOLAR } from '../sanctified-time';
import type { Clip, Kit, Px, Rig } from './engine';
import { mix } from './ylva-bow';

/** One pose. Points are fixed in the cell, whatever the body does: px from her soles, x the way she looks, y up. */
interface Pose {
  crest: Pt; ang: number; grip: number; low: number; // the staff: its head, where that points (degrees, 0 = ahead, -90 = up), how far behind it the staff hand and (two = 1) the left hand hold it
  left: Pt; two: number; // the left hand where it is free; its way from there (0) to the staff (1)
  lean: number; bob: number; head: Pt; nod: number; shut: number; nf: Pt; ff: Pt; sway: Pt; tail: Pt; // as in Rig
  toes: number; cloth: number; hair: number; // up on her toes, robe and sash blown out, hair blown up (0-1 each)
  free: number; // 0: exactly the painted figure (first and last frames)
}
const REST: Pose = { crest: [9, 21], ang: -80, grip: 11, low: 14, left: [-6, 8], two: 0, lean: 0, bob: 0, head: [0, 0], nod: 0, shut: 0, nf: [0, 0], ff: [0, 0], sway: [0, 0], tail: [0, 0], toes: 0, cloth: 0, hair: 0, free: 1 };
const p = (o: Partial<Pose>) => o;

// 1: the staff before her face in both hands, brow bowed to it, eyes shut; then up over her head, the left hand under its foot until it lets go and opens to the sky as the breeze comes
const pray = p({ crest: [7, 25], ang: -90, grip: 11, low: 15, two: 1, head: [0, 1], nod: 1, shut: 1, bob: 1 });
const lift = p({ crest: [7, 34], ang: -90, grip: 12, low: 19, two: 1, bob: -1, nod: -1, left: [-4, 16] });
const open = p({ ...lift, two: 0, left: [-13, 22], head: [-1, 0], tail: [0, -1], sway: [1, -1] });
// 2 and 3: one step, the wide sweep from overhead to low in front, then levelled at the target over her open left palm
const stride = p({ lean: 2, nf: [-1, 0], ff: [2, 0], sway: [2, -1] });
const aimed = p({ ...stride, crest: [21, 17], ang: -37, grip: 14.5, left: [10, 14], hair: 0.3, cloth: 0.2 });
// 4: drawn in, then upright in both hands while she rises on her toes, face to the sky, everything that is cloth blown out
const drawn = p({ crest: [7, 25], ang: -90, grip: 11, low: 15, two: 1, left: [2, 12], hair: 0.3, cloth: 0.25, nod: 0.6 });
const float = p({ crest: [7, 30], ang: -90, grip: 14, low: 18, two: 1, left: [2, 14], toes: 1, bob: -2, head: [-1, 0], nod: -1, cloth: 1, hair: 0.95 });
// 5: the head of the staff swept down to the ground before her, the left arm thrown back; down again, the left hand over her heart, eyes shut
const command = p({ crest: [17, 4], ang: 66, grip: 12, left: [-12, 13], toes: 1, lean: 2, bob: 0, head: [0, 0], nod: 1, cloth: 1, hair: 0.9 });
const heart = p({ left: [0, 12], shut: 1, nod: 0.6, bob: 1 });

const keys: Key<Pose>[] = [
  [0, { free: 0 }], [1, p({ crest: [9, 22], ang: -83, left: [-4, 9] })], [5, { ...pray, nod: 0.6, bob: 0 }], [9, { ...pray, sway: [1, -1] }], [12, { ...pray, sway: [2.4, -1] }], [15, { ...pray, shut: 0, nod: 0.4, crest: [7, 27], bob: 2 }],
  [21, lift], [24, { ...lift, two: 0, left: [-8, 19], cloth: 0.2, hair: 0.2 }], [27, { ...open, cloth: 0.5, hair: 0.65 }], [30, { ...open, cloth: 0.6, hair: 0.8 }],
  [35, { ...stride, crest: [16, 30], ang: -61, grip: 13, left: [-9, 13], lean: 1, hair: 0.55, cloth: 0.4, nf: [0, 0], ff: [2, 1] }], [40, { ...stride, crest: [21, 20], ang: -32, grip: 13.5, left: [1, 10], hair: 0.4, cloth: 0.3 }], [43, { ...stride, crest: [21, 12], ang: -5, grip: 13, left: [7, 11], bob: 1, hair: 0.35, cloth: 0.3 }],
  [46, aimed], [53, { ...aimed, tail: [0, -1], sway: [1, -1] }], [60, aimed], [74, { ...aimed, hair: 0.5, cloth: 0.35, bob: -1 }], [88, aimed],
  [91, { ...drawn, crest: [12, 23], ang: -62, grip: 11, two: 0.4, lean: 1 }], [94, drawn], [96, { ...drawn, crest: [7, 26], bob: 1, nod: 0.4 }], [104, { ...float, cloth: 0.95 }], [108, float], [115, { ...float, bob: -1, head: [-1, -1], sway: [1, 0] }], [122, float],
  [125, { ...float, crest: [14, 18], ang: -22, grip: 7.5, two: 0, left: [-5, 12], lean: 1, nod: 0, bob: -1 }], [128, command, ELIN], [129, { ...command, bob: 1, lean: 3 }, ELIN], [132, { ...command, hair: 1 }], [136, { ...command, cloth: 0.75, hair: 0.65, left: [-11, 11] }],
  [138, { ...command, cloth: 0.55, hair: 0.45, left: [-7, 10], toes: 0.6 }], [141, { ...heart, crest: [16, 9], ang: 20, grip: 6, cloth: 0.3, hair: 0.25 }], [143, { ...heart, crest: [13, 14], ang: -28, grip: 6.5, bob: 2 }], [145, { ...heart, crest: [11, 20], ang: -66, grip: 9.5, nod: 0 }],
  [146, { ...heart, bob: 0, nod: 0, crest: [10, 21], ang: -78 }, ELIN], [147, p({ crest: [9, 21], left: [-2, 9] }), ELIN], [148, { free: 0 }, ELIN], [149, { free: 0 }],
];
const at = track(REST, keys, ['shut', 'free']);
/** What the wind goes by: a third of the speed in the slow motion. */
const time = (f: number) => (f < SOLAR ? f : f < COMMAND ? SOLAR + (f - SOLAR) * 0.45 : f - (COMMAND - SOLAR) * 0.55);

/** The pose on frame f: the keys, a flick of the wrist on every ribbon, a breath in the long holds. */
function pose(f: number): Pose {
  const o = at(f), since = f - (RIBBONS.filter(r => r <= f).at(-1) ?? 99), up = f < GATHER && since >= 0 ? [2, 3, 2, 1][since] ?? 0 : 0;
  return { ...o, crest: [o.crest[0], o.crest[1] + up], left: [o.left[0], o.left[1] + (up > 1 ? 1 : 0)], ang: o.ang - up };
}

const rad = (deg: number) => (deg * Math.PI) / 180, X0 = 16, Y0 = 30; // her soles in the still
const still = ([x, y]: Pt): Pt => [X0 + x, Y0 - y];
/** The point `d` px behind the staff's head. */
const along = ([x, y]: Pt, a: number, d: number): Pt => [x - d * Math.cos(a), y - d * Math.sin(a)];

/** The Rig fields as rite() below reads them: hand = the staff's head in the still's coordinates, tip and back = grip and low, arm = the free left hand, kneel = toes, pull = cloth. */
export const crush: Clip = Array.from({ length: 150 }, (_, f): Key<Rig> => {
  const { crest, ang, grip, low, left, two, toes, cloth, hair, ...o } = pose(f);
  return [f, o.free ? { ...o, hand: still(crest), ang: rad(ang), tip: grip, back: low, arm: still(left), two, kneel: toes, pull: cloth, wind: [hair, time(f)] } : { free: 0 }, ELIN];
});

const LENGTH = 19; // of the staff behind the middle of its head
/** Where things are on frame f of the clip, in px from her soles (the anchor), x the way she looks, y up: the middle of the sun on her staff, the foot of the staff, her left hand, the place between her shoulders. */
export function placesAt(f: number): { crest: Pt; tip: Pt; hand: Pt; back: Pt } {
  const o = pose(f), r = ([x, y]: Pt): Pt => [Math.round(x) + 0, Math.round(y) + 0], c = r(o.crest), a = rad(o.ang), foot = ([x, y]: Pt, d: number): Pt => [x - d * Math.cos(a), y + d * Math.sin(a)], held = foot(c, o.low);
  return { crest: c, tip: r(foot(c, LENGTH)), hand: r([mix(o.left[0], held[0], o.two), mix(o.left[1], held[1], o.two)]), back: r([-4 + Math.round(o.lean), 11 - Math.round(o.bob)]) };
}

// ---------- the drawing ----------

export type Lock = [number, Pt, Pt, Pt, Pt, Pt];
/** Her hair with room behind her: it streams back and up. Same fields as LOCKS in hild.ts. */
const LOCKS: Lock[] = [
  [2.6, [12, 7], [11, 7], [10, 12], [6, 5], [3, 0]],
  [3, [11, 14], [8, 20], [9, 25], [5, 20], [0, 17]],
  [3.2, [10, 12], [4, 17], [5, 23], [3, 14], [-2, 10]],
  [3, [10, 10], [6, 13], [4, 19], [4, 9], [0, 4]],
];
/** What hild.ts lends: the texture of the staff and the brush for loose hair (from there to here only, so that either file can be loaded first). */
export interface Lent { staff: string[]; blown(wind: Pt, hd: Pt, ink: (k: string) => number, locks: Lock[], x0: number, y0: number): Px[] }

/** The middle joint of an arm, bent to the back (side < 0) or to the front, at most |side| px. */
const elbow = (a: Pt, b: Pt, side: number): Pt => {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.max(0.01, Math.hypot(dx, dy)), h = Math.sign(side) * Math.min(Math.abs(side), Math.sqrt(Math.max(0, 49 - (d * d) / 4)));
  return [a[0] + dx / 2 - (dy * h) / d, a[1] + dy / 2 + (dx * h) / d];
};
/** A wide white sleeve from shoulder to wrist with a golden cuff that hangs down from the forearm, and the hand (palm: open, turned up). */
function sleeve({ bar, solid, ink }: Kit, from: Pt, to: Pt, side: number, far: boolean, palm: boolean, flap: number) {
  const e = elbow(from, to, side), px: Px[] = [], tones = far ? ['q', 't', 'h'] : ['w', 'q', 't'];
  for (const [a, b, wide, fore] of [[from, e, 1.3, 0], [e, to, 1.3, 1]] as const) {
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), len = Math.max(1.5, Math.hypot(b[0] - a[0], b[1] - a[1]) - fore), down = Math.cos(ang);
    px.push(...bar(a, ang, (u, v) => {
      if (u < -0.6 || u > len) return -1;
      const t = u / len, w = wide + 0.5 * fore * t, hang = fore * t * t * Math.abs(down) * (2.2 + flap), s = v * (down < 0 ? -1 : 1); // s > 0: the under side
      return s < -w || s > w + hang ? -1 : fore && u > len - 1.3 ? ink(s > 1 ? 'r' : 'g') : ink(tones[s < -0.4 ? 0 : s < 0.9 ? 1 : 2]);
    }));
  }
  const x = Math.round(to[0]), y = Math.round(to[1]), skin = palm ? [[0, 0, 'p'], [1, 0, 'p'], [2, 0, 'p'], [0, 1, 'P'], [1, 1, 'P'], [2, -1, 'p']] as const : [[0, 0, 'p'], [1, 0, 'p'], [0, 1, 'P'], [1, 1, 'i']] as const;
  solid([...px, ...skin.map(([i, j, c]): Px => [x + i, y + j, ink(c)])]);
}

const SHADE = ['w', 'q', 'l', 't', 'h', 'm', 'd', 'n'];
/** The robe blown out from the belt: the still's own panels, spread, with folds and a hem that run with the wind; her feet, toes down, under it. */
function robe({ solid, ink }: Kit, { pull: b, kneel: toes, sway, wind: [, t] }: Rig, X: number, Y: number) {
  const hem = 28 - 1.6 * toes, top = 22 + Math.min(0, Y), cx = (s: number) => 16 + X * (1 - s) - s - 0.4 * sway[0] * s, cloth: Px[] = [];
  const foot = (x: number, y: number) => { for (let j = Math.round(hem) - 1; j <= y; j++) solid([[x, j, ink(j < y ? 'e' : 'b')], [x + 1, j, ink('B')]]); };
  if (toes > 0.4) { foot(18, 28); foot(14, 29); }
  for (let y = top; y <= 30; y++) for (let x = -4; x < 40; x++) {
    const s = (y - top) / (hem - top), half = 3 + 2.4 * Math.min(1, s * 2) + b * (4.6 * s ** 1.3 + 0.9 * s * Math.sin(0.55 * t - 3 * s)), u = (x - cx(Math.min(1, s)) + b * s * 1.2) / half, end = hem + b * 1.3 * Math.sin(3.2 * u - 0.6 * t) - b * Math.abs(u) * 0.8;
    if (Math.abs(u) > 1 || y > Math.min(29, Math.round(end))) continue;
    const col = Math.min(10, Math.floor(((u + 1) / 2) * 11)), fold = Math.sin(6.5 * u + 0.6 * t + 1.1 * s) > 0.55 ? 2 : 0, k = 'rdmtlqgwwOz'[col], i = SHADE.indexOf(k);
    cloth.push([x, y, ink(y === top ? 'xuxuxuxuzzz'[col] : y >= Math.round(end) ? (u < -0.5 ? 'r' : 'g') : y === Math.round(end) - 1 && Math.abs(u) > 0.2 && col % 3 === 0 ? 'n' : i < 0 ? k : SHADE[Math.min(7, i + (b > 0.15 ? fold : 0))])]);
  }
  solid(cloth);
}
/** Two thin golden ends of her sash, streaming out behind her. */
function sash({ solid, ink }: Kit, { pull: b, wind: [, t] }: Rig, X: number, Y: number) {
  for (const [n, rise] of [[0, 1], [1, -5]] as const) {
    const px: Px[] = [], len = (15 - 2 * n) * b;
    for (let s = 0; s <= len; s += 0.25) { const u = s / 15, x = Math.round(12 + X - s), y = Math.min(29, Math.round(22 + Y + rise * u + 3 * u * Math.sin(7 * u - 0.6 * t + 2 * n))); if (x > -4) px.push([x, y, ink(s > len - 1.5 ? 'c' : Math.sin(7 * u - 0.6 * t + 2 * n) > 0 ? 'g' : 'r')]); }
    solid(px);
  }
}

/** Every frame of the crush but the first and the last two (Rig.free): the still's head, chest and gown, with both arms and the staff redrawn, and robe and hair too while the wind has them. */
export function rite(k: Kit, p: Rig, { staff, blown }: Lent) {
  const { X, Y, cy, hd, ink, set, stamp, solid, bar } = k, c: Pt = [Math.round(p.hand[0]), Math.round(p.hand[1])], windy = p.pull > 0.15;
  const turned = (x: number, y: number): Pt => [((15 - y) / 10) * p.nod, ((x - 16) / 8) * p.nod]; // the head bowed or lifted about the neck by two small shears
  const rod = () => solid(bar(along(c, p.ang, 9), p.ang, (u, v) => { const n = Math.floor(u + 8.5), ch = staff[Math.floor(v + 2.5)]?.[n < 4 ? n + 3 : n] ?? '.'; return ch === '.' ? -1 : ink(ch); }));
  if (p.pull > 0.3) sash(k, p, X, Y);
  if (p.wind[0] > 0.12) { stamp('Q', X, cy); solid(blown(p.wind, hd, ink, LOCKS, -3, -7)); }
  else stamp('H', 0, 0, (_, y) => { const t = Math.min(1, Math.max(0, (y - 11) / 13)); return [hd[0] * (1 - t) + p.sway[0] * t, hd[1] * (1 - t) + p.sway[1] * t]; });
  if (p.two < 0.5) rod(); // in the far hand alone it passes behind her
  stamp('B', X, cy);
  for (const [part, [x, lift]] of [['R', p.ff], ['L', p.nf]] as const) if (p.kneel <= 0.4) stamp(part, Math.round(x), -Math.round(lift));
  if (windy) robe(k, p, X, Y);
  else stamp('G', 0, 0, (_, y) => { const t = Math.min(1, Math.max(0, (y - 22) / 6)); return [X * (1 - t) + p.tail[0] * t, y < 28 ? Math.min(Y * (Y < 0 ? 1 - t : 1) + p.tail[1] * t, 27 - y) : p.tail[1]]; });
  stamp('T', hd[0], hd[1], turned);
  if (p.shut) for (const [x, y, ch] of [[14, 11, 'P'], [15, 11, 'p'], [16, 11, 'p'], [15, 12, 'K'], [16, 12, 'K'], [20, 11, 'p'], [20, 12, 'K']] as const) { const [i, j] = turned(x, y); set(x + hd[0] + Math.round(i), y + hd[1] + Math.round(j), ink(ch)); }

  const held = along(c, p.ang, p.tip), low = along(c, p.ang, p.back), N: Pt = [mix(p.arm[0], low[0], p.two), mix(p.arm[1], low[1], p.two)], flap = p.pull * (1 + Math.sin(0.6 * p.wind[1]));
  sleeve(k, [21 + X, 18 + cy], [held[0] - 1, held[1]], 2.5, true, false, flap);
  if (p.two >= 0.5) rod();
  for (const [i, j, ch] of [[0, 0, 'p'], [1, 0, 'P'], [0, 1, 'P'], [1, 1, 'i']] as const) set(Math.round(held[0]) + i - 1, Math.round(held[1]) + j, ink(ch)); // the fingers round it
  sleeve(k, [12 + X, 18 + cy], N, p.arm[0] < 10 && p.two < 0.5 ? -2.5 : 4, false, p.two < 0.3 && p.arm[0] > 20, flap);
}
