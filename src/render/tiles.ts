// Pure pixel-art terrain textures (indexed into MASTER): 16x16 tile tops and 16-wide side strips (8 px per height level),
// per-stage palettes, world-continuous dithered noise plus per-tile seeded details. No DOM; scene.ts packs them into atlases.
import { BAYER4, Ix, hash, noise } from './pixel';

export type TileKind = 'ground' | 'rock' | 'low';
export const TILE = 16, LEVEL_PX = 8, SIDE_H = 96;

interface StageLook { ground: number[]; alt: number[]; rock: number[]; low: number[]; side: number[]; lip: number[]; mortar: number }
// Master indices, dark -> light. 0: Burning Steading (ash, soot, embers), 1: Fen of the Hanged (moss, mud, black water), 2: Cold Hall (flagstone, frost, runes).
export const STAGE_LOOK: StageLook[] = [
  { ground: [2, 3, 4], alt: [1, 2, 18], rock: [2, 3, 4, 5], low: [0, 1, 2], side: [18, 19, 2], lip: [3, 4], mortar: 1 },
  { ground: [29, 30, 31], alt: [18, 19, 30], rock: [2, 3, 4], low: [11, 12, 13], side: [18, 19, 29], lip: [30, 31], mortar: 0 },
  { ground: [8, 9, 10], alt: [8, 9, 10], rock: [8, 9, 10], low: [12, 13, 14], side: [8, 9, 10], lip: [10, 6], mortar: 1 },
  { ground: [2, 3, 4], alt: [1, 2, 3], rock: [2, 3, 4, 5], low: [0, 1, 2], side: [1, 2, 3], lip: [3, 4], mortar: 0 }, // 3: Gondul's hall, polished flagstones (finale.ts)
];

/** Dithered ramp lookup: v in [0, 1] picks a ramp step, with Bayer noise blurring the step edges into pixel stipple. */
export const step = (ramp: number[], v: number, x: number, y: number) =>
  ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v * ramp.length + (BAYER4[(y & 3) * 4 + (x & 3)] - 7.5) / 26)))];

const RUNES = [ // 5x5 glyphs (Elder Futhark-ish): fehu, algiz, tiwaz, ingwaz
  ['1..1.', '1.1..', '11...', '1....', '1....'], ['1.1.1', '.111.', '..1..', '..1..', '..1..'],
  ['..1..', '.111.', '1.1.1', '..1..', '..1..'], ['..1..', '.1.1.', '1...1', '.1.1.', '..1..'],
];

/**
 * Tile top. (tx, ty) is the tile's grid position (noise is continuous across tiles), `high` flags a higher neighbour on the
 * left (-x), top (-z), right (+x) and bottom (+z) edges: those edges get a 1 px contact shadow, the others a light rim from the upper left.
 */
export function tileTop(stage: number, kind: TileKind, tx: number, ty: number, seed: number, high: [boolean, boolean, boolean, boolean] = [false, false, false, false]): Ix {
  const L = STAGE_LOOK[stage], px = new Int16Array(TILE * TILE), ts = seed ^ (tx * 73856093) ^ (ty * 19349663);
  const set = (x: number, y: number, v: number) => { if (x >= 0 && y >= 0 && x < TILE && y < TILE) px[y * TILE + x] = v; };
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const X = tx * TILE + x, Y = ty * TILE + y;
    const v = 0.75 * noise(X, Y, seed, 7) + 0.25 * noise(X, Y, seed + 1, 3);
    let c: number;
    if (kind === 'low') {
      const w = stage === 1 ? noise(X, Y * 3, seed + 4, 6) : v; // fen water: stretched ripples
      c = step(L.low, w, x, y);
      if (stage === 0 && Math.abs(noise(X, Y, seed + 9, 5) - 0.5) < 0.035) c = hash(X, Y, seed) < 0.5 ? 33 : 34; // ember seams in the coals
      if (stage === 1 && w > 0.7 && hash(X, Y, seed) < 0.35) c = 14; // glints on black water
      if (stage === 2 && Math.abs(noise(X, Y, seed + 9, 6) - 0.5) < 0.03) c = 6; // frost veins in the ice
    } else if (kind === 'rock') c = step(L.rock, v * 0.9 + (hash(X, Y, seed + 2) - 0.5) * 0.25, x, y);
    else {
      const patch = noise(X, Y, seed + 5, 6) < (stage === 1 ? 0.45 : 0.33); // fen: more bare mud between the moss
      c = step(patch ? L.alt : L.ground, v, x, y);
      if (stage === 2 && patch) c = step(L.ground, v * 0.6, x, y); // darker slabs
    }
    px[y * TILE + x] = c;
  }
  const r = (i: number) => hash(i, 7, ts);
  if (kind === 'ground' && stage >= 2) { // flagstones: two courses, offset joints, mortar lines
    const jx = 4 + Math.floor(r(1) * 8);
    for (let i = 0; i < TILE; i++) { set(i, 7, L.mortar); set(i, 15, L.mortar); }
    for (let y = 0; y < 7; y++) { set(jx, y, L.mortar); set((jx + 8) % TILE, y + 8, L.mortar); }
  }
  // per-tile scatter: pebbles / tufts / frost specks, then one crack or rune
  for (let i = 0; i < 6; i++) {
    const x = Math.floor(r(10 + i) * 14) + 1, y = Math.floor(r(30 + i) * 14) + 1;
    if (kind === 'low' || stage === 3) continue; // (the hall's floor is swept)
    if (stage === 1 && kind === 'ground') { set(x, y, 32); set(x, y + 1, 31); if (r(50 + i) < 0.5) set(x + 1, y - 1, 32); } // grass blade
    else if (stage === 2) set(x, y, r(50 + i) < 0.5 ? 6 : 7); // frost speck
    else { set(x, y, kind === 'rock' ? 5 : 4); set(x + 1, y + 1, 1); } // pebble: lit top-left, shadow bottom-right
  }
  if (stage === 0 && kind === 'ground' && r(70) < 0.45) set(Math.floor(r(71) * 14) + 1, Math.floor(r(72) * 14) + 1, 33); // a live ember
  if (kind !== 'low' && stage !== 3 && r(80) < 0.5) { // crack: short random walk
    let x = Math.floor(r(81) * 12) + 2, y = Math.floor(r(82) * 12) + 2;
    for (let i = 0; i < 5; i++) { set(x, y, L.mortar); x += r(90 + i) < 0.5 ? 1 : 0; y += r(95 + i) < 0.6 ? 1 : 0; }
  }
  if (stage === 2 && kind === 'ground' && r(60) < 0.2) { // rune inlay
    const g = RUNES[Math.floor(r(61) * RUNES.length)], ox = 4 + Math.floor(r(62) * 7), oy = 1 + Math.floor(r(63) * 2) * 8;
    g.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '1') { set(ox + x, oy + y, 35); set(ox + x + 1, oy + y + 1, 13); } }));
    g.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '1') set(ox + x, oy + y, 35); }));
  }
  // light rim on the edges facing the upper left (-x strong, -z soft), contact shadow under any higher neighbour
  const rim = (kind === 'low' ? L.low : kind === 'rock' ? L.rock : L.ground).at(-1)!;
  for (let i = 0; i < TILE; i++) {
    if (!high[0]) set(0, i, rim);
    if (!high[1] && (i & 1) === 0) set(i, 0, rim);
    if (high[0]) set(0, i, 0);
    if (high[1]) set(i, 0, 0);
    if (high[2]) set(TILE - 1, i, 0);
    if (high[3]) set(i, TILE - 1, 0);
  }
  return { w: TILE, h: TILE, px };
}

/** Side strip, 16 x SIDE_H: a lip of the top surface spilling over, then one course of earth or masonry per height level (8 px). */
export function tileSide(stage: number, kind: TileKind, seed: number): Ix {
  const L = STAGE_LOOK[stage], ramp = kind === 'rock' ? L.rock.slice(0, 3) : L.side, px = new Int16Array(TILE * SIDE_H);
  const masonry = stage >= 2 || kind === 'rock';
  for (let y = 0; y < SIDE_H; y++) for (let x = 0; x < TILE; x++) {
    const lvl = Math.floor(y / LEVEL_PX), ly = y % LEVEL_PX;
    const v = 0.6 * noise(x, y, seed, 5) + 0.4 * hash(x, y, seed + 3) * 0.6;
    let c = step(ramp, v * 0.85, x, y);
    if (ly === LEVEL_PX - 1) c = L.mortar; // course line: reads as stacked steps
    if (masonry && ly < LEVEL_PX - 1 && (x + (lvl & 1) * 8 + Math.floor(hash(lvl, 0, seed) * 4)) % 8 === 0) c = L.mortar; // staggered joints
    if (ly === 0 && lvl > 0) c = ramp[ramp.length - 1]; // lit top edge of each course (light from above)
    px[y * TILE + x] = c;
  }
  for (let x = 0; x < TILE; x++) { // lip: top surface colour, ragged second row (ash drift / moss / frost)
    px[x] = L.lip[1];
    if (hash(x, 1, seed) < 0.6) px[TILE + x] = L.lip[0];
    if (hash(x, 2, seed) < 0.25) px[2 * TILE + x] = L.lip[0];
  }
  return { w: TILE, h: SIDE_H, px };
}

/** The hall's carpet laid over a floor tile: a violet runner with a gold border on its two long edges, woven rows, a gold fringe on the side it starts at. `edge`: which of the tile's four
 *  edges (-x, -y, +x, +y) are the runner's border; `fringe`: the -x edge is its end. Master indices; stone shows through nowhere. */
export function carpet(base: Ix, edge: [boolean, boolean, boolean, boolean], fringe: boolean, seed: number): Ix {
  const px = base.px.slice();
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const weave = (x + y) % 4 === 0 ? 1 : 0, v = hash(x, y, seed) < 0.12 ? 1 : 0;
    let c = [26, 27, 27, 28][Math.min(3, weave * 2 + v + (hash(x >> 1, y >> 1, seed + 1) < 0.3 ? 1 : 0))];
    if ((edge[0] && x < 3) || (edge[1] && y < 3) || (edge[2] && x > TILE - 4) || (edge[3] && y > TILE - 4)) c = (edge[0] && x === 2) || (edge[1] && y === 2) || (edge[2] && x === TILE - 3) || (edge[3] && y === TILE - 3) ? 21 : 22;
    if (fringe && x < 2) c = y % 2 ? 22 : 21;
    px[y * TILE + x] = c;
  }
  return { w: TILE, h: TILE, px };
}
