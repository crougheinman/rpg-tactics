import { beforeAll, describe, expect, it } from 'vitest';
import { PAINTED_SPRITES, stillFor } from './art';
import { DETONATE, FLICKS, HOLD, SLASH } from './elemental-time';
import { FH, FW } from './keys';
import { PAINTED_SPECS, paintedCrush, paintedFrames } from './painted';
import { placesAt } from './painted/orm-crush';
import type { Ix, RGB } from './pixel';
import { decode } from './png.fixture';

const pngs = import.meta.glob<string>('../../public/sprites/orm.png', { query: '?inline', import: 'default', eager: true });
const fnv = (fs: Ix[]) => { let h = 0x811c9dc5; for (const f of fs) for (const v of f.px) for (const b of [v & 255, (v >> 8) & 255]) h = Math.imul(h ^ b, 0x01000193); return (h >>> 0).toString(16); };
const diff = (a: Ix, b: Ix) => a.px.reduce((n, v, i) => n + +(v !== b.px[i]), 0);

// Orm's part in his Soul Crush (painted/orm-crush.ts), on the real PNG
describe('Orm\'s Elemental Convergence', () => {
  const [, dx, dy] = PAINTED_SPRITES.Orm, spec = PAINTED_SPECS.Orm!, CELL = 48, PAD = 8, SOLES = 39, FOOT = 22;
  let still: Ix, pal: RGB[], frames: Ix[], idle: Ix;
  const extent = (f: Ix) => { const at = [...f.px].flatMap((v, p) => (v >= 0 ? [[p % CELL, Math.floor(p / CELL)]] : [])), xs = at.map(a => a[0]), ys = at.map(a => a[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };
  /** Is one of the colours behind these ink letters within a pixel of a place of placesAt? */
  const shows = (i: number, [x, y]: [number, number], letters: string) => {
    const on = new Set([...letters].map(k => still.px[spec.inks[k][1] * FW + spec.inks[k][0]])), p = (SOLES - y) * CELL + FOOT + x;
    return [-1, 0, 1].some(a => [-1, 0, 1].some(b => on.has(frames[i].px[p + a + b * CELL])));
  };
  beforeAll(async () => { ({ img: still, pal } = stillFor('Orm', await decode(Object.values(pngs)[0]))); frames = paintedCrush(still, spec, dx, dy); idle = paintedFrames(still, spec, dx, dy)[0]; });

  it('is 150 frames of 48x48, deterministic, in the still\'s own colours', () => {
    expect(frames).toHaveLength(150);
    for (const f of frames) { expect([f.w, f.h, f.px.length]).toEqual([CELL, CELL, CELL * CELL]); expect(Math.max(...f.px)).toBeLessThan(pal.length); }
    expect(fnv(paintedCrush(still, spec, dx, dy))).toBe(fnv(frames));
  });
  it('his plain animations are pixel for pixel what they were before it (update the checksum when his art changes on purpose)', () => { expect(fnv(paintedFrames(still, spec, dx, dy))).toBe('57f16b82'); });
  it('starts and ends exactly on idle frame 0, on the anchor of the larger cell', () => {
    for (const f of [frames[0], frames[149]]) f.px.forEach((v, p) => { const x = p % CELL - PAD, y = Math.floor(p / CELL) - PAD; if (v !== (x >= 0 && y >= 0 && x < FW && y < FH ? idle.px[y * FW + x] : -1)) throw new Error(`differs at ${x},${y}`); });
  });
  it('is never cut by the cell and never leaves the ground: his lowest pixel is on the soles\' row in every frame', () => {
    frames.forEach((f, i) => { const b = extent(f); expect([i, b.x0 > 0, b.x1 < CELL - 1, b.y0 > 0, b.y1]).toEqual([i, true, true, true, SOLES]); });
  });
  it('is one figure: no scraps beside it, no pinholes', () => {
    frames.forEach((f, i) => {
      const near = (p: number) => [p % CELL ? p - 1 : -1, p % CELL < CELL - 1 ? p + 1 : -1, p - CELL, p + CELL], seen = new Set<number>(), sizes: number[] = [];
      f.px.forEach((v, p) => {
        if (v < 0) { if (near(p).every(q => f.px[q] >= 0)) throw new Error(`frame ${i}: hole at ${p % CELL},${Math.floor(p / CELL)}`); return; }
        if (seen.has(p)) return;
        const part = [p];
        seen.add(p);
        for (const q of part) for (const n of near(q)) if (f.px[n] >= 0 && !seen.has(n)) { seen.add(n); part.push(n); }
        sizes.push(part.length);
      });
      expect([i, sizes.length]).toEqual([i, 1]);
    });
  });
  it('has a pose of its own on every flick, in the two-handed grip, in the hold and at the slam; each flick snaps out within one frame', () => {
    const own = [...FLICKS, 105, 124, 134];
    for (const a of own) for (const b of own) if (a < b) expect([a, b, diff(frames[a], frames[b]) > 150]).toEqual([a, b, true]);
    for (const f of FLICKS) expect([f, diff(frames[f - 1], frames[f]) > 250]).toEqual([f, true]);
  });
  it('never stands still, least of all in the slow hold', () => {
    frames.forEach((f, i) => { if (i) expect([i, diff(f, frames[i - 1]) > 0]).toEqual([i, true]); });
    expect(new Set(frames.slice(HOLD, SLASH).map(f => f.px.join())).size).toBe(SLASH - HOLD);
  });
  it('lifts the staff and drives it into the ground by 18, and it stands there until he takes it up again', () => {
    expect([placesAt(16).butt[1] - placesAt(0).butt[1] >= 5, extent(frames[18]).y0 - extent(frames[16]).y0 >= 6]).toEqual([true, true]);
    for (let i = 18; i <= 31; i++) expect([i, Math.abs(placesAt(i).butt[1] - placesAt(0).butt[1]) <= 1]).toEqual([i, true]);
  });
  it('the crystal goes all the way round him in the sweep, ends every flick well in front, is highest in the hold and down before him at the slam', () => {
    let turn = 0;
    const angle = (f: number) => { const { tip, butt } = placesAt(f); return Math.atan2(tip[1] - butt[1], tip[0] - butt[0]); };
    for (let f = 32; f <= 60; f++) { const d = angle(f) - angle(f - 1); turn -= Math.atan2(Math.sin(d), Math.cos(d)); }
    expect(turn).toBeGreaterThan(2 * Math.PI);
    for (const f of FLICKS) { expect(placesAt(f).tip[0]).toBeGreaterThanOrEqual(17); expect(placesAt(f).tip[0] - placesAt(f - 1).tip[0]).toBeGreaterThan(3); }
    expect(placesAt(124).tip[1] - placesAt(0).tip[1]).toBeGreaterThanOrEqual(6);
    for (const f of [134, DETONATE]) expect([f, placesAt(f).tip[1] <= 6, placesAt(f).tip[0] >= 16]).toEqual([f, true, true]);
  });
  it('placesAt says where the crystal and his free hand are: its light and his skin are there', () => {
    for (const i of [12, 19, 30, 45, ...FLICKS, 105, 112, 124, 134]) expect([i, shows(i, placesAt(i).tip, 'wc'), shows(i, placesAt(i).left, 'sSr')]).toEqual([i, true, true]);
  });
});
