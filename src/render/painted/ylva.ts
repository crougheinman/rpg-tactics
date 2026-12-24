// Ylva (public/sprites/ylva.png): longbow in the far hand, quiver on the back, braid over the chest. Attack: an arrow from the quiver, drawn and loosed.
import { EIN, ELIN, EOUT, Pt } from '../keys';
import { Kit, PaintedSpec, Px, Rig } from './engine';
import { TURNED, combo, crouched, squash, turned } from './ylva-combo';

/** Q quiver, H head, G braid, B scarf + chest, P near shoulder, A near forearm + hand, K belt + skirt, C cape corner, F far (bow) hand, W bow, L / R near / far leg. */
const mask = [
  '................................',
  '....................H...........',
  '............HHHHHHHHHH..........',
  '...........HHHHHHHHHHHH.........',
  '..........HHHHHHHHHHHHH.........',
  '.........HHHHHHHHHHHHH..........',
  '.........HHHHHHHHHHHHHH.........',
  '.........HHHHHHHHHHHHHH.........',
  '.........HHHHHHHHHHHHHH.........',
  '.........HHHHHHHHHHHHHH.........',
  '........QHHHHHHHHHHHHHH.........',
  '.......QQHHHHHHHHHHHHHH.........',
  '......QQQHHHHHHHHHHHHH..........',
  '.....QQQQHHHHHHHHHHHHH..........',
  '......QQQHHHHHHHHHHHHH..........',
  '.......QQQHHBBHHHHHHH...........',
  '.......QQQQBBBBBBHHGGG..WW......',
  '.......QQQQBBBBBBBBGGG.WWWW.....',
  '........QQQPPPBBBBBBGGGWWW......',
  '.........QQPPPBBBBBBGGGWW.......',
  '.........QAAPPBBBBBBGGGWW.......',
  '.........AAAPPBBBBBBBFFWW.......',
  '.........AAAAKKKKKKKKFFF........',
  '.........AAAAKKKKKKKKFFF........',
  '.........AAAKKKKKKKKKWW.........',
  '........CCAAKKKKKKKKKK..........',
  '........CCCCKKKKKKKKKK..........',
  '.........CCCLLLLLRRRRR..........',
  '............LLLL.RRRRRR.........',
  '............LLLLL.RRRRR.........',
  '............LLLL................',
  '................................',
];
const GRIP: Pt = [22, 22], REST = -1.03, NEAR: Pt = [10, 23]; // bow hand and bow angle (towards the upper tip) of the still, near hand
const BOW = 'KyiiviiE'; // one limb, grip to tip
const SLEEVE = ['66a', 'cck', '7d7', '3d7', '773'], HAND = ['11', '1q']; // elbow to wrist, 3 px across; the fist

const UP = -Math.PI / 2;
const drawn: Partial<Rig> = { hand: [27, 19], ang: UP, far: [6, -6], pull: 1, lean: -1, bob: 1, ff: [2, 0], nf: [-1, 0], fx: 2 }, loosed: Partial<Rig> = { hand: [26, 19], ang: UP, far: [-2, -5], pull: 1, ff: [2, 0], nf: [-1, 0] };

export const ylva: PaintedSpec = {
  mask,
  inks: { K: [12, 30], '1': [15, 13], '2': [15, 21], '3': [14, 22], '6': [16, 18], '7': [13, 28], '8': [19, 16], a: [13, 24], c: [12, 19], d: [11, 21], f: [18, 14], h: [20, 16],
    i: [23, 20], j: [21, 24], k: [21, 18], l: [17, 16], m: [13, 20], p: [7, 12], q: [21, 23], v: [12, 13], y: [23, 21], E: [25, 17],
    b: [17, 4], g: [17, 3], n: [17, 5], t: [10, 8], u: [20, 2], w: [18, 8], G: [14, 3], N: [15, 5], U: [21, 3] },
  patch: {
    Q: [11, 9, ['KK', 'KKK', '3dK', '3d3', '.33', '..K', '..K', '..K', '..K']],
    H: [11, 8, ['K', 'K']],
    G: [14, 19, ['8h', '8h']],
    B: [14, 11, ['2a666all', '2..66all', '......ll22K', '........22K', '222......22K', '222......22K', '222......22K', '222.......']],
    K: [21, 12, ['K2222223KK', 'K........K', 'K........K', '.........K']],
    A: [19, 11, ['73', '.3K']],
    C: [22, 9, ['222', '2222', '2222', '.222', '...2']],
    L: [23, 12, ['K733K', 'K733K', 'K733K', 'K733K']],
    R: [23, 17, ['K337K', 'K337K', 'K337K', 'K337K']],
    ...crouched,
  },
  grip: GRIP, ang: REST,
  legs: { hip: 23, boot: 28, kneel: [41, 14] },
  pivot: [14, 30],
  walk: { stride: 3.5, lift: 2, hips: [2.5, -2.5], swing: [-1, -2], carry: 0 },
  hit: { lean: 2 },
  death: { sink: 3, lie: { ang: UP, pull: -1, tail: [-2, 0], sway: [3, 0] } },
  attack: [[0, {}], [3, { hand: [23, 21], ang: -1.35, far: [-1, -9], lean: -1 }, EOUT], [4, { hand: [23, 20], ang: -1.45, far: [0, -8], lean: -1, fx: 1 }], [6, { hand: [23, 20], ang: UP, far: [9, -4], ff: [1, 0], fx: 2 }],
    [10, drawn], [11, drawn], [12, { ...loosed, lean: 1, far: [-1, -5], fx: 3, sway: [2, -1], tail: [-2, 0] }, ELIN], [13, { ...loosed, lean: 1, fx: 4, sway: [2, -1], tail: [-2, 0] }], [14, loosed], [17, { ...loosed, far: [-2, -4] }],
    [21, { hand: [24, 21], ang: -1.3, far: [-1, -1], ff: [1, 1] }, EIN], [25, {}], [29, {}]],
  combo,

  draw(k, p) {
    if (p.back >= TURNED) return turned(k, p);
    const { X, Y, cy, hd, H, ink, set, stamp, legs } = k;
    const gx = H[0] - X - GRIP[0], gy = H[1] - Y - GRIP[1], N: Pt = [NEAR[0] + Math.round(p.far[0]) + X, NEAR[1] + Math.round(p.far[1]) + cy];
    const painted = p.pull >= 0 && (p.rot > 0 || (Math.abs(gx) < 2 && Math.abs(gy) < 3 && Math.abs(p.ang - REST) < 0.25)), armAsPainted = Math.abs(p.far[0]) < 3 && Math.abs(p.far[1]) < 2;
    const drop = Math.max(0, -p.pull), grip: Pt = [H[0] + (10 - H[0]) * drop, H[1] + (20 - H[1]) * drop], glow = p.fx === 6, nocked = p.fx === 2 || glow, down = p.two >= 0.5; // down: the combo's crouch
    stamp('C', 0, 0, (_, y) => { const t = Math.max(0, (y - 21) / 5); return [X * (1 - t) - p.sway[0] * t * 0.5, Y * (1 - t) + p.sway[1] * t]; });
    stamp('Q', drop === 1 ? 0 : Math.max(X, -1), cy); // kept off the frame's edge when she is thrown back; lies still while she breathes
    if (!painted && drop < 1) bow(k, grip, p.ang); // in the fall it slips to the ground behind her
    if (!painted && !drop) far(k, [19 + X, 19 + cy], H);
    if (down) stamp('Z', 0, 0); else legs();
    stamp('B', X, cy);
    if (down) stamp('K', X, 0, squash(Y)); else stamp('K', X, Y);
    stamp('G', X, cy, (_, y) => { const t = Math.max(0, (y - 15) / 4); return [p.tail[0] * t * 0.5, p.tail[1] * Math.min(1, t)]; });
    if (painted) { stamp('W', X + gx, Y + gy); stamp('F', X + gx, Y + gy); }
    else if (!drop) string(k, grip, p.ang, nocked ? N : null, p.fx > 2 ? 'p' : 'm');
    if (p.fx === 1) { const t = Math.min(1, Math.max(0, (N[0] - 9) / 9)); arrow(k, N, 1.9 * (1 - t), 6 + 6.5 * t); } // out of the quiver, swung forward
    if (nocked) { arrow(k, N, 0, glow ? 15 : 12.5, glow); fist(k, H); }
    if (drop) stamp('F', X + gx + 1, Y);
    stamp('H', hd[0], hd[1]);
    if (p.shut) for (const [x, y, c] of [[14, 11, 'l'], [15, 11, 'f'], [16, 11, 'f'], [20, 11, '1'], [14, 12, 'K'], [15, 12, 'K'], [16, 12, 'K'], [20, 12, 'K']] as const) set(x + hd[0], y + hd[1], ink(c));
    if (armAsPainted) stamp('A', X, cy, (_, y) => { const t = Math.min(1, Math.max(0, (y - 19) / 4)); return [p.far[0] * t, p.far[1] * t]; });
    else {
      const e: Pt = p.pull > 0 ? [mix(14, 8.5, p.pull) + X, mix(21, 18, p.pull) + cy] : [Math.min(14, 10.5 + Math.max(0, p.far[0]) * 0.4) + X, 19 + Math.max(0, p.far[0]) * 0.2 + cy];
      sleeve(k, e, N);
    }
    stamp('P', X, cy);
    // the arrow is gone: a streak on the impact frame, its end one frame later
    if (p.fx === 3 || p.fx === 4) for (let x = p.fx === 3 ? 29 : 31; x < 34; x++) { set(x, H[1], ink(x > 31 ? 'p' : 'c')); if (x > 30 && p.fx === 3) { set(x - 2, H[1] - 1, ink('k')); set(x - 2, H[1] + 1, ink('j')); } }
    if (drop === 1) { bow(k, grip, p.ang); string(k, grip, p.ang, null, 'j'); }
  },
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const half = (a: number) => 7.5 - 4 * Math.min(0.5, Math.abs(a - UP)); // half its length: longest in profile, foreshortened towards the still's angle
const bend = (u: number, h: number) => 1 - 3 * (u / h) ** 2; // the limbs curve back towards her
function bow({ bar, solid, ink }: Kit, o: Pt, a: number) {
  const h = half(a);
  solid(bar(o, a, (u, v) => (Math.abs(u) < h && Math.abs(v - bend(u, h)) < 0.6 ? ink(BOW[Math.floor((Math.abs(u) / h) * BOW.length)]) : -1)));
}
/** The string, tip to tip, through the drawing hand `n` if it holds it. */
function string({ set, ink }: Kit, o: Pt, a: number, n: Pt | null, c: string) {
  const h = half(a), [t0, t1] = [-1, 1].map((s): Pt => { const u = s * (h - 1), v = bend(u, h) - 0.6; return [Math.round(o[0] + u * Math.cos(a) - v * Math.sin(a)), Math.round(o[1] + u * Math.sin(a) + v * Math.cos(a))]; });
  for (const [p, q] of n ? [[t0, n], [n, t1]] : [[t0, t1]]) {
    const m = Math.max(1, Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1]));
    for (let i = 0; i <= m; i++) set(Math.round(mix(p[0], q[0], i / m)), Math.round(mix(p[1], q[1], i / m)), ink(c));
  }
}
function arrow({ solid, bar, set, ink }: Kit, o: Pt, a: number, len = 12.5, glow = false) {
  if (glow) for (const [w, c] of [[1, 'N'], [0, 'p']] as const) for (const [x, y] of bar(o, a, (u, v) => (u >= -w && u < len + w && Math.abs(v) <= w + 0.5 && u - len + Math.abs(v) < 1 ? 0 : -1))) set(x, y, ink(c));
  else solid(bar(o, a, (u, v) => (u >= 0 && u < len && Math.abs(v) <= 0.5 ? ink(u > len - 2 ? 'p' : u < 3 ? 'c' : 'h') : -1)));
}
const limb = ({ bar, ink }: Kit, from: Pt, to: Pt, tones: string[], cut: number) => {
  const a = Math.atan2(to[1] - from[1], to[0] - from[0]), len = Math.max(2, Math.hypot(to[0] - from[0], to[1] - from[1]) - cut), n = tones.length;
  return bar(from, a, (u, v) => (u >= -0.5 && u < len && Math.abs(v) < 1.1 ? ink(tones[Math.min(n - 1, Math.max(0, Math.floor((u / len) * n)))][Math.min(2, Math.floor(1.5 - v))]) : -1));
};
const hand = ({ ink }: Kit, h: Pt, dx: number) => HAND.flatMap((row, j) => [...row].map((c, i): Px => [h[0] + i + dx, h[1] + j, ink(c)]));
const sleeve = (k: Kit, e: Pt, h: Pt) => k.solid([...limb(k, e, h, SLEEVE.slice(2), 0), ...hand(k, h, 0)]);
const far = (k: Kit, s: Pt, h: Pt) => k.solid([...limb(k, s, h, SLEEVE, 0.5), ...hand(k, h, -1)]);
const fist = (k: Kit, h: Pt) => { for (const [x, y, c] of hand(k, h, -1)) k.set(x, y, c); };
