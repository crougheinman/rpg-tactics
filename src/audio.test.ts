import { describe, expect, it, vi } from 'vitest';
import { HEARTBEATS, envelope, laughBursts, sfx, type Sfx } from './audio';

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
  }, 30000); // 200,000 checks: slow on a busy machine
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
  it.each<[Sfx, number]>([['charge', 0.5], ['swing', 0.2], ['zap', 0.25], ['sever', 1.2], ['crush', 2.8]])('%s hands Web Audio finite numbers only, and is over within %f s', async (name, longest) => {
    const seen: number[] = [], stops: number[] = [];
    const param = () => new Proxy({ value: 0 }, { get: (_, k) => (k === 'value' ? 0 : (...a: number[]) => { seen.push(...a); }), set: (_, _k, v) => { seen.push(v); return true; } });
    const node = (): object => new Proxy({} as Record<string, unknown>, { get: (o, k: string) => (o[k] ??= ['gain', 'frequency', 'Q', 'detune'].includes(k) ? param() : k === 'connect' ? (n: object) => n : (...a: number[]) => { seen.push(...a); if (k === 'stop') stops.push(...a); }) });
    vi.stubGlobal('AudioContext', class {
      currentTime = 1; sampleRate = 100; state = 'running'; destination = node();
      resume() {} createGain = node; createOscillator = node; createBiquadFilter = node; createBufferSource = node; createConvolver = node;
      createBuffer(_: number, len: number) { seen.push(len); stops.push(1 + len / 100); return { getChannelData: () => new Float32Array(len) }; }
    });
    vi.useFakeTimers(); // the music does not start
    vi.resetModules();
    const fresh = await import('./audio');
    fresh.initAudio();
    seen.length = stops.length = 0;
    fresh.sfx(name);
    vi.useRealTimers(); vi.unstubAllGlobals();
    expect(seen.length).toBeGreaterThan(5);
    for (const v of seen) expect(Number.isFinite(v)).toBe(true);
    expect(Math.max(...stops) - 1).toBeLessThanOrEqual(longest + 0.06);
  });
  it('is silent until initAudio runs from a user gesture (no AudioContext is created by sfx)', () => {
    expect(() => sfx('hit')).not.toThrow(); // no AudioContext exists in node: would throw if sfx created one
  });
});
