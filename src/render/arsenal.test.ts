import { describe, expect, it } from 'vitest';
import { CRATER, END, HIGH, HITS, HOLD, RUSH, STOPS, SUNDER, SWAP3, SWAPS, clock, weaponAt } from './arsenal-time';
import { ARCS, BACK_H, BACK_W, BEAD, CHEST, CROSS, GROUND_ROW, INKS, RAMMED, STRUCK, armsAt, arsenal, backdrop, craterAt, flameAt, ringsAt, slow, sunderAt, surgeAt, swapAt } from './arsenal';
import { countUp, shares } from './crush';
import type { StageLayer, StagePiece } from './crush-cine';
import { shotScale } from './fit';
import { placesAt } from './painted/bersi-crush';
import { MASTER } from './pixel';

const frames = Array.from({ length: END }, (_, f) => f), VIEW = { w: 214, h: 134 }, TINY = { w: 240, h: 520 }, both = [false, true];
const layer = (ps: StagePiece[], l: StageLayer) => ps.filter(p => p.layer === l).reduce((n, p) => n + p.dots.length, 0);

describe('the hits', () => {
  it('are fourteen, one after the other, and share out any damage exactly', () => {
    expect(arsenal.hits).toBe(HITS);
    expect(HITS).toHaveLength(14);
    HITS.forEach((h, i) => { if (i) expect(h.f).toBeGreaterThan(HITS[i - 1].f); });
    for (let n = 1; n <= 300; n++) {
      const s = shares(HITS.map(h => h.weight), n);
      expect(s.reduce((a, b) => a + b)).toBe(n);
      expect(s.every(v => Number.isInteger(v) && v >= 0)).toBe(true);
    }
    expect(countUp(300, 99)).toBe(300);
  });
  it('are each seen and heard, and shake the picture; the last the hardest, a jitter all through the flurry, still in the hold', () => {
    for (const h of HITS) { expect(arsenal.quakeAt(h.f)).toBeGreaterThan(0); expect(['hit', 'chain', 'sever']).toContain(arsenal.cues[h.f]); expect(arsenal.victimAt(h.f, false).flash).toBe(true); }
    const all = frames.map(arsenal.quakeAt);
    expect(all.every(q => Number.isInteger(q) && q >= 0)).toBe(true);
    expect(all.indexOf(Math.max(...all))).toBe(CRATER);
    for (let f = CRATER; f <= 133; f++) expect(all[f]).toBeGreaterThanOrEqual(5);
    for (const h of HITS) if (!h.heavy) expect(all[h.f]).toBeLessThan(all[13]);
    expect(all.slice(RUSH, SWAP3).every(q => q > 0)).toBe(true);
    expect(all.slice(HOLD, SUNDER).every(q => q === 0)).toBe(true);
    expect(all.at(-1)).toBe(0);
  });
});

describe('the clock', () => {
  it('never goes back, is never ahead, and holds exactly where it should', () => {
    expect(arsenal.clock).toBe(clock);
    frames.forEach(f => { expect(clock(f)).toBeLessThanOrEqual(f); if (f) expect(clock(f)).toBeGreaterThanOrEqual(clock(f - 1)); });
    expect(frames.filter(f => clock(f) < f)).toEqual(STOPS.flatMap(([s, n]) => Array.from({ length: n - 1 }, (_, i) => s + 1 + i)));
    for (const [s, n] of STOPS) for (let i = 0; i < n; i++) { expect(clock(s + i)).toBe(s); expect(arsenal.leaderAt(s + i)).toEqual(arsenal.leaderAt(s)); expect(arsenal.victimAt(s + i, true)).toEqual(arsenal.victimAt(s, true)); }
  });
  it('the hold runs at a third of the speed, joins up on both sides and repeats no picture', () => {
    expect([slow(106), slow(107), slow(110), slow(118) - slow(115)]).toEqual([106, 107, 108, 1]);
    for (let f = 1; f < END; f++) expect(slow(f)).toBeGreaterThan(slow(f - 1));
    for (let f = HOLD + 1; f < SUNDER; f++) for (const at of [flameAt, surgeAt, (g: number, b: boolean) => ringsAt(g, b, -1)]) expect(at(f, false)).not.toEqual(at(f - 1, false));
  });
});

describe('the actors', () => {
  it('stand on whole pixels and make no leap over 40 px', () => {
    for (const slain of both) frames.forEach(f => {
      const l = arsenal.leaderAt(f), v = arsenal.victimAt(f, slain);
      for (const n of [l.x, l.y, v.x, v.y, v.frame]) expect(Number.isInteger(n)).toBe(true);
      expect(v.y).toBeGreaterThanOrEqual(0); expect(v.frame).toBeGreaterThanOrEqual(0); expect(v.frame).toBeLessThan(180);
      if (!f) return;
      const k = arsenal.leaderAt(f - 1), u = arsenal.victimAt(f - 1, slain);
      expect(Math.hypot(v.x - u.x, v.y - u.y)).toBeLessThanOrEqual(40);
      expect(Math.abs(l.x - k.x)).toBeLessThanOrEqual(40);
    });
  });
  it('Bersi keeps to the ground, faces the target and is always seen: the charge, the step back, the rush, the guard, the last step', () => {
    for (const f of frames) { const l = arsenal.leaderAt(f); expect([l.y, l.dir, l.seen]).toEqual([0, 1, true]); }
    expect([0, 8, 13, 26, 38, 47, 67, 97, 118, 126, 149].map(f => arsenal.leaderAt(f).x)).toEqual([-62, -65, -24, -17, -32, -24, -19, -30, -30, -19, -30]);
    for (const f of HITS.map(h => h.f)) expect(arsenal.victimAt(f, false).x - arsenal.leaderAt(f).x).toBeGreaterThanOrEqual(16); // never inside the target
  });
  it('the target is thrown back by the axe, popped up by the uppercuts, on its knees before the raised sword, and ends kneeling, or lying if it was slain', () => {
    const at = (f: number) => arsenal.victimAt(f, false), top = (a: number, b: number) => Math.max(...frames.slice(a, b).map(f => at(f).y));
    for (let f = 0; f < 51; f++) { expect(at(f).y).toBe(0); expect(Math.abs(at(f).x)).toBeLessThanOrEqual(8); }
    expect(top(51, 60)).toBeGreaterThan(3); expect(top(51, 60)).toBeLessThan(9);
    expect(top(85, 97)).toBe(40);
    for (let f = 91; f < HIGH; f++) expect(at(f).y).toBeGreaterThan(30); // it hangs
    for (let f = 101; f <= 128; f++) { expect(at(f).y).toBe(0); expect(at(f).frame).toBeGreaterThanOrEqual(4 * 30 + 14); }
    expect(at(END - 1)).toEqual({ x: 12, y: 0, frame: 4 * 30 + 14, flash: false });
    expect(arsenal.victimAt(141, true).frame).toBeGreaterThanOrEqual(4 * 30 + 24);
    expect(arsenal.victimAt(END - 1, true).frame).toBeGreaterThanOrEqual(5 * 30);
    expect(arsenal.victimAt(3, true)).toEqual(arsenal.victimAt(3, false));
  });
  it('are both in the picture on every hit and all the while the target is in the air, heads and all', () => {
    for (const f of [...HITS.map(h => h.f), ...frames.filter(f => arsenal.victimAt(f, false).y > 0)]) {
      const s = arsenal.shotAt(f), l = arsenal.leaderAt(f), v = arsenal.victimAt(f, false);
      for (const { x, y } of [l, v]) { expect(Math.abs(x - s.x) + 8).toBeLessThanOrEqual(s.w / 2); expect(y).toBeGreaterThanOrEqual(s.y - s.h / 2); expect(y + 28).toBeLessThanOrEqual(s.y + s.h / 2); }
    }
  });
});

describe('the camera and the flashes', () => {
  it('stands on whole pixels and moves by leaps only on its cuts', () => {
    expect(arsenal.cuts).toEqual([HIGH, SUNDER]);
    frames.forEach(f => {
      const s = arsenal.shotAt(f), r = arsenal.shotAt(Math.max(0, f - 1));
      for (const n of [s.x, s.y, s.w, s.h]) expect(Number.isInteger(n)).toBe(true);
      if (!arsenal.cuts.includes(f)) expect(Math.hypot(s.x - r.x, s.y - r.y)).toBeLessThanOrEqual(24);
    });
  });
  it('is white on two frames only, and dark at both ends', () => {
    expect(frames.filter(f => arsenal.veilAt(f).white > 0)).toEqual([126, 127]);
    expect(arsenal.veilAt(126).white).toBe(0.85);
    expect(frames.filter(f => arsenal.veilAt(f).black > 0)).toEqual([0, 1, 147, 148, 149]);
    expect(arsenal.veilAt(END - 1).black).toBe(1);
  });
  it('has its words, banner and eyes inside the timeline, one sound on a frame that calls for it', () => {
    expect(arsenal.captions).toEqual([{ f: 0, to: 32, text: 'Steel answers all!' }, { f: 97, to: 126, text: 'Finishing Strike! Arsenal of War!' }]);
    expect(arsenal.banner).toEqual({ f: 107, to: 126 });
    for (const c of [...arsenal.captions, arsenal.banner, arsenal.eyes!]) expect(0 <= c.f && c.f < c.to && c.to <= END).toBe(true);
    for (const f of Object.keys(arsenal.cues)) expect(+f < END).toBe(true);
    for (const f of SWAPS) expect(arsenal.cues[f]).toBe('zap');
    expect([0, HIGH, SUNDER, CRATER].map(f => arsenal.cues[f])).toEqual(['charge', 'charge', 'swing', 'sever']);
  });
  it('the band of his eyes goes over his head and the raised sword, on any screen', () => {
    const { f: a, to: b } = arsenal.eyes!;
    for (const [w, h, dpr] of [[1280, 800, 1], [1920, 1080, 1], [1366, 768, 1], [1024, 768, 1], [667, 375, 1], [667, 375, 2], [844, 390, 3], [375, 812, 1], [375, 812, 3], [768, 1024, 1]]) for (let f = a; f < b + 6; f++) { // 6: it slides out
      const s = arsenal.shotAt(f), n = shotScale(w, h, dpr, s.w, s.h), high = (h * dpr) / n, low = s.y + high / 2 - high * (w > h ? 0.54 : 0.31); // #eyes in index.html: top 30% (upright: 7%), 24vh tall
      expect(low).toBeGreaterThan(placesAt(f).tip[1] + 2);
    }
  });
});

describe('the effects', () => {
  it('are whole pixels in their own colours, the same every time, nothing outside the timeline', () => {
    for (const bead of both) for (const f of [-1, ...frames, END, END + 9]) {
      const now = arsenal.draw(f, VIEW, bead);
      if (f < 0 || f >= END) { expect(now).toEqual([]); continue; }
      if (JSON.stringify(now) !== JSON.stringify(arsenal.draw(f, VIEW, bead))) throw new Error(`${f} differs`);
      for (const p of now) { if (![p.x, p.y].every(Number.isInteger) || !p.dots.length) throw new Error(`${f} ${p.layer}`); for (const d of p.dots) if (![d.x, d.y, d.w].every(Number.isInteger) || d.w < 1 || !INKS[d.ink] || !(d.a > 0 && d.a <= 1)) throw new Error(f + JSON.stringify(d)); }
    }
    expect(arsenal.draw(0, VIEW, false)).toEqual([]);
  }, 60_000);
  it('have the Bead\'s violet-black in place of steel and gold, never both', () => {
    for (const bead of both) for (const f of frames) for (const p of arsenal.draw(f, VIEW, bead)) for (const { ink } of p.dots) if (bead ? ink < BEAD : ink >= BEAD && ink < 2 * BEAD) throw new Error(`${f} ${INKS[ink]}`);
  }, 60_000);
  it('fit into a mesh, whatever the screen', () => {
    const most = { back: 0, mid: 0, front: 0, screen: 0 };
    for (const view of [TINY, VIEW, { w: 80, h: 56 }]) for (const bead of both) for (const f of frames) { const ps = arsenal.draw(f, view, bead); for (const l of Object.keys(most) as StageLayer[]) most[l] = Math.max(most[l], layer(ps, l)); }
    expect(most.back).toBeLessThan(600);
    expect(most.mid).toBeLessThan(500);
    expect(most.front).toBeLessThan(2400);
    expect(most.screen).toBe(0);
  }, 60_000);
  it('a flash covers every swap, on the very frame the weapon changes; the last is the quietest', () => {
    expect(frames.filter(f => f && weaponAt(f) !== weaponAt(f - 1))).toEqual(SWAPS);
    const area = (i: number, age: number) => swapAt(i, age, false).reduce((n, d) => n + d.w, 0);
    SWAPS.forEach((s, i) => {
      expect(swapAt(i, -1, false)).toEqual([]);
      expect(swapAt(i, 0, false).some(d => INKS[d.ink] === '#ffffff')).toBe(true);
      expect(swapAt(i, 12, false)).toEqual([]);
      const has = (f: number) => arsenal.draw(f, VIEW, false).some(p => p.x === arsenal.leaderAt(f).x && JSON.stringify(p.dots) === JSON.stringify(swapAt(i, f - s, false)));
      expect([s - 1, s, s + 1].map(has)).toEqual([false, true, true]);
    });
    for (let i = 0; i < 3; i++) expect(area(3, 0)).toBeLessThan(area(i, 0));
  });
  it('are hung on the clip: the blows, the swaps and the crater are where its weapons are', () => {
    const at = (f: number, [x, y]: [number, number]) => [arsenal.leaderAt(f).x + x, y];
    expect(STRUCK).toBe(at(CRATER, placesAt(CRATER).tip)[0]);
    expect(RAMMED).toEqual(at(13, [placesAt(13).shield![0] + 3, placesAt(13).shield![1] + 1]));
    expect(CROSS[0]).toBe(Math.round((at(78, placesAt(78).tip)[0] + at(78, placesAt(78).tipL)[0]) / 2));
    [26, 47, 51, 67, 72, 85, 87, 124].forEach((f, i) => { // the end of the weapon is inside its arc, near its edge
      const a = ARCS[i], [x, y] = at(f, i === 4 || i === 6 ? placesAt(f).tipL : placesAt(f).tip), dx = x - a.at[0], dy = y - a.at[1], c = Math.cos(a.tilt), s = Math.sin(a.tilt), rho = Math.hypot((dx * c + dy * s) / a.rx, (dy * c - dx * s) / a.ry);
      expect(rho).toBeLessThan(1); expect(rho).toBeGreaterThan(0.4);
    });
    expect(SWAPS.map(f => [armsAt(f - 1).length, armsAt(f).length])).toEqual([[2, 1], [1, 2], [2, 1], [1, 2]]);
    for (const { f } of HITS) if (f !== 72 && f !== 87 && f !== 122) { const v = arsenal.victimAt(f, false), p = placesAt(f), ends = [p.tip, p.tipL, ...(p.shield ? [p.shield] : [])].map(q => at(f, q)[0]); expect(Math.min(...ends.map(x => Math.abs(x - v.x - CHEST[0])))).toBeLessThanOrEqual(9); } // they reach the body
  });
  it('every arc is there on its hit', () => {
    [[26], [47], [51], [67], [72], [85], [87], [122, 124]].forEach((hits, i) => { for (const f of hits) { expect(clock(f)).toBeGreaterThanOrEqual(ARCS[i].f); expect(clock(f)).toBeLessThan(ARCS[i].f + ARCS[i].life); } });
  });
  it('the blade burns and rings run from his boots in the hold only', () => {
    expect(frames.filter(f => ringsAt(f, false, -1).length)).toEqual(frames.slice(HOLD, SUNDER));
    for (const at of [flameAt, surgeAt]) { expect(at(102, false)).toEqual([]); expect(at(112, false).length).toBeGreaterThan(50); expect(at(SUNDER, false)).toEqual([]); }
  });
  it('the crescent and the crater are there from 126 on, not a frame before; the crater stays, on the floor', () => {
    expect(craterAt(CRATER - 1, false)).toEqual([]);
    for (let f = CRATER; f < END; f++) expect(craterAt(f, false).length).toBeGreaterThan(50);
    for (const d of craterAt(130, false)) { expect(d.y).toBeLessThanOrEqual(8); expect(d.y).toBeGreaterThanOrEqual(-24); }
    expect(sunderAt(-1, false)).toEqual([]);
    const tops = sunderAt(0, false).map(d => d.y);
    expect(Math.max(...tops)).toBeGreaterThan(70); expect(Math.min(...tops)).toBeLessThan(0); // out of the sky, into the earth
    expect(sunderAt(133 - CRATER, false).length).toBeGreaterThan(0); expect(sunderAt(SUNDER, false)).toEqual([]);
  });
});

describe('the backdrop', () => {
  it('is 256 x 192 in master colours with 40 rows of floor, one flat colour past its upper and lower edge, a lit edge at the floor', () => {
    const b = backdrop();
    expect([b.w, b.h, b.px.length]).toEqual([BACK_W, BACK_H, BACK_W * BACK_H]);
    expect(BACK_H - GROUND_ROW).toBe(40);
    expect(b.px.every(v => v >= 0 && v < MASTER.length)).toBe(true);
    for (const y of [0, BACK_H - 1]) expect(new Set(b.px.slice(y * BACK_W, (y + 1) * BACK_W)).size).toBe(1);
    expect(new Set(b.px.slice(GROUND_ROW * BACK_W, (GROUND_ROW + 1) * BACK_W))).toEqual(new Set([21]));
    expect(backdrop()).toEqual(b);
  });
});
