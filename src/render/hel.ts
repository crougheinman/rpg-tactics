// Hel's field sprite: the Queen of the Cold Hall, who comes up out of a black pool to talk and goes back down into it. Scenery like Gondul, never a unit. A painted
// 48 x 48 still (public/sprites/hel.png, PixelLab, facing left toward the party) cut into parts and animated from its own pixels with the pens of painted/engine.ts.
// She stands on the ground and wears a trailing gown, so there is no walk: only the rows she needs. All coordinates are the still's, nothing is mirrored.
// Pure except helSheet() and preloadHel().
import { Grid } from '../core/game';
import { loadStill, stillOf } from './art';
import { ANIM_LEN, EIN, EOUT, Key, Pt, frames30, smooth, track } from './keys';
import { sheetCanvas } from './gondul';
import { PaintedSpec, Px, pens } from './painted/engine';
import { Ix, RGB } from './pixel';

export const HEL_PNG = 'sprites/hel.png', H_STILL = 48;
export const HW = 48, HH = 52;
/** rise: out of the pool (played backward she sinks); offer: the claw comes forward with the cord of black beads; held: it stays there; laugh: one gust. */
export const H_ROWS = ['idle', 'rise', 'offer', 'held', 'laugh'] as const;
export const H_FRAMES = H_ROWS.length * ANIM_LEN;
const OY = 2, CX = 24; // rows the still sits lower in the frame; the body's centre column
/** Frame row of her hem, on the ground. */
export const H_GROUND = 45 + OY;
/** Sprite anchor as G_ANCHOR: x for a figure facing right (hers is 1 - x). */
export const H_ANCHOR: Pt = [1 - (CX + 0.5) / HW, (HH - H_GROUND) / HH];
/** Pixels from the ground to the points of her crown. */
export const H_TOP = 43;

export interface HPose {
  depth: number; pool: number; ripple: number; // px she is sunk in the ground; half width of the pool (0 = none); which of its rim pixels glow
  bob: number; head: Pt; // drop of everything above the belt; head shift on top of that
  claw: Pt; cord: number; swing: number; near: number; // shift of the claw; beads on the cord in it, the cord's swing in px at its end; drop of the other hand
  sway: number; shut: number; mouth: number; gem: number; // hem, px blown back; eyes shut; mouth open; the crown's gem flares
}

/** H head, crown and hair, N near sleeve and hand, A claw arm, B chest, G gown. */
const cut: Pick<PaintedSpec, 'mask' | 'inks' | 'patch'> = {
  mask: [
    '................................................',
    '................................................',
    '................................................',
    '.....................H.......H..................',
    '...................HHH....HHHH..................',
    '..................HHHHHH.HHHHH..................',
    '..................HHHHHHHHHHH...................',
    '..................HHHHHHHHHHH...................',
    '..................HHHHHHHHHHH...................',
    '..................HHHHHHHHHHH...................',
    '...................HHHHHHHHHH...................',
    '...................HHHHHHHHHH...................',
    '...................HHHHHHHHHH...................',
    '...................HHHHHHHHHHH..................',
    '..................HHHHHHHHHHHH..................',
    '..................HHHHHHHHHHHHH.................',
    '.................HHHHHHHHHHHHHH.................',
    '.................HHHBBBBBBNNNHHH................',
    '.................HHHBBBBBNNNNHHHH...............',
    '.................HHHBBBBBBNNNHHHH...............',
    '..................HHBBBBBNNNNHHHH...............',
    '..................HHBBBBBNNNNNHH................',
    '.................HHHBBBBBNNNNNN.................',
    '.................HHHBBBBBNNNNNN.................',
    '................AAAABBBBBNNNNNN.................',
    '...............AAAAABBBBBBNNNNN.................',
    '.............AAAAAAABBBBBNNNNNN.................',
    '............AAAAAAAGGGGGGNNNNNN.................',
    '.............AAAAAAGGGGGGGNNNNN.................',
    '............AAAAAAGGGGGGGGNNNNNN................',
    '.............AAAAAGGGGGGGGNNNNNN................',
    '.............AAA.AGGGGGGGGNNNNNN................',
    '............AAAAAAGGGGGGGGNNNNNN................',
    '.............AAAAAGGGGGGGGGNNNN.................',
    '..............AAA.GGGGGGGGGGGG..................',
    '..............AA..GGGGGGGGGGGGG.................',
    '..................GGGGGGGGGGGGG.................',
    '..................GGGGGGGGGGGGG.................',
    '..................GGGGGGGGGGGGGG................',
    '.................GGGGGGGGGGGGGGG................',
    '.................GGGGGGGGGGGGGGGG...............',
    '.................GGGGGGGGGGGGGGGG...............',
    '................GGGGGGGGGGGGGGGGGG..............',
    '................GGGGGGGGGGGGGGGGGGG.............',
    '..................GGGGGGGGGGGGGGGGG.............',
    '......................GGGGGGGGGG................',
    '................................................',
    '................................................',
  ],
  // black, near-black, dark, dark grey, lavender, grey, dusk, white, silver, the cold light: all ten colours of the still
  inks: { K: [21, 3], a: [20, 5], b: [19, 8], c: [21, 8], d: [20, 20], e: [21, 5], f: [21, 6], g: [20, 10], h: [21, 15], i: [20, 8] },
  patch: {
    B: [17, 17, ['...............', '...............', '...............', '...............', '........aaa', '........abaa', '........abaa', '.KaaK...abaaK', '.KaaK...abaaK', '.KaaK...abaaK']], // under the sleeves
    G: [27, 17, ['.KaaaK..bbaaK', '.KaaaK..bbaaK', '.KaaaK..bbaaK', '.K......bbaaK', '.K......bbaaK', '.K......bbaaK', '.K.......baaK']],
  },
};
const ELBOW: Pt = [18.5, 24.5], WRIST: Pt = [16.5, 26.5]; // of the claw arm
const R = Math.round;

const REST: HPose = { depth: 0, pool: 0, ripple: 0, bob: 0, head: [0, 0], claw: [0, 0], cord: 0, swing: 0, near: 0, sway: 0, shut: 0, mouth: 0, gem: 0 };
/** The claw held out toward the party, at the height of her chest. */
const OUT: Pt = [-7, -7];
/** A slow breath: chest, then head, hands and hem a beat later each; the gem flares once a loop. */
const breath = (i: number): Partial<HPose> => {
  const w = (lag: number) => smooth(i / ANIM_LEN, lag), bob = R(w(0));
  return { bob, head: [0, R(w(0.08)) - bob], claw: [0, R(w(0.16)) - bob], near: R(w(0.2)) - bob, sway: 1.4 * w(0.12), gem: +(i >= 21 && i <= 24) };
};
/** Her poses in H_ROWS order. rise ends on idle frame 0, offer starts there and ends on held frame 0, laugh starts and ends there. */
export function helPoses(): HPose[] {
  const play = (keys: Key<HPose>[], more: (i: number) => Partial<HPose> = () => ({})) => { const s = track(REST, keys, ['shut', 'mouth', 'cord', 'gem']); return frames30(i => ({ ...s(i), sway: s(i - 2).sway, ...more(i) })); };
  const idle = frames30(i => ({ ...REST, ...breath(i), shut: +(i >= 12 && i <= 14) }));
  // the pool opens, she comes up with her head bowed and her eyes shut, opens them, and the pool closes under her gown
  const rise = play([[0, { depth: 49, shut: 1 }], [3, { depth: 49, pool: 11, shut: 1 }, EOUT], [6, { depth: 47, pool: 16, shut: 1, head: [0, 1] }], [20, { depth: 0, pool: 16, shut: 1, head: [0, 1], sway: 2 }, EOUT], [23, { pool: 14, gem: 1 }], [27, { pool: 10 }], [28, {}], [29, {}]], i => ({ ripple: i >> 1 }));
  const held = frames30(i => { const b = breath(i); return { ...REST, ...b, claw: [OUT[0], OUT[1] + b.claw![1]] as Pt, cord: 5, swing: 1.6 * Math.sin((2 * Math.PI * i) / ANIM_LEN) }; });
  const offer = play([[0, {}], [6, { claw: [-2, 1], head: [0, 1] }], [16, { claw: [OUT[0], OUT[1] - 1], head: [-1, 0] }], [20, { claw: OUT, swing: -2 }], [25, { claw: OUT, swing: 1 }], [29, { claw: OUT }]], i => ({ cord: Math.max(0, Math.min(5, i - 13)), gem: +(i >= 14 && i <= 18) }));
  // laugh: the head goes back, the shoulders jolt five times, and she straightens up again
  const laugh = play([[0, {}], [4, { head: [1, 0], claw: [-1, -1] }, EOUT], [25, { head: [1, 0], claw: [-1, -1] }], [29, {}]], i => { const on = i >= 4 && i < 26, up = on && i % 4 < 2; return { mouth: +on, shut: +on, bob: on ? +!up : 0, near: up ? -1 : 0, gem: +up, ...(on ? { sway: up ? 1 : 0 } : {}) }; });
  return [...idle, ...rise, ...offer, ...held, ...laugh];
}

const CW = 80, CH = 112, X0 = 16, Y0 = 6; // working canvas (room below for the sunken part) and the still's origin in it
/** Pure: her frames (H_ROWS x ANIM_LEN) over the still's own palette, without the shadow. */
export function helFrames(still: Ix) {
  const { parts, begin, ink, set, stamp, solid, bar } = pens(still, cut, CW, CH, X0, Y0), poses = helPoses(), K = ink('K');
  const put = (k: string, dx: number, dy: number) => { for (const [x, y, c] of parts[k]) set(x + dx, y + dy, c); };
  const claw = parts.A.filter(([x, y]) => y >= 26 && x <= 17); // the hand; the sleeve is redrawn once it is lifted
  const frames = poses.map((p): Ix => {
    const img = begin(), D = R(p.depth), bob = R(p.bob), Y = D + bob, [hx, hy] = p.head.map(R), [ax, ay] = p.claw.map(R), pool = R(p.pool);
    stamp('G', 0, D, (_, y) => { const t = Math.max(0, (y - 32) / 13); return [p.sway * t * t, 0]; });
    if (hy < 0) put('B', 0, Y + hy); // the neck, while the head has yet to follow the chest down
    put('B', 0, Y);
    put('H', hx, Y + hy);
    const face = (cells: [number, number, string][]) => { for (const [x, y, c] of cells) set(x + hx, y + Y + hy, ink(c)); };
    if (p.shut) face([[20, 12, 'e'], [23, 12, 'K']]);
    if (p.mouth) face([[21, 14, 'K'], [22, 14, 'K'], [21, 15, 'K']]);
    if (p.gem) face([[20, 7, 'i'], [20, 8, 'g']]);
    if (p.near) put('N', 0, Y); // no gap at the shoulder or the wrist
    put('N', 0, Y + R(p.near));
    if (Math.abs(ax) + Math.abs(ay) < 3) put('A', ax, Y + ay);
    else {
      const w: Pt = [WRIST[0] + ax, WRIST[1] + ay], a = Math.atan2(w[1] - ELBOW[1], w[0] - ELBOW[0]), len = Math.hypot(w[0] - ELBOW[0], w[1] - ELBOW[1]);
      const cuff = (u: number, v: number) => (u < -1 || u > len || Math.abs(v) > 1.6 + 0.12 * u ? -1 : ink(u > len - 1.2 ? 'f' : v > 0.5 ? 'b' : 'a')); // widens toward the wrist
      solid(bar(ELBOW, a, cuff).map(([x, y, c]): Px => [x, y + Y, c]));
      for (const [x, y, c] of claw) set(x + ax, y + Y + ay, c);
    }
    if (p.cord) { // the cord of black beads hangs from the claw
      const x = 14 + ax, y = 35 + Y + ay;
      for (let n = 0; n < p.cord; n++) { const bx = x + R(p.swing * ((n + 1) / 5) ** 2), by = y + 2 * n; for (const [i, j, c] of [[0, 0, 'd'], [1, 0, 'K'], [0, 1, 'K'], [1, 1, 'K']] as const) set(bx + i, by + j, ink(c)); }
    }
    const px = new Int16Array(HW * HH).fill(-1), flat = 3.4 * Math.min(1, pool / 14);
    if (pool) for (let y = -3; y <= 3; y++) for (let x = -pool; x <= pool; x++) { // the pool, under her; its rim glimmers
      const d = (x / pool) ** 2 + (y / flat) ** 2;
      if (d <= 1) px[(H_GROUND + y) * HW + CX + x] = d > 0.72 ? ink((x + p.ripple + 60) % 5 ? 'b' : 'i') : K;
    }
    for (let y = 0; y <= H_GROUND; y++) for (let x = 0; x < HW; x++) { // what is below the ground is not seen
      const i = (y - OY + Y0) * CW + x + X0, hole = img[i] < 0 && [1, -1, CW, -CW].every(o => img[i + o] >= 0) && still.px[(y - OY) * H_STILL + x] !== -1;
      const c = hole ? K : img[i];
      if (c >= 0) px[y * HW + x] = c;
    }
    return { w: HW, h: HH, px };
  });
  return { frames, poses };
}

/** Half width of the shadow she casts; none while the pool is open. */
export const helShadow = (p: HPose) => (p.pool || p.depth ? 0 : 12);

let sheet: { canvas: HTMLCanvasElement; pal: RGB[] } | undefined;
/** Her canvas sheet, ANIM_LEN columns x H_ROWS rows of HW x HH; undefined if the still could not be loaded (the game then goes without her figure). */
export const helSheet = () => sheet;
/** Loads the still and builds the sheet; await it before the first stage. */
export async function preloadHel() {
  try {
    const { img, pal } = stillOf(await loadStill(HEL_PNG, H_STILL, H_STILL), H_STILL, H_STILL), { frames, poses } = helFrames(img);
    sheet = { canvas: sheetCanvas(frames, pal, CX, H_GROUND, n => helShadow(poses[n])), pal };
  } catch (e) { console.warn('painted sprite Hel:', e); }
}

export type HelWant = 'gone' | 'idle' | 'held' | 'laugh';
/** What she is doing: a sheet row, the frame in it, whether it plays backward, and what is wanted of her. `row` null: she is not there. */
export interface Haunt { row: typeof H_ROWS[number] | null; f: number; back: boolean; want: HelWant }
/** One 1/30 s step; returns the sheet frame to show, or -1 for none. From idle she obeys at once; laugh and held first play their loop out (at most 1 s). She laughs once, then idles. */
export function stepHel(h: Haunt): number {
  const go = (row: Haunt['row'], back = false) => { h.row = row; h.back = back; h.f = back ? ANIM_LEN - 1 : 0; };
  if (!h.row) { if (h.want === 'gone') return -1; go('rise'); }
  else if (h.row === 'idle' && h.want !== 'idle') { if (h.want === 'gone') go('rise', true); else go(h.want === 'held' ? 'offer' : 'laugh'); }
  const now = H_ROWS.indexOf(h.row!) * ANIM_LEN + h.f;
  h.f += h.back ? -1 : 1;
  if (h.f < 0) go(h.row === 'rise' ? null : 'idle'); // sunk, or the claw is back
  else if (h.f >= ANIM_LEN) {
    if (h.row === 'offer') go('held');
    else if (h.row === 'held' && h.want !== 'held') go('offer', true);
    else { if (h.row === 'laugh' && h.want === 'laugh') h.want = 'idle'; go(h.row === 'held' ? 'held' : 'idle'); }
  }
  return now;
}

/** The tile she comes up on: dry, nobody and nothing (`taken`: units, props) on it or beside it, no higher ground before her in the opening view (the camera looks
 *  from high x and y), and of those the one nearest the middle of the field, a step toward the foes' end. She is gone before anyone can move, so it is not kept free. */
export function helTile(g: Grid, taken: number[][]): number | null {
  const at = [...g.height.keys()].map(i => ({ i, x: i % g.w, y: Math.floor(i / g.w), h: g.height[i] }));
  const open = at.filter(t => t.h > 0 && taken.every(([x, y]) => Math.max(Math.abs(x - t.x), Math.abs(y - t.y)) > 1)
    && at.every(o => o.h <= t.h || o.x < t.x || o.y < t.y || o.x > t.x + 2 || o.y > t.y + 2));
  const far = (t: { x: number; y: number }) => Math.hypot(t.x - g.w * 0.55, t.y - g.h / 2);
  return open.sort((a, b) => far(a) - far(b) || a.i - b.i)[0]?.i ?? null;
}
