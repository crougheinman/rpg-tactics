import { describe, expect, it } from 'vitest';
import { STAGES, TRAINING_SEED, createTraining, stageGrid } from '../core/game';
import { propPixels } from './art';
import { MASTER } from './pixel';
import { hallGrid } from './finale';
import { CEIL, CLOUD_H, CLOUD_W, Cell, FACES, FACE_H, FACE_W, FLOOR, HALL, LIP_H, MIST, Place, RING, Surround, YARD, backdrop, clouds, faces, hazeOf, landTop, mistAt, mistSea, surround } from './surround';

const PLACES: Place[] = [0, 1, 2, YARD, HALL];
const setting = (p: Place, k = 0) => (p === HALL ? { g: hallGrid(), seed: 2701 + k } : p === YARD ? { g: createTraining().grid, seed: TRAINING_SEED + k } : { g: stageGrid(p, STAGES[p].seed + k), seed: STAGES[p].seed + k });
const lands = PLACES.flatMap(p => [0, 1, 2].map(k => { const { g, seed } = setting(p, k); return { p, g, seed, s: surround(g, seed, p) }; }));
const inGrid = (g: { w: number; h: number }, x: number, y: number) => x >= 0 && y >= 0 && x < g.w && y < g.h;
const inMaster = (px: Int16Array, clear = false) => px.every(v => v < MASTER.length && v >= (clear ? -1 : 0));

describe('the land around the grid', () => {
  it('is the same for the same grid, seed and place, and another one for another seed', () => {
    const plain = (s: Surround) => JSON.stringify([s.cells, s.props]);
    for (const { p, g, seed, s } of lands) expect(plain(surround(g, seed, p))).toBe(plain(s));
    const { g } = setting(0);
    expect(plain(surround(g, 1, 0))).not.toBe(plain(surround(g, 2, 0)));
  });
  it('leaves the grid alone: no column and no prop foot on a playable tile, and the heights it was given untouched', () => {
    for (const p of PLACES) {
      const { g, seed } = setting(p), before = [...g.height], s = surround(g, seed, p);
      expect(g.height).toEqual(before);
      expect(s.cells.some(c => inGrid(g, c.x, c.y))).toBe(false);
      expect(s.props.some(q => inGrid(g, Math.round(q.x), Math.round(q.y)))).toBe(false);
      expect(new Set(s.cells.map(c => `${c.x},${c.y}`)).size).toBe(s.cells.length);
      for (let i = 0; i < g.w * g.h; i++) expect(s.at(i % g.w, Math.floor(i / g.w))).toBeUndefined();
    }
  });
  it('closes round the grid without a gap for 6 tiles on every side, and reaches no further than RING', () => {
    for (const { p, g, s } of lands) {
      for (let x = -4; x < g.w + 4; x++) for (let y = -4; y < g.h + 4; y++) if (!inGrid(g, x, y)) expect(s.at(x, y), `${p} ${x},${y}`).toBeDefined();
      for (let i = 0; i < 10; i++) for (let d = 1; d <= (p === 1 ? 4 : 6); d++) for (const [x, y] of [[-d, i], [g.w - 1 + d, i], [i, -d], [i, g.h - 1 + d]]) expect(s.at(x, y), `${p} ${x},${y}`).toBeDefined();
      for (const c of s.cells) { expect(c.d).toBeLessThanOrEqual(RING); expect(c.fade).toBeGreaterThanOrEqual(0); expect(c.fade).toBeLessThan(p === HALL && c.d > 2 ? 1.01 : 1); } // (beyond the hall's walls: dissolved at once)
    }
  });
  it('keeps heights in bounds; beside the grid nothing sinks below the underside of its columns', () => {
    for (const { s } of lands) for (const c of s.cells) {
      expect(Number.isInteger(c.h)).toBe(true);
      expect(c.h).toBeGreaterThan(FLOOR);
      expect(c.h).toBeLessThanOrEqual(CEIL);
      if (c.d < 2) expect(c.h).toBeGreaterThanOrEqual(0);
    }
  });
  it('has relief: cliffs fall away on every side of the dry places, the fen stays flat with open water', () => {
    for (const { p, g, s } of lands) {
      const hs = s.cells.map(c => c.h);
      if (p === 1) { expect(Math.min(...hs)).toBeGreaterThanOrEqual(0); expect(s.cells.filter(c => c.kind === 'low').length).toBeGreaterThan(60); continue; }
      const deep = (ok: (c: Cell) => boolean) => s.cells.some(c => ok(c) && c.h <= -4);
      expect([deep(c => c.x < 0), deep(c => c.x >= g.w), deep(c => c.y < 0), deep(c => c.y >= g.h)]).toEqual([true, true, true, true]);
      expect(Math.max(...hs)).toBeGreaterThanOrEqual(3);
    }
  });
  it('hides no playable tile in any of the four views: neither a column nor the picture of a tree reaches over one', () => {
    const PX = 1 / 24, C = Math.SQRT1_2; // the camera stands along a diagonal, 20 out and 15 up: a line of sight climbs 0.75 per unit
    for (const { p, g, s } of lands) for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      for (let i = 0; i < g.w * g.h; i++) for (const [a, b] of [[0.04, 0.04], [0.96, 0.04], [0.04, 0.96], [0.96, 0.96], [0.5, 0.5]]) {
        const x = (i % g.w) + a, y = Math.floor(i / g.w) + b, top = (g.height[i] + 1) / 2;
        if (i % g.w > 1 && i % g.w < g.w - 2 && i / g.w > 2 && i / g.w < g.h - 2) continue; // rows further in are further from the ring: the outer two decide, the pits among them too
        for (let t = 0.05; t < 14; t += 0.05) {
          const c = s.at(Math.floor(x + sx * C * t), Math.floor(y + sy * C * t));
          if (c && (c.h + 1) / 2 > top + 0.75 * t + 1e-9) throw new Error(`place ${p}: column ${c.x},${c.y} (${c.h}) hides tile ${i} from ${sx},${sy}`);
        }
      }
      // in the screen plane: u to the right, v up (0.6 of the ground depth, 0.8 of the height); d = depth toward the camera
      const view = (x: number, y: number, h: number) => ({ u: (x * sy - y * sx) * C * -1, v: -(x * sx + y * sy) * C * 0.6 + h * 0.8, d: (x * sx + y * sy) * C });
      const centres = g.height.map((h, i) => view((i % g.w) + 0.5, Math.floor(i / g.w) + 0.5, (h + 1) / 2));
      for (const q of s.props) {
        const im = propPixels(q.kind, q.seed * 7 + 1, p), f = view(q.x + 0.5, q.y + 0.5, (q.h + 1) / 2);
        let first = 0; while (im.px[first] < 0) first++; // its topmost painted row
        const crown = f.v + (im.h - 2 - Math.floor(first / im.w)) * PX;
        for (const c of centres) if (f.d > c.d && Math.abs(f.u - c.u) < (im.w / 2) * PX && crown > c.v && f.v < c.v) throw new Error(`place ${p}: a ${q.kind} at ${q.x},${q.y} covers the middle of a tile`);
      }
    }
  });
});

describe('its pictures', () => {
  it('ground, cliffs and mist use master colours only, and repeat exactly', () => {
    for (const { p, seed, s } of lands.filter((_, i) => i % 3 === 0)) {
      for (const kind of ['land', 'built', 'low', 'plank'] as const) {
        const c = s.cells.find(c => c.kind === kind) ?? { ...s.cells[0], kind }, tile = () => landTop(p, c, seed, [true, false, false, false], [false, true, false, false]);
        expect(inMaster(tile().px)).toBe(true);
        expect([...tile().px]).toEqual([...tile().px]);
      }
      const f = faces(p, seed);
      expect([f.w, f.h]).toEqual([FACE_W * FACES.length, FACE_H + LIP_H]);
      expect(inMaster(f.px.slice(0, f.w * FACE_H))).toBe(true); // a cliff has no holes, its overhanging lip has
      expect(inMaster(f.px, true)).toBe(true);
      const m = mistSea(p), k = clouds(p);
      expect([m.w, m.h, k.w, k.h]).toEqual([MIST, MIST, CLOUD_W, CLOUD_H]);
      for (const im of [m, k]) { expect(inMaster(im.px, true)).toBe(true); expect(im.px.some(v => v < 0) && im.px.some(v => v >= 0)).toBe(true); }
      expect(mistAt(p).to).toBeLessThanOrEqual((4 * MIST) / 16 / 2); // gone before its sheet ends
    }
  });
  it('the backdrop fills any screen with master colours, a few of them, is deterministic and darkest at the bottom where the HUD sits', () => {
    const light = MASTER.map(h => [1, 3, 5].reduce((a, i) => a + parseInt(h.slice(i, i + 2), 16), 0));
    for (const p of PLACES) for (const [w, h] of [[427, 267], [375, 812], [667, 375], [142, 89], [1, 1]]) {
      const b = backdrop(p, w, h);
      expect(b.px).toHaveLength(w * h);
      expect(inMaster(b.px)).toBe(true);
      expect(new Set(b.px).size).toBeLessThanOrEqual(12);
      if (w === 427) expect([...backdrop(p, w, h).px]).toEqual([...b.px]);
      if (h < 200) continue;
      const mean = (y0: number, y1: number) => { let a = 0; for (let i = y0 * w; i < y1 * w; i++) a += light[b.px[i]]; return a / ((y1 - y0) * w); };
      expect(mean(Math.floor(h * 0.9), h)).toBeLessThan(mean(Math.floor(h * 0.15), Math.floor(h * 0.35)));
      expect(b.px.includes(hazeOf(p))).toBe(true); // what the land dissolves into is there to receive it
    }
  });
});
