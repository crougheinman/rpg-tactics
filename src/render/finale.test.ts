import { describe, expect, it } from 'vitest';
import { pathDist } from '../core/game';
import { HALL, HALL_H, HALL_W, hallGrid, runner } from './finale';

const g = hallGrid(), xy = (i: number) => [i % HALL_W, Math.floor(i / HALL_W)];

describe('the throne room of the last scene', () => {
  it('is flat, and every place in it is on the floor and used once', () => {
    expect(new Set(g.height)).toEqual(new Set([1]));
    const spots = [HALL.throne, HALL.gondul, HALL.entry, HALL.stop, HALL.hel, ...HALL.seats, ...HALL.banners];
    for (const i of spots) expect(i >= 0 && i < HALL_W * HALL_H).toBe(true);
    expect(new Set([HALL.throne, HALL.gondul, HALL.entry, HALL.hel, ...HALL.seats]).size).toBe(4 + 4);
    expect(HALL.seats).toHaveLength(4);
    expect(HALL.banners.every(b => !spots.slice(0, 8).includes(b) || b === HALL.stop)).toBe(true);
  });
  it('Aldric can walk from the doors along the runner to a tile that is free and nearer Gondul than any seat', () => {
    expect(Number.isFinite(pathDist(g, [HALL.entry])[HALL.stop])).toBe(true);
    const [gx, gy] = xy(HALL.gondul), near = (i: number) => Math.hypot(xy(i)[0] - gx, xy(i)[1] - gy);
    expect(HALL.seats).not.toContain(HALL.stop);
    expect(near(HALL.stop)).toBeLessThan(near(HALL.entry));
    expect(xy(HALL.entry)[1]).toBe(xy(HALL.stop)[1]); // straight along the runner
  });
  it('the runner is three tiles wide, ends in a fringe, and the throne and Gondul stand at the end of it', () => {
    const on = [...g.height.keys()].filter(i => runner(...(xy(i) as [number, number])));
    expect(on).toHaveLength((HALL_W - 2) * 3);
    expect(on.filter(i => runner(...(xy(i) as [number, number]))!.fringe)).toHaveLength(3);
    expect(runner(xy(HALL.gondul)[0], xy(HALL.gondul)[1])).not.toBeNull();
    expect(runner(xy(HALL.throne)[0], xy(HALL.throne)[1])).toBeNull();
  });
});
