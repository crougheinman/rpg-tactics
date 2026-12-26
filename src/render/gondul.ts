// Gondul's field sprite: the Valkyrie who hovers over the Gate of Gjallar in stage 3. Scenery, never a unit. A painted 48 x 48 still (public/sprites/gondul.png,
// PixelLab, facing left toward the party) cut into parts and animated from its own pixels like the units' stills (painted/engine.ts, whose pens draw it), but on
// her own frame size: wings and a long spear do not fit the units' 32 x 32 grid. All coordinates are the still's, nothing is mirrored. Her soles never touch the
// ground: every row hovers. Pure except gondulSheet() and preloadGondul().
import { ALLY_SPAWN, ENEMY_SPAWN, Grid, idx, pathDist } from '../core/game';
import { loadStill, stillOf } from './art';
import { ANIM_LEN, ANIM_ROWS, ATTACK_IMPACT, EIN, ELIN, EOUT, Key, Pt, frames30, smooth, track } from './keys';
import { PaintedSpec, Px, pens } from './painted/engine';
import { Ix, RGB, blit } from './pixel';

export const GONDUL_PNG = 'sprites/gondul.png', G_STILL = 48;
export const GW = 70, GH = 58;
/** The units' six rows plus the idle hover with the spear lowered (what the stage 3 outro holds). */
export const G_ROWS = [...ANIM_ROWS, 'lowered'] as const;
export const G_FRAMES = G_ROWS.length * ANIM_LEN;
/** Where the still's origin sits in the frame at the bottom of the hover (room for the lowered spear on the left, the spread wing on the right, the rise above). */
export const G_ORIGIN: Pt = [14, 6];
const GX = 38, GROUND = 55; // body centre column; the row of the ground beneath her (the shadow's)
/** Sprite anchor, as SPRITE_FOOT / FOOT_X of the units (x for a figure facing right; hers is 1 - x): the spot on the ground she floats over. */
export const G_ANCHOR: Pt = [1 - (GX + 0.5) / GW, (GH - GROUND) / GH];
/** Pixels from that spot to the tip of her spear at the top of the idle hover. */
export const G_TOP = 50;

export interface GPose {
  lift: number; lean: number; head: Pt; // px above the lowest hover, shift of the whole figure (+ backward), head shift
  wing: number; hand: Pt; spear: number; // degrees both wings are swept down from the painted, raised pose; spear hand; spear angle (0 = level forward, + = down)
  sway: number; drag: number; legs: number; // cape hem: px blown back, px trailing below; boots trailing below
  shut: number; fx: number; // eyes shut; glint on the spear point
}

/** F far wing (f: all of it, for the beat), W near wing, S spear, H head with the winged helm, A spear arm, B body, D far side of the cape, C cape, G gown, L boots. */
const cut: Pick<PaintedSpec, 'mask' | 'inks' | 'patch'> = {
  mask: [
    '................................................',
    '............SS..................................',
    '...........SSSS............................W....',
    '...........SSSS............................WW...',
    '...........SSSS...........................WWW...',
    '..........SSSSSF.........................WWWW...',
    '..........SSSSSFF....H..................WWWWW...',
    '..........SSSSSFF...HH........H........WWWWWW...',
    '..........SSSSSFFFHHHH.......HHH......WWWWWWWW..',
    '...........SSSSFFFHHHHHH....HHH......WWWWWWWWW..',
    '..........SSSSSFFFHHHHHHHH.HHHH.....WWWWWWWWWW..',
    '..........SSSSSFFFFHHHHHHHHHHHHH..WWWWWWWWWWW...',
    '..........SSSSSFFFFHHHHHHHHHHH...WWWWWWWWWWW....',
    '............SSFFFFHHHHHHHHHHHH..WWWWWWWWWWWWW...',
    '...........SSSFFFFHHHHHHHHHHHH.WWWWWWWWWWWWW....',
    '............SSFFFFHHHHHHHHHHH..WWWWWWWWWWWWW....',
    '............SSSFFFHHHHHHHHHH...WWWWWWWWWWWW.....',
    '...........SSS.FFFHHHHHHHHHH..WWWWWWWWWWWWWW....',
    '............SS.FFFHHHHHHHHBBBWWWWWWWWWWWWWW.....',
    '............SS..FFHHHHHHHBBBBWWWWWWWWWWWWW......',
    '............SS..AAAABBBBBBBBBBWWWWWWWWWWW.......',
    '............SS..AAAABBBBBBBBBBBWWWWWWWWW........',
    '............SS..AAABBBBBBBBBBBBWWWWWWWW.........',
    '............SSAAAAABBBBBBBBBBBBWWWWWWW..........',
    '...........ASAAAAAABBBBBBBBBBBBBWWW.............',
    '...........AAAAAAAABBBBBBBBBBBBCC...............',
    '...........AAAAAAAABBBBBBBBBBBBCC...............',
    '............SSDDDDBBBBBBBBBBBBBCCC..............',
    '............SS.DDDDBBBBBBBBBBBBCCCC.............',
    '............SSDDDDDBBBBBBBBBBCCCCCCC............',
    '............SSDDDDBBBBBBBBBBBBCCCCCCC...........',
    '............SSDDDDBBBBBBBBBBBCCCCCCCCC..........',
    '............SSDDDDBBBBBBBBBBBCCCCCCCCCC.........',
    '............SSDDDDBBBBBBGGGGGCCCCCCCCCCC........',
    '............SSDDDDBBBBBBGGGGGCCCCCCCCCCC........',
    '............SSDDDDBBBBBBGGGGGGCCCCCCCCCCC.......',
    '............SSDDDDBBBBBBGGGGGGCCCCCCCCCCC.......',
    '............SSDDDDBBBBBBBGGGGGGCCCCCCCCCC.......',
    '............SSDDDDBBBBBBBGGGGGGGCCCCCCCCC.......',
    '............SSSDDD.BBBLLLGGGGGGGGCC.CCCCC.......',
    '............SSS.D....LLLLGGGGGGGG...CCCC........',
    '............SSS.......LLLLGGGGGG....CCC.........',
    '............SSS......LLLLLLGGGG.....CC..........',
    '.............S......LLLLLLLLL...................',
    '....................LLLLLLLLL...................',
    '.........................LLL....................',
    '................................................',
    '................................................',
  ],
  // black, silver, grey, dark, white, tan, navy, blue, sky, skin: all ten colours of the still
  inks: { K: [12, 1], b: [11, 5], c: [13, 5], d: [12, 17], e: [11, 6], f: [12, 25], g: [16, 28], h: [15, 29], i: [17, 23], j: [20, 18] },
  patch: {
    f: [3, 12, ['ee', 'eb', 'ebe', 'ebbe', 'ebbe', 'ebcbe', 'ebcbee', 'ebcbcee', '.ebcbbbbe', '.ebbcbbcbe', '...bbcbbcbe', '...cbbcbbcb', '..bbccbcbbce', '...bbbbccbbb', '....ccbbbcbe', '...cbbcbbbb', '.....bbcbbb', '......bbcb']], // the whole far wing, of which the blade and the helm hide the most at rest
    W: [19, 26, ['.bb', '.bcb', '.bbcb', '.bcbbb', '..bbcb', '..bbbb']], // the root behind the shoulder
    S: [24, 12, ['dd', 'dd', 'dd']],
    B: [20, 18, ['K', 'K', 'K', 'K', 'K', 'K', 'K']],
    D: [32, 13, ['K', 'K', 'K', 'K', 'K']],
    C: [27, 28, ['ggg', 'ggg', 'ggg', 'ggg', 'gggg', 'gggg', '.ggg', '.ggg', '.ggg', '.ggg', '..ggg', '...gg']],
    L: [36, 21, ['KhhK', 'KhhK', 'KhhK', 'Khh..ff', '....Kff']],
  },
};
const SHOULDER: Pt = [17.5, 21.5], GRIP: Pt = [13, 25], UP = -Math.PI / 2; // joints and spear angle of the still
const ARM = ['jjf', 'ihh', 'dgd', 'bbc', 'bbc'], FIST = ['jff', 'fff', 'fff']; // redrawn spear arm: 3 px across, shoulder to wrist; the fist
const R = Math.round;

/** Turns pixels about `o` by `deg` (+ = clockwise) with three whole-pixel shears: every pixel lands on one of its own, so no holes, no doubles, no new colours. */
function spin(px: Px[], [ox, oy]: Pt, deg: number): Px[] {
  const q = (deg * Math.PI) / 180, a = Math.tan(q / 2), b = Math.sin(q);
  return px.map(([x, y, c]) => { x -= R(a * (y - oy)); y += R(b * (x - ox)); x -= R(a * (y - oy)); return [x, y, c]; });
}

const REST: GPose = { lift: 0, lean: 0, head: [0, 0], wing: 0, hand: GRIP, spear: UP, sway: 0, drag: 0, legs: 0, shut: 0, fx: 0 };
/** The spear lowered toward the party, which stands far below her perch: slope 1:2 (a clean pixel line). */
const LOW: Partial<GPose> = { hand: [14, 28], spear: Math.atan(0.5) };
/** The frame of the attack row where the spear has come to rest, lowered: `lowered` loops from here, and the way back up starts here. */
export const G_HOLD = 17;
/** One hover over ANIM_LEN frames: the wings sweep down (fast) and carry her up, then rise again (slowly) as she sinks; head, hand, boots and cape hang back a beat. */
const hover = (i: number, amp = 3): Partial<GPose> => {
  const p = i / ANIM_LEN, late = (lag: number) => Math.max(0, Math.sin(2 * Math.PI * (p - lag)));
  return { lift: amp * smooth(p, 0.1), wing: 40 * smooth(p < 0.4 ? p / 0.8 : 0.5 + (p - 0.4) / 1.2, 0), head: [0, 0.9 * late(0.1)], hand: [GRIP[0], GRIP[1] + 0.9 * late(0.12)], sway: 2.6 * smooth(p, 0.12), drag: 1.6 * late(0.1), legs: 0.9 * late(0.14) };
};
/** Her poses in G_ROWS order. Every row hovers; attack and hit start and end on idle frame 0, attack[G_HOLD] is lowered frame 0, death ends on ko frame 0. */
export function gondulPoses(): GPose[] {
  const play = (keys: Key<GPose>[]) => { const s = track(REST, keys, ['fx', 'shut']); return frames30(i => ({ ...s(i), sway: s(i - 2).sway })); };
  const low = (i: number): Partial<GPose> => { const h = hover(i); return { ...h, ...LOW, hand: [LOW.hand![0], LOW.hand![1] + h.hand![1] - GRIP[1]] }; };
  const idle = frames30(i => ({ ...REST, ...hover(i), shut: +(i >= 16 && i <= 18) })), lowered = frames30(i => ({ ...REST, ...low(i) }));
  const glide = frames30(i => { const h = hover(i, 2); return { ...REST, ...h, lift: 1 + h.lift!, lean: -2, wing: 12 + 0.6 * h.wing!, sway: 3 + h.sway! }; });
  // attack: the wings rise and carry her up (0-9), then the spear sweeps down (12) and stays there until G_HOLD; then back to rest
  const up: Partial<GPose> = { lift: 3, lean: 1, wing: -8, hand: [13, 23], legs: 1, drag: 1 }, hit: Partial<GPose> = { ...LOW, lift: 2, lean: -2, wing: 46, sway: 4, fx: 1 };
  const attack = play([[0, {}], [8, up], [9, up], [ATTACK_IMPACT, hit, EIN], [13, hit], [14, { ...hit, sway: 2 }], [15, { ...hit, lift: 1, lean: -1, wing: 24, sway: 0, fx: 0 }], [G_HOLD, LOW], [21, { hand: [13, 26], spear: -0.7, wing: 14, lift: 1 }], [25, { wing: 6, lift: 1 }], [28, {}], [29, {}]]);
  const h0: Partial<GPose> = { lean: 2, lift: 2, head: [1, 1], wing: -8, sway: -1, legs: 1, shut: 1 };
  const hurt = play([[0, h0], [4, { ...h0, lean: 3, lift: 1 }, EOUT], [10, { lean: 1, lift: 1, wing: 20, shut: 1 }], [14, { lift: 1, wing: 10 }], [22, {}], [29, {}]]);
  // death / ko (sheet completeness; nothing in the game plays them): the wings sink, the head drops, she hangs just above the ground
  const limp: Partial<GPose> = { lift: 1, head: [0, 2], wing: 58, hand: [13, 26], legs: 1, shut: 1 };
  const death = play([[0, h0], [4, { ...h0, lean: 3, lift: 1 }, EOUT], [12, { lean: 1, lift: 3, head: [0, 1], wing: 10, shut: 1 }], [22, { ...limp, wing: 62 }, EIN], [25, limp, ELIN], [29, limp]]);
  const ko = frames30(i => ({ ...REST, ...limp, lift: 1 + smooth(i / ANIM_LEN, 0), sway: 1.4 * smooth(i / ANIM_LEN, 0.1) }));
  return [...idle, ...glide, ...attack, ...hurt, ...death, ...ko, ...lowered];
}

const CW = 104, CH = 80, OX = 26, OY = 16; // working canvas (more room than the frame) and the still's origin in it
const GAP = (28 + OY) * CW + 14 + OX; // the one pinhole the still has itself, between spear and cape
/** Pure: her frames (G_ROWS x ANIM_LEN) over the still's own palette, without the shadow. */
export function gondulFrames(still: Ix) {
  const { parts, begin, ink, set, stamp, solid, bar } = pens(still, cut, CW, CH, OX, OY, 28), poses = gondulPoses(), K = ink('K'), d = ink('d');
  const put = (k: string, dx = 0, dy = 0) => { for (const [x, y, c] of parts[k]) set(x + dx, y + dy, c); };
  const spear = new Map(parts.S.map(([x, y, c]) => [y * G_STILL + x, c])), near = parts.W.filter(p => p[2] !== K); // without its outline: solid() draws a new one
  const frames = poses.map((p): Ix => {
    const img = begin(), H: Pt = [R(p.hand[0]), R(p.hand[1])], g: Pt = [H[0] - GRIP[0], H[1] - GRIP[1]], [hx, hy] = p.head.map(R), wing = R(p.wing), sway = R(p.sway), drag = R(p.drag), asPainted = Math.abs(p.spear - UP) < 0.02;
    if (wing || !asPainted) solid(spin(parts.f, [20, 20], -wing)); else put('F');
    if (wing) solid(spin(near, [30, 22], wing)); else put('W');
    if (sway || drag) { // the cape hangs from row 25 and gives more toward the hem; sampled row by row, so a stretch leaves no gaps
      const cape = parts.C.filter(q => q[2] !== K && q[2] !== d), out: Px[] = [];
      for (let y = 25; y <= 42 + drag; y++) { const t = (y - 25) / (17 + drag), row = 25 + R(t * 17); for (const [x, y0, c] of cape) if (y0 === row) out.push([x + R(sway * t * t), y, c]); }
      solid(out);
    } else put('C');
    put('D');
    if (asPainted) put('S', ...g); // the lower half of a lowered spear runs behind her body
    else solid(bar([H[0] - 0.5, H[1]], Math.PI - p.spear, (u, v) => { const c = spear.get(R(GRIP[1] - u) * G_STILL + R(12.5 + (p.spear > -0.8 ? -v : v))); return c === undefined || c === K ? -1 : c; }));
    put('L', 0, R(p.legs));
    put('G');
    put('B');
    put('H', hx, hy);
    if (p.shut) for (const [x, y, c] of [[23, 16, 'f'], [24, 16, 'f'], [23, 17, 'd'], [24, 17, 'd']] as const) set(x + hx, y + hy, ink(c));
    if (asPainted && !g[0] && !g[1]) put('A');
    else if (asPainted) stamp('A', 0, 0, (_, y) => { const t = Math.min(1, Math.max(0, (y - 20) / 4)); return [g[0] * t, g[1] * t]; });
    else { // the arm redrawn from the shoulder to the hand
      const [sx, sy] = SHOULDER, a = Math.atan2(H[1] - sy, H[0] - sx), len = Math.hypot(H[0] - sx, H[1] - sy) - 1;
      solid(bar(SHOULDER, a, (u, v) => (u >= -1 && u < len && Math.abs(v) < 1.5 ? ink(ARM[Math.min(4, Math.max(0, Math.floor((u / len) * 5)))][Math.min(2, Math.floor(1.5 + v))]) : -1)));
      solid(FIST.flatMap((row, j) => [...row].map((c, i): Px => [H[0] + i - 1, H[1] + j - 1, ink(c)])));
    }
    if (p.fx) { const c = [H[0] - 25 * Math.cos(p.spear), H[1] + 25 * Math.sin(p.spear)].map(R); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const n of [2, 3]) set(c[0] + n * x, c[1] + n * y, ink('e')); }
    const px = new Int16Array(GW * GH), dx = OX - G_ORIGIN[0] - R(p.lean), dy = OY - G_ORIGIN[1] + R(p.lift);
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const i = (y + dy) * CW + x + dx, hole = img[i] < 0 && [1, -1, CW, -CW].every(o => img[i + o] >= 0);
      px[y * GW + x] = hole && i !== GAP ? K : img[i]; // a pinhole between two parts that moved
    }
    return { w: GW, h: GH, px };
  });
  return { frames, poses };
}

/** Half width of the shadow on the ground beneath her: it shrinks as she rises. */
export const shadowRx = (lift: number) => Math.max(5, 10 - R(lift));

/** The frames on one canvas, ANIM_LEN a row, each with a translucent shadow on the ground about column cx, rx(n) px to either side (0 = none). Hel's sheet is made here, too. */
export function sheetCanvas(frames: Ix[], pal: RGB[], cx: number, ground: number, rx: (n: number) => number) {
  const { w, h } = frames[0], SW = w * ANIM_LEN, out = new ImageData(SW, (h * frames.length) / ANIM_LEN);
  frames.forEach((f, n) => {
    const ox = (n % ANIM_LEN) * w, oy = Math.floor(n / ANIM_LEN) * h, r = rx(n);
    blit(f, pal, out.data, SW, ox, oy);
    if (r) for (let y = ground - 1; y <= ground + 1; y++) for (let x = 0; x < w; x++) {
      const o = ((oy + y) * SW + ox + x) * 4;
      if (Math.abs(x - cx) <= r - 2 * Math.abs(y - ground) && !out.data[o + 3]) out.data[o + 3] = 130;
    }
  });
  const canvas = Object.assign(document.createElement('canvas'), { width: SW, height: out.height });
  canvas.getContext('2d')!.putImageData(out, 0, 0);
  return canvas;
}

let sheet: { canvas: HTMLCanvasElement; pal: RGB[] } | undefined;
/** Her canvas sheet, ANIM_LEN columns x G_ROWS rows of GW x GH; undefined if the still could not be loaded (stage 3 then goes without her figure). */
export const gondulSheet = () => sheet;
/** Loads the still and builds the sheet, with a translucent shadow on the ground (darker than the units' contact shadow: the gap has to read); await it before the first stage. */
export async function preloadGondul() {
  try {
    const { img, pal } = stillOf(await loadStill(GONDUL_PNG, G_STILL, G_STILL), G_STILL, G_STILL), { frames, poses } = gondulFrames(img);
    const canvas = sheetCanvas(frames, pal, GX, GROUND, n => shadowRx(poses[n].lift));
    sheet = { canvas, pal };
  } catch (e) { console.warn('painted sprite Gondul:', e); }
}

/** What she is doing: a sheet row, the frame in it, and whether the spear is wanted lowered. */
export interface Hover { row: typeof G_ROWS[number]; f: number; low: boolean }
/** One 1/30 s step; returns the sheet frame to show. A change of `low` waits for the hover loop to come round (at most 1 s), so nothing jumps: down is
 *  attack 0..G_HOLD, held as the `lowered` loop; up is the rest of the attack row. */
export function stepHover(h: Hover): number {
  const now = G_ROWS.indexOf(h.row) * ANIM_LEN + h.f++;
  if (h.row === 'attack' && h.low && h.f === G_HOLD) { h.row = 'lowered'; h.f = 0; }
  else if (h.f >= ANIM_LEN) {
    h.f = h.row === 'lowered' && !h.low ? G_HOLD : 0;
    h.row = h.row === 'lowered' ? (h.low ? 'lowered' : 'attack') : h.low ? 'attack' : 'idle';
  }
  return now;
}

/** The tile she hovers over, or null: stage 3 only, and only a tile nobody can ever stand on (cut off from every spawn), so rules, paths and picking are
 *  untouched: the tallest such pillar in the foes' half, the gate end; ties go to the one nearest the gate, then the lower index. */
export function gondulTile(stage: number, g: Grid): number | null {
  if (stage !== 2) return null;
  const walk = pathDist(g, [...ALLY_SPAWN, ...ENEMY_SPAWN].map(([x, y]) => idx(g, x, y)));
  const free = walk.flatMap((d, i) => (d === Infinity && i % g.w >= g.w / 2 ? [i] : []));
  return free.sort((a, b) => g.height[b] - g.height[a] || (b % g.w) - (a % g.w) || a - b)[0] ?? null;
}
