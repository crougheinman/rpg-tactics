import { describe, expect, it } from 'vitest';
import { Dot } from './arrow';
import { BEAD, CAST, END, FLIGHT, FROM, HITS, IMPACTS, INKS, RELEASES, SMOKE, SPOTS, TRAIL, burstAt, crowAt, puffAt, smokeAt, split } from './crows';

const frames = Array.from({ length: END + 4 }, (_, i) => i - 2), crows = Array.from({ length: HITS }, (_, i) => i), both = [false, true];
const whole = (ds: Dot[]) => { for (const d of ds) if (![d.x, d.y, d.w].every(Number.isInteger) || d.w < 1 || !INKS[d.ink] || !(d.a > 0 && d.a <= 1) || Math.abs(d.x) > 200 || Math.abs(d.y) > 200) throw new Error(JSON.stringify(d)); };
const area = (ds: Dot[], ink?: number) => ds.reduce((n, d) => n + (ink === undefined || d.ink === ink ? d.w : 0), 0);
const targets: [number, number][] = [[4, -2], [30, -40], [60, -18], [-45, -30], [2, -55], [120, 20], [0, 0]];
/** All of one attack on frame f. */
const all = (f: number, bead: boolean) => crows.flatMap(i => [crowAt(i, 52, -20, f, bead), burstAt(i, f - IMPACTS[i], bead), smokeAt(i, f - IMPACTS[i], bead)]);
const BLACK = 4, black = (bead: boolean) => (bead ? BEAD : 0) + BLACK;

describe('the damage', () => {
  it('comes in three whole parts that add up to it, the larger first', () => {
    for (let n = 0; n <= 400; n++) {
      const s = split(n);
      expect(s).toHaveLength(HITS);
      expect(s.reduce((a, b) => a + b)).toBe(n);
      expect(s).toEqual([...s].sort((a, b) => b - a));
      expect(s[0] - s[HITS - 1]).toBeLessThanOrEqual(1);
    }
    expect([split(22), split(1), split(0)]).toEqual([[8, 7, 7], [1, 0, 0], [0, 0, 0]]);
  });
});

describe('the timeline', () => {
  it('is 1.2 s: three crows let go and home one after another, the last blow well inside the clip', () => {
    expect([CAST, HITS, FROM.length, SPOTS.length, RELEASES.length]).toEqual([36, 3, 3, 3, 3]);
    crows.forEach(i => { expect(IMPACTS[i]).toBe(RELEASES[i] + FLIGHT); if (i) expect(RELEASES[i]).toBeGreaterThan(RELEASES[i - 1]); });
    expect(IMPACTS[2]).toBeLessThan(CAST - 1);
    expect(END).toBe(IMPACTS[2] + SMOKE);
    expect(END).toBeLessThanOrEqual(46);
    expect(FLIGHT + TRAIL).toBeLessThanOrEqual(FLIGHT + SMOKE); // no dust outlives the smoke
  });
  it('draws only while it lasts, whole pixels in its own colours, the same every time, and few enough for the scene\'s mesh', () => {
    for (const bead of both) for (const f of frames) {
      const now = all(f, bead), n = now.flat().length;
      now.forEach(whole);
      expect(now).toEqual(all(f, bead));
      expect(n).toBeLessThan(1500); // two casts fit into the 3000 quads of scene.ts
      if (f < RELEASES[0] || f >= END) expect(n).toBe(0);
      else expect(n).toBeGreaterThan(0);
    }
  });
  it('has the Bead\'s violet in place of every green, and nothing else changes', () => {
    for (const f of frames) all(f, false).forEach((ds, k) => {
      const violet = all(f, true)[k];
      expect(ds.every(d => d.ink < BEAD || d.ink >= 2 * BEAD)).toBe(true);
      expect(violet.every(d => d.ink >= BEAD)).toBe(true);
      expect(violet).toEqual(ds.map(d => ({ ...d, ink: d.ink < BEAD ? d.ink + BEAD : d.ink })));
    });
    const rgb = (n: number) => [1, 3, 5].map(i => parseInt(INKS[n].slice(i, i + 2), 16)), [r, g, b] = rgb(1), [R, G, B] = rgb(BEAD + 1);
    expect([g > r, g > b, B > G, R > G]).toEqual([true, true, true, true]);
    for (const bead of both) expect(Math.max(...rgb(black(bead)))).toBeLessThan(20);
  });
});

describe('the crows', () => {
  it.each(targets)('fly to (%i, %i) in three frames, wherever it is; the dust thins out and is gone', (dx, dy) => {
    for (const bead of both) for (const i of crows) {
      const seen = frames.map(f => crowAt(i, dx, dy, f, bead)), at = (f: number) => seen[f + 2], end = RELEASES[i] + FLIGHT + TRAIL;
      seen.forEach(whole);
      frames.forEach(f => { if (f < RELEASES[i] || f >= end) expect(at(f)).toEqual([]); expect(area(at(f), black(bead)) > 40).toBe(f >= RELEASES[i] && f < IMPACTS[i]); }); // black, until it bursts
      if (Math.hypot(dx, dy) < 20) continue;
      const middle = (f: number) => { const b = at(f).filter(d => d.ink === black(bead)), n = area(b); return [b.reduce((s, d) => s + d.w * (d.x + (d.w - 1) / 2), 0) / n, b.reduce((s, d) => s + d.w * d.y, 0) / n]; };
      [0, 1, 2].forEach(t => { const [x, y] = middle(RELEASES[i] + t); expect(Math.hypot(x - (dx * t) / FLIGHT, y - (dy * t) / FLIGHT)).toBeLessThan(12); }); // a third of the way each frame, on a bow
      const near = (f: number) => Math.min(...at(f).flatMap(d => [d.x, d.x + d.w - 1].map(x => Math.hypot(x - dx, d.y - dy))));
      expect(near(IMPACTS[i])).toBeLessThan(2);
      const dust = [0, 3, 6, 9].map(n => at(IMPACTS[i] + n).reduce((s, d) => s + d.w * d.a, 0));
      expect(dust).toEqual([...dust].sort((a, b) => b - a));
      expect(dust[1]).toBeGreaterThan(0);
    }
  });
  it('beat their wings, and look where they fly', () => {
    const shape = (t: number, dx: number) => new Set(crowAt(0, dx, 0, RELEASES[0] + t, false).filter(d => d.ink === BLACK).flatMap(d => Array.from({ length: d.w }, (_, k) => `${d.x + k},${d.y}`)));
    const beat = (t: number) => { // how much further the wings reach over the body (its longest row) than under it
      const ys = [...shape(t, 60)].map(s => +s.split(',')[1]), rows = [...new Set(ys)], body = rows.sort((a, b) => ys.filter(y => y === b).length - ys.filter(y => y === a).length)[0];
      return Math.max(...ys) + Math.min(...ys) - 2 * body;
    };
    expect(beat(0)).toBeGreaterThan(2); expect(beat(1)).toBeLessThan(-2);
    expect([...shape(0, 60)].map(s => { const [x, y] = s.split(',').map(Number); return `${-x + 0},${y}`; }).sort()).toEqual([...shape(0, -60)].sort());
  });
});

describe('the impact', () => {
  it('flashes at once and is over after 9 frames; the smoke starts with it, stands for long and is gone by SMOKE', () => {
    for (const bead of both) for (const i of crows) {
      const n = (f: typeof burstAt) => Array.from({ length: SMOKE + 3 }, (_, a) => area(f(i, a - 1, bead)) > 0);
      expect(n(burstAt)).toEqual(Array.from({ length: SMOKE + 3 }, (_, a) => a >= 1 && a <= 9));
      const smoke = n(smokeAt);
      expect(smoke[0]).toBe(false);
      expect(smoke.slice(2, SMOKE - 2).every(Boolean)).toBe(true);
      expect(smoke.slice(SMOKE + 1)).toEqual([false, false]);
    }
  });
  it('the three together hide the target: most of the box a unit stands in is smoke', () => {
    const f = IMPACTS[2] + 5, on = new Set(crows.flatMap(i => smokeAt(i, f - IMPACTS[i], false).flatMap(d => Array.from({ length: d.w }, (_, k) => `${d.x + k + SPOTS[i][0]},${d.y + SPOTS[i][1]}`))));
    let hid = 0, all = 0;
    for (let y = -11; y <= 13; y++) for (let x = -8; x <= 8; x++) { all++; hid += +on.has(`${x},${y}`); }
    expect(hid / all).toBeGreaterThan(0.85);
  });
  it('the smoke rises', () => {
    for (const i of crows) { const mean = (a: number) => { const ys = Array.from({ length: 11 }, (_, k) => puffAt(i, k, a)).filter(q => q).map(q => q!.y); return ys.reduce((s, y) => s + y, 0) / ys.length; }; expect(mean(14)).toBeGreaterThan(mean(5) + 2); }
  });
});
