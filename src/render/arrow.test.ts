import { describe, expect, it } from 'vitest';
import { Dot, FLIGHT, INKS, RELEASE, arrowAt, dustAt, reachAt, wingAt } from './arrow';
import { ANIM_LEN, ATTACK_IMPACT } from './keys';

const whole = (ds: Dot[]) => { for (const d of ds) { expect([d.x, d.y, d.w].every(Number.isInteger)).toBe(true); expect(d.w).toBeGreaterThan(0); expect(INKS[d.ink]).toMatch(/^#[\da-f]{6}$/); expect(d.a).toBeGreaterThan(0); expect(d.a).toBeLessThanOrEqual(1); } };
const area = (ds: Dot[]) => ds.reduce((n, d) => n + d.w, 0), frames = Array.from({ length: ANIM_LEN }, (_, i) => i);
const targets: [number, number][] = [[7, 4], [14, -10], [31, 0], [48, 30], [48, -30], [-31, 0], [0, 20], [2, -20]]; // 1 to 3 tiles away, behind her and straight up or down the screen too

describe('the arrow', () => {
  it('is let go in time to land with the blow, three frames later', () => { expect([RELEASE, FLIGHT, RELEASE + FLIGHT]).toEqual([9, 3, ATTACK_IMPACT]); });
  it('gets further every frame, in whole pixels, and is at the target exactly on the impact frame, whatever the distance', () => {
    for (let d = 5; d <= 90; d++) {
      const s = frames.map(f => reachAt(d, f));
      expect(s.every(Number.isInteger)).toBe(true);
      expect(s[RELEASE - 1]).toBe(0);
      for (let f = RELEASE; f < ATTACK_IMPACT; f++) { expect(s[f + 1]).toBeGreaterThanOrEqual(s[f]); expect(s[f]).toBeLessThan(d); if (d > 9) expect(s[f + 1]).toBeGreaterThan(s[f]); }
      expect(s[ATTACK_IMPACT]).toBe(d);
    }
  });
  it.each(targets)('to (%i, %i): seen on each frame of its flight, on whole pixels, nearer every time; gone with the blow', (dx, dy) => {
    const near = (ds: Dot[]) => Math.min(...ds.flatMap(d => Array.from({ length: d.w }, (_, i) => Math.hypot(d.x + i - dx, d.y - dy))));
    for (const glow of [false, true]) {
      const seen = frames.map(f => arrowAt(dx, dy, f, glow)), gap = [0, 1, 2].map(i => near(seen[RELEASE + i]));
      seen.forEach(whole);
      expect(seen.map(s => s.length > 0)).toEqual(frames.map(f => f >= RELEASE && f < ATTACK_IMPACT + (glow ? 4 : 0))); // the glowing one leaves its trail and a star for 4 frames
      expect(gap).toEqual([...gap].sort((a, b) => b - a));
      if (Math.hypot(dx, dy) > 12) expect(gap[0]).toBeGreaterThan(gap[2]);
      expect(area(seen[RELEASE])).toBeGreaterThan(5);
    }
  });
  it('has a dark rim to read on any tile; the glowing one is bright instead, without a dark pixel', () => {
    const inks = (glow: boolean) => new Set(arrowAt(48, 10, 10, glow).map(d => INKS[d.ink]));
    expect(inks(false).has('#010d1f')).toBe(true);
    expect(inks(true).has('#010d1f')).toBe(false);
    expect(inks(true).has('#ffffff')).toBe(true);
  });
  it('the trail fades out', () => {
    const sum = frames.slice(ATTACK_IMPACT, ATTACK_IMPACT + 4).map(f => arrowAt(48, 0, f, true).filter(d => d.x < 36).reduce((n, d) => n + d.w * d.a, 0));
    expect(sum).toEqual([...sum].sort((a, b) => b - a));
    expect(sum[0]).toBeGreaterThan(5); expect(sum[3]).toBe(0);
  });
});

describe('the wing', () => {
  it('grows from a bud to a wing taller than she is, on either side alike', () => {
    const size = [0.1, 0.2, 0.34, 0.5, 0.64, 0.78, 0.9, 1].map(g => area(wingAt(-1, g, 0))), ys = wingAt(1, 1, 0).map(d => d.y);
    expect(size).toEqual([...size].sort((a, b) => a - b));
    expect(size[0]).toBeLessThan(size[7] / 5);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(28);
    for (const s of [-1, 1]) { const ds = wingAt(s, 1, 0); whole(ds); expect(area(ds)).toBe(size[7]); expect(Math.sign(ds.reduce((n, d) => n + d.x, 0))).toBe(s); }
  });
  it('is white dust from the release on: fewer and fewer grains, further and further out, none left when the move is over', () => {
    const dust = frames.map(f => dustAt(-1, f)), n = dust.map(area);
    dust.forEach(whole);
    expect(dust).toEqual(frames.map(f => dustAt(-1, f)));
    expect(n.slice(0, RELEASE)).toEqual(Array(RELEASE).fill(0));
    expect(n[RELEASE]).toBeGreaterThan(200);
    for (const [a, b] of [[10, 13], [13, 17], [17, 22], [22, 27]]) expect(n[b]).toBeLessThan(n[a]);
    expect(n[20]).toBeGreaterThan(20);
    expect(n[ANIM_LEN - 1]).toBe(0);
    for (const d of dust.flat()) expect(['#ffffff', '#fff3c4']).toContain(INKS[d.ink]);
  });
});
