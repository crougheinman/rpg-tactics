// Procedural character art, no image assets. A pose-driven vector figure (canvas paths, 3-tone cel ramps snapped to the master
// palette) is the SOURCE: it is rendered 4x supersampled with a part-id buffer, then run through the pixel pipeline in pixel.ts
// (block downsample, <=16-colour palette, Bayer dither on soft gradients, cleanup, selective outline, glints) and finished with
// hand-placed pixel faces. A Look (palette, hair, headwear) is shared with the SVG portraits so a character matches.
import { ClassId, hashStr, rng } from '../core/game';
import {
  Down, INK, Ix, MASTER, MASTER_RGB, RGB, WHITE, blit, cleanup, darkPartners, dither, downsample, flipX, glints, hexRgb,
  limitPalette, lum, nearest, outline, rampOf, remap, softMask,
} from './pixel';

export type Team = 'ally' | 'enemy';
export type Pt = [number, number];
export type Head = 'bare' | 'band' | 'helm' | 'hood' | 'circlet' | 'tiara' | 'horns' | 'crown' | 'valkyrie'; // valkyrie: portrait only (Gondul is never a unit)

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

const ALLY_ACCENT = '#3e66c8';
const SKIN = ['#f0cfb8', '#f3dccb', '#e2b89c', '#d2a283', '#b98466'];
const HAIR = ['#2e2630', '#5a3a2c', '#8e3a2c', '#c9a86a', '#d8cfbd', '#4a4660', '#6e5040'];
const EYES = ['#4f7fa8', '#5f8a4a', '#7a5a3a', '#6a6a8a', '#4fa6b8', '#8a6a9a'];
// per class: ally cloths, enemy cloths, headwear options
const CLASS_LOOK: Record<ClassId, [string[], string[], Head[]]> = {
  swordsman: [['#2f4a9a', '#3e5aa8'], ['#6c2230', '#4a2630'], ['bare', 'band']],
  knight: [['#3e66c8', '#3e5aa8'], ['#a8363c', '#6c2230'], ['helm']],
  archer: [['#3a8a40', '#4f8a4a'], ['#6c2230', '#5e402c'], ['circlet', 'hood']],
  mage: [['#7a5cb0', '#3e5ab8'], ['#5c4078'], ['hood', 'circlet']],
  priest: [['#f2efe8'], ['#d8d0c0'], ['tiara']],
  brute: [['#4a4a52'], ['#3a2f3a', '#4a2f55'], ['horns']],
  skirmisher: [['#4a5a4a'], ['#6e2430', '#2f2a33'], ['hood']],
  warlock: [['#4a2f55'], ['#4a2f55', '#3a2440'], ['horns']],
  stalker: [['#2d2a33'], ['#2d2a33'], ['bare']],
};
/** Fixed looks for the named cast: the same person always looks the same, in sprite and portrait, on either side. */
const CAST: Record<string, Partial<Look>> = {
  Wylfred: { fem: false, old: false, beard: false, scar: true, mood: 1, skin: '#f0cfb8', hair: '#a8402c', eye: '#5d8fb0', style: 0, cloth: '#2f4a9a', head: 'bare' },
  Ylva: { fem: true, old: false, scar: false, mood: 0.4, skin: '#f3dccb', hair: '#e0b860', eye: '#5f8a4a', style: 3, cloth: '#3a8a40', head: 'circlet' },
  Orm: { fem: false, old: true, beard: true, scar: false, mood: -0.2, skin: '#e2b89c', hair: '#c8c4bc', eye: '#7a6a9a', style: 1, cloth: '#6a50a0', head: 'hood' },
  Hild: { fem: true, old: false, scar: false, mood: -0.6, skin: '#f3dccb', hair: '#e4dccb', eye: '#5b84b8', style: 1, cloth: '#f2efe8', head: 'tiara' },
  Bersi: { fem: false, old: false, beard: true, scar: true, mood: 0.8, skin: '#d2a283', hair: '#5a3a2c', eye: '#7a5a3a', style: 0, cloth: '#3e66c8', head: 'helm' },
  Svala: { fem: true, old: false, scar: false, mood: 0.6, skin: '#f0cfb8', hair: '#2e2a3a', eye: '#4fa6b8', style: 2, cloth: '#3e5ab8', head: 'circlet' },
  Hel: { fem: true, old: false, beard: false, scar: false, mood: 0.7, skin: '#ece6e2', hair: '#16141c', eye: '#7fe8f0', style: 1, cloth: '#1b1a24', metal: '#4a4458', trim: '#8a7fa8', accent: '#6fd6e0', head: 'crown' },
  Gondul: { fem: true, old: false, beard: false, scar: false, mood: -0.4, skin: '#f6e6dc', hair: '#c3cde0', eye: '#d09a2c', style: 1, cloth: '#dfe4ee', metal: '#dde3ee', trim: '#d9bf7a', accent: '#a9bce6', head: 'valkyrie' },
};

export function look(name: string, cls: ClassId, team: Team, seed = hashStr(name)): Look {
  const r = rng(seed ^ 0x5bd1e995), [ac, ec, heads] = CLASS_LOOK[cls], ally = team === 'ally';
  const fem = cls === 'warlock' || (cls !== 'brute' && r() < 0.45);
  return {
    fem, old: r() < 0.12, beard: !fem && r() < 0.35, scar: r() < 0.25, mood: r() * 1.6 - 0.3,
    skin: cls === 'brute' ? '#8aa27a' : cls === 'warlock' ? '#e6d8dc' : pick(r, SKIN),
    hair: pick(r, HAIR), eye: cls === 'brute' ? '#d8ff8a' : cls === 'warlock' ? '#9cff6a' : pick(r, EYES),
    style: fem ? pick(r, [1, 2, 3]) : pick(r, [0, 0, 1, 2]),
    cloth: pick(r, ally ? ac : ec), metal: ally ? '#c9d0da' : cls === 'brute' ? '#7a6c64' : '#6e6878', trim: ally ? '#d8b25a' : '#a88a58',
    accent: ally ? ALLY_ACCENT : '#c8302c', head: pick(r, heads),
    ...CAST[name],
  };
}

// ---------- frames and poses ----------

/** Output frame in pixels; U = pixels per design unit; K = supersampling. The design frame is 96 x 96 units, x from X0, ground at y 90. */
export const FW = 64, FH = 64, FRAMES = 10;
const U = 2 / 3, K = 4, X0 = -24.5, GROUND = 90;
export const SPRITE_FOOT = (96 - GROUND) / 96; // sprite anchor (fraction of the frame from the bottom)
/** Frame indices per animation, laid out left to right in every sheet (units and the Hel-hound alike). */
export const ANIM = { idle: [0, 1], walk: [2, 3, 4, 5], attack: [6, 7, 8], hit: [9] } as const;
export type Anim = keyof typeof ANIM;

/** Figure pose. Upper body: bob/lean/tilt about the hips. Hands are targets for 2-bone IK in upper-body space; feet are ankle targets. */
export interface Pose {
  bob: number; lean: number; tilt: number; feet: [Pt, Pt]; // near, far ankle
  hand: Pt; wpn: number; off: Pt; // near hand + weapon angle (0 = forward, + = clockwise), far hand
  sway: number; draw: number; fx: number; edge: number; face: 0 | 1 | 2; // cape drift, bowstring pulled, strike effect, axe edge side, calm/shout/pain
}
const add = (a: Pt, dx: number, dy: number): Pt => [a[0] + dx, a[1] + dy];

/** The 10 poses of a humanoid class: idle x2, walk x4, attack x3 (wind-up, strike, recover), hit x1. */
export function poses(cls: ClassId, k = 1): Pose[] {
  const X = (x: number) => 23.5 + (x - 23.5) * k, robed = cls === 'mage' || cls === 'priest' || cls === 'warlock';
  const ranger = cls === 'archer' || cls === 'skirmisher', big = cls === 'brute';
  const B: Pose = {
    bob: 0, lean: 0, tilt: 0, feet: [[X(16.6), 82], [X(30.2), 82]],
    hand: cls === 'knight' ? [12.2, 40] : robed ? [12.9, 44] : big ? [X(13), 41] : ranger ? [X(15.6), 43] : [X(18.4), 42.4],
    wpn: cls === 'swordsman' ? 0.94 : cls === 'knight' ? -Math.PI / 2 : robed ? -1.558 : big ? -1.527 : 0,
    off: ranger ? [37, 31] : cls === 'knight' ? [33, 34] : [X(31.2), 41], sway: 0, draw: 0, fx: 0, edge: -1, face: 0,
  };
  const P = (o: Partial<Pose>): Pose => ({ ...B, ...o });
  const lunge: [Pt, Pt] = [[X(13), 82], [X(34), 82]];
  const atk: Partial<Pose>[] = cls === 'swordsman' ? [
    { hand: [16, 13], wpn: -2.2, lean: -1.5, bob: 1 },
    { hand: [35, 31], wpn: 0.42, lean: 4.5, bob: 2.5, tilt: 0.1, feet: lunge, fx: 1 },
    { hand: [29, 40], wpn: 0.95, lean: 2.5, bob: 1.5, feet: lunge },
  ] : cls === 'knight' ? [
    { hand: [13, 32], wpn: -0.1, lean: -2.5, bob: 1, off: [31, 34] },
    { hand: [31, 30], wpn: -0.04, lean: 4.5, bob: 1.5, feet: lunge, fx: 1, off: [36, 35] },
    { hand: [22, 35], wpn: -0.7, lean: 2, bob: 1, feet: lunge },
  ] : ranger ? [
    { hand: [26, 30], draw: 1, off: [39, 30], lean: -1 },
    { hand: [21, 26], off: [40, 30], fx: 1, lean: -0.5 },
    { hand: [19, 37], off: [38, 33] },
  ] : robed ? [
    { hand: [16, 28], wpn: -1.95, lean: -1.5, bob: 0.5 },
    { hand: [28, 26], wpn: -1.05, lean: 2.5, fx: 1 },
    { hand: [18, 37], wpn: -1.4, lean: 1 },
  ] : [ // draugr: overhead axe chop
    { hand: [19, 13], wpn: -2.55, lean: -2.5, edge: 1 },
    { hand: [32, 38], wpn: 0.75, lean: 4.5, bob: 3, tilt: 0.12, feet: lunge, fx: 1, edge: 1 },
    { hand: [25, 41], wpn: 0.3, lean: 2.5, bob: 2, feet: lunge, edge: 1 },
  ];
  return [
    P({}), P({ bob: 1.5, sway: 1.6, hand: add(B.hand, 0, 1), off: add(B.off, 0, 1) }),
    P({ bob: 1.2, lean: 1, feet: [[X(30), 82], [X(17), 82]], hand: add(B.hand, -1.5, 0), sway: -1.5 }),
    P({ bob: -0.8, lean: 1, feet: [[X(23), 82], [X(25.5), 77.5]], sway: -2.5 }),
    P({ bob: 1.2, lean: 1, feet: [[X(17), 82], [X(30), 82]], hand: add(B.hand, 1.5, 0), sway: -1.5 }),
    P({ bob: -0.8, lean: 1, feet: [[X(25.5), 77.5], [X(23), 82]], sway: -2.5 }),
    ...atk.map(o => P({ face: 1, ...o })),
    P({ lean: -4, bob: 2, tilt: -0.2, hand: add(B.hand, -2, -2), off: add(B.off, -1, -2), wpn: B.wpn - 0.2, face: 2, sway: 2, feet: [[X(15), 82], [X(29), 82]] }),
  ];
}

export interface HoundPose { bob: number; lean: number; swing: number; head: Pt; tilt: number; jaw: number; tail: number }
/** Hel-hound: idle x2, trot x4, bite x3, hit x1 (same layout as the humanoids). */
export function houndPoses(): HoundPose[] {
  const P = (o: Partial<HoundPose>): HoundPose => ({ bob: 0, lean: 0, swing: 0, head: [0, 0], tilt: 0, jaw: 0, tail: 0, ...o });
  return [
    P({}), P({ bob: 1.2, tail: 0.12, head: [0, 0.8] }),
    P({ swing: 0.32 }), P({ bob: -1.2, tail: -0.1 }), P({ swing: -0.32 }), P({ bob: -1.2, tail: -0.1 }),
    P({ lean: -2.5, head: [-2, -2.5], tilt: -0.2, tail: 0.2 }), P({ lean: 5, head: [7, 2], tilt: 0.18, jaw: 0.75 }), P({ lean: 2.5, head: [3, 1], jaw: 0.3 }),
    P({ lean: -3, bob: 1, head: [-2, -3], tilt: -0.3, tail: 0.3 }),
  ];
}

// ---------- canvas drawing kit (colour pass and part-id pass run the same code) ----------

let g: CanvasRenderingContext2D;
let idPass = false, nextId = 0, faceAt: Pt | null = null;
type Mat = 'cel' | 'metal' | 'soft' | 'flat' | 'hair';
const rampMemo = new Map<string, string[]>();
/** The colour's [light, base, shade] cel tones snapped to the master palette. */
const ramp = (c: string) => {
  let r = rampMemo.get(c);
  if (!r) rampMemo.set(c, (r = rampOf(...(tones(c).map(hexRgb) as [RGB, RGB, RGB])).map(i => MASTER[i])));
  return r;
};
const snapHex = (c: string) => MASTER[nearest(hexRgb(c), MASTER_RGB)];

function shape(pts: Pt[], smooth: boolean) {
  const p = new Path2D(), n = pts.length, m = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (!smooth) pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  else { p.moveTo(...m(pts[n - 1], pts[0])); pts.forEach((q, i) => p.quadraticCurveTo(q[0], q[1], ...m(q, pts[(i + 1) % n]))); }
  p.closePath();
  return p;
}
/** Filled part lit from the upper left: hard 3-tone cel, banded metal or soft (smooth, later dithered) cloth. `ink` = gets an outline. */
function part(pts: Pt[], col: string, mat: Mat = 'cel', smooth = mat === 'soft', ink = 0.5) {
  const p = shape(pts, smooth);
  if (idPass) {
    if (ink) { g.fillStyle = `rgb(${++nextId},0,0)`; g.fill(p); }
    return;
  }
  if (mat === 'flat') { g.fillStyle = snapHex(col); g.fill(p); return; }
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs) + 0.01, y0 = Math.min(...ys);
  const [hi, mid, sh] = ramp(col), y1 = Math.max(...ys) + 0.01;
  const gr = mat === 'hair' ? g.createLinearGradient(x0, y0, x0 + (y1 - y0) * 0.25, y1) // hair: lit from above, shade under the crown (the shine band is a stroke)
    : g.createLinearGradient(x0, y0, x1, y0 + (x1 - x0) * 0.3); // near-horizontal: forms read as cylinders lit from the left
  const stops: [number, string][] = mat === 'hair' ? [[0, mid], [0.58, mid], [0.58, sh], [1, sh]] : mat === 'metal' ? [[0, hi], [0.3, hi], [0.3, mid], [0.62, mid], [0.62, sh], [1, sh]]
    : mat === 'soft' ? [[0, hi], [0.4, mid], [1, sh]] : [[0, hi], [0.24, hi], [0.24, mid], [0.6, mid], [0.6, sh], [1, sh]];
  for (const [o, c] of stops) gr.addColorStop(o, c);
  g.fillStyle = gr;
  g.fill(p);
}
/** Stroke; with `ink` it is a structural part (shaft, bow) and gets an outline, without it is surface detail (trim). */
function line(pts: Pt[], col: string, w: number, ink = 0) {
  if (idPass && !ink) return;
  g.beginPath();
  pts.length === 3 ? (g.moveTo(...pts[0]), g.quadraticCurveTo(...pts[1], ...pts[2])) : pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.strokeStyle = idPass ? `rgb(${++nextId},0,0)` : snapHex(col);
  g.lineWidth = Math.max(w, ink ? 1.6 : 1.25); // >= ~1 output pixel so it survives the downsample
  g.stroke();
}
const limb = (a: Pt, b: Pt, wa: number, wb: number): Pt[] => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
  return [[a[0] + nx * wa, a[1] + ny * wa], [b[0] + nx * wb, b[1] + ny * wb], [b[0] - nx * wb, b[1] - ny * wb], [a[0] - nx * wa, a[1] - ny * wa]];
};
const ell = (x: number, y: number, rx: number, ry: number, n = 12): Pt[] =>
  Array.from({ length: n }, (_, i) => [x + rx * Math.cos((i / n) * 2 * Math.PI), y + ry * Math.sin((i / n) * 2 * Math.PI)]);
const mv = (pts: Pt[], dx: number, dy: number): Pt[] => pts.map(([x, y]) => [x + dx, y + dy]);
const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** Two-bone IK from a toward target b; of the two joint solutions keep the one `pref` scores higher. Returns [joint, end]. */
function ik(a: Pt, b: Pt, l1: number, l2: number, pref: (p: Pt) => number): [Pt, Pt] {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, dd = Math.max(Math.abs(l1 - l2) + 0.01, Math.min(d, l1 + l2 - 0.01));
  const ux = dx / d, uy = dy / d, t = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd))));
  const [j1, j2] = [t, -t].map(a2 => [a[0] + l1 * (ux * Math.cos(a2) - uy * Math.sin(a2)), a[1] + l1 * (ux * Math.sin(a2) + uy * Math.cos(a2))] as Pt);
  return [pref(j1) >= pref(j2) ? j1 : j2, [a[0] + ux * dd, a[1] + uy * dd]];
}
/** Draw `f` in a frame rotated by `a` about `p` (weapons in hand, legs about the hip). */
const about = (p: Pt, a: number, f: () => void) => { g.save(); g.translate(p[0], p[1]); g.rotate(a); f(); g.restore(); };

// ---------- the humanoid figure ----------

/** Sprite tweaks of a Look: steel one ramp step darker (snaps to steel, not parchment), skin a touch warmer (peach, not paper). */
const spriteLook = (L: Look, cls: ClassId): Look => ({ ...L, metal: mix(L.metal, '#3c4658', 0.3), skin: cls === 'brute' ? L.skin : mix(L.skin, '#c07a58', 0.35) });

function figure(cls: ClassId, L: Look, P: Pose) {
  const robed = cls === 'mage' || cls === 'priest' || cls === 'warlock', armored = cls === 'swordsman' || cls === 'knight' || cls === 'brute';
  const big = cls === 'brute', ranger = cls === 'archer' || cls === 'skirmisher', caped = cls === 'swordsman' || cls === 'knight';
  const k = big ? 1.3 : L.fem ? 0.88 : 1, X = (x: number) => 23.5 + (x - 23.5) * k, W = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [X(x), y]);
  const hx = big ? 2 : 0, hy = big ? 4 : L.fem ? 1 : 0; // head offset: the draugr hunches forward
  const under = mix(L.cloth, '#1a1620', 0.55), leather = big ? '#4a3a34' : '#6b4f3a', wood = '#6b4a2b', hair = L.hair;
  const capeCol = mix(L.accent, L.accent === ALLY_ACCENT ? '#141c3a' : '#1a1018', 0.3);
  const sway = (pts: Pt[], y0 = 20) => pts.map(([x, y]): Pt => [x + P.sway * Math.max(0, (y - y0) / 60) ** 1.4, y]);
  const body = (f: () => void) => { g.save(); g.translate(P.lean, P.bob); about([23.5, 43], P.tilt, () => { g.translate(-23.5, -43); f(); }); g.restore(); };
  g.translate(0, GROUND - 86); // geometry below is authored with the ground at y=86
  g.translate(23.5, 86); g.scale(WIDE, SQUASH); g.translate(-23.5, -86); // anime proportions: shorter, stockier body under a big head

  // ---- back layer: cape, veil, quiver, long hair, far arm
  body(() => {
    if (caped || big) {
      const hem: Pt[] = big ? [[30, 70], [26, 74], [23, 69], [19, 75], [15, 70], [11, 76], [8, 68]] : [[30, 76], [24, 80], [16, 81.5], [9, 84], [3.5, 80]];
      part(sway(W([[18, 19.5], [29, 19.5], [31, 32], [31.5, 52], ...hem, [8, 64], [12, 44], [15, 28]])), big ? '#3a3036' : capeCol, 'soft', !big);
      if (!big) part(sway(W([[15, 28], [12, 44], [8, 64], [3.5, 80], [6.4, 80.4], [10.6, 64], [14.2, 44], [16.6, 28]])), mix(L.accent, '#e8e4dc', 0.15), 'flat', true, 0);
    }
    if (cls === 'skirmisher') part(sway(W([[18, 19.5], [29, 19.5], [30, 30], [26, 36], [22, 33], [18, 39], [15, 33], [11, 37], [14, 26]])), mix(L.accent, '#1a1018', 0.4), 'soft', false);
    if (cls === 'archer') part(sway(W([[17.5, 19.5], [29, 19.5], [30, 31], [22, 37], [14, 40], [11, 36], [15, 26]])), mix(L.cloth, '#1c2028', 0.3), 'soft');
    if (cls === 'warlock') part(sway([[21 + hx, 6], [17, 10], [14, 24], [9, 40], [12, 44], [16, 32], [20, 20]], 6), mix(L.cloth, '#000000', 0.2), 'soft');
    if (ranger) {
      part(W([[14.6, 13.5], [18, 12.4], [21, 31], [18, 32]]), leather);
      for (const x of [15.4, 16.8, 18.2]) part([[X(x), 13], [X(x) - 1, 8.6], [X(x) + 0.6, 9.6], [X(x) + 1, 13]], x === 16.8 ? L.accent : '#e8e0cc', 'flat', false, 0.4);
    }
    if (L.head !== 'hood' && L.head !== 'helm') headSpace(hx, hy, () => { // long hair falls behind the back, in head space
      const hb: Pt[] | null = L.style === 1 ? [[20.4, 4], [25, 2.2], [29.6, 4.6], [30.6, 10], [29.4, 16.4], [27.4, 23], [24.6, 29.6], [21.4, 33.4], [19.6, 30], [17.2, 32.6], [16.2, 26], [17.4, 18], [18.4, 9.4]]
        : L.style === 2 ? [[21, 4.4], [17.8, 4.6], [14.6, 7.4], [12.6, 11.8], [12, 17.2], [10.4, 22.4], [13.8, 19.4], [14.6, 22.6], [15.8, 16.4], [17.6, 11.6], [20.2, 9]] : null;
      if (hb) part(sway(mv(hb, hx, hy), 6), hair, 'hair', true);
      if (L.style === 2) part(mv(ell(19.6, 5.6, 1.3, 1.3, 8), hx, hy), L.accent, 'cel', true, 0.4); // hair tie
    });
    if (robed) part(W([[28.6, 21.4], [31.6, 24], [33.6, 36], [34.6, 42.4], [30.4, 43], [29, 34]]), mix(L.cloth, '#2a2238', 0.25), 'soft');
    else {
      const [el, fh] = ik([X(29), 22.5], P.off, 10.4 * k, 10.4, p => p[1] - p[0]);
      part(limb([X(29), 22.5], el, 2.1 * k, 1.8 * k), under);
      part(limb(el, fh, 1.9 * k, 1.6 * k), armored ? L.metal : leather, armored ? 'metal' : 'cel');
    }
  });

  // ---- legs (2-bone IK to the ankle targets) or the robe
  if (!robed) {
    for (const [hipX, foot] of [[X(26), P.feet[1]], [X(20.5), P.feet[0]]] as [number, Pt][]) {
      const H: Pt = [hipX + P.lean * 0.6, 43 + P.bob], [kn, an] = ik(H, foot, 21.5, 20, p => p[0]);
      part(limb(H, kn, 2.6 * k, 2.1 * k), under);
      part(limb(kn, an, 2.3 * k, 1.7 * k), under);
      part(limb(lerp(kn, an, 0.18), an, 2.1 * k, 1.9 * k), leather); // boot shaft
      part([[an[0] - 2.2, an[1] - 2], [an[0] + 1.7, an[1] - 0.6], [an[0] + 4.8, an[1] + 2.4], [an[0] + 4.8, an[1] + 4.4], [an[0] - 2.2, an[1] + 4.4]], leather);
      if (armored) { part(limb(lerp(kn, an, 0.08), an, 2 * k, 1.5 * k), L.metal, 'metal'); part(ell(kn[0], kn[1], 2 * k, 1.7), L.metal, 'metal', true); }
    }
  } else { // robe: waist rides the body, hem stays on the ground and trails with the sway
    const rw = (pts: Pt[]) => pts.map(([x, y]): Pt => { const f = Math.max(0, Math.min(1, (y - 33) / 50)); return [x + P.lean * (1 - f) - P.sway * f * 0.8, y + P.bob * (1 - f)]; });
    part(rw(W([[18.6, 33], [28.4, 33], [30.4, 48], [34.6, 80], [33, 86.6], [22, 87], [10, 86.6], [7.4, 84], [12, 66], [16, 46]])), L.cloth, 'soft');
    line(rw(W([[33.6, 84], [30, 86], [21, 86.2], [10.6, 85.6], [8, 83.6]])), L.trim, 0.7);
    for (const [x0, x1] of [[21, 15], [24.5, 22], [27.5, 30.5]]) line(rw(W([[x0, 38], [(x0 + x1) / 2 + 1, 62], [x1, 85]])), tones(L.cloth)[2], 0.45);
    if (cls === 'priest') for (const x of [21.6, 25.6]) part(rw(W([[x, 21], [x + 1.8, 21], [x + 2.6, 70], [x + 0.6, 70]])), L.trim, 'cel', false, 0.4);
  }

  // ---- front layer: hem, torso, head, gear, near arm and weapon
  body(() => {
    if (!robed) {
      if (armored) {
        const hem: Pt[] = big ? [[31.5, 56], [28, 54], [26, 59], [22, 55], [19, 60], [16, 55]] : [[31.5, 50], [30, 58], [23.5, 60], [16.5, 58]];
        part(sway(W([[17.6, 34], [29, 34], ...hem, [15.5, 50]]), 40), under, 'soft', false);
        if (!big) {
          part(sway(W([[21, 34], [27.5, 34], [28.6, 63], [25, 65.5], [21.5, 63]]), 40), L.cloth, 'cel', false);
          line(sway(W([[21.6, 36], [22, 62.4], [25, 64.6], [28, 62.4], [27.2, 36]]), 40), L.trim, 0.45);
        }
      } else part(W([[17.8, 34], [29, 34], [30.5, 52], [26, 50.6], [23, 54], [19.6, 51.4], [16, 52]]), L.cloth, 'cel');
    }
    const chest = W([[17, 21], [29.8, 21], [30.4, 27.5], [28.6, 35], [18.6, 35], [16.8, 28]]);
    part(chest, armored ? L.metal : robed ? L.cloth : cls === 'archer' ? '#7a5c44' : leather, armored ? 'metal' : robed ? 'soft' : 'cel');
    if (armored) line([[X(25.6), 22], [X(25.2), 34]], tones(L.metal)[2], 0.5);
    if (ranger) line(W([[18, 21.4], [29.4, 33]]), '#3a2a22', 0.9);
    if (big) part(W([[16, 21.5], [18, 17.6], [19.6, 20.2], [21, 16.6], [23, 19.4], [25, 16.4], [26.8, 19.2], [29, 16.8], [30, 20.8], [31.6, 18.8], [31, 23.4], [16, 24]]), '#5a4e48');
    part(W([[17.8, 33.4], [29, 33.4], [29, 36.4], [17.8, 36.4]]), L.accent, 'cel', false, 0.4);
    part(sway(W([[18.6, 35], [16.4, 44], [12.6, 50], [14.2, 44], [16.6, 36]]), 30), L.accent, 'soft');
    if (cls === 'mage' || cls === 'warlock') { // layered shoulder mantle with a trimmed scalloped edge
      const mt = W([[15.4, 20.6], [30.8, 20.6], [31.8, 26.4], [27.4, 28.6], [23.2, 27], [19, 29.4], [14.4, 27.4]]);
      part(mt, mix(L.cloth, '#1c1824', 0.35), 'cel', true);
      line(mt.slice(2), L.trim, 0.45);
    }
    part(limb([24.6 + hx, 15 + hy], [24.8 + hx * 0.5, 21], 1.5, 1.7), L.skin);
    head(L, hx, hy, cls);

    // far-side gear: shield or bow, in the far hand
    const fh = robed ? P.off : ik([X(29), 22.5], P.off, 10.4 * k, 10.4, p => p[1] - p[0])[1];
    if (cls === 'knight') {
      const sh = mv([[-5.6, -10], [3.4, -11], [4.8, -5], [2.5, 6], [-2, 13], [-4.5, 7], [-5.6, -3]], fh[0], fh[1]);
      part(sh, L.metal, 'metal');
      part(sh.map(([x, y]) => [fh[0] - 0.4 + (x - fh[0] + 0.4) * 0.74, fh[1] - 1 + (y - fh[1] + 1) * 0.78] as Pt), L.cloth, 'cel', false, 0.4);
      line(mv([[-2.8, -5], [-0.4, -0.4], [2.2, -5.6]], fh[0], fh[1]), L.accent, 1.2);
    }
    // near arm IK; the hand may fall short of the target, gear goes where the hand really is
    const sh: Pt = [X(17.6), 22.5], [el, hand] = ik(sh, P.hand, 10.5 * k, 10.8, p => p[1] - p[0]);
    if (ranger) {
      const a = cls === 'archer', top = add(fh, -1, a ? -25 : -15), bot = add(fh, -1, a ? 27 : 17), nock: Pt = P.draw ? hand : lerp(top, bot, 0.5);
      line([top, nock], '#e8e0cc', 0.5); line([nock, bot], '#e8e0cc', 0.5);
      line([top, add(fh, a ? 8 : 6, 1), bot], wood, 1.4, 0.45);
      if (P.draw) { line([nock, [fh[0] + 8, nock[1]]], wood, 0.8, 0.3); part([[fh[0] + 11, nock[1]], [fh[0] + 7.6, nock[1] - 1.6], [fh[0] + 7.6, nock[1] + 1.6]], L.metal, 'cel', false, 0.3); }
      if (P.fx) for (const dy of [-1.6, 1.8]) line([[fh[0] + 12, fh[1] + dy], [fh[0] + 30, fh[1] + dy * 0.6]], '#ece2cc', 1);
      part(ell(fh[0] + 0.4, fh[1], 1.4, 1.5), leather);
    }
    const grip = (f: () => void) => about(hand, P.wpn, f);
    if (cls === 'knight') grip(() => { // spear with a team pennant that hangs below the shaft
      const s = P.wpn > -0.8 ? 1 : -1;
      line([[-46, 0], [34, 0]], wood, 1.2, 0.45);
      part([[42, 0], [36, 1.7], [32.4, 0], [36, -1.7]], L.metal, 'metal');
      part([[31.4, -0.8 * s], [30.6, -8.6 * s], [28.8, -5.2 * s], [26.2, -9 * s], [26, -0.8 * s]], L.accent, 'soft');
      if (P.fx) for (const v of [-3.5, 3.5]) line([[14, v], [28, v * 0.7]], '#ece2cc', 1);
    });
    if (robed) {
      const tp = (pts: Pt[]): Pt[] => pts.map(([dx, dy]) => [39 - dy, dx]), r = P.fx ? 1.5 : 1;
      grip(() => {
        line([[-42, 0], [39, 0]], cls === 'priest' ? L.trim : cls === 'warlock' ? '#3a2e2a' : wood, 1, 0.45);
        if (cls === 'priest') {
          for (const s of [-1, 1]) part(tp([[0, 0], [6.4 * s, -4.4], [5 * s, -1.4], [6 * s, 0], [2.4 * s, 1.6]]), '#f4f2ee', 'cel', false, 0.4);
          part(tp(ell(0, -0.6, 2.2 * r, 2.2 * r)), L.trim, 'cel', true, 0.45);
        } else if (cls === 'warlock') {
          line(tp([[0, 0], [-1.6, -3.6], [-4.6, -2.6], [-4, 1]]), '#3a2e2a', 1, 0.45);
          part(tp(ell(-3.8, 3.4, 1.6 * r, 1.6 * r)), L.eye, 'cel', true, 0.4);
        } else {
          line(tp([[0, 0.4], [-3, -3], [-2.2, -5.4]]), L.trim, 0.6);
          line(tp([[0, 0.4], [3, -3], [2.2, -5.4]]), L.trim, 0.6);
          part(tp(ell(0, -2, 1.7 * r, 1.9 * r)), '#8fd8ff', 'cel', true, 0.4);
        }
        if (P.fx) { // spell burst: four rays around the orb
          const c = cls === 'priest' ? '#ffc65e' : cls === 'warlock' ? L.eye : '#8ee4f0', o = tp([[0, -1]])[0];
          for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; line([[o[0] + Math.cos(a) * 4, o[1] + Math.sin(a) * 4], [o[0] + Math.cos(a) * 8.5, o[1] + Math.sin(a) * 8.5]], c, 1.3); }
        }
      });
      part(limb(sh, el, 2.6, 2.9), L.cloth, 'soft'); // bell sleeve
      part(limb(el, hand, 2.9, 4.4), L.cloth, 'soft');
      const d = Math.atan2(hand[1] - el[1], hand[0] - el[0]) + Math.PI / 2;
      line([[hand[0] + Math.cos(d) * 4.2, hand[1] + Math.sin(d) * 4.2], [hand[0] - Math.cos(d) * 4.2, hand[1] - Math.sin(d) * 4.2]], L.trim, 0.8);
    } else {
      part(limb(sh, el, 2.2 * k, 2 * k), armored ? under : L.cloth);
      part(limb(el, hand, 2.2 * k, 1.8 * k), armored ? L.metal : leather, armored ? 'metal' : 'cel');
    }
    if (cls === 'swordsman') {
      if (P.fx) part(arc(sh, 27, -1.1, 0.55, 1.5), '#fffaf0', 'flat', false, 0); // slash trail
      grip(() => {
        part(limb([1.4, 0], [30, 0], 1.1, 0.25), L.metal, 'metal');
        part(limb([0.3, -2.8], [0.3, 2.8], 0.55, 0.55), L.trim);
        part(limb([0, 0], [-2.4, 0], 0.6, 0.6), '#3a2a22');
        part(ell(-3, 0, 0.95, 0.95, 8), L.trim);
      });
    }
    if (big) {
      if (P.fx) part(arc(sh, 29, -1.0, 0.8, 1.8), '#fffaf0', 'flat', false, 0);
      const tp = (pts: Pt[]): Pt[] => pts.map(([dx, dy]) => [35 - dy, dx * -P.edge]);
      grip(() => {
        line([[-43, 0], [36, 0]], wood, 1.4, 0.45);
        part(tp([[-0.4, 0.6], [-7.4, -4], [-10.4, 3], [-9.4, 10.5], [-6, 14], [-0.2, 8.6]]), L.metal, 'metal');
        part(tp([[-0.6, 0], [0.4, -5.6], [1, 0]]), L.metal, 'metal', false, 0.4);
      });
    }
    if (cls === 'skirmisher') part(limb([X(27.6), 36], [X(31), 42.6], 0.55, 0.15), L.metal, 'metal', false, 0.35);
    part(ell(hand[0], hand[1], 1.5 * k, 1.7, 10), armored ? leather : L.skin, 'cel', true);
    if (armored) {
      const pa = W([[12.4, 19.4], [18.6, 17.8], [21.8, 21.4], [20.8, 26], [15.6, 28.4], [9.6, 29.4], [11.4, 24.4]]);
      part(W([[11.6, 25], [18, 26.4], [17.8, 30], [13, 31.2], [10, 30]]), L.metal, 'metal', true);
      part(pa, L.metal, 'metal', true);
      line([pa[4], pa[5]], L.trim, 0.6);
      if (big) for (const [x, y] of [[13, 19.6], [16.6, 18.4], [20, 19]] as Pt[]) part([[X(x) - 1, y + 0.6], [X(x), y - 3.4], [X(x) + 1, y + 0.4]], '#d8ccb0', 'cel', false, 0.4);
    }
  });
}
/** Crescent from angle a0 to a1 around c: a swing trail, thickest in the middle. */
const arc = (c: Pt, r: number, a0: number, a1: number, w: number): Pt[] => {
  const n = 10, out: Pt[] = [], inn: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = a0 + (a1 - a0) * t, th = w * Math.sin(Math.PI * t);
    out.push([c[0] + Math.cos(a) * (r + th), c[1] + Math.sin(a) * (r + th)]);
    inn.push([c[0] + Math.cos(a) * (r - th), c[1] + Math.sin(a) * (r - th)]);
  }
  return [...out, ...inn.reverse()];
};

/** Anime proportions: the body is squashed about the ground and widened a little, the head is drawn HEAD_SCALE x about the neck (~4.5 heads tall). */
const SQUASH = 0.85, WIDE = 1.06, HEAD_SCALE = 1.5;
/** Draw `f` in head space: scaled about the neck, with the body squash undone so the head stays round. */
const headSpace = (hx: number, hy: number, f: () => void) => {
  g.save(); g.translate(25 + hx, 17 + hy); g.scale(HEAD_SCALE / WIDE, HEAD_SCALE / SQUASH); g.translate(-25 - hx, -17 - hy); f(); g.restore();
};
/** Hair silhouettes behind the fringe, per style: 0 spiky short, 1 long, 2 ponytail, 3 braid (the fringe and crown are shared). */
const HAIR_BACK: Pt[][] = [
  [[21.6, 14.6], [19.4, 14.4], [15.4, 15.2], [18, 11.8], [13.6, 10], [17.6, 7.8], [14.2, 4.4], [19, 4.4], [17.8, -0.4], [22, 2], [23.4, -1.8], [25.2, 1.6]],
  [[21.6, 15.2], [19.8, 12.6], [19.2, 8.4], [20.4, 4.4], [23, 2.6]],
  [[21.6, 14.6], [19.8, 12], [19.4, 8], [20.6, 4.6], [23, 2.6]],
  [[21.6, 14.6], [19.8, 12], [19.4, 8], [20.6, 4.6], [23, 2.6]],
];
/** Crown and jagged fringe, from the top of the head forward and down over the brow (tips stop above the eyes). */
const FRINGE: Pt[] = [[25.6, 1.8], [28.8, 2.6], [30.9, 4.9], [31.6, 8], [30.9, 10.4], [30, 8.4], [29.2, 10.4], [28.2, 8], [27, 9.8], [26, 7.6], [24.8, 9.4], [23.8, 8.2], [23.2, 11.4], [22.6, 14.4]];

/** Head, hair and headwear in head space: big cranium, small pointed chin, jagged fringe with a shine band. Records where the eyes go. */
function head(L: Look, hx: number, hy: number, cls: ClassId) {
  const T = (pts: Pt[]) => mv(pts, hx, hy), hair = L.hair, covered = L.head === 'hood' || L.head === 'helm';
  const shine = (pts: Pt[]) => line(T(pts), lum(hexRgb(hair)) > 170 ? '#fffaf0' : ramp(hair)[0], 0.75);
  headSpace(hx, hy, () => {
    if (L.head === 'bare') part(T([[22.4, 9.6], [18.6, 3.4], [15.4, -2], [17.2, -1.4], [19.6, 1.6], [21.4, 4.6], [23.4, 9]]), '#3a2848', 'cel', true, 0.4); // Hel's raven plume behind the ear
    if (L.head === 'hood') part(T([[18.6, 18.6], [18, 8.6], [20.2, 3.2], [25.4, 1], [30.2, 2.8], [32.2, 8], [31.6, 12.6], [27, 17.6]]), mix(L.cloth, '#1c1820', 0.35), 'cel', true);
    part(T([[21.4, 8.4], [23.8, 5], [28, 5], [30, 8], [30.2, 11.6], [29.6, 13.4], [27.2, 15.8], [26, 16.6], [24.4, 15.8], [22.2, 13.6]]), L.skin, 'flat', true);
    part(T(ell(22.6, 11.8, 0.9, 1.4, 8)), L.skin, 'flat', true, 0.4); // ear
    if (!idPass) { const p = g.getTransform().transformPoint(new DOMPoint(25.3 + hx, 11 + hy)); faceAt = [p.x / K, p.y / K]; }
    if (L.beard) part(T([[22.6, 12.6], [23.6, 16], [25.8, 18.2], [28.2, 16.6], [29.4, 13.8], [27.6, 15.2], [25.6, 15.6], [23.8, 13.2]]), hair, 'hair', true, 0.4);
    if (!covered) {
      part(T([...HAIR_BACK[L.style] ?? HAIR_BACK[0], ...FRINGE]), hair, 'hair', true);
      if (L.fem || L.style === 1) part(T([[22, 8.6], [23.6, 9.2], [23.6, 14.4], [22.8, 19.6], [21.4, 14.6]]), hair, 'hair', true, 0.4); // side lock over the ear
      if (L.style === 3) for (let i = 0; i < 6; i++) part(T(ell(21.6 - i * 0.5, 15.4 + i * 2.2, 1.3, 1.4, 8)), hair, 'hair', true, 0.4);
      shine([[21.4, 5.6], [25.4, 3.4], [29.4, 5]]);
    }
    const band = (col: string, w: number) => line(T([[21.4, 8], [25.6, 6.2], [30.6, 7]]), col, w);
    const wing = (x: number, y: number, s: number) => { // three white feathers sweeping back from (x, y)
      for (const [tx, ty] of [[-7.6, -6.4], [-8.6, -2.8], [-7.2, 0.6]] as Pt[]) part(T([[x, y - 0.8], [x + tx * s, y + ty * s], [x + (tx + 2) * s, y + (ty + 0.6) * s], [x + 0.4, y + 1]]), '#f2f0ec', 'cel', false, 0.4);
    };
    switch (L.head) {
      case 'helm': // winged helm: dome, gold brow band, plume crest, white wings, a lock of fringe below
        part(T([[24, 2.6], [20.6, -1.8], [15.6, -1.4], [19.4, 0.8], [16, 3], [21.6, 3.8]]), L.accent, 'soft');
        part(T([[20.2, 13.4], [19.4, 8], [20.8, 3.8], [25.2, 1.4], [29.6, 2.6], [31.6, 6.4], [31.6, 9.2], [29.6, 8.8], [24.4, 8.6], [23.2, 10.4], [23, 14.6], [20.8, 14.8]]), L.metal, 'metal');
        part(T([[30.4, 8.8], [31, 10.8], [29.6, 9.8], [28.6, 11], [27.4, 8.8]]), hair, 'hair', true, 0.4);
        band(L.trim, 0.7);
        wing(21.4, 6.6, 1);
        break;
      case 'hood':
        part(T([[18.8, 17.6], [18.6, 8.4], [20.6, 3.4], [25.4, 1.4], [30, 3.2], [32, 8.2], [31.2, 12], [30, 8.8], [27.2, 7.2], [24, 7.8], [22.8, 10], [22.8, 14.6], [23.8, 18.6], [20.6, 19.6]]), L.cloth, 'cel', true);
        part(T([[29.8, 8.6], [30.2, 10.6], [29, 9.6], [27.8, 10.8], [26.6, 8.4], [28, 7.6]]), hair, 'hair', true, 0.4); // fringe under the hood
        break;
      case 'circlet':
        band(L.trim, 0.6);
        part(T(ell(29.4, 6.8, 0.9, 0.9, 6)), L.accent, 'flat', true, 0);
        if (cls === 'archer') part(T([[21.6, 7.6], [16, -1], [17.4, -1.2], [22.4, 6.8]]), L.accent, 'cel', false, 0.4);
        break;
      case 'tiara':
        band(L.trim, 0.8);
        wing(21.6, 7.4, 0.8);
        part(T([[30.4, 6.6], [33.6, 2], [32.8, 5.4], [31, 8]]), '#f4f2ee', 'cel', false, 0.35);
        break;
      case 'band':
        band(L.accent, 0.9);
        part(T([[21.4, 7.6], [16.2, 9.2], [12.4, 13], [16.8, 10.8], [21.4, 9.2]]), L.accent, 'soft');
        break;
      case 'horns': {
        const bone = cls === 'brute' ? '#d8ccb0' : '#3a2f3a';
        if (cls === 'brute') part(T([[20.2, 13.4], [19.4, 8], [20.8, 3.8], [25.2, 1.4], [29.6, 2.6], [31.6, 6.4], [31.4, 9.4], [23.2, 9.2], [23, 14], [20.8, 14.2]]), L.metal, 'metal');
        else band('#3a2f3a', 0.8);
        part(T([[21.6, 5.4], [17.6, 3.6], [14.8, -0.8], [15.8, 4], [20.8, 7.8]]), bone, 'cel', true, 0.4);
        part(T([[28.8, 4], [31.8, 1], [34, -2.6], [33.4, 2.4], [30.2, 6.6]]), bone, 'cel', true, 0.4);
        if (cls === 'warlock') for (const x of [24, 26.8]) part(T([[x - 0.8, 6.4], [x, 2], [x + 0.8, 6.2]]), bone, 'flat', false, 0.35);
        break;
      }
      case 'crown': // Hel's spiked iron crown with a rune-blue gem
        part(T([[21.2, 7.6], [20.6, 1.6], [22.8, 4.6], [23.8, -0.8], [25.6, 4], [27.2, -1.6], [28.6, 3.6], [30.6, -0.2], [31, 6.8], [26, 6.2]]), L.trim, 'metal', true, 0.45);
        part(T(ell(27, 4.6, 0.9, 0.9, 6)), L.accent, 'flat', true, 0);
        break;
    }
  });
}

/** Hel-hound: a lean black wolf stalking head-low, hackles up. Legs swing about the hip in a trot (diagonal pairs). */
function hound(P: HoundPose) {
  const fur = '#3a3542', dark = '#24212a';
  g.translate(-2, GROUND - 86);
  const leg = (pts: Pt[], col: string, a: number) => about([pts[0][0] + P.lean * 0.5, pts[0][1] + P.bob], a, () => {
    const q = mv(pts, -pts[0][0], -pts[0][1]);
    for (let i = 1; i < q.length; i++) part(limb(q[i - 1], q[i], 2.6 - i * 0.55, 2.1 - i * 0.5), col);
    const [x, y] = q[q.length - 1]; part([[x - 1.2, y - 1.4], [x + 2.6, y - 0.6], [x + 2.8, y + 1.6], [x - 1.4, y + 1.6]], col, 'cel', true, 0.4);
  });
  about([9, 60], P.tail, () => part(mv([[0, -2], [-4, 0], [-6.4, 6], [-5.6, 11], [-3, 6.6], [0.6, 3.6]], P.lean * 0.5, P.bob), dark, 'soft')); // tail, carried low
  leg([[37, 60], [40, 70], [41.6, 79], [43, 84.6]], dark, P.swing); leg([[16, 60], [20, 70], [16, 77.6], [17.2, 84.6]], dark, -P.swing);
  g.save(); g.translate(P.lean, P.bob);
  part([[8, 60], [12, 55], [20, 54], [28, 53], [35, 50], [40, 51], [42.4, 57], [40.4, 64], [34, 67.6], [28, 65], [20, 65.6], [12, 66.4], [8, 64]], fur, 'soft');
  part(ell(13.4, 61.4, 4.6, 5.2, 10), fur, 'cel', true); // haunch
  g.restore();
  leg([[35, 60], [36.6, 70.4], [35.4, 79.6], [37, 84.8]], fur, -P.swing); leg([[13, 62], [17.4, 70.4], [12.6, 77.6], [13.6, 84.8]], fur, P.swing);
  g.save(); g.translate(P.lean, P.bob);
  part([[14, 55.6], [16.4, 49.6], [19, 54], [22.4, 47.6], [25, 52.6], [28.6, 45.6], [31, 51], [34.6, 44.4], [36.6, 50], [40, 46.4], [41, 53], [30, 55], [18, 56.6]], dark); // hackles
  g.translate(P.head[0], P.head[1]);
  about([38, 52], P.tilt, () => {
    g.translate(-38, -52);
    if (P.jaw) about([42, 53.6], P.jaw, () => { g.translate(-42, -53.6); part([[42, 53.4], [48.4, 53.8], [46, 56.4], [42.4, 56]], dark, 'cel', false); for (const x of [44, 46]) part([[x, 53.8], [x + 0.6, 52.6], [x + 1.2, 53.8]], '#f2ead8', 'flat', false, 0); });
    part([[36.6, 49.6], [40, 46], [44, 46.4], [46.4, 48.8], [49.6, 51], [49.4, 53.2], [45.4, 53.6], [42, 56], [37.6, 55.6]], fur, 'cel', true); // head, long muzzle
    part([[38.4, 47.4], [35.6, 40.6], [41, 46]], dark, 'cel', false, 0.45);
    if (!P.jaw) { part([[42.4, 53.8], [49, 53.4], [44.6, 56.4]], '#5a1a1a', 'flat', false, 0.35); for (const x of [43.6, 45.8]) part([[x, 53.7], [x + 0.6, 55.1], [x + 1.2, 53.6]], '#f2ead8', 'flat', false, 0); }
    else part([[42.4, 53.6], [49, 53.4], [46.4, 55.6]], '#6c2230', 'flat', false, 0);
    part(ell(49.2, 51.6, 0.8, 0.6, 6), '#141018', 'flat', true, 0);
    if (!idPass) { const p = g.getTransform().transformPoint(new DOMPoint(42.4, 49)); faceAt = [p.x / K, p.y / K]; }
  });
  g.restore();
}

// ---------- the pixel pipeline (canvas side) ----------

let hi: HTMLCanvasElement | null = null;
/**
 * Render `n` frames of fw x fh pixels: each frame is drawn twice at K x (colour, then part ids), downsampled, then the whole set
 * shares one palette of at most 16 master colours (`keep` always included) before dithering, cleanup and selective outlines.
 */
function pixelFrames(fw: number, fh: number, n: number, draw: (f: number) => void, keep: number[], ambient = false) {
  hi ??= document.createElement('canvas');
  hi.width = fw * K; hi.height = fh * K;
  g = hi.getContext('2d', { willReadFrequently: true })!;
  const downs: Down[] = [], faces: (Pt | null)[] = [];
  for (let f = 0; f < n; f++) {
    const bufs: Uint8ClampedArray[] = [];
    for (const pass of [false, true]) {
      idPass = pass; nextId = 0; faceAt = null;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, hi.width, hi.height);
      g.setTransform(K * U, 0, 0, K * U, 0, 0);
      g.lineJoin = 'round'; g.lineCap = 'round';
      draw(f);
      if (!pass) {
        faces.push(faceAt);
        if (ambient) { // cool violet falloff toward the feet, so the figure sits in the terrain (becomes dither, not a smear)
          g.setTransform(1, 0, 0, 1, 0, 0);
          const amb = g.createLinearGradient(0, hi.height * 0.5, 0, hi.height * 0.94);
          amb.addColorStop(0, 'rgba(26,20,34,0)'); amb.addColorStop(1, 'rgba(26,20,34,.32)');
          g.globalCompositeOperation = 'source-atop'; g.fillStyle = amb; g.fillRect(0, 0, hi.width, hi.height);
          g.globalCompositeOperation = 'source-over';
        }
      }
      bufs.push(g.getImageData(0, 0, hi.width, hi.height).data);
    }
    downs.push(downsample(bufs[0], bufs[1], hi.width, K, MASTER_RGB));
  }
  idPass = false;
  const counts = MASTER.map(() => 0);
  for (const d of downs) for (const v of d.img.px) if (v >= 0) counts[v]++;
  const kept = limitPalette(counts, 16, keep), pal = kept.map(i => MASTER_RGB[i]), ink = kept.indexOf(INK), dark = darkPartners(pal, ink);
  const imgs = downs.map(d => {
    const img = remap(d.img, MASTER_RGB, kept), soft = softMask({ ...d, img });
    return outline(dither(cleanup(img, soft), d.mean, soft, pal), d.id, dark, ink);
  });
  return { imgs, pal, kept, dark, faces };
}

/** A unit's sprite sheet: FRAMES frames of FW x FH in a row (see ANIM), plus its alpha for per-frame picking. */
export interface Sheet { canvas: HTMLCanvasElement; alpha: Uint8Array; pal: RGB[] }
const sheets = new Map<string, Sheet>();

/** Pixel-art sheet for a unit, facing right (foes mirrored to face left). Cached per (cls, seed, team, name). */
export function unitSheet(cls: ClassId, seed: number, team: Team, name = ''): Sheet {
  const key = `${cls}|${seed}|${team}|${name}`, hit = sheets.get(key);
  if (hit) return hit;
  const L = spriteLook(look(name, cls, team, seed), cls), hound_ = cls === 'stalker', P = poses(cls, cls === 'brute' ? 1.3 : L.fem ? 0.88 : 1), HP = houndPoses();
  const eye = hound_ ? 33 : nearest(hexRgb(L.eye), MASTER_RGB);
  const { imgs, pal, kept, dark, faces } = pixelFrames(FW, FH, FRAMES, f => {
    g.translate(-X0, 0);
    if (hound_) hound(HP[f]); else figure(cls, L, P[f]);
  }, [INK, WHITE, eye, ...(hound_ ? [34] : [nearest(hexRgb(L.skin), MASTER_RGB)])], true);
  const idx = (m: number) => kept.indexOf(m), ink = idx(INK), white = idx(WHITE), eyeI = idx(eye);
  const skin = idx(nearest(hexRgb(L.skin), MASTER_RGB)), shade = skin >= 0 ? dark[skin] : ink;
  const metalHi = idx(rampOf(...(tones(L.metal).map(hexRgb) as [RGB, RGB, RGB]))[0]);
  const c = document.createElement('canvas');
  c.width = FW * FRAMES; c.height = FH;
  const out = new ImageData(c.width, c.height);
  imgs.forEach((im, f) => {
    let img = cls === 'priest' || cls === 'mage' || cls === 'warlock' || metalHi < 0 ? im : glints(im, metalHi, white);
    const at2 = faces[f];
    if (at2) img = hound_ ? houndEye(img, at2, eyeI, idx(34)) : pixelFace(img, at2, L, cls, P[f].face, { ink, eye: eyeI, white, shade, skin });
    if (team === 'enemy') img = flipX(img);
    blit(img, pal, out.data, c.width, f * FW);
    // contact shadow: translucent ink under the feet (alpha below the pick threshold)
    for (let y = 58; y < 63; y++) for (let x = 20; x < 45; x++) {
      const dx = (x + 0.5 - (23.5 - X0) * U) / 10, dy = (y + 0.5 - GROUND * U - 0.5) / 2, o = (y * c.width + f * FW + x) * 4;
      if (dx * dx + dy * dy <= 1 && out.data[o + 3] === 0) { out.data.set(pal[ink], o); out.data[o + 3] = 88; }
    }
  });
  c.getContext('2d')!.putImageData(out, 0, 0);
  const alpha = new Uint8Array(c.width * c.height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = out.data[i * 4 + 3];
  const sheet = { canvas: c, alpha, pal };
  sheets.set(key, sheet);
  return sheet;
}

/**
 * Hand-placed anime face at sprite scale: near eye 2x3 (lash row, catch-light over the iris), far eye 1x3 at the cheek, brows by mood
 * (only on bare skin, never over the fringe), a 1 px mouth (open on the shout frame), eyes squeezed shut on the hit frame.
 */
function pixelFace(img: Ix, at: Pt, L: Look, cls: ClassId, mood: 0 | 1 | 2, c: { ink: number; eye: number; white: number; shade: number; skin: number }): Ix {
  const px = img.px.slice(), ex = Math.round(at[0]) - 1, ey = Math.round(at[1]) - 1;
  const ok = (x: number, y: number) => x >= 0 && y >= 0 && x < img.w && y < img.h && px[y * img.w + x] >= 0;
  const set = (x: number, y: number, v: number) => { if (v >= 0 && ok(x, y)) px[y * img.w + x] = v; };
  const onSkin = (x: number, y: number, v: number) => { if (ok(x, y) && px[y * img.w + x] === c.skin) set(x, y, v); };
  const near = [ex, ex + 1], far = ex + 4;
  if (cls === 'brute' || cls === 'warlock') { // glowing slits under a heavy brow
    near.forEach(x => { set(x, ey, c.ink); set(x, ey + 1, c.eye); }); set(far, ey, c.ink); set(far, ey + 1, c.eye);
    set(ex + 3, ey + 4, c.ink);
  } else if (mood === 2) { // squeezed shut: > <
    set(ex, ey + 1, c.ink); set(ex + 1, ey + 2, c.ink); set(ex + 1, ey, c.ink); set(far, ey + 1, c.ink);
    set(ex + 3, ey + 4, c.ink); set(ex + 3, ey + 5, c.shade);
  } else {
    near.forEach(x => set(x, ey, c.ink)); set(far, ey, c.ink);
    set(ex, ey + 1, c.white); set(ex + 1, ey + 1, c.eye); set(far, ey + 1, c.eye);
    near.forEach(x => set(x, ey + 2, c.eye)); set(far, ey + 2, c.eye);
    if (L.fem) set(ex - 1, ey, c.ink); // lash flick
    set(ex + 3, ey + 4, mood === 1 ? c.ink : c.shade);
    if (mood === 1) set(ex + 3, ey + 5, c.shade);
  }
  const m = L.mood; // stern brows dip toward the nose, sad ones lift there
  if (mood !== 2) for (const [x, y] of m > 0.35 ? [[ex, ey - 2], [ex + 1, ey - 1]] : m < -0.35 ? [[ex, ey - 1], [ex + 1, ey - 2]] : [[ex, ey - 2], [ex + 1, ey - 2]]) onSkin(x, y, c.shade);
  if (L.scar && mood !== 2) onSkin(ex + 2, ey + 2, c.shade);
  return { ...img, px };
}
function houndEye(img: Ix, at: Pt, ember: number, flame: number): Ix {
  const px = img.px.slice(), x = Math.round(at[0]), y = Math.round(at[1]), p = y * img.w + x;
  if (px[p] >= 0) px[p] = flame;
  if (px[p + 1] >= 0) px[p + 1] = ember;
  return { ...img, px };
}

// ---------- props ----------

export type PropKind = 'tree' | 'beam' | 'reeds' | 'runestone' | 'banner';
export const STAGE_PROPS: PropKind[][] = [['tree', 'beam'], ['tree', 'reeds'], ['runestone', 'banner']];
const PROP_SIZE: Record<PropKind, [number, number]> = { tree: [48, 72], beam: [40, 40], reeds: [24, 28], runestone: [24, 36], banner: [24, 60] };
const props = new Map<string, HTMLCanvasElement>();

/** Pixel-art billboard prop, same pipeline as the units. The canvas's bottom-centre pixel row (2 px up) is where it stands. */
export function propSprite(kind: PropKind, seed: number, stage: number): HTMLCanvasElement {
  const key = `${kind}|${seed}|${stage}`, hit = props.get(key);
  if (hit) return hit;
  const [fw, fh] = PROP_SIZE[kind], r = rng(seed);
  const { imgs, pal } = pixelFrames(fw, fh, 1, () => {
    g.translate(fw / U / 2, fh / U - 3); // origin: ground centre, y up is negative
    drawProp(kind, r, stage);
  }, [INK, ...(stage === 0 ? [33] : stage === 2 ? [35] : [])]);
  const c = document.createElement('canvas');
  c.width = fw; c.height = fh;
  const out = new ImageData(fw, fh);
  blit(imgs[0], pal, out.data, fw);
  c.getContext('2d')!.putImageData(out, 0, 0);
  props.set(key, c);
  return c;
}

function drawProp(kind: PropKind, r: () => number, stage: number) {
  const j = (a: number) => (r() - 0.5) * a;
  if (kind === 'tree') { // dead tree: charred with embers (steading) or a gallows tree with a rope (fen)
    const bark = stage === 0 ? '#3a2820' : '#463b44', lean = j(6);
    const branch = (a: Pt, ang: number, len: number, w: number, depth: number) => {
      const b: Pt = [a[0] + Math.cos(ang) * len, a[1] + Math.sin(ang) * len];
      part(limb(a, b, w, w * 0.45), bark);
      if (depth) for (const s of [-1, 1]) if (r() < 0.85) branch(lerp(a, b, 0.55 + r() * 0.4), ang + s * (0.45 + r() * 0.35), len * (0.55 + r() * 0.2), w * 0.55, depth - 1);
    };
    part([[-5, 0], [-3, -10], [-2.4 + lean * 0.3, -40], [2.4 + lean * 0.3, -40], [3, -10], [6, 0]], bark);
    for (const [x, y, w] of [[-7, 0, 2], [7, 0, 2]]) part(limb([x * 0.4, y - 2], [x, y], w, 0.6), bark); // roots
    branch([lean * 0.3, -38], -Math.PI / 2 + j(0.3), 30, 2.4, 3);
    branch([-1, -30], -2.3, 18, 1.8, 2);
    branch([1, -26], -0.7, 20, 1.8, 2);
    if (stage === 0) for (let i = 0; i < 4; i++) { const y = -4 - r() * 30; line([[-1.5 + j(2), y], [1 + j(2), y - 2]], i % 2 ? '#e0642a' : '#ffc65e', 1.2); }
    if (stage === 1) { line([[14, -50], [14, -34]], '#b88c58', 1.2, 0.3); part(ell(14, -31.5, 2.2, 2.8, 10), '#b88c58', 'cel', false, 0.4); part(ell(14, -31.5, 1, 1.6, 8), '#16121c', 'flat', false, 0); line([[3, -52], [16, -50.5]], bark, 1.8, 0.4); }
  } else if (kind === 'beam') { // remains of a burnt longhouse frame: two charred posts, a fallen crossbeam, live embers
    const h1 = 36 + j(6), h2 = 20 + j(6);
    part([[-13, 0], [-12.6, -h1], [-9.4, -h1 - 1.6], [-8.6, 0]], '#3a2820');
    part([[8.6, 0], [8.8, -h2], [10, -h2 + 2], [11.4, -h2 - 1], [12.6, 0]], '#2c2433');
    part(limb([-13.5, -h1 + 7], [14, -3], 2.6, 2.2), '#3a2820');
    for (let i = 0; i < 5; i++) { const t = 0.15 + i * 0.17, x = -13.5 + 27.5 * t, y = -h1 + 7 + (h1 - 10) * t; line([[x - 1, y + j(1)], [x + 1.4, y - 0.6]], i % 2 ? '#e0642a' : '#ffc65e', 1.2); }
    line([[-11.6, -h1 + 12], [-10.4, -h1 + 15]], '#e0642a', 1.2);
  } else if (kind === 'reeds') {
    for (let i = 0; i < 7; i++) {
      const x = -9 + i * 3 + j(2), h = 18 + r() * 16, bend = j(8);
      part([[x - 0.9, 0], [x + bend, -h], [x + 0.9, 0]], ['#435630', '#6a8248', '#a0b46a'][i % 3], 'flat', false); // flat greens: a cel ramp on blades this thin turns violet
      if (i % 3 === 1) part(ell(x + bend * 0.85, -h * 0.82, 1.3, 3.4, 8), '#5e402c', 'cel', true, 0.4); // cattail
    }
  } else if (kind === 'runestone') {
    part([[-11, 0], [-12, -22], [-8, -40], [3, -44], [10, -36], [12, -14], [11, 0]], '#66748a');
    part([[-8, -40], [3, -44], [10, -36], [4, -38], [-3, -36]], '#ece2cc', 'cel', false, 0); // frost cap
    for (const [a, b] of [[[-2, -32], [-2, -8]], [[-2, -30], [5, -24]], [[-2, -22], [5, -16]], [[4, -12], [-4, -6]]] as [Pt, Pt][]) line([a, b], '#8ee4f0', 1.3);
  } else { // banner: iron pole, tattered cloth in the hall's plum with a gold Hel sigil
    line([[0, 0], [0, -84]], '#3c4658', 1.8, 0.4);
    line([[-1, -80], [16, -80]], '#3c4658', 1.4, 0.4);
    part([[1, -79], [15, -79], [15, -40], [12, -34], [10, -42], [7, -32], [4, -40], [1, -36]], '#5c4078', 'soft');
    part(ell(8, -64, 3.4, 3.4, 10), '#e6c46a', 'cel', false, 0.4);
    part(ell(8, -64, 1.6, 1.6, 8), '#5c4078', 'flat', false, 0);
  }
}
