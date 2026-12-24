import { describe, expect, it } from 'vitest';
import { CALM, CHARGE, COUNT, END, FREEZE, HOLD, IMPACT, SHARDS, SWING, WISPS, countUp, crushAt, glowAt, ringAt, shardAt, shares, slashAt, soulAt, soulGlyphs, wispAt } from './crush';
import { FLIGHT, RELEASE, reachAt } from './arrow';
import { ATTACK_IMPACT } from './keys';
import { COMBO_MOVE } from './painted';
import { CELL } from './plume';

const all = Array.from({ length: END + 1 }, (_, f) => f);

describe('soul crush timeline', () => {
  it('lands every attack clip on the impact frame, the hit-stop included', () => {
    expect([IMPACT, END]).toEqual([48, 90]);
    let clip = 0; // what a sprite's clock shows: it advances on every frame that is not held
    for (let f = SWING; f < IMPACT; f++) if (!crushAt(f).hold) clip++;
    expect(clip).toBe(ATTACK_IMPACT);
    expect(all.filter(f => crushAt(f).hold)).toEqual([0, 1, 2, 3, 4, 5, 44, 45, 46, 47]);
  });
  it('Ylva\'s wing is whole before the hit-stop, her arrow hangs in the air through it and lands with the blow', () => {
    const shown: number[] = []; // the clip frame on screen at each cinematic frame
    for (let f = SWING, clip = 0; f <= IMPACT; f++) shown[f] = crushAt(f).hold ? shown[f - 1] : clip++;
    expect(shown.indexOf(RELEASE)).toBe(HOLD - FLIGHT);
    expect(shown.slice(HOLD, IMPACT + 1)).toEqual([ATTACK_IMPACT - 1, ATTACK_IMPACT - 1, ATTACK_IMPACT - 1, ATTACK_IMPACT - 1, ATTACK_IMPACT]);
    for (const d of [20, 60, 200]) { expect(reachAt(d, shown[IMPACT - 1])).toBeLessThan(d); expect(reachAt(d, shown[IMPACT])).toBe(d); }
    expect(COMBO_MOVE.Ylva.at(-1)!.shot!.wing![shown[HOLD - FLIGHT - 1]]!.grow).toBe(1);
  });
  it.each([false, true])('dim and flash stay within 0..1, whole pixels, two white frames, nothing left at the end (calm: %s)', calm => {
    for (const f of all) {
      const s = crushAt(f, calm);
      for (const v of [s.dark, s.white, s.disc]) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
      for (const v of [s.lift, s.sway!, s.quake]) expect(Number.isInteger(v)).toBe(true);
      expect(Math.abs(s.sway!)).toBeLessThanOrEqual(2); expect(s.quake).toBeLessThanOrEqual(calm ? 1 : 6);
      expect(crushAt(f, calm)).toEqual(s);
    }
    expect(all.filter(f => crushAt(f, calm).white > 0)).toEqual([HOLD, HOLD + 1]);
    expect(crushAt(calm ? CALM : END, calm)).toMatchObject({ dark: 0, white: 0, lift: 0, sway: 0, quake: 0 });
    expect(crushAt(FREEZE, calm).dark > 0.6).toBe(!calm);
  });
  it('the glows come up before the blow and are out by the end', () => {
    for (const i of [0, 1, 6]) { expect(glowAt(0, i)).toBe(0); expect(glowAt(HOLD, i)).toBeGreaterThan(1); expect(glowAt(END, i)).toBe(0); }
  });
  it('the ring only ever tightens and is closed at the hit-stop', () => {
    for (let f = 0; f < HOLD; f++) expect(ringAt(f + 1)).toBeLessThanOrEqual(ringAt(f));
    expect(ringAt(CHARGE)).toBe(22); expect(ringAt(HOLD - 1)).toBe(0);
  });
  it('every wisp leaves its ally, reaches the ring before the charge and the target before the impact', () => {
    for (let m = 0; m < 6; m++) for (let i = 0; i < WISPS; i++) {
      const at = (f: number) => wispAt(m, i, f, -90, 40), fs = all.filter(f => at(f)), first = at(fs[0])!, last = at(fs.at(-1)!)!;
      expect(fs[0]).toBeGreaterThan(FREEZE); expect(fs.at(-1)).toBe(HOLD - 1);
      expect(Math.hypot(first.x + 90, first.y - 40)).toBeLessThan(16); expect(Math.hypot(last.x, last.y)).toBeLessThan(0.01);
      const ring = at(CHARGE)!; expect(Math.hypot(ring.x, ring.y * 2)).toBeCloseTo(22);
      expect(at(HOLD)).toBeNull(); expect(at(20)).toEqual(at(20));
    }
  });
  it('slashes, shards and souls start with the blow and are gone before the end', () => {
    for (let i = 0; i < 6; i++) { expect(slashAt(i, IMPACT - 1)).toEqual([]); expect(slashAt(i, IMPACT + i).length).toBeGreaterThan(10); expect(slashAt(i, IMPACT + i + 1).length).toBeLessThan(130); expect(slashAt(i, 62)).toEqual([]); }
    for (let i = 0; i < SHARDS; i++) { expect(shardAt(i, IMPACT - 1)).toBeNull(); expect(shardAt(i, IMPACT)).not.toBeNull(); expect(shardAt(i, 64)).toBeNull(); }
    for (let i = 0; i < 44; i++) for (const to of [null, { x: 50, y: 120 }]) {
      const fs = all.filter(f => soulAt(i, f, to));
      expect(fs[0]).toBeGreaterThan(IMPACT); expect(fs.at(-1)).toBeLessThan(END);
      if (to) { const p = soulAt(i, fs.at(-1)!, to)!; expect(Math.hypot(p.x - 50, p.y - 120)).toBeLessThan(25); }
    }
  });
});

describe('the damage split', () => {
  it('adds up to the total, by ATK, never negative', () => {
    for (const atk of [[14], [14, 11, 16, 9], [0, 13, 7], [5, 5, 5], [0], [0, 0], [30, 1, 1, 1, 1, 1]]) for (const total of [1, 2, 7, 53, 100, 211]) {
      const p = shares(atk, total);
      expect(p.reduce((a, b) => a + b, 0)).toBe(total);
      p.forEach((v, i) => { expect(Number.isInteger(v) && v >= 0).toBe(true); const sum = atk.reduce((a, b) => a + b, 0); if (sum) expect(Math.abs(v - (total * atk[i]) / sum)).toBeLessThanOrEqual(1); });
    }
    expect(shares([0, 0], 1)).toEqual([1, 0]); // nobody joined: the leader's
  });
  it('counts up to exactly the total', () => {
    for (let k = 0; k < COUNT; k++) expect(countUp(87, k + 1)).toBeGreaterThanOrEqual(countUp(87, k));
    expect([countUp(87, 0), countUp(87, COUNT), countUp(87, 99)]).toEqual([0, 87, 87]);
  });
});

it('soul glyphs: gold and cream pixels, clear of the cell border but for the three solid cells', () => {
  const g = soulGlyphs();
  expect(g).toHaveLength(8);
  g.forEach((im, i) => { for (let p = 0; p < CELL * CELL; p++) if (i > 4) expect(im.px[p]).toBe(im.px[0]); else { expect([-1, 7, 22, 33, 34]).toContain(im.px[p]); if (p < CELL || p % CELL === 0) expect(im.px[p]).toBe(-1); } });
});
