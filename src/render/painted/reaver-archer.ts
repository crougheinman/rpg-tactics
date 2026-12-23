// The Reaver Archer, a foe (public/sprites/reaver-archer.png, mirrored to face right: all coordinates are the mirrored still's): crimson hood, plum sleeves,
// a short bow in the far hand, a bundle of orange-fletched arrows in the quiver on the back, the near fist at the hip. Attack: an arrow out of the quiver,
// drawn to the chest under the chin and loosed.
import { EIN, ELIN, EOUT, Pt, smooth } from '../keys';
import { Kit, PaintedSpec, Px, Rig } from './engine';

/** Q quiver, H hood + face, T the hood's back edge, P near shoulder, A near forearm + fist, C tattered cape, B chest, K belt + rags, F far (bow) arm, W bow, L / R near / far boot. */
const mask = [
  '................................',
  '............HHHHH...............',
  '..........HHHHHHHHHH............',
  '.........HHHHHHHHHHHH...........',
  '........HHHHHHHHHHHHHH..........',
  '.......HHHHHHHHHHHHHHHH.........',
  '........HHHHHHHHHHHHHHH.........',
  '........HHHHHHHHHHHHHHH.........',
  '........TTHHHHHHHHHHHHH.........',
  '....QQQ.TTHHHHHHHHHHHHH.........',
  '...QQQQQTTTHHHHHHHHHHHH.........',
  '...QQQQQTTTHHHHHHHHHHHH.........',
  '...QQQQQTTTHHHHHHHHHHH..........',
  '....QQQQTTTHHHHHHHHHHHH.........',
  '.....QQQTTTHHHHHHHHHHHH.........',
  '.....QQQTTTHHHHHHHHHHH.....WW...',
  '......QQPPPPPBBBBBBBFF...WWWW...',
  '.......PPPPPPPBBBBBBFFF..WWW....',
  '.......PPPPPPPBBBBBFFFWWWWWW....',
  '......CCPPPPPBBBBBBFFFWW.WWW....',
  '......CCPPPPPBBBBBBBFFFW.WWW....',
  '......CCAAAAABBBBBBBFFFWWWW.....',
  '......CCAAAAABBBBBBBFFFFWWW.....',
  '.....CCCAAAAAKKKKKKKFFFFWW......',
  '.....CCCAAAAAKKKKKKKKFFFWWW.....',
  '......CCAAAAAKKKKKKKKK...WW.....',
  '.......C.AAALLLKKRRR............',
  '..........LLLLL.RRRRR...........',
  '..........LLLLL..RRRR...........',
  '...........LLL..................',
  '................................',
  '................................',
];
const GRIP: Pt = [23, 22], REST = -1, NEAR: Pt = [10, 24], UP = -Math.PI / 2; // bow hand and bow angle (towards the upper tip) of the still, near fist
const BOW = 'rzDDDDU0'; // one limb, grip to tip
const SLEEVE = ['oHt', 'HHt', 'PPq', 'tHt', 'tHk'], FAR = ['kkk', 'PPu', 'yko', 'kkk']; // shoulder / elbow to wrist, 3 px across
const FIST = ['SYY', 'OSY'], BOWFIST = ['IX', 'IX'];
const R = Math.round, mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Two steps per loop, a planted foot sliding back at the body's speed; the hips draw the wide-set feet together. The far sole stands a row higher in the still: it presses down while it carries him alone. */
const foot = (u: number, at: number): Pt => { u -= Math.floor(u); if (u < 0.5) return [at + 3.5 - 14 * u, 0]; const v = 2 * u - 1; return [at - 3.5 + 7 * v * v * (3 - 2 * v), 2.4 * Math.sin(Math.PI * v)]; };
const stalk = (u: number) => -0.6 + 1.1 * Math.cos(4 * Math.PI * (u - 0.05)); // low as a foot lands, risen as the legs pass

// Rig fields: hand / ang = the bow, far = the near fist's shift, pull = how far the drawing elbow is back (< 0: the bow has left his hand),
// fx 1 an arrow in the fist, 2 nocked, 3-4 loosed; tail = the hood's back edge (x) and the quiver (y), tip = the bow's upper limb swinging
const drawn: Partial<Rig> = { hand: [26, 17], ang: UP, far: [5, -7], pull: 1, lean: -1, bob: 1, ff: [2, 0], nf: [-1, 0], fx: 2 };
const loosed: Partial<Rig> = { hand: [25, 17], ang: UP, far: [-5, -6], ff: [2, 0], nf: [-1, 0] };

const jolt: Partial<Rig> = { lean: -2, bob: 1, hand: [22, 21], far: [-2, -1], shut: 1, nf: [-1, 0], ff: [1, 0], sway: [1, -1], tail: [1, 0] };
const sunk: Partial<Rig> = { bob: 4, head: [1, 1], hand: [23, 20], far: [1, 0], shut: 1, kneel: 1, nf: [-3, 0], ff: [2, 0], sway: [1, 0], tail: [0, 1] };
const flat: Partial<Rig> = { rot: 1, pull: -1, shut: 1, head: [0, 1], hand: [22, 16], ang: UP, sway: [-1, 0], ff: [-1, 0] };

export const reaverArcher: PaintedSpec = {
  mask,
  inks: { K: [12, 1], '9': [14, 14], a: [13, 23], b: [19, 23], c: [21, 6], d: [21, 10], e: [5, 9], g: [19, 6], h: [26, 16], i: [13, 18], j: [24, 24], k: [20, 16], l: [17, 2], m: [18, 26], n: [10, 3], o: [9, 16], p: [4, 11],
    q: [16, 20], r: [24, 22], s: [12, 2], t: [8, 21], u: [18, 19], w: [14, 15], x: [18, 22], y: [21, 20], z: [16, 19], A: [11, 3], B: [18, 7], C: [19, 20], D: [6, 11], F: [15, 10], H: [9, 17], I: [22, 23], M: [13, 2], N: [13, 3],
    O: [17, 22], P: [19, 18], Q: [16, 22], S: [4, 10], T: [22, 18], U: [25, 17], V: [16, 8], X: [4, 12], Y: [5, 11], '0': [27, 16], '1': [18, 11], '2': [15, 11] },
  blacks: ['K', '9', 'a'],
  patch: {
    Q: [12, 8, ['K', 'BK', 'gBK', 'BgK', 'KBgK', '.KKK']],
    H: [7, 8, ['..', 'Kn', 'KnA', 'KnA', 'KnA', 'KnA', '.KA', '.KA', '..K']],
    B: [13, 9, ['...KKKKKKKKK', 'KKKnswwwwwK', 'ookkAAlwwskkK', '.KkkKK.....kK', '.Kkkk......uK', '.Kkkk......CK', '.Kkkq......kK', '..Kkk......oK', '..Kkk......kK']],
    K: [21, 10, ['kk', 'kkKtHqQOxkK', 'KkKa......bK', 'KkKCi', 'KKKC', '....KKKK']],
    A: [18, 8, ['KKKKK', 'KtHtK', 'KtHtK']],
    C: [18, 6, ['.KKKK', '..nnnK', '..nlnK', '..nlnK', '..nlnK', '..nlnK', '..nlnK', '..nlK', '..KK']],
    L: [22, 11, ['KpBK', 'KpBK', 'KgBK', 'KgBK', 'K']],
    R: [22, 16, ['KgmK', 'KgmK', 'KgmK', 'KgmK', 'K']],
  },
  grip: GRIP, ang: REST,
  legs: { hip: 22, boot: 27, kneel: [36, 15] },
  pivot: [13, 29],
  attack: [[0, {}], [3, { hand: [24, 20], ang: -1.3, far: [-4, -11], lean: -1, bob: 1 }, EOUT], [4, { hand: [24, 19], ang: -1.4, far: [-4, -11], lean: -1, fx: 1 }], [7, { hand: [25, 17], ang: UP, far: [7, -7], ff: [1, 0], fx: 2 }],
    [10, drawn], [11, drawn], [12, { ...loosed, lean: 1, fx: 3, sway: [2, -1], tail: [-1, 0] }, ELIN], [13, { ...loosed, lean: 1, fx: 4, sway: [2, -1], tail: [-1, 0] }], [14, { ...loosed, lean: 1, bob: 1 }], [18, { ...loosed, far: [-4, -4] }],
    [22, { hand: [24, 20], ang: -1.3, far: [-1, -1], ff: [1, 1] }, EIN], [26, {}], [29, {}]],
  clips: {
    // the breath: chest, hood, near fist, bow, quiver, the hood's back edge and the cape, each a beat after the one before; a blink on 16-18
    idle: i => {
      const w = (lag: number) => R(smooth(i / 30, lag)), br = w(0);
      return { br, head: [0, w(0.07) - br], far: [0, w(0.13) - br], hand: [GRIP[0], GRIP[1] + w(0.18)], tip: w(0.23), tail: [-w(0.24), w(0.2) - br], sway: [1.2 * smooth(i / 30, 0.21), 0], shut: +(i > 15 && i < 19) };
    },
    walk: i => {
      const u = i / 30, bob = R(stalk(u)), late = (lag: number) => R(stalk(u - lag)) - bob, sw = Math.cos(2 * Math.PI * (u - 0.04)), two = (lag: number) => Math.sin(4 * Math.PI * (u - lag)), [fx, up] = foot(u + 0.5, -1.5);
      return { lean: 1, bob, head: [0, late(0.04)], nf: foot(u, 2), ff: [fx, u > 0.55 && u < 0.95 ? -1 : up], hand: [GRIP[0] + 0.9 * sw, GRIP[1] + late(0.08)], far: [-2 * sw, late(0.05)], tip: 0.7 * two(0.2), tail: [-0.5 + 0.6 * two(0.15), late(0.1)], sway: [1.3 + 1.2 * two(0.18), -0.6 + 0.8 * two(0.1)] };
    },
    // thrown back on frame 0, the hood jolts after the chest, a stagger step, the bow and the cape swing out
    hit: [[0, jolt], [2, { ...jolt, head: [-1, 0], bob: 2 }, EOUT], [5, { ...jolt, head: [-1, 1], bob: 2, tip: 1, far: [-1, -1] }], [8, { ...jolt, bob: 2, head: [0, 1], nf: [-2, 1], sway: [3, -1] }], [11, { ...jolt, lean: -1, nf: [-2, 0], sway: [2, 0] }],
      [15, { lean: -1, nf: [-2, 0], ff: [1, 0], tip: -1 }], [19, { nf: [-1, 1], bob: 1, sway: [0, 0] }], [23, { br: 1, tail: [-1, 0] }], [28, {}], [29, {}]],
    // the same jolt, the knees give, he topples back; the bow slips out of his hand and lies in front of him
    death: [[0, jolt], [2, { ...jolt, head: [-1, 0], bob: 2 }, EOUT], [5, { ...jolt, head: [-1, 1], bob: 2, tip: 1, far: [-1, -1] }], [8, { ...jolt, lean: -1, bob: 2, nf: [0, 1] }], [11, { ...sunk, bob: 3 }], [14, sunk], [15, { ...sunk, rot: 0.02 }],
      [18, { ...sunk, kneel: 0, bob: 4, hand: [23, 20], ang: -0.9, rot: 0.2, nf: [0, 0], sway: [2, 0] }, EIN], [22, flat, ELIN], [23, { ...flat, fy: -1 }, ELIN], [24, flat], [29, flat]],
  },

  draw(k, p) {
    const { X, Y, cy, hd, H, ink, set, stamp, legs } = k;
    const gx = H[0] - X - GRIP[0], gy = H[1] - Y - GRIP[1], N: Pt = [NEAR[0] + R(p.far[0]) + X, NEAR[1] + R(p.far[1]) + cy];
    const painted = p.pull >= 0 && (p.rot > 0 || (Math.abs(gx) < 2 && Math.abs(gy) < 3 && Math.abs(p.ang - REST) < 0.25)), armAsPainted = Math.abs(p.far[0]) < 3 && Math.abs(p.far[1]) < 2;
    const drop = Math.max(0, -p.pull), grip: Pt = [mix(H[0], 8, drop), mix(H[1], 20, drop)], nocked = p.fx === 2;
    stamp('C', 0, 0, (_, y) => { const t = Math.min(1, Math.max(0, (y - 18) / 7)); return [X * (1 - t) - p.sway[0] * t, Y * (1 - t) + p.sway[1] * t]; });
    stamp('Q', Math.max(X, -1) + R(3 * drop), cy + R(p.tail[1]));
    if (!painted && !drop) bow(k, grip, p.ang);
    if (!painted && !drop) farArm(k, [20 + X, 18.5 + cy], H);
    legs();
    stamp('B', X, cy);
    stamp('K', X, Y, (_, y) => [y > 24 ? -p.sway[0] * 0.4 : 0, y > 23 ? -Math.max(0, Y - 1) : 0]);
    if (painted) { stamp('W', X + gx, Y + gy, (_, y) => [y < 18 ? p.tip : 0, 0]); stamp('F', X, cy, (_, y) => { const t = Math.min(1, Math.max(0, (y - 17) / 4)); return [gx * t, (gy + Y - cy) * t]; }); }
    else if (!drop) string(k, grip, p.ang, nocked ? N : null, p.fx > 2 ? '0' : 'U');
    if (nocked) { arrow(k, N, 0); fist(k, [H[0] - 1, H[1]], BOWFIST); }
    if (drop) stamp('F', X + gx - 1, Y);
    stamp('H', hd[0], hd[1]);
    stamp('T', hd[0], hd[1], (_, y) => [y > 9 ? p.tail[0] : 0, 0]);
    if (p.shut) for (const [x, y, c] of [[15, 11, 'K'], [15, 10, 'F']] as const) set(x + hd[0], y + hd[1], ink(c));
    if (!armAsPainted) stamp('P', X, cy);
    if (p.fx === 1) { const t = Math.min(1, Math.max(0, (N[0] - 6) / 11)); arrow(k, N, 1.2 * (1 - t), 6 + 5 * t); } // out of the quiver, swung forward
    if (armAsPainted) stamp('A', X, cy, (_, y) => { const t = Math.min(1, Math.max(0, (y - 19) / 4)); return [p.far[0] * t, p.far[1] * t]; });
    else nearArm(k, p.pull > 0 ? [mix(11, 7, p.pull) + X, mix(20, 19, p.pull) + cy] : [10 + X, 18 + cy], N);
    if (armAsPainted) stamp('P', X, cy);
    if (p.fx > 2) shot(k, p.fx - 3, H, X);
    if (drop > 0.2) { bow(k, grip, p.ang); string(k, grip, p.ang, null, 'U'); }
  },
};

const half = (a: number) => 7 - 3 * Math.min(0.5, Math.abs(a - UP)); // half the bow: longest in profile, foreshortened towards the still's angle
const bend = (u: number, h: number) => 1 - 3 * (u / h) ** 2; // the limbs curve back towards him
function bow({ bar, solid, ink }: Kit, o: Pt, a: number) {
  const h = half(a);
  solid(bar(o, a, (u, v) => (Math.abs(u) < h && Math.abs(v - bend(u, h)) < 0.6 ? ink(BOW[Math.floor((Math.abs(u) / h) * BOW.length)]) : -1)));
}
/** The string, tip to tip, through the drawing hand `n` if it holds it. */
function string({ set, ink }: Kit, o: Pt, a: number, n: Pt | null, c: string) {
  const h = half(a), [t0, t1] = [-1, 1].map((s): Pt => { const u = s * (h - 1), v = bend(u, h) - 0.6; return [R(o[0] + u * Math.cos(a) - v * Math.sin(a)), R(o[1] + u * Math.sin(a) + v * Math.cos(a))]; });
  for (const [p, q] of n ? [[t0, n], [n, t1]] : [[t0, t1]]) {
    const m = Math.max(1, Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1]));
    for (let i = 0; i <= m; i++) set(R(mix(p[0], q[0], i / m)), R(mix(p[1], q[1], i / m)), ink(c));
  }
}
function arrow({ solid, bar, ink }: Kit, o: Pt, a: number, len = 13) {
  solid(bar(o, a, (u, v) => (u >= 0 && u < len && Math.abs(v) <= 0.5 ? ink(u > len - 2 ? '0' : u < 3 ? 'Y' : 'B') : -1)));
}
const limb = ({ bar, ink }: Kit, from: Pt, to: Pt, tones: string[]) => {
  const a = Math.atan2(to[1] - from[1], to[0] - from[0]), len = Math.max(2, Math.hypot(to[0] - from[0], to[1] - from[1])), n = tones.length;
  return bar(from, a, (u, v) => (u >= -0.5 && u < len && Math.abs(v) < 1.1 ? ink(tones[Math.min(n - 1, Math.max(0, Math.floor((u / len) * n)))][Math.min(2, Math.floor(1.5 - v))]) : -1));
};
const hand = ({ ink }: Kit, h: Pt, rows: string[]) => rows.flatMap((row, j) => [...row].map((c, i): Px => [h[0] + i, h[1] + j, ink(c)]));
const fist = (k: Kit, h: Pt, rows: string[]) => { for (const [x, y, c] of hand(k, h, rows)) k.set(x, y, c); };
const nearArm = (k: Kit, e: Pt, h: Pt) => k.solid([...limb(k, e, h, SLEEVE), ...hand(k, [h[0] - 1, h[1]], FIST)]);
const farArm = (k: Kit, s: Pt, h: Pt) => k.solid([...limb(k, s, h, FAR), ...hand(k, [h[0] - 1, h[1]], BOWFIST)]);

/** The arrow is gone: its streak through the bow on the impact frame (0), torn off (1). */
function shot({ set, ink }: Kit, f: number, H: Pt, X: number) {
  const y = H[1], put = (x: number, dy: number, c: string) => { if (x < 32) set(x, y + dy, ink(c)); };
  if (f === 0) { for (let x = 20 + X; x < 32; x++) put(x, 0, x > 28 ? '2' : x > 25 ? '1' : x > 22 ? 'V' : 'M'); for (const [x, dy, c] of [[29, -1, '1'], [29, 1, '1'], [28, -2, 'V'], [28, 2, 'V'], [30, -1, 'Y'], [30, 1, 'Y']] as const) put(x, dy, c); }
  if (f === 1) for (let x = 28; x < 32; x++) put(x, 0, x > 30 ? '1' : x > 29 ? 'V' : 'M');
}
