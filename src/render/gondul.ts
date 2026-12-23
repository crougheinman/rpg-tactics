// Gondul's field sprite: the Valkyrie who hovers over the Gate of Gjallar in stage 3. Scenery, never a unit. Painted with the direct pixel painter of art.ts
// (materials, parts in z-order, ink on the silhouette), but on her own 64 x 56 frame: a pair of feathered wings and a long spear do not fit the units' 32 x 32
// grid. Her soles never touch the ground: every row hovers. Pure except gondulSheet().
import { ALLY_SPAWN, ENEMY_SPAWN, Grid, idx, pathDist } from '../core/game';
import { ACC, CLOTH, GLOW, HAIR, INKM, LEATH, METAL, Ramp, SKIN, TRIM, UNDER, WHT, BONE, at, begin, inkInside, part, put, resolve, seg, stamp, thick } from './art';
import { ANIM_LEN, ANIM_ROWS, ATTACK_IMPACT, EIN, ELIN, EOUT, Key, Pt, frames30, smooth, track } from './keys';
import { DARK, INK, MASTER_RGB, blit, cleanup, despeckle, flipX, outline, remap } from './pixel';

export const GW = 64, GH = 56;
/** The units' six rows plus the idle hover with the spear lowered (what the stage 3 outro holds). */
export const G_ROWS = [...ANIM_ROWS, 'lowered'] as const;
export const G_FRAMES = G_ROWS.length * ANIM_LEN;
const GX = 31, GROUND = 53; // body centre column; the row of the ground beneath her (the shadow's)
/** Sprite anchor, as SPRITE_FOOT / FOOT_X of the units: the spot on the ground she floats over. */
export const G_ANCHOR: Pt = [(GX + 0.5) / GW, (GH - GROUND) / GH];

/** Pixels from that spot to the tip of her wings in the idle hover. */
export const G_TOP = 48;

export interface GPose {
  lift: number; lean: number; hd: number; // px above the lowest hover, body shift (+ forward), extra head drop
  wing: number; fold: number; // wing beat (-1 swept down .. 1 raised), 0 spread .. 1 folded in
  hand: Pt; off: Pt; spear: number; // spear hand and free hand from the chest, spear angle (0 = level forward, + = down)
  sway: number; legs: number; fx: number; face: number; // hair / hem drift, shins trailing back, glint on the point, 0 calm / 1 shout / 2 shut
}
const R = Math.round, D = Math.PI / 180, add = (a: Pt, dx: number, dy: number): Pt => [a[0] + dx, a[1] + dy];

const RAMPS: Ramp[] = []; // neutral on purpose: white and silver with gold, neither ally blue / teal nor foe crimson
RAMPS[INKM] = [INK, INK, INK]; RAMPS[SKIN] = [15, 15, 16]; RAMPS[HAIR] = [36, 10, 9]; RAMPS[CLOTH] = [7, 6, 5]; RAMPS[METAL] = [36, 10, 9]; RAMPS[TRIM] = [22, 22, 21];
RAMPS[WHT] = [7, 7, 36]; RAMPS[ACC] = [7, 36, 36]; RAMPS[BONE] = [36, 36, 10]; RAMPS[LEATH] = [21, 20, 20]; RAMPS[UNDER] = [10, 9, 8]; RAMPS[GLOW] = [7, 7, 7];
/** Contours: white feathers part in steel, not in the gown's parchment. */
const LINE = DARK.map((d, i) => (i === 7 ? 10 : i === 5 || i === 20 ? 20 : i === 10 ? 9 : d));
const SLATE = 8; // the contour of the wings behind the figure: white on white needs a harder line than the next tone

// head box 12 wide, facing right, the face in its right half (as the units' heads); U = dark steel (helm), M = bright steel, T = gold
const FACE = ['..SSSSSSSSSS', '..SSSSSSSSSS', '..SSSSSSSSSS', '...sSSSSSSS.', '....sSSSSS..', '.....ssss...'];
const HELM = [
  '.....UUU....',
  '...UUUUUUu..',
  '..UUUUUUTUu.',
  '.UUUUUUUTTUu',
  '.UUUUUUTTTTu',
  'UUUUTTTTTTTT',
  'UUTTu.......',
  'uUTTu.......',
  '.uUUu.......',
  '..uUu.......',
  '...u........',
];
const HELM_WING = ['W.......', 'WW......', 'wWW.W...', '.wWWWW..', '..wWWWW.', 'WWWwWWWW', '.wWWWwWw', '...wwWw.'];
const HELM_WING_FAR = ['...B', '..BB', '.BBb', '.BBb', 'BBb.'];
const CHEST = ['.TTTTT.', 'MMMTMMm', 'MMMMMMm', 'mMMMMm.', '.MMMMm.', '.TTTTt.'];

/** One feather: a 3 px blade from o along (angle, up positive, out = side), tapering at the tip; edge: the tone of its leading edge. */
function feather(o: Pt, side: number, a: number, len: number, m: number, edge = 0) {
  const dx = side * Math.cos(a), dy = -Math.sin(a), nx = -dy * side, ny = dx * side; // n: toward the trailing (lower) edge
  part(() => {
    for (let t = 0; t <= len; t += 0.5) {
      const x = o[0] + dx * t, y = o[1] + dy * t;
      if (t < len - 1.5) put(x + 2 * nx, y + 2 * ny, m, 2);
      if (t < len - 0.5) put(x + nx, y + ny, m, 1);
      put(x, y, m, edge);
    }
  });
}
/** A wing: arm from the shoulder up to the wrist, a fan of primaries, secondaries hanging from the arm, two rows of coverts over their roots. */
function wing(s: Pt, side: number, beat: number, fold: number, size: number, far: boolean) {
  const m = far ? BONE : ACC, m2 = far ? BONE : WHT, mixF = (a: number, b: number) => a + (b - a) * fold;
  const arm = mixF(48 + 20 * beat, 66) * D, wrist = at(s, side > 0 ? -arm : Math.PI + arm, 11 * size);
  const N = 7, ang = (i: number) => mixF(52 + 24 * beat - i * (19 + 3 * beat), -62 - i * 5) * D, len = (i: number) => [14, 16, 16, 15, 14, 12, 11][i] * size * (1 - 0.1 * fold);
  const along = (t: number): Pt => [s[0] + (wrist[0] - s[0]) * t, s[1] + (wrist[1] - s[1]) * t];
  for (let i = 0; i < 4; i++) feather(along(i * 0.28), side, mixF(-84 + 8 * beat + i * 3, -88) * D, (9 + i * 0.8) * size, m, 1); // secondaries, without the lit edge
  for (let i = N - 1; i >= 0; i--) feather(wrist, side, ang(i), len(i), m);
  for (let i = 4; i >= 0; i--) feather(wrist, side, ang(i * 1.4), 6.5 * size, m2);
  part(() => { thick(add(s, 0, 1), add(wrist, 0, 2), m2, true); thick(add(s, 0, -1), wrist, m2); }); // the arm, a solid band of small feathers
}

let front = 0; // the first part id that is not a wing
/** Paints one frame; returns the head box origin. */
function figure(P: GPose): Pt {
  const bx = GX + P.lean, by = 17 - P.lift, hx = bx - 6, hy = by + P.hd, cy = by + 11; // cy: chest
  const hand: Pt = [bx + P.hand[0], cy + P.hand[1]], off: Pt = [bx + P.off[0], cy + P.off[1]], a = P.spear;
  wing([bx + 2, cy], 1, P.wing, P.fold, 0.86, true);
  wing([bx - 4, cy + 1], -1, P.wing, P.fold, 1, false);
  front = part(() => {});

  // long hair from under the helm down the back, streaming to the rear
  part(() => {
    for (let y = hy + 6; y <= by + 24; y++) {
      const t = (y - hy - 6) / 18, x0 = R(hx - 5 * t - 1.2 * P.sway * t * t), w = R(6 - 4 * t * t);
      for (let x = x0; x < x0 + w; x++) put(x, y, HAIR, x === x0 ? 0 : x === x0 + w - 1 || (w > 3 && x === x0 + 2 && y % 7 > 1) ? 2 : 1);
    }
  });
  // legs: greaves with pointed toes hanging out of the gown
  for (const far of [true, false]) part(() => {
    const k: Pt = [bx + (far ? 2 : -1), by + 24], f: Pt = [k[0] - P.legs - (far ? 0 : 1), by + (far ? 29 : 30)];
    thick(k, f, BONE, far); put(f[0] + 1, f[1] + 1, BONE, 2);
  });
  // gown: narrow at the waist, the hem cut up in front and drifting back behind
  part(() => {
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, drift = P.sway * t * t, x0 = R(bx - 3 - 4 * t - drift), front = bx + 2 + 2.4 * t - drift * 0.6 - P.legs * t * 0.5, x1 = R(i < 9 ? front : front - (i - 8) * 2.6);
      for (let x = x0; x <= x1; x++) {
        const hem = i === 12 || (i >= 8 && x > x1 - 3), u = (x - x0) / Math.max(1, front - x0);
        put(x, by + 16 + i, hem ? TRIM : CLOTH, hem ? (u > 0.7 ? 2 : 1) : u > 0.8 || (i > 2 && Math.abs(u - 0.5) < 0.09) ? 2 : 1);
      }
    }
  });
  // steel tassets over the hips
  part(() => stamp(['MMMTMMm', 'MMmTMMm', 'Mm.T.Mm'], bx - 3, by + 16));
  const sh2: Pt = [bx + 2, cy + 1], sh: Pt = [bx - 3, cy + 1];
  const steep = Math.abs(Math.sin(a)) > 0.7, spear = () => {
    const o: Pt = steep ? [1, 0] : [0, 1], put2 = (d: number, k: number, m: number, t: number) => { const q = at(hand, a, d); put(R(q[0]) + o[0] * k, R(q[1]) + o[1] * k, m, t); };
    part(() => seg(at(hand, a, -12), at(hand, a, 12), LEATH));
    part(() => { // a leaf blade on a gold collar
      for (const k of [-1, 0, 1]) put2(13, k, TRIM, k > 0 ? 2 : 1);
      for (let d = 14; d <= 20; d++) for (const k of d > 14 && d < 18 ? [-1, 0, 1] : [0]) put2(d, k, BONE, k > 0 ? 2 : 0);
    });
  };
  part(() => { thick(sh2, hand, METAL, true); });
  if (steep) { spear(); part(() => { put(hand[0], hand[1], SKIN); put(hand[0] + 1, hand[1], SKIN, 2); put(hand[0], hand[1] + 1, SKIN, 2); put(hand[0] + 1, hand[1] + 1, SKIN, 2); }); }

  part(() => stamp(CHEST, bx - 3, cy - 1));
  part(() => stamp(FACE, hx, hy + 3));
  part(() => stamp(HELM_WING_FAR, hx + 10, hy - 2));
  part(() => stamp(HELM, hx, hy - 2));
  part(() => stamp(HELM_WING, hx - 6, hy - 3));
  if (!steep) { spear(); part(() => { put(hand[0], hand[1], SKIN); put(hand[0] + 1, hand[1], SKIN, 2); }); }
  part(() => thick(sh, off, METAL));
  part(() => stamp(['.TMm', 'MMMm', 'Mmm.'], bx - 5, cy - 1)); // pauldron
  part(() => { for (let y = hy + 7; y <= hy + 14; y++) { const x = hx + 2 + (y > hy + 10 ? 1 : 0); put(x, y, HAIR, 0); if (y < hy + 13) put(x + 1, y, HAIR, y > hy + 9 ? 1 : 2); } }); // a lock over the shoulder
  part(() => { put(off[0], off[1], SKIN); put(off[0] + 1, off[1], SKIN, 2); put(off[0], off[1] + 1, SKIN, 2); });
  if (P.fx) part(() => { const c = at(hand, a, 19); for (const [dx, dy] of [[0, -1], [1, 0], [0, 1]]) seg([c[0] + dx * 2, c[1] + dy * 2], [c[0] + dx * 3, c[1] + dy * 3], GLOW, 0); }, true);
  return [hx, hy];
}

const REST: GPose = { lift: 0, lean: 0, hd: 0, wing: 0, fold: 0, hand: [9, 5], off: [-4, 7], spear: -Math.PI / 2, sway: 0, legs: 0, fx: 0, face: 0 };
/** The spear lowered toward the party, which stands far below her perch: slope 1:2 (a clean pixel line), the free hand on the shaft behind it. */
const LOW: Partial<GPose> = { lean: 1, hand: [7, 6], off: [0, 3], spear: Math.atan(0.5) };
/** The frame of the attack row where the spear has come to rest, lowered: `lowered` loops from here, and the way back up starts here. */
export const G_HOLD = 17;
const RP = (p: Pt): Pt => [R(p[0]), R(p[1])];
const snap = (p: GPose): GPose => ({ ...p, lift: R(p.lift), lean: R(p.lean), hd: Math.max(0, R(p.hd)), hand: RP(p.hand), off: RP(p.off), sway: R(p.sway), legs: R(p.legs), spear: R(p.spear * 100) / 100, wing: R(p.wing * 40) / 40, fold: R(p.fold * 40) / 40 });
/** One hover over ANIM_LEN frames: the wings sweep down and she rises `amp` px, then sinks as they lift; head, shins, hem and hair follow a beat later each. */
const hover = (i: number, amp = 3): Partial<GPose> => {
  const p = i / ANIM_LEN;
  return { lift: amp * smooth(p, 0), hd: smooth(p, 0.6), wing: 0.5 * Math.cos(2 * Math.PI * (p + 0.04)), sway: 1 + 1.8 * smooth(p, 0.3), legs: 1.4 * smooth(p, 0.2) };
};
/** Her poses in G_ROWS order. Every row hovers; attack and hit start and end on idle frame 0, attack[G_HOLD] is lowered frame 0, death ends on ko frame 0. */
export function gondulPoses(): GPose[] {
  const P = (o: Partial<GPose>): GPose => snap({ ...REST, ...o }), I0 = P(hover(0));
  const play = (keys: Key<GPose>[]) => { const s = track(I0, keys, ['fx', 'face']); return frames30(i => snap({ ...s(i), sway: s(i - 2).sway })); };
  const idle = frames30(i => P({ ...hover(i), face: i >= 16 && i <= 18 ? 2 : 0 })), lowered = frames30(i => P({ ...hover(i), ...LOW }));
  // glide: leaning into the drift, shins and hem trailing, the wings held flatter
  const glide = frames30(i => { const h = hover(i, 2); return P({ ...h, lean: 2, legs: 4 + h.legs!, sway: 3 + h.sway!, wing: h.wing! * 0.7 - 0.25, lift: 1 + h.lift!, hand: [8, 4], spear: -1.35 }); });
  // attack: the wings rise and carry her up (0-9), then the spear sweeps down (12) and stays there until G_HOLD; then back to rest
  const up: Partial<GPose> = { lift: 4, lean: -1, wing: 0.7, hand: [9, 2], off: [-3, 6], legs: 2, sway: 0 }, hit: Partial<GPose> = { ...LOW, lift: 2, lean: 2, wing: -0.35, legs: 3, sway: 4, face: 1, fx: 1 };
  const attack = play([[0, {}], [8, up], [9, up], [ATTACK_IMPACT, hit, EIN], [14, { ...hit, lift: 1 }], [G_HOLD - 2, { ...hit, lift: 1, lean: 1, fx: 0, sway: I0.sway }], [G_HOLD, { ...I0, ...LOW }], [21, { ...LOW, spear: -0.5, hand: [8, 4], off: [-2, 6] }], [26, {}], [29, {}]]);
  const h0: Partial<GPose> = { lean: -2, lift: 2, hd: 1, wing: 0.65, hand: [8, 4], off: [-5, 5], spear: -1.8, legs: -1, sway: -1, face: 2 };
  const hurt = play([[0, h0], [4, { ...h0, lean: -3, lift: 1 }, EOUT], [10, { lean: -1, lift: 1, wing: -0.2, face: 2 }], [13, { lift: 1, wing: 0.1 }], [22, {}], [29, {}]]);
  // death / ko (sheet completeness; nothing in the game plays them): the wings close, the head sinks, she hangs just above the ground
  const limp: Partial<GPose> = { hd: 2, wing: -0.5, fold: 0.8, hand: [8, 7], off: [-4, 8], spear: -1.35, legs: 2, sway: 0, face: 2 };
  const death = play([[0, h0], [4, { ...h0, lean: -3, lift: 1 }, EOUT], [12, { lean: -1, lift: 3, hd: 1, wing: 0.2, face: 2 }], [22, { ...limp, hd: 3, wing: -0.6 }, EIN], [25, limp, ELIN], [29, limp]]);
  const ko = frames30(i => P({ ...limp, lift: smooth(i / ANIM_LEN, 0), sway: 1.2 * smooth(i / ANIM_LEN, 0.2) }));
  return [...idle, ...glide, ...attack, ...hurt, ...death, ...ko, ...lowered];
}

/** Pure: her frames (G_ROWS x ANIM_LEN) as indexed images over `pal`, facing left as the foes do (toward the party), without the shadow. */
export function gondulFrames() {
  const poses = gondulPoses();
  const lined = poses.map(p => {
    begin(GW, GH);
    const head = figure(p), { img, id, bare } = resolve(RAMPS), px = outline(cleanup(img), id, LINE, INK, bare);
    id.forEach((v, q) => { if (v && v < front && [1, -1, GW, -GW].some(d => id[q + d] > front && !bare[q + d])) px.px[q] = SLATE; });
    return { head, img: cleanup(px) };
  });
  const used = new Set([INK, 9, SLATE]);
  for (const { img } of lined) for (const v of img.px) if (v >= 0) used.add(v);
  const kept = [...used].sort((a, b) => a - b), ink = kept.indexOf(INK), eye = kept.indexOf(9);
  const frames = lined.map(({ img, head: [hx, hy] }, f) => {
    const out = cleanup(despeckle(inkInside(cleanup(remap(img, kept)), ink, kept.indexOf(SLATE)), kept)), px = out.px.slice();
    const set = (x: number, y: number, v: number) => { px[y * GW + x] = v; }, ex = hx + 7, ey = hy + 4;
    if (poses[f].face === 2) { set(ex - 1, ey + 1, ink); set(ex, ey + 1, ink); set(ex + 3, ey + 1, ink); }
    else { set(ex, ey, ink); set(ex, ey + 1, eye); set(ex + 3, ey, ink); set(ex + 3, ey + 1, ink); }
    return flipX({ ...out, px });
  });
  return { frames, kept, pal: kept.map(i => MASTER_RGB[i]), poses };
}

/** Half width of the shadow on the ground beneath her: it shrinks as she rises. */
export const shadowRx = (lift: number) => Math.max(5, 10 - lift);

let sheet: { canvas: HTMLCanvasElement; pal: typeof MASTER_RGB } | undefined;
/** Her canvas sheet, ANIM_LEN columns x G_ROWS rows of GW x GH, with a translucent ink shadow on the ground (darker than the units' contact shadow: the gap has to read); built once. */
export function gondulSheet() {
  if (sheet) return sheet;
  const { frames, pal, poses } = gondulFrames(), SW = GW * ANIM_LEN, out = new ImageData(SW, GH * G_ROWS.length), ink = MASTER_RGB[INK], cx = GW - GX - 0.5; // mirrored
  frames.forEach((img, f) => {
    const ox = (f % ANIM_LEN) * GW, oy = Math.floor(f / ANIM_LEN) * GH, rx = shadowRx(poses[f].lift);
    blit(img, pal, out.data, SW, ox, oy);
    for (let y = GROUND - 1; y <= GROUND + 1; y++) for (let x = 0; x < GW; x++) {
      const o = ((oy + y) * SW + ox + x) * 4;
      if (Math.abs(x + 0.5 - cx) <= rx - 2 * Math.abs(y - GROUND) && !out.data[o + 3]) { out.data.set(ink, o); out.data[o + 3] = 130; }
    }
  });
  const canvas = Object.assign(document.createElement('canvas'), { width: SW, height: out.height });
  canvas.getContext('2d')!.putImageData(out, 0, 0);
  return (sheet = { canvas, pal });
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
