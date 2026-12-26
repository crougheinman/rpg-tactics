// Orm (public/sprites/orm.png): hooded robe, braided beard, a staff as tall as he is. The legs hide under the robe: he walks on hem and boots, the staff
// planted at every other step. Attack: the crystal charges, a thrust of the staff, a burst.
import { ANIM_LEN, EIN, ELIN, EOUT, Pt, smooth } from '../keys';
import { Clip, PaintedSpec, Rig } from './engine';
import { GEM, convene, crush } from './orm-crush';
import { ormSpell } from './orm-spell';

/** H hood + face, W beard, B torso, N near sleeve + fist, G robe skirt + cape, L / R boots, A staff hand + cuff, S / Z staff above / below the hand. */
const mask = [
  '................................',
  '.............HHHH.....SS........',
  '...........HHHHHHHHH.SSSS.......',
  '..........HHHHHHHHHHHSSSSS......',
  '.........HHHHHHHHHHHHSSSSS......',
  '.........HHHHHHHHHHHHSSSSS......',
  '.........HHHHHHHHHHHHHSSS.......',
  '.........HHHHHHHHHHHHHSSSS......',
  '.........HHHHHHHHHHHHHSSSS......',
  '.........HHHHHHHHHHHHHSSS.......',
  '........HHHHHHHHHHHHHHSSS.......',
  '........HHHHHHHHHHHHHHSSS.......',
  '........HHHHHHHHHHHHHHSSS.......',
  '.........HHHHWHHHWWWWWSSS.......',
  '..........HHHWWWWWWWWWSS........',
  '..........HHHWWWWWWWWWSS........',
  '.........NNNNBBBWWWWBBSSA.......',
  '.........NNNNBBBWWWWBAAAA.......',
  '........NNNNNBBBWWWBBAAAAA......',
  '........NNNNNBBBWWWBBAAAAA......',
  '........NNNNNBBBWWWBBBAAAA......',
  '.......GGNNNNBBBWWWBBBZZZ.......',
  '.......GGNNNNBBBBWWBBBBZ........',
  '.......GGNNNNBBBBBBBBBZZ........',
  '.......GGNNNNGGGGGGGGGZZ........',
  '......GGGGGGGGGGGGGGGGZZ........',
  '......GGGGGGGGGGGGGGGGZZ........',
  '......GGGGGGGGGGGGGGGGZZ........',
  '.......GG.LLLLGGGGGGR..Z........',
  '..........LLLLL.RRRRRR.Z........',
  '...........LLLL..RRRRR..........',
  '................................',
];
const GRIP: Pt = [23, 18], REST = -Math.PI / 2, [gx, gy] = GRIP; // staff hand, staff angle (upright)
const R = Math.round, clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), TAU = 2 * Math.PI;
const DEAD: Record<string, string> = { w: 'y', c: 'z', C: 'z', B: 'j', b: 'j', a: 'f' }, SLEEVE = 'uTt'; // the crystal's colours gone dark; the sleeve across

// Rig as used here: tip = px the hand has slid down the staff (< 0: up), tail[1] = the beard's drop, far = the near arm, pull = the crystal's glow (0-1),
// fx = the burst (1 flash, 2 ring, 3 sparks)
// The lags are such that frame 0 is still the painted figure.
const idle: Clip = i => {
  const u = i / ANIM_LEN, w = (lag: number) => smooth(u, lag), br = R(w(0)), hand = R(w(0.12));
  return { br, head: [0, R(w(0.07)) - br], tail: [0, R(w(0.17)) - R(w(0.07))], hand: [gx, gy + hand], tip: hand, far: [0, R(w(0.23)) - br], sway: [0, -R(1.4 * w(0.2))], pull: 0.8 * w(0.25) - 0.3, shut: +(i >= 16 && i <= 18) };
};
/** Two shuffling steps per loop; the staff is set down with the near foot and pushed back past him, then lifted and carried forward. */
const walk: Clip = i => {
  const u = i / ANIM_LEN, step = (v: number, at: number): Pt => { v -= Math.floor(v); if (v < 0.5) return [at + 3 - 12 * v, 0]; const t = 2 * v - 1; return [at - 3 + 6 * t * t * (3 - 2 * t), 1.6 * Math.sin(Math.PI * t)]; };
  const rise = (v: number) => R(0.55 * Math.cos(2 * TAU * (v - 0.05)) - 0.45), bob = rise(u), [push, lift] = step(u, 0);
  return { nf: step(u, 2), ff: step(u + 0.5, -2), bob, head: [0, rise(u - 0.05) - bob], tail: [0.8 * Math.sin(2 * TAU * (u - 0.2)), rise(u - 0.12) - rise(u - 0.05)], far: [-0.4 - Math.sin(TAU * (u + 0.2)), 0],
    hand: [gx + push / 3, gy], tip: bob + +(lift > 0.6), ang: REST - push * 0.055, sway: [0.2 + 1.2 * Math.sin(2 * TAU * (u - 0.16)), -0.6 + 0.9 * Math.sin(2 * TAU * (u - 0.05))] };
};

const raise: Partial<Rig> = { hand: [23, 13], ang: REST - 0.28, tip: -2, lean: -1, bob: 2, far: [-1, -1], nf: [-1, 0], ff: [1, 0], pull: 1, sway: [1, 0] };
const cast: Partial<Rig> = { hand: [21, 15], ang: -0.3, tip: -8, lean: 1, bob: 1, far: [-1, -1], nf: [-1, 0], ff: [2, 0], pull: 1, sway: [-1, 0] };
const sunk = (bob: number, o: Partial<Rig> = {}): Partial<Rig> => ({ bob, tip: bob, shut: 1, ...o }); // the hand slides down the standing staff
const lying: Partial<Rig> = { rot: 1, shut: 1 }; // on his back, the staff along his far side
const recoil: Partial<Rig> = { lean: -2, bob: 1, shut: 1, hand: [gx, gy - 1], ang: REST - 0.1, nf: [-1, 0], ff: [1, 0], sway: [1, 0], far: [-1, -1] };

export const orm: PaintedSpec = {
  mask,
  // black, blues, teals, whites and greys, crystal, skin, browns
  inks: { K: [13, 1], K2: [21, 2], K3: [19, 23], n: [12, 2], d: [17, 2], u: [13, 2], t: [14, 2], T: [17, 3], w: [22, 3], g: [14, 8], G: [13, 9], y: [20, 6], z: [20, 9], j: [19, 13], f: [14, 14],
    c: [22, 2], C: [24, 3], B: [23, 4], b: [24, 4], a: [21, 4], s: [10, 22], S: [17, 8], r: [16, 8], R: [19, 8], e: [17, 7], o: [24, 8], p: [19, 7], q: [23, 12], v: [23, 22], m: [12, 28], l: [23, 8] },
  blacks: ['K', 'K2', 'K3'],
  patch: {
    H: [2, 20, ['K', '.K', '.K', '.K', '..K', '..K', '..K', '..K', '..K', '..K', '..K']],
    W: [13, 22, ['K', 'K', 'K']],
    B: [13, 12, ['KKKKKKKKKK', 'KddddddddK', 'KddddddddK', 'K...ddddo.K', 'K...ndddnnnK', 'K...ndtn..tnK', 'K...ntt...tdK', 'K...dtt..KndK', 'K...Kpp...ppK', 'K...o', 'K']],
    G: [21, 9, ['ndttddddddddK', 'ndttddddddddK', 'ndttddttddttdK', 'nddn.........K']],
    S: [16, 22, ['.o']],
    Z: [16, 22, ['', 'KoK', 'KqK', 'KqK', 'KqK', '', '', '', '', '', '', '', 'K', 'K']],
    L: [25, 10, ['KvmmK', 'KvmmK', 'KvmmK']],
    R: [25, 16, ['KvqpqK', 'KvqpqK', 'KvqpqK', 'Kvqp.K']],
    N: [25, 9, ['KKKK']],
    A: [16, 20, ['..KK', 'K']],
  },
  grip: GRIP, ang: REST,
  legs: { hip: 25, boot: 28, kneel: [0, 0] }, // unused: the boots move whole, the robe hides the rest
  pivot: [15, 30],
  attack: [[0, {}], [3, { hand: [23, 17], ang: REST + 0.08, tip: 0, bob: 1, pull: 0.2 }], [7, { ...raise, pull: 0.7 }], [10, raise], [11, { ...cast, hand: [23, 14], ang: -0.95, tip: -5, lean: 0, pull: 0.8 }, ELIN], [12, { ...cast, fx: 1 }, ELIN],
    [13, { ...cast, fx: 2, pull: 0.5 }, ELIN], [15, { ...cast, fx: 3, pull: 0.5 }], [17, { ...cast, pull: 0.4 }], [21, { hand: [23, 15], ang: -1.15, tip: -4, bob: 1, ff: [1, 0], pull: 0.2 }], [25, { hand: [23, 18], ang: REST + 0.06 }], [28, {}], [29, {}]],
  combo: ormSpell, // one move: the spell of the battle phase
  crush,
  clips: {
    idle, walk,
    hit: [[0, recoil], [3, { ...recoil, bob: 2, head: [-1, 1], ang: REST - 0.16 }, EOUT], [5, { ...recoil, bob: 2, head: [-1, 1], ang: REST - 0.16 }], [10, { ...recoil, lean: -1, nf: [-2, 1] }], [14, { lean: -1, shut: 1, nf: [-2, 0], ff: [1, 0], tail: [0, 1] }],
      [17, { nf: [-2, 0], sway: [-1, -1] }], [20, { nf: [-1, 1], bob: 1, tip: 1 }], [23, { sway: [0, -1], tail: [0, 1] }], [28, {}], [29, {}]],
    death: [[0, recoil], [3, { ...recoil, bob: 2, head: [-1, 1], ang: REST - 0.16 }, EOUT], [5, { ...recoil, bob: 2, head: [-1, 1], ang: REST - 0.16 }], [8, sunk(2, { nf: [0, 1] })], [11, sunk(4, { head: [1, 1] })], [14, sunk(5, { head: [1, 1] })],
      [15, sunk(5, { head: [1, 1], rot: 0.02, ang: REST - 0.12 })], [18, sunk(4, { rot: 0.2, ang: REST - 0.25 }), EIN], [20, { ...lying, bob: 2, tip: 2, rot: 0.58, ang: REST - 0.14 }, ELIN], [21, { ...lying, bob: 1, tip: 2, rot: 0.8, ang: REST - 0.06 }, ELIN], [22, lying, ELIN], [23, { ...lying, fy: -1 }, ELIN], [24, lying], [27, { ...lying, pull: -1 }], [29, { ...lying, pull: -1 }]],
  },

  draw(kit, p) {
    if (p.free) return convene(kit, p);
    const { X, Y, cy, hd, H, ink, set, stamp, solid, bar } = kit;
    // the staff turns about the hand as whole painted rows sheared along its axis (crystal and butt keep their shape), on its side once it points more forward than up
    const c = Math.cos(p.ang), s = Math.sin(p.ang), flat = c > 0.72, slip = R(p.tip);
    // (what is behind the hand then is behind him: dropped)
    const staff = (x: number, y: number): Pt => { const u = gy - y + slip, q = gy - Math.min(27, Math.max(5, y)) + slip, v = x - gx; if (flat && u < -1) return [99, 0]; return flat ? [H[0] + u * c, H[1] + q * s + v] : [H[0] + q * c + v, H[1] + u * s]; };
    const pole = (part: string) => stamp(part, 0, 0, (x, y) => { const [a, b] = staff(x, y); return [a - x, b - y]; });
    const g = staff(22.5, 4).map(R) as Pt, light = (x: number, y: number, k: string) => { x += g[0]; y += g[1]; if (x > 2 && x < 32 && y >= 0 && y < 31) set(x, y, ink(k)); };
    const disc = (r: number, tone: (d: number, x: number, y: number) => string) => { for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) { const d = Math.hypot(x, y), k = d < r ? tone(d, x, y) : ''; if (k) light(x, y, k); } };

    if (p.fx === 2) disc(7.6, d => (d > 6.4 ? 'b' : d > 5.2 ? 'c' : ''));
    stamp('R', R(p.ff[0]), -R(p.ff[1]));
    stamp('L', R(p.nf[0]), -R(p.nf[1]));
    stamp('G', 0, 0, (_, y) => { const t = clamp((y - 22) / 5); return [X * (1 - t) + p.sway[0] * t, Y * (1 - t) + p.sway[1] * t]; });
    stamp('B', X, cy);
    stamp('H', hd[0], hd[1]);
    if (p.shut) for (const [x, y, k] of [[16, 10, 'R'], [18, 10, 'R'], [19, 10, 'e'], [16, 11, 'p'], [18, 11, 'p'], [19, 11, 'p']] as const) set(x + hd[0], y + hd[1], ink(k));
    if (Math.hypot(H[0] - gx - X, H[1] - gy - Y) > 2.5) { // the arm leaves the body: a sleeve from the shoulder to the cuff
      const o: Pt = [19.5 + X, 18 + cy], a = Math.atan2(H[1] - o[1], H[0] - 2 - o[0]), len = Math.hypot(H[1] - o[1], H[0] - 2 - o[0]);
      solid(bar(o, a, (u, v) => (u >= -1 && u <= len && Math.abs(v) < 1.5 ? ink(SLEEVE[Math.floor(v + 1.5)]) : -1)));
    }
    stamp('W', hd[0], hd[1], (_, y) => { const t = clamp((y - 14) / 4); return [p.tail[0] * t, y > 15 ? p.tail[1] : 0]; });
    if (!flat) pole('Z');
    pole('S');
    if (p.pull > 0.5) { // the charge: a blue halo that grows, and specks drawn in to it
      const r = 2.4 + 1.9 * p.pull;
      disc(8, (_, x, y) => { const e = (Math.abs(x) + Math.abs(y) + Math.max(Math.abs(x), Math.abs(y))) / 2; return e > r ? '' : e > r - 1 ? 'a' : 'b'; });
      if (!p.fx && p.ang < -1.5) for (const [x, y] of [[1, 0.5], [-1, 0.1], [0.5, 1], [-0.7, 0.8]]) { const q = 9 - 4 * ((p.pull * 5) % 1), i = R(x * q), j = R(y * q); light(i, j, 'c'); light(i + 1, j, 'w'); }
    }
    if (p.pull > 0.1 || p.pull < -0.5) GEM.forEach((row, j) => [...row].forEach((k, i) => { if (k === '.') return; const [x, y] = staff(21 + i, 2 + j), hot = p.pull * 3 - Math.hypot(i - 1.5, j - 1.5); set(R(x), R(y), ink(p.pull < 0 ? DEAD[k] : hot > 0.7 ? 'w' : hot > -0.4 && k !== 'w' ? 'c' : k)); }));
    if (p.fx === 1) disc(8, (d, x, y) => (d < 2.6 ? 'w' : d < 3.6 ? 'c' : (x === 0 || y === 0) && d < 7.5 ? (d < 5.5 ? 'w' : 'c') : Math.abs(x) === Math.abs(y) && d < 6 ? 'c' : d < 4.6 ? 'b' : ''));
    if (p.fx === 3) for (const [x, y] of [[-3, -6], [3, -5], [-5, 5], [2, 6], [4, 3]]) { light(x, y, 'c'); light(x, y + 1, 'b'); }
    stamp('A', H[0] - gx, H[1] - gy);
    stamp('N', X, cy, (_, y) => { const t = clamp((y - 16) / 5); return [p.far[0] * t, p.far[1] * t]; });
  },
};
