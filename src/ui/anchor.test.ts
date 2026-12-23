import { describe, expect, it } from 'vitest';
import { settle } from './anchor';

const view = { x: 16, y: 16, w: 1248, h: 768 };
describe('settle (action stack and tooltip placement)', () => {
  it('takes the first spot when nothing is in the way', () => expect(settle([[100, 100], [500, 100]], 176, 120, view, [])).toEqual({ x: 100, y: 100, i: 0 }));
  it('is pushed inside the view, on whole pixels', () => {
    expect(settle([[-50, -9]], 176, 120, view, [])).toEqual({ x: 16, y: 16, i: 0 });
    expect(settle([[1250.4, 790]], 176, 120, view, [])).toEqual({ x: 1088, y: 664, i: 0 });
  });
  it('avoids a HUD part even if that covers a unit, and prefers the spot that covers no unit', () => {
    const panel = { x: 16, y: 600, w: 380, h: 184 }, unit = { x: 520, y: 640, w: 60, h: 84 };
    expect(settle([[200, 620], [500, 620]], 176, 120, view, [panel], [unit]).i).toBe(1);
    expect(settle([[500, 620], [700, 620]], 176, 120, view, [panel], [unit]).i).toBe(1);
  });
  it('covers as little as it can when every spot is taken', () => expect(settle([[0, 0], [150, 16]], 176, 120, view, [{ x: 0, y: 0, w: 200, h: 200 }]).i).toBe(1));
});
