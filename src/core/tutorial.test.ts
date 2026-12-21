import { describe, expect, it } from 'vitest';
import { GAUGE_MAX, alive, createTraining, outcome } from './game';
import { BATTLE_PAGES, LESSONS, Training, markTrainingDone, pick, trainingDone } from './tutorial';

describe('training stage', () => {
  const s = createTraining();
  it('has the four heroes, three weak foes, a raised tile beside the first foe and a wounded mage', () => {
    expect(s.units.filter(u => u.team === 'ally').map(u => u.name)).toEqual(['Wylfred', 'Ylva', 'Orm', 'Hild']);
    expect(s.units.filter(u => u.team === 'enemy')).toHaveLength(3);
    const foe = s.units.find(u => u.id === 'e0')!, g = s.grid;
    expect(g.height[foe.y * g.w + foe.x - 1]).toBeGreaterThan(g.height[foe.y * g.w + foe.x]);
    const orm = s.units.find(u => u.name === 'Orm')!;
    expect(orm.hp).toBeLessThan(orm.maxHp);
    expect(outcome(s)).toBeNull();
    expect(s.units.every(alive)).toBe(true);
  });
  it('lets Wylfred reach the foe in one move and Orm reach it too (the first lesson must be doable)', () => {
    // walk distance on the hand-made map: heroes start at most move+range away from foe A
    const foe = s.units.find(u => u.id === 'e0')!;
    for (const [name, reach] of [['Wylfred', 4 + 1], ['Orm', 3 + 2]] as const) {
      const u = s.units.find(x => x.name === name)!;
      expect(Math.abs(u.x - foe.x) + Math.abs(u.y - foe.y)).toBeLessThanOrEqual(reach);
    }
  });
});

describe('training lessons', () => {
  it('advance only on their own event, in order', () => {
    const t = new Training(createTraining());
    expect(t.event('select')).toBe(false); // not the current lesson
    expect(t.current!.id).toBe('inspect');
    for (const e of ['inspect', 'select', 'move', 'battle'] as const) expect(t.event(e)).toBe(true);
    expect(t.current!.id).toBe('debrief');
    expect(t.event('next')).toBe(true);
    expect(t.current!.id).toBe('heal');
  });
  it('fills the Soul Crush bar when that lesson starts, and Next never skips the last lesson', () => {
    const s = createTraining(), t = new Training(s);
    expect(s.gauge).toBe(0);
    while (t.current!.id !== 'crush') t.next();
    expect(s.gauge).toBe(GAUGE_MAX);
    for (let i = 0; i < 20; i++) t.next();
    expect(t.current!.id).toBe(LESSONS.at(-1)!.id);
    expect(t.event('next')).toBe(false);
  });
  it('every lesson text resolves its [pc|touch] alternatives for both input styles', () => {
    for (const x of [...LESSONS.map(l => l.text), ...BATTLE_PAGES]) for (const touch of [false, true]) expect(pick(x, touch)).not.toMatch(/[[\]|]/);
    expect(pick('[Click|Tap] it', false)).toBe('Click it');
    expect(pick('[Click|Tap] it', true)).toBe('Tap it');
  });
  it('remembers that training was done', () => {
    const m = new Map<string, string>(), st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(trainingDone(st)).toBe(false);
    markTrainingDone(st);
    expect(trainingDone(st)).toBe(true);
  });
});
