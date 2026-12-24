import { describe, expect, it } from 'vitest';
import { HEARTBEATS, envelope, laughBursts, sfx } from './audio';

describe('audio envelope guard', () => {
  it('never yields NaN, Infinity or negative AudioParam values, and decays after the attack', () => {
    const bad = [NaN, Infinity, -Infinity, -1, 0, 1e9, undefined as unknown as number];
    for (const t of bad) for (const v of bad) for (const a of bad) for (const d of bad) for (const f of bad) {
      const e = envelope(t, v, a, d, f, f);
      for (const x of [e.start, e.peak, e.attackEnd, e.end, e.freq, e.to ?? 1]) {
        expect(Number.isFinite(x)).toBe(true);
        expect(x).toBeGreaterThanOrEqual(0);
      }
      expect(e.peak).toBeGreaterThan(0); // exponential ramps need > 0
      expect(e.end).toBeGreaterThan(e.attackEnd);
    }
    expect(envelope(1, 0.3, 0.01, 0.5, 440)).toEqual({ start: 1, peak: 0.3, attackEnd: 1.01, end: 1.5, freq: 440, to: undefined });
  });
  it.each([['laugh', 9], ['laughSoft', 5]] as const)("Hel's %s: finite, ordered, non-overlapping bursts that speed up", (name, n) => {
    const b = laughBursts(n);
    expect(b).toHaveLength(n);
    b.forEach((x, i) => {
      for (const v of [x.t, x.f, x.dur]) expect(Number.isFinite(v)).toBe(true);
      expect(x.dur).toBeGreaterThan(0);
      if (i) expect(x.t).toBeGreaterThanOrEqual(b[i - 1].t + b[i - 1].dur);
    });
    expect(b.at(-1)!.dur).toBeLessThan(b[0].dur);
    expect(() => sfx(name)).not.toThrow();
  });
  it('the heartbeat under the leaving runes slows down and fades', () => {
    HEARTBEATS.forEach((b, i) => {
      expect(b.vol).toBeGreaterThan(0); expect(b.vol).toBeLessThanOrEqual(0.2);
      if (i) expect(b.vol).toBeLessThan(HEARTBEATS[i - 1].vol);
      if (i > 1) expect(b.t - HEARTBEATS[i - 1].t).toBeGreaterThan(HEARTBEATS[i - 1].t - HEARTBEATS[i - 2].t);
    });
    expect(() => sfx('leave')).not.toThrow();
  });
  it('the Soul Crush swell needs no audio context to be called', () => { expect(() => { sfx('crushCharge'); sfx('crush'); }).not.toThrow(); });
  it('is silent until initAudio runs from a user gesture (no AudioContext is created by sfx)', () => {
    expect(() => sfx('hit')).not.toThrow(); // no AudioContext exists in node: would throw if sfx created one
  });
});
