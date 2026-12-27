// The land around the battlefield: pure data and pixels, no DOM, no Three. The playable grid is a clearing in a larger place: a ring of
// scenery columns (same half-unit levels as the grid) goes on from its edge, rises into crags, walls and woods, and drops in cliffs into the mist;
// behind it all stands a painted sky with far ridges that belongs to the screen, not to the world. scene.ts only turns this into meshes.
// Nothing here is part of the game: no picking, no pathing, and no column or tree may hide a playable tile from any of the four views (cap()).
import type { PropKind } from './art';
import { BAYER4, Ix, hash, noise } from './pixel';
import { TILE, step } from './tiles';

/** The scenery looks: the three stages, then the training yard (which is played on stage 1's tiles). */
export type Place = 0 | 1 | 2 | 3 | 4;
export const YARD: Place = 3;
export const HALL: Place = 4; // Gondul's throne room, the last scene: flat floor, walls, pillars (finale.ts)
export const RING = 10; // columns reach at most this many tiles beyond the grid's edge; the last FADE of them dissolve
const FADE = 3;
export const FLOOR = -18, CEIL = 9; // lowest level a cliff face is drawn to, highest level of any column (a level is half a world unit; a tile's top lies at (level + 1) / 2)
export type Kind = 'land' | 'built' | 'low' | 'plank';
export interface Cell { x: number; y: number; h: number; kind: Kind; d: number; fade: number } // grid coordinates (outside 0..w-1, 0..h-1); d: tiles from the grid's edge; fade: 0 solid .. 1 gone
export interface Scenic { kind: PropKind; x: number; y: number; h: number; seed: number; fade: number; d: number } // x, y: grid coordinates of its foot (a tile's centre is a whole number)
export interface Surround { cells: Cell[]; props: Scenic[]; at: (x: number, y: number) => Cell | undefined }

interface Shape { lo: number; hi: number; base: number; roll: number; crag: number; drop: number; ledge: number; reach: number } // the high ground ends lo..hi tiles out; mean level, swell, height of outcrops, levels lost per tile beyond, height of a cliff step, tiles out to which any land shows
const SHAPE: Shape[] = [
  { lo: 3, hi: 7.4, base: 1.4, roll: 1.6, crag: 7, drop: 2.6, ledge: 2, reach: RING },
  { lo: 20, hi: 20, base: 0.7, roll: 1.9, crag: 0, drop: 0, ledge: 1, reach: 8.6 },
  { lo: 2.6, hi: 7, base: 2, roll: 1.8, crag: 17, drop: 3.6, ledge: 3, reach: RING },
  { lo: 5.4, hi: 8.5, base: 1, roll: 1.2, crag: 6, drop: 2.6, ledge: 2, reach: RING },
  { lo: 20, hi: 20, base: 1, roll: 0, crag: 0, drop: 0, ledge: 1, reach: RING },
];

type G = { w: number; h: number; height: number[] };
/** Highest level a column at (x, y) may have without hiding any part of a playable tile in one of the four settled views. The camera looks along the grid's diagonals, 0.75 down per unit
 *  forward: 2.12 levels per diagonal step. */
export function cap(g: G, x: number, y: number) {
  let m = CEIL;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (let k = 1; k <= 7; k++) for (const [a, b] of [[k, k], [k, k - 1], [k - 1, k]]) {
    const X = x + a * sx, Y = y + b * sy;
    if (X >= 0 && Y >= 0 && X < g.w && Y < g.h) m = Math.min(m, g.height[Y * g.w + X] + Math.floor(2.12 * (k - 1)));
  }
  return m;
}
const beyond = (v: number, n: number) => Math.max(-v, v - n + 1, 0);

/** Sprite heights in px for the sight-line rule; anything missing counts as 40. */
const TALL: Partial<Record<PropKind, number>> = { pine: 54, tree: 40, gallows: 42, gable: 44, column: 44, boulder: 16, stump: 12, stake: 18, reeds: 16, runestone: 22, banner: 36, beam: 24 };

export function surround(g: G, seed: number, place: Place): Surround {
  const S = SHAPE[place], cells: Cell[] = [], map = new Map<number, Cell>(), key = (x: number, y: number) => (y + 50) * 200 + x + 50, at = (x: number, y: number) => map.get(key(x, y));
  const lvl = (x: number, y: number) => g.height[Math.max(0, Math.min(g.h - 1, y)) * g.w + Math.max(0, Math.min(g.w - 1, x))];
  for (let y = -RING; y < g.h + RING; y++) for (let x = -RING; x < g.w + RING; x++) {
    const dx = beyond(x, g.w), dy = beyond(y, g.h), d = Math.hypot(dx, dy), n = (s: number, c: number) => noise(x + 200, y + 200, seed + s, c);
    if (!d) continue;
    const fade = Math.max(0, Math.min(1, (d - S.reach + FADE + (n(5, 3) - 0.5) * 2.4) / FADE));
    if (d > RING || fade >= 1) continue;
    const k = Math.min(1, d / 3), end = S.lo + (S.hi - S.lo) * n(3, 5);
    let h = lvl(x, y) * (1 - k) + S.base * k + (n(1, 3.3) - 0.5) * 2 * S.roll * Math.min(1, d / 2), kind: Kind = 'land';
    if (d > 2) h += Math.max(0, n(4, 2.6) - 0.62) * S.crag * Math.min(1, (d - 2) / 2);
    if (d > end) h -= Math.round((S.drop * (d - end) * (0.7 + 0.8 * n(6, 2))) / S.ledge) * S.ledge;
    h = Math.round(h);
    if (place === 1 && (h <= 0 || (d > 6 && n(7, 2) < 0.6))) { h = 0; kind = 'low'; } // the fen lies flat: black water between the mounds
    const c: Cell = { x, y, h, kind, d, fade };
    cells.push(c); map.set(key(x, y), c);
  }
  build(place, g, seed, at);
  for (const c of cells) {
    if (c.d < 2) c.h = Math.max(c.h, 0); // the grid's own columns end at level -1
    c.h = Math.max(FLOOR + 2, Math.min(c.h, cap(g, c.x, c.y)));
  }
  return { cells, props: plant(place, g, seed, cells, at), at };
}

type At = Surround['at'];
/** What people left here: walls, walks and halls, as columns. */
function build(place: Place, g: G, seed: number, at: At) {
  const put = (x: number, y: number, h: number, kind: Kind) => { const c = at(x, y); if (c && c.h > -3) { c.h = h; c.kind = kind; } };
  const each = (fn: (x: number, y: number, far: number, along: number) => void) => { // far: square rings round the grid; along: position on the side
    for (let y = -RING; y < g.h + RING; y++) for (let x = -RING; x < g.w + RING; x++) {
      const dx = beyond(x, g.w), dy = beyond(y, g.h);
      if (dx || dy) fn(x, y, Math.max(dx, dy), dx >= dy ? y : x);
    }
  };
  if (place === 0) { // two burnt longhouses: charred timber walls on a rectangle, one long side fallen in
    for (const [X, Y, w, h, gone] of [[-7, 1, 4, 6, 0], [3, 12, 6, 4, 1]]) for (let y = Y; y < Y + h; y++) for (let x = X; x < X + w; x++) {
      const c = at(x, y), rim = x === X || y === Y || x === X + w - 1 || y === Y + h - 1;
      if (!c || c.fade > 0.1) continue;
      const door = gone ? x === X + (w >> 1) : y === Y + (h >> 1), r = hash(x, y, seed + 40);
      const wall = rim && !door && r > 0.24; // the walls are burnt down to a course or two; a corner post stands higher
      put(x, y, wall ? 2 : 1, wall ? 'plank' : !rim && r < 0.6 ? 'low' : 'built'); // inside, the coals still glow
    }
  }
  if (place === 1) { // rotted jetties from the firm ground out over the water, a plank missing here and there
    for (let i = 1; i <= RING; i++) for (const [x, y, sx, sy] of [[-i, 6, 0, 1], [3, g.h - 1 + i, 1, 0]]) {
      for (const s of [-1, 0, 1]) { const c = at(x + s * sx, y + s * sy); if (c && i > 1 && s) { c.h = Math.min(c.h, 0); c.kind = 'low'; } }
      if (hash(x, y, seed + 41) > 0.16 || i < 4) put(x, y, 1, 'plank'); else put(x, y, 0, 'low');
    }
  }
  if (place === 2) each((x, y, far, along) => { // the outworks of the gate: a broken curtain wall, and behind it the stumps of a colonnade
    const r = hash(x, y, seed + 42), run = noise(x + 90, y + 90, seed + 43, 3.5);
    if (far === 3 && run > 0.42) put(x, y, 3 + Math.floor(r * 4 * run), 'built');
    if (far === 5 && ((along % 3) + 3) % 3 === 0 && r > 0.5) put(x, y, 3 + Math.floor(r * 6), 'built');
  });
  if (place === HALL) each((x, y, far, along) => { // two courses of wall round the floor, a pillar every third tile standing taller; the sight-line rule lowers whatever would hide the floor
    const c = at(x, y);
    if (!c) return;
    if (far > 2) { c.h = FLOOR + 2; c.fade = 1; } // beyond the walls: nothing, the dark of the backdrop
    else put(x, y, far === 1 && ((along % 3) + 3) % 3 === 0 ? 9 : 6, 'built');
  });
  if (place === 3) each((x, y, far, along) => { // a paved yard, a wall round it with a gate in the middle of each side, paths out of the gates
    const mid = along === 4 || along === 5, post = along === 3 || along === 6;
    if (far < 4) { const c = at(x, y)!; put(x, y, Math.max(1, Math.min(c.h, 1)), 'built'); }
    else if (far === 4) put(x, y, mid ? 1 : post ? 5 : 3 - (hash(x, y, seed + 44) < 0.14 ? 1 : 0), 'built');
    else if (mid && far < 7) put(x, y, 1, 'built');
  });
}

/** Trees, stones and wreckage: a prop stands only where its picture cannot reach over a playable tile in any view. */
function plant(place: Place, g: G, seed: number, cells: Cell[], at: At): Scenic[] {
  const out: Scenic[] = [];
  if (place === HALL) return out; // the hall's own banners stand on its floor (scene.ts)
  const put = (kind: PropKind, c: Cell | undefined, ox = 0, oy = 0) => {
    if (!c || c.fade > 0.75 || c.h + (TALL[kind] ?? 40) / 24 / 0.8 / 0.5 > cap(g, c.x, c.y) + 0.6) return false;
    out.push({ kind, x: c.x + ox, y: c.y + oy, h: c.h, seed: Math.floor(hash(c.x * 5 + ox * 9, c.y * 5 + oy * 9, seed + 50) * 3), fade: c.fade, d: c.d });
    return true;
  };
  for (const c of cells) {
    const r = hash(c.x, c.y, seed + 51), q = hash(c.x, c.y, seed + 52), grove = noise(c.x + 70, c.y + 70, seed + 53, 3), ox = (hash(c.x, c.y, seed + 54) - 0.5) * 0.5, oy = (hash(c.x, c.y, seed + 55) - 0.5) * 0.5;
    const steep = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => (at(c.x + a, c.y + b)?.h ?? c.h) > c.h + 2);
    if (c.kind === 'low') { if (place === 1 && r < 0.16) put('reeds', c, ox, oy); continue; }
    if (c.kind === 'plank') { if (place === 1 && r < 0.6) put('stake', c, c.x < 0 || c.x >= g.w ? 0 : 0.42, c.x < 0 || c.x >= g.w ? 0.42 : 0); continue; }
    if (c.kind === 'built') { if (place === 0 && r < 0.15) put('beam', c, ox, oy); else if (place === 3 && c.d > 2 && c.h === 1 && r < 0.05) put('stump', c, ox, oy); continue; }
    if (steep) { if (r < 0.22) put('boulder', c, ox, oy); continue; } // rubble at the foot of a cliff
    if (place === 0) { if (r < 0.2 && grove > 0.4) put('tree', c, ox, oy); else if (r < 0.27) put('stump', c, ox, oy); else if (r < 0.32) put('boulder', c, ox, oy); }
    if (place === 1) { if (r < 0.26 && grove > 0.4) put(q < 0.16 ? 'gallows' : 'tree', c, ox, oy); else if (r < 0.45) put('reeds', c, ox, oy); else if (r < 0.5) put('stump', c, ox, oy); }
    if (place === 2) { if (r < 0.1) put('boulder', c, ox, oy); else if (r < 0.17) put('column', c, ox, oy); else if (r < 0.21) put('runestone', c, ox, oy); else if (r < 0.34 && grove > 0.55) put('tree', c, ox, oy); }
    if (place === 3) { if (r < 0.3 + grove * 0.5) put('pine', c, ox, oy); else if (r < 0.75) put('boulder', c, ox, oy); }
  }
  if (place === 0) for (const [x, y] of [[-6, 1], [-6, 6], [5, 13]]) put('gable', at(x, y), x < 0 ? 0.5 : 0, x < 0 ? 0 : 0.5); // the roof trusses still stand in a row
  if (place === 0) for (const [x0, y0, sx, sy, n] of [[-3, -3, 1, 0, 9], [13, 1, 0, 1, 9]]) // charred fence lines along the old field
    for (let i = 0; i < n; i++) for (const t of [-0.33, 0, 0.33]) if (hash(i, x0 + t * 9, seed + 56) > 0.25) put('stake', at(x0 + i * sx, y0 + i * sy), t * sx, t * sy);
  return out;
}

// ---------- ground and cliff textures (master indices) ----------

/** Palettes, dark -> light. near: the ground beside the grid (its own tiles' colours), far: the wild land it turns into, alt: patches, cliff: strata, lip: what hangs over an edge. */
interface Paint { near: number[]; far: number[]; alt: number[]; low: number[]; cliff: number[]; stone: number[]; plank: number[]; lip: number[]; roots: number; joint: number }
const PAINT: Paint[] = [
  { near: [2, 3, 4], far: [1, 2, 18, 3], alt: [1, 18, 2], low: [0, 1, 2], cliff: [0, 1, 18, 2, 3], stone: [1, 2, 3], plank: [0, 1, 18], lip: [2, 3], roots: 18, joint: 1 },
  { near: [29, 30, 31], far: [29, 29, 30, 31], alt: [18, 29, 30], low: [0, 11, 11, 12], cliff: [0, 18, 29, 18, 19], stone: [1, 2, 3], plank: [1, 18, 2, 3], lip: [30, 31], roots: 29, joint: 0 },
  { near: [8, 9, 10], far: [9, 10, 10, 36], alt: [8, 9, 10], low: [12, 13, 14], cliff: [1, 11, 8, 12, 9], stone: [8, 8, 9, 10], plank: [1, 18, 2], lip: [10, 36], roots: 10, joint: 1 },
  { near: [2, 3, 4], far: [29, 29, 30, 31], alt: [18, 29, 30], low: [11, 12, 13], cliff: [0, 18, 2, 19, 3], stone: [2, 3, 3, 4], plank: [18, 19, 20], lip: [29, 30], roots: 29, joint: 1 },
  { near: [1, 2, 3], far: [1, 2, 2, 3], alt: [1, 2, 3], low: [0, 1, 2], cliff: [0, 1, 2, 3, 4], stone: [2, 3, 3, 4], plank: [18, 19, 20], lip: [3, 4], roots: 2, joint: 0 },
];

/** A 16x16 scenery top. No light rim round every tile, as the playable ones have: this land has no grid. up: a higher neighbour on the -x, -y, +x, +y edge (contact shadow); down: a lower one (worn, lit edge). */
export function landTop(place: Place, c: Cell, seed: number, up: boolean[], down: boolean[]): Ix {
  const P = PAINT[place], px = new Int16Array(TILE * TILE), set = (x: number, y: number, v: number) => { if (x >= 0 && y >= 0 && x < TILE && y < TILE) px[y * TILE + x] = v; };
  const ox = (c.x + 64) * TILE, oy = (c.y + 64) * TILE, r = (i: number) => hash(i + c.x * 97, c.y * 57 + 3, seed + 60);
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const X = ox + x, Y = oy + y, v = 0.7 * noise(X, Y, seed, 7) + 0.3 * noise(X, Y, seed + 1, 3), wild = noise(X, Y, seed + 61, 11);
    let v0: number;
    if (c.kind === 'low') {
      const w = noise(X, Y * 3, seed + 4, 6);
      v0 = step(P.low, w * 0.9, x, y);
      if (place === 0 && Math.abs(noise(X, Y, seed + 9, 5) - 0.5) < 0.04) v0 = hash(X, Y, seed) < 0.5 ? 33 : 34; // ember seams
      if (place && w > 0.76 && hash(X, Y, seed) < 0.3) v0 = place === 1 ? 13 : 6;
    } else if (c.kind === 'plank') {
      const b = (y + (c.x & 1 ? 1 : 0)) % 4;
      v0 = b === 3 ? 0 : step(P.plank, 0.35 + 0.5 * noise(X, Y >> 2, seed + 62, 5) + (b === 0 ? 0.2 : 0), x, y);
    } else if (c.kind === 'built') {
      const row = y >> 3, joint = y % 8 === 7 || (x + row * 5 + ((c.x * 3 + c.y * 5) & 3)) % 9 === 8;
      v0 = wild < 0.36 && place !== 0 ? step(P.far, v, x, y) : joint ? P.joint : step(P.stone, v, x, y); // moss, ash or snow has crept over the slabs
      if (place === 0) v0 = step(P.alt, v, x, y);
    } else {
      const old = c.d + (wild - 0.5) * 3.4 + (BAYER4[(y & 3) * 4 + (x & 3)] - 7.5) / 12;
      v0 = noise(X, Y, seed + 5, 6) < 0.3 ? step(P.alt, v, x, y) : step(old > 1.8 ? P.far : P.near, v, x, y);
      if (place === 0 && old > 2.6 && noise(X, Y, seed + 63, 40) > 0.5 && (Y + (X >> 5)) % 5 === 0) v0 = 1; // the furrows of a burnt field
    }
    px[y * TILE + x] = v0;
  }
  if (c.kind === 'land') for (let i = 0; i < 7; i++) {
    const x = 1 + Math.floor(r(i) * 14), y = 2 + Math.floor(r(i + 20) * 13), q = r(i + 40);
    if (place === 1 || place === 3) { set(x, y, 30); set(x, y - 1, q < 0.4 ? 31 : 30); if (q < 0.5) set(x + 1, y - 1, 30); }
    else if (place === 2) { if (q < 0.5) { set(x, y, 7); } else { set(x, y, 9); set(x + 1, y, 9); } }
    else if (q < 0.1) set(x, y, 33);
    else { set(x, y, 3); set(x + 1, y + 1, 0); }
  }
  const lit = P[c.kind === 'land' ? (c.d > 1.8 ? 'far' : 'near') : c.kind === 'built' ? 'stone' : c.kind === 'plank' ? 'plank' : 'low'].at(-1)!;
  if (c.kind !== 'low') for (let i = 0; i < TILE; i++) {
    const p = [[0, i], [i, 0], [TILE - 1, i], [i, TILE - 1]];
    p.forEach(([x, y], e) => { if (up[e]) set(x, y, 0); else if (down[e] && hash(i, e, seed + c.x * 7 + c.y) < 0.7) set(x, y, lit); });
  }
  return { w: TILE, h: TILE, px };
}

export const FACE_W = 64, FACE_H = (CEIL - FLOOR + 1) * 8, LIP_H = 12, FACES: Kind[] = ['land', 'built', 'plank'];
/** The side faces of every column: per material one 64 px (4 tiles) wide strip that repeats, from level CEIL at the top down to FLOOR, so the strata run on from column to column; under it a 12 px lip
 *  (turf, snow, roots; -1 = see-through) to hang over the upper edge of a face. */
export function faces(place: Place, seed: number): Ix {
  const P = PAINT[place], w = FACE_W * FACES.length, h = FACE_H + LIP_H, px = new Int16Array(w * h).fill(-1);
  const wrap = (x: number, y: number, s: number, c: number) => { const t = x / FACE_W; return noise(x, y, s, c) * (1 - t) + noise(x - FACE_W, y, s, c) * t; }; // joins up at the 64 px seam
  FACES.forEach((kind, m) => {
    for (let y = 0; y < FACE_H; y++) for (let x = 0; x < FACE_W; x++) {
      const n = 0.6 * wrap(x, y, seed + 70, 6) + 0.4 * hash(x, y, seed + 71);
      let v: number;
      if (kind === 'built') {
        const row = y >> 2, joint = y % 4 === 3 || (x + (row & 1) * 4 + Math.floor(hash(row, 1, seed) * 3)) % 8 === 0;
        v = joint ? P.joint : step(P.stone, n * 0.8 - 0.06 + (y % 4 === 0 ? 0.15 : 0), x, y);
      } else if (kind === 'plank') v = x % 4 === 3 ? 0 : step(P.plank, 0.2 + wrap(x >> 2, y / 3, seed + 72, 2) * 0.7 + (x % 4 === 0 ? 0.15 : 0), x, y);
      else { // strata: tilted, wavering beds with a lit upper edge and a dark joint, split by cracks
        const Y = y + (wrap(x, 0, seed + 73, 13) - 0.5) * 9 + (wrap(x, 7, seed + 74, 4) - 0.5) * 3, bed = Math.floor(Y / 7), in7 = Y - bed * 7, tone = hash(bed, 2, seed + 75);
        v = step(P.cliff.slice(0, -1), 0.15 + tone * 0.45 + (n - 0.5) * 0.5, x, y);
        if (in7 < 1) v = P.cliff.at(-1)!;
        if (in7 >= 6) v = P.cliff[0];
        if (Math.abs(wrap(x, y / 6, seed + 76, 5) - 0.5) < 0.022) v = P.cliff[0];
      }
      px[y * w + m * FACE_W + x] = v;
    }
    for (let x = 0; x < FACE_W; x++) {
      const deep = kind === 'land' ? 2 + Math.floor(wrap(x, 3, seed + 77, 3) * 5) : kind === 'built' ? (place === 0 ? 0 : Math.floor(wrap(x, 5, seed + 78, 4) * 7) - 2) : 1; // built: snow or moss on the wall's cap
      for (let y = 0; y < deep; y++) px[(FACE_H + y) * w + m * FACE_W + x] = kind === 'plank' ? P.plank.at(-1)! : y === 0 ? P.lip[1] : y === deep - 1 && hash(x, y, seed) < 0.5 ? P.lip[0] : hash(x, y, seed + 1) < 0.35 ? P.lip[1] : P.lip[0];
      if (kind === 'land' && hash(x, 9, seed + 79) < 0.13) for (let y = deep; y < Math.min(LIP_H, deep + 2 + hash(x, 8, seed) * 7); y++) px[(FACE_H + y) * w + x] = P.roots; // roots, icicles
    }
  });
  return { w, h, px };
}

// ---------- the painted distance ----------

type Outline = 'hill' | 'crag' | 'pine' | 'dead' | 'ruin';
interface Ridge { c: number; lit: number; y: number; amp: number; cell: number; line: Outline } // y: foot below the horizon (px); amp: height (px)
interface Sky { sky: number[]; disc: [number, number]; halo: number; ridges: Ridge[]; mist: number[]; cloud: number }
const SKY: Sky[] = [
  { sky: [0, 1, 1, 18, 18, 19], disc: [20, 21], halo: 19, cloud: 2, mist: [18, 18, 18, 0],
    ridges: [{ c: 2, lit: 3, y: -4, amp: 34, cell: 46, line: 'hill' }, { c: 18, lit: 2, y: 8, amp: 24, cell: 30, line: 'ruin' }, { c: 1, lit: 18, y: 24, amp: 20, cell: 24, line: 'dead' }] },
  { sky: [0, 11, 29, 29, 30], disc: [31, 32], halo: 30, cloud: 30, mist: [29, 29, 29, 0],
    ridges: [{ c: 30, lit: 30, y: -6, amp: 18, cell: 40, line: 'hill' }, { c: 29, lit: 30, y: 6, amp: 18, cell: 22, line: 'dead' }, { c: 11, lit: 29, y: 24, amp: 20, cell: 26, line: 'dead' }] },
  { sky: [0, 1, 11, 11, 12, 8], disc: [10, 36], halo: 12, cloud: 8, mist: [8, 11, 11, 0],
    ridges: [{ c: 12, lit: 9, y: -2, amp: 58, cell: 34, line: 'crag' }, { c: 8, lit: 9, y: 12, amp: 34, cell: 24, line: 'crag' }, { c: 11, lit: 8, y: 28, amp: 24, cell: 26, line: 'ruin' }] },
  { sky: [1, 1, 2, 2, 3], disc: [4, 5], halo: 3, cloud: 2, mist: [29, 29, 29, 0],
    ridges: [{ c: 2, lit: 3, y: -4, amp: 40, cell: 44, line: 'crag' }, { c: 29, lit: 30, y: 8, amp: 26, cell: 30, line: 'pine' }, { c: 11, lit: 29, y: 26, amp: 22, cell: 22, line: 'pine' }] },
  { sky: [0, 0, 0, 1], disc: [0, 0], halo: 0, cloud: 1, mist: [0, 0, 0, 0], ridges: [] }, // the hall: only the dark beyond its walls
];
/** The colour the scenery dissolves into; the backdrop's mist begins with the same one. */
export const hazeOf = (place: Place) => SKY[place].mist[0];
export const HORIZON = 0.28; // of the screen's height: what the land leaves free at the top on every screen shape

const wave = (x: number, s: number, cell: number) => 0.6 * noise(x, 0, s, cell) + 0.28 * noise(x, 40, s, cell / 2.7) + 0.12 * noise(x, 80, s, cell / 7);
/** Top of a ridge above its foot at column x, 0..~1.3. */
function crest(r: Ridge, x: number, s: number) {
  const v = wave(x, s, r.cell);
  if (r.line === 'crag') return 0.25 + 1.5 * Math.abs(2 * noise(x, 3, s, r.cell) - 1) * 0.7 + 0.35 * Math.abs(2 * noise(x, 9, s, r.cell / 3) - 1);
  if (r.line === 'hill') return 0.3 + v * 0.9;
  const t = Math.floor(x / 7), u = x - t * 7 - 3, tall = hash(t, 5, s);
  if (r.line === 'pine') return 0.25 + v * 0.6 + Math.max(0, (0.25 + 0.5 * tall) * (1 - Math.abs(u) / 3.6));
  if (r.line === 'dead') return 0.2 + v * 0.5 + (tall > 0.45 ? (u === 0 ? 0.35 + 0.4 * tall : Math.abs(u) === 1 && (x & 1) ? 0.22 * tall : 0) : 0);
  const b = Math.floor(x / 23), q = hash(b, 6, s), w = x - b * 23; // ruin: gables and broken towers on a low hill
  return 0.2 + v * 0.45 + (q > 0.7 && w > 3 && w < 17 ? 0.55 - Math.abs(w - 10) * 0.05 : q < 0.24 && w > 6 && w < 13 ? 0.8 + ((w & 2) ? 0.12 : 0) - (w > 10 ? 0.25 : 0) : 0);
}

/** The whole backdrop, w x h px: stepped sky, a pale disc, smoke (0) or northern light (2), three ridges in the haze, mist going dark toward the bottom (where the HUD sits). It is opaque. */
export function backdrop(place: Place, w: number, h: number, seed = 7): Ix {
  const S = SKY[place], px = new Int16Array(w * h), hz = Math.round(h * HORIZON), dith = (x: number, y: number) => (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
  const band = (ramp: number[], v: number, x: number, y: number) => { // flat bands, stippled only where two meet
    const i = Math.floor(v), f = v - i, k = f < 0.62 ? 0 : (f - 0.62) / 0.38 > dith(x, y) ? 1 : 0;
    return ramp[Math.max(0, Math.min(ramp.length - 1, i + k))];
  };
  const sx = Math.round(w * 0.1), sy = Math.round(hz * (w > h ? 0.46 : 0.68)), R = Math.max(6, Math.round(Math.min(w, h) * 0.036));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let c = y < hz ? band(S.sky, (y / hz) * (S.sky.length - 0.8) + (noise(x, y * 3, seed, 60) - 0.5) * 0.7, x, y) : band(S.mist, ((y - hz) / (h - hz)) * (S.mist.length - 0.4) + (noise(x, y * 4, seed + 1, 70) - 0.5) * 0.8, x, y);
    const r = Math.hypot(x - sx, y - sy);
    if (r < R) c = S.disc[Math.hypot(x - sx + R * 0.22, y - sy + R * 0.22) < R * 0.86 && noise(x, y, seed + 2, 4) > 0.2 ? 1 : 0];
    else if (r < R * 2.6 && 1 - (r - R) / (R * 1.6) > dith(x, y) * 1.5) c = S.halo;
    px[y * w + x] = c;
  }
  if (place === 2) for (let x = 0; x < w; x++) for (const [s, y0, up] of [[11, 0.5, 0.42], [12, 0.78, 0.3]]) { // the northern light: two folded curtains of rays
    const foot = hz * (y0 + 0.16 * Math.sin(x / 37 + s) + 0.07 * Math.sin(x / 13)), len = hz * up * (0.45 + 0.8 * noise(x, 0, seed + s, 4));
    for (let y = Math.max(0, Math.round(foot - len)); y < foot; y++) { const v = 1 - (foot - y) / len; if (v * 0.8 > dith(x, y)) px[y * w + x] = v > 0.72 && s === 11 ? 13 : 12; }
  }
  if (place === 0) for (const [fx, wide, lean] of [[0.05, 1.1, 0.5], [0.23, 0.7, 0.35], [0.7, 0.8, 0.3], [0.9, 1.3, 0.45]]) for (let y = 0; y < hz + 6; y++) { // smoke of the burning steading, bent by the wind
    const up = hz + 6 - y, mid = fx * w + up * lean + 5 * Math.sin(up / 17 + fx * 9), half = (2 + up * 0.13) * wide * (0.7 + 0.6 * noise(up * 0.9, fx * 100, seed + 21, 9));
    for (let x = Math.max(0, Math.round(mid - half)); x < Math.min(w, mid + half); x++) if (1.25 - Math.abs(x - mid) / half > dith(x, y) && noise(x, y, seed + 22, 6) > 0.12) px[y * w + x] = noise(x, y, seed + 23, 6) * 0.6 + (mid - x) / half * 0.5 > 0.42 ? 2 : 1;
  }
  S.ridges.forEach((r, i) => {
    const s = seed + 30 + i, foot = hz + r.y;
    for (let x = 0; x < w; x++) {
      const top = Math.round(foot - r.amp * crest(r, x, s)), slope = crest(r, x + 2, s) - crest(r, x - 2, s), deep = r.amp * 1.1 + 16;
      for (let y = Math.max(0, top); y < Math.min(h, foot + 26); y++) {
        const t = (y - top) / deep; // from the crest down the ridge sinks into the haze
        if (t > 0.35 && (t - 0.35) * 1.6 > dith(x, y)) continue;
        const light = slope > 0.02 && (r.line === 'crag' || r.line === 'hill') ? 0.75 - t * 1.6 + (noise(x, y, s + 9, 5) - 0.5) : y === top ? 0.5 : 0; // the sun stands on the left
        px[y * w + x] = light > dith(x, y) ? r.lit : r.c;
      }
    }
  });
  return { w, h, px };
}

export const CLOUD_W = 256, CLOUD_H = 48;
/** A strip of low cloud (or smoke) that repeats every 256 px and drifts across the ridges; -1 = clear. */
export function clouds(place: Place, seed = 9): Ix {
  const px = new Int16Array(CLOUD_W * CLOUD_H).fill(-1), c = SKY[place].cloud;
  for (let y = 0; y < CLOUD_H; y++) for (let x = 0; x < CLOUD_W; x++) {
    const t = x / CLOUD_W, n = (cell: number, s: number, X = x) => noise(X, y * 4, seed + s, cell), v = (n(46, 0) * 0.7 + n(17, 1) * 0.3) * (1 - t) + (n(46, 0, x - CLOUD_W) * 0.7 + n(17, 1, x - CLOUD_W) * 0.3) * t;
    const k = (v - 0.58) * 3.4 - Math.abs(y / CLOUD_H - 0.5) * 1.5;
    if (k > (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16) px[y * CLOUD_W + x] = c;
  }
  return { w: CLOUD_W, h: CLOUD_H, px };
}

export const MIST = 128;
/** Where the mist lies: its height, and the distances from the middle at which it thins out to nothing (to: at most half its square of 4 periods). gap: over the fen's water it lies just above the
 *  playable pools' level, so it only gathers from this distance on, clear of the grid (whose corners are 7.1 away). */
export const mistAt = (place: Place): { y: number; from: number; to: number; gap: number } => (place === 1 ? { y: 0.62, from: 12, to: 16, gap: 7.2 } : { y: -1.9, from: 10.5, to: 15.5, gap: 0 })
/** The mist the cliffs go down into, seen from above: a 128 px (8 tiles) square that repeats both ways, in the haze's colour and one lighter; -1 = a gap. */
export function mistSea(place: Place, seed = 13): Ix {
  const px = new Int16Array(MIST * MIST), S = SKY[place];
  const n = (x: number, y: number, s: number, c: number) => { // periodic: blends in the copy one period back on each axis
    const u = x / MIST, v = y / MIST, f = (X: number, Y: number) => noise(X, Y, seed + s, c);
    return (f(x, y) * (1 - u) + f(x - MIST, y) * u) * (1 - v) + (f(x, y - MIST) * (1 - u) + f(x - MIST, y - MIST) * u) * v;
  };
  for (let y = 0; y < MIST; y++) for (let x = 0; x < MIST; x++) {
    const v = (n(x, y, 0, 26) * 0.65 + n(x, y, 1, 9) * 0.35 - 0.5) * 16 + 0.5, b = (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
    px[y * MIST + x] = v < b ? -1 : v - 2.2 > b ? S.cloud : S.mist[0];
  }
  return { w: MIST, h: MIST, px };
}
