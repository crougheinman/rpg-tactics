import { describe, expect, it } from 'vitest';
import { Tutorial } from './tutorial';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const base = { stage: 0, sel: false, moved: false, acted: false, foeInRange: false };

describe('tutorial', () => {
  it('walks select -> move -> attack and each tip stops once done', () => {
    const t = new Tutorial(mem());
    expect(t.tip(base)).toBe('select');
    expect(t.tip({ ...base, sel: true })).toBe('move');
    expect(t.tip({ ...base, sel: true, moved: true })).toBeNull(); // moved, no foe in reach: nothing to say
    expect(t.tip({ ...base, sel: true, moved: true, foeInRange: true })).toBe('attack');
    expect(t.tip({ ...base, sel: true, moved: true, acted: true, foeInRange: true })).toBeNull();
    expect(t.tip({ ...base, sel: true, foeInRange: true })).toBeNull(); // attack done: never again
    expect(t.tip(base)).toBeNull(); // select done too
  });
  it('shows the attack tip before moving when a foe is already in reach', () => {
    expect(new Tutorial(mem()).tip({ ...base, sel: true, foeInRange: true })).toBe('attack');
  });
  it('only coaches stage 1, and skip silences it for good', () => {
    const store = mem();
    expect(new Tutorial(store).tip({ ...base, stage: 1 })).toBeNull();
    const t = new Tutorial(store);
    t.skip();
    expect(new Tutorial(store).tip(base)).toBeNull();
    expect(new Tutorial(store).battle(0)).toBe(false);
  });
  it('remembers progress across reloads and gives the battle explainer once', () => {
    const store = mem(), a = new Tutorial(store);
    a.tip({ ...base, sel: true });
    expect(new Tutorial(store).tip(base)).toBeNull();
    expect(a.battle(0)).toBe(true);
    expect(new Tutorial(store).battle(0)).toBe(false);
    expect(new Tutorial(mem()).battle(1)).toBe(false);
  });
  it('survives a corrupt save', () => {
    expect(new Tutorial({ getItem: () => '{nope', setItem: () => {} }).tip(base)).toBe('select');
  });
});
