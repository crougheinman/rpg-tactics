// Svala's part in her isolated Soul Crush, Blackwing Hex (painted/svala-crush.ts), made from the real PNG as the game does it. Same checks as Aldric's and Ylva's in painted.test.ts.
import { beforeAll, describe, expect, it } from 'vitest';
import { FH, FW, PAINTED_SPRITES, stillFor } from './art';
import { BURST, END, HOLD, SNAP, STREAMS } from './blackwing-time';
import { PAINTED_SPECS, paintedCrush, paintedFrames } from './painted';
import { placesAt } from './painted/svala-crush';
import { Ix, RGB } from './pixel';
import { decode } from './png.fixture';

const pngs = import.meta.glob<string>('../../public/sprites/svala.png', { query: '?inline', import: 'default', eager: true });
const [file, dx, dy] = PAINTED_SPRITES.Svala, spec = PAINTED_SPECS.Svala!, CELL = 48, PAD = 8, SOLES = 39, FOOT = 22, SLAMMED = 129;
const diff = (a: Ix, b: Ix) => a.px.reduce((n, v, i) => n + +(v !== b.px[i]), 0);
const extent = (f: Ix) => { const at = [...f.px].flatMap((v, p) => (v >= 0 ? [[p % CELL, Math.floor(p / CELL)]] : [])), xs = at.map(a => a[0]), ys = at.map(a => a[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };

describe('Svala\'s Blackwing Hex', () => {
  let still: Ix, pal: RGB[], frames: Ix[], idle: Ix;
  /** Is one of the still's colours behind these `inks` letters within r px of the point (from her soles) on frame i? */
  const near = (i: number, [x, y]: [number, number], letters: string, r = 1) => {
    const want = new Set([...letters].map(k => still.px[spec.inks[k][1] * FW + spec.inks[k][0]]));
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (want.has(frames[i].px[(SOLES - y + b) * CELL + FOOT + x + a])) return true;
    return false;
  };
  beforeAll(async () => { ({ img: still, pal } = stillFor('Svala', await decode(pngs[`../../public/${file}`]))); frames = paintedCrush(still, spec, dx, dy); idle = paintedFrames(still, spec, dx, dy)[0]; });

  it('is 150 frames of 48x48, deterministic, in the still\'s own colours', () => {
    expect(frames).toHaveLength(END);
    for (const f of frames) { expect([f.w, f.h, f.px.length]).toEqual([CELL, CELL, CELL * CELL]); expect(Math.max(...f.px)).toBeLessThan(pal.length); }
    expect(paintedCrush(still, spec, dx, dy).map(f => f.px.join())).toEqual(frames.map(f => f.px.join()));
  });
  it('starts and ends exactly on idle frame 0, on the anchor of the larger cell', () => {
    for (const f of [frames[0], frames[END - 1]]) f.px.forEach((v, p) => { const x = p % CELL - PAD, y = Math.floor(p / CELL) - PAD; if (v !== (x >= 0 && y >= 0 && x < FW && y < FH ? idle.px[y * FW + x] : -1)) throw new Error(`differs at ${x},${y}`); });
  });
  it('is never cut by the cell and stands on the soles\' row in every frame', () => {
    frames.forEach((f, i) => { const b = extent(f); expect([i, b.x0 > 0, b.x1 < CELL - 1, b.y0 > 0, b.y1]).toEqual([i, true, true, true, SOLES]); });
  });
  it('is one figure: no scraps beside it, no pinholes', () => {
    frames.forEach((f, i) => {
      const beside = (p: number) => [p % CELL ? p - 1 : -1, p % CELL < CELL - 1 ? p + 1 : -1, p - CELL, p + CELL], seen = new Set<number>(), sizes: number[] = [];
      f.px.forEach((v, p) => {
        if (v < 0) { if (beside(p).every(q => f.px[q] >= 0)) throw new Error(`frame ${i}: hole at ${p % CELL},${Math.floor(p / CELL)}`); return; }
        if (seen.has(p)) return;
        const part = [p];
        seen.add(p);
        for (const q of part) for (const n of beside(q)) if (f.px[n] >= 0 && !seen.has(n)) { seen.add(n); part.push(n); }
        sizes.push(part.length);
      });
      expect([i, sizes.length]).toEqual([i, 1]);
    });
  });
  it('has a pose of its own on every stroke, in the storm, in the hold and on the burst; the staff snaps through exactly on the strokes', () => {
    const own = [...STREAMS, 105, HOLD, BURST];
    for (const a of own) for (const b of own) if (a < b) expect([a, b, diff(frames[a], frames[b]) > 150]).toEqual([a, b, true]);
    for (const s of STREAMS) expect([s, diff(frames[s - 1], frames[s]) > 300 && diff(frames[s], frames[s + 1]) < diff(frames[s - 1], frames[s]) / 2]).toEqual([s, true]);
  });
  it('flows: no frame repeats the one before it, and the slow-motion hold only drifts', () => {
    frames.forEach((f, i) => { if (i) expect([i, diff(f, frames[i - 1]) > 0]).toEqual([i, true]); });
    expect(new Set(frames.slice(HOLD, SNAP).map(f => f.px.join())).size).toBe(SNAP - HOLD);
    const far = (a: number, b: number) => Math.hypot(...placesAt(a).crystal.map((v, k) => v - placesAt(b).crystal[k]));
    for (let i = HOLD + 1; i < SNAP; i++) expect([i, far(i, i - 1) <= 2.3]).toEqual([i, true]);
  });
  it('lifts the staff and taps it down, raises both arms, turns it over her head, crouches into the slam', () => {
    const y = (f: number) => placesAt(f).butt[1], [stand, risen, slam] = [0, 30, BURST].map(i => extent(frames[i]));
    expect([y(0), y(8) >= 3, y(10), y(18), y(24)]).toEqual([0, true, 0, 0, 0]);
    expect([risen.y0 <= stand.y0 - 8, risen.x1 >= stand.x1 + 8]).toEqual([true, true]);
    for (let f = 72; f < 106; f++) expect([f, placesAt(f).crystal[1] >= 17, Math.abs(placesAt(f).crystal[1] - placesAt(f).butt[1]) < 15]).toEqual([f, true, true]);
    expect([y(127) >= 6, y(128) > 0, y(SLAMMED), y(BURST), y(138)]).toEqual([true, true, 0, 0, 0]);
    expect([placesAt(127).back[1] - placesAt(BURST).back[1] >= 5, slam.x1 - slam.x0 > 24]).toEqual([true, true]);
  });
  it('the strokes: across to the front, back across her, straight ahead; the free hand is flung forward with each', () => {
    const at = (f: number) => placesAt(f).crystal, [a, b, c] = STREAMS;
    expect([at(a - 1)[0] < -8, at(a)[0] > 10, at(b - 1)[0] > 8, at(b)[0] < -8, at(c)[0] > 10, Math.abs(at(c)[1] - placesAt(c).butt[1]) <= 4]).toEqual(Array(6).fill(true));
    for (const s of STREAMS) expect([s, placesAt(s).hand[0] - placesAt(s - 1).hand[0] >= 4]).toEqual([s, true]);
  });
  it('placesAt says where things are: the crystal shines and the hand has skin there', () => {
    for (const f of [10, 24, 30, 34, 46, 58, 66, 76, 95, 110, 120, 130, BURST, 145]) {
      expect([f, 'crystal', near(f, placesAt(f).crystal, 'srnqE')]).toEqual([f, 'crystal', true]);
      expect([f, 'hand', near(f, placesAt(f).hand, 'HPS')]).toEqual([f, 'hand', true]);
    }
  });
});
