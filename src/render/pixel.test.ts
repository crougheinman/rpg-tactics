import { describe, expect, it } from 'vitest';
import { CLASSES, ClassId } from '../core/game';
import { ANIM, FRAMES, houndPoses, poses } from './art';
import {
  Down, INK, Ix, MASTER, MASTER_RGB, RGB, cleanup, darkPartners, dither, downsample, flipX, glints, limitPalette, lum, outline, rampOf, remap, softMask,
} from './pixel';
import { SIDE_H, TILE, tileSide, tileTop } from './tiles';

const ix = (w: number, h: number, rows: string[]): Ix => ({ w, h, px: Int16Array.from(rows.join(''), ch => (ch === '.' ? -1 : parseInt(ch, 36))) });
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

describe('palette', () => {
  it('limitPalette keeps at most N colours and always the reserved ones', () => {
    const counts = MASTER.map((_, i) => (i * 37) % 11 + 1);
    const kept = limitPalette(counts, 16, [INK, 35, 7]);
    expect(kept.length).toBeLessThanOrEqual(16);
    expect(kept).toEqual(expect.arrayContaining([INK, 35, 7]));
  });
  it('the full downsample + limit + remap pipeline ends with <= 16 colours', () => {
    const W = 64, rgba = new Uint8ClampedArray(W * W * 4), ids = new Uint8ClampedArray(W * W * 4);
    for (let p = 0; p < W * W; p++) { rgba.set([(p * 7) % 256, (p * 13) % 256, (p * 29) % 256, 255], p * 4); ids[p * 4] = 1 + (p % 3); }
    const d = downsample(rgba, ids, W, 4, MASTER_RGB), counts = MASTER.map(() => 0);
    for (const v of d.img.px) if (v >= 0) counts[v]++;
    const img = remap(d.img, MASTER_RGB, limitPalette(counts, 16, [INK]));
    expect(new Set(img.px).size).toBeLessThanOrEqual(16);
  });
  it('rampOf snaps a colour to three distinct master entries, light > mid > shade', () => {
    const [l, m, s] = rampOf([200, 220, 240], [63, 106, 134], [30, 40, 60]);
    expect(new Set([l, m, s]).size).toBe(3);
    expect(lum(MASTER_RGB[l])).toBeGreaterThan(lum(MASTER_RGB[m]));
    expect(lum(MASTER_RGB[s])).toBeLessThan(lum(MASTER_RGB[m]));
  });
});

describe('pixel passes', () => {
  it('outline: the ink only lands on transparent pixels that touch the figure', () => {
    const src = ix(8, 8, ['........', '........', '..3333..', '..3333..', '..3333..', '..3333..', '........', '........']);
    const out = outline(src, new Int32Array(64).fill(1), MASTER.map((_, i) => i), INK);
    for (let p = 0; p < 64; p++) {
      if (src.px[p] >= 0) { expect(out.px[p]).toBe(src.px[p]); continue; } // one part: nothing inside changes
      const x = p % 8, y = p >> 3, touches = N4.some(([dx, dy]) => src.px[(y + dy) * 8 + x + dx] >= 0 && x + dx >= 0 && x + dx < 8);
      expect(out.px[p]).toBe(touches ? INK : -1);
    }
  });
  it('outline: a part behind a front part gets a line in the dark partner of its own colour', () => {
    const src = ix(4, 1, ['5566']), dark = darkPartners(MASTER_RGB, INK);
    const out = outline(src, Int32Array.from([1, 1, 2, 2]), dark, INK);
    expect([...out.px]).toEqual([5, dark[5], 6, 6]);
    expect(lum(MASTER_RGB[dark[5]])).toBeLessThan(lum(MASTER_RGB[5]));
  });
  it('dither leaves flat regions untouched and stipples a soft gradient', () => {
    const w = 8, h = 8, n = w * h, pal: RGB[] = [[40, 40, 40], [200, 200, 200]];
    const down = (shade: (x: number) => number): Down => {
      const mean = new Float32Array(n * 3);
      for (let p = 0; p < n; p++) mean.fill(shade(p % w), p * 3, p * 3 + 3);
      return { img: { w, h, px: new Int16Array(n).fill(0) }, mean, id: new Int32Array(n).fill(1), flat: new Uint8Array(n).fill(1) };
    };
    const flat = down(() => 110), fs = softMask(flat);
    expect([...dither(flat.img, flat.mean, fs, pal).px]).toEqual([...flat.img.px]);
    const grad = down(x => 60 + x * 10), out = dither(grad.img, grad.mean, softMask(grad), pal);
    expect(new Set(out.px).size).toBe(2);
  });
  it('cleanup removes an orphan pixel but skips masked ones', () => {
    const src = ix(3, 3, ['111', '121', '111']);
    expect(cleanup(src).px[4]).toBe(1);
    expect(cleanup(src, Uint8Array.from([0, 0, 0, 0, 1, 0, 0, 0, 0])).px[4]).toBe(2);
  });
  it('glints mark the top-left corner of a light patch; flipX mirrors', () => {
    const g = glints(ix(4, 2, ['.aa.', '.aa.']), 10, 7);
    expect([...g.px]).toEqual([-1, 7, 10, -1, -1, 10, 10, -1]);
    expect([...flipX(ix(3, 1, ['12.'])).px]).toEqual([-1, 2, 1]);
  });
});

describe('terrain textures', () => {
  it('are deterministic per seed, vary per tile and stay inside the master palette', () => {
    for (let st = 0; st < 3; st++) for (const k of ['ground', 'rock', 'low'] as const) {
      const a = tileTop(st, k, 2, 3, 77), b = tileTop(st, k, 2, 3, 77);
      expect([...a.px]).toEqual([...b.px]);
      expect([...a.px]).not.toEqual([...tileTop(st, k, 2, 3, 78).px]);
      expect(a.px.length).toBe(TILE * TILE);
      expect([...a.px, ...tileSide(st, k, 5).px].every(v => v >= 0 && v < MASTER.length)).toBe(true);
    }
    expect([...tileTop(0, 'ground', 1, 1, 9).px]).not.toEqual([...tileTop(0, 'ground', 4, 1, 9).px]);
    expect(tileSide(1, 'ground', 3).px.length).toBe(TILE * SIDE_H);
  });
});

describe('animation frames', () => {
  it('idle 2, walk 4, attack 3, hit 1 frames; every class and the hound has a pose per frame', () => {
    expect(Object.fromEntries(Object.entries(ANIM).map(([k, v]) => [k, v.length]))).toEqual({ idle: 2, walk: 4, attack: 3, hit: 1 });
    expect(Object.values(ANIM).flat().sort((a, b) => a - b)).toEqual([...Array(FRAMES).keys()]);
    for (const c of Object.keys(CLASSES) as ClassId[]) expect(poses(c)).toHaveLength(FRAMES);
    expect(houndPoses()).toHaveLength(FRAMES);
    expect(poses('swordsman')[ANIM.attack[1]].fx).toBe(1); // the strike frame carries the effect
  });
});
