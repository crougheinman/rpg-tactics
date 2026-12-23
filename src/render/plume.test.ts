import { describe, expect, it } from 'vitest';
import { bleed, dropAt, poolAt, redSheet } from './blood';
import { ANIM_LEN } from './keys';
import { FEATHER, FEATHER_INK, PASTELS, paradise } from './paradise';
import { BURST, CELL, DROP, END, FADE, GLOW_PAD, LAND, LEAVE, OUT, OVER, PUFF, RUNES, SMOKE, TOUCH, cineAt, dustAt, farewellAt, glowSheet, glyphs, leaveAt, onEdge, puffAt, runeAt } from './plume';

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

describe('the farewell', () => {
  it('closes in, 5 s of leaving runes, a fall, and holds the dark over the body', () => {
    expect(DROP - OUT).toBe(150); expect(LAND + ANIM_LEN).toBeLessThan(OVER);
    expect(farewellAt(0)).toMatchObject({ dark: 0, lift: 0, focus: 0, glow: 1 });
    for (let f = OUT; f <= OVER; f++) { expect(farewellAt(f).focus).toBe(1); expect(farewellAt(f).dark).toBeCloseTo(0.9); }
    for (let f = LAND; f <= OVER; f++) expect(farewellAt(f).lift).toBe(0);
    expect(farewellAt(OUT + 90).lift).toBeGreaterThan(5); expect(farewellAt(DROP - 1).lift).toBeGreaterThan(2); expect(farewellAt(DROP).glow).toBe(0);
    for (let f = 0; f <= OVER; f++) {
      const s = farewellAt(f), n = farewellAt(f + 1);
      expect(Object.values(s).every(Number.isFinite)).toBe(true);
      for (const v of [s.lift, s.sway!, s.quake]) expect(Number.isInteger(v)).toBe(true);
      expect(n.glow).toBeLessThanOrEqual(s.glow); expect(n.focus!).toBeGreaterThanOrEqual(s.focus!); expect(n.red!).toBeGreaterThanOrEqual(s.red!);
      expect(s.white + s.disc).toBe(0);
    }
  });

  it.each([[107, 67], [47, 101], [84, 47]])('40 runes well out of the body, rise, and fade before the fall (%i x %i)', (w, h) => {
    expect(LEAVE).toHaveLength(40);
    for (const r of LEAVE) {
      expect(r.start).toBeGreaterThanOrEqual(OUT); expect(r.end).toBeLessThanOrEqual(DROP); expect(r.end - r.start).toBeGreaterThan(30);
      expect(leaveAt(r, r.start - 1, w, h, 0, -10)).toBeNull(); expect(leaveAt(r, r.end + 1, w, h, 0, -10)).toBeNull();
      const a = leaveAt(r, r.start, w, h, 0, -10)!, b = leaveAt(r, r.end, w, h, 0, -10)!;
      expect(Math.abs(a.x)).toBeLessThan(6); expect(Math.abs(a.y + 10)).toBeLessThan(8); expect(a.a).toBe(1); // inside the figure
      expect(b.a).toBe(0); expect(b.y).toBeGreaterThan(a.y + 12); expect(Math.abs(b.x)).toBeLessThan(w);
      for (let f = r.start; f < r.end; f++) { const p = leaveAt(r, f, w, h, 0, -10)!, q = leaveAt(r, f + 1, w, h, 0, -10)!; expect(Math.hypot(q.x - p.x, q.y - p.y)).toBeLessThan(10); expect(q.a).toBeLessThanOrEqual(p.a); }
    }
    expect(Math.max(...LEAVE.map(r => r.end))).toBe(DROP);
    const ends = LEAVE.map(r => leaveAt(r, r.end, w, h, 0, -10)!.x);
    expect(ends.filter(x => x < 0).length).toBeGreaterThan(12); expect(ends.filter(x => x > 0).length).toBeGreaterThan(12);
  });

  it('soaks the figure in red slowly, then faster, and keeps it red', () => {
    expect(farewellAt(OUT).red).toBe(0); expect(farewellAt(OUT + 75).red).toBeLessThan(0.3); expect(farewellAt(DROP - 6).red).toBeGreaterThan(0.85);
    for (let f = DROP; f <= OVER; f++) expect(farewellAt(f).red).toBe(1);
    const src = new Uint8ClampedArray([20, 20, 30, 255, 200, 220, 230, 255, 0, 0, 0, 90, 63, 106, 134, 255]), r = redSheet(src, 2, 2); // ink, white | shadow, teal
    const at = (x: number, y: number) => [...r.slice(((1 - y) * 2 + x) * 4, ((1 - y) * 2 + x) * 4 + 4)];
    expect(at(0, 1)).toEqual([0, 0, 0, 0]);
    for (const [x, y] of [[0, 0], [1, 0], [1, 1]]) { const [R, G, B, A] = at(x, y); expect(R).toBeGreaterThan(3.5 * Math.max(G, B)); expect(A).toBe(255); }
    expect(at(1, 0)[0]).toBeGreaterThan(at(1, 1)[0]); expect(at(1, 1)[0]).toBeGreaterThan(at(0, 0)[0]);
  });

  it.each([1, 77, 2 ** 31])('blood bursts at random, more often and heavier, on whole pixels, and stays by the body (seed %i)', seed => {
    const { bursts, drops } = bleed(seed);
    expect(bleed(seed)).toEqual({ bursts, drops }); expect(bleed(seed + 1)).not.toEqual({ bursts, drops });
    expect(bursts.length).toBeGreaterThanOrEqual(10); expect(bursts.length).toBeLessThanOrEqual(16);
    expect(bursts[0].at).toBeGreaterThanOrEqual(OUT); expect(bursts.at(-1)!.at).toBe(DROP); expect(bursts.at(-1)!.n).toBe(Math.max(...bursts.map(b => b.n)));
    bursts.forEach((b, i) => { expect(b.n).toBeGreaterThanOrEqual(8); expect(b.n).toBeLessThanOrEqual(20); if (i) expect(b.at).toBeGreaterThan(bursts[i - 1].at); });
    const half = OUT + 75, late = bursts.filter(b => b.at >= half), early = bursts.filter(b => b.at < half), size = (bs: typeof bursts) => bs.reduce((s, b) => s + b.n, 0) / bs.length;
    expect(late.length).toBeGreaterThan(early.length); expect(size(late)).toBeGreaterThan(size(early));
    expect(new Set(bursts.map(b => b.x)).size).toBeGreaterThan(4);
    for (const d of drops) {
      expect(dropAt(d, d.born - 1)).toBeNull(); expect(d.land).toBeLessThan(OVER);
      for (let f = d.born; f <= OVER; f++) {
        const p = dropAt(d, f)!;
        expect(Number.isInteger(p.x) && Number.isInteger(p.y)).toBe(true); expect(Math.abs(p.x)).toBeLessThan(36); expect(p.y).toBeGreaterThanOrEqual(-5);
        expect(p.down).toBe(f >= d.land);
      }
    }
  });

  it('a pool spreads only under the fallen body', () => {
    const size = (f: number) => poolAt(f).reduce((s, r) => s + r[2], 0);
    expect(size(LAND)).toBe(0);
    for (let f = LAND; f < OVER; f++) { expect(size(f + 1)).toBeGreaterThanOrEqual(size(f)); for (const r of poolAt(f)) expect(r.every(Number.isInteger)).toBe(true); }
    expect(size(OVER)).toBeGreaterThan(60); expect(size(OVER)).toBeLessThan(200);
  });

  it('throws up dust only when the body lands', () => {
    expect(dustAt(DROP - 1).some(Boolean)).toBe(false); expect(dustAt(LAND + 5).filter(Boolean).length).toBeGreaterThan(15); expect(dustAt(OVER).some(Boolean)).toBe(false);
  });

  it('paradise is very white, only its own pastels, and the same every time', () => {
    const [w, h] = [120, 80], a = paradise(w, h), set = new Set(PASTELS.map(String));
    let sum = 0, blue = 0;
    for (let i = 0; i < a.length; i += 4) { const c = [a[i], a[i + 1], a[i + 2]]; if (!set.has(String(c)) || a[i + 3] !== 255) throw new Error(`off palette ${c}`); sum += (c[0] + c[1] + c[2]) / 3; if (c[2] > c[0]) blue++; }
    expect(sum / (w * h)).toBeGreaterThan(240); expect(blue).toBeGreaterThan(0);
    expect(paradise(w, h)).toEqual(a);
    for (const r of FEATHER) { expect(r).toHaveLength(FEATHER[0].length); for (const ch of r) expect(ch === '.' || ch in FEATHER_INK).toBe(true); }
  });
});
