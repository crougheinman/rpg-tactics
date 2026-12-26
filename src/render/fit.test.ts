import { describe, expect, it } from 'vitest';
import { MAP_H, MAP_W, nearestWithin, panLimit, pinchStep, shotScale, viewScale, zoomPan } from './fit';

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

describe('shotScale', () => {
  it('is the largest whole zoom that shows the whole shot, never below 1', () => {
    expect(shotScale(1280, 800, 1, 170, 116)).toBe(6);
    expect(shotScale(1280, 800, 1, 80, 56)).toBe(14); // a close-up
    for (const [w, h] of [[360, 640], [375, 812], [667, 375], [1024, 768], [1280, 800]]) for (const dpr of [1, 1.5, 2, 3]) for (const [sw, sh] of [[80, 56], [120, 64], [170, 116]]) {
      const n = shotScale(w, h, dpr, sw, sh);
      expect(Number.isInteger(n)).toBe(true);
      expect((w * dpr) / n).toBeGreaterThanOrEqual(sw);
      expect((h * dpr) / n).toBeGreaterThanOrEqual(sh);
      expect(n + 1 > (w * dpr) / sw || n + 1 > (h * dpr) / sh).toBe(true); // one more would cut it
    }
    expect(shotScale(100, 100, 1, 170, 116)).toBe(1);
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

describe('zoom', () => {
  it('turns a pinch ratio into one step, with a dead zone', () => {
    expect(pinchStep(1.5)).toBe(1);
    expect(pinchStep(0.6)).toBe(-1);
    expect(pinchStep(1.1)).toBe(0);
    expect(pinchStep(0.9)).toBe(0);
  });
  it('keeps the world point under the fingers fixed when the scale changes', () => {
    const pan = { x: 1, y: -2 }, p = { x: 80, y: -40 }, k1 = 1 / 24, k2 = 1 / 48; // zoom x2
    const q = zoomPan(pan, p, k1, k2);
    // world point under p: pan.x + p.x * k (x) and pan.y - p.y * k (y)
    expect(q.x + p.x * k2).toBeCloseTo(pan.x + p.x * k1);
    expect(q.y - p.y * k2).toBeCloseTo(pan.y - p.y * k1);
    expect(zoomPan(pan, { x: 0, y: 0 }, k1, k2)).toEqual(pan); // zooming about the centre leaves the pan alone
  });
  it('lets a zoomed view reach the map edges but never shrinks the old pan range', () => {
    expect(panLimit(6.5, 5.25)).toEqual({ x: 5, y: 3.5 }); // fitted view: the old limits
    expect(panLimit(3.25, 2.6)).toEqual({ x: 5, y: 3.65 }); // x2: still the old x range, a little more vertically
    const z3 = panLimit(2.2, 1.75); // x3
    expect(z3.x).toBeCloseTo(5.3);
    expect(z3.y).toBeCloseTo(4.5);
  });
});
