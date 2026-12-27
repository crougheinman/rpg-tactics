import { describe, expect, it } from 'vitest';
import { END, VANISH, feathersAt } from './feathers';

describe('feathers of the last scene', () => {
  it('start after the glow begins, are whole pixels above the feet, and are all gone a little after VANISH', () => {
    expect(feathersAt(5, 0)).toEqual([]);
    for (let f = 0; f <= END; f++) for (const d of feathersAt(5, f)) {
      expect([d.x, d.y, d.w].every(Number.isInteger) && d.y >= 0 && d.w >= 1 && d.a > 0 && d.a <= 1).toBe(true);
    }
    expect(feathersAt(5, VANISH).length).toBeGreaterThan(0);
    expect(feathersAt(5, END)).toEqual([]);
  });
  it('are deterministic and differ with the seed', () => {
    expect(feathersAt(9, 20)).toEqual(feathersAt(9, 20));
    expect(feathersAt(9, 20)).not.toEqual(feathersAt(10, 20));
  });
});
