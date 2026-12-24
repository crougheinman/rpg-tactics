import { describe, expect, it } from 'vitest';
import { COMBO_MOVE, PAINTED_SPECS } from '../render/painted';
import { ATTACK, Attacks } from './combo';
import { newCampaign } from './game';

/** Presses at the given times of one phase; the move each one plays, null = refused. */
const play = (a: Attacks, id: string, times: number[]) => times.map(t => (a.wait(id, t) ? null : a.take(id, t)));

describe('attack speed and combo', () => {
  it('plays Wylfred\'s four moves in turn, then the first again', () => {
    expect(play(new Attacks(), 'wylfred', [0, 1, 2, 3, 4, 5])).toEqual([0, 1, 2, 3, 0, 1]);
  });
  it('locks for a second: a press inside it is refused and costs no move', () => {
    const a = new Attacks();
    expect(play(a, 'wylfred', [0.3, 0.8, 1.29, 1.3])).toEqual([0, null, null, 1]);
    expect(a.wait('wylfred', 1.55)).toBeCloseTo(0.75);
    expect(a.wait('wylfred', 9)).toBe(0);
  });
  it('carries the move over to the next phase, but not the lock; a new stage starts at the first move', () => {
    const a = new Attacks();
    play(a, 'wylfred', [5.8]);
    expect(a.next('wylfred')).toBe(1);
    a.unlock(); // the next phase's clock starts at 0
    expect(play(a, 'wylfred', [0, 1])).toEqual([1, 2]);
    expect(new Attacks().next('wylfred')).toBe(0);
  });
  it('never locks a character without an entry, and gives it the one attack', () => {
    expect(play(new Attacks(), 'ylva', [0, 0, 0.01, 0.02])).toEqual([0, 0, 0, 0]);
  });
  it('keeps one character\'s lock and combo apart from another\'s', () => {
    const a = new Attacks({ x: { lock: 2, moves: 2 }, y: { lock: 0.5, moves: 3 } });
    expect([a.take('x', 0), a.wait('y', 0), a.take('y', 0), a.wait('x', 1), a.wait('y', 1), a.take('y', 1)]).toEqual([0, 0, 0, 0.5, 0, 1]);
  });
  it('names real allies and as many moves as are painted', () => {
    for (const [id, { moves }] of Object.entries(ATTACK)) {
      const r = newCampaign().roster.find(u => u.id === id)!;
      expect(PAINTED_SPECS[r.name]!.combo).toHaveLength(moves);
      expect(COMBO_MOVE).toHaveLength(moves); // one character has a combo so far
    }
  });
});
