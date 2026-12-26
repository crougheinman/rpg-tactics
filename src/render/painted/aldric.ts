// Aldric (public/sprites/aldric.png): sword low in the near hand, short cape, raven plume. Attack: an overhead cut.
import { ELIN, Pt } from '../keys';
import { PaintedSpec, Px, Rig } from './engine';
import { combo, flash, trail } from './aldric-combo';
import { crush } from './aldric-grim';

/** T plume, C cape, H head, P pauldron, A sleeve + hand, S sword, B chest, K belt + skirt, F far hand, L / R near / far leg. */
const mask = [
  '................................',
  '..............HHHHHH............',
  '............HHHHHHHHHHH.........',
  '...........HHHHHHHHHHHHH........',
  '...........HHHHHHHHHHHHH........',
  '..........HHHHHHHHHHHHHHH.......',
  '..........HHHHHHHHHHHHHHH.......',
  '.....TTT..HHHHHHHHHHHHHHH.......',
  '.....TTT.HHHHHHHHHHHHHHHHH......',
  '.....TTTTHHHHHHHHHHHHHHHH.......',
  '......TTTHHHHHHHHHHHHHHHH.......',
  '.......TTTHHHHHHHHHHHHH.........',
  '.......TTTHHHHHHHHHHHHH.........',
  '........TTTHHHHHHHHHHHH.........',
  '........TTTPPPPBBHHHHH..........',
  '.......CCCPPPPPBBBHHHH..........',
  '.......CCCPPPPPPBBBBBBB.........',
  '......CCCCAAAPPPBBBBBB..........',
  '.....CCCCAAAABBBBBBBBBB.........',
  '....CCCCCAAAABBBBBBBBBB.........',
  '...CCCCCCAAAAABBBBBBBBB.........',
  '..CCCCCCCAAAAKKKKKKKKKFF........',
  '..CCCCCSSAAAAKKKKKKKKKFF........',
  '..CC.SSSSAAAAASKKKKKKKF.........',
  '..C....SSSAAASSSKKKKKK..........',
  '...........SSSSSSSKKKKK.........',
  '...........LLLLLSSSSSSS.........',
  '..........LLLLLL.SSSSSSSS.......',
  '..........LLLLL...RRRRSSSS......',
  '..........LLLLLL..RRRRRSS.......',
  '..........LLLLLL................',
  '................................',
];
const REST = 0.32, GRIP: Pt = [11, 23], SHOULDER: Pt = [11.5, 17], FAR: Pt = [22, 21]; // sword angle, joints and far hand of the still
const SLEEVE = ['aak', 'cda', 'bvk', 'dbd', 'caf'], HAND = ['qqq', 'jjq', 'jjp']; // 3 px across, shoulder to wrist; the fist
const BLADE = ['lhvhllhhhhhh', 'Ssllllslllhv']; // guard to tip: lit edge, shaded edge
const SMEAR = [[-1.9, -0.8], [-1.6, 0], [-0.6, 0.3], [0, 0.45]]; // slash trail [start, end] angles by strength (Rig.fx)

// attack: the sword goes up behind the head (0-8), a squash (10), the overhead cut (11), the blow on ATTACK_IMPACT (12), follow-through, back to the still
const step = { nf: [-1, 0] as Pt, ff: [2, 0] as Pt }, blow: Partial<Rig> = { hand: [16, 19], ang: 0.05, lean: 2, ...step, fx: 2, sway: [0, -3], tail: [0, -2] };
const low: Partial<Rig> = { hand: [16, 21], ang: 0.5, lean: 2, bob: 1, ...step };

export const aldric: PaintedSpec = {
  mask,
  // black, navies, purples, boot browns, steels, skin
  inks: { K: [10, 30], K2: [14, 1], K3: [14, 22], k: [12, 26], m: [13, 26], f: [14, 26], a: [11, 17], c: [10, 18], d: [17, 20], b: [11, 20], u: [7, 18], o: [11, 27], s: [12, 27], S: [20, 27], l: [22, 28], h: [15, 24], v: [16, 25], i: [7, 22], j: [10, 23], q: [10, 22], p: [9, 23], e: [18, 11] },
  blacks: ['K', 'K2', 'K3'], // three near-identical ones in the still
  patch: {
    B: [13, 12, ['KKKuuuuuuK', 'KKK..uuuuK', 'Kkm...uuu', 'Kmff', 'Kfaa', 'K', 'K', 'Kf']],
    K: [21, 12, ['K.........K', 'K.........K', 'Kfa.......K', 'Kfad.....K', 'KKKKKK']],
    P: [13, 11, ['KKKK']],
    C: [15, 7, ['...uuu', '...uuu', '...uuu', '...uuu', '...uuu', '...uuu', '...uuu', 'KKKKKK']],
    T: [8, 9, ['.K', 'KK', 'KK', '.K', '.K']],
    L: [23, 11, ['KkmfK', 'KkmfK', 'KkmfK', '', '', '....K']],
    R: [23, 17, ['KkmfaK', 'KkmfaK', 'KkmfaK', 'KkmffK', 'KossoK', '.....sK', '......K']],
  },
  grip: GRIP, ang: REST,
  legs: { hip: 23, boot: 27, kneel: [38, 15] },
  pivot: [12, 30],
  attack: [[0, {}], [3, { hand: [9, 20], ang: -0.6 }], [8, { hand: [9, 15], ang: -1.8, lean: -1 }], [10, { hand: [9, 16], ang: -1.85, lean: -1, bob: 1, ff: [1, 1] }],
    [11, { hand: [16, 16], ang: -0.8, lean: 1, ff: [2, 1], fx: 1 }, ELIN], [12, blow, ELIN], [13, { ...blow, hand: [16, 20], ang: 0.3, fx: 3 }], [14, { ...low, fx: 4 }], [15, low],
    [19, { ...low, hand: [15, 21], ang: 0.45, lean: 1 }], [23, { hand: [13, 22], ang: 0.36, nf: [-1, 1], ff: [1, 0] }], [26, {}], [29, {}]],
  combo,
  crush,

  draw({ X, Y, cy, hd, H, ink, set, stamp, solid, bar, legs }, p) {
    const gx = H[0] - X - GRIP[0], gy = H[1] - Y - GRIP[1], asPainted = Math.abs(gx) < 3 && Math.abs(gy) < 2 && Math.abs(p.ang - REST) < 0.06, reach = p.arm[0] || p.arm[1];
    const nod = (x: number, y: number): Pt => (p.nod ? [((14 - y) / 8) * p.nod, ((x - 15) / 8) * p.nod] : [0, 0]); // the head turned about the neck by two small shears
    stamp('C', 1, 0, (_, y) => { const t = Math.max(0, (y - 15) / 9); return [X * (1 - t) + p.sway[0] * t, cy * (1 - t) + p.sway[1] * t]; });
    stamp('T', hd[0], hd[1], (x, y) => { const t = Math.max(0, (10 - x) / 5), [nx, ny] = nod(x, y); return [p.tail[0] * t + nx, p.tail[1] * t + ny]; });
    // redrawn at the angle from the still's colours: the sword (shorter where it points toward or away from the viewer, and never past the frame), a sleeve from the shoulder to the hand
    const room = (at: number, dir: number, lo: number, hi: number) => (Math.abs(dir) < 0.01 ? 99 : ((dir < 0 ? lo : hi) - at) / dir);
    const full = Math.min(1 - p.pull, p.rot || p.free > 1 ? 1 : (Math.min(p.free ? 99 : room(H[0], Math.cos(p.ang), 4.1, 31.7), p.free && Math.sin(p.ang) < 0 ? 99 : room(H[1], Math.sin(p.ang), 0.6, p.free ? 28.6 : 29.6)) - 2.5) / 11.1), sword = () => solid(bar(H, p.ang, (u, v) => {
      if (u >= 2.5 && u < 2.5 + 11.1 * full) return v >= -1 && v < 1 ? ink(BLADE[v < 0 ? 0 : 1][Math.floor((u - 2.5) / full)]) : -1;
      if (u >= 1.5 && u < 2.5) return Math.abs(v) < 2 ? ink('s') : -1;
      return u > -4.5 && u < -1.5 && v >= -0.5 && v < 0.5 ? ink(u < -3 ? 'i' : 'l') : -1;
    }));
    const sleeve = (s: Pt, h: Pt) => {
      const a = Math.atan2(h[1] - s[1], h[0] - s[0]), len = Math.max(1, Math.hypot(h[0] - s[0], h[1] - s[1]) - 1);
      solid(bar(s, a, (u, v) => (u >= -1 && u < len && Math.abs(v) < 1.5 ? ink(SLEEVE[Math.min(4, Math.max(0, Math.floor((u / len) * 5)))][Math.min(2, Math.floor(1.5 - v))]) : -1)));
    };
    // the far hand on its way to the pommel; raised above the shoulder it passes behind the head
    const pom: Pt = [H[0] - 3.6 * Math.cos(p.ang), H[1] - 3.6 * Math.sin(p.ang)], G: Pt = [Math.round(FAR[0] + X + (pom[0] - FAR[0] - X) * p.two), Math.round(FAR[1] + cy + (pom[1] - FAR[1] - cy) * p.two)];
    const farHand = () => solid(HAND.slice(1).flatMap((row, j) => [...row].slice(1).map((c, i): Px => [G[0] + i, G[1] + j, ink(c)])));
    if (p.back) sword();
    legs();
    stamp('B', X, cy);
    stamp('K', X, Y);
    if (reach) { // the free hand on an arm of its own: thrown, held out for balance, on the ground; the head covers it where they meet
      const h: Pt = [Math.round(FAR[0] + X + p.arm[0]), Math.round(FAR[1] + cy + p.arm[1])];
      sleeve([20 + X, 17 + cy], h);
      solid(HAND.slice(1).flatMap((row, j) => [...row].slice(1).map((c, i): Px => [h[0] + i, h[1] + j, ink(c)])));
    } else if (!p.two) stamp('F', X + Math.round(p.far[0]), cy + Math.round(p.far[1]));
    else if (G[1] < 14) sleeve([20 + X, 17 + cy], G);
    stamp('H', hd[0], hd[1], nod);
    if (p.shut) for (const [x, y, c] of [[17, 11, 'e'], [17, 12, 'q'], [18, 12, 'j'], [19, 12, 'q']] as const) { const [nx, ny] = nod(x, y); set(x + hd[0] + Math.round(nx), y + hd[1] + Math.round(ny), ink(c)); }
    if (p.fx >= 10) trail({ ink, set }, p.fx);
    else if (p.fx) { // the slash: a crescent, thin where the cut began, wide and white at the blade
      const [a0, a1] = SMEAR[p.fx - 1], o: Pt = [15 + X, 18 + Y];
      for (let y = -17; y < 18; y++) for (let x = -17; x < 18; x++) {
        const t = (Math.atan2(y, x) - a0) / (a1 - a0), d = Math.hypot(x, y);
        if (t >= 0 && t <= 1 && d <= 13.5 && d > 13.5 - 4 * t) set(o[0] + x, o[1] + y, ink(d > 13.5 - 2 * t ? 'h' : t > 0.6 ? 'v' : 'i'));
      }
    }
    if (asPainted) { // the arm and sword as painted: the arm leans from the shoulder to the hand, the tip follows a beat late
      stamp('S', X + gx, Y, x => [0, x > 18 ? Math.round(p.tip) : gy]);
      stamp('A', X, Y, (_, y) => [gx * Math.min(1, Math.max(0, (y - 16) / 6)), y > 19 ? gy : Math.round(p.br)]);
    } else {
      if (!p.back) sword();
      if (p.two && G[1] >= 14) sleeve([20 + X, 17 + cy], G);
      sleeve([SHOULDER[0] + X, SHOULDER[1] + cy], H);
      if (p.two) farHand();
      solid(HAND.flatMap((row, j) => [...row].map((c, i): Px => [H[0] + i - 1, H[1] + j - 1, ink(c)])));
    }
    stamp('P', X, cy);
    flash({ ink, set }, p.fx);
  },
};
