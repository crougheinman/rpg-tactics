// The Destiny Plume cinematic as pure data and maths (no DOM, no Three): the 9 s timeline, the 40 runes' flight, the landing smoke, their 16x16
// pixel glyphs, and the violet glow sheet of a Plume-bound unit; and the farewell after the battle, when the runes leave the chosen again. scene.ts draws it. Frames are 1/30 s steps; lengths are buffer pixels, y up.
import { BAYER4, Ix, MASTER_RGB, hash } from './pixel';
import { EIN, EIO, EOUT } from './keys';

/** 0-149 dark field, quake, runes; BURST the explosion; FADE the white starts to lift and the chosen to sink; TOUCH soles on the ground; END over (9 s). */
export const BURST = 150, FADE = 165, TOUCH = 236, END = 270;
const LIFT = 18;
const ramp = (f: number, a: number, b: number) => Math.max(0, Math.min(1, (f - a) / (b - a)));

export interface CineState {
  dark: number; // dark overlay alpha
  disc: number; // the white burst's radius, 0..1 of what covers the screen
  white: number; // its alpha
  lift: number; // whole pixels the chosen floats above its tile
  quake: number; // ground shake amplitude in whole pixels
  glow: number; // violet glow strength (1 = the lasting glow)
  sway?: number; // farewell: whole pixels the floating chosen drifts sideways
  red?: number; // farewell: 0 = its own colours, 1 = soaked in red
  focus?: number; // farewell: 0 = the player's camera, 1 = close up on the chosen
  hold?: boolean; // Soul Crush: the sprites' clocks stand still
}
export function cineAt(f: number): CineState {
  const up = f < FADE ? EIO(ramp(f, 12, 130)) : 1 - EIO(ramp(f, FADE, TOUCH));
  const bob = 1.5 * Math.sin((2 * Math.PI * f) / 45) * (f < FADE ? ramp(f, 60, 130) : up);
  return {
    dark: f < BURST + 6 ? 0.86 * ramp(f, 0, 15) : 0,
    disc: f < BURST ? 0 : EOUT(ramp(f, BURST - 1, BURST + 5)),
    white: f < BURST ? 0 : 1 - EIO(ramp(f, FADE, 262)),
    lift: Math.round(LIFT * up + bob),
    quake: f < BURST ? Math.round(1 + 3 * EIN(f / BURST)) : f < TOUCH ? Math.round(9 * (1 - EOUT(ramp(f, BURST, 205)))) : f < TOUCH + 5 ? 2 : 0,
    glow: f < BURST ? (0.9 * RUNES.filter(r => r.end <= f).length) / RUNES.length : 1.6 - 0.6 * ramp(f, BURST, TOUCH),
  };
}

export interface Rune { glyph: number; edge: number; start: number; end: number; bow: number; phase: number }
/** 40 runes, spread evenly round the screen's edge, absorbed one after the other between 2.3 s and 4.8 s. */
export const RUNES: Rune[] = Array.from({ length: 40 }, (_, i) => {
  const h = (k: number) => hash(i, k, 91), end = Math.round(70 + (74 * i) / 39);
  return { glyph: i % 10, edge: (i * 0.618034 + h(1) * 0.02) % 1, start: Math.max(0, end - 68 - Math.floor(h(2) * 30)), end, bow: (h(3) - 0.5) * 90, phase: h(4) * 6.28 };
});

/** The point a fraction p of the way round a rectangle of half size (w, h), centred on 0. */
export function onEdge(p: number, w: number, h: number): [number, number] {
  let d = p * 4 * (w + h);
  if (d < 2 * w) return [d - w, h];
  if ((d -= 2 * w) < 2 * h) return [w, h - d];
  if ((d -= 2 * h) < 2 * w) return [w - d, -h];
  return [-w, d - 2 * w - h];
}

/** A rune at frame f, or null when it is not in flight: from the edge of a (2w x 2h) view to (tx, ty), slow at first, on a bowed path, floating up and
 *  down. u: 0..1 of the flight; a: opacity, fading in over 20 frames in five steps. */
export function runeAt(r: Rune, f: number, w: number, h: number, tx: number, ty: number) {
  if (f < r.start || f > r.end) return null;
  const u = (f - r.start) / (r.end - r.start), e = u ** 1.7, [sx, sy] = onEdge(r.edge, w - 5, h - 6), dx = tx - sx, dy = ty - sy, l = Math.hypot(dx, dy) || 1;
  const side = r.bow * Math.sin(Math.PI * e) * Math.min(1, l / 200);
  return { x: sx + dx * e - (dy / l) * side, y: sy + dy * e + (dx / l) * side + 4 * Math.sin(f * 0.13 + r.phase) * Math.sin(Math.PI * u), u, a: Math.min(1, Math.ceil((f - r.start + 1) / 4) / 5) };
}

interface Puff { born: number; life: number; x0: number; x1: number; rise: number }
/** Smoke at the feet: wisps while the chosen sinks, then a ring of dust thrown out both ways as the soles touch down. x from the feet, rise = px climbed. */
export const SMOKE: Puff[] = Array.from({ length: 38 }, (_, i) => {
  const h = (k: number) => hash(i, k, 37), side = i % 2 ? 1 : -1;
  return i < 14 ? { born: 170 + 5 * (i >> 1), life: 36, x0: side * h(1) * 5, x1: side * (5 + h(2) * 12), rise: 4 + h(3) * 10 }
    : { born: TOUCH - 3 + Math.floor(h(4) * 6), life: 24 + Math.floor(h(5) * 8), x0: side * 3, x1: side * (6 + h(2) * 24), rise: 1 + h(3) * 9 };
});
export function puffAt(p: Puff, f: number) {
  const u = (f - p.born) / p.life;
  if (u < 0 || u >= 1) return null;
  return { x: p.x0 + (p.x1 - p.x0) * EOUT(u), y: 2 + p.rise * u, size: Math.min(3, Math.floor(u * 4)), a: u < 0.5 ? 0.8 : u < 0.75 ? 0.6 : 0.4 };
}

// ---------- the farewell: the battle is won, the runes leave the chosen and take its life along ----------

/** The camera closes in until OUT; the runes well out for 5 s until DROP; the chosen falls and lands at LAND, where the sprite's own death (30 frames) begins; it lies still until OVER. */
export const OUT = 40, DROP = OUT + 150, LAND = DROP + 8, OVER = LAND + 56;
export function farewellAt(f: number): CineState {
  const up = f < DROP ? EIO(ramp(f, OUT, OUT + 80)) : 1 - EIN(ramp(f, DROP, LAND));
  return {
    dark: 0.9 * ramp(f, 8, 34), disc: 0, white: 0, quake: f >= LAND && f < LAND + 6 ? 2 : 0, focus: EIO(ramp(f, 6, OUT)),
    // it hangs rather than floats: a slow breath, sinking as the runes go
    lift: Math.round((8 + 0.8 * Math.sin((2 * Math.PI * f) / 100) - 4 * ramp(f, OUT + 60, DROP)) * up), sway: Math.round(1.4 * Math.sin((2 * Math.PI * (f - OUT)) / 120) * up),
    red: ramp(f, OUT, DROP) ** 2.2,
    glow: 1 - LEAVE.filter(r => r.start < f).length / LEAVE.length,
  };
}
/** The same 40 runes on their way out, one after the other; the last one is gone at DROP. */
export const LEAVE: Rune[] = RUNES.map((r, i) => { const start = OUT + Math.round((116 * i) / 39); return { ...r, start, end: start + 66 - Math.round((32 * i) / 39) }; });
/** A leaving rune at frame f, or null: from the body's flanks at (tx, ty), clear of the face, it drifts up and outward in a (2w x 2h) view, slower and slower, fading in five steps over its second half. */
export function leaveAt(r: Rune, f: number, w: number, h: number, tx: number, ty: number) {
  if (f < r.start || f > r.end) return null;
  const u = (f - r.start) / (r.end - r.start), v = ((r.edge * 7) % 1) * 2 - 1, out = Math.sign(v) || 1, side = (out * (0.2 + 0.8 * Math.abs(v))) * Math.min(w * 0.85, 120), rise = Math.min(h * 0.95, 130) * (0.45 + 0.55 * Math.cos(r.phase) ** 2);
  return { x: tx + out * (4 + 2 * Math.abs(Math.sin(r.phase))) + side * EOUT(u) + 4 * Math.sin(f * 0.13 + r.phase) * u, y: ty - 4 + 4 * Math.cos(r.phase * 3) + rise * u ** 0.8, u, a: u < 0.5 ? 1 : Math.ceil((1 - u) * 10) / 5 };
}
/** The dust the falling body throws up at LAND: the landing ring of the first cinematic. */
export const dustAt = (f: number) => SMOKE.slice(14).map(p => puffAt(p, f - LAND + TOUCH));

// ---------- pixels ----------

export const CELL = 16, SPARK = 10, PUFF = 13; // glyph sheet: cells 0-9 runes, 10-12 the flash of an absorbed rune, 13-16 smoke
const FUTHARK = [
  '#..#. #.#.# ##.#. #.#.. ##... #.... #....', '##... #.#.. #..#. #...# #...# #...# #...#', '#.... ##... #.#.. #..#. #.#.. ##... #....',
  '#.... ##... #.#.. ##.#. #.#.. #..#. #....', '###.. #..#. #.#.. ##... #.#.. #..#. #...#', '#.#.# #.#.# .###. ..#.. ..#.. ..#.. ..#..',
  '..#.. .###. #.#.# ..#.. ..#.. ..#.. ..#..', '..#.. .#.#. #...# .#.#. ..#.. .#.#. #...#', '#...# #...# ##..# #.#.# #..## #...# #...#',
  '#...# ##.## #.#.# #.#.# ##.## #...# #...#',
];
/** The glyph cells in MASTER indices: violet (28) strokes on a plum (26) halo; soft grey smoke with a violet underside. */
export function glyphs(): Ix[] {
  const cell = (at: (x: number, y: number) => number): Ix => ({ w: CELL, h: CELL, px: Int16Array.from({ length: CELL * CELL }, (_, p) => at(p % CELL, Math.floor(p / CELL))) });
  const runes = FUTHARK.map(g => {
    const rows = g.split(' '), on = (x: number, y: number) => rows[y - 4]?.[x - 5] === '#';
    return cell((x, y) => on(x, y) ? 28 : on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1) ? 26 : -1);
  });
  const sparks = [2, 5, 7].map((r, i) => cell((x, y) => { // a four-pointed star, then its points flying apart
    const a = Math.abs(x - 8), b = Math.abs(y - 8), m = Math.min(a, b), d = Math.max(a, b);
    return d > r || m > (i === 1 && d < 3 ? 1 : 0) || (i === 2 && d < 4) ? -1 : 28;
  }));
  const puffs = [2.6, 4, 5.6, 5.8].map((r, i) => cell((x, y) => {
    const dx = x - 7.5, dy = y - 7.5, lit = -dx - dy;
    if (dx * dx + dy * dy > r * r || (i === 3 && BAYER4[(y % 4) * 4 + (x % 4)] < 7)) return -1;
    return lit > -r * 0.3 ? 10 : lit > -r * 1.1 ? 9 : 28;
  }));
  return [...runes, ...sparks, ...puffs];
}

export const GLOW_PAD = 2;
/** The glow of a unit's whole sheet (RGBA rows top to bottom, W x H, frames fw x fh) as premultiplied RGBA, rows bottom to top (a DataTexture is not flipped),
 *  each frame padded by GLOW_PAD so the rim is never cut. Outside the figure: a violet rim, 1 px solid and 1 px half clear. On the figure: alpha 0, so
 *  with (ONE, 1 - alpha) blending the colour is only added to the pixels beneath: strong on the ink line, faint inside. */
export function glowSheet(src: ArrayLike<number>, W: number, H: number, fw: number, fh: number) {
  const P = GLOW_PAD, gw = fw + 2 * P, gh = fh + 2 * P, cols = W / fw, rows = H / fh, w = cols * gw, h = rows * gh, data = new Uint8Array(w * h * 4);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const on = (x: number, y: number) => x >= 0 && y >= 0 && x < fw && y < fh && src[((r * fh + y) * W + c * fw + x) * 4 + 3] > 128; // the contact shadow does not count
    for (let y = -P; y < fh + P; y++) for (let x = -P; x < fw + P; x++) {
      const near = on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1);
      let col: number, k = 1, a = 0;
      if (on(x, y)) [col, k] = on(x - 1, y) && on(x + 1, y) && on(x, y - 1) && on(x, y + 1) ? [27, 0.32] : [28, 0.8];
      else if (near) { col = 28; a = 1; }
      else if (on(x - 1, y - 1) || on(x + 1, y - 1) || on(x - 1, y + 1) || on(x + 1, y + 1) || on(x - 2, y) || on(x + 2, y) || on(x, y - 2) || on(x, y + 2)) { col = 27; a = k = 0.5; }
      else continue;
      const o = ((h - 1 - (r * gh + y + P)) * w + c * gw + x + P) * 4;
      for (let i = 0; i < 3; i++) data[o + i] = MASTER_RGB[col][i] * k;
      data[o + 3] = 255 * a;
    }
  }
  return { data, w, h };
}
