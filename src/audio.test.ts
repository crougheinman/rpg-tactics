import { describe, expect, it } from 'vitest';
import { envelope, sfx } from './audio';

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
  it('is silent until initAudio runs from a user gesture (no AudioContext is created by sfx)', () => {
    expect(() => sfx('hit')).not.toThrow(); // no AudioContext exists in node: would throw if sfx created one
  });
});
