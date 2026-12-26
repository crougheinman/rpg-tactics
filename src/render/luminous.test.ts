import { describe, expect, it } from 'vitest';
import { countUp, shares } from './crush';
import type { StageLayer, StagePiece } from './crush-cine';
import { APEX, DESCENT, DISPERSE, DRAW, END, FLIGHT, HITS, IMPACT, LANDS, RELEASE, SHOTS, TRAVEL, VOLLEY, clock } from './luminous-time';
import { BACK_H, BACK_W, BEAD, CHEST, GROUND_ROW, INKS, SUN, TIP, TOUCHDOWN, backdrop, beamAt, blastAt, chargeAt, duskAt, dustAt, flightOf, headAt, luminous, reachAt, shotDots, wingDots, wingsAt } from './luminous';
import { MASTER } from './pixel';

const frames = Array.from({ length: END }, (_, f) => f), VIEW = { w: 256, h: 160 }, TINY = { w: 240, h: 520 }, both = [false, true];
const layer = (ps: StagePiece[], l: StageLayer) => ps.filter(p => p.layer === l).reduce((n, p) => n + p.dots.length, 0);

describe('the hits', () => {
  it('are ten, one after the other, and share out any damage exactly', () => {
    expect(luminous.hits).toBe(HITS);
    expect(HITS).toHaveLength(10);
    HITS.forEach((h, i) => { if (i) expect(h.f).toBeGreaterThan(HITS[i - 1].f); });
    for (let n = 1; n <= 300; n++) {
      const s = shares(HITS.map(h => h.weight), n);
      expect(s.reduce((a, b) => a + b)).toBe(n);
      expect(s.every(v => Number.isInteger(v) && v >= 0)).toBe(true);
    }
    expect(countUp(300, 99)).toBe(300);
  });
  it('are each seen and heard, and shake the picture; the last the hardest; the slow draw is still', () => {
    for (const h of HITS) { expect(luminous.quakeAt(h.f)).toBeGreaterThan(0); expect(['hit', 'chain', 'sever']).toContain(luminous.cues[h.f]); expect(luminous.victimAt(h.f, false).flash).toBe(true); }
    const all = frames.map(luminous.quakeAt), peak = Math.max(...all);
    expect(all.every(q => Number.isInteger(q) && q >= 0)).toBe(true);
    expect(all.filter(q => q === peak)).toHaveLength(1);
    expect(all.indexOf(peak)).toBe(IMPACT);
    for (let f = APEX; f < RELEASE; f++) expect(all[f]).toBe(0);
  });
  it('have their sounds: the draw, the wings, every release', () => {
    expect([0, 13, 23, ...SHOTS, DRAW, RELEASE, IMPACT].map(f => luminous.cues[f])).toEqual(['charge', 'swing', 'swing', ...SHOTS.map(() => 'swing'), 'charge', 'swing', 'sever']);
    for (const f of Object.keys(luminous.cues)) expect(+f).toBeLessThan(END);
  });
});

describe('the clock', () => {
  it('never goes back and is never ahead', () => {
    expect(luminous.clock).toBe(clock);
    frames.forEach(f => { expect(clock(f)).toBeLessThanOrEqual(f); if (f) expect(clock(f)).toBeGreaterThanOrEqual(clock(f - 1)); });
  });
});

describe('the actors', () => {
  it('stand on whole pixels and never jump', () => {
    for (const slain of both) frames.forEach(f => {
      const l = luminous.leaderAt(f), v = luminous.victimAt(f, slain);
      for (const n of [l.x, l.y, v.x, v.y, v.frame]) expect(Number.isInteger(n) && !Object.is(n, -0)).toBe(true);
      expect(l.y).toBeGreaterThanOrEqual(0); expect(v.y).toBe(0); expect(Math.abs(v.x)).toBeLessThanOrEqual(6);
      expect(l.seen).toBe(true); expect(l.dir).toBe(1);
      expect(v.frame).toBeGreaterThanOrEqual(0); expect(v.frame).toBeLessThan(180);
      if (!f) return;
      const k = luminous.leaderAt(f - 1);
      expect(Math.hypot(l.x - k.x, l.y - k.y)).toBeLessThanOrEqual(40);
    });
  });
  it('keep to the plan: on the ground, thrown up and back, across, over the target, down', () => {
    const at = (f: number) => { const { x, y } = luminous.leaderAt(f); return [x, y]; };
    for (const f of [0, 12, 22]) expect(at(f)).toEqual([-60, 0]);
    expect(at(30)[0]).toBeLessThan(-60); expect(at(30)[1]).toBeGreaterThan(75);
    for (let f = VOLLEY; f <= 70; f++) { expect(at(f)[1]).toBeGreaterThanOrEqual(72); expect(at(f)[1]).toBeLessThanOrEqual(95); expect(at(f)[0]).toBeLessThan(0); }
    for (let f = 79; f < RELEASE; f++) expect(at(f)).toEqual([-TIP[0], 132]); // quite still, the arrowhead right over the target
    expect(at(109)[1]).toBeGreaterThan(132);
    for (let f = TOUCHDOWN; f < END; f++) expect(at(f)).toEqual([-44, 0]);
    for (let f = 23; f < TOUCHDOWN; f++) expect(at(f)[1]).toBeGreaterThan(0);
  });
  it('the target ends on its knees, or lying if it was slain', () => {
    expect(luminous.victimAt(END - 1, false).frame).toBe(4 * 30 + 14);
    expect(luminous.victimAt(END - 1, true).frame).toBeGreaterThanOrEqual(5 * 30);
    for (let f = 0; f <= IMPACT; f++) expect(luminous.victimAt(f, true)).toEqual(luminous.victimAt(f, false));
  });
  it('are both in the picture on every hit, heads and all', () => {
    for (const { f } of HITS) {
      const s = luminous.shotAt(f), l = luminous.leaderAt(f), v = luminous.victimAt(f, false);
      for (const { x, y } of [l, v]) { expect(Math.abs(x - s.x) + 8).toBeLessThanOrEqual(s.w / 2); expect(y).toBeGreaterThanOrEqual(s.y - s.h / 2); expect(y + 28).toBeLessThanOrEqual(s.y + s.h / 2); }
    }
  });
});

describe('the camera and the flashes', () => {
  it('stands on whole pixels, moves by leaps only on its cuts, and never loses her but to follow the arrow', () => {
    expect(luminous.cuts).toEqual([31, 86, 106, 113, 123, 139]);
    frames.forEach(f => {
      const s = luminous.shotAt(f), r = luminous.shotAt(Math.max(0, f - 1)), l = luminous.leaderAt(f);
      for (const n of [s.x, s.y, s.w, s.h]) expect(Number.isInteger(n)).toBe(true);
      if (!luminous.cuts.includes(f)) expect(Math.hypot(s.x - r.x, s.y - r.y)).toBeLessThanOrEqual(32);
      if (f < TRAVEL || f >= IMPACT) { expect(Math.abs(l.x - s.x) + 8).toBeLessThanOrEqual(s.w / 2); expect(Math.abs(l.y + 14 - s.y) + 12).toBeLessThanOrEqual(s.h / 2); }
      else expect(Math.abs(headAt(f) - s.y)).toBeLessThan(s.h / 2 - 10);
    });
  });
  it('is white on two frames only, and dark at both ends', () => {
    expect(frames.filter(f => luminous.veilAt(f).white > 0)).toEqual([123, 124]);
    expect(Math.max(...frames.map(f => luminous.veilAt(f).white))).toBeLessThanOrEqual(0.7);
    expect(frames.filter(f => luminous.veilAt(f).black > 0)).toEqual([0, 1, 147, 148, 149]);
    expect(luminous.veilAt(END - 1).black).toBe(1);
  });
  it('has its words, banner and eyes inside the timeline', () => {
    expect(luminous.captions).toEqual([{ f: 0, to: 30, text: 'Dissolve into the wind...' }, { f: 76, to: 106, text: 'Finishing Strike! Luminous Drift!' }]);
    expect([luminous.title, luminous.banner, luminous.eyes]).toEqual(['LUMINOUS DRIFT', { f: 86, to: 106 }, { f: 106, to: 114 }]);
  });
});

describe('the wings', () => {
  it('are hidden on 0, open to the full by 12, gone from 137', () => {
    expect(wingsAt(0)).toBeNull(); expect(wingDots(0, false)).toEqual([]);
    for (let f = 1; f <= 12; f++) expect(wingsAt(f)!.open).toBeGreaterThanOrEqual(wingsAt(f - 1)?.open ?? 0);
    for (let f = 12; f < DESCENT; f++) { expect(wingsAt(f)!.open).toBe(1); expect(wingDots(f, false).length).toBeGreaterThan(f < DESCENT - 1 ? 0 : -1); }
    for (let f = DESCENT; f < END; f++) { expect(wingsAt(f)).toBeNull(); expect(wingDots(f, false)).toEqual([]); }
  });
  it('are wide, raised high before the one great beat, and rigid at the apex', () => {
    const ds = wingDots(12, false), wide = Math.max(...ds.map(d => d.x + d.w)) - Math.min(...ds.map(d => d.x));
    expect(wide).toBeGreaterThan(80);
    expect(wingsAt(22)!.up).toBeGreaterThan(1); expect(wingsAt(27)!.up).toBeLessThan(-0.9);
    for (let f = 79; f < RELEASE; f++) expect(wingsAt(f)).toEqual(wingsAt(79));
    const ups = frames.slice(VOLLEY, 75).filter(f => clock(f) === f).map(f => wingsAt(f)!.up); // without the held frames
    expect(ups.filter((u, i) => i && i < ups.length - 1 && u >= ups[i - 1] && u > ups[i + 1])).toHaveLength(3); // three beats
  });
  it('mirror with her', () => {
    const area = (dir: 1 | -1) => wingDots(20, false, dir).reduce((n, d) => n + d.w, 0), xs = (dir: 1 | -1) => wingDots(20, false, dir).flatMap(d => [d.x, d.x + d.w - 1]);
    expect(area(1)).toBe(area(-1));
    expect(Math.min(...xs(-1))).toBe(-Math.max(...xs(1)));
  });
  it('fall to dust on 129 to 149 only, from the tips inward', () => {
    const left = (f: number) => wingDots(f, false).reduce((n, d) => n + d.w, 0), reach = (f: number) => Math.max(0, ...wingDots(f, false).map(d => Math.abs(d.x)));
    for (let f = DISPERSE + 1; f < DESCENT; f++) expect(left(f)).toBeLessThan(left(f - 1));
    expect(reach(135)).toBeLessThan(reach(129) * 0.6);
    for (const f of [-1, ...frames, END]) expect(dustAt(f, false).length > 0).toBe(f >= DISPERSE && f < END);
  });
});

describe('the arrows', () => {
  it('leave the bow on SHOTS and are in the target\'s chest exactly on LANDS', () => {
    SHOTS.forEach((f, i) => {
      const { from, to } = flightOf(i), l = luminous.leaderAt(f), v = luminous.victimAt(LANDS[i], false), gap = (g: number) => reachAt(i, g).d - reachAt(i, g).at;
      expect(LANDS[i]).toBe(f + FLIGHT);
      expect(to).toEqual([v.x + CHEST[0], v.y + CHEST[1]]);
      expect(Math.hypot(from[0] - l.x, from[1] - l.y)).toBeLessThan(12);
      expect(gap(LANDS[i])).toBeCloseTo(0);
      for (let g = f; g < LANDS[i]; g++) { expect(gap(g)).toBeGreaterThan(gap(g + 1)); expect(shotDots(i, g, false).length).toBeGreaterThan(0); }
      expect(shotDots(i, f - 1, false)).toEqual([]);
      expect(shotDots(i, LANDS[i] + 6, false)).toEqual([]);
    });
  });
  it('go down steeper every time, as her clip aims them', () => {
    const deg = SHOTS.map((_, i) => { const { from, to } = flightOf(i); return (Math.atan2(from[1] - to[1], to[0] - from[0]) * 180) / Math.PI; });
    [50, 57, 64, 70, 76].forEach((d, i) => expect(Math.abs(deg[i] - d)).toBeLessThan(6));
  });
  it('the light gathers while she draws, and the sky dims until the impact', () => {
    const lit = (f: number) => chargeAt(f, false).reduce((n, d) => n + d.w, 0);
    expect(chargeAt(DRAW - 1, false)).toEqual([]); expect(chargeAt(RELEASE, false)).toEqual([]);
    expect(lit(105)).toBeGreaterThan(2 * lit(95));
    expect([DRAW - 1, IMPACT].map(duskAt)).toEqual([0, 0]);
    expect(duskAt(105)).toBe(0.5);
  });
  it('the beam leaves the bow on 106 and is in the chest exactly on 123', () => {
    const v = luminous.victimAt(IMPACT, false), l = luminous.leaderAt(RELEASE - 1);
    expect(l.x + TIP[0]).toBe(v.x + CHEST[0]); // straight down
    expect(headAt(RELEASE - 1)).toBe(l.y + TIP[1]);
    expect(headAt(IMPACT)).toBe(v.y + CHEST[1]);
    for (let f = RELEASE; f <= IMPACT; f++) expect(headAt(f)).toBeLessThan(headAt(f - 1));
    expect(beamAt(RELEASE - 1, false)).toEqual([]); expect(beamAt(RELEASE, false).length).toBeGreaterThan(0); expect(beamAt(IMPACT + 6, false)).toEqual([]);
    expect(blastAt(-1, false)).toEqual([]); expect(blastAt(0, false).length).toBeGreaterThan(0); expect(blastAt(12, false)).toEqual([]);
  });
});

describe('the effects', () => {
  it('are whole pixels in their own colours, the same every time, nothing outside the timeline', () => {
    for (const bead of both) for (const f of [-1, ...frames, END, END + 9]) {
      const now = luminous.draw(f, VIEW, bead);
      if (f < 0 || f >= END) { expect(now).toEqual([]); continue; }
      if (f % 5 === 0) expect(now).toEqual(luminous.draw(f, VIEW, bead));
      for (const p of now) { if (![p.x, p.y].every(Number.isInteger) || !p.dots.length) throw new Error(`${f} ${p.layer}`); for (const d of p.dots) if (![d.x, d.y, d.w].every(Number.isInteger) || d.w < 1 || !INKS[d.ink] || !(d.a > 0 && d.a <= 1)) throw new Error(f + JSON.stringify(d)); }
    }
    expect(luminous.draw(0, VIEW, false)).toEqual([]);
  }, 30000); // the whole timeline twice over: slower than the 5 s default when the suite runs in parallel
  it('have the Bead\'s violet-black in place of the gold, never both', () => {
    for (const f of [9, 25, 40, 43, 80, 100, 110, 118, 124, 130, 134, 142]) {
      const own = (bead: boolean) => luminous.draw(f, VIEW, bead).flatMap(p => p.dots).map(d => d.ink);
      expect(own(true).some(i => i < BEAD)).toBe(false);
      expect(own(false).some(i => i >= BEAD && i < 2 * BEAD)).toBe(false);
    }
  });
  it('fit into a mesh, whatever the screen', () => {
    const most = { back: 0, mid: 0, front: 0, screen: 0 };
    for (const view of [TINY, VIEW, { w: 80, h: 56 }]) for (const bead of both) for (const f of frames) { const ps = luminous.draw(f, view, bead); for (const l of Object.keys(most) as StageLayer[]) most[l] = Math.max(most[l], layer(ps, l)); }
    expect(most.back).toBeLessThan(1600);
    expect(most.mid).toBeLessThan(1800);
    expect(most.front).toBeLessThan(2800);
    expect(most.screen).toBe(0);
  }, 30000);
});

describe('the backdrop', () => {
  it('is 256 x 192 in master colours, one flat colour past its upper and lower edge, a lit edge over 40 rows of floor, a white low sun', () => {
    const b = backdrop(), at = (x: number, y: number) => b.px[y * b.w + x];
    expect([b.w, b.h, b.px.length]).toEqual([BACK_W, BACK_H, BACK_W * BACK_H]);
    expect(b.h - GROUND_ROW).toBe(40);
    expect(b.px.every(v => v >= 0 && v < MASTER.length)).toBe(true);
    for (const y of [0, BACK_H - 1]) expect(new Set(b.px.slice(y * BACK_W, (y + 1) * BACK_W)).size).toBe(1);
    expect(new Set(b.px.slice(GROUND_ROW * BACK_W, (GROUND_ROW + 1) * BACK_W))).toEqual(new Set([7]));
    expect(at(128 + SUN.x, GROUND_ROW - 1 - SUN.y)).toBe(7);
    expect(backdrop()).toEqual(b);
  });
});
