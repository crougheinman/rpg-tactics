// Hild (public/sprites/hild.png): long pale hair, winged tiara, white and gold robe, a sun staff in the hand on the right. Attack: a holy cast.
import { ANIM_LEN, ATTACK_IMPACT, EIN, ELIN, EOUT, Pt, smooth } from '../keys';
import { PaintedSpec, Px, Rig } from './engine';
import { hildAttack } from './hild-attack';
import { Lock, crush, rite } from './hild-crush';
import { hildMend } from './hild-mend';

/** T head + tiara, H long hair, B chest, N near arm, F staff sleeve, A staff hand, S staff, G belt + gown, L / R near / far boot. */
const mask = [
  '................................',
  '........T...........TT..........',
  '.......TTT..TTTTTTTTTTT.........',
  '.......TTTTTTTTTTTTTTTT.........',
  '.......TTTTTTTTTTTTTTTT.........',
  '.......TTTTTTTTTTTTTTT..........',
  '.......TTTTTTTTTTTTTTTT..S......',
  '........TTTTTTTTTTTTTTT.SSS.....',
  '........TTTTTTTTTTTTTTT.SSSS....',
  '........TTTTTTTTTTTTTTTSSSSS....',
  '........TTTTTTTTTTTTTTTSSSSSS...',
  '........HHHTTTTTTTTTTTTSSSSS....',
  '.......HHHHTTTTTTTTTTTTSSSSS....',
  '......HHHHHTTTTTTTTTTTTSSSS.....',
  '......HHHHHTTTTTTTTTTTTSSSS.....',
  '.....HHHHHHHHTTTTTTTTTFSSSS.....',
  '.....HHHHHHHBBBBBBBBFFFSSS......',
  '....HHHHHHHNNBBBBBBBFFFSSS......',
  '...HHHHHHHHNNNBBBBBBFFFSSS......',
  '...HHHHHHHHNNNNBBBBBFFFAAA......',
  '...HHHHHHHNNNNBBBBBBFFFAAA......',
  '...HHHHHHHNNNNBBBBBBFFFAAA......',
  '....HHHHHNNNNGGGGGGGFFFAAA......',
  '.....HHHHNNNNGGGGGGGGGSS........',
  '......HHHHGGGGGGGGGGGGSS........',
  '.......HHGGGGGGGGGGGGGSS........',
  '.........GGGGGGGGGGGGGSS........',
  '.........GGGGGGGGGGGGSSS........',
  '..........GGGGGGGGGGGG..........',
  '..........GGGLLLGGGRG...........',
  '............LLLL...RR...........',
  '................................',
];
const REST = -1.4, GRIP: Pt = [23, 20], SHOULDER: Pt = [21, 17]; // staff angle (nearly upright) and joints of the still
const LEFT = mask.map(r => r.indexOf('H')); // the hair's outer edge: it stands one column from the frame, so no row of it may go further left
/** The staff laid straight, butt to tip, 5 px across: ferrule, shaft, silver collar, sun. The hand holds column 7. */
const STAFF = ['............sn..o...', '.eBBBbbbbbbbwwboGyc.', 'keBBBbbabbabswboGygc', '............vnborOc.', '................O...'];
/** Pixels of the painted sun (no outline): the glow leaves them free. */
const SUN: Pt[] = [[25, 7], [24, 8], [25, 8], [26, 8], [24, 9], [25, 9], [26, 9], [23, 10], [24, 10], [25, 10], [26, 10], [27, 10], [24, 11], [25, 11]];

// attack: the staff goes up (2-6) and its sun gathers light (4-10); the thrust (11), the flash on ATTACK_IMPACT (12), its ring goes out (13-15), back to the still
const raised: Partial<Rig> = { hand: [23, 16], bob: -1, far: [0, -1], sway: [1, -2] };
const blow: Partial<Rig> = { hand: [21, 17], ang: -0.12, tip: 5, lean: 2, far: [1, -3], ff: [2, 0], sway: [0, -3], tail: [1, 0], fx: 1 }, after: Partial<Rig> = { ...blow, hand: [21, 18], bob: 1, ang: 0, sway: [0, -1], fx: 0 };
// hit and death start alike; the death goes on to the knees, lets go of the staff (LOOSE: it topples forward and ends on the ground in front of her) and falls back
const LOOSE = 9, DROP: Pt = [5, 14], thrown: Partial<Rig> = { lean: -2, bob: 1, hand: [23, 19], far: [-1, -2], shut: 1, sway: [2, -2], tail: [-1, 0] }, bent: Partial<Rig> = { ...thrown, head: [-1, 1], hand: [23, 18], far: [-1, -3], sway: [3, -3] };
const knees: Partial<Rig> = { bob: 4, head: [1, 1], hand: [23, 17], far: [1, -1], shut: 1, sway: [2, 0] }, flat: Partial<Rig> = { rot: 1, shut: 1, fx: LOOSE, hand: DROP, ang: Math.PI / 2, far: [1, -1], sway: [4, -1] };
/** Two steps per loop: a planted boot slides back, the other comes forward half under the hem. Lift 0 = standing as painted, any more = stepping. */
const boot = (u: number, at: number): Pt => { u -= Math.floor(u); return u < 0.5 ? [at + 2 - 8 * u, 0.2] : [at - 2 + 8 * (u - 0.5), u > 0.56 && u < 0.92 ? 1 : 0.2]; };

export const hild: PaintedSpec = {
  mask,
  // black; hair and robe from white to navy; golds; skin; staff browns
  inks: { K: [12, 30], K2: [27, 8], K3: [8, 11], w: [7, 15], q: [8, 13], l: [8, 12], t: [12, 13], s: [4, 20], h: [10, 15], m: [7, 23], d: [5, 21], n: [11, 25], v: [25, 13],
    c: [25, 7], y: [25, 9], G: [24, 10], O: [27, 10], g: [11, 20], o: [24, 11], r: [26, 10], z: [10, 25], u: [21, 21], x: [14, 22], p: [17, 12], P: [24, 21], i: [23, 20], b: [23, 15], a: [23, 16], B: [22, 24], e: [22, 26], k: [21, 27] },
  blacks: ['K', 'K2', 'K3'],
  patch: {
    H: [11, 9, ['..hhhd', '..hhhd', '..hhhd', '..hhhd', '....hd', '...hhd', '..hhd', '..hdd', '..hdd', '.hhdd', '.hhdd', 'hhhd', 'hhdd', '.dd', 'KKK']],
    B: [15, 12, ['.tlzvvzK', '', 'K', 'Kl......K', 'Klt.....K', 'Kd', 'KK']],
    G: [22, 10, ['.Kx.......K', 'Kun', '', '', '', '...........K']],
    W: [29, 17, ['bBb', 'KKKK']], // the far boot stepping: in the still only its tip shows
    Q: [15, 9, ['..KK', '..KK', '.KKK', '..KK', '..KK', '.KKK', '.KKK', '.KKK', '.KKK', '.KKK']], // the outline of her back and near sleeve, where the blown-up hair leaves it bare
    S: [10, 21, ['.K', '.K', '', '.K', '', '.K', '.K', '.K', '.K', '', '', '', 'KbK', 'K', 'K', 'K', 'K', '', 'KK']],
  },
  grip: GRIP, ang: REST,
  legs: { hip: 22, boot: 28, kneel: [38, 15] },
  pivot: [14, 29],
  attack: [[0, {}], [2, { hand: [23, 21], bob: 1 }], [6, { ...raised, pull: 0.45 }], [9, { ...raised, pull: 0.9 }, ELIN], [10, { ...raised, bob: 0, lean: -1, pull: 1 }],
    [11, { hand: [22, 16], ang: -0.8, tip: 2, lean: 1, far: [0, -2], ff: [1, 0], pull: 1, sway: [1, -2] }, ELIN], [ATTACK_IMPACT, blow, ELIN], [13, { ...blow, fx: 2 }], [14, { ...after, fx: 3 }], [15, { ...after, fx: 4 }], [16, after],
    [17, after], [20, { hand: [22, 16], ang: -0.8, tip: 2, lean: 1, far: [0, -1], ff: [1, 0], sway: [1, -2] }], [22, { hand: [23, 17], lean: 1, sway: [1, -1] }], [25, { hand: [23, 21], br: 1, sway: [1, 0] }], [28, {}], [29, {}]],
  combo: [...hildMend, ...hildAttack], // 0: her mending on the field, 1: her blast in the battle phase
  crush,
  clips: {
    // the breath: chest, head, staff, hem, hair, each a beat later; a blink on 16-18
    idle: i => {
      const wave = (lag: number) => Math.round(smooth(i / ANIM_LEN, lag)), br = wave(0);
      return { br, head: [0, wave(0.07) - br], hand: [GRIP[0], GRIP[1] + wave(0.11)], tail: [wave(0.15), 0], sway: [wave(0.19), -wave(0.24)], shut: +(i >= 16 && i <= 18) };
    },
    walk: i => {
      const u = i / ANIM_LEN, sin = (k: number, lag: number) => Math.sin(2 * Math.PI * k * (u - lag)), up = (lag: number) => (sin(2, lag) > 0.1 ? -1 : 0), bob = up(0);
      return { nf: boot(u, 1), ff: boot(u + 0.5, -2), bob, head: [0, up(0.04) - bob], hand: [GRIP[0] - 0.6 * sin(1, -0.2), GRIP[1] + up(0.07) - bob], far: [1.2 * sin(1, -0.2), 0], tail: [1.2 * sin(1, 0.1), up(0.1)], sway: [1 + sin(2, 0.15), -1.2 + 1.2 * sin(2, 0.1)] };
    },
    hit: [[0, thrown], [3, bent, EOUT], [5, bent], [10, { lean: -1, bob: 1, hand: [23, 19], far: [-1, -1], shut: 1, nf: [-1, 0], sway: [2, -1] }], [14, { lean: -1, shut: 1, nf: [-1, 0], sway: [0, -1] }], [17, { nf: [-1, 0], tail: [1, 0] }],
      [20, { head: [0, 1], tail: [1, 0], sway: [1, 0] }], [23, { br: 1, sway: [1, -1] }], [27, {}], [29, {}]],
    death: [[0, thrown], [3, bent, EOUT], [5, bent], [8, { bob: 1, hand: [23, 19], shut: 1, sway: [1, 0] }], [12, { ...knees, head: [0, 0] }, EIN], [14, knees], [16, { ...knees, rot: 0.02, fx: LOOSE }],
      [19, { ...flat, bob: 2, hand: [20, 18], ang: -0.5, tip: 2, rot: 0.3, sway: [3, 0] }, EIN], [21, { ...flat, bob: 2, hand: [10, 15], ang: 0.9, rot: 0.75 }, ELIN], [22, flat, ELIN], [23, { ...flat, fy: -1 }, ELIN], [24, flat], [29, flat]],
  },

  draw(k, p) {
    if (p.free) return rite(k, p, { staff: STAFF, blown });
    const { X, Y, cy, hd, H, ink, set, stamp, solid, bar } = k;
    const loose = p.fx === LOOSE, lying = loose && p.rot === 1, [gx, gy] = loose ? [lying ? H[0] - DROP[0] - X - 3 : -3, 0] : [H[0] - X - GRIP[0], H[1] - Y - GRIP[1]], held = !loose && Math.abs(p.ang - REST) < 0.12; // hand shift (lying: it rests on the belly and rises a beat after it); held: the staff as painted
    if (p.wind[0] > 0.12) { stamp('Q', X, cy); solid(blown(p.wind, hd, ink)); }
    else stamp('H', 0, 0, (_, y) => { const t = Math.min(1, Math.max(0, (y - 11) / 13)); return [Math.max(3 - LEFT[y], Math.round(hd[0] * (1 - t) + p.sway[0] * t)), hd[1] * (1 - t) + p.sway[1] * t]; });
    if (held) stamp('S', X + gx, Y + gy);
    stamp('B', X, cy);
    // the gown hangs from the belt to a hem that stays on the ground; as she sinks it folds behind the hem and spreads
    const gown = (wide: number) => stamp('G', 0, 0, (_, y) => { const t = Math.min(1, Math.max(0, (y - 22) / 6)); return [X * (1 - t) + (p.tail[0] + wide) * t, y < 28 ? Math.min(Y * (Y < 0 ? 1 - t : 1) + p.tail[1] * t, 27 - y) : p.tail[1]]; });
    if (Y > 1 && p.rot < 0.1) { gown(-1); gown(1); }
    const boots = (up: number) => { for (const [k, [x, lift]] of [[p.ff[1] ? 'W' : 'R', p.ff], ['L', p.nf]] as const) if (Math.round(lift) === up) stamp(k, Math.round(x), -up); };
    boots(1); // a lifted one is behind the hem, a planted one in front of its outline
    gown(0);
    boots(0);
    stamp('T', hd[0], hd[1]);
    if (p.shut) for (const [x, y, c] of [[14, 11, 'P'], [15, 11, 'p'], [16, 11, 'p'], [15, 12, 'K'], [16, 12, 'K'], [20, 11, 'p'], [20, 12, 'K']] as const) set(x + hd[0], y + hd[1], ink(c));

    let sun = SUN.map(([x, y]): Pt => [x + X + gx, y + Y + gy]), mid: Pt = [25 + X + gx, 9 + Y + gy], staff: Px[] = [];
    if (!held) { // redrawn at the angle from the still's colours; the hand slides along it (tip)
      const at = (u: number) => Math.floor(u + 7.5 + p.tip), c = Math.cos(p.ang), s = Math.sin(p.ang);
      staff = bar(lying ? DROP : H, p.ang, (u, v) => { const k = STAFF[Math.floor(v + 2.5)]?.[at(u)] ?? '.'; return k === '.' ? -1 : ink(k); });
      sun = staff.filter(([x, y]) => at((x - H[0]) * c + (y - H[1]) * s) > 14).map(([x, y]) => [x, y]);
      mid = [Math.round(H[0] + (9.5 - p.tip) * c), Math.round(H[1] + (9.5 - p.tip) * s)];
    }
    if (held || loose) { // the sleeve hangs between shoulder and hand
      if (gx > 0) stamp('F', X, Y);
      stamp('F', X, Y, x => { const t = Math.max(0, (x - 19) / 4); return [gx * t, gy * t]; });
    } else {
      solid(staff);
      const o: Pt = [SHOULDER[0] + X - 1, SHOULDER[1] + cy], len = Math.max(2, Math.hypot(H[0] - o[0], H[1] - o[1]) - 0.5);
      solid(bar(o, Math.atan2(H[1] - o[1], H[0] - o[0]), (u, v) => (u >= -1 && u < len && Math.abs(v) < 1.5 ? ink(u > len - 1.2 ? 'g' : v < -0.5 ? 'w' : v < 0.5 ? 'l' : 't') : -1)));
    }
    if (p.pull > 0.1 || (p.fx && !loose)) light(p, mid, sun, (x, y, k) => { if (x > 2 && x < 33 && y >= 0 && y < 30) set(x, y, ink(k)); });
    stamp('A', X + gx, Y + gy);
    stamp('N', X, cy, (_, y) => { const t = Math.min(1, Math.max(0, (y - 16) / 5)); return [p.far[0] * t, p.far[1] * t]; });
    if (loose) solid(staff);
  },
};

/** Her locks, from their root under the tiara (it goes with the head) over a bend to the tip (both fixed in the frame): hanging, and blown straight up. [half width at the root, root, bend, tip, bend up, tip up]. */
const LOCKS: Lock[] = [
  [1.7, [20, 8], [24, 12], [23, 16], [25, 7], [22, 1]],
  [1.9, [18, 6], [20, 6], [20, 8], [17, 4], [19, 1]],
  [2, [15, 6], [14, 6], [14, 8], [12, 4], [15, 1]],
  [2, [12, 7], [11, 6], [11, 8], [8, 5], [11, 1]],
  [2.6, [11, 14], [8, 20], [9, 25], [3, 18], [5, 9]],
  [2.6, [10, 12], [4, 17], [5, 23], [4, 11], [5, 3]],
  [2.4, [10, 10], [6, 13], [4, 19], [5, 7], [8, 1]],
];
const TONES = ['w', 'q', 'l', 't', 's', 'h', 'd'];
/** The hair in the wind: every lock a tapering curve, light on its left, dark where it passes under the next; the tips rise after the bends and flutter one after another. Nothing left of x0 or above y0. */
function blown([up, time]: Pt, hd: Pt, ink: (k: string) => number, locks = LOCKS, x0 = 4, y0 = 1): Px[] {
  const px = new Map<string, Px>(), mix = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  locks.forEach(([wide, root, bend, tip, bendUp, tipUp], i) => {
    const o: Pt = [root[0] + hd[0], root[1] + hd[1]], b = mix(bend, bendUp, Math.min(1, up * 1.25)), e = mix(tip, tipUp, up ** 1.3), wave = (lag: number) => up * Math.sin(0.75 * time + 1.9 * i - lag);
    b[0] += 0.7 * wave(0); e[0] += 1.5 * wave(1.1); e[1] += 0.9 * wave(2.2);
    for (let n = 0; n <= 40; n++) {
      const t = n / 40, s = 1 - t, x = s * s * o[0] + 2 * s * t * b[0] + t * t * e[0], y = s * s * o[1] + 2 * s * t * b[1] + t * t * e[1], r = 0.45 + (wide - 0.45) * (1 - t ** 1.7);
      for (let Y = Math.floor(y - r); Y <= y + r + 1; Y++) for (let X = Math.floor(x - r); X <= x + r + 1; X++) {
        const d = Math.hypot(X - x, Y - y);
        if (d > r || X < x0 || Y < y0) continue;
        const side = (X - x + 0.4 * (Y - y)) / r, tone = Math.max(0, Math.min(6, Math.round(1.6 + 2.6 * side + (t < 0.3 ? 2 : t > 0.8 ? 0.5 : 0))));
        px.set(`${X},${Y}`, [X, Y, ink(TONES[tone])]);
      }
    }
  });
  return [...px.values()];
}

/** The light of the sun at `mid`: gathering (pull 0..1), then the flash (fx 1) and its ring going out (2-4). No pixel stands alone. */
function light(p: Rig, [mx, my]: Pt, sun: Pt[], put: (x: number, y: number, k: string) => void) {
  const body = new Set(p.fx > 1 ? [] : sun.map(([x, y]) => `${x},${y}`)), each = (f: (a: number, b: number, d: number, x: number) => string) => {
    for (let y = -9; y < 10; y++) for (let x = -9; x < 10; x++) { const k = f(Math.abs(x), Math.abs(y), Math.hypot(x, y), x); if (k && (p.fx || !body.has(`${mx + x},${my + y}`))) put(mx + x, my + y, k); }
  };
  const sparks = (r: number, turn: number, k: string) => { for (let i = 0; i < 8; i++) { const a = ((i + turn) * Math.PI) / 4, x = Math.min(32, Math.round(mx + r * Math.cos(a))), y = Math.max(0, Math.round(my + r * Math.sin(a))); if (x >= mx - 3) { put(x, y, k); put(x, y + 1, k); } } };
  if (!p.fx) {
    const r = 2 + 1.6 * p.pull, arm = 2.5 + 3 * p.pull;
    if (p.pull < 0.95) sparks(8.5 - 5 * ((p.pull * 3) % 1), p.pull * 1.5, 'c');
    each((a, b, d) => (!(a && b) && d <= arm ? 'c' : d <= r ? (d > r - 1 ? 'g' : 'y') : ''));
    if (p.pull > 0.6) for (const [x, y] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) put(mx + x, my + y, p.pull > 0.85 ? 'w' : 'c');
  } else if (p.fx === 1) each((a, b, d, x) => (d < 2.5 ? 'w' : !(a && b) && d < 9 && x > -5 ? 'c' : d < 3.4 ? 'c' : a - b >= 0 && a - b < 2 && d < 7.5 && x > -5 ? 'y' : d < 4.5 ? 'G' : ''));
  else if (p.fx === 2) each((_a, _b, d) => (d < 1.5 ? 'w' : d < 2.5 ? 'c' : Math.abs(d - 5.6) < 0.8 ? 'y' : ''));
  else sparks(p.fx === 3 ? 6 : 7.5, p.fx / 2, p.fx === 3 ? 'c' : 'g');
}
