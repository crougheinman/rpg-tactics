import { describe, expect, it } from 'vitest';
import { Dot } from './arrow';
import { BEAD, CAST, CHARGE, DUST, END, FLIGHT, HIT, IMPACT, INKS, RELEASE, SPECKS, SUN, TRAIL, blastAt, dustAt, gatherAt, impactAt, speckAt, sunAt, windAt } from './hild-blast';
import { Pt, track } from './keys';
import type { Rig } from './painted/engine';
import { hild } from './painted/hild';
import { hildAttack, hildAttackMove } from './painted/hild-attack';

const frames = Array.from({ length: END + 4 }, (_, i) => i - 2), both = [false, true];
const whole = (ds: Dot[]) => { for (const d of ds) if (![d.x, d.y, d.w].every(Number.isInteger) || d.w < 1 || !INKS[d.ink] || !(d.a > 0 && d.a <= 1) || Math.abs(d.x) > 200 || Math.abs(d.y) > 200) throw new Error(JSON.stringify(d)); };
const area = (ds: Dot[]) => ds.reduce((n, d) => n + d.w, 0), light = (ds: Dot[]) => ds.reduce((n, d) => n + d.w * d.a, 0);
const targets: Pt[] = [[4, 2], [30, -40], [60, -10], [-45, -30], [0, -45], [0, 45], [120, 60], [0, 0]];
/** All of one blast on frame f. */
const all = (f: number, bead: boolean) => [windAt(f, false, bead), windAt(f, true, bead), gatherAt(f, bead), blastAt(50, -30, f, bead), impactAt(f - IMPACT, bead), dustAt(f - IMPACT, bead)];

describe('the timeline', () => {
  it('is 1.2 s: charged, let go, landed well inside the clip, all over at END', () => {
    expect(CAST).toBe(36);
    expect(RELEASE).toBe(IMPACT - FLIGHT);
    const t = [0, CHARGE[0], CHARGE[1], RELEASE, IMPACT, CAST - 1, END];
    expect(t).toEqual([...t].sort((a, b) => a - b));
    expect(new Set(t).size).toBe(t.length);
    expect(END).toBe(IMPACT + DUST);
  });
  it('draws only while it lasts, whole pixels in its own colours, the same every time, and few enough for the scene\'s mesh', () => {
    for (const bead of both) for (const f of frames) {
      const now = all(f, bead), n = now.flat().length;
      now.forEach(whole);
      expect(now).toEqual(all(f, bead));
      expect(n).toBeLessThan(1000);
      if (f < CHARGE[0] || f >= END) expect(n).toBe(0);
    }
    for (let f = CHARGE[0] + 1; f < END - 1; f++) expect(all(f, false).flat().length).toBeGreaterThan(0);
  });
  it('is white and gold; with the Bead only its own violets and black', () => {
    for (const f of frames) { expect(all(f, false).flat().every(d => d.ink < BEAD)).toBe(true); expect(all(f, true).flat().every(d => d.ink >= BEAD)).toBe(true); }
    for (const ds of [gatherAt(RELEASE, true), blastAt(50, -30, IMPACT, true), impactAt(0, true)]) expect(area(ds.filter(d => d.ink === BEAD))).toBeGreaterThan(8); // black at heart
  });
});

describe('the charge', () => {
  it('has the sun where her clip has it, on every frame', () => {
    const [gx, gy] = hild.grip, rest = { hand: hild.grip, ang: hild.ang, lean: 0, bob: 0, head: [0, 0], far: [0, 0], nf: [0, 0], ff: [0, 0], tail: [0, 0], wind: [0, 0], tip: 0, shut: 0, pull: 0, br: 0 } as unknown as Rig;
    const at = track(rest, hildAttack[0] as Exclude<typeof hildAttack[0], Function>, ['shut']), R = Math.round;
    const sun = Array.from({ length: CAST }, (_, f): Pt => { // as in hild.ts draw(), then onto the sprite's anchor (shift -2, 1; soles' middle 14, 31)
      const { hand, ang, lean, bob, tip } = at(f), H = [R(hand[0]) + R(lean), R(hand[1]) + R(bob)], held = Math.abs(ang - hild.ang) < 0.12;
      const [x, y] = held ? [25 + H[0] - gx, 9 + H[1] - gy] : [R(H[0] + (9.5 - tip) * Math.cos(ang)), R(H[1] + (9.5 - tip) * Math.sin(ang))];
      return [x - 16, 30 - y];
    });
    expect(SUN).toEqual(sun);
    expect(sunAt(CAST + 5)).toEqual(sunAt(0));
    expect(hildAttackMove.map(m => [m.lift.length, m.slide.length, m.cast])).toEqual([[CAST, CAST, true]]);
  });
  it('the light runs inward and swells until she lets go, and flashes then', () => {
    const near = (f: number) => light(gatherAt(f, false).filter(d => Math.abs(d.x) < 8 && Math.abs(d.y) < 8));
    expect(near(8)).toBeGreaterThan(near(4)); expect(near(16)).toBeGreaterThan(near(8)); expect(near(RELEASE)).toBeGreaterThan(near(16));
    expect(gatherAt(RELEASE + 4, false)).toEqual([]);
  });
  it('the wind rises round her, behind and before, and dies down after the release', () => {
    const top = (f: number) => Math.max(...windAt(f, false, false).map(d => d.y));
    expect(top(12)).toBeGreaterThan(20);
    for (const near of both) { expect(area(windAt(12, near, false))).toBeGreaterThan(20); expect(windAt(IMPACT + 5, near, false)).toEqual([]); }
  });
});

describe('the blast', () => {
  it.each(targets)('is at (%i, %i) exactly on IMPACT, not before; its trail wears thin and is gone', (dx, dy) => {
    const long = Math.hypot(dx, dy);
    for (const bead of both) {
      const at = (f: number) => blastAt(dx, dy, f, bead), miss = (f: number) => Math.min(...at(f).flatMap(d => Array.from({ length: d.w }, (_, i) => Math.hypot(d.x + i - dx, d.y - dy))));
      frames.forEach(f => { whole(at(f)); if (f <= RELEASE || f >= IMPACT + TRAIL) expect(at(f)).toEqual([]); });
      if (long < 20) continue;
      expect(miss(IMPACT)).toBeLessThan(1.5);
      expect(miss(IMPACT - 1)).toBeGreaterThan(long / 3 - 6);
      for (let f = RELEASE + 1; f < IMPACT; f++) expect(area(at(f + 1))).toBeGreaterThan(area(at(f)));
      for (let f = IMPACT; f < IMPACT + TRAIL - 1; f++) expect(light(at(f + 1))).toBeLessThan(light(at(f)));
    }
  });
});

describe('the impact', () => {
  it('bursts in the very frame of the blow and is over after 10; the dust comes out of it, outlives it and is gone by DUST', () => {
    for (const bead of both) {
      const on = (f: typeof impactAt) => Array.from({ length: DUST + 3 }, (_, a) => area(f(a - 1, bead)) > 0);
      expect(on(impactAt)).toEqual(Array.from({ length: DUST + 3 }, (_, a) => a >= 1 && a <= 10));
      const dust = on(dustAt);
      expect(dust.slice(0, 2)).toEqual([false, false]);
      expect(dust.slice(2, 16).every(Boolean)).toBe(true);
      expect(dust.slice(DUST + 1)).toEqual([false, false]);
      expect(light(dustAt(16, bead))).toBeLessThan(light(dustAt(6, bead)) / 3);
    }
    expect(HIT[1]).toBeGreaterThan(0);
  });
  it('the specks fly out and slow down', () => {
    for (let k = 0; k < SPECKS; k += 5) { const d = [3, 6, 9].map(a => 1 + (k % 4) + a).map(a => { const q = speckAt(k, a)!; return Math.hypot(q.x, q.y); }); expect(d[1]).toBeGreaterThan(d[0]); expect(d[1] - d[0]).toBeGreaterThan(d[2] - d[1] - 1); }
  });
});
