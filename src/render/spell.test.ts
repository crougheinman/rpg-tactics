import { describe, expect, it } from 'vitest';
import { Dot } from './arrow';
import { ATTACK } from '../core/combo';
import { BEAD, CAST, DRAW, END, FLIGHT, IMPACTS, INKS, ORBS, RELEASES, SMOKE, SUMMON, TRAIL, burstAt, circleAt, element, flightAt, floatAt, orbAt, puffAt, smokeAt, split } from './spell';

const frames = Array.from({ length: END + 4 }, (_, i) => i - 2), orbs = Array.from({ length: ORBS }, (_, i) => i), both = [false, true];
const whole = (ds: Dot[]) => { for (const d of ds) if (![d.x, d.y, d.w].every(Number.isInteger) || d.w < 1 || !INKS[d.ink] || !(d.a > 0 && d.a <= 1) || Math.abs(d.x) > 200 || Math.abs(d.y) > 200) throw new Error(JSON.stringify(d)); };
const area = (ds: Dot[]) => ds.reduce((n, d) => n + d.w, 0);
/** Which ramps (0-3 the elements, 4 the Bead) the dots use. */
const ramps = (ds: Dot[]) => [...new Set(ds.map(d => d.ink >> 2).filter(r => r <= BEAD))].sort();
const targets: [number, number][] = [[4, 2], [30, -40], [60, -10], [-45, -30], [0, -45], [0, 0]];
/** All of one cast on frame f. */
const all = (f: number, bead: boolean) => [circleAt(f, bead), ...orbs.flatMap(i => [floatAt(i, f, bead), flightAt(i, 50, -30, f, bead), burstAt(i, f - IMPACTS[i], bead), smokeAt(i, f - IMPACTS[i], bead)])];

describe('the damage', () => {
  it('comes in four whole parts that add up to it, the larger first', () => {
    for (let n = 0; n <= 400; n++) {
      const s = split(n);
      expect(s).toHaveLength(ORBS);
      expect(s.reduce((a, b) => a + b)).toBe(n);
      expect(s).toEqual([...s].sort((a, b) => b - a));
      expect(s[0] - s[3]).toBeLessThanOrEqual(1);
    }
    expect([split(22), split(1), split(0)]).toEqual([[6, 6, 5, 5], [1, 0, 0, 0], [0, 0, 0, 0]]);
  });
  it('is split like that for whoever has `hits`', () => { for (const { hits } of Object.values(ATTACK)) if (hits) expect(hits).toBe(ORBS); });
});

describe('the timeline', () => {
  it('is 1.2 s: summoned, let go and landed one after another, the last blow well inside the clip', () => {
    expect(CAST).toBe(36);
    for (const t of [SUMMON, RELEASES, IMPACTS]) { expect(t).toHaveLength(ORBS); t.forEach((f, i) => { if (i) expect(f).toBeGreaterThan(t[i - 1]); }); }
    expect(IMPACTS[0]).toBeGreaterThan(0); expect(IMPACTS[3]).toBeLessThan(CAST);
    expect(FLIGHT).toBeGreaterThanOrEqual(2); expect(FLIGHT).toBeLessThanOrEqual(3);
    orbs.forEach(i => { expect(RELEASES[i]).toBe(IMPACTS[i] - FLIGHT); expect(RELEASES[i] - SUMMON[i]).toBeGreaterThan(3); });
    expect(DRAW[1]).toBeLessThan(RELEASES[0]);
  });
  it('draws only while it lasts, whole pixels in its own colours, the same every time, and few enough for the scene\'s mesh', () => {
    for (const bead of both) for (const f of frames) {
      const now = all(f, bead), n = now.flat().length;
      now.forEach(whole);
      expect(now).toEqual(all(f, bead));
      expect(n).toBeLessThan(1500); // two casts fit into the 3000 quads of scene.ts
      if (f < DRAW[0] || f >= END) expect(n).toBe(0);
      else expect(n).toBeGreaterThan(0);
    }
  });
});

describe('the circle', () => {
  it('grows clockwise from the back while it is drawn, stands, and crumbles after the last blow', () => {
    const size = frames.map(f => area(circleAt(f, false))), at = (f: number) => size[f + 2];
    for (let f = DRAW[0]; f < DRAW[1]; f++) expect(at(f + 1)).toBeGreaterThan(at(f));
    for (let f = DRAW[1]; f < IMPACTS[3]; f++) expect(at(f)).toBe(at(DRAW[1]));
    for (let f = IMPACTS[3] + 2; f < IMPACTS[3] + 12; f++) expect(at(f + 1)).toBeLessThan(at(f));
    const first = circleAt(DRAW[0], false);
    expect(Math.min(...first.map(d => d.x))).toBeGreaterThanOrEqual(-1); // the right half first
  });
  it('lies flat round the middle of the tile', () => {
    const ds = circleAt(DRAW[1] + 1, false), x = ds.flatMap(d => [d.x, d.x + d.w - 1]), y = ds.map(d => d.y);
    expect([Math.min(...x) + Math.max(...x), Math.min(...y) + Math.max(...y)]).toEqual([0, 0]);
    expect((Math.max(...y) * 2 + 1) / (Math.max(...x) * 2 + 1)).toBeCloseTo(0.6, 1);
  });
  it('has the colours of all four orbs; with the Bead only violet', () => { expect([ramps(circleAt(12, false)), ramps(circleAt(12, true))]).toEqual([[0, 1, 2, 3], [BEAD]]); });
});

describe('the orbs', () => {
  it('are red, green, blue and yellow; with the Bead every one is black in violet', () => {
    const f = RELEASES[0] - 1, black = INKS.length - 1;
    const strong = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), [red, green, blue, yellow] = orbs.map(i => strong(INKS[element(i, false) + 2]));
    expect([red[0] > 2 * red[1], green[1] > 2 * green[0], blue[2] > 2 * blue[0], yellow[0] > 4 * yellow[2] && yellow[1] > 4 * yellow[2]]).toEqual([true, true, true, true]);
    for (const i of orbs) {
      expect(ramps(floatAt(i, f, false))).toEqual([i]);
      expect(floatAt(i, f, false).some(d => d.ink === black)).toBe(false);
      expect(ramps(floatAt(i, f, true))).toEqual([BEAD]);
      expect(area(floatAt(i, f, true).filter(d => d.ink === black))).toBeGreaterThan(15);
      expect([ramps(burstAt(i, 2, false)), ramps(burstAt(i, 2, true))]).toEqual([[i], [BEAD]]);
    }
  });
  it('float over his head, apart from each other, from their summoning to their release', () => {
    for (const f of frames) {
      const up = orbs.map(i => orbAt(i, f));
      up.forEach((o, i) => { expect(!!o).toBe(f >= SUMMON[i] && f <= RELEASES[i]); if (o) expect(o.y).toBeGreaterThan(32); });
      const there = up.filter(o => o?.size === 3);
      for (const a of there) for (const b of there) if (a !== b) expect(Math.hypot(a!.x - b!.x, a!.y - b!.y)).toBeGreaterThanOrEqual(7);
    }
  });
  it.each(targets)('fly to (%i, %i) in three frames, wherever it is; the trail thins out and is gone', (dx, dy) => {
    for (const bead of both) for (const i of orbs) {
      const seen = frames.map(f => flightAt(i, dx, dy, f, bead)), at = (f: number) => seen[f + 2], end = RELEASES[i] + FLIGHT + TRAIL;
      seen.forEach(whole);
      frames.forEach(f => { if (f <= RELEASES[i] || f >= end) expect(at(f)).toEqual([]); });
      expect(area(at(RELEASES[i] + 1))).toBeGreaterThan(30);
      expect(area(at(RELEASES[i] + 2))).toBeGreaterThan(30);
      if (Math.hypot(dx, dy) > 20) expect(Math.min(...at(IMPACTS[i]).flatMap(d => [d.x, d.x + d.w - 1].map(x => Math.hypot(x - dx, d.y - dy))))).toBeLessThan(2);
      const glow = [0, 1, 2, 3].map(n => at(IMPACTS[i] + n).reduce((s, d) => s + d.w * d.a, 0));
      expect(glow).toEqual([...glow].sort((a, b) => b - a));
    }
  });
});

describe('the impact', () => {
  it('bursts at once and is over after 10 frames; the smoke outlives it and is gone by SMOKE', () => {
    for (const bead of both) for (const i of orbs) {
      const n = (f: typeof burstAt) => Array.from({ length: SMOKE + 3 }, (_, a) => area(f(i, a - 1, bead)) > 0);
      expect(n(burstAt)).toEqual(Array.from({ length: SMOKE + 3 }, (_, a) => a >= 1 && a <= 10));
      const smoke = n(smokeAt);
      expect(smoke.slice(0, 2)).toEqual([false, false]);
      expect(smoke.slice(3, SMOKE - 1).every(Boolean)).toBe(true);
      expect(smoke.slice(SMOKE + 1)).toEqual([false, false]);
    }
  });
  it('the smoke rises', () => {
    for (const i of orbs) { const mean = (a: number) => { const ys = Array.from({ length: 7 }, (_, k) => puffAt(i, k, a)).filter(q => q).map(q => q!.y); return ys.reduce((s, y) => s + y, 0) / ys.length; }; expect(mean(12)).toBeGreaterThan(mean(4) + 3); }
  });
});
