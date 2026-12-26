import { describe, expect, it } from 'vitest';
import { BURST, END, FOCUS, HITS, HOLD, LANDS, SHRED, SIGIL, SNAP, STREAMS, SUMMON, clock } from './blackwing-time';
import { BACK_H, BACK_W, BEAD, CHEST, GROUND_ROW, INKS, PERCHES, SCATTER, SLAMMED, WAYS, backdrop, blackwing, burnAt, crystalAt, flashAt, flightAt, litAt, radiusAt, scatterAt, shapeAt, slamAt, slow, swarmAt } from './blackwing';
import { countUp, shares } from './crush';
import type { StageLayer, StagePiece } from './crush-cine';
import { placesAt } from './painted/svala-crush';
import { MASTER } from './pixel';

const frames = Array.from({ length: END }, (_, f) => f), VIEW = { w: 214, h: 134 }, TINY = { w: 240, h: 520 }, both = [false, true];
const layer = (ps: StagePiece[], l: StageLayer) => ps.filter(p => p.layer === l).reduce((n, p) => n + p.dots.length, 0);

describe('the hits', () => {
  it('are eighteen, one after the other, and share out any damage exactly', () => {
    expect(blackwing.hits).toBe(HITS);
    expect(HITS).toHaveLength(18);
    HITS.forEach((h, i) => { if (i) expect(h.f).toBeGreaterThan(HITS[i - 1].f); });
    for (let n = 1; n <= 300; n++) {
      const s = shares(HITS.map(h => h.weight), n);
      expect(s.reduce((a, b) => a + b)).toBe(n);
      expect(s.every(v => Number.isInteger(v) && v >= 0)).toBe(true);
    }
    expect(countUp(300, 99)).toBe(300);
  });
  it('are each seen, heard and felt; the burst the hardest, and nothing shakes in the slow hold', () => {
    for (const h of HITS) { expect(blackwing.quakeAt(h.f)).toBeGreaterThan(0); expect(['hit', 'chain', 'sever']).toContain(blackwing.cues[h.f]); expect(blackwing.victimAt(h.f, false).flash).toBe(true); }
    const all = frames.map(blackwing.quakeAt);
    expect(all.every(q => Number.isInteger(q) && q >= 0)).toBe(true);
    expect(all.indexOf(Math.max(...all))).toBe(BURST);
    expect(Math.max(...all.slice(SHRED, FOCUS))).toBeLessThanOrEqual(2);
    expect(all.slice(HOLD, SNAP).every(q => q === 0)).toBe(true);
  });
});

describe('the clock', () => {
  it('never goes back and is never ahead', () => {
    frames.forEach(f => { expect(blackwing.clock(f)).toBeLessThanOrEqual(f); if (f) expect(clock(f)).toBeGreaterThanOrEqual(clock(f - 1)); });
  });
  it('the swarm slows to a third in the hold, joins up on both sides and never stands still', () => {
    expect(slow(HOLD - 1)).toBe(HOLD - 1);
    expect(slow(HOLD + 3) - slow(HOLD)).toBeCloseTo(1);
    expect(slow(SNAP + 1) - slow(SNAP)).toBe(1);
    for (let f = 1; f < END; f++) { expect(slow(f)).toBeGreaterThan(slow(f - 1)); if (f > HOLD && f < SNAP) expect(swarmAt(f, false, false)).not.toEqual(swarmAt(f - 1, false, false)); }
  });
});

describe('the actors', () => {
  it('stand on whole pixels and never leap', () => {
    for (const slain of both) frames.forEach(f => {
      const l = blackwing.leaderAt(f), v = blackwing.victimAt(f, slain);
      for (const n of [l.x, l.y, v.x, v.y, v.frame]) expect(Number.isInteger(n)).toBe(true);
      expect(l.y).toBeGreaterThanOrEqual(0); expect(v.y).toBeGreaterThanOrEqual(0);
      expect(l).toMatchObject({ dir: 1, seen: true });
      expect(v.frame).toBeGreaterThanOrEqual(0); expect(v.frame).toBeLessThan(180);
      if (!f) return;
      const k = blackwing.leaderAt(f - 1), u = blackwing.victimAt(f - 1, slain);
      expect(Math.hypot(l.x - k.x, l.y - k.y)).toBeLessThanOrEqual(8);
      expect(Math.hypot(v.x - u.x, v.y - u.y)).toBeLessThanOrEqual(12);
    });
  });
  it('keep to the plan', () => {
    for (const f of frames) { const l = blackwing.leaderAt(f); expect(Math.abs(l.x + 58)).toBeLessThanOrEqual(4); expect(l.y).toBeLessThanOrEqual(6); if (f < FOCUS || f >= SLAMMED) expect(l.y).toBe(0); }
    expect(blackwing.leaderAt(END - 1).x).toBe(-62);
    const v = (f: number) => blackwing.victimAt(f, false);
    for (const f of frames) if (f < SHRED) expect(v(f).y).toBe(0);
    for (let f = FOCUS; f < SNAP; f++) expect([v(f).x, v(f).y]).toEqual([0, 20]);
    expect(Math.max(...frames.map(f => v(f).x))).toBe(22);
  });
  it('the target ends on its knees, or lying if it was slain', () => {
    expect(blackwing.victimAt(END - 1, false)).toEqual({ x: 22, y: 0, frame: 4 * 30 + 14, flash: false });
    expect(blackwing.victimAt(144, true).frame).toBeGreaterThanOrEqual(4 * 30 + 22);
    expect(blackwing.victimAt(END - 1, true).frame).toBeGreaterThanOrEqual(5 * 30);
    for (let f = 0; f < BURST; f++) expect(blackwing.victimAt(f, true)).toEqual(blackwing.victimAt(f, false));
  });
  it('are both in the picture on every hit, heads and all', () => {
    for (const { f } of HITS) {
      const s = blackwing.shotAt(f), l = blackwing.leaderAt(f), v = blackwing.victimAt(f, false);
      for (const { x, y } of [l, v]) { expect(Math.abs(x - s.x) + 8).toBeLessThanOrEqual(s.w / 2); expect(y).toBeGreaterThanOrEqual(s.y - s.h / 2); expect(y + 28).toBeLessThanOrEqual(s.y + s.h / 2); }
    }
  });
});

describe('the camera and the flashes', () => {
  it('stands on whole pixels and moves by leaps only on its cuts', () => {
    frames.forEach(f => {
      const s = blackwing.shotAt(f), r = blackwing.shotAt(Math.max(0, f - 1));
      for (const n of [s.x, s.y, s.w, s.h]) expect(Number.isInteger(n)).toBe(true);
      if (!blackwing.cuts.includes(f)) expect(Math.hypot(s.x - r.x, s.y - r.y)).toBeLessThanOrEqual(8);
    });
    for (let f = HOLD; f < SNAP; f++) { const s = blackwing.shotAt(f), r = radiusAt(f), v = blackwing.victimAt(f, false); expect(s.w).toBeGreaterThanOrEqual(90); expect(s.h).toBeGreaterThanOrEqual(100); expect(Math.abs(v.x - s.x) + r).toBeLessThan(s.w / 2); }
    for (let f = BURST; f <= 140; f++) { const s = blackwing.shotAt(f); expect(s.w).toBeGreaterThanOrEqual(140); expect(s.h).toBeGreaterThanOrEqual(130); }
  });
  it('is white on two frames only, coloured on two more, and dark at both ends', () => {
    expect(frames.filter(f => blackwing.veilAt(f).white > 0)).toEqual([BURST, BURST + 1]);
    expect(blackwing.veilAt(BURST).white).toBe(0.85);
    expect(frames.filter(f => flashAt(f) > 0)).toEqual([118, 119]);
    expect(frames.filter(f => blackwing.veilAt(f).black > 0)).toEqual([0, 1, 147, 148, 149]);
    expect(blackwing.veilAt(END - 1).black).toBe(1);
  });
  it('has its words, banner and eyes inside the timeline', () => {
    expect(blackwing.captions.map(c => c.text)).toEqual(['Hear the dark weave...', 'Finishing Strike! Blackwing Hex!']);
    for (const c of [...blackwing.captions, blackwing.banner, blackwing.eyes!]) expect(0 <= c.f && c.f < c.to && c.to <= END).toBe(true);
    for (const f of Object.keys(blackwing.cues)) expect(+f < END).toBe(true);
    for (const f of STREAMS) expect(blackwing.cues[f]).toBe('swing');
    expect([blackwing.cues[0], blackwing.cues[SUMMON], blackwing.cues[SNAP], blackwing.cues[BURST]]).toEqual(['charge', 'charge', 'swing', 'sever']);
  });
});

describe('the effects', () => {
  it('are whole pixels in their own colours, the same every time, nothing outside the timeline', () => {
    for (const bead of both) for (const f of [-1, ...frames, END, END + 9]) {
      const now = blackwing.draw(f, VIEW, bead);
      if (f < 0 || f >= END) { expect(now).toEqual([]); continue; }
      if (f % 3 === 0) expect(now).toEqual(blackwing.draw(f, VIEW, bead));
      for (const p of now) { if (![p.x, p.y].every(Number.isInteger) || !p.dots.length) throw new Error(`${f} ${p.layer}`); for (const d of p.dots) if (![d.x, d.y, d.w].every(Number.isInteger) || d.w < 1 || !INKS[d.ink] || !(d.a > 0 && d.a <= 1)) throw new Error(f + JSON.stringify(d)); }
    }
  }, 30000);
  it('have the Bead\'s violet in place of the green, never both', () => {
    for (const f of frames) for (const bead of both) for (const p of blackwing.draw(f, VIEW, bead)) for (const { ink } of p.dots) if (ink < 2 * BEAD && ink >= BEAD !== bead) throw new Error(`${f} ${p.layer} ${ink}`);
  }, 30000);
  it('fit into a mesh, whatever the screen', () => {
    const most = { back: 0, mid: 0, front: 0, screen: 0 };
    for (const view of [TINY, VIEW, { w: 90, h: 100 }]) for (const bead of both) for (const f of frames) { const ps = blackwing.draw(f, view, bead); for (const l of Object.keys(most) as StageLayer[]) most[l] = Math.max(most[l], layer(ps, l)); }
    expect(most.back).toBeLessThan(1900);
    expect(most.mid).toBeLessThan(600);
    expect(most.front).toBeLessThan(2900); // the scene has room for 4000
    expect(most.screen).toBeLessThan(900);
  }, 30000);
  it('every stream reaches the target\'s chest exactly on its landing, from a new side, and pierces it', () => {
    expect(WAYS).toHaveLength(STREAMS.length);
    WAYS.forEach((ways, s) => {
      for (const late of [undefined, 1] as const) {
        const k = ways.findIndex(w => w.late === late), land = LANDS[s] + (late ? 2 : 0), off = (f: number) => { const { at: [x, y] } = flightAt(s, k, f)!; return Math.hypot(x - CHEST[0], y - CHEST[1]); };
        expect(HITS.map(h => h.f)).toContain(land);
        expect(flightAt(s, k, land)!.at).toEqual(CHEST);
        for (let f = STREAMS[s] + (late ? 1 : 0); f < land; f++) expect(off(f)).toBeGreaterThan(off(f + 1));
        expect(flightAt(s, k, land + 2)!.at[0]).toBeGreaterThan(CHEST[0] + 10); // out at the back
      }
      ways.forEach((w, k) => {
        const loosed = STREAMS[s] + (w.late ? 1 : 0), l = blackwing.leaderAt(loosed), from = w.from === null ? placesAt(loosed)[s === 1 ? 'hand' : 'crystal'] : PERCHES[w.from];
        expect(flightAt(s, k, STREAMS[s] - 1)).toBeNull();
        expect(flightAt(s, k, loosed)!.at).toEqual([l.x + from[0], l.y + from[1]]);
        expect(Math.hypot(...flightAt(s, k, LANDS[s] + (w.late ? 2 : 0))!.at.map((n, i) => n - CHEST[i]))).toBeLessThanOrEqual(5);
        for (let f = STREAMS[s]; f < LANDS[s] + 8; f++) { const q = flightAt(s, k, f); if (q) expect(q.at[1]).toBeGreaterThanOrEqual(2); if (q && Math.abs(q.at[0] - l.x) < 10) expect(q.at[1]).toBeGreaterThan(30); } // over her head, never across her
      });
    });
    const side = (s: number) => flightAt(s, 0, LANDS[s])!.way[1]; // down onto it, up into it
    expect(side(0)).toBeLessThan(0); expect(side(1)).toBeGreaterThan(0);
  });
  it('hang on her clip: the light on the crystal, the ring where the butt strikes, her sigil round the planted staff', () => {
    const has = (f: number, dots: unknown[], [x, y]: number[]) => { const l = blackwing.leaderAt(f); expect(dots.length).toBeGreaterThan(0); expect(blackwing.draw(f, VIEW, false)).toContainEqual({ layer: 'front', dots, x: l.x + x, y: l.y + y }); };
    for (const f of [SIGIL, 30, STREAMS[0], 38, STREAMS[1], 76, 95, 110, HOLD, 124, 127, SLAMMED]) has(f, crystalAt(f, litAt(f), false), placesAt(clock(f)).crystal);
    expect(placesAt(SLAMMED).butt[1]).toBe(0); // on the floor
    has(SLAMMED, slamAt(0, false), placesAt(SLAMMED).butt);
    expect(blackwing.draw(18, VIEW, false).filter(p => p.layer === 'back').map(p => p.x)).toContain(blackwing.leaderAt(18).x + placesAt(18).butt[0]);
    expect(litAt(END - 1)).toBe(0);
  });
  it('the swarm grows out of the shadow, is pressed into a sphere and is gone with the burst', () => {
    for (const back of both) { expect(swarmAt(SHRED - 1, back, false)).toEqual([]); expect(swarmAt(BURST, back, false)).toEqual([]); }
    expect(shapeAt(SHRED)(1).y).toBeLessThan(40); expect(shapeAt(92)(1).y).toBeGreaterThan(90);
    for (let f = 119; f < BURST; f++) for (let v = 0; v <= 1; v += 0.1) { const q = shapeAt(f)(v), t = blackwing.victimAt(f, false); expect(Math.hypot(Math.abs(q.x - t.x) + q.r, q.y - t.y - CHEST[1])).toBeLessThanOrEqual(radiusAt(f) + 0.5); }
    expect(frames.filter(f => radiusAt(f) > 0).at(-1)).toBe(BURST - 1);
    expect(burnAt(76)).toBe(1); expect(burnAt(50)).toBeLessThan(0.4);
  });
  it('the crows scatter from 131 only, stand still in the hit-stop and are gone at the end', () => {
    const all = (f: number) => [scatterAt(f, true, false), scatterAt(f, false, false)];
    expect(SCATTER).toBeGreaterThanOrEqual(200);
    expect(all(BURST - 1)).toEqual([[], []]);
    expect(all(BURST)[1].length).toBeGreaterThan(400);
    expect(all(BURST + 2)).toEqual(all(BURST)); expect(all(BURST + 3)).not.toEqual(all(BURST));
    expect(all(147)).toEqual([[], []]);
    expect(frames.filter(f => layer(blackwing.draw(f, VIEW, false), 'screen') > 0).every(f => f >= 134 && f <= 140)).toBe(true);
  });
});

describe('the backdrop', () => {
  it('is 256 x 192 in master colours, 40 rows of floor with a lit edge, one flat colour past its upper and lower edge', () => {
    const b = backdrop();
    expect([b.w, b.h, b.px.length]).toEqual([BACK_W, BACK_H, BACK_W * BACK_H]);
    expect(b.h - GROUND_ROW).toBe(40);
    expect(b.px.every(v => v >= 0 && v < MASTER.length)).toBe(true);
    for (const y of [0, BACK_H - 1]) expect(new Set(b.px.slice(y * BACK_W, (y + 1) * BACK_W)).size).toBe(1);
    expect(new Set(b.px.slice(GROUND_ROW * BACK_W, (GROUND_ROW + 1) * BACK_W))).toEqual(new Set([31]));
    expect(backdrop()).toEqual(b);
  });
});
