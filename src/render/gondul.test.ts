import { describe, expect, it } from 'vitest';
import { ALLY_SPAWN, ENEMY_SPAWN, STAGES, createStage, idx, moveRange, newCampaign, pathDist, stageGrid } from '../core/game';
import { ANIM_LEN, ANIM_ROWS, ATTACK_IMPACT } from './keys';
import { GH, GW, G_ANCHOR, G_FRAMES, G_HOLD, G_ROWS, G_TOP, Hover, gondulFrames, gondulTile, shadowRx, stepHover } from './gondul';
import { INK, Ix, MASTER } from './pixel';

const { frames, kept, pal, poses } = gondulFrames();
const row = (k: typeof G_ROWS[number]) => frames.slice(G_ROWS.indexOf(k) * ANIM_LEN, (G_ROWS.indexOf(k) + 1) * ANIM_LEN);
const on = (img: Ix) => [...img.px.keys()].filter(p => img.px[p] >= 0);
const lowest = (img: Ix) => Math.floor(on(img).at(-1)! / GW), ground = GH - 1 - G_ANCHOR[1] * GH;
const width = (img: Ix, y0: number, y1: number) => { const xs = on(img).filter(p => p >= y0 * GW && p < y1 * GW).map(p => p % GW); return Math.max(...xs) - Math.min(...xs) + 1; };

describe('Gondul: the sheet', () => {
  it('has the six unit rows plus the lowered spear, 30 frames each, on her own frame size', () => {
    expect(G_ROWS.slice(0, 6)).toEqual([...ANIM_ROWS]);
    expect([G_ROWS.length, frames.length, G_FRAMES]).toEqual([7, 210, 210]);
    for (const f of frames) expect([f.w, f.h, f.px.length]).toEqual([GW, GH, GW * GH]);
  });
  it('is deterministic, inside the master palette, at most 16 colours, and never empty', () => {
    expect(gondulFrames().frames.map(f => [...f.px])).toEqual(frames.map(f => [...f.px]));
    expect(kept.length).toBeLessThanOrEqual(16);
    expect(pal).toHaveLength(kept.length);
    expect(kept.every(i => i >= 0 && i < MASTER.length)).toBe(true);
    expect(kept.some(i => i >= 11 && i <= 14 || i >= 23 && i <= 28)).toBe(false); // neither the allies' teal nor the foes' crimson and plum
    for (const f of frames) { expect([...f.px].every(v => v >= -1 && v < kept.length)).toBe(true); expect(on(f).length).toBeGreaterThan(500); }
  });
  it('nothing is cut by the frame border, nothing floats loose, the silhouette is ink', () => {
    const ink = kept.indexOf(INK);
    frames.forEach((f, i) => {
      expect(on(f).filter(p => p < GW || p >= GW * (GH - 1) || p % GW === 0 || p % GW === GW - 1), `frame ${i}`).toEqual([]);
      const near = (p: number) => [-GW - 1, -GW, -GW + 1, -1, 1, GW - 1, GW, GW + 1].filter(o => f.px[p + o] >= 0);
      expect(on(f).filter(p => !near(p).length), `frame ${i}`).toEqual([]);
      if (poses[i].fx) return; // the glint on the spear point has no ink
      expect(on(f).filter(p => f.px[p] !== ink && [1, -1, GW, -GW].some(o => f.px[p + o] < 0)), `frame ${i}`).toEqual([]);
    });
  });
  it('the rows join up: attack and hit start or end on idle, the lowered loop starts where the attack holds, death ends on ko', () => {
    const px = (k: typeof G_ROWS[number], i: number) => [...row(k)[i].px];
    expect(px('attack', 0)).toEqual(px('idle', 0));
    expect(px('attack', 29)).toEqual(px('idle', 0));
    expect(px('hit', 29)).toEqual(px('idle', 0));
    expect(px('attack', G_HOLD)).toEqual(px('lowered', 0));
    expect(px('death', 29)).toEqual(px('ko', 0));
    expect(poses[2 * ANIM_LEN + ATTACK_IMPACT].fx).toBe(1);
  });
});

describe('Gondul: wings and hover', () => {
  it('a pair of wings, spread well past the body on both sides, beating in every row', () => {
    for (const f of row('idle')) {
      const b = lowest(f), wings = width(f, b - 34, b - 14), below = width(f, b - 9, b - 4); // below: gown, hair and the butt of the spear
      expect(wings).toBeGreaterThan(40);
      expect(wings).toBeGreaterThan(1.5 * below);
      const xs = on(f).filter(p => p < (b - 14) * GW).map(p => p % GW), body = GW - 1 - G_ANCHOR[0] * GW; // mirrored
      expect(body - Math.min(...xs)).toBeGreaterThan(15);
      expect(Math.max(...xs) - body).toBeGreaterThan(15);
    }
    for (const k of G_ROWS) expect(new Set(row(k).map(f => [...f.px].join())).size, k).toBeGreaterThanOrEqual(k === 'ko' ? 3 : 10);
    const beat = (k: typeof G_ROWS[number]) => { const w = poses.slice(G_ROWS.indexOf(k) * ANIM_LEN).slice(0, ANIM_LEN).map(p => p.wing); return Math.max(...w) - Math.min(...w); };
    expect(beat('idle')).toBeGreaterThan(0.8);
    expect(beat('attack')).toBeGreaterThan(beat('idle'));
  });
  it('never touches the ground in any row; idle bobs smoothly through at least 3 heights', () => {
    for (const [i, f] of frames.entries()) expect(ground - lowest(f), `frame ${i}`).toBeGreaterThan(1); // >= 1 empty row between toes and ground
    for (const f of row('idle')) expect(ground - Math.floor(on(f)[0] / GW)).toBeLessThanOrEqual(G_TOP);
    const h = row('idle').map(lowest);
    expect(new Set(h).size).toBeGreaterThanOrEqual(3);
    h.forEach((y, i) => expect(Math.abs(y - h[(i + 1) % ANIM_LEN])).toBeLessThanOrEqual(1)); // no jumps, the loop included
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
