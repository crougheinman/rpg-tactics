// The Draugr (public/sprites/draugr.png, mirrored to face right): rusted horned helm, big near pauldron, empty near fist, bearded axe in the far hand.
// Attack: an overhead cleave. The axe hangs level in the still with its edge down, so its blade already leads a clockwise chop.
import { ANIM_LEN, EIN, ELIN, EOUT, Pt, smooth } from '../keys';
import { Clip, PaintedSpec, Px, Rig } from './engine';

/** H helm + face, P near pauldron, A near arm + fist, B chest + collar, K belt + skirt, F far arm (rags, hand), S axe, L / R near / far leg. */
const mask = [
  '................................',
  '..................H.............',
  '.............H....HH............',
  '............HH..H.HHH...........',
  '...........HH.HHHHHHH...........',
  '...........HHHHHHHHHH...........',
  '...........HHHHHHHHH............',
  '............HHHHHHHH............',
  '............HHHHHHHH............',
  '.........PPPHHHHHHHH............',
  '........PPPPPHHHHHHHH...........',
  '.......PPPPPPHHHHHHHH...........',
  '.......PPPPPPHHHHHHHH...........',
  '......PPPPPPPBHHHHHHH...........',
  '......PPPPPPPBBBBBBBBB..........',
  '.......PPPPPPBBBBBBBBFF.........',
  '.......AAAAABBBBBBBBBF..........',
  '......AAAAAABBBBBBBBBFF.........',
  '......AAAAAABBBBBBBBBFF.........',
  '......AAAAAKKKKKKKKKFFF.........',
  '......AAAAAKKKKKKKKKFFFS....S...',
  '......AAAAAKKKKKKKKKFFFSSSSSS...',
  '......AAAAAKKKKKKKKKFFFSSSSSSS..',
  '......AAAAAAKKKKKKKKK...SSSSS...',
  '.......AAAAAKKKKKKKK....SSSSS...',
  '........AAAAKKK.KKKK...SSSSSS...',
  '.........LLLLLL.RRRR..SSSSSSS...',
  '.........LLLLL..RRRRR..SSSSS....',
  '..........LLLL...RRRR....SS.....',
  '..........LLLLL.................',
  '...........LLLL.................',
  '................................',
];

const GRIP: Pt = [21, 21], SHOULDER: Pt = [20, 16], EYE: Pt = [16, 10];
const ARM = ['fUf', 'UUf', 'fUU', 'WFI', 'WFR', 'PFI'], HAND = ['WWF', 'PFI']; // 3 px across, shoulder to wrist; the fist
/** The axe side on, without its outline: along the haft (columns, from u = 2) and across it to the edge (rows, from v = 0). */
const AXE = ['Gqqwpj', '.VwEwi', '.zzosk', '.pppw.', 'cooko.', 'ookoo.', '.xooj.', '..n...'];
const SMEAR = [[-2.1, -0.9], [-1.2, 0.1], [-0.9, 0.5], [-0.2, 0.6]]; // slash trail [start, end] angles by strength (Rig.fx)

const h = (x: number, y: number): Pt => [GRIP[0] + x, GRIP[1] + y];

// idle: the chest heaves, then pauldron, head, fist, axe and skirt, a beat apart; the eye swells and fades once (pull)
const idle: Clip = i => {
  const u = i / ANIM_LEN, w = (lag: number) => Math.round(smooth(u, lag)), br = w(0);
  return { br, tail: [0, w(0.05) - br], head: [0, w(0.1) - br], far: [0, w(0.16)], hand: h(0, w(0.2)), tip: w(0.24) - w(0.2), sway: [0, -1.2 * smooth(u, 0.22)], pull: smooth(u, 0.15) };
};

// walk: short planted steps under a big bob: down on the footfall, up between them; he rolls over the standing leg and drags the axe a beat behind
const foot = (u: number, at: number): Pt => { u -= Math.floor(u); if (u < 0.5) return [at + 3 - 12 * u, 0]; const v = 2 * u - 1; return [at - 3 + 6 * v * v * (3 - 2 * v), 2 * Math.sin(Math.PI * v)]; };
/** The far sole stands two rows higher in the still: it presses down a row while it carries him alone. */
const press = ([x, y]: Pt, u: number): Pt => [x, u > 0.55 && u < 0.95 ? -1 : y];
const heave = (u: number) => 1.4 * Math.cos(4 * Math.PI * (u - 0.05));
const walk: Clip = i => {
  const u = i / ANIM_LEN, bob = Math.round(heave(u)), sw = Math.cos(2 * Math.PI * (u - 0.04)), late = (lag: number) => Math.round(heave(u - lag)) - bob;
  return { nf: foot(u, 1.5), ff: press(foot(u + 0.5, -1.5), u), bob, lean: 0.5 + 0.8 * Math.sin(2 * Math.PI * (u - 0.1)), head: [0, Math.max(-1, Math.min(1, late(0.06)))], tail: [0, 0], far: [2 * sw, late(0.04)],
    hand: h(-1.2 * sw, late(0.08)), tip: late(0.14) - late(0.08), sway: [-0.8 + 0.8 * Math.sin(4 * Math.PI * (u - 0.2)), -0.7 + 0.8 * Math.sin(4 * Math.PI * (u - 0.12))] };
};

// attack: the axe heaved up over the helm (0-8), a squash (10), the chop (11), its edge home on ATTACK_IMPACT (12), sunk and held, dragged back
const up: Partial<Rig> = { hand: [23, 11], ang: -1.8, lean: -2, far: [-1, 0], nf: [-1, 0] };
const blow: Partial<Rig> = { hand: [20, 17], ang: 0.1, lean: 3, bob: 1, head: [0, 1], far: [-3, -1], nf: [-1, 0], ff: [3, 0], sway: [-2, -1], fx: 2 };
const sunk: Partial<Rig> = { ...blow, hand: [20, 18], ang: 0.35, bob: 2, head: [1, 0], sway: [-1, 0] };

// hit: thrown back, the empty arm flung forward, a stagger step
const hit0: Partial<Rig> = { lean: -2, bob: 1, hand: h(-1, -1), far: [2, -1], shut: 1, nf: [-1, 0], ff: [1, 0], sway: [2, 0], tip: 1 }, hit3: Partial<Rig> = { ...hit0, bob: 2, head: [-1, 1], hand: h(-1, -2), far: [3, -2], tip: 0 };

// death: the recoil, the axe slips from the hand (fx -1: it lies at `tail` at the angle `ang`, both on the ground, not on him), knees, the fall onto the back
const gone: Partial<Rig> = { fx: -1, shut: 1, ang: -0.67, tail: [21, 27] };
const knees: Partial<Rig> = { ...gone, bob: 4, head: [1, 1], hand: h(0, -2), far: [1, 0], kneel: 1, nf: [-3, 0], ff: [2, 0], sway: [1, 0] };
const flat: Partial<Rig> = { ...gone, rot: 1, bob: 2, head: [0, 1], hand: h(-1, -1), far: [1, -1], ff: [-1, 0], sway: [1, 0], tail: [21, 33] };
const SLIDE = 17; // how far the engine slides him right while he falls

export const draugr: PaintedSpec = {
  mask,
  // black, near-blacks, plum rags, browns, steels dark to light, rust, bone, dead skin light to dark, the eye
  inks: { K: [18, 1], y: [12, 10], z: [15, 10], C: [20, 10], v: [12, 9], c: [14, 4], q: [14, 7], f: [20, 4], U: [21, 18], T: [14, 18], G: [8, 12], V: [13, 19], k: [19, 5],
    d: [15, 4], p: [19, 6], w: [13, 9], o: [17, 6], h: [14, 5], i: [15, 5], s: [17, 7], E: [12, 11], x: [11, 10], n: [15, 6], j: [17, 5],
    W: [21, 20], P: [9, 17], F: [17, 11], J: [17, 13], I: [14, 13], R: [14, 17], Q: [13, 17], A: [16, 10] },
  blacks: ['K', 'y'],
  patch: {
    H: [9, 10, ['.KK', 'Kvv', 'KKv', 'KKv', '.KK']],
    B: [10, 8, ['....KKKKKKKK', '...KcccccccK', '..KccccccccK', '..KcccccccccK', '..KcIcc', '..KcIcc', '..KcJ', '..KcK', '..KTK', '..KKK.......K']],
    K: [20, 11, ['K', 'K', 'f', 'KfUUUUfUK', '........K']],
    A: [14, 7, ['KIFIK', 'KIFIK']],
    L: [21, 9, ['.KKKKK', '.KfVVK', '.KfVfK', '.KfVfK', '.KfVfK']],
    R: [21, 15, ['.KfVK', '.KfVK', '.KfTK', '.KfTK', '.KfTK']],
  },
  grip: GRIP, ang: 0,
  legs: { hip: 21, boot: 27, kneel: [38, 16] },
  pivot: [12, 30],
  attack: [[0, {}], [3, { hand: [23, 17], ang: -0.7, lean: -1 }], [8, up], [10, { ...up, hand: [23, 10], ang: -2.1, bob: 1, ff: [1, 1] }], [11, { ...blow, hand: [20, 11], ang: -0.9, head: [0, 0], lean: 1, bob: 0, ff: [2, 1], fx: 1 }, ELIN], [12, blow, ELIN],
    [13, { ...sunk, fx: 3 }, ELIN], [14, { ...sunk, fx: 4 }], [15, { ...sunk, fx: 0 }], [19, { ...sunk, fx: 0, head: [0, 0] }], [23, { hand: [21, 20], ang: 0.15, lean: 1, bob: 1, nf: [-1, 1], ff: [1, 0] }], [27, {}], [29, {}]],
  clips: {
    idle, walk,
    hit: [[0, hit0], [3, hit3, EOUT], [5, { ...hit3, tip: 1 }], [8, { ...hit0, bob: 2, nf: [-2, 1], sway: [0, 0] }], [11, { ...hit0, lean: -1, nf: [-2, 0], tip: 0 }], [15, { lean: -1, far: [1, 0], shut: 0, nf: [-2, 0], ff: [1, 0] }], [20, { nf: [-1, 1], bob: 1 }], [24, { br: 1, tip: 1 }], [28, {}], [29, {}]],
    death: [[0, { ...hit0, tail: [22, 21] }], [3, { ...hit3, tail: [22, 21] }, EOUT], [5, { ...hit3, fx: -1, tail: [22, 21] }], [8, { ...gone, ang: -0.4, bob: 2, hand: h(1, -2), far: [2, -1], nf: [0, 1], ff: [1, 0] }, EIN], [11, { ...knees, bob: 3 }], [14, knees], [15, { ...knees, rot: 0.02 }],
      [18, { ...knees, kneel: 0, bob: 5, hand: h(1, -2), far: [2, -1], rot: 0.2, nf: [0, 0], tail: [21, 28] }, EIN], [22, flat, ELIN], [23, { ...flat, fy: -1, tail: [21, 34] }, ELIN], [24, flat], [29, flat]],
  },

  draw({ X, Y, cy, hd, H, ink, set, stamp, solid, bar, legs }, p) {
    const R = Math.round, gx = H[0] - X - GRIP[0], gy = H[1] - Y - GRIP[1], hem = (_: number, y: number): Pt => { const t = Math.min(1, Math.max(0, (y - 21) / 3)); return [p.sway[0] * t, p.sway[1] * t]; };
    const painted = Math.abs(gx) < 3 && Math.abs(gy) < 3 && (p.fx < 0 || (Math.abs(p.ang) < 0.06 && !p.fx));
    const axe = (o: Pt, a: number) => solid(bar(o, a, (u, v) => {
      if (u >= -3.5 && u < 1.5) return v >= -0.5 && v < 0.5 ? ink(u < -2.5 ? 'k' : 'G') : -1; // the haft through the fist
      const c = AXE[Math.floor(v + 0.5)]?.[Math.floor(u - 1.5)];
      return c && c !== '.' ? ink(c) : -1;
    }));
    if (p.fx > 0) { // the slash, behind him: a crescent, thin where the chop began, wide and white at the edge
      const [a0, a1] = SMEAR[p.fx - 1];
      for (let y = 2; y < 31; y++) for (let x = 2; x < 32; x++) {
        const t = (Math.atan2(y - 15, x - 19) - a0) / (a1 - a0), d = Math.hypot(x - 19, y - 15);
        if (t >= 0 && t <= 1 && d <= 12.5 && d > 11.2 - 4 * t) set(x, y, ink(d > 12.5 - 2.5 * t ? 'j' : t > 0.6 ? 'x' : 'i'));
      }
    }
    legs();
    if (painted) {
      if (!p.fx) stamp('S', X + gx, Y + gy, x => [0, x > 24 ? p.tip : 0]);
      stamp('F', X, Y, (_, y) => { const t = Math.min(1, Math.max(0, (y - 15) / 4)); return [gx * t, y > 18 ? gy : R(p.br)]; });
    }
    stamp('B', X, cy);
    stamp('K', X, Y, hem);
    stamp('H', hd[0], hd[1]);
    const eye = (x: number, c: string) => set(EYE[0] + x + hd[0], EYE[1] + hd[1], ink(c));
    if (p.shut) eye(0, 'y');
    else if (p.pull > 0.5) { eye(1, 'A'); if (p.pull > 0.85) eye(0, 'x'); }
    if (!painted) { // arm and axe redrawn at the angle from the still's colours
      const s: Pt = [SHOULDER[0] + X, SHOULDER[1] + cy], a = Math.atan2(H[1] - s[1], H[0] - s[0]), len = Math.max(1, Math.hypot(H[0] - s[0], H[1] - s[1]) - 1);
      if (p.fx >= 0) axe(H, p.ang);
      solid(bar(s, a, (u, v) => (u >= -1 && u < len && Math.abs(v) < 1.5 ? ink(ARM[Math.min(5, Math.max(0, Math.floor((u / len) * 6)))][Math.min(2, Math.floor(1.5 - v))]) : -1)));
      solid(HAND.flatMap((row, j) => [...row].map((c, i): Px => [H[0] + i - 1, H[1] + j - 1, ink(c)])));
    }
    const arm = (_: number, y: number): Pt => { const t = Math.min(1, Math.max(0, (y - 15) / 6)); return [p.far[0] * t, p.far[1] * (y > 17 ? 1 : 0)]; };
    stamp('A', X, Y, arm);
    stamp('P', X, cy + (p.tail[0] ? 0 : R(p.tail[1])));
    if (p.fx < 0) { // the dropped axe: the engine will turn the whole picture, so it is turned the other way first
      const q = (p.rot * Math.PI) / 2, c = Math.cos(q), s = Math.sin(q), x = p.tail[0] - 12 - SLIDE * s, y = p.tail[1] - 30;
      axe([c * x - s * y + 12, s * x + c * y + 30], p.ang + q);
    }
    if (p.fx === 2 || p.fx === 3) for (let i = -3; i <= 3; i++) for (const [x, y] of [[31 - p.fx + i, 20 + 3 * p.fx], [31 - p.fx, 20 + 3 * p.fx + i]]) // the impact: a star at the edge
      if (Math.abs(i) < p.fx + 1 && x < 32 && y < 31) set(x, y, ink(Math.abs(i) < 2 ? 'j' : 'x'));
  },
};
