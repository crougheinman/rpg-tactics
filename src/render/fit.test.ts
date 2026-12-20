import { describe, expect, it } from 'vitest';
import { MAP_H, MAP_W, nearestWithin, viewScale } from './fit';

describe('viewScale', () => {
  it('keeps the desktop scale and fits the map across phones and tablets', () => {
    expect(viewScale(1280, 800, 1)).toBe(3); // unchanged desktop
    expect(viewScale(1024, 768, 1)).toBe(3);
    expect(viewScale(667, 375, 2)).toBe(2); // phone landscape: 1 CSS px per buffer pixel, not 1.5
    expect(viewScale(1920, 1080, 1)).toBe(4);
    for (const [w, h] of [[360, 640], [390, 844], [844, 390], [667, 375], [768, 1024], [1024, 768], [1280, 800]])
      for (const dpr of [1, 2, 2.625, 3]) {
        const n = viewScale(w, h, dpr);
        expect(Number.isInteger(n) && n >= 1).toBe(true);
        expect((w * dpr) / n / 24).toBeGreaterThanOrEqual(MAP_W); // the whole map fits across
        expect((h * dpr) / n / 24).toBeGreaterThanOrEqual(MAP_H); // and top to bottom
        expect(n / dpr).toBeGreaterThanOrEqual(0.9); // a buffer pixel never shrinks below ~1 CSS px (units stay ~26 px tall)
      }
    expect(viewScale(100, 100, 1)).toBe(1);
  });
});

describe('nearestWithin', () => {
  const c = [{ tile: 5, x: 0, y: 0 }, { tile: 2, x: 10, y: 0 }, { tile: 9, x: 30, y: 0 }];
  it('returns the nearest candidate inside the radius, lower tile on ties, null when none is close', () => {
    expect(nearestWithin(2, 0, c, 8)).toBe(5);
    expect(nearestWithin(5, 0, c, 8)).toBe(2); // tie: 5 px from both
    expect(nearestWithin(22, 0, c, 8)).toBe(9);
    expect(nearestWithin(20, 0, c, 8)).toBeNull();
    expect(nearestWithin(0, 0, [], 50)).toBeNull();
  });
});
