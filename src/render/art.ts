// Procedural character art, no image assets. Sprites are vector parts (canvas paths, hard-stop cel gradients, ink lines)
// drawn at 2x and cached per unit; a Look (palette, hair, headwear) is shared with the SVG portraits so a character matches.
import { ClassId, hashStr, rng } from '../core/game';

export type Team = 'ally' | 'enemy';
export type Pt = [number, number];
export type Head = 'bare' | 'band' | 'helm' | 'hood' | 'circlet' | 'tiara' | 'horns';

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

const SKIN = ['#f0cfb8', '#f3dccb', '#e2b89c', '#d2a283', '#b98466'];
const HAIR = ['#2e2630', '#5a3a2c', '#8e3a2c', '#c9a86a', '#d8cfbd', '#4a4660', '#6e5040'];
const EYES = ['#4f7fa8', '#5f8a4a', '#7a5a3a', '#6a6a8a', '#4fa6b8', '#8a6a9a'];
// per class: ally cloths, enemy cloths, headwear options
const CLASS_LOOK: Record<ClassId, [string[], string[], Head[]]> = {
  swordsman: [['#3c4f6e', '#4a5a72'], ['#3a2a32', '#4a2630'], ['bare', 'band']],
  knight: [['#455a7a', '#56607a'], ['#6e2430', '#3a2a32'], ['helm']],
  archer: [['#5f8a4a', '#4f7a5a'], ['#4a3a2a'], ['circlet', 'hood']],
  mage: [['#7a5cb0', '#5a4a90'], ['#4a2f55'], ['hood', 'circlet']],
  priest: [['#f2efe8'], ['#d8d0c0'], ['tiara']],
  brute: [['#4a4a52'], ['#3a2f3a', '#4a2f55'], ['horns']],
  skirmisher: [['#4a5a4a'], ['#6e2430', '#2f2a33'], ['hood']],
  warlock: [['#4a2f55'], ['#4a2f55', '#3a2440'], ['horns']],
  stalker: [['#2d2a33'], ['#2d2a33'], ['bare']],
};
/** Fixed looks for the named cast: the same person always looks the same, in sprite and portrait, on either side. */
const CAST: Record<string, Partial<Look>> = {
  Wylfred: { fem: false, old: false, beard: false, scar: true, mood: 1, skin: '#f0cfb8', hair: '#8e3a2c', eye: '#5d8fb0', style: 0, cloth: '#3c4f6e', head: 'bare' },
  Ylva: { fem: true, old: false, scar: false, mood: 0.4, skin: '#f3dccb', hair: '#c9a86a', eye: '#5f8a4a', style: 3, cloth: '#5f8a4a', head: 'circlet' },
  Orm: { fem: false, old: true, beard: true, scar: false, mood: -0.2, skin: '#e2b89c', hair: '#c8c4bc', eye: '#7a6a9a', style: 1, cloth: '#6a50a0', head: 'hood' },
  Hild: { fem: true, old: false, scar: false, mood: -0.6, skin: '#f3dccb', hair: '#e4dccb', eye: '#5b84b8', style: 1, cloth: '#f2efe8', head: 'tiara' },
  Bersi: { fem: false, old: false, beard: true, scar: true, mood: 0.8, skin: '#d2a283', hair: '#5a3a2c', eye: '#7a5a3a', style: 0, cloth: '#455a7a', head: 'helm' },
  Svala: { fem: true, old: false, scar: false, mood: 0.6, skin: '#f0cfb8', hair: '#2e2a3a', eye: '#4fa6b8', style: 2, cloth: '#3e4a78', head: 'circlet' },
  Hel: { fem: true, old: false, beard: false, scar: false, mood: 0.7, skin: '#ece6e2', hair: '#16141c', eye: '#7fe8f0', style: 1, cloth: '#1b1a24', metal: '#4a4458', trim: '#8a7fa8', accent: '#6fd6e0' },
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
    accent: ally ? '#4fa6b8' : '#b0303c', head: pick(r, heads),
    ...CAST[name],
  };
}

// ---------- canvas drawing kit ----------

const DW = 48, DH = 92, S = 2, GROUND = 90; // design units; the canvas is DW*S x DH*S, feet at GROUND
export const SPRITE_FOOT = (DH - GROUND) / DH; // sprite anchor (fraction from the bottom)
let g: CanvasRenderingContext2D;
type Mat = 'cel' | 'metal' | 'soft' | 'flat';

function shape(pts: Pt[], smooth: boolean) {
  const p = new Path2D(), n = pts.length, m = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (!smooth) pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  else { p.moveTo(...m(pts[n - 1], pts[0])); pts.forEach((q, i) => p.quadraticCurveTo(q[0], q[1], ...m(q, pts[(i + 1) % n]))); }
  p.closePath();
  return p;
}
/** Filled part with a diagonal light-from-upper-left ramp: hard 3-tone cel, banded metal (white glint + reflected light) or soft cloth. */
function part(pts: Pt[], col: string, mat: Mat = 'cel', smooth = mat === 'soft', ink = 0.5) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs) + 0.01, y0 = Math.min(...ys), y1 = Math.max(...ys);
  const [hi, mid, sh] = tones(col), gr = g.createLinearGradient(x0, y0, x1, y0 + (x1 - x0) * 0.3); // near-horizontal: forms read as cylinders lit from the left
  const stops: [number, string][] = mat === 'metal'
    ? [[0, hi], [0.18, hi], [0.18, '#ffffff'], [0.25, '#ffffff'], [0.25, mid], [0.6, mid], [0.6, sh], [1, sh]]
    : mat === 'soft' ? [[0, hi], [0.4, mid], [1, sh]] : [[0, hi], [0.24, hi], [0.24, mid], [0.6, mid], [0.6, sh], [1, sh]];
  for (const [o, c] of stops) gr.addColorStop(o, c);
  const p = shape(pts, smooth);
  g.fillStyle = mat === 'flat' ? col : gr;
  g.fill(p);
  if (ink) { g.lineWidth = ink; g.strokeStyle = OUT; g.stroke(p); }
}
function line(pts: Pt[], col: string, w: number, ink = 0) {
  g.beginPath();
  pts.length === 3 ? (g.moveTo(...pts[0]), g.quadraticCurveTo(...pts[1], ...pts[2])) : pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (ink) { g.strokeStyle = OUT; g.lineWidth = w + ink * 2; g.stroke(); }
  g.strokeStyle = col; g.lineWidth = w; g.stroke();
}
const limb = (a: Pt, b: Pt, wa: number, wb: number): Pt[] => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
  return [[a[0] + nx * wa, a[1] + ny * wa], [b[0] + nx * wb, b[1] + ny * wb], [b[0] - nx * wb, b[1] - ny * wb], [a[0] - nx * wa, a[1] - ny * wa]];
};
const ell = (x: number, y: number, rx: number, ry: number, n = 12): Pt[] =>
  Array.from({ length: n }, (_, i) => [x + rx * Math.cos((i / n) * 2 * Math.PI), y + ry * Math.sin((i / n) * 2 * Math.PI)]);
const mv = (pts: Pt[], dx: number, dy: number): Pt[] => pts.map(([x, y]) => [x + dx, y + dy]);
function glow(col: string, f: () => void) { g.shadowColor = col; g.shadowBlur = 7; f(); g.shadowBlur = 0; }

// ---------- sprites ----------

const cache = new Map<string, HTMLCanvasElement>();

/** Tall (~7.5 heads) cel-shaded figure facing right (enemies mirrored to face left). Cached per unit look. */
export function unitSprite(cls: ClassId, seed: number, team: Team, name = ''): HTMLCanvasElement {
  const key = `${cls}|${seed}|${team}|${name}`;
  let c = cache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = DW * S; c.height = DH * S;
  g = c.getContext('2d')!;
  // ponytail: foes are mirrored wholesale, so their light comes from the upper right; a second light pass if anyone notices
  g.setTransform(team === 'enemy' ? -S : S, 0, 0, S, team === 'enemy' ? DW * S : 0, 0);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const L = look(name, cls, team, seed);
  if (cls === 'stalker') hound(); else figure(cls, L);
  // ambient: cool violet falloff toward the feet, so the figure sits in the muted terrain instead of floating on it
  g.setTransform(1, 0, 0, 1, 0, 0);
  const amb = g.createLinearGradient(0, 0, 0, c.height);
  amb.addColorStop(0.45, 'rgba(42,34,56,0)'); amb.addColorStop(1, 'rgba(42,34,56,.38)');
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = amb; g.fillRect(0, 0, c.width, c.height);
  // silhouette ink: the figure's own alpha, darkened, stamped one pixel out in 8 directions behind it
  const sil = document.createElement('canvas');
  sil.width = c.width; sil.height = c.height;
  const sg = sil.getContext('2d')!;
  sg.drawImage(c, 0, 0);
  sg.globalCompositeOperation = 'source-in';
  sg.fillStyle = OUT; sg.fillRect(0, 0, c.width, c.height);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-over';
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) g.drawImage(sil, dx * 1.3, dy * 1.3);
  g.fillStyle = 'rgba(16,10,8,.38)'; // contact shadow
  g.beginPath(); g.ellipse((DW / 2) * S, (GROUND + 0.4) * S, 10 * S, 2.2 * S, 0, 0, Math.PI * 2); g.fill();
  g.globalCompositeOperation = 'source-over';
  cache.set(key, c);
  return c;
}

function figure(cls: ClassId, L: Look) {
  const robed = cls === 'mage' || cls === 'priest' || cls === 'warlock', armored = cls === 'swordsman' || cls === 'knight' || cls === 'brute';
  const big = cls === 'brute', ranger = cls === 'archer' || cls === 'skirmisher', caped = cls === 'swordsman' || cls === 'knight';
  const k = big ? 1.3 : L.fem ? 0.88 : 1, X = (x: number) => 23.5 + (x - 23.5) * k, W = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [X(x), y]);
  const hx = big ? 2 : 0, hy = big ? 4 : L.fem ? 1 : 0; // head offset: the draugr hunches forward
  const under = mix(L.cloth, '#1a1620', 0.55), leather = big ? '#4a3a34' : '#6b4f3a', wood = '#6b4a2b', hair = L.hair, [, , skinSh] = tones(L.skin);
  const capeCol = mix(L.accent, L.accent === '#4fa6b8' ? '#1c2434' : '#1a1018', 0.45);
  g.translate(0, GROUND - 86); // geometry below is authored with the ground at y=86

  // ---- back layer: cape, veil, quiver, long hair
  if (caped || big) {
    const hem: Pt[] = big ? [[30, 70], [26, 74], [23, 69], [19, 75], [15, 70], [11, 76], [8, 68]] : [[30, 76], [24, 80], [16, 81.5], [9, 84], [3.5, 80]];
    part(W([[18, 19.5], [29, 19.5], [31, 32], [31.5, 52], ...hem, [8, 64], [12, 44], [15, 28]]), big ? '#3a3036' : capeCol, 'soft', !big);
    if (!big) part(W([[15, 28], [12, 44], [8, 64], [3.5, 80], [6.4, 80.4], [10.6, 64], [14.2, 44], [16.6, 28]]), mix(L.accent, '#e8e4dc', 0.15), 'flat', true, 0);
  }
  if (cls === 'skirmisher') part(W([[18, 19.5], [29, 19.5], [30, 30], [26, 36], [22, 33], [18, 39], [15, 33], [11, 37], [14, 26]]), mix(L.accent, '#1a1018', 0.4), 'soft', false);
  if (cls === 'archer') part(W([[17.5, 19.5], [29, 19.5], [30, 31], [22, 37], [14, 40], [11, 36], [15, 26]]), mix(L.cloth, '#1c2028', 0.3), 'soft');
  if (cls === 'warlock') part([[21 + hx, 6], [17, 10], [14, 24], [9, 40], [12, 44], [16, 32], [20, 20]], mix(L.cloth, '#000000', 0.2), 'soft');
  if (ranger) {
    part(W([[14.6, 13.5], [18, 12.4], [21, 31], [18, 32]]), leather);
    for (const x of [15.4, 16.8, 18.2]) part([[X(x), 13], [X(x) - 1, 8.6], [X(x) + 0.6, 9.6], [X(x) + 1, 13]], x === 16.8 ? L.accent : '#e8e0cc', 'flat', false, 0.4);
  }
  const hb = L.style === 1 ? [[21, 7], [24.5, 4.4], [28.5, 6], [28, 11], [25, 19], [21.5, 29], [16, 36], [13.4, 33.5], [16.6, 25], [18.4, 16], [19.8, 10]]
    : L.style === 2 ? [[21, 5.6], [17.4, 6.4], [13.6, 10.6], [10.4, 17], [8, 23], [11.6, 18], [15.2, 13.6], [18.6, 10.6], [21, 9]] : null;
  if (hb && L.head !== 'hood' && L.head !== 'helm') part(mv(hb as Pt[], hx, hy), hair, 'cel', true);

  // ---- far arm (behind the torso)
  const farHand: Pt = cls === 'archer' || cls === 'skirmisher' ? [37, 31] : cls === 'knight' ? [33, 34] : [X(31.2), 41];
  if (robed) part(W([[28.6, 21.4], [31.6, 24], [33.6, 36], [34.6, 42.4], [30.4, 43], [29, 34]]), mix(L.cloth, '#2a2238', 0.25), 'soft');
  else {
    const elbow: Pt = ranger ? [X(32.4), 27.4] : [X(31.6), 31.5];
    part(limb([X(29), 22.5], elbow, 2.1 * k, 1.8 * k), under);
    part(limb(elbow, farHand, 1.9 * k, 1.6 * k), armored ? L.metal : leather, armored ? 'metal' : 'cel');
  }

  // ---- legs and lower garment
  if (!robed) {
    for (const [hipX, kneeX, ankX] of [[26, 28, 30.2], [20.5, 18.6, 16.6]]) { // A-stance, weight on the near leg
      part(limb([X(hipX), 43], [X(kneeX), 64], 2.6 * k, 2.1 * k), under);
      part(limb([X(kneeX), 63], [X(ankX), 82], 2.3 * k, 1.7 * k), under);
      const a = X(ankX), boot: Pt[] = [[a - 2.1, 67], [a + 1.9, 67], [a + 1.7, 81.6], [a + 4.8, 84.4], [a + 4.8, 86.4], [a - 2.2, 86.4], [a - 2.3, 80]];
      part(boot, leather);
      if (armored) { part(limb([X(kneeX) + 0.3, 65], [a + 0.5, 81], 2 * k, 1.5 * k), L.metal, 'metal'); part(ell(X(kneeX), 64, 2 * k, 1.7), L.metal, 'metal', true); }
    }
    if (armored) {
      const hem: Pt[] = big ? [[31.5, 56], [28, 54], [26, 59], [22, 55], [19, 60], [16, 55]] : [[31.5, 50], [30, 58], [23.5, 60], [16.5, 58]];
      part(W([[17.6, 34], [29, 34], ...hem, [15.5, 50]]), under, 'soft', false);
      if (!big) {
        part(W([[21, 34], [27.5, 34], [28.6, 63], [25, 65.5], [21.5, 63]]), L.cloth, 'cel', false);
        line(W([[21.6, 36], [22, 62.4], [25, 64.6], [28, 62.4], [27.2, 36]]), L.trim, 0.45);
      }
    } else part(W([[17.8, 34], [29, 34], [30.5, 52], [26, 50.6], [23, 54], [19.6, 51.4], [16, 52]]), L.cloth, 'cel');
  } else {
    part(W([[18.6, 33], [28.4, 33], [30.4, 48], [34.6, 80], [33, 86.6], [22, 87], [10, 86.6], [7.4, 84], [12, 66], [16, 46]]), L.cloth, 'soft'); // flares, hem trails left
    line(W([[33.6, 84], [30, 86], [21, 86.2], [10.6, 85.6], [8, 83.6]]), L.trim, 0.7);
    for (const [x0, x1] of [[21, 15], [24.5, 22], [27.5, 30.5]]) line(W([[x0, 38], [(x0 + x1) / 2 + 1, 62], [x1, 85]]), tones(L.cloth)[2], 0.45);
    if (cls === 'priest') for (const x of [21.6, 25.6]) part(W([[x, 21], [x + 1.8, 21], [x + 2.6, 70], [x + 0.6, 70]]), L.trim, 'cel', false, 0.4);
  }

  // ---- torso and sash
  const chest = W([[17, 21], [29.8, 21], [30.4, 27.5], [28.6, 35], [18.6, 35], [16.8, 28]]);
  part(chest, armored ? L.metal : robed ? L.cloth : cls === 'archer' ? '#7a5c44' : leather, armored ? 'metal' : robed ? 'soft' : 'cel');
  if (armored) line([[X(25.6), 22], [X(25.2), 34]], tones(L.metal)[2], 0.5);
  if (ranger) line(W([[18, 21.4], [29.4, 33]]), '#3a2a22', 0.9);
  if (big) part(W([[16, 21.5], [18, 17.6], [19.6, 20.2], [21, 16.6], [23, 19.4], [25, 16.4], [26.8, 19.2], [29, 16.8], [30, 20.8], [31.6, 18.8], [31, 23.4], [16, 24]]), '#5a4e48');
  part(W([[17.8, 33.4], [29, 33.4], [29, 36.4], [17.8, 36.4]]), L.accent, 'cel', false, 0.4);
  part(W([[18.6, 35], [16.4, 44], [12.6, 50], [14.2, 44], [16.6, 36]]), L.accent, 'soft');
  if (cls === 'mage' || cls === 'warlock') { // layered shoulder mantle with a trimmed scalloped edge
    const mt = W([[15.4, 20.6], [30.8, 20.6], [31.8, 26.4], [27.4, 28.6], [23.2, 27], [19, 29.4], [14.4, 27.4]]);
    part(mt, mix(L.cloth, '#1c1824', 0.35), 'cel', true);
    line(mt.slice(2), L.trim, 0.45);
  }

  // ---- head
  part(limb([24.6 + hx, 15 + hy], [24.8 + hx * 0.5, 21], 1.5, 1.7), L.skin);
  head(L, hx, hy, cls, skinSh);

  // ---- front gear on the far side: shield or bow, then the far hand
  if (cls === 'knight') {
    const sh: Pt[] = [[27.4, 24], [36.4, 23], [37.8, 29], [35.5, 40], [31, 47], [28.5, 41], [27.4, 31]];
    part(sh, L.metal, 'metal');
    part(mv(sh.map(([x, y]) => [32.6 + (x - 32.6) * 0.78, 33 + (y - 33) * 0.82] as Pt), 0, 0), L.cloth, 'cel', false, 0.4);
    line([[30.2, 29], [32.6, 33.6], [35.2, 28.4]], L.accent, 1.1);
    line([[32.6, 31], [32.6, 42]], L.trim, 0.6);
  }
  if (ranger) {
    const top: Pt = cls === 'archer' ? [36, 6] : [36.4, 16], bot: Pt = cls === 'archer' ? [36, 58] : [36.4, 48];
    line([top, bot], '#e8e0cc', 0.3);
    line([top, [cls === 'archer' ? 45 : 43, 32], bot], wood, 1.3, 0.45);
    part(ell(farHand[0] + 0.4, farHand[1], 1.4, 1.5), leather);
  }

  // ---- near arm, weapon, hand, pauldron
  const sh: Pt = [X(17.6), 22.5];
  const hand: Pt = cls === 'knight' ? [12.2, 40] : robed ? [12.9, 44] : big ? [X(13), 41] : ranger ? [X(15.6), 43] : [X(18.4), 42.4];
  const elbow: Pt = [X(15) - (robed ? 0.6 : 0), robed ? 31.5 : 32.5];
  if (cls === 'knight') { // spear with a team pennant
    line([[12, 86], [12, 6]], wood, 1, 0.45);
    part([[12, -0.8], [13.6, 4.4], [12, 8.2], [10.4, 4.4]], L.metal, 'metal');
    part([[11.4, 8.6], [3.6, 9.4], [7, 11.2], [3.2, 13.8], [11.4, 14]], L.accent, 'soft');
  }
  if (robed) {
    const shaft: Pt[] = [[12.6, 86], [13.6, 5]];
    line(shaft, cls === 'priest' ? L.trim : cls === 'warlock' ? '#3a2e2a' : wood, 1, 0.45);
    if (cls === 'priest') {
      for (const s of [-1, 1]) part([[13.6, 5], [13.6 + s * 6.4, 0.6], [13.6 + s * 5, 3.6], [13.6 + s * 6, 5], [13.6 + s * 2.4, 6.6]], '#f4f2ee', 'cel', false, 0.4);
      glow('#fff2b0', () => part(ell(13.6, 4.4, 2.2, 2.2), L.trim, 'cel', true, 0.45));
    } else if (cls === 'warlock') {
      line([[13.6, 5], [12, 1.4], [9, 2.4], [9.6, 6]], '#3a2e2a', 1, 0.45);
      glow(L.eye, () => part(ell(9.8, 8.4, 1.6, 1.6), L.eye, 'cel', true, 0.4));
    } else {
      line([[13.6, 5.4], [10.6, 2], [11.4, -0.4]], L.trim, 0.6);
      line([[13.6, 5.4], [16.6, 2], [15.8, -0.4]], L.trim, 0.6);
      glow('#8fd8ff', () => part(ell(13.6, 3, 1.7, 1.9), '#8fd8ff', 'cel', true, 0.4));
    }
    part(W([[16.4, 21], [20, 23.4], [19.4, 31], [20.4, 38.4], [17.6, 43.4], [11, 44.6], [9, 42.4], [13.2, 31]]), L.cloth, 'soft'); // bell sleeve
    line(W([[20.4, 38.4], [17.6, 43.4], [11, 44.6], [9, 42.4]]), L.trim, 0.55);
  } else {
    part(limb(sh, elbow, 2.2 * k, 2 * k), armored ? under : L.cloth);
    part(limb(elbow, hand, 2.2 * k, 1.8 * k), armored ? L.metal : leather, armored ? 'metal' : 'cel');
  }
  if (cls === 'swordsman') {
    // low guard: blade angled down and forward across the legs, the brightest diagonal in the silhouette
    part(limb([hand[0] + 1.2, hand[1] + 1.2], [38.6, 70], 1, 0.2), L.metal, 'metal');
    line([[hand[0] + 2, hand[1] + 1.4], [37.6, 69]], '#ffffff', 0.25);
    part(limb([hand[0] - 0.6, hand[1] + 2.8], [hand[0] + 2.4, hand[1] - 0.6], 0.5, 0.5), L.trim);
    part(limb([hand[0] + 0.6, hand[1] + 0.6], [hand[0] - 1.6, hand[1] - 1.6], 0.55, 0.55), '#3a2a22');
    part(ell(hand[0] - 2, hand[1] - 2, 0.9, 0.9, 8), L.trim);
  }
  if (big) {
    line([[8.6, 84], [12, 6]], wood, 1.4, 0.45);
    part([[11.6, 6.6], [4.6, 2], [1.6, 9], [2.6, 16.5], [6, 20], [11.8, 14.6]], L.metal, 'metal');
    line([[4.6, 2.6], [2.2, 9], [3.1, 16.2], [6.2, 19.2]], '#e8e4ea', 0.5);
    part([[11.4, 6], [12.4, 0.4], [13, 6]], L.metal, 'metal', false, 0.4);
  }
  if (cls === 'skirmisher') part(limb([X(27.6), 36], [X(31), 42.6], 0.55, 0.15), L.metal, 'metal', false, 0.35);
  part(ell(hand[0], hand[1], 1.5 * k, 1.7, 10), armored ? leather : L.skin, 'cel', true);
  if (armored) {
    const pa = W([[12.4, 19.4], [18.6, 17.8], [21.8, 21.4], [20.8, 26], [15.6, 28.4], [9.6, 29.4], [11.4, 24.4]]);
    part(W([[11.6, 25], [18, 26.4], [17.8, 30], [13, 31.2], [10, 30]]), L.metal, 'metal', true);
    part(pa, L.metal, 'metal', true);
    line([pa[4], pa[5]], L.trim, 0.6);
    line([[X(12.4), 20.4], [X(18.4), 18.8]], L.trim, 0.5);
    if (big) for (const [x, y] of [[13, 19.6], [16.6, 18.4], [20, 19]] as Pt[]) part([[X(x) - 1, y + 0.6], [X(x), y - 3.4], [X(x) + 1, y + 0.4]], '#d8ccb0', 'cel', false, 0.4);
  }
}

/** Head, face and hair front + headwear; (hx, hy) offsets it from the standard position. */
function head(L: Look, hx: number, hy: number, cls: ClassId, skinSh: string) {
  const T = (pts: Pt[]) => mv(pts, hx, hy), hair = L.hair;
  if (L.head === 'hood') part(T([[19.6, 17], [19, 8], [21.4, 4], [25.6, 2.6], [29.6, 4.6], [31, 9], [30.4, 13], [26, 17]]), mix(L.cloth, '#1c1820', 0.3), 'cel', true);
  const face = T([[21.3, 9], [24, 6.6], [27.8, 7.2], [29.1, 10.4], [28.7, 12.2], [29.2, 13.1], [27.7, 15.3], [25.6, 16.7], [23.2, 15.7], [21.6, 13]]);
  const cap = T([[20.8, 14], [20.1, 8.6], [21.8, 5.5], [25.4, 4.1], [28.9, 5.4], [30.3, 8.6], [29.3, 8.3], [29.4, 10.4], [27.6, 8.5], [26.8, 10.6], [25.5, 8.4], [24, 10.8], [23, 9.2], [22.6, 13.6]]);
  part(face, L.skin, 'cel', true);
  g.save(); g.clip(shape(face, true)); part(mv(cap, 0.5, 1.1), skinSh, 'flat', false, 0); g.restore(); // fringe shadow
  part(T(ell(22.4, 11.9, 0.9, 1.4, 8)), L.skin, 'cel', true, 0.4);
  const glowEyes = cls === 'brute' || cls === 'warlock';
  for (const [x, rx] of [[25.6, 0.9], [28.15, 0.55]]) {
    if (glowEyes) glow(L.eye, () => part(T(ell(x, 11.4, rx, 0.5, 8)), L.eye, 'flat', true, 0));
    else { part(T(ell(x, 11.4, rx, 0.7, 8)), OUT, 'flat', true, 0); part(T(ell(x + 0.15, 11.6, rx * 0.45, 0.35, 6)), L.eye, 'flat', true, 0); }
  }
  line(T([[27.6, 14.6], [28.3, 14.4]]), skinSh, 0.3);
  if (L.beard) part(T([[22.4, 12.6], [23.4, 16], [25.6, 18.2], [28, 16.6], [29, 13.6], [27.4, 15], [25.4, 15.4], [23.6, 13.2]]), hair, 'cel', true, 0.4);
  if (L.head !== 'hood' && L.head !== 'helm') {
    part(cap, hair);
    line(T([[21.8, 6.6], [24.6, 5], [27.6, 5.6]]), tones(hair)[0], 0.55); // shine band
    if (L.fem) part(T([[21, 9], [22.4, 9.4], [22.4, 15], [21.6, 20.5], [20.3, 15]]), hair, 'cel', true, 0.4);
    if (L.style === 3) for (let i = 0; i < 6; i++) part(T(ell(21.4 - i * 0.4, 15 + i * 2.5, 1.3, 1.5, 8)), hair, 'cel', true, 0.4);
  }
  const band = (col: string, w: number) => line(T([[21.2, 8.6], [25, 7], [29.6, 7.8]]), col, w, 0.35);
  switch (L.head) {
    case 'helm': {
      part(T([[23, 4.6], [17, 1.4], [12, 3.6], [16.6, 4.4], [13, 7], [19, 6.6], [22.4, 8]]), L.accent, 'soft'); // plume
      part(T([[20.4, 11.5], [20, 7], [22, 4.2], [25.6, 3.2], [29, 4.6], [30.4, 8], [30.2, 10], [28.6, 9], [24, 9.2], [22.6, 11], [22.4, 14.5], [20.8, 14.6]]), L.metal, 'metal');
      band(L.trim, 0.6);
      for (const [tx, ty] of [[14.4, 0.6], [13.6, 4.4], [15, 8]] as Pt[]) part(T([[21.2, 7.6], [tx, ty], [tx + 1.6, ty + 0.4], [21.4, 9.4]]), '#f2f0ec', 'cel', false, 0.4);
      break;
    }
    case 'hood':
      part(T([[19.8, 16], [19.6, 8.4], [21.6, 4.4], [25.6, 3], [29.4, 4.8], [30.8, 9], [29.6, 11.6], [28.4, 8.6], [25.6, 7.6], [23.2, 8.8], [22.6, 13], [23.4, 17.4], [21, 18.6]]), L.cloth, 'cel', true);
      break;
    case 'circlet':
      band(L.trim, 0.55);
      part(T(ell(27.4, 7.5, 0.6, 0.6, 6)), L.accent, 'flat', true, 0.3);
      if (cls === 'archer') part(T([[21.6, 8.4], [16.6, 0.4], [17.6, 0.2], [22.4, 7.6]]), L.accent, 'cel', false, 0.4);
      break;
    case 'tiara':
      band(L.trim, 0.7);
      for (const [tx, ty] of [[16.4, 3], [16.6, 6.2]] as Pt[]) part(T([[21.4, 8], [tx, ty], [tx + 1.4, ty + 0.2], [21.6, 9.6]]), '#f4f2ee', 'cel', false, 0.35);
      part(T([[29.4, 7.4], [32.4, 3.4], [31.6, 6], [30, 8.6]]), '#f4f2ee', 'cel', false, 0.35);
      part(T(ell(25.4, 6.8, 0.6, 0.8, 6)), L.accent, 'flat', true, 0.3);
      break;
    case 'band':
      band(L.accent, 0.8);
      part(T([[21, 8], [16, 9.6], [12.4, 13], [16.6, 10.6], [21, 9.4]]), L.accent, 'soft');
      break;
    case 'horns': {
      const bone = cls === 'brute' ? '#d8ccb0' : '#3a2f3a';
      if (cls === 'brute') part(T([[20.4, 11.5], [20, 7], [22, 4.2], [25.6, 3.2], [29, 4.6], [30.4, 8], [30.2, 10], [22.6, 9.6], [22.4, 14], [20.8, 14.2]]), L.metal, 'metal');
      else band('#3a2f3a', 0.8);
      part(T([[21.4, 6.4], [17.6, 4.6], [15, 0.6], [15.8, 4.8], [20.6, 8.6]]), bone, 'cel', true, 0.4);
      part(T([[28.6, 5.4], [31.6, 2.4], [33.6, -1], [33, 3.6], [29.8, 7.6]]), bone, 'cel', true, 0.4);
      if (cls === 'warlock') for (const x of [23.6, 26.2]) part(T([[x - 0.8, 7.4], [x, 3], [x + 0.8, 7.2]]), bone, 'flat', false, 0.35);
      break;
    }
  }
}

/** Hel-hound: a lean black wolf stalking head-low, hackles up, ember eyes. */
function hound() {
  const fur = '#3a3542', dark = '#24212a', ember = '#ff6a2a';
  g.translate(-2, GROUND - 86);
  const leg = (pts: Pt[], col: string) => {
    for (let i = 1; i < pts.length; i++) part(limb(pts[i - 1], pts[i], 2.6 - i * 0.55, 2.1 - i * 0.5), col);
    const [x, y] = pts[pts.length - 1]; part([[x - 1.2, y - 1.4], [x + 2.6, y - 0.6], [x + 2.8, 86.2], [x - 1.4, 86.2]], col, 'cel', true, 0.4);
  };
  part([[9, 58], [5, 60], [2.6, 66], [3.4, 71], [6, 66.6], [9.6, 63.6]], dark, 'soft'); // tail, carried low
  leg([[37, 60], [40, 70], [41.6, 79], [43, 84.6]], dark); leg([[16, 60], [20, 70], [16, 77.6], [17.2, 84.6]], dark);
  part([[8, 60], [12, 55], [20, 54], [28, 53], [35, 50], [40, 51], [42.4, 57], [40.4, 64], [34, 67.6], [28, 65], [20, 65.6], [12, 66.4], [8, 64]], fur, 'soft');
  part(ell(13.4, 61.4, 4.6, 5.2, 10), fur, 'cel', true); // haunch
  leg([[35, 60], [36.6, 70.4], [35.4, 79.6], [37, 84.8]], fur); leg([[13, 62], [17.4, 70.4], [12.6, 77.6], [13.6, 84.8]], fur);
  part([[14, 55.6], [16.4, 49.6], [19, 54], [22.4, 47.6], [25, 52.6], [28.6, 45.6], [31, 51], [34.6, 44.4], [36.6, 50], [40, 46.4], [41, 53], [30, 55], [18, 56.6]], dark); // hackles
  part([[36.6, 49.6], [40, 46], [44, 46.4], [46.4, 48.8], [49.6, 51], [49.4, 53.2], [45.4, 53.6], [42, 56], [37.6, 55.6]], fur, 'cel', true); // head, long muzzle
  part([[38.4, 47.4], [35.6, 40.6], [41, 46]], dark, 'cel', false, 0.45);
  part([[42.4, 53.8], [49, 53.4], [44.6, 56.4]], '#5a1a1a', 'flat', false, 0.35);
  for (const x of [43.6, 45.8]) part([[x, 53.7], [x + 0.6, 55.1], [x + 1.2, 53.6]], '#f2ead8', 'flat', false, 0);
  part(ell(49.2, 51.6, 0.8, 0.6, 6), '#141018', 'flat', true, 0);
  glow(ember, () => part([[41.4, 49], [44.2, 48.6], [43.2, 50.4]], ember, 'flat', false, 0));
  line([[40.4, 48], [44.8, 47.6]], dark, 0.7);
}
