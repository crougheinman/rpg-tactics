// The Hel-Hound (public/sprites/hel-hound.png, mirrored to face right): a stalking corpse-wolf, ribs bare, mist about its paws. Four legs, so nothing of the
// engine's biped kit is used: the body hangs between two ends (chest and haunch) that move on their own, each leg leans from its hip to its planted paw.
// Attack: it coils, springs up off its hind legs and snaps. Death: the legs fold, it rolls onto its side; that pose is drawn by hand below.
import { ANIM_LEN, ATTACK_IMPACT, EIN, ELIN, EOUT, Key, Pt, smooth, track } from '../keys';
import { Kit, PaintedSpec, Px, Rig } from './engine';

/** H skull + upper jaw, J lower jaw, N throat, P hackles, B ribcage + shoulder, Q haunch, T tail, A / C near / far foreleg, D / E near / far hind leg, M mist. */
const mask = [
  ...Array<string>(10).fill('................................'),
  '.....................H..........',
  '..............P..P..HHH.........',
  '...........P.PPPPPPHHHH...H.....',
  '.........PPPPPPPPPPHHHHH.HH.....',
  '.......QQQQBBBBBBBBHHHHHHHH.....',
  '.....QQQQQQBBBBBBBBHHHHHHHH.....',
  '...TTQQQQQQBBBBBBBBHHHHHHHHH....',
  '..TTTTTQQQQBBBBBBBBHHHHHHHHH....',
  '..TTTT.QQQQBBBBBBBBHHHHHHHHHHH..',
  '..TTTT.QQQQBBBBBBBNNNNHHHHHHHH..',
  '..TTTT.QQQQBBBBBBBNNNNHHHHHHHH..',
  '..TTT.QQQQQBBBBBBBNNNNHHHHHHHH..',
  '..TTT.DDDDBBBBBAAAANNNJJJJJJH...',
  '...T.DDDDDBBBBAAAAANNNJJJJJJ....',
  '....DDDDDDBBBBAAAA.NNNJJJJJJ....',
  '.....DDDDDEEEEAAAAACCCJJJJJ.....',
  '....DDDDD.EEEE.AAAAACCCC........',
  '....DDDD...EEEE.AAAA.CCCC.......',
  '..M..DDDD.M.EEEE.AAAA.CCCC...M..',
  '...MDDDDDMMEEEEEAAAAA.CCCCC.M...',
  '..MMDDDDDDEEEEEEAAAAAACCCCCCMM..',
  '.....DDDD..EEEE..AAAA..CCCC.....',
];

const R = Math.round, clamp = (t: number) => Math.min(1, Math.max(0, t));

// The Rig on four legs: lean / bob = the chest's shift, far = the haunch's, head on top of the chest's, nf / ff = near / far forepaw [shift, lift],
// hand / sway = near / far hind paw, tail = its tip, ang = snout up (px per column), kneel = jaw (+ shut, - wider, px), tip = hackles up, br = tail up (0 / 1),
// fy = forelegs flung out (0 / 1), pull = the clock (frame), fx = attack frame
const base: Partial<Rig> = { bob: 0, lean: 0, br: 0, head: [0, 0], hand: [0, 0], ang: 0, far: [0, 0], nf: [0, 0], ff: [0, 0], kneel: 0, sway: [0, 0], tail: [0, 0], tip: 0, shut: 0, rot: 0, fy: 0, fx: 0 };
const play = (keys: Key<Partial<Rig>>[], bite = false) => { const s = track(base, keys, ['shut', 'fx', 'br', 'fy']); return (i: number): Partial<Rig> => ({ ...s(i), pull: i, ...(bite && { fx: i }) }); };

const coil: Partial<Rig> = { lean: -3, bob: 3, far: [0, 3], head: [-2, 0], kneel: 2, tip: 1, br: 1 };
const spring: Partial<Rig> = { lean: 2, bob: -5, far: [2, -1], head: [0, -1], ang: 0.2, kneel: -1, tip: 1, br: 1, fy: 1, hand: [-1, 0], sway: [-1, 0] };
const land: Partial<Rig> = { lean: 1, bob: 1, far: [1, 0], head: [0, 1], kneel: 1, nf: [2, 0], ff: [1, 0], tail: [1, 0] };
const yelp: Partial<Rig> = { lean: -2, bob: -1, far: [0, 1], head: [-1, -1], ang: 0.2, kneel: -1, shut: 1, tip: 1, nf: [1, 0], ff: [1, 0], tail: [3, 0] };

const down: Partial<Rig> = { bob: 6, far: [0, 6], head: [0, -2], shut: 1, kneel: 1, br: -1, fy: 2 }, dead: Partial<Rig> = { shut: 1, br: -2, fy: 3 };

export const helHound: PaintedSpec = {
  mask,
  // outline; fur dark to rim a b c d e; far-side plum and teal; flesh F G H; bone S B; gore R T; eyes t E W; mist m n l
  inks: { K: [21, 10], a: [18, 15], b: [19, 13], c: [21, 12], d: [21, 11], e: [27, 18], p: [3, 21], q: [13, 28], F: [8, 19], G: [9, 19], H: [9, 20], S: [11, 17], B: [11, 18], R: [20, 12], T: [23, 22], t: [20, 16], E: [21, 17], W: [22, 17],
    m: [9, 29], n: [10, 28], l: [2, 28] },
  patch: {
    N: [14, 15, ['.KKKK', 'ccccccKK', 'bbbbbbbb', 'abbbabbb', 'aabbaabb', 'aabbbabb', 'aaababbb', 'aaaabbbb', 'aaaabbbb', '.aaaabbb', '..KKabbK', '...KK']],
    Q: [13, 11, ['KKK', 'ccc', 'bbb', 'aaa', 'aaa', 'aaa', 'aaa', 'aaa', 'RaR', 'FGG', 'KFF']],
    B: [14, 11, ['', '', '', '', '', '', '', '', '....bccK', '...pbcdK', '...KKKK']],
    P: [14, 10, ['cccdccdd']],
    J: [20, 22, ['RRaRR', 'RTTRR']],
    H: [16, 18, ['a', 'a', 'a', 'aabb', 'abab', 'aabb']],
    C: [21, 19, ['.Kpa', '.Kpa', 'Kpa', 'Kpa', '...K']],
    E: [21, 10, ['.Kpa', '.Kpa', 'KpaK', 'KpaK']],
    U: [8, 1, ['..K', '.KcK', '.KbK', '.KcbK', '..KcbK', '...KccK', '....KdcK', '....KddK']], // the tail raised
    X: [20, 14, ['.bcdK', 'pbccdK', 'Kpbccd', '.KpbccdK', '..KpbccdK', '...KpbccdK', '....KpbccdKK', '.....KKbbccdeK', '.......KbceKeK', '........KKK.K']], // a foreleg flung out
    Y: [20, 18, ['.paaK', 'KpaaK', '.KpaaK', '..KqaaK', '...KqaabK', '....KqabeK', '.....KKeK', '.......K']],
    O: [26, 4, ['..cddK', '.ccbbdK', 'KcbbbcdK', 'KpcbbbcdKK', 'KqpbccccdeK', '.KKKKKKKKK']], // the hind leg folded under, then the foreleg
    V: [27, 14, ['bcdK', 'pbcdKKK', 'KpbccccdKK', '.KppbbcccdeK', '..KKKKKKKKK']],
    Z: [19, 2, [ // dead, on its side: legs slack, tongue out
      '.......K..K..K',
      '....KKKdKKdKKdKKK',
      '..KKddcccccccdddKK......K',
      '.KddcbbbaaaaabbccdKK.K.KdK',
      'KdcbbbbcaSaaSaacbccdKKdKcRK',
      'KcbbFFbcaBaaBaacbbcccdddcbbKK',
      'KcKFGHGcaBaaBaacbabcccKKKdccK',
      'KbKGGFFcaRaaRaccbaabccddddcceK',
      'KpKdccbbKpaFGpKdccbbabRBRRBBRK',
      '.KKcddcccKKKKpKcddcccKRTTTTTK',
      '..KpbccdddcKK.KpbccdddcKTTTTBK',
      '..KqpbbbccdeK.KqpbbbccdeKBBBK',
      '...KKKKKKKKKK..KKKKKKKKKK.KK']],
  },
  grip: [0, 0], ang: 0,
  legs: { hip: 21, boot: 29, kneel: [0, 0] }, pivot: [15, 31],
  attack: play([[0, {}], [3, { ...coil, lean: -1, bob: 1, far: [0, 1], head: [-1, 0], kneel: 1, br: 0 }], [7, coil, EOUT], [9, { ...coil, bob: 4 }], [10, { ...coil, bob: 2, kneel: 0, far: [1, 2] }, EIN], [11, { ...spring, lean: 0, bob: -3, head: [0, 0], far: [1, 0], hand: [0, 0], sway: [0, 0] }, ELIN], [ATTACK_IMPACT, spring, ELIN],
    [13, { ...spring, kneel: 2, ang: 0 }, ELIN], [15, { ...spring, bob: -3, kneel: 2, ang: 0, head: [-1, 0] }], [16, { ...land, bob: -1 }, EIN], [18, { ...land, bob: 2 }], [22, { ...land, lean: 0, bob: 1, far: [0, 1], nf: [1, 0], ff: [0, 0] }], [27, {}], [29, {}]], true),
  clips: {
    // the breath runs from the chest to the haunch, head and tail tip; the hackles ripple, the jaw trembles, the eyes flare on 5-9 and close on 19-21
    idle: i => {
      const u = i / ANIM_LEN, w = (lag: number) => R(smooth(u, lag)), bob = w(0);
      return { bob, far: [0, w(0.1)], head: [i > 14 && i < 26 ? 1 : 0, w(0.14) - bob], kneel: [8, 9, 12, 13, 24, 25].includes(i) ? 1 : 0, tail: [1.6 * smooth(u, 0.12), 0], shut: i > 18 && i < 22 ? 1 : i > 4 && i < 10 ? -1 : 0, pull: i };
    },
    // a prowling trot, two strides a loop: far fore + near hind, then near fore + far hind
    walk: i => {
      const u = i / ANIM_LEN, v = (2 * u) % 1, paw = (p: number): Pt => { p -= Math.floor(p); if (p < 0.55) return [2.4 - (4.8 * p) / 0.55, 0]; const s = (p - 0.55) / 0.45; return [-2.4 + 4.8 * s * s * (3 - 2 * s), 2 * Math.sin(Math.PI * s)]; };
      const dip = (lag: number) => R(0.5 + 0.5 * Math.cos(4 * Math.PI * (v - lag))), bob = dip(0.08);
      return { nf: paw(v + 0.5), sway: paw(v + 0.5), ff: paw(v), hand: paw(v), bob, far: [0, dip(0.2)], head: [R(smooth(v, 0.3)), 1 + dip(0.2) - bob], kneel: i % 15 === 4 ? 1 : 0, tail: [0.7 - 0.7 * Math.cos(2 * Math.PI * (u - 0.1)), R(-smooth(v, 0.4))], tip: 0, pull: i, fx: -1 };
    },
    hit: play([[0, yelp], [3, { ...yelp, bob: -2, head: [-2, -1], ang: 0.3 }, EOUT], [5, { ...yelp, bob: -1, head: [-2, -1] }], [10, { ...yelp, lean: -1, bob: 1, far: [0, 2], head: [-1, 0], ang: 0, kneel: 0 }], [15, { bob: 2, far: [0, 1], head: [0, 1], kneel: 1, shut: 0, tail: [1, 0] }], [21, { bob: 1, head: [0, 1], tip: 1 }], [27, {}], [29, {}]]),
    death: play([[0, yelp], [3, { ...yelp, bob: -2, head: [-2, -1], ang: 0.3 }, EOUT], [5, yelp], [8, { ...yelp, lean: 0, bob: 3, far: [0, 1], head: [0, 0], ang: 0, kneel: 0, nf: [-1, 0], ff: [-1, 0] }], [11, { ...down, bob: 5, fy: 0, far: [0, 3], nf: [-1, 0], ff: [2, 0] }, EIN], [12, down, ELIN], [15, { ...down, head: [0, 0] }], [18, { ...down, bob: 7, far: [0, 7], head: [0, 0] }, EIN], [19, dead, ELIN], [20, { ...dead, lean: 1 }, ELIN], [22, dead, EIN], [29, dead]]),
  },

  draw(k, p) {
    const { ink, stamp, set } = k, X = R(p.lean), Y = R(p.bob), [qx, qy] = [R(p.far[0]), R(p.far[1])], hx = X + R(p.head[0]), hy = Y + R(p.head[1]);
    if (p.fy > 2) return stamp('Z', 0, 0, (x, y) => [0, y < 25 && x < 17 + 3 * R(p.hand[0] + p.lean) ? -X : 0]);
    mist(k, p);
    const spine = (x: number) => R(qy + (Y - qy) * clamp((x - 6) / 10)); // the back slopes between haunch and chest
    const leg = (part: string, [fx, lift]: Pt, x0: number, y0: number) => stamp(part, 0, 0, (_, y) => { const t = clamp((y - 21) / 8); return [x0 * (1 - t) + R(fx) * t, y > 28 ? -R(lift) : y0 * (1 - t) - lift * t]; });
    if (p.br > 0) stamp('U', qx, qy); else stamp('T', qx, qy, (_, y) => { const t = clamp((y - 16) / 6); return [p.tail[0] * t, p.tail[1] * t]; });
    if (p.fy === 1) stamp('Y', X, Y); else if (!p.fy) leg('C', p.ff, X, Y);
    if (p.fy < 2) leg('E', p.sway, qx, spine(12));
    stamp('N', R((X + hx) / 2), R((Y + hy) / 2));
    stamp('Q', qx, 0, x => [0, spine(x)]);
    if (p.fy < 2) leg('D', p.hand, qx, qy);
    stamp('P', X, 0, x => [0, spine(x) - (x > 9 && (p.tip > 0.5 || (!p.fx && Math.abs(((p.pull * 24) / ANIM_LEN + x + 8) % 24 - 12) < 1.6)) ? 1 : 0)]);
    stamp('B', X, 0, x => [0, spine(x)]);
    if (!p.fy) leg('A', p.nf, X, Y);
    if (p.fy > 1) { stamp('O', qx, 0); stamp('V', X, 0); }
    const pitch = (x: number): Pt => [0, -p.ang * (x - 21)];
    stamp('J', hx - (p.kneel < 0 ? 1 : 0), hy, x => [0, pitch(x)[1] / 2 - R(p.kneel) * (p.kneel < 0 ? (x - 19) / 5 : 1)]);
    stamp('H', hx, hy, pitch);
    const face = (px: [number, number, string][]) => { for (const [x, y, q] of px) set(x + hx, y + hy + R(pitch(x)[1]), ink(q)); };
    if (p.shut > 0) face([[20, 16, 'a'], [21, 17, 'K'], [22, 17, 'K'], [26, 17, 'K']]);
    else if (p.shut < 0 || (p.fx > 5 && p.fx < 15)) face([[19, 16, 't'], [20, 16, 'E'], [21, 17, 'W']]);
    if (p.fy === 1) stamp('X', X, Y);
    if (p.fx > 10) bite(k, p.fx);
  },
};

/** The bite on attack frame f. */
function bite({ ink, set }: Kit, f: number) {
  const put = (x: number, y: number, q: string) => { if (x < 32 && y > 0) set(x, y, ink(q)); };
  if (f === ATTACK_IMPACT || f === 13) for (let i = -5; i <= 5; i++) { // a star where the fangs meet
    const d = Math.abs(i) + (f - ATTACK_IMPACT) * 2, q = d < 2 ? 'W' : d < 4 ? 'B' : d < 6 ? 'l' : '';
    if (q && i < 3) put(29 + i, 17, q);
    if (q && i > -3) put(29, 17 + i, q);
  }
  if (f > 11 && f < 16) for (let c = 0; c < 3; c++) for (let v = 0; v < 11; v++) { // three claws rake down after it: each stroke runs, then fades from the top
    const head = (f - 11) * 5, at = (t: number) => R(30.4 - c * 4 - 0.045 * t * t), y = 19 + c + v, q = v > head - 3 && f < 14 ? 'W' : v > head - 6 ? 'l' : 'n';
    if (v < head && v > head - 9 && y < 31) for (let x = at(v); x <= Math.max(at(v), at(v - 1) - 1); x++) { put(x, y, q); if (x < at(v - 1)) put(x + 1, y, q); }
  }
}

/** Wisps by the paws, 3 frames a shape, each on its own beat: columns outward from the body, rows upward from the ground. They pass behind the hound. */
const WISP = [['nm', 'nn', 'l.'], ['nm', 'ln', 'l.'], ['nm', '.n', '.l'], ['nm', '.m'], ['lnm', '.n'], ['nm', 'nn'], ['nm', 'n.', 'l.'], ['nm', 'nm', 'n.', 'l.'], ['nm', '.n', '..', 'n.', 'l.'], ['nm', 'n.']];
function mist({ ink, set }: Kit, p: Partial<Rig>) {
  const f = p.pull ?? 0, fast = p.fx === -1 ? 2 : 1;
  const wisp = (x: number, y: number, out: number, beat: number) => WISP[Math.floor((f * fast + beat) / 3) % 10].slice(0, p.br! < 0 ? 2 + p.br! : 9).forEach((row, j) => [...row].forEach((q, i) => { const c = x + out * (row.length - 1 - i); if (q !== '.' && c > 1 && c < 32) set(c, y - j, ink(q)); }));
  wisp(3, 30, -1, 0);
  wisp(9, 29, 1, 27);
  wisp(fast > 1 ? 21 : 28, 30, 1, fast > 1 ? 14 : 0);
}
