import { describe, expect, it } from 'vitest';
import { Dot } from './arrow';
import { DRAW, EARLY, END, FALL, GONE, INKS, LAND, MEND, MOTES, circleAt, lightAt, lowAt, moteAt, motesAt } from './mend';

const frames = Array.from({ length: END + 6 }, (_, i) => i - 3), area = (ds: Dot[]) => ds.reduce((n, d) => n + d.w, 0);
/** All of one mending on frame f. */
const all = (f: number) => [circleAt(f), lightAt(f, false), lightAt(f, true), motesAt(f, false), motesAt(f, true)];

describe('the timeline', () => {
  it('is 1 s: the circle is whole before the light shows, the light lands inside the clip, and all is over a few frames after it', () => {
    expect(MEND).toBe(30);
    const order = [0, DRAW[0], DRAW[1], FALL, LAND, MEND];
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(new Set(order).size).toBe(order.length);
    expect(GONE).toBeLessThanOrEqual(MEND);
    expect(END).toBeGreaterThanOrEqual(MEND); expect(END).toBeLessThanOrEqual(MEND + 6);
  });
  it('draws only while it lasts, whole pixels in its own colours, the same every time, and few enough for the scene\'s mesh', () => {
    for (const f of frames) {
      const now = all(f), dots = now.flat();
      for (const d of dots) if (![d.x, d.y, d.w].every(Number.isInteger) || d.w < 1 || !INKS[d.ink] || !(d.a > 0 && d.a <= 1) || Math.abs(d.x) > 32 || d.y < -20 || d.y > 110) throw new Error(`${f}: ${JSON.stringify(d)}`);
      expect(now).toEqual(all(f));
      expect(dots.length).toBeLessThan(2500); // 3000 quads in scene.ts
      expect([f, dots.length > 0]).toEqual([f, f >= DRAW[0] && f < END]);
    }
  });
});

describe('the circle', () => {
  it('is green', () => { for (const [r, g, b] of INKS.slice(2, 6).map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)))) expect(g > r && g > b).toBe(true); });
  it('grows clockwise from the back while it is drawn, stands until the light lands, and crumbles away', () => {
    const at = (f: number) => area(circleAt(f));
    for (let f = DRAW[0]; f < DRAW[1]; f++) expect(at(f + 1)).toBeGreaterThan(at(f));
    for (let f = DRAW[1]; f < LAND; f++) expect(circleAt(f)).toEqual(circleAt(DRAW[1]));
    for (let f = LAND + 8; f < GONE; f++) expect(at(f + 1)).toBeLessThan(at(f));
    expect(at(GONE)).toBe(0);
    expect(Math.min(...circleAt(DRAW[0] + 1).map(d => d.x))).toBeGreaterThanOrEqual(-2); // the right half first
  });
  it('lies flat round the middle of the tile', () => {
    const ds = circleAt(LAND - 1), x = ds.flatMap(d => [d.x, d.x + d.w - 1]), y = ds.map(d => d.y);
    expect([Math.min(...x) + Math.max(...x), Math.min(...y) + Math.max(...y)]).toEqual([0, 0]);
    expect((Math.max(...y) * 2 + 1) / (Math.max(...x) * 2 + 1)).toBeCloseTo(0.6, 1);
  });
});

describe('the light', () => {
  const low = (f: number) => Math.min(...lightAt(f, false).map(d => d.y));
  it('comes from above, faster and faster, and is on the ground exactly on LAND', () => {
    expect(lightAt(FALL - 1, false)).toEqual([]);
    expect(low(FALL)).toBeGreaterThan(60);
    const step = Array.from({ length: LAND - FALL }, (_, i) => lowAt(FALL + i) - lowAt(FALL + i + 1));
    expect(step).toEqual([...step].sort((a, b) => a - b)); expect(step[0]).toBeGreaterThan(0);
    expect(low(LAND - 1)).toBeGreaterThan(20); // still over the ally's head
    expect([lowAt(LAND - 1) > 0, lowAt(LAND), low(LAND) <= 0]).toEqual([true, 0, true]);
    expect(area(lightAt(LAND, false))).toBeGreaterThan(2 * area(lightAt(LAND - 1, false)));
  });
  it('is drawn up again and gone within the clip; the veil before the ally is thin', () => {
    expect(low(LAND + 8)).toBeGreaterThan(low(LAND + 5));
    expect(lightAt(MEND - 1, false)).toEqual([]);
    for (const f of frames) for (const d of lightAt(f, true)) expect(d.a).toBeLessThan(0.6);
  });
});

describe('the motes', () => {
  it('rise', () => {
    for (let k = 0; k < MOTES; k++) {
      const ys = frames.map(f => moteAt(k, f)).filter(m => m).map(m => m!.y);
      expect(ys.length).toBeGreaterThan(6);
      expect(ys.at(-1)!).toBeGreaterThan(ys[0] + 4);
    }
  });
  it('but for the few that lift off the drawn ring, come only of the light', () => { for (let k = EARLY; k < MOTES; k++) for (const f of frames) if (f <= LAND) expect(moteAt(k, f)).toBeNull(); });
});
