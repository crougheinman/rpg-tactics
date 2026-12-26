import { beforeAll, describe, expect, it } from 'vitest';
import { FH, FW, PAINTED_SPRITES, stillFor } from './art';
import { CRATER, END, HITS, HOLD, STOPS, SUNDER, SWAPS, clock, weaponAt } from './arsenal-time';
import { PAINTED_SPECS, paintedCrush, paintedFrames } from './painted';
import { armed, placesAt } from './painted/bersi-crush';
import type { Kit, PaintedSpec, Rig } from './painted/engine';
import { Ix, RGB } from './pixel';
import { decode } from './png.fixture';

const pngs = import.meta.glob<string>('../../public/sprites/bersi.png', { query: '?inline', import: 'default', eager: true });
const diff = (a: Ix, b: Ix) => a.px.reduce((n, v, i) => n + +(v !== b.px[i]), 0);
const fnv = (fs: Ix[]) => { let h = 0x811c9dc5; for (const f of fs) for (const v of f.px) for (const b of [v & 255, (v >> 8) & 255]) h = Math.imul(h ^ b, 0x01000193); return (h >>> 0).toString(16); };

// Bersi's part in his isolated Soul Crush
describe('Bersi\'s Arsenal of War', () => {
  const [file, dx, dy] = PAINTED_SPRITES.Bersi, spec = PAINTED_SPECS.Bersi!, CELL = 48, PAD = 8, SOLES = 39, FOOT = 22;
  let still: Ix, pal: RGB[], frames: Ix[], idle: Ix;
  const extent = (f: Ix) => { const at = [...f.px].flatMap((v, p) => (v >= 0 ? [[p % CELL, Math.floor(p / CELL)]] : [])), xs = at.map(a => a[0]), ys = at.map(a => a[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };
  beforeAll(async () => { ({ img: still, pal } = stillFor('Bersi', await decode(pngs[`../../public/${file}`]))); frames = paintedCrush(still, spec, dx, dy); idle = paintedFrames(still, spec, dx, dy)[0]; });

  it('is 150 frames of 48x48, deterministic, in the still\'s own colours', () => {
    expect(frames).toHaveLength(END);
    for (const f of frames) { expect([f.w, f.h, f.px.length]).toEqual([CELL, CELL, CELL * CELL]); expect(Math.max(...f.px)).toBeLessThan(pal.length); }
    expect(fnv(paintedCrush(still, spec, dx, dy))).toBe(fnv(frames));
  });
  it('leaves his six plain animations as they are without it', () => {
    expect(fnv(paintedFrames(still, spec, dx, dy))).toBe(fnv(paintedFrames(still, { ...spec, crush: undefined }, dx, dy)));
    expect(fnv(paintedFrames(still, spec, dx, dy))).toBe('2d45bf34'); // taken before the clip existed; update it when his art changes on purpose
  });
  it('starts and ends exactly on idle frame 0, on the anchor of the larger cell', () => {
    for (const f of [frames[0], frames[149]]) f.px.forEach((v, p) => { const x = p % CELL - PAD, y = Math.floor(p / CELL) - PAD; if (v !== (x >= 0 && y >= 0 && x < FW && y < FH ? idle.px[y * FW + x] : -1)) throw new Error(`differs at ${x},${y}`); });
  });
  it('is never cut by the cell and stands on the soles\' row in every frame, without having to be lifted there', () => {
    frames.forEach((f, i) => { const b = extent(f); expect([i, b.x0 > 0, b.x1 < CELL - 1, b.y0 > 0, b.y1]).toEqual([i, true, true, true, SOLES]); });
    const loose = { ...spec, crush: (spec.crush as [number, Partial<Rig>][]).map(([f, o, ...e]) => [f, { ...o, ground: 0 }, ...e]) } as PaintedSpec;
    expect(fnv(paintedCrush(still, loose, dx, dy))).toBe(fnv(frames)); // no weapon reaches below his boots, so placesAt's heights hold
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
  it('has a pose of its own on every hit and in the high guard', () => {
    const own = [...HITS.map(h => h.f), 105];
    for (const a of own) for (const b of own) if (a < b) expect([a, b, diff(frames[a], frames[b]) > 80]).toEqual([a, b, true]);
  });
  it('flows: a picture is repeated only in a hit-stop, with the blade in the earth and at the very end; the slow hold never repeats one', () => {
    expect(new Set(frames.map(f => f.px.join())).size).toBeGreaterThanOrEqual(135);
    frames.forEach((f, i) => { if (i && !diff(f, frames[i - 1])) expect([i, clock(i) < i || (i >= CRATER && i < CRATER + 5) || i === 149]).toEqual([i, true]); });
    expect(new Set(frames.slice(HOLD, SUNDER).map(f => f.px.join())).size).toBe(SUNDER - HOLD);
    for (let i = HOLD + 1; i < SUNDER; i++) expect([i, diff(frames[i], frames[i - 1]) < 260]).toEqual([i, true]); // a drift
    expect(STOPS.every(([f]) => diff(frames[f], frames[f - 1]) > 60)).toBe(true); // every blow snaps in
  });
  it('holds the weapon of arsenal-time: the drawn one changes exactly on the swaps, each with a silhouette of its own', () => {
    const drawn: number[] = [], spy: PaintedSpec = { ...spec, draw: (k: Kit, p: Rig) => { drawn.push(p.free ? p.fx - 1 : 0); return spec.draw(k, p); } };
    paintedCrush(still, spy, dx, dy);
    const seen = drawn.slice(-END); // the engine draws the fall once first, to measure it
    expect(seen).toEqual(Array.from({ length: END }, (_, f) => weaponAt(f)));
    expect(seen.flatMap((w, f) => (f && w !== seen[f - 1] ? [f] : []))).toEqual(SWAPS);
    for (const s of SWAPS) expect([s, diff(frames[s], frames[s - 1]) > 120]).toEqual([s, true]);
    // the same pose with each weapon in turn: only what he holds differs
    const pose = { ...(spec.crush as [number, Partial<Rig>][]).find(([f]) => f === 30)![1], arm: [22, 20] as [number, number], tip: -0.9 };
    const each = [1, 2, 3, 4].map(fx => paintedCrush(still, { ...spec, draw: (k, p) => armed(k, p), crush: [[0, { ...pose, fx }], [1, { ...pose, fx }]] }, dx, dy)[0]);
    for (const a of each) for (const b of each) if (a !== b) expect(a.px.reduce((n, v, i) => n + +(v >= 0 !== b.px[i] >= 0), 0)).toBeGreaterThan(40);
  });
  it('coils, bashes and thrusts far ahead, drags the axe behind him, reaches up in the uppercut and the high guard, buries the blade', () => {
    const [stand, coil, bash, thrust, wound, rip, up, roof, sunder] = [0, 7, 13, 21, 41, 51, 87, 105, 126].map(i => extent(frames[i]));
    expect([coil.y0 - stand.y0 >= 4, bash.x1 - stand.x1 >= 10, thrust.x1 - stand.x1 >= 10, wound.x0 <= 3, rip.x1 - stand.x1 >= 10, up.y0 <= stand.y0 - 6, roof.y0 <= stand.y0 - 6 && roof.x0 < 12, sunder.x1 - stand.x1 >= 10]).toEqual(Array(8).fill(true));
  });
  it('placesAt says where things are: gloves at both hands, the sword\'s point and the axe\'s edge pale and on the outline, boots on the ground', () => {
    const near = (f: number, [x, y]: number[], r: number, letters: string) => { const ok = new Set([...letters].map(k => still.px[spec.inks[k][1] * FW + spec.inks[k][0]])); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (ok.has(frames[f].px[(SOLES - y + j) * CELL + FOOT + x + i])) return true; return false; };
    for (const { f } of HITS) { const q = placesAt(f); expect([f, near(f, q.right, 1, 'cCBb'), near(f, q.tip, 2, 'whul'), q.boots.every(b => b[1] === 0)]).toEqual([f, true, true, true]); }
    for (const f of [51, 67, 72, 80, 85, 87, 92, 105, 115, 122, 126]) expect([f, near(f, placesAt(f).left, 1, 'cCBb')]).toEqual([f, true]);
    for (let f = 0; f < END; f++) expect([f, placesAt(f).shield !== null]).toEqual([f, weaponAt(f) === 0]);
    expect(placesAt(13).shield![0]).toBeGreaterThanOrEqual(18);
    expect([placesAt(105).tip[1] > 30, placesAt(126).tip[1] <= 1, placesAt(126).tip[0] > 18]).toEqual([true, true, true]);
  });
});
