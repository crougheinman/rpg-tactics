import { describe, expect, it } from 'vitest';
import { SPELLS } from '../render/casts';
import { COMBO_MOVE, PAINTED_SPECS } from '../render/painted';
import { ATTACK_IMPACT } from '../render/keys';
import { ATTACK, Attacks, blowOf, gaugeOf, pipsFor } from './combo';
import { CLASSES, chooseFaction, newCampaign } from './game';

/** Everyone who can stand on the player's side. */
const allies = () => (['a', 'b'] as const).flatMap(f => { const c = newCampaign(); chooseFaction(c, f); return c.roster; });
const ally = (id: string) => allies().find(r => r.id === id)!;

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
  it.each([['orm', 4], ['hild', 1], ['svala', 3]])('%s has the one press of the class, with %i impacts; the lock is as long as the cast, and all of it lands before', (id, hits) => {
    const { name, cls } = ally(id), { impacts, move } = SPELLS[name];
    expect(ATTACK[id]).toEqual({ lock: 1.2, moves: 1, hits });
    expect(pipsFor(id, 9)).toBe(CLASSES[cls].pips);
    expect([blowOf(id), gaugeOf(id, 20)]).toEqual([1, 20]); // one hit for the rules, whole
    expect(play(new Attacks(), id, [0, 0.5, 1.19, 1.2])).toEqual([0, null, null, 0]);
    expect(COMBO_MOVE[name][move].lift).toHaveLength(ATTACK[id].lock * 30);
    expect(impacts).toHaveLength(hits);
    expect(impacts.at(-1)! / 30).toBeLessThan(ATTACK[id].lock);
  });
  it('never locks a character without an entry, and gives it the one attack', () => {
    expect(play(new Attacks(), 'bersi', [0, 0, 0.01, 0.02])).toEqual([0, 0, 0, 0]);
  });
  it('goes by the character, not the class: any other priest or mage has plain, whole presses and no lock', () => {
    for (const cls of ['priest', 'mage'] as const) expect([ATTACK[cls], pipsFor(cls, CLASSES[cls].pips), blowOf(cls), new Attacks().wait(cls, 0)]).toEqual([undefined, CLASSES[cls].pips, 1, 0]);
  });
  it('Hild\'s mending is the clip before her blast, and no press', () => {
    expect([SPELLS.Hild.move, ATTACK.hild.moves, COMBO_MOVE.Hild.length]).toEqual([1, 1, 2]);
    for (const n of Object.keys(SPELLS)) expect(COMBO_MOVE[n].every(m => m.cast)).toBe(true); // which a Soul Crush never picks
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
    expect(Object.keys(ATTACK).sort()).toEqual(Object.keys(COMBO_MOVE).map(n => n.toLowerCase()).sort()); // whoever is missing here strikes with the plain attack
    expect(Object.keys(ATTACK).filter(id => ATTACK[id].hits).sort()).toEqual(Object.keys(SPELLS).map(n => n.toLowerCase()).sort());
  });
  it('names real allies and as many moves as are painted (a caster: the spell is among them)', () => {
    for (const [id, { moves: n, hits }] of Object.entries(ATTACK)) {
      const r = ally(id), moves = hits ? COMBO_MOVE[r.name].length : n;
      expect(PAINTED_SPECS[r.name]!.combo).toHaveLength(moves);
      expect(COMBO_MOVE[r.name]).toHaveLength(moves);
    }
  });
});
