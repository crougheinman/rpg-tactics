import { beforeAll, describe, expect, it } from 'vitest';
import { ALLY_SPAWN, ENEMY_SPAWN, STAGES, createStage, idx, moveRange, newCampaign, pathDist, stageGrid } from '../core/game';
import { stillOf } from './art';
import { ANIM_LEN, ANIM_ROWS, ATTACK_IMPACT } from './keys';
import { GH, GONDUL_PNG, GPose, GW, G_ANCHOR, G_FRAMES, G_HOLD, G_ORIGIN, G_ROWS, G_STILL, G_TOP, Hover, gondulFrames, gondulTile, shadowRx, stepHover } from './gondul';
import { Ix, RGB, lum } from './pixel';
import { decode } from './png.fixture';
import png from '../../public/sprites/gondul.png?inline';

let still: Ix, pal: RGB[], frames: Ix[], poses: GPose[], ink: number;
beforeAll(async () => {
  ({ img: still, pal } = stillOf(await decode(png), G_STILL, G_STILL));
  ({ frames, poses } = gondulFrames(still));
  ink = pal.findIndex(c => lum(c) === 0);
});
type Row = typeof G_ROWS[number];
const row = (k: Row) => frames.slice(G_ROWS.indexOf(k) * ANIM_LEN, (G_ROWS.indexOf(k) + 1) * ANIM_LEN);
const on = (img: Ix) => [...img.px.keys()].filter(p => img.px[p] >= 0);
const lowest = (img: Ix) => Math.floor(on(img).at(-1)! / img.w), ground = GH - 1 - G_ANCHOR[1] * GH, body = GW - 1 - (G_ANCHOR[0] * GW - 0.5); // the anchor is a right-facing figure's
const around = [-GW - 1, -GW, -GW + 1, -1, 1, GW - 1, GW, GW + 1], beside = [1, -1, GW, -GW];

describe('Gondul: the sheet', () => {
  it('the still: the file she is registered with, 48 x 48, ten colours, facing the party on the left (the spear is on that side)', () => {
    expect(GONDUL_PNG).toBe('sprites/gondul.png');
    expect([still.w, still.h, still.px.length, pal.length]).toEqual([G_STILL, G_STILL, G_STILL ** 2, 10]);
    expect(still.px.findIndex(v => v >= 0) % G_STILL).toBeLessThan(G_STILL / 3); // the topmost pixel: the spear point
  });
  it('has the six unit rows plus the lowered spear, 30 frames each, on her own frame size, deterministic, in the still\'s colours', () => {
    expect(G_ROWS.slice(0, 6)).toEqual([...ANIM_ROWS]);
    expect([G_ROWS.length, frames.length, G_FRAMES]).toEqual([7, 210, 210]);
    for (const f of frames) {
      expect([f.w, f.h, f.px.length]).toEqual([GW, GH, GW * GH]);
      expect([...f.px].every(v => v >= -1 && v < pal.length)).toBe(true); // -1, never undefined: the working canvas covers the frame
      expect(on(f).length).toBeGreaterThan(900);
    }
    expect(gondulFrames(still).frames.map(f => [...f.px])).toEqual(frames.map(f => [...f.px]));
  });
  it('idle frame 0 is the still, pixel for pixel', () => {
    const [ox, oy] = G_ORIGIN, seen = Array.from(still.px, (_, p) => frames[0].px[(Math.floor(p / G_STILL) + oy) * GW + (p % G_STILL) + ox]);
    expect(seen).toEqual([...still.px]);
    expect(on(frames[0])).toHaveLength(on(still).length);
  });
  it('nothing is cut by the frame border, nothing floats loose, no pinholes but the one the still has', () => {
    const holes = (f: Ix) => [...f.px.keys()].filter(p => f.px[p] < 0 && beside.every(o => f.px[p + o] >= 0)).length;
    frames.forEach((f, i) => {
      expect(on(f).filter(p => p < GW || p >= GW * (GH - 1) || p % GW === 0 || p % GW === GW - 1), `frame ${i}`).toEqual([]);
      expect(on(f).filter(p => !around.some(o => f.px[p + o] >= 0)), `frame ${i}`).toEqual([]);
      expect(holes(f), `frame ${i}`).toBeLessThanOrEqual(1);
      if (poses[i].fx) return; // the glint is a few pixels of its own
      const seen = new Set([on(f)[0]]);
      for (const p of seen) for (const o of around) if (f.px[p + o] >= 0) seen.add(p + o);
      expect(seen.size, `frame ${i}: one figure`).toBe(on(f).length);
    });
  });
  it('the rows join up: attack and hit start or end on idle, the lowered loop starts where the attack holds, death ends on ko', () => {
    const px = (k: Row, i: number) => [...row(k)[i].px];
    expect(px('attack', 0)).toEqual(px('idle', 0));
    expect(px('attack', 29)).toEqual(px('idle', 0));
    expect(px('hit', 29)).toEqual(px('idle', 0));
    expect(px('attack', G_HOLD)).toEqual(px('lowered', 0));
    expect(px('death', 29)).toEqual(px('ko', 0));
    expect(poses[2 * ANIM_LEN + ATTACK_IMPACT].fx).toBe(1);
  });
  it('the spear really comes down: upright over her head in idle, its point far out in front below her chest when lowered', () => {
    const left = (f: Ix) => on(f).reduce((a, p) => (p % GW < a % GW ? p : a)), chest = G_ORIGIN[1] + 24;
    for (const f of row('idle')) expect(on(f)[0] % GW).toBeLessThan(body - 8); // the topmost pixel
    for (const f of row('lowered')) {
      const tip = left(f);
      expect(body - (tip % GW)).toBeGreaterThan(30);
      expect(Math.floor(tip / GW)).toBeGreaterThan(chest);
      expect(f.px[tip]).toBe(ink);
      expect(f.px.filter((v, p) => v >= 0 && p % GW < body - 12 && Math.floor(p / GW) > ground - 16).length).toBeLessThan(120); // no upright shaft left behind
    }
  });
});

describe('Gondul: wings and hover', () => {
  it('a pair of wings beating in every row, well past the body on both sides at the bottom of the beat', () => {
    const span = (f: Ix) => { const xs = on(f).map(p => p % GW); return [body - Math.min(...xs), Math.max(...xs) - body]; };
    const wide = row('idle').map(span);
    expect(Math.max(...wide.map(s => s[0]))).toBeGreaterThan(20);
    expect(Math.max(...wide.map(s => s[1]))).toBeGreaterThan(27);
    for (const k of G_ROWS) expect(new Set(row(k).map(f => [...f.px].join())).size, k).toBeGreaterThanOrEqual(k === 'ko' ? 3 : 12);
    const beat = (k: Row) => { const w = poses.slice(G_ROWS.indexOf(k) * ANIM_LEN).slice(0, ANIM_LEN).map(p => p.wing); return Math.max(...w) - Math.min(...w); };
    expect(beat('idle')).toBeGreaterThan(30);
    expect(beat('attack')).toBeGreaterThan(beat('idle'));
  });
  it('never touches the ground in any row; idle bobs smoothly through at least 3 heights', () => {
    for (const [i, f] of frames.entries()) expect(ground - lowest(f), `frame ${i}`).toBeGreaterThan(2); // at least 2 empty rows between her boots and the ground
    const top = row('idle').map(f => ground - Math.floor(on(f)[0] / GW));
    expect(Math.max(...top)).toBe(G_TOP);
    for (const h of [top, row('idle').map(lowest)]) {
      expect(new Set(h).size).toBeGreaterThanOrEqual(3);
      h.forEach((y, i) => expect(Math.abs(y - h[(i + 1) % ANIM_LEN]), `frame ${i}`).toBeLessThanOrEqual(1)); // no jumps, the loop included
    }
  });
  it('the shadow shrinks as she rises', () => {
    for (let l = 0; l < 4; l++) expect(shadowRx(l + 1)).toBeLessThan(shadowRx(l));
  });
  it('the spear cue: waits for the hover loop, lowers, stays lowered, and comes back up without a jump', () => {
    const h: Hover = { row: 'idle', f: 0, low: false }, at = (k: typeof G_ROWS[number], i: number) => G_ROWS.indexOf(k) * ANIM_LEN + i;
    const run = (n: number) => Array.from({ length: n }, () => stepHover(h)), seq = (k: typeof G_ROWS[number], a: number, b: number) => Array.from({ length: b - a }, (_, i) => at(k, a + i));
    expect(run(40)).toEqual([...seq('idle', 0, 30), ...seq('idle', 0, 10)]);
    h.low = true;
    expect(run(20 + G_HOLD + 60)).toEqual([...seq('idle', 10, 30), ...seq('attack', 0, G_HOLD), ...seq('lowered', 0, 30), ...seq('lowered', 0, 30)]);
    h.low = false;
    expect(run(30 + 13 + 30)).toEqual([...seq('lowered', 0, 30), ...seq('attack', G_HOLD, 30), ...seq('idle', 0, 30)]);
  });
});

describe('Gondul: the tile', () => {
  it('stage 3 only, always the same one', () => {
    const g = stageGrid(2);
    expect([0, 1].map(n => gondulTile(n, stageGrid(n)))).toEqual([null, null]);
    expect(gondulTile(2, g)).toBe(idx(g, 6, 2));
    expect(gondulTile(2, stageGrid(2))).toBe(gondulTile(2, g));
  });
  it('for any map seed: a tile in the foes\' half that no spawn can reach, the tallest there; or none at all', () => {
    let some = 0;
    for (let seed = 0; seed < 200; seed++) {
      const g = stageGrid(2, seed), t = gondulTile(2, g), spawns = [...ALLY_SPAWN, ...ENEMY_SPAWN].map(([x, y]) => idx(g, x, y)), d = pathDist(g, spawns);
      expect(gondulTile(2, g)).toBe(t);
      const shut = d.flatMap((v, i) => (v === Infinity && i % g.w >= g.w / 2 ? [i] : []));
      if (t === null) { expect(shut).toEqual([]); continue; }
      some++;
      expect(spawns).not.toContain(t);
      expect(shut).toContain(t);
      expect(g.height[t]).toBe(Math.max(...shut.map(i => g.height[i])));
    }
    expect(some).toBeGreaterThan(0);
  });
  it('no unit starts there or can ever move there, and she is not in the game state', () => {
    for (const faction of ['a', 'b'] as const) {
      const s = createStage({ ...newCampaign(), stage: 2, faction }, 2), t = gondulTile(2, s.grid)!;
      expect(STAGES[2].seed).toBe(37);
      for (const u of s.units) { expect(idx(s.grid, u.x, u.y)).not.toBe(t); expect(moveRange(s.grid, [], u).has(t)).toBe(false); }
      expect(JSON.stringify(s)).not.toContain('Gondul');
    }
  });
});
