import { describe, expect, it } from 'vitest';
import { BURST, CELL, END, FADE, GLOW_PAD, PUFF, RUNES, SMOKE, TOUCH, cineAt, glowSheet, glyphs, onEdge, puffAt, runeAt } from './plume';

describe('plume cinematic', () => {
  it('runs dark and quaking for 5 s, bursts white, lands, and ends clean after 9 s', () => {
    expect([BURST, END]).toEqual([150, 270]);
    expect(cineAt(0)).toMatchObject({ dark: 0, white: 0, disc: 0, lift: 0, glow: 0 });
    for (let f = 15; f < BURST; f++) { expect(cineAt(f).dark).toBeCloseTo(0.86); expect(cineAt(f).white).toBe(0); expect(cineAt(f).quake).toBeGreaterThan(0); }
    for (let f = BURST + 5; f <= FADE; f++) expect(cineAt(f)).toMatchObject({ white: 1, disc: 1 });
    expect(cineAt(BURST).quake).toBeGreaterThan(cineAt(BURST - 1).quake);
    for (let f = FADE; f < END; f++) expect(cineAt(f + 1).white).toBeLessThanOrEqual(cineAt(f).white);
    for (let f = TOUCH; f <= END; f++) expect(cineAt(f).lift).toBe(0);
    expect(cineAt(END)).toEqual({ dark: 0, disc: 1, white: 0, lift: 0, quake: 0, glow: 1 });
    for (let f = 0; f <= END; f++) { const s = cineAt(f); expect(Number.isInteger(s.lift) && s.lift >= 0).toBe(true); expect(Object.values(s).every(Number.isFinite)).toBe(true); }
  });

  it.each([[214, 134, 20, -30], [94, 203, -60, 40]])('40 runes drift from the edge of the view into the chosen before the burst (%i x %i)', (w, h, tx, ty) => {
    expect(RUNES).toHaveLength(40);
    for (const r of RUNES) {
      expect(r.start).toBeGreaterThanOrEqual(0); expect(r.end).toBeLessThan(BURST); expect(r.end - r.start).toBeGreaterThanOrEqual(60); // 2 s or more: slow
      expect(runeAt(r, r.start - 1, w, h, tx, ty)).toBeNull(); expect(runeAt(r, r.end + 1, w, h, tx, ty)).toBeNull();
      const a = runeAt(r, r.start, w, h, tx, ty)!, b = runeAt(r, r.end, w, h, tx, ty)!;
      expect(Math.max(Math.abs(a.x) / w, Math.abs(a.y) / h)).toBeGreaterThan(0.93);
      expect(a.a).toBeLessThan(0.3); expect(b.a).toBe(1);
      expect(Math.hypot(b.x - tx, b.y - ty)).toBeLessThan(1);
      for (let f = r.start; f < r.end; f++) { const p = runeAt(r, f, w, h, tx, ty)!, q = runeAt(r, f + 1, w, h, tx, ty)!; expect(Math.hypot(q.x - p.x, q.y - p.y)).toBeLessThan(12); }
    }
    const quarters = new Set(RUNES.map(r => { const [x, y] = onEdge(r.edge, w, h); return `${x > 0}${y > 0}`; }));
    expect(quarters.size).toBe(4); // from every side
  });

  it('the smoke lives between the fade and the end', () => {
    for (const p of SMOKE) { expect(puffAt(p, FADE)).toBeNull(); expect(puffAt(p, END)).toBeNull(); expect(puffAt(p, p.born)!.size).toBe(0); }
    expect(SMOKE.filter(p => puffAt(p, TOUCH + 6)).length).toBeGreaterThan(20);
  });

  it('glyphs are violet pixels inside their cell', () => {
    const g = glyphs();
    expect(g).toHaveLength(PUFF + 4);
    g.forEach((im, i) => {
      for (let p = 0; p < CELL * CELL; p++) if (im.px[p] >= 0 && i < PUFF) expect([26, 28]).toContain(im.px[p]);
      for (let k = 0; k < CELL; k++) expect(im.px[k]).toBe(-1); // top row free
      expect(im.px.some(v => v >= 0)).toBe(true);
    });
  });

  it('the glow rims the figure, only adds light on it, ignores the shadow and is not cut by the frame', () => {
    const W = 8, H = 4, src = new Uint8ClampedArray(W * H * 4); // two 4x4 frames: one pixel in the corner of the first, a contact shadow in the second
    src[3] = 255; src[(0 * W + 5) * 4 + 3] = 90;
    const g = glowSheet(src, W, H, 4, 4), at = (x: number, y: number) => [...g.data.slice(((g.h - 1 - y) * g.w + x) * 4, ((g.h - 1 - y) * g.w + x) * 4 + 4)];
    expect([g.w, g.h]).toEqual([16, 8]);
    expect(at(GLOW_PAD, GLOW_PAD)[3]).toBe(0); expect(at(GLOW_PAD, GLOW_PAD)[2]).toBeGreaterThan(0);
    for (const [x, y] of [[1, 2], [3, 2], [2, 1], [2, 3]]) expect(at(x, y)[3]).toBe(255);
    for (const [x, y] of [[0, 2], [2, 0], [1, 1], [3, 3]]) expect(at(x, y)[3]).toBe(127);
    for (let y = 0; y < 8; y++) for (let x = 8; x < 16; x++) expect(at(x, y)).toEqual([0, 0, 0, 0]);
  });
});
