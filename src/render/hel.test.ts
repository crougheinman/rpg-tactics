import { beforeAll, describe, expect, it } from 'vitest';
import { STAGES, createStage, idx, newCampaign, stageGrid } from '../core/game';
import { stillOf } from './art';
import { HEL_PNG, HH, HPose, HW, H_FRAMES, H_GROUND, H_ROWS, H_STILL, H_TOP, Haunt, HelWant, helFrames, helShadow, helTile, stepHel } from './hel';
import { ANIM_LEN } from './keys';
import { Ix, RGB } from './pixel';
import { decode } from './png.fixture';
import png from '../../public/sprites/hel.png?inline';

let still: Ix, pal: RGB[], frames: Ix[], poses: HPose[];
beforeAll(async () => {
  ({ img: still, pal } = stillOf(await decode(png), H_STILL, H_STILL));
  ({ frames, poses } = helFrames(still));
});
type Row = typeof H_ROWS[number];
const row = (k: Row) => frames.slice(H_ROWS.indexOf(k) * ANIM_LEN, (H_ROWS.indexOf(k) + 1) * ANIM_LEN);
const on = (img: Ix) => [...img.px.keys()].filter(p => img.px[p] >= 0), px = (k: Row, i: number) => [...row(k)[i].px];

describe('Hel: the sheet', () => {
  it('five rows of 30 frames in the still\'s ten colours, deterministic, nothing cut by the border, nothing loose', () => {
    expect([HEL_PNG, pal.length, frames.length, H_FRAMES]).toEqual(['sprites/hel.png', 10, 150, 150]);
    expect(helFrames(still).frames).toEqual(frames);
    const around = [-HW - 1, -HW, -HW + 1, -1, 1, HW - 1, HW, HW + 1];
    frames.forEach((f, i) => {
      expect([f.w, f.h, [...f.px].every(v => v >= -1 && v < pal.length)], `frame ${i}`).toEqual([HW, HH, true]);
      expect(on(f).filter(p => p < HW || p >= HW * (HH - 1) || p % HW === 0 || p % HW === HW - 1), `frame ${i}`).toEqual([]);
      expect(on(f).filter(p => !around.some(o => f.px[p + o] >= 0)), `frame ${i}`).toEqual([]);
    });
  });
  it('idle frame 0 is the still, pixel for pixel, standing on the ground', () => {
    const oy = H_GROUND - 45;
    expect(Array.from(still.px, (_, p) => frames[0].px[p + oy * HW])).toEqual([...still.px]);
    expect(on(frames[0])).toHaveLength(on(still).length);
    expect([Math.floor(on(frames[0]).at(-1)! / HW), H_GROUND - Math.floor(on(frames[0])[0] / HW) + 1]).toEqual([H_GROUND, H_TOP]);
  });
  it('the rows join up', () => {
    for (const [k, i] of [['rise', 29], ['offer', 0], ['laugh', 0], ['laugh', 29]] as [Row, number][]) expect(px(k, i), `${k} ${i}`).toEqual(px('idle', 0));
    expect(px('offer', 29)).toEqual(px('held', 0));
  });
  it('she comes up out of the pool: nothing at first, ever higher, no shadow while it is open', () => {
    expect(on(row('rise')[0])).toEqual([]);
    const top = row('rise').map(f => (on(f).length ? Math.floor(on(f)[0] / HW) : HH));
    top.slice(1, 21).forEach((y, i) => expect(y, `rise ${i + 1}`).toBeLessThanOrEqual(top[i]));
    expect(poses.filter(p => (p.pool > 0 || p.depth > 0) && helShadow(p) > 0)).toEqual([]);
    expect(helShadow(poses[0])).toBeGreaterThan(0);
  });
  it('the claw really reaches out toward the party', () => {
    const left = (f: Ix) => Math.min(...on(f).map(p => p % HW));
    for (const f of row('held')) expect(left(f)).toBeLessThanOrEqual(left(frames[0]) - 5);
  });
});

describe('Hel: coming and going', () => {
  const at = (k: Row, i: number) => H_ROWS.indexOf(k) * ANIM_LEN + i, up = (k: Row) => Array.from({ length: ANIM_LEN }, (_, i) => at(k, i)), down = (k: Row) => up(k).reverse();
  const run = (h: Haunt, want: HelWant, n: number) => { h.want = want; return Array.from({ length: n }, () => stepHel(h)); };
  const none = (): Haunt => ({ row: null, f: 0, back: false, want: 'gone' });
  it('is not there until called, rises, laughs once, and sinks', () => {
    const h = none();
    expect(run(h, 'gone', 3)).toEqual([-1, -1, -1]);
    expect(run(h, 'laugh', 90)).toEqual([...up('rise'), ...up('laugh'), ...up('idle')]);
    expect(run(h, 'gone', 32)).toEqual([...down('rise'), -1, -1]);
  });
  it('holds the beads out until something else is wanted, and takes the claw back first', () => {
    const h = none();
    expect(run(h, 'held', 120)).toEqual([...up('rise'), ...up('offer'), ...up('held'), ...up('held')]);
    expect(run(h, 'gone', 91)).toEqual([...up('held'), ...down('offer'), ...down('rise'), -1]);
  });
  it('called off halfway up, she still ends up gone', () => {
    const h = none();
    run(h, 'idle', 10);
    expect(run(h, 'gone', 70).at(-1)).toBe(-1);
  });
});

describe('Hel: the tile', () => {
  it('in every stage: dry, clear of every unit, always the same, and she is not in the game state', () => {
    for (const faction of ['a', 'b'] as const) STAGES.forEach((_, n) => {
      const s = createStage({ ...newCampaign(), stage: n, faction }, n), taken = s.units.map(u => [u.x, u.y]), t = helTile(s.grid, taken)!;
      expect(helTile(s.grid, taken)).toBe(t);
      expect(s.grid.height[t]).toBeGreaterThan(0);
      for (const u of s.units) expect(idx(s.grid, u.x, u.y)).not.toBe(t);
      expect(JSON.stringify(s.units)).not.toMatch(/"Hel"/);
    });
  });
  it('null when there is no room', () => {
    const g = stageGrid(0);
    expect(helTile(g, [...g.height.keys()].map(i => [i % g.w, Math.floor(i / g.w)]))).toBeNull();
  });
});
