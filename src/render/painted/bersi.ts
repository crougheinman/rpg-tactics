// Bersi (public/sprites/bersi.png): crested helm, plate over a blue tabard, kite shield on the far arm, short spear in the near hand. Attack: a level thrust.
// The still fills all 32 rows; the crest is a pixel shorter here (row 0 dropped, its outline moved to row 1), so nothing may rise: he breathes and strides downward.
// It also shows the spear end on, pointing down past the near boot (gold collar, white head): Rig.pull brings it from that (0) to its full length side on (1).
import { ANIM_LEN, EIN, ELIN, EOUT, Pt, smooth } from '../keys';
import { armed, crush } from './bersi-crush';
import { Clip, PaintedSpec, Px, Rig } from './engine';

/** H helm + face, P near pauldron, A near arm + glove, S spear, B chest + far pauldron, K belt + tabard skirt, F far arm, V shield, L / R near / far leg. */
const mask = [
  '................................',
  '................................',
  '............HHHHHHH.............',
  '...........HHHHHHHHH............',
  '..........HHHHHHHHHHH...........',
  '.........HHHHHHHHHHHHH..........',
  '.........HHHHHHHHHHHHH..........',
  '........HHHHHHHHHHHHHH..........',
  '........HHHHHHHHHHHHHH..........',
  '........HHHHHHHHHHHHHH..........',
  '........HHHHHHHHHHHHHH..........',
  '........HHHHHHHHHHHHHH..........',
  '........HHHHHHHHHHHHHH..........',
  '........HHHHHHHHHHHHHH.VVV......',
  '........HHHHHHHHHHHHHBBVVVV.....',
  '........PPPPPHHHHHHHHBBVVVV.....',
  '........PPPPPHHHHHHHBBBVVVVV....',
  '.......PPPPPPPBHHHBBBBBVVVVV....',
  '.......PPPPPPPBBBBBBBBBVVVVV....',
  '.......PPPPPPBBBBBBBBFFVVVVV....',
  '.......AAAAABBBBBBBBBFFFVVVV....',
  '.......AAAAABBBBBBBBBFFVVVVV....',
  '.......AAAAAKKKKKKKKK.FVVVVV....',
  '.......AAAAAKKKKKKKKKK..VVVV....',
  '........AAAAKKKKKKKKKK..VVVV....',
  '........AAAAKKKKKKKKK...VVV.....',
  '.........AASSKKKKKKKK....VV.....',
  '..........LSSSSKKRRRR....V......',
  '..........LLSSS..RRRR...........',
  '..........LLSSS..RRRRR..........',
  '..........LLLSLL..RRRR..........',
  '...........LLLLL................',
];
const REST = 1.03, GRIP: Pt = [10, 24], SHOULDER: Pt = [10, 19]; // spear angle and joints of the still
const SLEEVE = ['eng', 'end', 'gLh', 'dLh', 'gLh', 'dLL'], GLOVE = ['cCC', 'BcC', 'bBc']; // 3 px across, shoulder to wrist; the fist

const g = (x: number, y: number): Pt => [GRIP[0] + x, GRIP[1] + y];

// attack: the spear comes up level and is drawn back beside the hip (0-10), the lunge (11), the point past the shield on ATTACK_IMPACT (12), held, drawn back in
const back: Partial<Rig> = { hand: [10, 21], ang: 0, pull: 1, lean: -2, far: [-1, 0] };
const thrust: Partial<Rig> = { hand: [17, 20], ang: 0, pull: 1, lean: 2, bob: 1, far: [-2, 0], nf: [-1, 0], ff: [3, 0], sway: [-2, 0] };

// walk: the shared gait, but the body dips at the footfalls instead of rising between them, and short heavy steps
const foot = (u: number, at: number): Pt => { u -= Math.floor(u); if (u < 0.5) return [at + 3 - 12 * u, 0]; const v = 2 * u - 1; return [at - 3 + 6 * v * v * (3 - 2 * v), 2 * Math.sin(Math.PI * v)]; };
const dip = (u: number) => 0.5 + 0.55 * Math.cos(4 * Math.PI * (u - 0.05));
const walk: Clip = i => {
  const u = i / ANIM_LEN, bob = Math.round(dip(u)), sw = Math.cos(2 * Math.PI * (u - 0.04));
  return { nf: foot(u, 2), ff: foot(u + 0.5, -2), bob, head: [0, Math.max(0, Math.round(dip(u - 0.05)) - bob)], hand: g(-1.4 * sw, -0.5 - 0.5 * Math.cos(4 * Math.PI * (u - 0.12))),
    far: [-0.5 + 0.6 * sw, 0], tail: [0, Math.round(dip(u - 0.1)) - bob], sway: [1.2 * Math.sin(2 * Math.PI * (u - 0.1)), -0.5 + 0.6 * Math.sin(4 * Math.PI * (u - 0.2))] };
};

// hit: thrown back, the shield pulled across the chest; death: the same recoil, the knees give, the fall onto the back with the shield on top of him
const hit0: Partial<Rig> = { lean: -2, bob: 1, hand: g(-1, -1), far: [-3, -1], shut: 1, nf: [-1, 0], ff: [1, 0], sway: [2, 0] }, hit3: Partial<Rig> = { ...hit0, bob: 2, head: [-1, 1], hand: g(-1, -2), far: [-4, -2] };
const knees: Partial<Rig> = { bob: 4, head: [1, 1], hand: g(0, -3), ang: 0.1, pull: 0.7, far: [-1, 0], shut: 1, kneel: 1, nf: [-3, 0], ff: [2, 0] };
const flat: Partial<Rig> = { rot: 1, shut: 1, bob: 2, head: [0, 1], hand: g(-1, -7), ang: Math.PI / 2, pull: 1, far: [-4, 0], ff: [-1, 0], sway: [2, 0] };

export const bersi: PaintedSpec = {
  mask,
  // black, near-blacks, navies, steels dark to light, leathers, gold, tabard blues, skin; n = m's navy on the arm (as a foe his tabard is dyed, his sleeve not)
  inks: { K: [8, 12], K2: [8, 7], K3: [14, 28], e: [12, 20], f: [13, 19], q: [9, 21], m: [14, 17], n: [9, 20], g: [10, 12], d: [9, 12], t: [12, 30], u: [12, 13], l: [20, 29], L: [9, 22], h: [13, 29], w: [24, 15],
    b: [11, 30], r: [18, 28], B: [11, 28], c: [10, 24], C: [10, 23], G: [12, 26], y: [17, 26], k: [17, 18], v: [18, 13], o: [13, 11] },
  blacks: ['K', 'K2', 'K3'],
  patch: {
    H: [1, 14, ['KKK']],
    B: [14, 8, ['KdggKmkkkkkK...K', 'KfggKmkkkkkmK..K', 'KfggKmkkkkkm...K', '.......kkk.....K', '...............K', '...KK........K..', '...K............', '...K............']],
    U: [27, 13, ['KKKKKK']], // the hem's outline behind the legs
    K: [22, 11, ['K']],
    A: [18, 7, ['KgneK', 'KgneK']],
    S: [26, 10, ['...K', 'K']],
    V: [20, 23, ['K']],
    L: [22, 10, ['..KmmfK', '..KmmfK', '..KmmfK', '..KmmfK', '.KmmfK', 'KdutK', '..BK', '..BK', '...l']],
    R: [22, 17, ['KmfK', 'KmfK', 'KmfK', 'KmfK', 'KmfK']],
  },
  grip: GRIP, ang: REST,
  legs: { hip: 22, boot: 27, kneel: [37, 15] },
  pivot: [13, 31],
  idle: { hem: 0.7 },
  attack: [[0, {}], [4, { hand: [9, 22], ang: 0.25, pull: 0.8 }], [8, back], [10, { ...back, bob: 1, ff: [1, 1] }], [11, { ...thrust, hand: [14, 20], lean: 1, ff: [3, 1] }, ELIN], [12, thrust, ELIN],
    [17, { ...thrust, sway: [0, 0] }], [22, { hand: [11, 21], ang: 0.1, pull: 0.9, bob: 1, nf: [-1, 0], ff: [1, 1] }], [27, {}], [29, {}]],
  clips: {
    walk,
    hit: [[0, hit0], [3, hit3, EOUT], [6, hit3], [11, { ...hit0, lean: -1, nf: [-2, 1] }], [15, { lean: -1, far: [-2, 0], shut: 0, nf: [-2, 0], ff: [1, 0] }], [20, { nf: [-1, 1], bob: 1, far: [-1, 0] }], [24, { br: 1 }], [28, {}], [29, {}]],
    death: [[0, hit0], [3, hit3, EOUT], [5, hit3], [8, { bob: 2, hand: g(0, -2), far: [-2, 0], shut: 1, nf: [0, 1], ff: [1, 0] }], [11, { ...knees, bob: 3 }], [14, knees], [15, { ...knees, rot: 0.02 }],
      [18, { ...knees, kneel: 0, bob: 5, hand: g(0, -5), ang: 0.6, rot: 0.2, nf: [0, 0], far: [-4, 0] }, EIN], [22, flat, ELIN], [23, { ...flat, fy: -1 }, ELIN], [24, flat], [29, flat]],
  },

  crush,

  draw(k, p) {
    if (p.free) return armed(k, p);
    const { X, Y, cy, hd, H, ink, set, stamp, solid, bar, legs } = k;
    const gx = H[0] - X - GRIP[0], gy = H[1] - Y - GRIP[1], hem = (_: number, y: number): Pt => { const t = Math.max(0, (y - 23) / 3); return [p.sway[0] * Math.min(1, t), p.sway[1] * Math.min(1, t)]; };
    const sx = X + Math.round(p.far[0]), sy = Y + Math.round(p.far[1] + p.tail[1]); // the shield; its breath comes in p.tail
    stamp('U', X, Y, hem);
    legs();
    stamp('B', X, cy);
    stamp('K', X, Y, hem);
    stamp('H', hd[0], hd[1]);
    if (p.shut) for (const x of [15, 16]) set(x + hd[0], 12 + hd[1], ink('v'));
    stamp('V', sx, sy);
    stamp('F', X, sy, x => [p.far[0] * Math.min(1, (x - 19) / 3), 0]);
    if (p.pull < 0.05) { // arm and spear as painted: the arm leans from the shoulder to the hand
      stamp('S', X + gx, Y + gy);
      stamp('A', X, Y, (_, y) => [gx * Math.min(1, Math.max(0, (y - 18) / 5)), y > 21 ? gy : Math.round(p.br)]);
    } else { // side on, redrawn at the angle from the still's colours
      const s: Pt = [SHOULDER[0] + X, SHOULDER[1] + cy], a = Math.atan2(H[1] - s[1], H[0] - s[0]), len = Math.max(1, Math.hypot(H[0] - s[0], H[1] - s[1]) - 1), front = 6 + 6.5 * p.pull, butt = -4.5 * p.pull, head = 3 + 2 * p.pull;
      solid(bar(H, p.ang, (u, v) => {
        const h = front - u, w = Math.abs(v);
        if (h < 0 || u < butt) return -1;
        if (h < head) return w < (h < 1.5 || h >= head - 1 ? 0.5 : 0.5 + p.pull) ? ink(v < -0.5 ? 'w' : v < 0.5 ? 'h' : 'u') : -1;
        if (h < head + 1) return w < 1.5 ? ink('G') : -1;
        return w <= 0.5 ? ink(Math.floor(u) % 3 ? 'c' : 'B') : -1;
      }));
      solid(bar(s, a, (u, v) => (u >= -1 && u < len && Math.abs(v) < 1.5 ? ink(SLEEVE[Math.min(5, Math.max(0, Math.floor((u / len) * 6)))][Math.min(2, Math.floor(1.5 - v))]) : -1)));
      solid(GLOVE.flatMap((row, j) => [...row].map((c, i): Px => [H[0] + i - 1, H[1] + j - 1, ink(c)])));
    }
    stamp('P', X, cy);
  },
};
