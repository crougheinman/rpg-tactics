import { describe, expect, it } from 'vitest';
import { COMBO_MOVE, PAINTED_SPECS } from '../render/painted';
import { ATTACK_IMPACT } from '../render/keys';
import { CAST, IMPACTS } from '../render/spell';
import { ATTACK, Attacks, blowOf, gaugeOf, pipsFor } from './combo';
import { CLASSES, newCampaign } from './game';

/** Presses at the given times of one phase; the move each one plays, null = refused. */
const play = (a: Attacks, id: string, times: number[]) => times.map(t => (a.wait(id, t) ? null : a.take(id, t)));

describe('attack speed and combo', () => {
  it('plays Wylfred\'s four moves in turn, then the first again', () => {
    expect(play(new Attacks(), 'wylfred', [0, 1, 2, 3, 4, 5])).toEqual([0, 1, 2, 3, 0, 1]);
  });
  it('plays Ylva\'s three shots in turn, one a second', () => {
    expect(ATTACK.ylva).toEqual({ lock: 1, moves: 3 });
    expect(play(new Attacks(), 'ylva', [0, 0.99, 1, 2, 3, 4, 4.5])).toEqual([0, null, 1, 2, 0, 1, null]);
  });
  it('locks Wylfred for 0.8 s: a press inside it is refused and costs no move', () => {
    const a = new Attacks();
    expect(ATTACK.wylfred.lock).toBe(0.8);
    expect(play(a, 'wylfred', [0.3, 0.8, 1.09, 1.1])).toEqual([0, null, null, 1]);
    expect(a.wait('wylfred', 1.3)).toBeCloseTo(0.75);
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
  it('Orm has the one press of a mage; the lock is as long as his cast, and all four parts of it land before', () => {
    expect(ATTACK.orm).toEqual({ lock: 1.2, moves: 1, hits: 4 });
    expect(pipsFor('orm', 9)).toBe(CLASSES[newCampaign().roster.find(r => r.id === 'orm')!.cls].pips);
    expect(play(new Attacks(), 'orm', [0, 0.5, 1.19, 1.2])).toEqual([0, null, null, 0]);
    expect(ATTACK.orm.lock * 30).toBe(CAST);
    expect(IMPACTS).toHaveLength(ATTACK.orm.hits!);
    expect(IMPACTS[3] / 30).toBeLessThan(ATTACK.orm.lock);
  });
  it('never locks a character without an entry, and gives it the one attack', () => {
    expect(play(new Attacks(), 'hild', [0, 0, 0.01, 0.02])).toEqual([0, 0, 0, 0]);
  });
  it('leaves priests as they are: Hild\'s mending is a cast for the field, no attack, so her presses are plain and whole', () => {
    for (const r of newCampaign().roster.filter(r => r.cls === 'priest')) expect(ATTACK[r.id]).toBeUndefined();
    expect([ATTACK.hild, pipsFor('hild', CLASSES.priest.pips), pipsFor('hild', 7), blowOf('hild')]).toEqual([undefined, CLASSES.priest.pips, 7, 1]);
    expect(COMBO_MOVE.Hild.every(m => m.cast)).toBe(true); // which a Soul Crush never picks
  });
  it('gives a character with an entry one press per move and everyone else the pips of the class', () => {
    expect(newCampaign().roster.map(r => pipsFor(r.id, CLASSES[r.cls].pips))).toEqual([4, 3, 1, 1]);
    expect(newCampaign().roster.map(r => blowOf(r.id))).toEqual([0.6, 1, 1, 1]);
    expect(newCampaign().roster.map(r => gaugeOf(r.id, 20))).toEqual([10, 20, 20, 20]);
  });
  it('lets no press come before the blow of the move it cuts short', () => {
    for (const { lock } of Object.values(ATTACK)) expect(lock * 30).toBeGreaterThan(ATTACK_IMPACT + 1);
  });
  it('keeps one character\'s lock and combo apart from another\'s', () => {
    const a = new Attacks({ x: { lock: 2, moves: 2 }, y: { lock: 0.5, moves: 3 } });
    expect([a.take('x', 0), a.wait('y', 0), a.take('y', 0), a.wait('x', 1), a.wait('y', 1), a.take('y', 1)]).toEqual([0, 0, 0, 0.5, 0, 1]);
  });
  it('has the leap and the winged shot as last moves, which the Soul Crush plays', () => {
    const last = (id: string, name: string) => COMBO_MOVE[name][ATTACK[id].moves - 1];
    expect(Math.max(...last('wylfred', 'Wylfred').lift)).toBeGreaterThan(5);
    expect(last('ylva', 'Ylva').shot!.wing).toBeDefined();
    expect([...Object.keys(ATTACK), 'hild']).toEqual(Object.keys(COMBO_MOVE).map(n => n.toLowerCase())); // whoever is missing here strikes with the plain attack; Hild's clip is how she mends, no attack
  });
  it('names real allies and as many moves as are painted', () => {
    for (const [id, { moves }] of Object.entries(ATTACK)) {
      const r = newCampaign().roster.find(u => u.id === id)!;
      expect(PAINTED_SPECS[r.name]!.combo).toHaveLength(moves);
      expect(COMBO_MOVE[r.name]).toHaveLength(moves);
    }
  });
});
