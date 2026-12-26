import { describe, expect, it } from 'vitest';
import { countUp, shares } from './crush';
import type { StageLayer, StagePiece } from './crush-cine';
import { APPEAR, BURST, END, HANG, HITS, LAND, RELEASE, SEVER, ZAPS, clock } from './grim-time';
import { ARCS, BACK_H, BACK_W, BEAD, CHEST, GROUND_ROW, HAND, INKS, MOON, SLICE, backdrop, beadAt, grim, radiusAt, slow, sphereAt } from './grim';
import { MASTER } from './pixel';

const frames = Array.from({ length: END }, (_, f) => f), VIEW = { w: 214, h: 134 }, TINY = { w: 240, h: 520 }, both = [false, true];
const layer = (ps: StagePiece[], l: StageLayer) => ps.filter(p => p.layer === l).reduce((n, p) => n + p.dots.length, 0);

describe('the hits', () => {
  it('are sixteen, one after the other, and share out any damage exactly', () => {
    expect(grim.hits).toBe(HITS);
    expect(HITS).toHaveLength(16);
    HITS.forEach((h, i) => { if (i) expect(h.f).toBeGreaterThan(HITS[i - 1].f); });
    for (let n = 1; n <= 300; n++) {
      const s = shares(HITS.map(h => h.weight), n);
      expect(s.reduce((a, b) => a + b)).toBe(n);
      expect(s.every(v => Number.isInteger(v) && v >= 0)).toBe(true);
    }
    expect(countUp(300, 99)).toBe(300);
  });
  it('are each seen and heard, and shake the picture; the last cut the hardest', () => {
    for (const h of HITS) { expect(grim.quakeAt(h.f)).toBeGreaterThan(0); expect(['hit', 'chain', 'zap']).toContain(grim.cues[h.f]); expect(grim.victimAt(h.f, false).flash).toBe(true); }
    const all = frames.map(grim.quakeAt), peak = Math.max(...all);
    expect(all.every(q => Number.isInteger(q) && q >= 0)).toBe(true);
    expect(all.indexOf(peak)).toBe(SEVER);
    for (const h of HITS) if (!h.heavy) expect(grim.quakeAt(h.f)).toBeLessThan(grim.quakeAt(15));
  });
});

describe('the clock', () => {
  it('never goes back and is never ahead', () => {
    frames.forEach(f => { expect(grim.clock(f)).toBeLessThanOrEqual(f); if (f) expect(clock(f)).toBeGreaterThanOrEqual(clock(f - 1)); });
  });
  it('the slow motion runs at a third of the speed and joins up on both sides', () => {
    expect([slow(97), slow(98), slow(101), slow(113) - slow(110)]).toEqual([97, 98, 99, 1]);
    for (let f = 1; f < END; f++) expect(slow(f)).toBeGreaterThan(slow(f - 1));
  });
});

describe('the actors', () => {
  it('stand on whole pixels and leap only where they are meant to', () => {
    for (const slain of both) frames.forEach(f => {
      const l = grim.leaderAt(f), v = grim.victimAt(f, slain);
      for (const n of [l.x, l.y, v.x, v.y, v.frame]) expect(Number.isInteger(n)).toBe(true);
      expect(l.y).toBeGreaterThanOrEqual(0); expect(v.y).toBeGreaterThanOrEqual(0);
      expect(v.frame).toBeGreaterThanOrEqual(0); expect(v.frame).toBeLessThan(180);
      if (!f) return;
      const k = grim.leaderAt(f - 1), u = grim.victimAt(f - 1, slain);
      expect(Math.hypot(v.x - u.x, v.y - u.y)).toBeLessThanOrEqual(40);
      if (!grim.cuts.includes(f) && !(f >= 86 && f <= 90)) expect(Math.hypot(l.x - k.x, l.y - k.y)).toBeLessThanOrEqual(40);
    });
  });
  it('keep to the plan', () => {
    const at = (f: number) => { const { x, y, dir } = grim.leaderAt(f); return [x, y, dir]; };
    expect([0, 6, 14, 17, 28, 29, 30, 31, 37, 52, 85, 90, 97, 112, 121, 124, 129, 149].map(at)).toEqual([[-96, 0, 1], [-100, 0, 1], [-16, 0, 1], [-16, 0, 1], [-9, 0, 1], [-8, 0, -1], [-7, 0, -1], [-6, 0, 1], [-4, 0, 1], [52, 0, -1], [52, 0, -1], [44, 170, -1], [30, 107, -1], [30, 104, -1], [-10, 44, -1], [-10, 44, -1], [-44, 0, -1], [-44, 0, -1]]);
    expect(at(7)[0] as number - (at(6)[0] as number)).toBeGreaterThanOrEqual(30);
    expect(frames.filter(f => !grim.leaderAt(f).seen)).toEqual([90]);
    const v = (f: number) => { const { x, y } = grim.victimAt(f, false); return [x, y]; };
    expect([0, 17, 21, 32, 43, 52, 136, 149].map(v)).toEqual([[0, 0], [0, 0], [8, 0], [12, 0], [12, 0], [14, 52], [18, 0], [18, 0]]);
    for (let f = BURST; f < 125; f++) expect(Math.abs(v(f)[1] - 52)).toBeLessThanOrEqual(3);
    expect(Math.max(...frames.filter(f => f >= 38 && f < 53).map(f => grim.leaderAt(f).y))).toBe(14);
  });
  it('the target ends on its knees, or lying if it was slain', () => {
    expect(grim.victimAt(END - 1, false).frame).toBe(4 * 30 + 14);
    expect(grim.victimAt(142, true).frame).toBeGreaterThanOrEqual(4 * 30 + 24);
    expect(grim.victimAt(END - 1, true).frame).toBeGreaterThanOrEqual(5 * 30);
    expect(grim.victimAt(3, true)).toEqual(grim.victimAt(3, false));
  });
  it('are both in the picture on every hit, heads and all', () => {
    for (const { f } of HITS) {
      const s = grim.shotAt(f), l = grim.leaderAt(f), v = grim.victimAt(f, false);
      for (const { x, y } of [l, v]) { expect(Math.abs(x - s.x) + 8).toBeLessThanOrEqual(s.w / 2); expect(y).toBeGreaterThanOrEqual(s.y - s.h / 2); expect(y + 28).toBeLessThanOrEqual(s.y + s.h / 2); }
    }
  });
});

describe('the camera and the flashes', () => {
  it('stands on whole pixels and moves by leaps only on its cuts and the pull-back', () => {
    expect(grim.cuts).toEqual([38, APPEAR, HANG, LAND]);
    frames.forEach(f => {
      const s = grim.shotAt(f), r = grim.shotAt(Math.max(0, f - 1));
      for (const n of [s.x, s.y, s.w, s.h]) expect(Number.isInteger(n)).toBe(true);
      if (![...grim.cuts, 105, 107, 109].includes(f)) expect(Math.hypot(s.x - r.x, s.y - r.y)).toBeLessThanOrEqual(32);
    });
  });
  it('is white on two frames only, and dark at both ends', () => {
    expect(frames.filter(f => grim.veilAt(f).white > 0)).toEqual([122, 123]);
    expect(grim.veilAt(122).white).toBe(0.85);
    expect(frames.filter(f => grim.veilAt(f).black > 0)).toEqual([0, 1, 147, 148, 149]);
    expect(grim.veilAt(END - 1).black).toBe(1);
  });
  it('has its words, banner and eyes inside the timeline', () => {
    expect(grim.captions.map(c => c.text)).toEqual(['Suffer my pain!', 'Finishing Strike!']);
    for (const c of [...grim.captions, grim.banner, grim.eyes!]) expect(0 <= c.f && c.f < c.to && c.to <= END).toBe(true);
    for (const f of Object.keys(grim.cues)) expect(+f < END).toBe(true);
  });
});

describe('the effects', () => {
  it('are whole pixels in their own colours, the same every time, nothing outside the timeline', () => {
    for (const bead of both) for (const f of [-1, ...frames, END, END + 9]) {
      const now = grim.draw(f, VIEW, bead);
      if (f < 0 || f >= END) { expect(now).toEqual([]); continue; }
      expect(now).toEqual(grim.draw(f, VIEW, bead));
      for (const p of now) { if (![p.x, p.y].every(Number.isInteger) || !p.dots.length) throw new Error(`${f} ${p.layer}`); for (const d of p.dots) if (![d.x, d.y, d.w].every(Number.isInteger) || d.w < 1 || !INKS[d.ink] || !(d.a > 0 && d.a <= 1)) throw new Error(f + JSON.stringify(d)); }
    }
    expect(grim.draw(0, VIEW, false)).toEqual([]);
  });
  it('have the Bead\'s violet-black in place of the lightning, never both', () => {
    for (const f of [58, 65, 70, 88, 92, 105, 118]) {
      const own = (bead: boolean) => [...sphereAt(f, bead), ...grim.draw(f, VIEW, bead).filter(p => p.layer === 'back').flatMap(p => p.dots)].map(d => d.ink);
      expect(own(true).some(i => i < BEAD)).toBe(false);
      expect(own(false).some(i => i >= BEAD && i < 2 * BEAD)).toBe(false);
    }
  });
  it('fit into a mesh, whatever the screen', () => {
    const most = { back: 0, mid: 0, front: 0, screen: 0 };
    for (const view of [TINY, VIEW, { w: 80, h: 56 }]) for (const bead of both) for (const f of frames) { const ps = grim.draw(f, view, bead); for (const l of Object.keys(most) as StageLayer[]) most[l] = Math.max(most[l], layer(ps, l)); }
    expect(most.back).toBeLessThan(1000);
    expect(most.mid).toBeLessThan(1200);
    expect(most.front).toBeLessThan(1600);
    expect(most.screen).toBeLessThanOrEqual(4 * (TINY.h + 2));
  });
  it('the Bead leaves his hand on 57 and is at the target\'s chest exactly on 62', () => {
    const l = grim.leaderAt(RELEASE), to = (f: number) => { const v = grim.victimAt(BURST, false), [x, y] = beadAt(f); return Math.hypot(x - v.x - CHEST[0], y - v.y - CHEST[1]); };
    expect(beadAt(RELEASE)).toEqual([l.x + l.dir * HAND[0], l.y + HAND[1]]);
    expect(to(BURST)).toBe(0);
    for (let f = RELEASE; f < BURST; f++) expect(to(f)).toBeGreaterThan(to(f + 1));
    expect(grim.draw(RELEASE - 1, VIEW, false).length).toBeLessThan(grim.draw(RELEASE, VIEW, false).length);
  });
  it('the sphere opens on 62, beats to 26 on every zap and keeps its lightning inside', () => {
    expect([61, 62, 72, 80, 90].map(radiusAt)).toEqual([0, 6, 18, 18, 14]);
    expect(frames.filter(f => radiusAt(f) === 26)).toEqual(ZAPS);
    for (const bead of both) for (const f of frames) for (const d of sphereAt(f, bead)) expect(Math.max(Math.hypot(d.x, d.y), Math.hypot(d.x + d.w - 1, d.y))).toBeLessThanOrEqual(radiusAt(f) + 0.8);
    for (let f = 66; f < 84; f += 2) { expect(sphereAt(f, false)).not.toEqual(sphereAt(f + 2, false)); }
  });
  it('the five arcs are swung with their hits', () => {
    expect(ARCS).toHaveLength(5);
    [[22, 24], [32, 34], [42, 45], [116], [119, 121]].forEach((hits, i) => { for (const f of hits) { expect(f).toBeGreaterThanOrEqual(ARCS[i].f); expect(clock(f)).toBeLessThan(ARCS[i].f + ARCS[i].life); } });
  });
  it('the X crosses the whole screen, on 122 to 129 only', () => {
    expect(frames.filter(f => layer(grim.draw(f, VIEW, false), 'screen') > 0)).toEqual(Array.from({ length: SLICE }, (_, i) => SEVER + i));
    for (const view of [VIEW, TINY, { w: 401, h: 117 }]) {
      const ds = grim.draw(124, view, false).filter(p => p.layer === 'screen').flatMap(p => p.dots), ends = (y: number) => ds.filter(d => d.y === y).flatMap(d => [d.x, d.x + d.w]);
      for (const y of [Math.ceil(view.h / 2), -Math.ceil(view.h / 2)]) { expect(Math.min(...ends(y))).toBeLessThanOrEqual(-view.w / 2); expect(Math.max(...ends(y))).toBeGreaterThanOrEqual(view.w / 2); }
      const white = ds.filter(d => INKS[d.ink] === '#ffffff'); // no gap between two rows of a diagonal
      expect(white.every(d => d.w >= view.w / view.h - 1)).toBe(true);
      expect(white.reduce((n, d) => n + d.w, 0) / (view.w * view.h)).toBeLessThan(0.35); // a cut, not a flash
    }
  });
});

describe('the backdrop', () => {
  it('is 256 x 192 in master colours, one flat colour past its upper and lower edge, a lit edge at the floor, the moon behind him as he hangs', () => {
    const b = backdrop(), at = (x: number, y: number) => b.px[y * b.w + x];
    expect([b.w, b.h, b.px.length]).toEqual([BACK_W, BACK_H, BACK_W * BACK_H]);
    expect(b.px.every(v => v >= 0 && v < MASTER.length)).toBe(true);
    for (const y of [0, BACK_H - 1]) expect(new Set(b.px.slice(y * BACK_W, (y + 1) * BACK_W)).size).toBe(1);
    expect(new Set(b.px.slice(GROUND_ROW * BACK_W, (GROUND_ROW + 1) * BACK_W))).toEqual(new Set([28]));
    expect([7, 10, 36]).toContain(at(128 + MOON.x, GROUND_ROW - 1 - MOON.y));
    const l = grim.leaderAt(100);
    expect(Math.hypot(l.x - MOON.x, l.y + 14 - MOON.y)).toBeLessThan(6);
    expect(backdrop()).toEqual(b);
  });
});
