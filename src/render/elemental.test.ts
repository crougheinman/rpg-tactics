import { describe, expect, it } from 'vitest';
import { countUp, shares } from './crush';
import type { StageLayer, StagePiece } from './crush-cine';
import { ASCEND, DETONATE, ELEMENTS, END, FLICKS, HITS, HOLD, LANDS, RECOVER, SLASH, clock } from './elemental-time';
import { BACK_H, BACK_W, BEAD, CHEST, CIRCLES, GROUND_ROW, HIGH, HOME, IGNITE, INKS, LOCKS, PLANTED, backdrop, boltsAt, coreAt, elemental, fireAt, flightAt, grandAt, groundAt, handAt, iceAt, orbAt, pillarAt, pullAt, ringAt, ringsAt, slow, tipAt, windAt } from './elemental';
import { placesAt } from './painted/orm-crush';
import { MASTER } from './pixel';

const frames = Array.from({ length: END }, (_, f) => f), VIEW = { w: 214, h: 134 }, TINY = { w: 240, h: 520 }, both = [false, true];
const layer = (ps: StagePiece[], l: StageLayer) => ps.filter(p => p.layer === l).reduce((n, p) => n + p.dots.length, 0);

describe('the hits', () => {
  it('are sixteen, one after the other, and share out any damage exactly', () => {
    expect(elemental.hits).toBe(HITS);
    expect(HITS).toHaveLength(16);
    HITS.forEach((h, i) => { if (i) expect(h.f).toBeGreaterThan(HITS[i - 1].f); });
    for (let n = 1; n <= 300; n++) {
      const s = shares(HITS.map(h => h.weight), n);
      expect(s.reduce((a, b) => a + b)).toBe(n);
      expect(s.every(v => Number.isInteger(v) && v >= 0)).toBe(true);
    }
    expect(countUp(300, 99)).toBe(300);
  });
  it('are each seen and heard, and shake the picture; subtle for the orbs, heavy for the pillar, still in the hold', () => {
    for (const h of HITS) { expect(elemental.quakeAt(h.f)).toBeGreaterThan(0); expect(['hit', 'chain', 'sever']).toContain(elemental.cues[h.f]); expect(elemental.victimAt(h.f, false).flash).toBe(true); }
    const all = frames.map(elemental.quakeAt);
    expect(all.every(q => Number.isInteger(q) && q >= 0)).toBe(true);
    expect(Math.max(...all.slice(0, DETONATE))).toBeLessThanOrEqual(2);
    for (let f = DETONATE; f <= 140; f++) expect(all[f]).toBeGreaterThanOrEqual(6);
    expect(all.slice(HOLD, SLASH).every(q => q === 0)).toBe(true);
    expect(all.at(-1)).toBe(0);
  });
});

describe('the clock', () => {
  it('never goes back and is never ahead', () => {
    frames.forEach(f => { expect(elemental.clock(f)).toBeLessThanOrEqual(f); if (f) expect(clock(f)).toBeGreaterThanOrEqual(clock(f - 1)); });
  });
  it('the hold runs at a third of the speed, joins up on both sides and repeats no picture', () => {
    expect([slow(118), slow(119), slow(122), slow(128) - slow(125)]).toEqual([118, 119, 120, 1]);
    for (let f = 1; f < END; f++) expect(slow(f)).toBeGreaterThan(slow(f - 1));
    for (let f = HOLD + 1; f <= SLASH; f++) for (const at of [coreAt, pullAt, (g: number, b: boolean) => ringsAt(g, b, -1)]) expect(at(f, false)).not.toEqual(at(f - 1, false));
  });
});

describe('the actors', () => {
  it('stand on whole pixels and make no leap over 40 px', () => {
    for (const slain of both) frames.forEach(f => {
      const l = elemental.leaderAt(f), v = elemental.victimAt(f, slain);
      for (const n of [l.x, l.y, v.x, v.y, v.frame, ...tipAt(f)]) expect(Number.isInteger(n)).toBe(true);
      expect(v.y).toBeGreaterThanOrEqual(0); expect(v.frame).toBeGreaterThanOrEqual(0); expect(v.frame).toBeLessThan(180);
      if (!f) return;
      const k = elemental.leaderAt(f - 1), u = elemental.victimAt(f - 1, slain);
      expect(Math.hypot(v.x - u.x, v.y - u.y)).toBeLessThanOrEqual(40);
      expect(Math.abs(l.x - k.x)).toBeLessThanOrEqual(4);
    });
  });
  it('Orm keeps to the ground, faces the target and is always seen; he starts and ends in the same place', () => {
    for (const f of frames) { const l = elemental.leaderAt(f); expect([l.y, l.dir, l.seen]).toEqual([0, 1, true]); expect(Math.abs(l.x - HOME)).toBeLessThanOrEqual(5); }
    expect([elemental.leaderAt(0).x, elemental.leaderAt(END - 1).x]).toEqual([HOME, HOME]);
  });
  it('the light sits on the crystal and the call leaves his hand where his clip has them', () => {
    for (const f of frames) { const l = elemental.leaderAt(f), { tip, left } = placesAt(clock(f)); expect([f, tipAt(f), handAt(f)]).toEqual([f, [l.x + tip[0], tip[1]], [l.x + left[0], left[1]]]); }
    expect([placesAt(PLANTED - 1).butt[1] > 0, placesAt(PLANTED).butt[1]]).toEqual([true, 0]); // the circles flash as the butt lands
    for (const f of FLICKS) { const at = tipAt(f); expect(elemental.draw(f, VIEW, false).some(p => p.layer === 'front' && p.x === at[0] && p.y === at[1])).toBe(true); }
  });
  it('Orm is in the picture from his soles to the raised crystal until the hold', () => {
    for (let f = 0; f < HOLD; f++) { const s = elemental.shotAt(f), l = elemental.leaderAt(f), top = Math.max(30, tipAt(f)[1]); expect([f, Math.abs(l.x - s.x) + 12 <= s.w / 2, s.y - s.h / 2 <= -5, top + 3 <= s.y + s.h / 2]).toEqual([f, true, true, true]); }
    expect(elemental.banner).toEqual({ f: HOLD, to: SLASH });
  });
  it('the target jolts where it stands, is thrown up by the pillar, and ends on its knees, or lying if it was slain', () => {
    for (let f = 0; f < DETONATE; f++) { const v = elemental.victimAt(f, false); expect(Math.abs(v.x)).toBeLessThanOrEqual(3); expect(v.y).toBeLessThanOrEqual(7); }
    for (let f = DETONATE; f <= 140; f++) expect(elemental.victimAt(f, false).y).toBeGreaterThanOrEqual(14);
    expect(elemental.victimAt(140, false).y).toBe(40);
    expect(elemental.victimAt(END - 1, false)).toEqual({ x: 0, y: 0, frame: 4 * 30 + 14, flash: false });
    expect(elemental.victimAt(147, true).frame).toBeGreaterThanOrEqual(4 * 30 + 24);
    expect(elemental.victimAt(END - 1, true).frame).toBeGreaterThanOrEqual(5 * 30);
    expect(elemental.victimAt(3, true)).toEqual(elemental.victimAt(3, false));
  });
  it('are both in the picture on every hit, heads and all', () => {
    for (const { f } of HITS) {
      const s = elemental.shotAt(f), l = elemental.leaderAt(f), v = elemental.victimAt(f, false);
      for (const { x, y } of [l, v]) { expect(Math.abs(x - s.x) + 8).toBeLessThanOrEqual(s.w / 2); expect(y).toBeGreaterThanOrEqual(s.y - s.h / 2); expect(y + 28).toBeLessThanOrEqual(s.y + s.h / 2); }
    }
  });
});

describe('the camera and the flashes', () => {
  it('stands on whole pixels and moves by leaps only on its cuts', () => {
    expect(elemental.cuts).toEqual([HOLD, SLASH]);
    frames.forEach(f => {
      const s = elemental.shotAt(f), r = elemental.shotAt(Math.max(0, f - 1));
      for (const n of [s.x, s.y, s.w, s.h]) expect(Number.isInteger(n)).toBe(true);
      if (!elemental.cuts.includes(f)) expect(Math.hypot(s.x - r.x, s.y - r.y)).toBeLessThanOrEqual(24);
    });
  });
  it('holds the whole Grand Orb from its birth to its fall', () => {
    for (const f of frames) { const { y, r } = grandAt(f), s = elemental.shotAt(f); if (r > 4) { expect(Math.abs(y - s.y) + r).toBeLessThanOrEqual(s.h / 2); expect(Math.abs(s.x) + r).toBeLessThanOrEqual(s.w / 2); } }
  });
  it('is white on two frames only, and dark at both ends', () => {
    expect(frames.filter(f => elemental.veilAt(f).white > 0)).toEqual([135, 136]);
    expect(elemental.veilAt(135).white).toBe(0.85);
    expect(frames.filter(f => elemental.veilAt(f).black > 0)).toEqual([0, 1, 147, 148, 149]);
    expect(elemental.veilAt(END - 1).black).toBe(1);
  });
  it('has its words, banner and eyes inside the timeline', () => {
    expect(elemental.captions.map(c => c.text)).toEqual(['Heed the primal call...', 'Finishing Strike! Elemental Convergence!']);
    for (const c of [...elemental.captions, elemental.banner, elemental.eyes!]) expect(0 <= c.f && c.f < c.to && c.to <= END).toBe(true);
    for (const f of Object.keys(elemental.cues)) expect(+f < END).toBe(true);
    for (const f of FLICKS) expect(elemental.cues[f]).toBe('swing');
  });
});

describe('the effects', () => {
  it('are whole pixels in their own colours, the same every time, nothing outside the timeline', () => {
    for (const bead of both) for (const f of [-1, ...frames, END, END + 9]) {
      const now = elemental.draw(f, VIEW, bead);
      if (f < 0 || f >= END) { expect(now).toEqual([]); continue; }
      if (JSON.stringify(now) !== JSON.stringify(elemental.draw(f, VIEW, bead))) throw new Error(`${f} differs`);
      for (const p of now) { if (![p.x, p.y].every(Number.isInteger) || !p.dots.length) throw new Error(`${f} ${p.layer}`); for (const d of p.dots) if (![d.x, d.y, d.w].every(Number.isInteger) || d.w < 1 || !INKS[d.ink] || !(d.a > 0 && d.a <= 1)) throw new Error(f + JSON.stringify(d)); }
    }
    expect(elemental.draw(0, VIEW, false)).toEqual([]);
  }, 60_000);
  it('have the Bead\'s violet-black in place of the four colours, never both', () => {
    for (const bead of both) for (const f of frames) for (const p of elemental.draw(f, VIEW, bead)) for (const { ink } of p.dots) if (bead ? ink < BEAD : ink >= BEAD && ink < 2 * BEAD) throw new Error(`${f} ${INKS[ink]}`);
  }, 60_000);
  it('fit into a mesh, whatever the screen', () => {
    const most = { back: 0, mid: 0, front: 0, screen: 0 };
    for (const view of [TINY, VIEW, { w: 80, h: 56 }]) for (const bead of both) for (const f of frames) { const ps = elemental.draw(f, view, bead); for (const l of Object.keys(most) as StageLayer[]) most[l] = Math.max(most[l], layer(ps, l)); }
    expect(most.back).toBeLessThan(3600);
    expect(most.mid).toBeLessThan(2200);
    expect(most.front).toBeLessThan(2800);
    expect(most.screen).toBe(0);
  }, 60_000);
  it('the circles flash into being as the staff is planted, under both, and break on 141', () => {
    expect(groundAt(PLANTED - 1, false)).toEqual([]);
    expect(groundAt(PLANTED, false).length).toBeGreaterThan(0);
    expect(groundAt(RECOVER, false)).toEqual([]);
    for (const x of [HOME, 0]) expect(CIRCLES.some(c => c.x === x)).toBe(true);
    for (const d of groundAt(40, false)) expect(d.y).toBeLessThanOrEqual(3); // on the floor, not up the wall
  });
  it('the orbs are lit one after the other behind his shoulders, and their circles lock before the barrage', () => {
    expect(IGNITE).toHaveLength(ELEMENTS.length);
    IGNITE.forEach((g, i) => { expect(orbAt(i, g - 1)).toBeNull(); expect(orbAt(i, g)).not.toBeNull(); expect(LOCKS[i]).toBeGreaterThan(g); expect(LOCKS[i] + 3).toBeLessThan(FLICKS[0]); if (i) expect(g).toBeGreaterThan(IGNITE[i - 1]); });
    for (let i = 0; i < 4; i++) { const o = orbAt(i, 55)!; expect(o.y).toBeGreaterThan(28); expect(Math.hypot(o.x - HOME, o.y - 24)).toBeLessThan(33); }
  });
  it('each orb leaves on its flick and is at the target\'s chest exactly on its landing', () => {
    LANDS.forEach((l, i) => {
      const v = elemental.victimAt(l, false), to = (f: number) => { const o = orbAt(i, f)!; return Math.hypot(o.x - v.x - CHEST[0], o.y - v.y - CHEST[1]); };
      expect(to(l)).toBe(0);
      for (let f = FLICKS[i]; f < l; f++) { expect(to(f)).toBeGreaterThan(to(f + 1)); const [a, b] = [orbAt(i, f)!, orbAt(i, f + 1)!]; expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThanOrEqual(40); }
      expect(orbAt(i, l + 1)).toBeNull();
      expect(flightAt(i, FLICKS[i] - 1, false)).toEqual([]);
    });
  });
  it('each element breaks out on its own landing, and is gone before the hold', () => {
    [fireAt, iceAt, boltsAt, (f: number, b: boolean) => windAt(f, b, -1)].forEach((at, i) => {
      expect(at(LANDS[i] - 1, false)).toEqual([]);
      for (const d of [0, 2, 4]) expect(at(LANDS[i] + d, false).length).toBeGreaterThan(20);
      expect(at(HOLD, false)).toEqual([]);
    });
  });
  it('the Grand Orb swells over the target, is pressed together in the hold and falls on it', () => {
    expect(frames.filter(f => grandAt(f).r > 0)).toEqual(frames.slice(ASCEND, DETONATE));
    expect(grandAt(118).r).toBeGreaterThan(15);
    for (let f = HOLD + 1; f < SLASH; f++) { expect(grandAt(f).r).toBeLessThanOrEqual(grandAt(f - 1).r); expect(grandAt(f).y).toBe(HIGH); }
    for (let f = SLASH; f < DETONATE; f++) expect(Math.abs(grandAt(f).y - grandAt(f - 1).y)).toBeLessThanOrEqual(40);
    expect(grandAt(DETONATE - 1).y).toBeLessThan(30);
  });
  it('three rings are stacked round it, each turning against its neighbours', () => {
    const [a, b, c] = [0, 1, 2].map(k => [ringAt(k, 126)!, ringAt(k, 127)!]);
    expect(a[0].y).toBeLessThan(b[0].y); expect(b[0].y).toBeLessThan(c[0].y);
    const way = [a, b, c].map(([p, q]) => Math.sign(q.spin - p.spin));
    expect(way[0]).toBe(-way[1]); expect(way[1]).toBe(-way[2]);
    expect(ringAt(1, DETONATE)).toBeNull();
  });
  it('the pillar stands from 135 on, through the frame, and is gone at the end', () => {
    expect(frames.filter(f => pillarAt(f) > 5)).toEqual([135, 136, 137, 138, 139, 140, 141, 142, 143]);
    expect(pillarAt(DETONATE - 1)).toBe(0); expect(pillarAt(147)).toBe(0);
    for (const view of [VIEW, TINY]) for (let f = DETONATE; f <= 140; f++) { const top = Math.max(...elemental.draw(f, view, false).filter(p => p.layer === 'back').flatMap(p => p.dots.map(d => p.y + d.y))); expect(top).toBeGreaterThanOrEqual(elemental.shotAt(f).y + view.h / 2 + 9); } // 9: the quake
  });
});

describe('the backdrop', () => {
  it('is 256 x 192 in master colours with 40 rows of floor, one flat colour past its upper and lower edge, a lit edge at the floor', () => {
    const b = backdrop();
    expect([b.w, b.h, b.px.length]).toEqual([BACK_W, BACK_H, BACK_W * BACK_H]);
    expect(BACK_H - GROUND_ROW).toBe(40);
    expect(b.px.every(v => v >= 0 && v < MASTER.length)).toBe(true);
    for (const y of [0, BACK_H - 1]) expect(new Set(b.px.slice(y * BACK_W, (y + 1) * BACK_W)).size).toBe(1);
    expect(new Set(b.px.slice(GROUND_ROW * BACK_W, (GROUND_ROW + 1) * BACK_W))).toEqual(new Set([14]));
    expect(backdrop()).toEqual(b);
  });
});
