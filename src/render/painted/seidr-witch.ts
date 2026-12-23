// The Seidr Witch, a foe (public/sprites/seidr-witch.png, mirrored to face right: all coordinates are the mirrored still's): horned headdress, long plum hair,
// plum robe, a gnarled staff with a hooked head in the far hand. Attack, a hex: green light gathers in the hook, the staff is thrust forward and it bursts.
// The robe hides her legs: she shuffles, and sinks into it instead of kneeling; the staff drops from her hand and lands beside her.
import { ATTACK_IMPACT, EIN, ELIN, EOUT, Key, Pt, smooth, track } from '../keys';
import { Kit, PaintedSpec, Px, Rig } from './engine';

/** H head, horns and front locks, T back hair, S staff, A staff hand, F its sleeve, B chest, N near arm, C bead string, G gown, L / R near / far boot. */
const mask = [
  '................................',
  '............HH...HH....S........',
  '...........HHH...HHH..SSSS......',
  '..........HHH.....HHHHSSSSS.....',
  '..........HHHHHHHHHHHH..SSSS....',
  '..........HHHHHHHHHHHH..SSSS....',
  '..........HHHHHHHHHHHHSSSSS.....',
  '.........HHHHHHHHHHHHHSSSS......',
  '.........HHHHHHHHHHHHSSSS.......',
  '.........HHHHHHHHHHHHSSSS.......',
  '........TTTTTHHHHHHHH.SSS.......',
  '.......TTTTTTHHHHHHHH.SSS.......',
  '.......TTTTTTHHHHHHHHHSSS.......',
  '.......TTTTTTHHHHHHHHHSSS.......',
  '.......TTTTTTHHHHHHHHHSSS.......',
  '.......TTTTTTHHBBBBFFFAAAA......',
  '.......TTTTNNNHBBBBFFFAAAA......',
  '........TTNNNNBBBBBFFFAAAA......',
  '.........NNNNNBBBBBFFFAAA.......',
  '........NNNNNNBBBBBFFFSSS.......',
  '........NNNNNBBBBBBFFFSSS.......',
  '........NNNNNGGGGGGFFFSSS.......',
  '........NNNNNNGGGGG...SSS.......',
  '........NNNNNGGCGGGG..SSS.......',
  '.........NNNGGCCGGGG..SSS.......',
  '..........GGGGCGGGGG..SS........',
  '.........GGGGGGGGGGGG.SS........',
  '.........GGGGGGGGGGGG.SS........',
  '.........GGGGGGGGGGG..SS........',
  '...........LLLLRRRRR..S.........',
  '............LLL.................',
];
while (mask.length < 32) mask.push('.'.repeat(32));
const REST = -Math.PI / 2, GRIP: Pt = [23, 16], LOOSE = -1, DROP: Pt = [7, 15];
/** The staff without its outline, columns 22-26 of rows 2-28 (the hand holds row 16). */
const STAFF = ['.B...', 'FFG..', '...N.', '...RS', '..RX.', '.RX..', 'RX...', ...'RFRRXXXRXFFXRNXXKK66'].map(r => r.padStart(r.length > 1 ? 0 : 2, '.').padEnd(5, '.'));
const HOOK = 11; // distance from the hand to the hollow of the hook, where the light gathers
const clamp = (t: number) => Math.min(1, Math.max(0, t)), R = Math.round;

// Rig fields used her own way: tip = how far the hand has slid up the staff, kneel = the horns' lag behind the head, pull = the clock (frame),
// fx = the attack's frame (0 = no spell; LOOSE = the staff is out of her hand and `hand` is where it is)
const base: Partial<Rig> = { bob: 0, lean: 0, br: 0, head: [0, 0], hand: GRIP, ang: REST, far: [0, 0], nf: [0, 0], ff: [0, 0], sway: [0, 0], tail: [0, 0], tip: 0, kneel: 0, shut: 0, rot: 0, fy: 0, fx: 0 };
const play = (keys: Key<Partial<Rig>>[], spell = false) => {
  const s = track(base, keys, ['shut', 'fx']);
  return (i: number): Partial<Rig> => ({ ...s(i), sway: s(i - 2).sway, tail: s(i - 3).tail, pull: i, ...(spell && { fx: i }) });
};

const raised: Partial<Rig> = { hand: [25, 11], tip: 4, lean: -1, far: [-6, -5], sway: [1, -1], tail: [-1, 0] };
const thrust: Partial<Rig> = { hand: [19, 17], ang: 0, tip: 5, lean: 2, bob: 1, far: [-3, -3], nf: [-1, 0], ff: [2, 0], sway: [-2, -1], tail: [-2, -1] };
const recoil: Partial<Rig> = { lean: -2, bob: 1, hand: [24, 15], far: [-1, -2], nf: [-1, 0], ff: [1, 0], shut: 1, sway: [1, -1], tail: [1, -1] };
const deep: Partial<Rig> = { ...recoil, bob: 2, head: [-1, 1], hand: [24, 14], far: [-2, -3], kneel: 0 };
const sunk: Partial<Rig> = { bob: 6, head: [1, 1], hand: [23, 15], tip: -5, far: [0, -2], shut: 1, tail: [0, 1] };
const flat: Partial<Rig> = { rot: 1, shut: 1, fx: LOOSE, hand: DROP, ang: -REST, tip: 0, far: [-1, 0], tail: [-1, 1], sway: [0, 0] };

export const seidrWitch: PaintedSpec = {
  mask,
  // blacks; plums dark to bright; bone and skin; staff browns; golds, trim greens, the eyes' toxic greens; belt violets; bead blue
  inks: { K: [12, 1], H: [25, 3], D: [12, 3], c: [25, 2], n: [10, 14], M: [14, 4], Q: [15, 5], b: [10, 8], W: [16, 6], p: [11, 16], P: [14, 5],
    V: [15, 6], d: [12, 9], f: [16, 9], o: [17, 15], l: [15, 12], e: [15, 9], F: [22, 3], X: [25, 6], B: [23, 2], N: [25, 4], R: [25, 5], G: [24, 3], S: [26, 5], '6': [23, 27], a: [16, 7], q: [18, 16],
    u: [21, 18], w: [21, 19], '3': [15, 25], j: [15, 11], k: [18, 11], x: [14, 20], y: [15, 20], z: [16, 20], '0': [17, 20], '2': [14, 24] },
  blacks: ['K', 'H', 'D', 'c'],
  patch: {
    U: [9, 10, ['KKKK', 'nMHH', 'nMMH', 'nMnH', 'nMnH', 'nnHH', 'nHHH', 'HHH']], // hair under the hair: what a swinging back mass uncovers
    T: [9, 9, ['KbbK', '....M', '....M', '....M', '....n', '....n', '....K']],
    H: [15, 13, ['', '.b']],
    B: [13, 11, ['....HeeH', '....HeoHKK', '..KKHeoHKKK', 'KQQ.....WQK', 'KQQ.....WQK', 'KQQ.....WQK', 'KQQ.....WMK', 'KQ......QMK']],
    G: [21, 9, ['..KQM.....K', '..KQQ.....K', '.KQb..u', '.KQ..Q3', 'K....W']],
    S: [15, 22, ['HXK', 'HRK', 'HXK', 'HFK']],
    R: [26, 16, ['KFXK', 'KFXK', 'KXRK']],
    L: [26, 11, ['KXRK', 'KXRK', 'KXRK']],
    W: [26, 15, ['KFXK', 'KFXK', 'KFXK', 'KXRK', '.KKK']], // the far boot stepping: in the still it is only a shadow under the hem
  },
  grip: GRIP, ang: REST,
  legs: { hip: 21, boot: 28, kneel: [0, 0] },
  pivot: [15, 30],
  attack: play([[0, {}], [3, { hand: [23, 17], bob: 1, tip: 0, far: [1, 0] }], [7, raised, EOUT], [10, { ...raised, bob: 1, hand: [25, 10] }], [11, { ...raised, hand: [22, 13], ang: -0.9, tip: 4, lean: 1, far: [-3, -4], ff: [1, 0] }, ELIN], [ATTACK_IMPACT, thrust, ELIN], [13, { ...thrust, bob: 2, hand: [19, 16] }],
    [18, { ...thrust, sway: [1, 0], tail: [1, 0] }], [21, { ...thrust, hand: [20, 16], ang: -0.7, tip: 5, lean: 1, bob: 0, far: [-1, -1], nf: [-1, 0], ff: [1, 0], sway: [0, 0], tail: [0, 0] }], [24, { hand: [23, 15], tip: 1 }, ELIN], [26, { br: 1 }], [28, {}], [29, {}]], true),
  clips: {
    // the breath: chest, head, horns, near hand and staff, hem and beads, hair, each a beat later; the eyes flare on 6-8 and 24-25 and blink on 16-18
    idle: i => {
      const w = (lag: number) => R(smooth(i / 30, lag)), br = w(0), hd = w(0.07);
      return { br, head: [0, hd - br], kneel: w(0.13) - hd, far: [0, w(0.12) - br], hand: [GRIP[0], GRIP[1] + w(0.17)], tip: -w(0.17), sway: [-w(0.21), -w(0.24)], tail: [-1.2 * smooth(i / 30, 0.22), 0.6 * smooth(i / 30, 0.18)], shut: i > 15 && i < 19 ? 1 : (i > 5 && i < 9) || i === 24 || i === 25 ? -1 : 0, pull: i };
    },
    // a shuffle: small steps under the hem, the staff planted for half the cycle and carried forward in the other, robe and hair a beat behind the two steps
    walk: i => {
      const u = i / 30, two = (lag: number) => Math.sin(4 * Math.PI * (u - lag)), up = (lag: number) => R(-0.5 - 0.5 * two(lag)), bob = up(0.08), hd = up(0.11);
      const foot = (v: number, at: number): Pt => { v -= Math.floor(v); const w = 2 * v - 1; return v < 0.5 ? [at + 2.6 - 10.4 * v, 0.1] : [at - 2.6 + 5.2 * w * w * (3 - 2 * w), 0.1 + 1.4 * Math.sin(Math.PI * w)]; };
      const [sx, sy] = foot(u + 0.5, 0), lift = Math.min(1, R(sy));
      return { bob, head: [0, hd - bob], kneel: up(0.16) - hd, nf: foot(u, 1.5), ff: foot(u + 0.5, -1.5), hand: [23 + sx * 0.4, 16 - bob - lift], tip: 0, far: [1.2 * Math.cos(2 * Math.PI * u), 0], sway: [1.3 * Math.sin(2 * Math.PI * (u - 0.12)), -0.6 + 0.8 * two(0.2)], tail: [-0.6 + 1.3 * two(0.22), 0.7 * two(0.3)], pull: i };
    },
    hit: play([[0, recoil], [3, deep, EOUT], [5, deep], [10, { ...recoil, lean: -1, sway: [0, 0], tail: [0, 0] }], [15, { shut: 1, bob: 1, hand: [23, 15], nf: [-1, 0], tail: [-1, 0] }], [19, { tail: [-1, 0], sway: [-1, 0] }], [23, { br: 1, tail: [0, 1] }], [28, {}], [29, {}]]),
    death: play([[0, recoil], [3, deep, EOUT], [5, deep], [8, { bob: 2, shut: 1, hand: [23, 15], tip: -1 }], [12, sunk, EIN], [14, sunk], [15, { ...sunk, hand: [23, 11], tip: 0, fx: LOOSE, rot: 0.02 }],
      [18, { ...sunk, bob: 5, rot: 0.2, hand: [23, 13], ang: -1.1, tip: 0, fx: LOOSE }, EIN], [20, { ...flat, bob: 3, rot: 0.55, hand: [16, 14], ang: 0.3 }, ELIN], [22, flat, ELIN], [23, { ...flat, fy: -1 }, ELIN], [24, flat], [29, flat]]),
  },

  draw(k, p) {
    const { X, Y, cy, hd, H, ink, set, stamp, solid, bar } = k, f = p.fx, loose = f === LOOSE, lying = loose && p.rot === 1;
    const fist: Pt = lying ? [H[0] - DROP[0] - 3, Y + 3] : loose ? [X - 2, Y + 3] : [H[0] - GRIP[0], H[1] - GRIP[1]], gx = fist[0] - X, gy = fist[1] - Y, upright = !loose && Math.abs(p.ang - REST) < 0.06;
    const turn = Math.abs(p.ang) < 0.55 ? 0 : p.ang; // almost level: exactly level, the hook keeps its shape
    const staff = () => solid(bar(lying ? DROP : H, turn, (u, v) => { const q = u < -8 && !loose ? '.' : STAFF[14 - R(u) - R(p.tip)]?.[R(v) + 1] ?? '.'; return q === '.' ? -1 : ink(q); }).filter(([, y]) => y < 30));
    const eye: Pt = [H[0] + (HOOK - p.tip) * Math.cos(turn), H[1] + (HOOK - p.tip) * Math.sin(turn)];

    if (f > 0) hex(k, f, eye, false);
    if (upright) stamp('S', fist[0], fist[1] + R(p.tip)); else if (p.rot < 0.6) staff(); // it topples behind her
    stamp('U', hd[0], hd[1]);
    stamp('T', hd[0], hd[1], (x, y) => { const t = clamp((y - 8) / 7) * clamp((14 - x) / 3); return [p.tail[0] * t, p.tail[1] * t]; });
    if (Y > 2 && !lying) { // the robe pools around her
      const pool: Px[] = [];
      for (let y = 31 - Y; y < 30; y++) { const w = (y - 25) * (0.5 - p.rot); for (let x = R(9 - w); x < 21 + w; x++) pool.push([x, y, ink(y > 28 ? 'uwwu'[x & 3] : 'QbPPpWQM'[(x + (y >> 1)) & 7])]); }
      solid(pool);
    }
    const boot = (part: string, [x, lift]: Pt) => stamp(part, R(x), -R(lift));
    boot(p.ff[1] > 0 ? 'W' : 'R', p.ff);
    boot('L', p.nf);
    // the gown hangs from the belt; its hem keeps its height and swings; the bead string swings a little further
    const hang = (more: number) => (x: number, y: number): Pt => { const t = clamp((y - 21) / 6); return [X * (1 - t) + (p.sway[0] + more) * t, Math.min(Y * (1 - t), 28 - y) + (x < 12 || x > 17 ? p.sway[1] * t : 0)]; };
    stamp('G', 0, 0, hang(0));
    stamp('C', 0, 0, hang(p.tail[0] * 0.8));
    stamp('B', X, cy);

    if (Math.hypot(...p.far) > 3.5) limb(k, [11.5 + X, 17.5 + cy], [11 + p.far[0] + X, 22 + p.far[1] + Y], ['V.l', 'fed']); // the near arm flung out, clawed
    else stamp('N', X, cy, (_, y) => { const t = clamp((y - 16) / 5); return [p.far[0] * t, p.far[1] * t]; });
    const reach = !lying && Math.hypot(gx, gy) > 3;
    if (!reach) stamp('F', X, cy, (x, y) => { const t = clamp((x - 18) / 3); return [gx * t, y < 17 ? 0 : (gy - R(p.br)) * t]; });
    else limb(k, [19.5 + X, 16.5 + cy], [H[0] - 0.5, H[1] + 0.5]);
    stamp('H', hd[0], hd[1], (_, y) => [0, y < 4 ? p.kneel : 0]);
    const face = (px: [number, number, string][]) => { for (const [x, y, q] of px) set(x + hd[0], y + hd[1], ink(q)); };
    if (p.shut > 0) face([[15, 11, 'M'], [18, 11, 'M']]);
    else if (p.shut < 0 || (f > 4 && f < 17)) face([[15, 11, 'k'], [15, 10, 'j'], [18, 10, 'j']]);

    if (f > 0) hex(k, f, eye, true);
    stamp('A', fist[0], fist[1]);
    if (p.rot >= 0.6) staff();
  },
};

/** An arm in its bell sleeve from the shoulder to the hand, redrawn: plum, a gold and green cuff; `hand` = rows of ink letters (none: the fist is drawn later). */
function limb({ ink, solid, bar }: Kit, o: Pt, h: Pt, hand?: string[]) {
  const a = Math.atan2(h[1] - o[1], h[0] - o[0]), len = Math.hypot(h[0] - o[0], h[1] - o[1]), down = Math.cos(a) < 0 ? -1 : 1;
  solid(bar(o, a, (u, v) => { const w = v * down; return u < -1 || u > len - 0.5 || w < -1.3 || w > 1 + (1.8 * u) / len ? -1 : ink(u > len - 1.5 ? (w < 1 ? 'q' : 'u') : w < -0.5 ? 'P' : w < 0.6 ? 'p' : w < 1.6 ? 'b' : 'Q'); }));
  if (hand) solid(hand.flatMap((row, j) => [...row].flatMap((q, i): Px[] => (q === '.' ? [] : [[R(h[0]) + i - 1, R(h[1]) + j - 1, ink(q)]]))));
}

/** The hex around the hook `o` on attack frame f: motes drawn in and a swelling light (4-11), the burst (12), a ring torn open (13-14), falling embers (15-19). */
function hex({ ink, set }: Kit, f: number, o: Pt, front: boolean) {
  const cx = R(o[0]), cy = R(o[1]), put = (x: number, y: number, q: string) => { if (q && x > 1 && x < 32 && y >= 0 && y < 31) set(x, y, ink(q)); };
  const disc = (tint: (d: number, x: number, y: number) => string) => { for (let y = -9; y < 10; y++) for (let x = -9; x < 10; x++) put(cx + x, cy + y, tint(Math.hypot(x, y), x, y)); };
  const mote = (x: number, y: number, q: string, tail: string, dx: number, dy: number) => { if (x > 2 && x < 31 && y > 0 && y < 30) { put(x + dx, y + dy, tail); put(x, y, q); } };
  if (!front) {
    if (f > 4 && f < 12) { const r = Math.min(4.6, (f - 3) * 0.8); disc(d => (d > r ? '' : d > r - 1 ? 'w' : d > r - 2 ? 'u' : 'j')); }
    return;
  }
  if (f > 2 && f < 11) for (let m = 0; m < 6; m++) { // drawn in on a spiral, violet to green
    const t = ((f - 2 + m * 1.9) % 6) / 6, a = m * 1.05 + f * 0.3, r = 8.5 - 6 * t, x = R(cx + r * Math.cos(a)), y = R(cy + r * Math.sin(a));
    mote(x, y, t > 0.4 ? 'k' : '0', t > 0.4 ? 'j' : 'y', Math.cos(a) > 0 ? 1 : -1, 0);
  }
  if (f > 4 && f < 12) disc(d => (d < (f > 8 ? 1.2 : 0.5) ? (f > 7 ? 'V' : 'k') : d < (f > 6 ? 1.9 : 1.2) ? 'k' : ''));
  if (f === ATTACK_IMPACT) disc((d, x, y) => { const e = d + Math.min(Math.abs(x), Math.abs(y)) * 1.7; return x < -5 ? '' : d < 2.3 || e < 3.2 ? 'V' : d < 3.4 || e < 6 ? 'k' : d < 4.3 || e < 8.3 ? 'j' : d < 5 ? 'u' : ''; });
  if (f === 13) disc((d, x) => (x > 3 ? '' : d < 1.5 ? 'V' : d < 2.6 ? 'k' : d > 4.6 && d < 5.6 ? 'k' : d >= 5.6 && d < 6.5 && Math.abs(x) < 4 ? '0' : ''));
  if (f === 14) disc((d, x) => (x > 3 ? '' : d < 1.5 ? 'k' : d > 6 && d < 7.2 && Math.abs(x) < 5 ? (d < 6.6 ? 'j' : 'y') : ''));
  if (f > 14 && f < 20) for (let m = 0; m < 5; m++) { const g = f - 14, x = cx - 4 + m * 2, y = R(cy - 6 + 3 * ((m * 2) % 3) + g * (1 + 0.15 * g)); mote(x, y, f < 18 ? (m & 1 ? '0' : 'k') : 'j', f < 18 ? (m & 1 ? 'y' : 'j') : 'u', 0, -1); }
}
