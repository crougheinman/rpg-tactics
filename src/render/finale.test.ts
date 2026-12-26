import { describe, expect, it } from 'vitest';
import { ALLY_SPAWN, Grid, idx, pathDist, stageGrid } from '../core/game';
import { gondulTile } from './gondul';
import { stopTile, staging } from './finale';

const g = stageGrid(2), perch = gondulTile(2, g)!, [px, py] = [perch % g.w, Math.floor(perch / g.w)];
const xy = (i: number) => [i % g.w, Math.floor(i / g.w)];

describe('finale staging on the stage 3 map', () => {
  it('the throne stands in the ally half, free, with room for four beside it and nobody on it or on each other', () => {
    const st = staging(g, [[px, py]], 4)!;
    expect(st).not.toBeNull();
    expect(xy(st.throne)[0]).toBeLessThan(g.w / 2);
    expect(g.height[st.throne]).toBeGreaterThan(0);
    expect(new Set([st.throne, ...st.seats]).size).toBe(5);
    for (const s of st.seats) {
      expect(Math.abs(g.height[s] - g.height[st.throne])).toBeLessThanOrEqual(1);
      expect(Math.max(...xy(s).map((v, k) => Math.abs(v - xy(st.throne)[k])))).toBeLessThanOrEqual(2);
    }
  });
  it('is deterministic, keeps clear of whatever is taken, and gives up when nothing fits', () => {
    const a = staging(g, [[px, py]], 3)!, b = staging(g, [[px, py]], 3)!;
    expect(a).toEqual(b);
    const [tx, ty] = xy(a.throne), c = staging(g, [[px, py], [tx, ty], ...a.seats.map(xy)], 3)!;
    expect([c.throne, ...c.seats].filter(i => [a.throne, ...a.seats].includes(i))).toEqual([]);
    expect(staging(g, [], 99)).toBeNull();
  });
  it('Aldric can walk to a tile nearer her pillar than where the battle began, and never onto a taken one', () => {
    const from = idx(g, ALLY_SPAWN[0][0], ALLY_SPAWN[0][1]), stop = stopTile(g, from, perch, []);
    expect(Number.isFinite(pathDist(g, [from])[stop])).toBe(true);
    const near = (i: number) => Math.hypot(xy(i)[0] - px, xy(i)[1] - py);
    expect(near(stop)).toBeLessThan(near(from));
    expect(near(stop)).toBeLessThan(3);
    expect(stopTile(g, from, perch, [stop])).not.toBe(stop);
    expect(stopTile(g, stop, perch, [stop])).toBe(stop); // already there
  });
});
