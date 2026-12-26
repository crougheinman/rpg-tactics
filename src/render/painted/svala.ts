// Svala (public/sprites/svala.png): a crooked staff with a teal crystal, planted in the near hand; ponytail, long robe. Attack: the sparks gather in the
// crystal, the staff is thrust forward and they burst. The robe hides her legs: she shuffles, and sinks into the robe instead of kneeling.
import { EIN, ELIN, EOUT, Key, Pt, smooth, track } from '../keys';
import { Kit, PaintedSpec, Px, Rig } from './engine';
import { svalaAttack } from './svala-attack';

/** T ponytail, H head + top knot, S staff, N staff hand, A its hanging sleeve, B chest, F far arm, K skirt, L / R near / far boot. The loose sparks are left out: SPARKS. */
const mask = [
  '................................',
  '...........SSHH.................',
  '...........SSHHH................',
  '..........SSHSHHH...............',
  '.........SSHHSHHH...............',
  '.........SSSSS.HHHHH............',
  '........TSSSSSHHHHHHH...........',
  '........TTSSSSHHHHHHHH..........',
  '........TTTSSSHHHHHHHH..........',
  '.........T.SSHHHHHHHHH..........',
  '.......TTT.SSHHHHHHHHH..........',
  '......TTTTTSSHHHHHHHHH..........',
  '......T.TTTSSHHHHHHHHH..........',
  '........TTTSS.HHHHHHHH..........',
  '........TT.SS..HHHHHHH..........',
  '........TTTSSHHHHHHHHH..........',
  '..........TSSHHHHHHHHH..........',
  '..........BBSBBBBHHHHH..........',
  '..........BBSBBBBBBBHH..........',
  '..........ANNNBBBBBBB...........',
  '..........ANNNBBBBBBFF..........',
  '..........AASAABBBBBFFF.........',
  '..........AASAABBBBBFFF.........',
  '.........KKKSKKKKKKKFFF.........',
  '........KKKKSKKKKKKKFFF.........',
  '........KKKKSKKKKKKKKFF.........',
  '........KKKKSKKKKKKKKKK.........',
  '.........KKKSKKKKKKKKKK.........',
  '..........KKSKLKKKKKK...........',
  '............SLL..RRR............',
  '............SLLL..RRR...........',
  '................................',
];
const REST = -Math.PI / 2, GRIP: Pt = [12, 19], SHOULDER: Pt = [13, 18.5]; // the staff stands upright; joints of the still
/** The staff alone, columns 9-13 of rows 1-30: crook and crystal, silver binding, shaft. */
const STAFF = ['..ab', '..ef', '.ef.e', 'ef..e', '.pqrw', '.vssw', '.ezs', '...C', '...C', '..CF', '..eJ', ...'wCCpwCCwCpCwCCwCwCC'].map(r => r.padStart(r.length > 1 ? 0 : 4, '.').padEnd(5, '.'));
const HAND = ['HHS', 'TPS'], GLOW = ['', 'E', 'M', 'N', 's', 'r']; // the fist; how bright a spark is
/** The loose sparks around the staff in the still: x, y, brightness (GLOW), the way it flares (1 rising, -1 falling at frame 0). */
const SPARKS = [[8, 5, 3, 1], [14, 5, 4, -1], [8, 9, 1, 1], [10, 9, 4, 1], [10, 10, 4, -1], [10, 14, 2, -1], [13, 13, 4, 1], [13, 14, 3, -1], [14, 14, 4, -1]];
const clamp = (t: number) => Math.min(1, Math.max(0, t)), R = Math.round;

// Rig fields used her own way: tip = how far the hand has slid up the staff, pull = the sparks' clock (frame), fx = the attack's frame (0 = no spell; -1 = the crystal is out),
// two = how far she has drawn her knees up in mid-air (0-1), back = her free arm in the flip: 1 cocked, 2 flung out at the target (svala-attack.ts)
const base: Partial<Rig> = { bob: 0, lean: 0, br: 0, head: [0, 0], hand: GRIP, ang: REST, far: [0, 0], nf: [0, 0], ff: [0, 0], sway: [0, 0], tail: [0, 0], tip: 0, shut: 0, rot: 0, fy: 0, fx: 0 };
const play = (keys: Key<Partial<Rig>>[], spell = false) => {
  const s = track(base, keys, ['shut', 'fx']);
  return (i: number): Partial<Rig> => ({ ...s(i), sway: s(i - 2).sway, tail: s(i - 3).tail, pull: i, ...(spell && { fx: i }) });
};

const raised: Partial<Rig> = { hand: [11, 15], ang: REST - 0.28, tip: 3.5, lean: -1, far: [0, -1], sway: [0, -1], tail: [1, 0] };
const thrust: Partial<Rig> = { hand: [16, 19], ang: -0.35, tip: 4.5, lean: 2, bob: 1, far: [-1, 0], nf: [-1, 0], ff: [2, 0], sway: [-2, -1], tail: [-2, -2] };
const recoil: Partial<Rig> = { lean: -2, bob: 1, hand: [12, 19], ang: REST - 0.1, tip: 0, far: [1, -1], nf: [-1, 0], ff: [1, 0], shut: 1, sway: [1, -1], tail: [1, -1] };
const deep: Partial<Rig> = { ...recoil, bob: 2, head: [-1, 1], hand: [12, 19], ang: REST - 0.15 };
const sunk: Partial<Rig> = { bob: 5, head: [1, 1], hand: [12, 18], tip: -4, far: [0, -2], shut: 1, fx: -1, tail: [1, 2] }; // she slides down the staff
const flat: Partial<Rig> = { rot: 1, shut: 1, fx: -1, head: [0, 1], hand: [10, 21], ang: REST, tip: 0, far: [-1, 1], ff: [0, 1], tail: [2, 0], sway: [0, 0] };

export const svala: PaintedSpec = {
  mask,
  // blacks, hair, robe purples, silver, skin, staff browns, teals; 1-4 = the hair's t / x, j, h / l and G as they stand on the robe (dyed when she is a foe)
  inks: { K: [21, 16], m: [13, 21], i: [15, 2], d: [14, 1], c: [13, 1], A: [13, 7], U: [13, 30], '0': [14, 29], l: [11, 4], h: [14, 2], t: [15, 6], j: [12, 3], x: [15, 7], V: [20, 20], Z: [14, 28], G: [15, 10], X: [21, 21], '1': [15, 23], '2': [11, 17], '3': [14, 23], '4': [19, 24], F: [12, 10], J: [12, 11], n: [15, 4],
    H: [17, 12], P: [15, 15], S: [13, 19], T: [11, 20], a: [11, 1], b: [12, 1], e: [11, 2], f: [12, 2], p: [10, 5], v: [10, 6], z: [11, 7], w: [13, 6], C: [12, 8], E: [8, 9], q: [11, 5], M: [10, 14], N: [13, 14], s: [11, 6], r: [12, 5] },
  blacks: ['K', 'm', 'i', 'd', 'c'],
  patch: {
    U: [5, 10, ['cccc', 'cccc', 'ccccc', 'ccccc', 'ccccc', 'cclcc', 'chlcc', 'chcc', 'chcc', 'clcc', 'cccc', 'cccc']], // hair under the hair: what a swinging ponytail uncovers
    T: [5, 8, ['dhhlcc', '.hthcc', '.hhtlc', '..chhc', 'h.lthc', '..chtc', '..ccht', '...cht', '...clh', '..cclh', '...ccc', '...cc']],
    H: [1, 9, ['...c', '..dt', '.dh.x', 'dh..c', '...hcd', '...hc', '....c', '....c', '', '', '', '', '....t', '....tc']],
    B: [16, 10, ['cccccccccccc', '..2', '..1', 'd1V1', 'd211......d', 'd212c.....d', 'd122i.....d']],
    K: [21, 12, ['2m322222d', '2m321122d', '1.......11d', '1.......41d', '1........1d', '1', 'X', 'K']],
    L: [26, 13, ['mZm', 'mZm', 'i.m']],
    R: [26, 17, ['m0m', 'm0m', 'm0m']],
  },
  grip: GRIP, ang: REST,
  legs: { hip: 26, boot: 29, kneel: [0, 0] },
  pivot: [15, 30],
  attack: play([[0, {}], [3, { hand: [12, 18], bob: 1, tip: 1 }], [8, raised, EOUT], [10, { ...raised, bob: 1 }], [11, { ...raised, hand: [14, 16], ang: -0.95, lean: 1, ff: [2, 1], tail: [0, 0] }, ELIN], [12, thrust, ELIN], [13, { ...thrust, bob: 2 }],
    [17, { ...thrust, ang: -0.42, sway: [1, 0], tail: [1, 0] }], [21, { ...thrust, hand: [14, 19], ang: -0.6, tip: 3, lean: 1, bob: 0, nf: [-1, 0], ff: [1, 0], sway: [0, 0], tail: [0, 0] }], [24, { tip: 1 }, ELIN], [26, {}], [29, {}]], true),
  combo: svalaAttack,
  clips: {
    idle: i => {
      const u = i / 30, br = R(smooth(u, 0)), gust = R(smooth(u, 0.24));
      return { br, head: [0, R(smooth(u, 0.08)) - br], far: [0, R(smooth(u, 0.16)) - br], sway: [-gust, R(-smooth(u, 0.24))], tail: [-1.2 * smooth(u, 0.2), 0.6 * smooth(u, 0.16)], shut: +(i >= 16 && i <= 18), pull: i };
    },
    // a shuffle: small steps under the hem, the staff planted for half the cycle and carried forward in the other, robe and hair a beat behind the two steps
    walk: i => {
      const u = i / 30, two = (lag: number) => Math.sin(4 * Math.PI * (u - lag)), bob = R(-0.5 - 0.5 * two(0.08));
      const foot = (v: number, at: number): Pt => { v -= Math.floor(v); const w = 2 * v - 1; return v < 0.5 ? [at + 3 - 12 * v, 0] : [at - 3 + 6 * w * w * (3 - 2 * w), 1.5 * Math.sin(Math.PI * w)]; };
      const [sx, sy] = foot(u + 0.5, 0);
      return { bob, head: [0, R(-0.5 - 0.5 * two(0.12)) - bob], nf: foot(u, 2), ff: foot(u + 0.5, -2), hand: [12 + sx * 0.45, 19 - Math.min(1, sy) - bob], far: [-1.2 * Math.cos(2 * Math.PI * u), 0], sway: [1.3 * Math.sin(2 * Math.PI * (u - 0.12)), -0.6 + 0.8 * two(0.2)], tail: [-0.8 + 1.3 * two(0.22), 0.7 * two(0.3)], pull: i };
    },
    hit: play([[0, recoil], [3, deep, EOUT], [5, deep], [10, { ...recoil, lean: -1, ang: REST - 0.07, sway: [0, 0], tail: [0, 0] }], [15, { shut: 1, bob: 1, hand: [12, 18], nf: [-1, 0], tail: [-1, 0] }], [19, { bob: 0, tail: [-1, 0], sway: [-1, 0] }], [23, { br: 1, tail: [0, 1] }], [28, {}], [29, {}]]),
    death: play([[0, recoil], [3, deep, EOUT], [5, deep], [8, { bob: 1, shut: 1, tail: [0, 0] }], [12, { ...sunk, fx: 0 }, EIN], [14, sunk], [16, { ...sunk, rot: 0.02 }],
      [19, { ...sunk, bob: 4, rot: 0.25 }, EIN], [22, flat, ELIN], [23, { ...flat, fy: -1 }, ELIN], [24, flat], [29, flat]]),
  },

  draw(k, p) {
    const { X, Y, cy, hd, H, ink, set, stamp, solid, bar, legs } = k, gx = H[0] - X - GRIP[0], gy = H[1] - Y - GRIP[1], f = p.fx, out = f < 0, turning = p.flip % 4 > 0;
    const lying = p.rot > 0.9, c = Math.cos(p.ang), s = Math.sin(p.ang), asPainted = Math.abs(p.ang - REST) < 0.06 && Math.abs(gx) < 4 && !turning, airborne = p.two > 0 || turning;
    stamp('U', hd[0], hd[1]);
    stamp('T', hd[0], hd[1], (x, y) => { const t = clamp(((x < 8 ? 12 : y) - 4) / 9) * clamp((14 - x) / 3); return [p.tail[0] * t, p.tail[1] * t]; });
    if (airborne) for (const [part, [fx, up]] of [['R', p.ff], ['L', p.nf]] as const) stamp(part, X + R(fx + 3 * p.two), Y - R(up + 4 * p.two)); // off the ground: the boots come up with the knees
    else legs();
    if (Y > 2 && !lying) { // the robe pools around her
      const pool: Px[] = [];
      for (let y = 31 - Y, w = 0; y < 30; y++) for (let x = 8 - (w = (y - 25) * (0.5 - p.rot)); x < 22 + w; x++) pool.push([R(x), y, ink('21113311'[(R(x) + (y >> 1)) & 7])]);
      solid(pool);
    }
    // the skirt hangs from the hips; its hem stays at its height, swings
    stamp('K', 0, 0, (x, y) => { const t = clamp((y - 21) / 6); if (airborne) return [X + (p.sway[0] + 2 * p.two + (15 - x) * 0.3 * p.two) * t, Y + (p.sway[1] - 3 * p.two) * t]; return [X * (1 - t) + p.sway[0] * t, Y * (1 - t) + (x < 12 || x > 19 ? p.sway[1] * t : 0)]; });
    stamp('B', X, cy);
    if (!p.back) stamp('F', X + R(p.far[0]), cy + R(p.far[1]));
    stamp('H', hd[0], hd[1]);
    if (p.shut) for (const [x, y, q] of [[15, 12, 'P'], [20, 12, 'P'], [15, 13, 'c'], [16, 13, 'c'], [19, 13, 'c'], [20, 13, 'c'], [15, 14, 'P'], [20, 14, 'H']] as const) set(x + hd[0], y + hd[1], ink(q));
    if (f > 0) spell(k, f, [H[0] + (13 - p.tip) * c, H[1] + (13 - p.tip) * s], false);

    if (asPainted) { // staff, hand and sleeve as painted; the lying staff rests on the ground, let go
      const [ox, oy] = lying ? [-3, 0] : [H[0] - GRIP[0], H[1] - GRIP[1] + R(p.tip)];
      stamp('A', H[0] - GRIP[0], H[1] - GRIP[1]);
      stamp('S', ox, oy);
      if (p.rot > 0 && !lying) for (const x of [11, 12]) for (let y = 1; y < 2 + p.rot; y++) set(x + ox, y + oy, -1); // a pixel or two shorter, or it would leave the frame as it turns
      if (out) for (const [x, y, q] of [[11, 5, 'E'], [12, 5, 'M'], [11, 6, 'E'], [12, 6, 'E'], [12, 7, 'E']] as const) set(x + ox, y + oy, ink(q));
      else {
        if (p.bob < 3) for (const [x, y, lit, way] of SPARKS) { // each swells and dies in its own time
          const b = R(2.4 + 2.4 * Math.cos((2 * Math.PI * p.pull) / 30 - way * Math.acos((lit - 2.4) / 2.4)));
          if (b > 0) set(x + ox, y + oy, ink(GLOW[b]));
        }
        const tw = p.pull % 15; // a glint runs through the crystal
        if (tw > 7 && tw < 13) set((tw < 10 ? 11 : 12) + ox, (tw < 10 ? 5 : 6) + oy, ink(tw < 10 ? 's' : 'n'));
      }
      stamp('N', H[0] - GRIP[0], H[1] - GRIP[1]);
    } else { // redrawn at the angle; a raised staff is foreshortened at the butt
      const o: Pt = [SHOULDER[0] + X, SHOULDER[1] + cy], a = Math.atan2(H[1] + 0.5 - o[1], H[0] - o[0]), len = Math.hypot(H[0] - o[0], H[1] + 0.5 - o[1]);
      solid(bar(H, p.ang, (u, v) => { const q = u < -11 + 0.7 * p.tip ? '.' : STAFF[R(18 - u - p.tip)]?.[R(v) + 3] ?? '.'; return q === '.' ? -1 : ink(q); }).filter(([, y]) => y < 30));
      if (f > 0) spell(k, f, [H[0] + (13 - p.tip) * c, H[1] + (13 - p.tip) * s], true);
      solid(bar(o, a, (u, v) => (u >= -1 && u < len && Math.abs(v) < 1.3 + u / len ? ink(u > len - 1.6 ? 'X' : v * Math.sign(c + 0.3) < -0.5 ? 'V' : '1') : -1)));
      solid(HAND.flatMap((row, j) => [...row].map((q, i): Px => [H[0] + i - 1, H[1] + j, ink(q)])));
    }
    if (p.back) { // the free arm, over everything: it points at the target however she is turned
      const flung = p.back > 1, a = (p.flip * Math.PI) / 2 + (flung ? 0 : 2), o: Pt = [16.5 + 3 * Math.cos(a) + (p.flip > 2 ? 3 : 0) + X, 19.5 + Math.sin(a) + cy], len = !flung ? 4 : p.flip > 2 ? 10 : p.flip < 1.8 ? 6 : 8, [hx, hy] = [o[0] + len * Math.cos(a), o[1] + len * Math.sin(a)].map(R);
      solid(bar(o, a, (u, v) => (u >= -1 && u < len - 1 && Math.abs(v) < 1.2 ? ink(u > len - 2.6 ? 'X' : v < -0.3 ? 'V' : v < 0.5 ? '1' : '2') : -1)));
      solid([[hx, hy, ink('H')], [hx + 1, hy, ink('H')], [hx, hy + 1, ink('S')], [hx + 1, hy + 1, ink('P')]]);
    }
  },
};

/** The spell around the crystal `o` on attack frame f: motes drawn in and a growing glow (3-10), the sweep (11), the burst (12-14), embers (15-18). */
function spell({ ink, set }: Kit, f: number, o: Pt, front: boolean) {
  const [cx, cy] = [R(o[0]), R(o[1])], put = (x: number, y: number, q: string) => { if (x > 2 && x < 33 && y > -1 && y < 30) set(x, y, ink(q)); };
  const mote = (a: number, r: number, q: string) => { const x = R(cx + r * Math.cos(a)), y = R(cy + r * Math.sin(a)); if (x > 3 && x < 32 && y > 0 && y < 29) { put(x, y, q); put(x + (Math.cos(a) > 0 ? -1 : 1), y, 'M'); } };
  const disc = (r: number, tint: (d: number, x: number, y: number) => string) => { for (let y = -7; y < 8; y++) for (let x = -7; x < 8; x++) { const d = Math.hypot(x, y); if (d <= r) { const q = tint(d, x, y); if (q) put(cx + x, cy + y, q); } } };
  if (!front) {
    if (f > 3 && f < 12) { const r = Math.min(4.2, (f - 2) * 0.6); disc(r, d => (d > r - 1 ? 'E' : 'M')); }
    return;
  }
  if (f > 2 && f < 11) for (let m = 0; m < 6; m++) { const t = (f - 2 + m * 1.7) % 6 / 6; mote(m * 1.05 + f * 0.25, 8 - 6.5 * t, t > 0.5 ? 's' : 'N'); }
  if (f > 5 && f < 12) disc(f > 8 ? 1.5 : 1, d => (d < 1 ? 'n' : 's'));
  if (f === 12) disc(6.5, (d, x, y) => { if (x < -3) return ''; const e = Math.min(Math.abs(x), Math.abs(y)) * 2.2 + d; return e < 3.4 ? 'n' : e < 5.2 ? 's' : e < 6.6 ? 'M' : ''; });
  if (f === 13) disc(5.8, (d, x, y) => (Math.min(Math.abs(x), Math.abs(y)) * 2 + d < 3.5 ? 'n' : d < 2.6 ? 's' : d > 4.6 ? (x + y) % 3 ? 'M' : 's' : ''));
  if (f === 14) disc(1.6, () => 's');
  if (f > 13 && f < 19) for (let m = 0; m < 5; m++) mote(m * 0.8 - 1.6, 5 + (f - 14) * 0.9, f < 17 ? 's' : 'E');
}
