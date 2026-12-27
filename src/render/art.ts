// Procedural character art, no image assets. Field sprites are small chibi pixel figures (~26 px tall, ~3 heads) PAINTED DIRECTLY on
// a 32x32 integer grid: hand-authored head/torso stamps plus pose-driven Bresenham limbs, weapons, capes and hair, each a material with a
// [light, base, shade] ramp from the master palette; then <= 10 colours per sheet, orphan cleanup, a 1 px ink silhouette with dark
// partner contours inside, and hand-placed pixel faces. A Look (palette, hair, headwear) is shared with the SVG portraits.
import { ClassId, hashStr, rng } from '../core/game';
import { DARK, INK, Ix, MASTER, MASTER_RGB, RGB, SKIN_F, WHITE, blit, cleanup, despeckle, flipX, hexRgb, limitPalette, nearest, outline, ramp, remap } from './pixel';
import { ANIM, ANIM_LEN, ANIM_ROWS, ATTACK_IMPACT, CX, EIN, EIO, ELIN, EOUT, FH, FOOT_X, FRAMES, FW, IDLE, Key, Pt, frames30, smooth, track } from './keys';
import { COMBO_MOVE, ComboMove, FOE_CLOTH, PAINTED_SPECS, foeCloth, paintedCombo, paintedCrush, paintedFrames, staticFrames } from './painted';

export * from './keys';

export type Team = 'ally' | 'enemy';
export type Head = 'bare' | 'band' | 'helm' | 'hood' | 'circlet' | 'tiara' | 'horns' | 'valkyrie'; // valkyrie: SVG portrait only (Gondul is never a unit; her field sprite is gondul.ts)

const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a: string, b: string, t: number) => {
  const x = hex(a), y = hex(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
};
/** [light, base, shade]: warm light, cool violet shade (anime cel convention). */
export const tones = (c: string) => [mix(c, '#fff4e4', 0.4), c, mix(c, '#2a2238', 0.42)];
export const OUT = '#2a2430';
const pick = <T,>(r: () => number, a: readonly T[]) => a[Math.floor(r() * a.length)];

export interface Look {
  fem: boolean; old: boolean; beard: boolean; scar: boolean; mood: number; // mood: + stern brows, - sorrowful
  skin: string; hair: string; eye: string; style: number; // hair style: 0 short, 1 long, 2 ponytail, 3 braid
  cloth: string; metal: string; trim: string; accent: string; head: Head;
}

const SKINS = ['#f0cfb8', '#f3dccb', '#e2b89c', '#d2a283', '#b98466'];
const HAIRS = ['#2e2630', '#5a3a2c', '#8e3a2c', '#c9a86a', '#d8cfbd', '#4a4660', '#6e5040'];
const EYES = ['#4f7fa8', '#5f8a4a', '#7a5a3a', '#6a6a8a', '#4fa6b8', '#8a6a9a'];
// per class: ally cloths, enemy cloths, headwear options
const CLASS_LOOK: Record<ClassId, [string[], string[], Head[]]> = {
  swordsman: [['#3c4f6e', '#4a5a72'], ['#3a2a32', '#4a2630'], ['bare', 'band']],
  knight: [['#455a7a', '#56607a'], ['#6e2430', '#3a2a32'], ['helm']],
  archer: [['#5f8a4a', '#4f7a5a'], ['#6e2430', '#5c4078'], ['circlet']], // never hooded: the hood + bow is the Reaver's
  mage: [['#3f6a86', '#4a5a72'], ['#4a2f55'], ['hood', 'circlet']], // ally teal/steel, foe plum
  priest: [['#f2efe8'], ['#6e2430'], ['tiara']],
  brute: [['#4a4a52'], ['#3a2f3a', '#4a2f55'], ['horns']],
  skirmisher: [['#4a5a4a'], ['#6e2430'], ['hood']],
  warlock: [['#2c4660'], ['#4a2f55', '#3a2440'], ['horns']],
  stalker: [['#2d2a33'], ['#2d2a33'], ['bare']],
};
/** Fixed looks for the named cast: the same person always looks the same, in sprite and portrait, on either side. */
const CAST: Record<string, Partial<Look>> = {
  Aldric: { fem: false, old: false, beard: false, scar: true, mood: 1, skin: '#f0cfb8', hair: '#a8b2c2', eye: '#5d8fb0', style: 0, cloth: '#3c4f6e', accent: '#8a6aae', head: 'bare' },
  Ylva: { fem: true, old: false, scar: false, mood: 0.4, skin: '#f3dccb', hair: '#c9a86a', eye: '#5f8a4a', style: 3, cloth: '#5f8a4a', head: 'circlet' },
  Orm: { fem: false, old: true, beard: true, scar: false, mood: -0.2, skin: '#e2b89c', hair: '#c8c4bc', eye: '#7a6a9a', style: 1, cloth: '#3f6a86', head: 'hood' },
  Hild: { fem: true, old: false, scar: false, mood: -0.6, skin: '#f3dccb', hair: '#9eacbc', eye: '#5b84b8', style: 1, cloth: '#f2efe8', head: 'tiara' },
  Bersi: { fem: false, old: false, beard: true, scar: true, mood: 0.8, skin: '#d2a283', hair: '#5a3a2c', eye: '#7a5a3a', style: 0, cloth: '#455a7a', head: 'helm' },
  Svala: { fem: true, old: false, scar: false, mood: 0.6, skin: '#f0cfb8', hair: '#2e2a3a', eye: '#4fa6b8', style: 2, cloth: '#3e4a78', head: 'circlet' },
  Hel: { fem: true, old: false, beard: false, scar: false, mood: 0.7, skin: '#ece6e2', hair: '#16141c', eye: '#7fe8f0', style: 1, cloth: '#1b1a24', metal: '#4a4458', trim: '#8a7fa8', accent: '#6fd6e0' },
  Gondul: { fem: true, old: false, beard: false, scar: false, mood: -0.4, skin: '#f6e6dc', hair: '#c3cde0', eye: '#d09a2c', style: 1, cloth: '#dfe4ee', metal: '#dde3ee', trim: '#d9bf7a', accent: '#a9bce6', head: 'valkyrie' }, // feeds the fallback SVG portrait only; her field sprite is a painted still (gondul.ts)
};

export function look(name: string, cls: ClassId, team: Team, seed = hashStr(name)): Look {
  const r = rng(seed ^ 0x5bd1e995), [ac, ec, heads] = CLASS_LOOK[cls], ally = team === 'ally';
  const fem = cls === 'warlock' || (cls !== 'brute' && r() < 0.45);
  const L: Look = {
    fem, old: r() < 0.12, beard: !fem && r() < 0.35, scar: r() < 0.25, mood: r() * 1.6 - 0.3,
    skin: cls === 'brute' ? '#8aa27a' : cls === 'warlock' ? '#e6d8dc' : pick(r, SKINS),
    hair: cls === 'warlock' ? pick(r, ['#16141c', '#2e2630', '#4a4660']) : pick(r, HAIRS), eye: cls === 'brute' ? '#d8ff8a' : cls === 'warlock' ? '#9cff6a' : pick(r, EYES),
    style: fem ? pick(r, [1, 2, 3]) : pick(r, [0, 0, 1, 2]),
    cloth: pick(r, ally ? ac : ec), metal: ally ? '#c9d0da' : cls === 'brute' ? '#7a6c64' : '#6e6878', trim: ally ? '#d8b25a' : '#a88a58',
    accent: ally ? '#4fa6b8' : '#b0303c', head: pick(r, heads),
    ...CAST[name],
    ...(!ally && CAST[name] && name !== 'Hel' ? { cloth: pick(r, ec), accent: '#b0303c', trim: '#a88a58' } : {}), // a cast member on the foe side wears foe colours
  };
  if (L.fem) L.beard = false; // after the cast merge: the random roll must not put a beard on Hild or Svala
  return L;
}

// ---------- the pixel painter: materials on an integer grid ----------

/** A material's [light, base, shade] as master palette indices. */
type Ramp = readonly [number, number, number];
// material slots (each sprite or prop fills its own ramps); SHINY ones get a 1 px light rim where nothing is above them
const INKM = 0, SKIN = 1, HAIR = 2, CLOTH = 3, METAL = 4, ACC = 5, TRIM = 6, WHT = 7, BONE = 8, LEATH = 9, UNDER = 10, GLOW = 11, EYE = 12;
const SHINY = new Set([HAIR, METAL, TRIM, WHT, CLOTH]); // top-left light: a 1 px rim of the light tone where nothing is above
const CH: Record<string, number> = { '0': INKM, s: SKIN, h: HAIR, c: CLOTH, m: METAL, a: ACC, t: TRIM, w: WHT, b: BONE, l: LEATH, u: UNDER, g: GLOW };

let W = 32, H = 32, mat = new Int8Array(0), tone = new Int8Array(0), ids = new Int16Array(0), pid = 0;
const bareIds = new Set<number>();
let OY = 0; // the painter's y offset: figures are laid out on rows 0-27 (soles) and painted 3 px lower, so horns and raised staffs keep a margin above
function begin(w: number, h: number, oy = 0) {
  W = w; H = h; OY = oy; pid = 0; bareIds.clear();
  mat = new Int8Array(w * h).fill(-1); tone = new Int8Array(w * h); ids = new Int16Array(w * h);
}
/** Paint one pixel: material m, tone 0 light / 1 base / 2 shade. */
function put(x: number, y: number, m: number, t = 1) {
  x = Math.round(x); y = Math.round(y) + OY;
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const p = y * W + x;
  mat[p] = m; tone[p] = t; ids[p] = pid;
}
/** A new part: later parts sit in front, and a part behind gets a dark contour where it meets one in front. Bare parts (strings, trails, sparks) get no ink at all. */
const part = (f: () => void, bare = false) => { pid++; if (bare) bareIds.add(pid); f(); };
/** Bresenham line between rounded endpoints. */
function seg(a: Pt, b: Pt, m: number, t = 1) {
  let [x0, y0] = a.map(Math.round), [x1, y1] = b.map(Math.round);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  for (let e = dx + dy; ;) {
    put(x0, y0, m, t);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * e;
    if (e2 >= dy) { e += dy; x0 += sx; }
    if (e2 <= dx) { e += dx; y0 += sy; }
  }
}
/** 2 px stroke in one tone (base, or shade for far limbs): two parallel lines, side by side (steep) or stacked (shallow). */
function thick(a: Pt, b: Pt, m: number, dark = false) {
  const steep = Math.abs(b[1] - a[1]) >= Math.abs(b[0] - a[0]), o: Pt = steep ? [1, 0] : [0, 1], t = dark ? 2 : 1;
  seg([a[0] + o[0], a[1] + o[1]], [b[0] + o[0], b[1] + o[1]], m, t);
  seg(a, b, m, t);
}
const at = (o: Pt, a: number, d: number): Pt => [o[0] + Math.cos(a) * d, o[1] + Math.sin(a) * d];
const ray = (o: Pt, a: number, d0: number, d1: number, m: number, t = 1) => seg(at(o, a, d0), at(o, a, d1), m, t);
/** Hand-authored pixels: '.' = skip, a material letter (upper case = base, lower case = shade), '0' = ink, '*' = metal light (an edge). */
function stamp(rows: readonly string[], x0: number, y0: number, flip = false) {
  rows.forEach((r, y) => {
    for (let i = 0; i < r.length; i++) {
      const ch = r[i], lc = ch.toLowerCase();
      if (ch !== '.') put(x0 + (flip ? r.length - 1 - i : i), y0 + y, ch === '*' ? METAL : CH[lc], ch === '*' ? 0 : ch === lc && ch !== '0' ? 2 : 1);
    }
  });
}
/** Scanline polygon fill; rows of 3+ px get their right 40% in shade. */
function poly(pts: Pt[], m: number) {
  const ys = pts.map(p => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    const xs: number[] = [], yc = y + 0.5;
    pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; if ((a[1] <= yc) !== (b[1] <= yc)) xs.push(a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); });
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const l = Math.round(xs[k]), r = Math.round(xs[k + 1]) - 1;
      for (let x = l; x <= r; x++) put(x, y, m, r - l >= 2 && x > l + (r - l) * 0.6 ? 2 : 1);
    }
  }
}
/** Turns everything painted so far by angle a (radians, + = clockwise on screen) about the point `o` (pixel corners), then shifts it by `t`.
 * Nearest-pixel resampling of materials, tones and part ids (exact for quarter turns), done before resolve so the outline and the light rim
 * are computed on the turned figure. */
function tilt(a: number, o: Pt, t: Pt, src = { m: mat.slice(), tn: tone.slice(), d: ids.slice() }) {
  const c = Math.cos(a), s = Math.sin(a), { m, tn, d } = src;
  mat.fill(-1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = x + 0.5 - o[0] - t[0], dy = y + 0.5 - o[1] - t[1], sx = Math.floor(o[0] + c * dx + s * dy), sy = Math.floor(o[1] - s * dx + c * dy);
    if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue;
    const p = y * W + x, q = sy * W + sx;
    mat[p] = m[q]; tone[p] = tn[q]; ids[p] = d[q];
  }
  return src;
}
/** Extent [left, right, bottom] of the painted pixels in `m` once moved by `xf` (unclipped: parts turned out of the frame count too). */
function extent(m: Int8Array, xf: (p: Pt) => Pt) {
  let x0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let p = 0; p < m.length; p++) if (m[p] >= 0) { const [x, y] = xf([p % W, (p / W) | 0]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return [x0, x1, y1];
}
/** Where pixel p lands under tilt(a, o, t). */
const tilted = (a: number, o: Pt, t: Pt) => (p: Pt): Pt => {
  const c = Math.cos(a), s = Math.sin(a), dx = p[0] + 0.5 - o[0], dy = p[1] + 0.5 - o[1];
  return [Math.floor(o[0] + c * dx - s * dy + t[0]), Math.floor(o[1] + s * dx + c * dy + t[1])];
};

/** Materials -> master indices (plus the light rim), part ids, and the bare mask. */
function resolve(ramps: readonly Ramp[]) {
  const n = W * H, px = new Int16Array(n).fill(-1), id = new Int32Array(n), bare = new Uint8Array(n);
  for (let p = 0; p < n; p++) {
    const m = mat[p];
    if (m < 0) continue;
    let t = tone[p];
    if (t === 1 && SHINY.has(m) && (p < W || mat[p - W] < 0 || (p % W > 0 && mat[p - 1] < 0 && ids[p - W] !== ids[p]))) t = 0;
    px[p] = ramps[m][t]; id[p] = ids[p]; bare[p] = bareIds.has(ids[p]) ? 1 : 0;
  }
  return { img: { w: W, h: H, px } as Ix, id, bare };
}

// ---------- field sprites: 32 x 32 chibi figures (~26 px tall, ~3 heads), facing right ----------


/** Figure pose, integer pixels. hand/off are absolute in the frame before lean and bob; feet are [shift, lift] from the stance. */
export interface Pose {
  bob: number; lean: number; nf: Pt; ff: Pt; // body drop (+ down), body shift (+ forward), near / far foot
  hand: Pt; off: Pt; wpn: number; // near hand, far hand, weapon angle (0 = forward, + = clockwise)
  sway: number; fx: number; draw: number; face: 0 | 1 | 2 | 3; // cape/hair drift, strike effect, bowstring pulled, calm/shout/pain/blink
  hd: number; // extra head drop (>= 0, the head sinks into the shoulders, never floats above them): lets the head lag the torso in the idle breath
  kneel: number; // knees pushed forward (px): bent legs for a body dropped by `bob`
  rot: number; fy: number; // the fall: 0 upright -> 1 lying on the back (a quarter turn about the soles, landing centred on the tile); fy: lift after it (px, - up)
}
const add = (a: Pt, dx: number, dy: number): Pt => [a[0] + dx, a[1] + dy];
const R = Math.round, RP = (p: Pt): Pt => [R(p[0]), R(p[1])];
/** Whole pixels (each part snaps on its own frame, so slow moves stagger into a wave) and 0.01 rad weapon angles (identical poses paint once). */
const snap = (p: Pose): Pose => ({
  bob: R(p.bob), lean: R(p.lean), nf: RP(p.nf), ff: RP(p.ff), hand: RP(p.hand), off: RP(p.off), wpn: R(p.wpn * 100) / 100,
  sway: R(p.sway), fx: p.fx, draw: p.draw, face: p.face, hd: Math.max(0, R(p.hd)), kneel: R(p.kneel), rot: R(p.rot * 1000) / 1000, fy: R(p.fy),
});
/** One breath over ANIM_LEN frames, every part one step behind the one before it (torso, head, hands, cape/hair, weapon tip), so the 1 px moves
 * (each part snaps to the pixel grid at a different moment) overlap into one soft wave. Frames 16-18 are the blink. */
const BREATH = Array.from({ length: ANIM_LEN }, (_, i) => {
  const p = i / ANIM_LEN, torso = R(smooth(p, 0));
  return { torso, head: R(smooth(p, 0.07)), hand: R(smooth(p, 0.13)) - torso, sway: R(2 * smooth(p, 0.22)), wpn: 0.05 * Math.sin(2 * Math.PI * (p - 0.15)), blink: i >= 16 && i <= 18 };
});
const robedC = (c: ClassId) => c === 'mage' || c === 'priest' || c === 'warlock';
const rangerC = (c: ClassId) => c === 'archer' || c === 'skirmisher';

/** The 180 poses of a humanoid class, ANIM_LEN per animation (see ANIM_ROWS): idle (a breath, a blink), walk (two steps, looping), attack (wind-up,
 * the blow on ATTACK_IMPACT, follow-through, back to idle frame 0), hit (recoil, stagger, back to idle frame 0), death (recoil, knees, a fall onto the
 * back, settle) and ko (lying, a slow shallow breath; its frame 0 is death's last). */
export function poses(cls: ClassId): Pose[] {
  const robed = robedC(cls), ranger = rangerC(cls), big = cls === 'brute', V = -Math.PI / 2;
  const B: Pose = {
    bob: 0, lean: 0, nf: [0, 0], ff: [0, 0],
    hand: cls === 'swordsman' ? [16, 18] : cls === 'knight' ? [20, 17] : robed ? [18, 20] : ranger ? [15, 18] : [18, 20],
    off: ranger ? [20, 16] : cls === 'knight' ? [16, 21] : [18, 19],
    wpn: cls === 'swordsman' ? 0.75 : cls === 'knight' ? V + 0.15 : robed ? -1.3 : big ? -1.2 : 0,
    sway: 0, fx: 0, draw: 0, face: 0, hd: 0, kneel: 0, rot: 0, fy: 0,
  };
  const P = (o: Partial<Pose>): Pose => snap({ ...B, ...o });
  const idle = BREATH.map(b => P({ bob: b.torso, hd: b.head, hand: add(B.hand, 0, b.hand), off: add(B.off, 0, b.hand), sway: b.sway, wpn: B.wpn + b.wpn, face: b.blink ? 3 : 0 }));
  const I0 = idle[0], STEPS = ['fx', 'draw', 'face'];
  /** Samples a keyed curve; the cape/hair (sway) trails `lag` frames behind the body. */
  const play = (keys: Key<Pose>[], lag = 2) => { const s = track(I0, keys, STEPS); return frames30(i => snap({ ...s(i), sway: s(i - lag).sway })); };

  // walk: two steps per loop. A planted foot slides back at the body's speed, the other swings forward on an arc (3 px stride, 2 px lift);
  // the body is lowest just after each contact, the head a beat behind it, the arms counter-swing, the cape and hair sway a beat late.
  const foot = (u: number): Pt => { u -= Math.floor(u); if (u < 0.5) return [3 - 12 * u, 0]; const v = 2 * u - 1; return [-3 + 6 * EIO(v), 2 * Math.sin(Math.PI * v)]; };
  const tor = (u: number) => 0.55 * Math.cos(4 * Math.PI * (u - 0.05)) - 0.45;
  const walk = frames30(i => {
    const u = i / ANIM_LEN, sw = Math.cos(2 * Math.PI * (u - 0.04)), bob = R(tor(u));
    return P({ nf: foot(u), ff: foot(u + 0.5), bob, hd: R(tor(u - 0.05)) - bob, hand: add(B.hand, -2 * sw, -0.6 * Math.abs(sw)), off: add(B.off, sw, 0),
      sway: 1 + 0.9 * Math.sin(4 * Math.PI * (u - 0.12)), wpn: B.wpn + (robed ? 0.08 : 0.05) * sw });
  });

  // attack: ease into the class's wind-up (0-8), an anticipation squash (9-10), the swing smear (11), the blow on ATTACK_IMPACT (12),
  // follow-through with the effect (13-14), then settle and step back into idle frame 0 (by 26-27, held to 29)
  const lunge = { nf: [3, 0] as Pt, ff: [-1, 0] as Pt }, back = { nf: [1, 1] as Pt, ff: [0, 0] as Pt };
  const hold = (k: Partial<Pose>, f: number, o: Partial<Pose> = {}): Key<Pose> => [f, { ...k, ...o }];
  const atk: Key<Pose>[] = (() => {
    if (cls === 'swordsman') { // low-guard slash: blade drawn back low behind the body, then a rising cut that ends forward
      const hit: Partial<Pose> = { hand: [19, 16], wpn: 0.3, lean: 2, ...lunge, fx: 1, face: 1 }, f14: Partial<Pose> = { hand: [18, 18], wpn: 0.9, lean: 2, bob: 1, ...lunge, fx: 1, face: 1 };
      return [[0, {}], [3, { hand: [14, 18], wpn: 1.3, face: 1 }], [8, { hand: [10, 16], wpn: 2.6, lean: -1, face: 1 }], [10, { hand: [10, 17], wpn: 2.75, lean: -1, bob: 1, nf: [1, 0], face: 1 }],
        [11, { hand: [16, 14], wpn: -0.5, lean: 1, nf: [2, 1], fx: 1, face: 1 }, ELIN], [12, hit, ELIN], [13, { ...hit, hand: [19, 17], wpn: 0.55 }], [14, f14], hold(f14, 15, { fx: 0 }),
        [19, { hand: [18, 18], wpn: 0.95, lean: 1, bob: 1, ...lunge, face: 1 }], [23, { hand: [17, 18], wpn: 0.9, ...back }], [26, {}], [29, {}]];
    }
    if (cls === 'knight') { // spear thrust: lower the spear, coil back behind the shield, drive forward with the white flash
      const hit: Partial<Pose> = { hand: [15, 17], wpn: -0.04, lean: 1, ...lunge, off: [17, 21], fx: 1, face: 1 };
      return [[0, {}], [4, { hand: [18, 17], wpn: -0.9, face: 1 }], [8, { hand: [14, 17], wpn: -0.12, lean: -1, off: [15, 21], face: 1 }],
        [10, { hand: [13, 17], wpn: -0.14, lean: -2, bob: 1, off: [14, 21], nf: [1, 0], face: 1 }], [11, { hand: [14, 17], wpn: -0.08, off: [16, 21], nf: [2, 1], fx: 1, face: 1 }, ELIN],
        [12, hit, ELIN], hold(hit, 14), hold(hit, 15, { fx: 0 }), [18, { hand: [15, 18], wpn: -0.3, lean: 1, ...lunge, off: [17, 21], face: 1 }],
        [23, { hand: [18, 18], wpn: -0.9, ...back }], [26, {}], [29, {}]];
    }
    if (ranger) { // raise the bow, nock, a slow heavy draw, hold, loose: the hand flies back, the arrow streaks out; lower the bow
      const drawn: Partial<Pose> = { off: [21, 16], hand: [14, 16], draw: 1, lean: -1, face: 1 }, loose: Partial<Pose> = { off: [21, 16], hand: [13, 15], fx: 1, lean: -1, face: 1 };
      return [[0, {}], [4, { off: [21, 16], hand: [17, 17], face: 1 }], [6, { off: [21, 16], hand: [19, 16], draw: 1, face: 1 }], [10, drawn], hold(drawn, 11, { hand: [13, 16] }),
        [12, loose, ELIN], [14, loose], [15, { ...loose, fx: 0 }], [19, { off: [21, 17], hand: [13, 16], face: 1 }], [26, {}], [29, {}]];
    }
    if (robed) { // staff raised high (on tiptoe), then thrust forward: the burst at the head
      const hit: Partial<Pose> = { hand: [17, 19], wpn: -1.15, lean: 1, fx: 1, face: 1 };
      return [[0, {}], [4, { hand: [19, 19], wpn: -1.4, face: 1 }], [8, { hand: [20, 17], wpn: -1.5, face: 1 }], [10, { hand: [21, 17], wpn: -1.55, bob: -1, face: 1 }],
        [11, { hand: [19, 18], wpn: -1.3, lean: 1, fx: 1, face: 1 }, ELIN], [12, hit, ELIN], hold(hit, 14), hold(hit, 15, { fx: 0 }), [20, { hand: [18, 19], wpn: -1.2, lean: 1, face: 1 }], [26, {}], [29, {}]];
    }
    // draugr (and the hound's unused humanoid set): the axe hauled up overhead, then chopped down through a wide trail
    const hit: Partial<Pose> = { hand: [17, 16], wpn: 0.8, lean: 2, bob: 1, ...lunge, fx: 1, face: 1 };
    return [[0, {}], [4, { hand: [17, 17], wpn: -1.6, face: 1 }], [8, { hand: [13, 11], wpn: -2.3, lean: -1, face: 1 }], [10, { hand: [12, 10], wpn: -2.45, lean: -1, nf: [1, 0], face: 1 }],
      [11, { hand: [16, 12], wpn: -0.6, lean: 1, nf: [2, 1], fx: 1, face: 1 }, ELIN], [12, hit, ELIN], [13, { ...hit, hand: [18, 17], wpn: 1.0 }], [14, { ...hit, hand: [18, 16], wpn: 1.1, lean: 1 }],
      [15, { ...hit, hand: [18, 16], wpn: 1.1, lean: 1, fx: 0 }], [19, { hand: [18, 16], wpn: 1.15, lean: 1, bob: 1, ...lunge, face: 1 }], [23, { hand: [18, 17], wpn: -0.5, ...back }], [27, {}], [29, {}]];
  })();

  // hit: full recoil on frame 0, deepest on 2-5 (eyes shut), a stagger step back, eyes open on 13-15, back to idle frame 0
  const hit0: Partial<Pose> = { lean: -2, bob: 1, hand: add(B.hand, -1, -1), off: add(B.off, -1, -1), wpn: B.wpn - 0.3, face: 2, sway: 2, nf: [-1, 0], ff: [1, 0] };
  const hit3: Partial<Pose> = { ...hit0, bob: 2, hd: 1, hand: add(B.hand, -2, -1), off: add(B.off, -2, -1), wpn: B.wpn - 0.4 };
  const hurt = play([[0, hit0], [3, hit3, EOUT], [5, hit3], [9, { lean: -1, bob: 1, hand: add(B.hand, -1, 0), off: add(B.off, -1, 0), wpn: B.wpn - 0.2, face: 2, nf: [-2, 1], ff: [1, 0], sway: 1 }],
    [12, { lean: -1, hand: add(B.hand, -1, 0), off: add(B.off, -1, 0), wpn: B.wpn - 0.1, face: 2, nf: [-2, 0], ff: [1, 0], sway: 1 }], [14, { nf: [-2, 0], face: 3 }], [16, { nf: [-1, 1] }], [20, {}], [27, {}], [29, {}]]);

  // death: the hit recoil (0-5), a stagger forward, the knees give (6-14: weapon drooping or leant on), the fall onto the back (15-22, accelerating),
  // a 1 px bounce (23), settle (24-29) into the ko pose. Arms and weapon lie along the body; the cape/hair are lifted by the fall.
  const droop: Partial<Pose> = cls === 'swordsman' ? { hand: [16, 15], wpn: 1.2 } : cls === 'knight' ? { hand: [19, 17], wpn: -0.9, off: [15, 19] } : ranger ? { hand: [14, 19], off: [18, 15] }
    : robed ? { hand: [17, 17], wpn: -1.35 } : { hand: [18, 18], wpn: -1.0 };
  const flat: Partial<Pose> = { rot: 1, face: 3, sway: -2, kneel: 2, ...(cls === 'swordsman' ? { hand: [17, 16], wpn: 1.5 } : cls === 'knight' ? { hand: [17, 20], wpn: -1.57, off: [17, 21] } : ranger ? { hand: [16, 20], off: [18, 19] }
    : robed ? { hand: [17, 19], wpn: -1.57 } : { hand: [17, 19], wpn: -1.57 }) };
  const knees: Partial<Pose> = { lean: 1, bob: 4, kneel: 3, hd: 1, ...droop, face: 2, nf: [1, 0], ff: [1, 0], sway: -1 };
  const death = play([[0, hit0], [3, hit3, EOUT], [5, hit3], [8, { lean: 0, bob: 1, hand: add(B.hand, -1, 0), off: add(B.off, -1, 1), wpn: (B.wpn + (droop.wpn ?? B.wpn)) / 2, face: 2, nf: [1, 1], ff: [1, 0], sway: 1 }],
    [11, { ...knees, bob: 3, kneel: 2 }], [14, knees], [15, { ...knees, rot: 0.02 }], [22, { ...flat, face: 2, sway: -3, kneel: 3 }, EIN], [23, { ...flat, face: 2, fy: -1, sway: -3, kneel: 3 }, ELIN], [24, flat], [29, flat]], 1);

  // ko: lying still; the chest rises 1 px on a slow breath, the near hand and the hair / cape follow it a beat later
  const KO = P(flat), ko = frames30(i => { const u = i / ANIM_LEN; return P({ ...KO, lean: R(smooth(u, 0) * 1.2 - 0.1), hand: add(KO.hand, R(smooth(u, 0.12) - 0.1), 0), sway: KO.sway + R(smooth(u, 0.25) * 0.9) }); });
  return [...idle, ...walk, ...play(atk), ...hurt, ...death, ...ko];
}

export interface HoundPose { bob: number; lean: number; swing: number; head: Pt; jaw: number; tail: number; lie: number; shut: number } // lie: legs folded flat (0-1); shut: eye closed
/** Hel-hound, same rows as the humanoids: idle (breathing, a tail wag), trot, crouch-lunge-bite, hit, collapse flat, and the still ko. */
export function houndPoses(): HoundPose[] {
  const base: HoundPose = { bob: 0, lean: 0, swing: 0, head: [0, 0], jaw: 0, tail: 0, lie: 0, shut: 0 };
  const P = (o: Partial<HoundPose>): HoundPose => { const p = { ...base, ...o }; return { ...p, bob: R(p.bob), lean: R(p.lean), swing: R(p.swing), head: RP(p.head), tail: R(p.tail), lie: R(p.lie * 4) / 4 }; };
  const idle = BREATH.map((b, i) => P({ bob: b.torso, head: [0, b.head], tail: 1.2 * Math.sin((4 * Math.PI * i) / ANIM_LEN) })), I0 = idle[0];
  const play = (keys: Key<HoundPose>[]) => { const s = track(I0, keys, ['jaw', 'shut']); return frames30(i => P({ ...s(i), tail: s(i - 2).tail })); };
  const trot = frames30(i => { const u = i / ANIM_LEN, s = Math.sin(4 * Math.PI * u), b = -(1 - Math.abs(s)) * 0.8;
    return P({ swing: Math.max(-2, Math.min(2, 2.4 * s)), bob: b, head: [0, R(-(1 - Math.abs(Math.sin(4 * Math.PI * (u - 0.03)))) * 0.8) - R(b)], tail: -0.6 + 0.9 * Math.sin(4 * Math.PI * (u - 0.1)) }); });
  const bite = play([[0, {}], [6, { lean: -1, bob: 1, head: [-1, -1], tail: -1 }], [10, { lean: -1, bob: 2, head: [-1, 0], tail: -2 }], [11, { lean: 1, head: [1, 0], jaw: 1 }, ELIN],
    [12, { lean: 2, head: [2, 1], jaw: 1 }, ELIN], [14, { lean: 2, head: [2, 2] }], [16, { lean: 2, head: [2, 1] }], [20, { lean: 1, head: [1, 0] }], [26, {}], [29, {}]]);
  const h0: Partial<HoundPose> = { lean: -1, bob: 1, head: [-1, -2], tail: -2, shut: 1 }, h3: Partial<HoundPose> = { ...h0, bob: 2, head: [-1, -1] };
  const hurt = play([[0, h0], [3, h3, EOUT], [5, h3], [9, { bob: 1, head: [0, -1], tail: -1, shut: 1 }], [13, { shut: 1 }], [14, {}], [29, {}]]);
  const down: Partial<HoundPose> = { bob: 5, head: [2, 1], lie: 1, tail: 1, shut: 1 }; // lying flat, chin up on the forepaws
  const death = play([[0, h0], [3, h3, EOUT], [5, h3], [9, { bob: 2, head: [0, 1], tail: -1, lie: 0.25, shut: 1 }], [14, { bob: 4, head: [1, 2], lie: 0.75, tail: 0, shut: 1 }],
    [19, down, EIN], [20, { ...down, bob: 4, head: [2, 2] }, ELIN], [22, down], [29, down]]);
  const ko = frames30(i => { const u = i / ANIM_LEN, br = R(smooth(u, 0) * 1.2 - 0.1); return P({ ...down, bob: 5 - br, head: [2, 1 + br], tail: 1 - R(smooth(u, 0.15) * 0.9) }); });
  return [...idle, ...trot, ...bite, ...hurt, ...death, ...ko];
}

// Head box 12 wide (the figure faces right; the face is the right half), rows from the head's top row hy; hair and helms start at hy - 1.
// Layout of a standing figure: head rows 2-11 (with the outline 1-11), torso 12-19, hips 20, boots 27-28: ~29 px, head ~0.37 of it.
const FACE = [
  '............',
  '...SSSSSS...',
  '..SSSSSSSSS.',
  '..SSSSSSSSSS',
  '..SSSSSSSSSS',
  '..SSSSSSSSSS',
  '...sSSSSSSS.',
  '....sSSSSS..',
  '.....ssss...',
];
const CAP = [ // spiky anime cap swept back (2 px spike clusters, a tapered back point), fringe ending just above the eyes
  '.HH..HH.....',
  '.HHHHHHHHH..',
  'HHHHHHHHHHH.',
  '.HHHHHHHHHHH',
  'HHHHHHhHhHhh',
  'HHHHh...h...',
  'HHHh........',
  'HHh.........',
  'Hh..........',
];
const HELM = [
  '....MMMM....',
  '..MMMMMMMM..',
  '.MMMMMMMMMm.',
  'MMMMMMMMMMMm',
  'MMMMTTTTTTTt',
  'MMMMm.......',
  'mMMm........',
  '.mm.........',
];
const WING = ['WW......', '.WWW....', '..WWWW..', 'WW..WWW.', '.WWW.WWw', '...WWWw.']; // two swept feathers
const HOOD = [
  '....CCCC....',
  '..CCCCCCCC..',
  '.CCCCCCCCCC.',
  'CCCCCCCCCCCc',
  'CCCCCHHhHHc.',
  'CCCCc....c..',
  'CCCc........',
  'cCCc........',
  '.ccc........',
];
const TORSO: Record<string, string[]> = {
  light: ['CMMMMmC', 'CMMMMmc', 'CMMMMmc', 'CCMMmcc', '.LLTLl.', '.CCCCc.', '.CCCCc.', '.CcCCc.'],
  plate: ['MMMMMMm', 'MMMMMmm', 'MMMMMmm', 'MMMMMmm', '.LLTLl.', '.CCCCc.', '.CCCCc.', '.CcCCc.'],
  leather: ['CLCCCCc', 'CCLCCcc', 'CCCLCcc', 'CCCCLcc', '.LLLLl.', '.CCCCc.', '.CCCCc.', '.CcCcc.'],
  robe: ['CCCCCCc', 'CCCTCcc', 'CCCTCcc', 'CCCTCcc', '.TTTTt.', '.CCTCc.', '.CCTCc.', 'CCCTCcc'],
  brute: ['UUUUUUUUUUu', 'MMMMMMMMMmm', 'MMLMMMMMMmm', 'MMMLMMMMmmm', '.MMMLMMMmm.', '.LLLLTLLLl.', '.UUUUUUUUu.', '.UUUUuUUUu.'], // flat plate, one strap
};
const PAULDRON = ['.MMm', 'MMMm', 'Mmm.'];
const SPIKES = ['.B.B.', 'MMMMm', 'MMMMm', '.mmm.']; // draugr bone-spiked pauldron
const SHIELD = ['*MMMMm', '*MTTMm', '*TTTTm', '*MTTMm', '*MTTMm', '.MMMm.', '..mm..']; // 6x7 steel kite shield with a gold cross, held low in front; light rim on the lit (left) edge
const AXE = ['...**', '..M**', 'MMM**', 'MMm**', '..m**', '...**']; // bearded blade, shaft on the left: a bright 2 px bit ('*' = metal light) on a darker cheek

/** Paints one humanoid frame; returns the head box origin (for the face). */
function figure(cls: ClassId, L: Look, P: Pose): Pt {
  const robed = robedC(cls), ranger = rangerC(cls), big = cls === 'brute', plated = cls === 'knight' || big;
  const bx = CX + P.lean, by = P.bob, hx = bx - 6 + (big ? 1 : 0), hy = 3 + by + P.hd + (big ? 1 : 0);
  const sh: Pt = [bx - 2, 13 + by], sh2: Pt = [bx + 2, 13 + by];
  const hand: Pt = [P.hand[0] + P.lean, P.hand[1] + by], off: Pt = [P.off[0] + P.lean, P.off[1] + by];
  const hair = L.head !== 'hood' && L.head !== 'helm' && !big;

  // ---- back layer: cape or cloak, scarf tail, long hair, quiver, veil, far arm
  if (cls === 'knight' || big || cls === 'skirmisher') part(() => {
    const top = 13 + by, bot = cls === 'knight' ? 26 : cls === 'skirmisher' ? 22 : 25, m = cls === 'knight' ? ACC : big ? UNDER : CLOTH;
    for (let y = top; y <= bot; y++) {
      const t = (y - top) / (bot - top), x0 = Math.round(bx - 3 - (big ? 2 : 0) - t * (big ? 3 : 3) - P.sway * t);
      for (let x = x0; x <= bx + 1; x++) put(x, y, m, y === bot || (x === x0 + 2 && t > 0.3) ? 2 : 1);
    }
  });
  if (cls === 'swordsman') part(() => { thick([bx - 3, 13 + by], [bx - 6 - P.sway, 19 + by], ACC, true); put(bx - 6 - P.sway, 20 + by, ACC, 2); }); // scarf tail
  if (hair && L.style === 1) part(() => {
    for (let y = hy + 4; y <= 18 + by; y++) for (let x = hx; x <= hx + 3; x++) put(x - Math.round((P.sway * (y - hy - 4)) / 12), y, HAIR, x === hx + 3 ? 2 : 1);
  });
  if (hair && L.style === 2) part(() => { thick([hx + 1, hy + 1], [hx - 2 - P.sway, hy + 8], HAIR); put(hx - 2 - P.sway, hy + 9, HAIR, 2); });
  if (hair && L.style === 3) part(() => {
    for (let i = 0; i < 5; i++) { const x = hx + 2 - (i & 1) - Math.round((P.sway * i) / 5), y = hy + 7 + i * 2; put(x, y, HAIR); put(x + 1, y, HAIR, 2); put(x, y + 1, HAIR, 2); }
  });
  if (ranger) part(() => { thick([bx - 4, 12 + by], [bx - 2, 19 + by], LEATH); put(bx - 5, 11 + by, WHT); put(bx - 4, 10 + by, ACC); put(bx - 3, 11 + by, WHT); });
  if (cls === 'warlock') part(() => {
    for (let y = hy + 3; y <= 21 + by; y++) { const t = (y - hy - 3) / 16, x0 = Math.round(hx + 1 - t * 3 - P.sway * t); for (let x = x0; x <= x0 + 2; x++) put(x, y, UNDER, x === x0 ? 1 : 2); }
  });
  part(() => { thick(sh2, off, plated ? METAL : CLOTH, true); put(off[0], off[1], plated ? LEATH : SKIN, 2); });

  // ---- legs (2 px, the draugr's 3 px, boots) or the robe with boot tips peeking out
  if (!robed) for (const [hip, f, far] of [[[bx + (big ? 2 : 1), 20 + by], [CX + (big ? 2 : 1) + P.ff[0], 27 - P.ff[1]], true], [[bx - (big ? 3 : 2), 20 + by], [CX - (big ? 3 : 2) + P.nf[0], 27 - P.nf[1]], false]] as [Pt, Pt, boolean][]) part(() => {
    const ank: Pt = [f[0], f[1] - 2], knee: Pt = [(hip[0] + ank[0]) / 2 + P.kneel, (hip[1] + ank[1]) / 2]; // bent: the knee pushed forward
    if (P.kneel) { thick(hip, knee, UNDER, far); thick(knee, ank, UNDER, far); } else thick(hip, ank, UNDER, far);
    if (big) { if (P.kneel) { seg(add(hip, 2, 0), add(knee, 2, 0), UNDER, 2); seg(add(knee, 2, 0), add(ank, 2, 0), UNDER, 2); } else seg([hip[0] + 2, hip[1]], [f[0] + 2, f[1] - 2], UNDER, 2); }
    const bm = plated ? METAL : LEATH, t0 = far ? 2 : 1;
    for (let x = f[0]; x <= f[0] + (big ? 3 : 2); x++) { put(x, f[1], bm, x === f[0] ? t0 : 2); if (x < f[0] + (big ? 3 : 2)) put(x, f[1] - 1, bm, x === f[0] ? t0 : 2); }
  });
  else {
    part(() => { for (const [x, lift] of [[CX + 1 + P.ff[0], P.ff[1]], [CX - 2 + P.nf[0], P.nf[1]]]) { put(x, 27 - lift, LEATH, 2); put(x + 1, 27 - lift, LEATH, 2); } });
    part(() => {
      for (let y = 20 + by; y <= 26; y++) {
        const t = (y - 20 - by) / Math.max(1, 6 - by), s = Math.round(-P.sway * t * 0.5), flare = y > 24 ? Math.sign(P.nf[0]) : 0; // the stepping leg pushes the hem
        const x0 = bx - 3 - Math.round(t * 2) + s + Math.min(0, flare), x1 = bx + 3 + Math.round(t * 1.5) + s + Math.max(0, flare);
        for (let x = x0; x <= x1; x++) put(x, y, y === 26 ? TRIM : CLOTH, x >= x1 - 1 || (x === bx + s && y > 21) ? 2 : 1);
      }
    });
  }

  // ---- torso, head
  part(() => stamp(TORSO[big ? 'brute' : robed ? 'robe' : ranger ? 'leather' : cls === 'knight' ? 'plate' : 'light'], bx - (big ? 5 : 3), 12 + by));
  part(() => stamp(FACE, hx, hy));
  if (hair) part(() => {
    stamp(CAP, hx, hy - 1);
    if (L.fem) for (let y = hy + 4; y <= hy + 7; y++) put(hx + 4, y, HAIR, y > hy + 5 ? 2 : 1); // side lock
  });
  if (L.beard && !big) part(() => stamp(['H.....', 'HH..HH', '.HHHH.', '..hh..'], hx + 4, hy + 6));
  headwear(cls, L, hx, hy, P.sway);

  // ---- far-hand gear in front of the body: shield or bow
  if (cls === 'knight') part(() => stamp(SHIELD, off[0] - 2, off[1] - 3));
  if (ranger) bow(off, cls === 'archer', P.draw ? hand : null, P.fx > 0);

  // ---- near arm, pauldron, weapon, fist, scarf wrap
  part(() => { thick(sh, hand, plated ? METAL : CLOTH); if (big) seg([sh[0], sh[1] + 1], [hand[0], hand[1] + 1], METAL, 2); });
  if (cls === 'swordsman' || cls === 'knight') part(() => stamp(PAULDRON, bx - 5, 12 + by));
  if (big) part(() => stamp(SPIKES, bx - 7, 11 + by));
  weapon(cls, P, hand, sh);
  part(() => {
    const m = robed ? SKIN : plated || cls === 'swordsman' ? LEATH : SKIN;
    put(hand[0], hand[1], m); put(hand[0] + 1, hand[1], m, 2);
    if (!robed) { put(hand[0], hand[1] + 1, m, 2); put(hand[0] + 1, hand[1] + 1, m, 2); }
  });
  if (cls === 'swordsman') part(() => { for (let x = bx - 3; x <= bx + 2; x++) { put(x, 12 + by, ACC, x > bx + 1 ? 2 : 1); put(x, 13 + by, ACC, x > bx ? 2 : 1); } });
  return [hx, hy];
}

function headwear(cls: ClassId, L: Look, hx: number, hy: number, sway: number) {
  switch (L.head) {
    case 'helm':
      part(() => stamp(HELM, hx, hy - 1));
      part(() => stamp(WING, hx - 4, hy - 2));
      break;
    case 'hood':
      part(() => {
        stamp(HOOD, hx, hy - 1);
        if (cls === 'skirmisher') { put(hx + 3, hy - 2, CLOTH); put(hx + 2, hy - 3, CLOTH); } // pointed reaver hood
      });
      if (cls === 'skirmisher') part(() => stamp(['UUUUu', '.UUu.'], hx + 6, hy + 6)); // face mask
      break;
    case 'circlet':
      part(() => { seg([hx + 4, hy + 2], [hx + 11, hy + 2], ACC); put(hx + 9, hy + 2, TRIM); }); // accent band: a gold one vanished into blond hair
      if (cls === 'archer' || L.fem) part(() => seg([hx + 2, hy + 1], [hx - 1, hy - 2], ACC));
      break;
    case 'tiara':
      part(() => { seg([hx + 3, hy + 2], [hx + 11, hy + 2], TRIM); put(hx + 9, hy + 2, ACC); });
      part(() => { stamp(['W...', 'WW..', '.WWw'], hx - 2, hy); stamp(['..W', '.Ww'], hx + 10, hy + 1); }); // winged tiara: a small swept wing each side
      break;
    case 'band':
      part(() => { seg([hx + 1, hy + 2], [hx + 11, hy + 2], ACC); seg([hx, hy + 2], [hx - 3 - sway, hy + 5], ACC, 2); });
      break;
    case 'horns':
      if (cls === 'brute') part(() => stamp(HELM.map(r => r.replace(/T/g, 'M').replace('t', 'm')), hx, hy - 1));
      part(() => {
        stamp(['B...', 'B...', 'BB..', '.BBB'], hx - 1, hy - 3); stamp(['...B', '...B', '..BB', 'BBB.'], hx + 8, hy - 3);
      });
      break;
  }
}

function bow(o: Pt, long: boolean, nock: Pt | null, loose: boolean) {
  const n = long ? 7 : 5, top: Pt = [o[0] - 1 + (long ? 0 : 1), o[1] - n], bot: Pt = [top[0], o[1] + n];
  part(() => { const s = nock ?? top; seg(top, s, WHT, 2); seg(s, bot, WHT, 2); }, true); // string: no ink
  part(() => {
    for (let t = -n; t <= n; t++) put(o[0] - 1 + Math.round(1.6 * (1 - (t / n) ** 2)) + (!long && Math.abs(t) === n ? 1 : 0), o[1] + t, LEATH, t > 0 ? 2 : 1);
    if (nock) { seg(nock, [o[0] + 2, nock[1]], LEATH); put(o[0] + 3, nock[1], METAL); }
  });
  if (loose) part(() => { seg([o[0] + 3, o[1]], [o[0] + 8, o[1]], WHT, 2); put(o[0] + 9, o[1], METAL); }, true);
}

/** A continuous 1 px swing trail around c (radius r, angles a0 -> a1), no ink. */
const trail = (c: Pt, r: number, a0: number, a1: number) => part(() => { for (let k = 0; k < 8; k++) seg(at(c, a0 + ((a1 - a0) * k) / 8, r), at(c, a0 + ((a1 - a0) * (k + 1)) / 8, r), METAL, k > 1 && k < 6 ? 0 : 1); }, true);
/** A 2 px wide straight shaft from d0 to d1 along the weapon angle (one tone, no stair checkers). */
const shaft = (h: Pt, a: number, d0: number, d1: number, m: number) => { const o: Pt = Math.abs(Math.sin(a)) > 0.7 ? [1, 0] : [0, 1]; ray(add(h, o[0], o[1]), a, d0, d1, m); ray(h, a, d0, d1, m); };

function weapon(cls: ClassId, P: Pose, hand: Pt, sh: Pt) {
  const a = P.wpn, perp = a + Math.PI / 2;
  if (cls === 'swordsman') {
    if (P.fx) trail(sh, 11, -0.9, 0.5);
    part(() => {
      ray(hand, a, -2, -1, LEATH);
      shaft(hand, a, 2, 9, METAL);
      seg(at(at(hand, a, 1), perp, -1.4), at(at(hand, a, 1), perp, 1.4), METAL, 2);
    });
  } else if (cls === 'knight') {
    if (P.fx) part(() => { for (const s of [-3, 3]) ray(at(hand, perp, s), a, 2, 6, WHT, 2); }, true);
    part(() => shaft(hand, a, -7, 10, METAL)); // steel shaft: a brown one vanished into Bersi's beard and the cape
    part(() => { // leaf blade, 2 px wide, 4 long, with a team pennant below it
      shaft(hand, a, 11, 13, METAL); ray(hand, a, 14, 14, METAL, 0);
      const p = at(hand, a, 9);
      put(...at(p, perp, 2), ACC); put(...at(p, perp, 3), ACC, 2); put(...at(at(hand, a, 8), perp, 2), ACC, 2);
    });
  } else if (robedC(cls)) {
    const g = at(hand, a, 16);
    part(() => {
      shaft(hand, a, -5, 15, cls === 'priest' ? TRIM : cls === 'warlock' ? UNDER : LEATH);
      if (cls === 'priest') { // sun ring with little wings
        for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) put(g[0] + dx, g[1] + dy, TRIM, dy > 0 ? 2 : 1);
        put(g[0] - 2, g[1] - 1, WHT); put(g[0] - 3, g[1] - 2, WHT); put(g[0] + 2, g[1] - 1, WHT); put(g[0] + 3, g[1] - 2, WHT);
      } else if (cls === 'warlock') { put(...at(g, a, 1), UNDER); put(...at(at(g, a, 1), perp, 1), UNDER); put(...at(at(g, a, 0.5), perp, 2), UNDER, 2); }
      else { put(g[0] - 1, g[1], TRIM); put(g[0] + 2, g[1], TRIM, 2); }
    });
    const c: Pt = cls === 'warlock' ? at(at(g, a, 0.5), perp, 2.6) : cls === 'priest' ? g : at(g, a, 1.5);
    part(() => {
      if (cls === 'priest') put(c[0], c[1], GLOW);
      else { put(c[0], c[1], GLOW); put(c[0] + 1, c[1], GLOW, 2); put(c[0], c[1] + 1, GLOW, 2); put(c[0] + 1, c[1] + 1, GLOW, 2); }
    });
    if (P.fx) part(() => { for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) seg([c[0] + dx * 2, c[1] + dy * 2], [c[0] + dx * 3, c[1] + dy * 3], GLOW); }, true);
  } else if (cls === 'brute') {
    if (P.fx) trail(sh, 12, -1.5, 0.6);
    part(() => shaft(hand, a, -3, 10, LEATH));
    part(() => {
      const c = at(hand, a, 8), x = Math.round(c[0]), y = Math.round(c[1]);
      if (Math.abs(Math.sin(a)) > 0.6) { const flip = Math.cos(a) < -0.1; stamp(AXE, flip ? x - 4 : x + 1, y - 3, flip); } // blade beside an upright shaft
      else stamp(AXE[0].split('').map((_, i) => AXE.map(r => r[i]).join('')), x - 3, y + 1); // transposed: blade below a level shaft
    });
  }
}

/** Hel-hound: a lean black wolf stalking head-low, hackles up, ember eyes. Returns where the eye goes. */
function hound(P: HoundPose): Pt {
  const lx = P.lean, by = P.bob, hd: Pt = [21 + lx + P.head[0], 13 + by + P.head[1]];
  // a leg is hip -> joint -> paw: hind legs bend back at the hock, forelegs reach forward (no table-leg posts)
  const leg = (top: Pt, foot: Pt, far: boolean, hind = false) => {
    if (P.lie) { foot = [foot[0] + ((hind ? -5 : 5) - (foot[0] - top[0])) * P.lie, foot[1]]; top = [top[0], top[1] - P.lie]; } // lying: the legs fold out flat along the ground
    const j: Pt = [(top[0] + foot[0]) / 2 + (hind ? -2 : 1) * (1 - P.lie), (top[1] + foot[1]) / 2];
    thick(top, j, HAIR, far); seg(j, [foot[0], foot[1] - 1], HAIR, far ? 2 : 1); put(foot[0], foot[1], HAIR, 2); put(foot[0] + 1, foot[1], HAIR, 2);
  };
  part(() => thick([6 + lx, 18 + by], [2 + lx, 21 + by - P.tail], HAIR)); // tail, carried low
  part(() => { leg([9 + lx, 20 + by], [9 - P.swing, 27], true, true); leg([19 + lx, 21 + by], [20 + P.swing, 27], true); });
  part(() => {
    for (let y = 16; y <= 22; y++) {
      const hw = Math.round(8.4 * Math.sqrt(Math.max(0, 1 - ((y - 19) / 3.6) ** 2)));
      for (let x = 13 - hw; x <= 13 + hw; x++) put(x + lx, y + by, HAIR, y >= 21 ? 2 : 1);
    }
    for (let x = 11; x <= 19; x += 2) put(x + lx, 15 + by, HAIR, 2); // hackles
    put(14 + lx, 14 + by, HAIR, 2); put(17 + lx, 14 + by, HAIR, 2);
  });
  part(() => { leg([7 + lx, 20 + by], [7 + P.swing, 27], false, true); leg([17 + lx, 21 + by], [17 - P.swing, 27], false); });
  part(() => {
    stamp(['..h.....', '.hH.....', 'HHHHH...', 'HHHHHHH.', 'HHHHHHH0'], hd[0] - 1, hd[1]);
    stamp(P.jaw ? ['..g.gg..', '.hhhh...'] : ['.hhhh...'], hd[0] - 1, hd[1] + 5);
  });
  return [hd[0] + 2, hd[1] + 2];
}

/** The ink is for the silhouette only: an ink pixel with no transparent 4-neighbour (a contour the palette cap snapped to ink) takes `alt`. */
function inkInside(img: Ix, ink: number, alt: number): Ix {
  const { w, h } = img, px = img.px.slice(), o = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && img.px[y * w + x] >= 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (img.px[y * w + x] === ink && o(x - 1, y) && o(x + 1, y) && o(x, y - 1) && o(x, y + 1)) px[y * w + x] = alt;
  return { ...img, px };
}

/** Hand-placed face: near eye = ink over an iris pixel, far eye = ink, 2 px apart; mood shows on the mouth; shut on the hit frame; glowing for the dead. */
function face(img: Ix, [hx, hy]: Pt, mood: number, glow: boolean, c: { ink: number; eye: number }, xf = (p: Pt) => p): Ix {
  const px = img.px.slice(), set = (x0: number, y0: number, v: number) => { const [x, y] = xf([x0, y0]), p = y * img.w + x; if (v >= 0 && x >= 0 && y >= 0 && x < img.w && y < img.h && px[p] >= 0) px[p] = v; };
  const ex = hx + 7, ey = hy + 4;
  if (mood >= 2) { set(ex - 1, ey + 1, c.ink); set(ex, ey + 1, c.ink); set(ex + 3, ey + 1, c.ink); } // hit (2) or blink (3): shut, glowing eyes too
  else if (glow) { set(ex, ey, c.eye); set(ex + 3, ey, c.eye); set(ex, ey + 1, c.ink); set(ex + 3, ey + 1, c.ink); }
  else { set(ex, ey, c.ink); set(ex, ey + 1, c.eye); set(ex + 3, ey, c.ink); set(ex + 3, ey + 1, c.ink); }
  if (mood && mood < 3) set(hx + 9, hy + 7, c.ink); // the mouth mark: shout and pain, not a blink
  return { ...img, px };
}

const rampFor = (c: string): Ramp => ramp(hexRgb(c));

/** Pure: a unit's FRAMES (180) frames, in ANIM order, as indexed images over `pal` (<= 10 master colours), facing right (foes mirrored to face left). */
export function spriteFrames(cls: ClassId, seed: number, team: Team, name = '') {
  const L0 = look(name, cls, team, seed), L = { ...L0, metal: mix(L0.metal, '#3c4658', 0.3) }, dog = cls === 'stalker', P = poses(cls), HP = houndPoses();
  const cloth = ramp(hexRgb(L.cloth), i => !SKIN_F.includes(i)), eye = dog || cls === 'brute' ? 34 : nearest(hexRgb(L.eye), MASTER_RGB), glowEyes = cls === 'brute' || cls === 'warlock';
  const ramps: Ramp[] = [
    [INK, INK, INK], glowEyes ? rampFor(L.skin) : ramp(hexRgb(L.skin), i => SKIN_F.includes(i)), ramp(hexRgb(dog ? '#3a3542' : L.hair), i => !SKIN_F.includes(i)), cloth, rampFor(L.metal), rampFor(L.accent), rampFor(L.trim),
    [WHITE, 6, 5], rampFor('#d8ccb0'), rampFor('#6b4f3a'), ramp(MASTER_RGB[cloth[2]]),
    dog ? [34, 33, 33] : rampFor(cls === 'warlock' ? L.eye : cls === 'priest' ? '#ffc65e' : '#8ee4f0'), [eye, eye, eye],
  ];
  // the fall: a quarter turn back about the soles, shifted so the lying body (the ko pose's upright box turned) rests on row 29 centred on the tile
  const PIV: Pt = [CX, 31];
  let land: Pt = [0, 0];
  if (!dog) {
    begin(FW, FH, 3); figure(cls, L, P[ANIM.ko[0]]);
    let x0 = FW, y0 = FH, y1 = -1;
    for (let p = 0; p < mat.length; p++) if (mat[p] >= 0) { const x = p % FW, y = (p / FW) | 0; x0 = Math.min(x0, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const len = y1 - y0 + 1, left = Math.max(1, Math.min(FW - 2 - len, R(CX + 0.5 - len / 2)));
    land = [left - (PIV[0] - PIV[1] + y0), 29 - (PIV[1] + PIV[0] - x0 - 1)];
  }
  const fall = (p: Pose): [number, Pt] => { const q = (p.rot * Math.PI) / 2; return [-q, [R(land[0] * Math.sin(q)), R(land[1] * (1 - Math.cos(q))) + p.fy]]; };
  const seen = new Map<string, ReturnType<typeof resolve> & { head: Pt; xf?: (p: Pt) => Pt }>(); // poses repeat a lot at 1 px steps: paint each distinct pose once
  const raw = Array.from({ length: FRAMES }, (_, f) => {
    const key = JSON.stringify(dog ? HP[f] : P[f]), hit = seen.get(key);
    if (hit) return hit;
    begin(FW, FH, 3);
    const [hx, hy] = dog ? hound(HP[f]) : figure(cls, L, P[f]);
    let xf: ((p: Pt) => Pt) | undefined;
    if (!dog && P[f].rot) {
      const [a, t] = fall(P[f]), [x0, x1, y1] = extent(mat, tilted(a, PIV, t));
      t[0] += Math.max(0, 1 - x0) + Math.min(0, FW - 2 - x1); t[1] += Math.min(0, 29 - y1); // mid-fall: nudge the turning body back inside the frame
      tilt(a, PIV, t);
      xf = tilted(a, PIV, t);
    }
    const r = { ...resolve(ramps), head: [hx, hy + 3] as Pt, xf };
    seen.set(key, r);
    return r;
  });
  // outline in master space: silhouette = ink, internal contours = the next darker tone of the back part's own family (no hue jumps)
  const lc = new Map<typeof raw[number], Ix>(), lined = raw.map(r => lc.get(r) ?? (lc.set(r, cleanup(outline(cleanup(r.img), r.id, DARK, INK, r.bare))), lc.get(r)!));
  const counts = MASTER.map(() => 0);
  for (const img of lined) for (const v of img.px) if (v >= 0) counts[v]++;
  // reserved: ink, skin, eyes, cloth, plus the class's signature materials (so a wing never falls back to skin, a scarf never vanishes)
  const sig: Record<ClassId, number[]> = { swordsman: [HAIR, ACC, METAL], knight: [METAL, WHT, ACC, TRIM], archer: [HAIR, LEATH, ACC], mage: [GLOW, TRIM, HAIR], priest: [HAIR, TRIM, WHT],
    brute: [METAL, BONE, -1], skirmisher: [LEATH, UNDER], warlock: [HAIR, GLOW, BONE], stalker: [] };
  const kept = limitPalette(counts, 10, dog ? [INK, eye, 33] : [INK, ramps[SKIN][1], ramps[SKIN][2], eye, cloth[1], ...sig[cls].map(m => (m < 0 ? ramps[METAL][0] : ramps[m][1]))]); // -1: the light steel edge
  const pal = kept.map(i => MASTER_RGB[i]), ink = kept.indexOf(INK), eyeI = kept.indexOf(eye);
  const noInk = kept.filter(i => i !== INK), innerI = kept.indexOf(noInk[nearest(MASTER_RGB[1], noInk.map(i => MASTER_RGB[i]))]); // kept stand-in for violet-grey 1
  const done = new Map<string, Ix>(); // identical pose + face: one finished frame
  const frames = lined.map((l, f) => {
    const dk = `${raw.indexOf(raw[f])}|${P[f]?.face}`, prev = done.get(dk);
    if (prev) return prev;
    let img = cleanup(despeckle(inkInside(cleanup(remap(l, kept)), ink, innerI), kept));
    if (dog) { const p = raw[f].head[1] * FW + raw[f].head[0], px = img.px.slice(), shut = HP[f].shut; px[p] = shut ? ink : kept.indexOf(33); px[p + 1] = shut ? ink : eyeI; img = { ...img, px }; }
    else img = face(img, raw[f].head, P[f].face, glowEyes, { ink, eye: eyeI }, raw[f].xf);
    const fin = team === 'enemy' ? flipX(img) : img;
    done.set(dk, fin);
    return fin;
  });
  return { frames, kept, pal };
}

/** A unit's sprite sheet: a grid of FW x FH frames, one row per animation (ANIM_ROWS), ANIM_LEN columns (frame f at column f % ANIM_LEN,
 * row floor(f / ANIM_LEN)), plus a hit mask of the same size for picking (the figure grown by 2 px), indexed y * (FW * ANIM_LEN) + x. */
export interface Sheet { canvas: HTMLCanvasElement; hit: Uint8Array; pal: RGB[] }
const sheets = new Map<string, Sheet>();

/** Units drawn from a painted 32x32 still (public/) instead of the code sprite, by paintedKey: an ally's name, or 'foe:' + the name of a unit on the enemy
 * side (generic foes are named after their class; Bersi and Svala, the recruit turned down in stage 3, reuse the ally's file, see FOE_CLOTH). [file, dx, dy]: the shift
 * that puts its soles on the code sprites' anchor (boots centred on column 14, lowest row 31). Its own colours, no master palette; PAINTED_SPECS (painted/)
 * animates it. A foe's own file faces left, as in the game; it is mirrored on load (stillFor), so shift and spec see a figure facing right like the allies, and
 * the finished frames are mirrored back (paintedLook). Delete the entry and the file to go back to the code sprite. */
export const PAINTED_SPRITES: Record<string, [string, number, number]> = {
  Bersi: ['sprites/bersi.png', -2, 0], // fills all 32 rows
  Hild: ['sprites/hild.png', -2, 1],
  Orm: ['sprites/orm.png', -2, 1],
  Svala: ['sprites/svala.png', -2, 1],
  Aldric: ['sprites/aldric.png', -2, 1],
  Ylva: ['sprites/ylva.png', -3, 1],
  'foe:Bersi': ['sprites/bersi.png', -2, 0],
  'foe:Draugr': ['sprites/draugr.png', -1, 1],
  'foe:Hel-Hound': ['sprites/hel-hound.png', -1, 0], // the middle of its four paws on column 14
  'foe:Reaver Archer': ['sprites/reaver-archer.png', -1, 2],
  'foe:Seidr Witch': ['sprites/seidr-witch.png', -1, 1],
  'foe:Svala': ['sprites/svala.png', -2, 1],
};
export const paintedKey = (team: Team, name: string) => (team === 'enemy' ? 'foe:' : '') + name;
const faceRight = (key: string, img: Ix) => (key.startsWith('foe:') ? flipX(img) : img); // its own inverse: also turns a finished foe frame back to the left
interface Still { img: Ix; pal: RGB[]; frames?: Ix[] } // no frames: no spec yet
const stills = new Map<string, Still>();

/** Pure: an RGBA frame as an indexed image over its own colours. */
export function stillOf(rgba: ArrayLike<number>, w = FW, h = FH): { img: Ix; pal: RGB[] } {
  const px = new Int16Array(w * h).fill(-1), pal: RGB[] = [], idx = new Map<string, number>();
  for (let p = 0; p < px.length; p++) {
    const c: RGB = [rgba[p * 4], rgba[p * 4 + 1], rgba[p * 4 + 2]], k = `${c}`;
    if (rgba[p * 4 + 3] < 128) continue;
    if (!idx.has(k)) idx.set(k, pal.push(c) - 1);
    px[p] = idx.get(k)!;
  }
  return { img: { w, h, px }, pal };
}

/** Pure: the still behind a PAINTED_SPRITES key, facing right (what the engine and the specs work on). An ally's file serving a foe faces right already and gets foe colours. */
export function stillFor(key: string, rgba: ArrayLike<number>): { img: Ix; pal: RGB[] } {
  if (FOE_CLOTH[key]) return stillOf(foeCloth(rgba, PAINTED_SPECS[key]!.mask, ...FOE_CLOTH[key]));
  const s = stillOf(rgba);
  return { ...s, img: faceRight(key, s.img) };
}

/** Pure: a painted unit's frames as its sheet shows them: allies facing right, foes left. `code`: the same unit's code sprite (death and ko until there is a spec). */
export function paintedLook(key: string, { img, pal, frames }: Still, code: { frames: Ix[]; pal: RGB[] }): { frames: Ix[]; pal: RGB[] } {
  const turn = (fs: Ix[]) => fs.map(f => faceRight(key, f)), [, dx, dy] = PAINTED_SPRITES[key];
  const s = frames ? { frames, pal } : staticFrames(img, pal, { ...code, frames: turn(code.frames) }, dx, dy);
  return { ...s, frames: turn(s.frames) };
}

/** The RGBA pixels of a w x h image in public/; rejects if it cannot be loaded. */
export async function loadStill(file: string, w = FW, h = FH) {
  const im = new Image(), g = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d')!;
  im.src = import.meta.env.BASE_URL + file;
  await im.decode();
  g.drawImage(im, 0, 0);
  return g.getImageData(0, 0, w, h).data;
}

/** Loads the painted stills and builds their frames, each on its own; await it before the first unitSheet. A file that fails to load leaves the code sprite
 * in place, a spec that throws leaves the still unanimated. */
export const preloadPainted = () => Promise.all(Object.entries(PAINTED_SPRITES).map(async ([key, [file, dx, dy]]) => {
  try {
    const s = stillFor(key, await loadStill(file)), spec = PAINTED_SPECS[key];
    stills.set(key, s);
    if (spec) stills.set(key, { ...s, frames: paintedFrames(s.img, spec, dx, dy) });
  } catch (e) { console.warn(`painted sprite ${key}:`, e); }
})).then(() => { sheets.clear(); combos.clear(); crushes.clear(); }); // a sheet made before its still arrived would keep the code sprite

/** Canvas sheet for a unit, cached per (cls, seed, team, name). */
export function unitSheet(cls: ClassId, seed: number, team: Team, name = ''): Sheet {
  const key = `${cls}|${seed}|${team}|${name}`, cached = sheets.get(key);
  if (cached) return cached;
  const code = spriteFrames(cls, seed, team, name), pk = paintedKey(team, name), art = stills.get(pk);
  const { frames, pal } = art ? paintedLook(pk, art, code) : code, SW = FW * ANIM_LEN, SH = FH * ANIM_ROWS.length, out = new ImageData(SW, SH), hit = new Uint8Array(SW * SH);
  const cx = (team === 'enemy' ? 1 - FOOT_X : FOOT_X) * FW, ink = code.pal[code.kept.indexOf(INK)], rowHit = new Uint8Array(FW * FH), lying = ANIM.death[22];
  frames.forEach((img, f) => {
    const ox = (f % ANIM_LEN) * FW, oy = Math.floor(f / ANIM_LEN) * FH, rx = f >= lying ? 12 : 7; // lying bodies get a longer contact shadow
    blit(img, pal, out.data, SW, ox, oy);
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { // 5 x 5 dilation, separable: rows then columns
      let on = 0;
      for (let i = Math.max(0, x - 2); i <= Math.min(FW - 1, x + 2) && !on; i++) if (img.px[y * FW + i] >= 0) on = 1;
      rowHit[y * FW + x] = on;
    }
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
      let on = 0;
      for (let j = Math.max(0, y - 2); j <= Math.min(FH - 1, y + 2) && !on; j++) on = rowHit[j * FW + x];
      hit[(oy + y) * SW + ox + x] = on;
      const o = ((oy + y) * SW + ox + x) * 4, dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - 31) / 1.6; // contact shadow under the soles, translucent
      if (dx * dx + dy * dy <= 1 && out.data[o + 3] === 0) { out.data.set(ink, o); out.data[o + 3] = 90; }
    }
  });
  const c = document.createElement('canvas');
  c.width = SW; c.height = SH;
  c.getContext('2d')!.putImageData(out, 0, 0);
  const sheet = { canvas: c, hit, pal };
  sheets.set(key, sheet);
  return sheet;
}

// ---------- props (same painter, master colours) ----------

export type PropKind = 'tree' | 'beam' | 'reeds' | 'runestone' | 'banner' | 'pine' | 'gallows' | 'gable' | 'column' | 'boulder' | 'stump' | 'stake' | 'throne'; // from pine on: only in the land around the grid (surround.ts); the throne only in the last scene (finale.ts)
export const STAGE_PROPS: PropKind[][] = [['tree', 'beam'], ['tree', 'reeds'], ['runestone', 'banner']];
const PROP_SIZE: Record<PropKind, [number, number]> = { tree: [26, 40], beam: [24, 24], reeds: [14, 16], runestone: [14, 22], banner: [16, 36],
  pine: [30, 56], gallows: [30, 44], gable: [40, 46], column: [16, 46], boulder: [24, 18], stump: [16, 14], stake: [8, 20], throne: [34, 48] };

/** Pure: an indexed prop image (master indices). Its bottom-centre pixel row, 2 px up, is where it stands. */
export function propPixels(kind: PropKind, seed: number, stage: number): Ix {
  const [w, h] = PROP_SIZE[kind], r = rng(seed), j = (a: number) => (r() - 0.5) * a, g = h - 3, mx = w / 2;
  // slots reused as prop materials: 1 bark/stone/pole, 2 ember (shiny), 3 cloth/rope/reed, 4 stone (shiny), 5 frost, 6 rune/gold, 7 pole (shiny)
  const ramps: Ramp[] = [[INK, INK, INK], rampFor(stage === 0 ? '#3a2820' : '#463b44'), [34, 33, 33], kind === 'reeds' ? [32, 31, 30] : kind === 'banner' || kind === 'throne' ? rampFor('#5c4078') : rampFor('#b88c58'),
    rampFor('#66748a'), [7, 6, 5], kind === 'banner' || kind === 'throne' ? rampFor('#e6c46a') : [35, 35, 35], rampFor('#3c4658'), rampFor(stage === 0 ? '#3a2820' : '#5e402c'), [31, 30, 29]];
  if (kind === 'boulder' && stage !== 2) ramps[4] = [4, 3, 2]; // warm stone
  if (kind === 'throne') { ramps[4] = rampFor('#4a5468'); ramps[5] = rampFor('#8592a8'); ramps[7] = rampFor('#2c3342'); } // duller than the ice tiles round it, so it stands in the scene instead of glaring from it
  begin(w, h);
  if (kind === 'tree') {
    const lean = j(3);
    part(() => {
      poly([[mx - 3, g + 1], [mx - 2, g - 8], [mx - 1 + lean, g - 22], [mx + 1 + lean, g - 22], [mx + 2, g - 8], [mx + 3, g + 1]], 1);
      seg([mx - 5, g + 1], [mx - 3, g - 1], 1, 2); seg([mx + 5, g + 1], [mx + 3, g - 1], 1, 2);
      const branch = (o: Pt, ang: number, len: number, depth: number) => {
        const e = at(o, ang, len);
        (depth > 1 ? thick : seg)(o, e, 1);
        if (depth) for (const s of [-1, 1]) if (r() < 0.8) branch(at(o, ang, len * (0.55 + r() * 0.35)), ang + s * (0.5 + r() * 0.3), len * 0.6, depth - 1);
      };
      branch([mx + lean, g - 21], -Math.PI / 2 + j(0.3), 12, 3);
      branch([mx - 1, g - 15], -2.4, 8, 1);
      branch([mx + 1, g - 12], -0.7, 9, 1);
    });
    if (stage === 0) part(() => { for (let i = 0; i < 3; i++) put(mx + Math.round(j(3)), g - 2 - Math.floor(r() * 16), 2, i % 2 ? 2 : 0); });
    if (stage === 1) part(() => { const x = mx + 7; seg([x, g - 26], [x, g - 18], 3); for (const [dx, dy] of [[0, 0], [-1, 1], [1, 1], [0, 2]]) put(x + dx, g - 17 + dy, 3, dy > 1 ? 2 : 1); });
  } else if (kind === 'beam') {
    const h1 = 17 + Math.round(j(4)), h2 = 10 + Math.round(j(4));
    part(() => { poly([[3, g + 1], [3, g - h1], [6, g - h1 - 1], [6, g + 1]], 1); poly([[17, g + 1], [17, g - h2], [20, g - h2 + 1], [20, g + 1]], 1); });
    part(() => { thick([4, g - h1 + 4], [21, g - 1], 1); thick([5, g - h1 + 4], [21, g - 2], 1); });
    part(() => { for (let i = 0; i < 4; i++) { const t = 0.2 + i * 0.2; put(Math.round(4 + 17 * t), Math.round(g - h1 + 3 + (h1 - 4) * t), 2, i % 2 ? 2 : 0); } });
  } else if (kind === 'reeds') {
    part(() => { for (let i = 0; i < 5; i++) { const x = 2 + i * 2.4 + j(1), hh = 7 + Math.floor(r() * 6); seg([x, g + 1], [x + j(4), g + 1 - hh], i % 2 ? 9 : 3, i % 3 ? 1 : 0); } });
    part(() => { for (let i = 0; i < 2; i++) { const x = 4 + i * 5 + Math.round(j(2)), y = g - 9 + Math.floor(r() * 3); put(x, y, 8); put(x, y + 1, 8, 2); } });
  } else if (kind === 'runestone') {
    part(() => poly([[1, g + 1], [1, g - 9], [3, g - 16], [8, g - 18], [12, g - 13], [13, g - 4], [13, g + 1]], 4));
    part(() => { seg([3, g - 15], [8, g - 17], 5, 1); seg([8, g - 17], [11, g - 13], 5, 2); put(4, g - 16, 5, 0); });
    part(() => { seg([6, g - 13], [6, g - 2], 6); seg([6, g - 12], [9, g - 9], 6); seg([6, g - 8], [9, g - 5], 6); }, false);
  } else if (kind === 'pine') { // tiers of drooping boughs, lit from the left; snow on them in the cold hall
    const tiers = 6, top = 3 + Math.floor(r() * 7), leaf = 9;
    part(() => poly([[mx - 1, g + 1], [mx - 1, g - 9], [mx + 2, g - 9], [mx + 2, g + 1]], 8));
    for (let i = tiers - 1; i >= 0; i--) part(() => {
      const y = top + ((g - 6 - top) * (i + 1)) / tiers, half = 2.5 + (i + 1) * 1.7 + j(1.2), up = (g - top) / tiers + 4;
      for (let x = -Math.round(half); x <= half; x++) {
        const t = Math.abs(x) / half, y0 = y - up * (1 - t), y1 = y + 1 - (r() < 0.4 ? 1 : 0) + (Math.abs(x) % 3 === 0 ? 1 : 0);
        for (let Y = Math.round(y0); Y <= y1; Y++) put(mx + x, Y, leaf, x > half * 0.25 || Y > y - 1 ? 2 : x < -half * 0.3 && Y < y0 + 2 ? 0 : 1);
      }
    });
  } else if (kind === 'gallows') {
    part(() => { poly([[6, g + 1], [6, 5], [9, 5], [9, g + 1]], 1); poly([[4, 4], [26, 4], [26, 7], [4, 7]], 1); thick([9, 13], [15, 7], 1, true); thick([4, g + 1], [7, g - 5], 1, true); });
    part(() => { const x = 22, n = 12 + Math.floor(r() * 4); seg([x, 7], [x, n], 3); for (const [dx, dy] of [[-1, 1], [1, 1], [-1, 2], [1, 2], [0, 3]]) put(x + dx, n + dy, 3, dy > 2 ? 2 : 1); });
  } else if (kind === 'gable') {
    part(() => { thick([4, g], [mx, 6], 1, true); thick([w - 5, g], [mx, 6], 1); poly([[mx - 1, g + 1], [mx - 1, 8], [mx + 2, 8], [mx + 2, g + 1]], 1); thick([9, g - 13], [w - 12, g - 13], 1); });
    part(() => { for (let i = 0; i < 5; i++) put(6 + Math.floor(r() * (w - 12)), g - Math.floor(r() * 12), 2, i % 2 ? 2 : 0); }, true);
  } else if (kind === 'column') { // a fluted column, broken off at a slant
    const cut = 4 + Math.floor(r() * 22);
    part(() => { poly([[3, g + 1], [3, cut + 3], [6, cut], [10, cut + 5], [13, cut + 2], [13, g + 1]], 4); });
    part(() => { for (const x of [6, 9]) seg([x, cut + 5], [x, g - 3], 4, 2); seg([4, cut + 4], [4, g - 3], 4, 0); });
    part(() => { poly([[1, g + 1], [1, g - 2], [15, g - 2], [15, g + 1]], 4); seg([3, cut + 2], [6, cut], 5, 0); seg([2, g - 2], [10, g - 2], 5, 1); });
  } else if (kind === 'boulder') {
    const a = 6 + Math.floor(r() * 6), m = 4;
    part(() => poly([[2, g + 1], [3, g - 5], [7, g - a], [13, g - a - 2], [19, g - 5], [21, g + 1]], m));
    part(() => { seg([4, g - 5], [7, g - a + 1], m, 0); seg([7, g - a + 1], [12, g - a - 1], m, 0); seg([12, g - a], [14, g - 3], m, 2); });
    if (stage === 1 || stage === 3) part(() => { for (let x = 6; x < 15; x++) for (let y = 0; y < 1 + r() * 3; y++) put(x, g - a - 1 + y + (x < 9 ? 1 : 0), 9, y ? 2 : 1); });
    if (stage === 2) part(() => { for (let x = 6; x < 17; x++) put(x, g - a - 1 + (x > 13 ? x - 13 : x < 9 ? 1 : 0), 5, 0); });
  } else if (kind === 'stump') {
    part(() => { poly([[4, g + 1], [5, g - 5], [6, g - 7], [8, g - 5], [10, g - 8], [11, g - 4], [12, g + 1]], 1); seg([2, g + 1], [5, g - 1], 1, 2); seg([14, g + 1], [11, g - 1], 1, 2); });
    if (stage === 0) part(() => { put(8, g - 3, 2, 0); put(9, g - 2, 2, 2); }, true);
  } else if (kind === 'stake') {
    if (stage === 0) { const x = 3 + Math.round(j(3)), t = 6 + Math.floor(r() * 9); part(() => { thick([3, g + 1], [x, g - t], 1); put(x, g - t - 1, 1); }); } // a charred fence post
    else part(() => poly([[2, g + 1], [2, g - 12 - Math.floor(r() * 3)], [4, g - 15], [6, g - 12], [6, g + 1]], 8));
    if (stage === 1) part(() => { seg([2, g - 8], [5, g - 8], 3); seg([2, g - 7], [5, g - 7], 3, 2); }); // a mooring rope
  } else if (kind === 'throne') { // a high-backed seat of pale stone on two steps, a violet cushion, gold trim and a gold rune: Gondul sets what is left of the band beside it
    part(() => { poly([[0, g + 1], [0, g - 3], [w, g - 3], [w, g + 1]], 7); seg([0, g - 3], [w - 1, g - 3], 4, 0); });
    part(() => { poly([[3, g - 3], [3, g - 7], [w - 3, g - 7], [w - 3, g - 3]], 4); seg([3, g - 7], [w - 4, g - 7], 5, 0); });
    part(() => { // the back: a pointed arch, its inside dark, its rim light
      poly([[9, g - 7], [9, g - 33], [11, g - 39], [mx - 2, g - 44], [mx, g - 47], [mx + 2, g - 44], [w - 11, g - 39], [w - 9, g - 33], [w - 9, g - 7]], 4);
      poly([[12, g - 8], [12, g - 32], [14, g - 37], [mx, g - 41], [w - 14, g - 37], [w - 12, g - 32], [w - 12, g - 8]], 7);
      seg([9, g - 32], [11, g - 38], 5, 0); seg([11, g - 38], [mx - 2, g - 43], 5, 0); seg([mx - 2, g - 43], [mx, g - 46], 5, 0);
    });
    part(() => { for (const [dx, dy] of [[0, 0], [-1, 1], [1, 1], [0, 2], [0, 1], [-2, 1], [2, 1], [0, 3]]) put(mx + dx, g - 32 + dy, 6, dy > 1 ? 2 : dy ? 1 : 0); }, false); // the rune
    part(() => { poly([[10, g - 7], [10, g - 14], [w - 10, g - 14], [w - 10, g - 7]], 3); seg([10, g - 14], [w - 11, g - 14], 6, 0); seg([10, g - 13], [10, g - 8], 3, 0); });
    part(() => { for (const x of [3, w - 8]) { poly([[x, g - 7], [x, g - 19], [x + 5, g - 19], [x + 5, g - 7]], 4); seg([x, g - 19], [x + 4, g - 19], 5, 0); seg([x, g - 18], [x, g - 8], 4, 0); put(x + 2, g - 21, 6, 0); put(x + 2, g - 20, 6, 1); } });
  } else {
    part(() => { seg([2, g + 1], [2, 1], 7); seg([2, 2], [13, 2], 7, 2); });
    part(() => poly([[3, 3], [13, 3], [13, 20], [11, 23], [9, 19], [7, 24], [5, 20], [3, 22]], 3));
    part(() => { for (const [dx, dy] of [[1, 0], [2, 0], [0, 1], [3, 1], [0, 2], [3, 2], [1, 3], [2, 3]]) put(6 + dx, 8 + dy, 6, dy > 2 ? 2 : 1); });
  }
  const { img, id, bare } = resolve(ramps);
  return outline(img, id, DARK, INK, bare);
}

const props = new Map<string, HTMLCanvasElement>();
/** An ally's combo: `canvas` = one row per move, as wide as the longest (Aldric: 4 rows of ANIM_LEN frames, 960 x 128; Ylva: 3; Orm: 1 of 36; Hild: 1), same frame grid, anchor and facing as unitSheet. The contact
 * shadow is baked in as there, except where a move lifts the figure off the ground; `shadow` is that shadow alone (one frame) to lay on the tile meanwhile. `moves`: what the scene adds to each. */
export interface ComboSheet { canvas: HTMLCanvasElement; shadow: HTMLCanvasElement; moves: ComboMove[] }
const combos = new Map<string, ComboSheet | undefined>();
/** Cached; undefined if the painted ally has no combo or its still did not load (then play the plain attack). Await preloadPainted() first; the first call builds it. */
export function comboSheet(name: string): ComboSheet | undefined {
  if (combos.has(name)) return combos.get(name);
  const art = stills.get(name), spec = PAINTED_SPECS[name], moves = COMBO_MOVE[name], [, dx, dy] = PAINTED_SPRITES[name] ?? ['', 0, 0], rows = art?.frames && spec && moves ? paintedCombo(art.img, spec, dx, dy) : [];
  const paint = (w: number, h: number, draw: (d: ImageData) => void) => {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), d = new ImageData(w, h);
    draw(d);
    c.getContext('2d')!.putImageData(d, 0, 0);
    return c;
  };
  const shade = (d: ImageData, ox: number, oy: number) => {
    for (let y = 28; y < FH; y++) for (let x = 0; x < FW; x++) { // unitSheet's ellipse for a standing unit
      const o = ((oy + y) * d.width + ox + x) * 4;
      if (((x + 0.5 - FOOT_X * FW) / 7) ** 2 + ((y + 0.5 - 31) / 1.6) ** 2 <= 1 && !d.data[o + 3]) { d.data.set(MASTER_RGB[INK], o); d.data[o + 3] = 90; }
    }
  };
  const sheet = rows.length ? {
    moves,
    canvas: paint(FW * Math.max(...rows.map(r => r.length)), FH * rows.length, d => rows.forEach((fs, r) => fs.forEach((f, i) => { blit(f, art!.pal, d.data, d.width, i * FW, r * FH); if (!moves[r].lift[i]) shade(d, i * FW, r * FH); }))),
    shadow: paint(FW, FH, d => shade(d, 0, 0)),
  } : undefined;
  combos.set(name, sheet);
  return sheet;
}

/** A leader's part in his isolated Soul Crush: `count` frames of `cell` x `cell` px, `cols` to a row (Aldric: 150 frames of 48, 1440 x 240), facing right. The soles are on row 39 of a cell, the boots about
 * column 22, as in unitSheet's frame with 8 px more on every side; no contact shadow is baked in (the stage draws one), and where he is on the stage is the cinematic's (leaderAt). */
export interface CrushSheet { canvas: HTMLCanvasElement; count: number; cols: number; cell: number }
const crushes = new Map<string, CrushSheet | undefined>();
/** Cached; undefined if the ally has no `crush` clip or its still did not load (then play the generic Soul Crush). Await preloadPainted() first; the first call builds it (some 0.1-0.2 s). */
export function crushSheet(name: string): CrushSheet | undefined {
  if (crushes.has(name)) return crushes.get(name);
  const art = stills.get(name), spec = PAINTED_SPECS[name], [, dx, dy] = PAINTED_SPRITES[name] ?? ['', 0, 0], frames = art?.frames && spec ? paintedCrush(art.img, spec, dx, dy) : [];
  let sheet: CrushSheet | undefined;
  if (frames.length) {
    const cols = ANIM_LEN, cell = frames[0].w, d = new ImageData(cols * cell, Math.ceil(frames.length / cols) * cell), canvas = Object.assign(document.createElement('canvas'), { width: d.width, height: d.height });
    frames.forEach((f, i) => blit(f, art!.pal, d.data, d.width, (i % cols) * cell, Math.floor(i / cols) * cell));
    canvas.getContext('2d')!.putImageData(d, 0, 0);
    sheet = { canvas, count: frames.length, cols, cell };
  }
  crushes.set(name, sheet);
  return sheet;
}

/** Canvas for a prop, cached. */
export function propSprite(kind: PropKind, seed: number, stage: number): HTMLCanvasElement {
  const key = `${kind}|${seed}|${stage}`, cached = props.get(key);
  if (cached) return cached;
  const img = propPixels(kind, seed, stage), c = document.createElement('canvas'), out = new ImageData(img.w, img.h);
  c.width = img.w; c.height = img.h;
  blit(img, MASTER_RGB, out.data, img.w);
  c.getContext('2d')!.putImageData(out, 0, 0);
  props.set(key, c);
  return c;
}
