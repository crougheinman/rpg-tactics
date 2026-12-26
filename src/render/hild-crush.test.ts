// Hild's part in her Soul Crush (painted/hild-crush.ts), on the real PNG. Her other animations are guarded in painted.test.ts.
import { beforeAll, describe, expect, it } from 'vitest';
import { FH, FW, PAINTED_SPRITES, stillFor } from './art';
import { PAINTED_SPECS, paintedCombo, paintedCrush, paintedFrames } from './painted';
import { placesAt } from './painted/hild-crush';
import type { Ix, RGB } from './pixel';
import { decode } from './png.fixture';
import { crestAt } from './sanctified';
import { COMMAND, PILLAR, RIBBONS, SOLAR } from './sanctified-time';

const png = import.meta.glob<string>('../../public/sprites/hild.png', { query: '?inline', import: 'default', eager: true })['../../public/sprites/hild.png'];
const diff = (a: Ix, b: Ix) => a.px.reduce((n, v, i) => n + +(v !== b.px[i]), 0);
const fnv = (fs: Ix[]) => { let h = 0x811c9dc5; for (const f of fs) for (const v of f.px) h = Math.imul(h ^ (v & 0xffff), 0x01000193); return (h >>> 0).toString(16); };

describe('Hild\'s Sanctified Verdict', () => {
  const [, dx, dy] = PAINTED_SPRITES.Hild, spec = PAINTED_SPECS.Hild!, CELL = 48, PAD = 8, SOLES = 39, FOOT = 22;
  let still: Ix, pal: RGB[], frames: Ix[], idle: Ix;
  const extent = (f: Ix) => { const at = [...f.px].flatMap((v, p) => (v >= 0 ? [[p % CELL, Math.floor(p / CELL)]] : [])), xs = at.map(a => a[0]), ys = at.map(a => a[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };
  const inks = (letters: string[]) => new Set(letters.map(k => still.px[spec.inks[k][1] * FW + spec.inks[k][0]])), cell = ([x, y]: [number, number]) => (SOLES - y) * CELL + FOOT + x;
  const about = (i: number, at: [number, number], of: Set<number>) => { const p = cell(at); return [p - CELL, p - 1, p, p + 1, p + CELL].filter(q => of.has(frames[i].px[q])).length; };
  beforeAll(async () => { ({ img: still, pal } = stillFor('Hild', await decode(png))); frames = paintedCrush(still, spec, dx, dy); idle = paintedFrames(still, spec, dx, dy)[0]; });

  it('is 150 frames of 48x48, deterministic, in the still\'s own colours', () => {
    expect(frames).toHaveLength(150);
    for (const f of frames) { expect([f.w, f.h, f.px.length]).toEqual([CELL, CELL, CELL * CELL]); expect(Math.max(...f.px)).toBeLessThan(pal.length); }
    expect(fnv(paintedCrush(still, spec, dx, dy))).toBe(fnv(frames));
  });
  it('leaves her mending and her blast pixel for pixel what they were (update the checksum when they change on purpose)', () => {
    expect(fnv(paintedCombo(still, spec, dx, dy).flat())).toBe('a107c7dd');
  });
  it('starts and ends exactly on idle frame 0, on the anchor of the larger cell', () => {
    for (const f of [frames[0], frames[149]]) f.px.forEach((v, p) => { const x = p % CELL - PAD, y = Math.floor(p / CELL) - PAD; if (v !== (x >= 0 && y >= 0 && x < FW && y < FH ? idle.px[y * FW + x] : -1)) throw new Error(`differs at ${x},${y}`); });
  });
  it('is never cut by the cell; her lowest pixel is always on the soles\' row (her toes while she floats: the lift is the scene\'s)', () => {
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
  it('has an image of its own on every ribbon, in the air and as the pillar strikes; the wrist flicks the staff up on each ribbon', () => {
    const own = [...RIBBONS, 105, PILLAR];
    for (const a of own) for (const b of own) if (a < b) expect([a, b, diff(frames[a], frames[b]) > 10]).toEqual([a, b, true]);
    for (const r of RIBBONS) expect([r, placesAt(r).crest[1] - placesAt(r - 1).crest[1], diff(frames[r - 1], frames[r]) > 25]).toEqual([r, r === 85 ? 1 : 2, true]);
  });
  it('flows: the slow motion never shows an image twice, and nothing stands still for long', () => {
    const slow = frames.slice(SOLAR, COMMAND);
    expect(new Set(slow.map(f => f.px.join())).size).toBe(slow.length);
    expect(new Set(frames.map(f => f.px.join())).size).toBeGreaterThanOrEqual(140);
    for (let i = 2; i < 149; i++) expect([i, diff(frames[i], frames[i - 1]) + diff(frames[i - 1], frames[i - 2]) > 0]).toEqual([i, true]);
  });
  it('prays with her eyes shut, raises the staff over her head, levels it, is blown out wide as she floats, and points it at the ground', () => {
    const eye = still.px[12 * FW + 16], sees = (i: number) => frames[i].px.includes(eye); // the blue of her eye
    expect([5, 9, 12, 24, 60, 115, 129, 145, 147].map(sees)).toEqual([false, false, false, true, true, true, true, false, true]);
    const [pray, raised, aimed, float, down] = [12, 28, 60, 108, 129].map(i => extent(frames[i]));
    expect([pray.y0 - raised.y0 >= 9, aimed.x1 - pray.x1 >= 12, float.x0 <= pray.x0 - 4, down.x1 > pray.x1 + 8, down.x0 < pray.x0]).toEqual(Array(5).fill(true));
  });
  it('placesAt says where things are: gold at the staff\'s head, skin at her left hand', () => {
    const gold = inks(['c', 'y', 'G', 'O', 'o', 'r']), skin = inks(['p', 'P', 'i']);
    for (const i of [1, 12, 24, 30, 40, 46, 60, 61, 76, 95, 105, 115, 128, 129, 136, 141, 145]) {
      const { crest, hand } = placesAt(i);
      expect([i, about(i, crest, gold) >= 4, about(i, hand, skin) >= 1]).toEqual([i, true, true]);
    }
    expect([placesAt(12).back, placesAt(PILLAR).crest[1] < 6, placesAt(PILLAR).tip[1] > 18]).toEqual([[-4, 10], true, true]);
  });
  it('the light of the scene (crestAt) sits on the staff\'s head: within 3 px but for the moment she takes it up', () => {
    for (let i = 4; i < 150; i++) { const [a, b] = [placesAt(i).crest, crestAt(i)]; expect([i, Math.hypot(a[0] - b[0], a[1] - b[1]) <= 3.7]).toEqual([i, true]); }
  });
});
