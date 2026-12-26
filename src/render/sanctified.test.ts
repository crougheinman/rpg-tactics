import { describe, expect, it } from 'vitest';
import { shares } from './crush';
import type { StageLayer, StagePiece } from './crush-cine';
import { MASTER } from './pixel';
import { BACK_H, BACK_W, BACK_X, BEAD, FLOOR, GROUND_ROW, HALO, INKS, REST, STAFF_TIP, backdrop, columnAt, coreAt, crestAt, haloAt, pillarAt, pourAt, ribbonAt, ribbonHead, sanctified, sealAt, shineAt, slow, solarAt, spiralAt, veilAt } from './sanctified';
import { BARRAGE, COMMAND, END, GATHER, HITS, LANDS, LEVITATE, PILLAR, RIBBONS, SEAL, SOLAR, TOUCHDOWN, clock } from './sanctified-time';

const frames = Array.from({ length: END }, (_, f) => f), VIEW = { w: 256, h: 160 }, TALL = { w: 240, h: 520 }, both = [false, true];
const layer = (ps: StagePiece[], l: StageLayer) => ps.filter(p => p.layer === l).reduce((n, p) => n + p.dots.length, 0);

describe('the hits', () => {
  it('are twelve, one after the other, and share out any damage exactly', () => {
    expect(sanctified.hits).toBe(HITS);
    expect(HITS).toHaveLength(12);
    HITS.forEach((h, i) => { if (i) expect(h.f).toBeGreaterThan(HITS[i - 1].f); });
    for (let n = 1; n <= 300; n++) {
      const s = shares(HITS.map(h => h.weight), n);
      expect(s.reduce((a, b) => a + b)).toBe(n);
      expect(s.every(v => Number.isInteger(v) && v >= 0)).toBe(true);
    }
  });
  it('are each seen and heard and shake the picture: the ribbons a tremor, the pillar hard, the climax not at all', () => {
    for (const h of HITS) { expect(sanctified.quakeAt(h.f)).toBeGreaterThan(0); expect(['hit', 'chain', 'zap', 'sever']).toContain(sanctified.cues[h.f]); expect(sanctified.victimAt(h.f, false).flash).toBe(true); }
    const all = frames.map(sanctified.quakeAt);
    expect(all.every(q => Number.isInteger(q) && q >= 0)).toBe(true);
    expect(Math.max(...all.slice(0, 95))).toBeLessThanOrEqual(2);
    expect(all.slice(95, PILLAR).every(q => q === 0)).toBe(true);
    for (let f = PILLAR; f <= 136; f++) expect(all[f]).toBeGreaterThanOrEqual(6);
  });
  it('have the sounds of the plan', () => {
    for (const f of RIBBONS) expect(sanctified.cues[f]).toBe('zap');
    expect([0, 13, 31, LEVITATE, COMMAND, PILLAR].map(f => sanctified.cues[f])).toEqual(['charge', 'swing', 'swing', 'charge', 'swing', 'sever']);
    for (const f of Object.keys(sanctified.cues)) expect(+f < END).toBe(true);
  });
});

describe('the clock', () => {
  it('never goes back and is never ahead', () => frames.forEach(f => { expect(sanctified.clock(f)).toBeLessThanOrEqual(f); if (f) expect(clock(f)).toBeGreaterThanOrEqual(clock(f - 1)); }));
  it('the slow motion runs at a third of the speed, joins up on both sides and never shows a frame twice', () => {
    expect([slow(108), slow(109), slow(112), slow(122) - slow(119)].map(v => +v.toFixed(6))).toEqual([108, 109, 110, 1]);
    for (let f = 1; f < END; f++) expect(slow(f)).toBeGreaterThan(slow(f - 1));
    for (let f = SOLAR + 1; f < COMMAND; f++) expect(solarAt(f, false)).not.toEqual(solarAt(f - 1, false));
  });
});

describe('the actors', () => {
  it('stand on whole pixels and never jump', () => {
    for (const slain of both) frames.forEach(f => {
      const l = sanctified.leaderAt(f), v = sanctified.victimAt(f, slain);
      for (const n of [l.x, l.y, v.x, v.y, v.frame, ...crestAt(f)]) expect(Number.isInteger(n)).toBe(true);
      expect(l.seen && l.dir === 1).toBe(true);
      expect(l.y).toBeGreaterThanOrEqual(0); expect(v.y).toBeGreaterThanOrEqual(0); expect(v.y).toBeLessThanOrEqual(30);
      expect(v.frame).toBeGreaterThanOrEqual(0); expect(v.frame).toBeLessThan(180);
      if (!f) return;
      const k = sanctified.leaderAt(f - 1), u = sanctified.victimAt(f - 1, slain);
      expect(Math.hypot(v.x - u.x, v.y - u.y)).toBeLessThanOrEqual(40);
      expect(Math.hypot(l.x - k.x, l.y - k.y)).toBeLessThanOrEqual(3);
      expect(Math.hypot(crestAt(f)[0] - crestAt(f - 1)[0], crestAt(f)[1] - crestAt(f - 1)[1])).toBeLessThanOrEqual(9);
    });
  });
  it('Hild is off the ground from 96 until she touches down, the target only in the pillar', () => {
    const y = frames.map(f => sanctified.leaderAt(f).y);
    for (const f of frames) if (f <= LEVITATE || f >= 143) expect(y[f]).toBe(0);
    for (let f = 101; f < TOUCHDOWN; f++) { expect(y[f]).toBeGreaterThan(5); expect(y[f]).toBeLessThanOrEqual(10); }
    expect([0, 60, 149].map(f => sanctified.leaderAt(f).x)).toEqual([-66, -62, -62]);
    expect(frames.filter(f => sanctified.victimAt(f, false).y > 0).every(f => f >= PILLAR && f < 142)).toBe(true);
    expect(sanctified.victimAt(136, false).y).toBe(30);
    expect([crestAt(128), crestAt(149)]).toEqual([STAFF_TIP, REST]);
  });
  it('the target ends on its knees, or lying if it was slain', () => {
    expect(sanctified.victimAt(END - 1, false).frame).toBe(4 * 30 + 14);
    expect(sanctified.victimAt(143, true).frame).toBeGreaterThanOrEqual(4 * 30 + 22);
    expect(sanctified.victimAt(END - 1, true).frame).toBeGreaterThanOrEqual(5 * 30);
    for (let f = 0; f < TOUCHDOWN; f++) expect(sanctified.victimAt(f, true)).toEqual(sanctified.victimAt(f, false));
  });
  it('are both in the picture on every hit, heads and all', () => {
    for (const { f } of HITS) {
      const s = sanctified.shotAt(f), l = sanctified.leaderAt(f), v = sanctified.victimAt(f, false);
      for (const { x, y } of [l, v]) { expect(Math.abs(x - s.x) + 8).toBeLessThanOrEqual(s.w / 2); expect(y).toBeGreaterThanOrEqual(s.y - s.h / 2); expect(y + 28).toBeLessThanOrEqual(s.y + s.h / 2); }
    }
  });
});

describe('the camera and the flashes', () => {
  it('stands on whole pixels and leaps only on its cuts', () => {
    expect(sanctified.cuts).toEqual([BARRAGE, 76, GATHER, SOLAR]);
    frames.forEach(f => {
      const s = sanctified.shotAt(f), r = sanctified.shotAt(Math.max(0, f - 1));
      for (const n of [s.x, s.y, s.w, s.h]) expect(Number.isInteger(n)).toBe(true);
      if (!sanctified.cuts.includes(f)) expect(Math.hypot(s.x - r.x, s.y - r.y)).toBeLessThanOrEqual(12);
    });
  });
  it('is white on two frames only, and dark at both ends', () => {
    expect(frames.filter(f => veilAt(f).white > 0)).toEqual([PILLAR, PILLAR + 1]);
    expect(veilAt(PILLAR).white).toBe(0.85);
    expect(frames.filter(f => veilAt(f).black > 0)).toEqual([0, 1, 147, 148, 149]);
    expect(veilAt(END - 1).black).toBe(1);
  });
  it('has its words and banner inside the timeline, and no eyes', () => {
    expect(sanctified.captions).toEqual([{ f: 0, to: 31, text: 'May the sacred light cleanse your soul...' }, { f: 109, to: 129, text: 'Finishing Strike! Sanctified Verdict!' }]);
    expect(sanctified.banner).toEqual({ f: 109, to: 129 });
    expect(sanctified.eyes).toBeNull();
    expect([sanctified.title, sanctified.end]).toEqual(['SANCTIFIED VERDICT', 150]);
  });
});

describe('the effects', () => {
  it('are whole pixels in their own colours, the same every time, nothing outside the timeline', () => {
    for (const bead of both) for (const f of [-1, ...frames, END, END + 9]) {
      const now = sanctified.draw(f, VIEW, bead);
      if (f < 0 || f >= END) { expect(now).toEqual([]); continue; }
      expect(now).toEqual(sanctified.draw(f, VIEW, bead));
      for (const p of now) { if (![p.x, p.y].every(Number.isInteger) || !p.dots.length) throw new Error(`${f} ${p.layer}`); for (const d of p.dots) if (![d.x, d.y, d.w].every(Number.isInteger) || d.w < 1 || !INKS[d.ink] || !(d.a > 0 && d.a <= 1)) throw new Error(f + p.layer + JSON.stringify(d)); }
    }
  }, 60_000);
  it('are gold or, with the Bead, violet-black, never both', () => {
    for (const f of frames) for (const bead of both) for (const p of sanctified.draw(f, VIEW, bead)) if (p.dots.some(d => d.ink >= BEAD !== bead)) throw new Error(`${f} ${bead}`);
  });
  it('fit into a mesh, whatever the screen', () => {
    const most = { back: 0, mid: 0, front: 0, screen: 0 };
    for (const view of [TALL, VIEW, { w: 80, h: 56 }]) for (const bead of both) for (const f of frames) { const ps = sanctified.draw(f, view, bead); for (const l of Object.keys(most) as StageLayer[]) most[l] = Math.max(most[l], layer(ps, l)); }
    expect(most.back).toBeLessThan(600);
    expect(most.mid).toBeLessThan(1500);
    expect(most.front).toBeLessThan(2700); // the mesh of a layer holds 4000
    expect(most.screen).toBe(0);
  }, 60_000);
  it('the seals snap in, the lower one first, a little too big and back', () => {
    expect([46, 47, 49, 51, 128, 129].map(sealAt).map(v => v > 1 ? 2 : v === 1 ? 1 : v > 0 ? 0.5 : 0)).toEqual([0, 0.5, 2, 1, 1, 0]);
    expect(frames.find(f => sealAt(f) > 0)).toBe(SEAL);
    expect(frames.find(f => haloAt(f) > 0)).toBe(52);
    expect([54, 60, 122].map(haloAt)).toEqual([1.22, 1, 1.45]);
  });
  it('each ribbon leaves the rim of the halo and is through the target, in the seal, exactly as it lands', () => {
    RIBBONS.forEach((from, i) => {
      const [x0, y0] = ribbonHead(i, from), [x1, y1] = ribbonHead(i, LANDS[i]);
      expect(Math.hypot((x0 - HALO[0]) / 27, (y0 - HALO[1]) / 9)).toBeLessThanOrEqual(1.05);
      expect(y1).toBe(FLOOR[1]);
      for (let f = from; f < LANDS[i]; f++) { expect(ribbonHead(i, f)[1]).toBeGreaterThanOrEqual(28); expect(Math.min(...ribbonAt(i, f, false).map(d => d.y))).toBeGreaterThan(20); } // still over its head
      const v = sanctified.victimAt(LANDS[i], false), chest = ribbonAt(i, LANDS[i], false).filter(d => d.y === 13);
      expect(Math.abs(x1 - v.x)).toBeLessThanOrEqual(8);
      expect(Math.min(...chest.map(d => d.x)) - v.x).toBeLessThanOrEqual(8); expect(Math.max(...chest.map(d => d.x + d.w)) - v.x).toBeGreaterThanOrEqual(-8);
      expect(Math.min(...ribbonAt(i, LANDS[i], false).map(d => d.y))).toBe(FLOOR[1]);
      expect(ribbonAt(i, from - 1, false)).toEqual([]); expect(ribbonAt(i, LANDS[i] + 5, false)).toEqual([]);
      expect(shineAt(from)).toBeGreaterThan(shineAt(from - 1)); // her wrist pulses with it
    });
  });
  it('the strands run together in the middle of the halo', () => {
    const far = (f: number) => { const ds = spiralAt(f, false); return Math.max(...ds.map(d => Math.hypot(d.x - HALO[0], d.y - HALO[1]))); };
    expect(spiralAt(GATHER - 1, false)).toEqual([]);
    expect(far(90)).toBeGreaterThan(80);
    expect(far(95)).toBeLessThan(40);
    expect(spiralAt(100, false)).toEqual([]);
  });
  it('the core swells all through the slow motion and is gone into the pillar, which stands only from 129', () => {
    expect(coreAt(92)).toBe(0);
    for (let f = SOLAR + 4; f < COMMAND; f++) expect(coreAt(f)).toBeGreaterThan(coreAt(f - 4));
    expect(coreAt(122)).toBeGreaterThan(22);
    expect(coreAt(PILLAR)).toBe(0);
    expect(frames.filter(f => pillarAt(f) > 0)).toEqual(Array.from({ length: 16 }, (_, i) => PILLAR + i));
    for (const f of frames) if (f < PILLAR) expect(columnAt(f, 200, false)).toEqual([]);
    for (const f of [129, 132, 134, 136]) expect(pillarAt(f)).toBeGreaterThanOrEqual(27);
  });
  it('the pillar and the light from her staff run out of the top of any screen, without a gap', () => {
    for (const view of [VIEW, TALL]) for (const f of [129, 133, 137]) {
      const top = sanctified.shotAt(f).y + view.h / 2 + sanctified.quakeAt(f), rows = new Set(sanctified.draw(f, view, false).filter(p => p.layer === 'front' && p.x === 0 && p.y === 0).flatMap(p => p.dots).filter(d => d.w > 20).map(d => d.y));
      for (let y = 0; y < top; y++) if (!rows.has(y)) throw new Error(`${f} ${y}`);
    }
    expect(Math.max(...pourAt(106, 300, false).map(d => d.y))).toBe(300);
    expect(pourAt(95, 300, false)).toEqual([]); expect(pourAt(126, 300, false)).toEqual([]);
  });
});

describe('the backdrop', () => {
  it('is 256 x 192 in master colours with 40 rows of floor, a lit edge, one flat colour past its upper and lower edge, a window behind the target', () => {
    const b = backdrop(), at = (x: number, row: number) => b.px[row * b.w + x];
    expect([b.w, b.h, b.px.length, b.h - GROUND_ROW]).toEqual([BACK_W, BACK_H, BACK_W * BACK_H, 40]);
    expect(b.px.every(v => v >= 0 && v < MASTER.length)).toBe(true);
    for (const y of [0, BACK_H - 1]) expect(new Set(b.px.slice(y * BACK_W, (y + 1) * BACK_W)).size).toBe(1);
    expect(new Set(b.px.slice(GROUND_ROW * BACK_W, (GROUND_ROW + 1) * BACK_W))).toEqual(new Set([5]));
    expect([17, 20, 16]).toContain(at(BACK_X + 8, GROUND_ROW - 1 - 32));
    expect(backdrop()).toEqual(b);
  });
});
