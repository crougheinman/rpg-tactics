import { blowOf, gaugeOf } from './combo';
import { describe, expect, it } from 'vitest';
import { Arena, BattlePhase, CHAIN_WINDOW, DURATION, GAUGE_PER_HIT, chainMult } from './battle';
import {
  AP_BASE, AP_IDLE, ALLY_SPAWN, CLASSES, ENEMY_SPAWN, GAUGE_DECAY, Grid, MAX_AP, POISON_TURNS, SIN_CAP, STAGES, VENOM_AP,
  attackPreview, beginEnemyPhase, chooseFaction, heal, connected, createStage, createTraining, damage, endStage, ending, enemyAct, enemyTurn,
  heightMult, idx, inRange, makeGrid, makeUnit, moveRange, neighbours, newCampaign, pickNearest, quotaMet, regenAp, rng,
  stageGrid, stageSin, startAllyPhase, usePlume, Unit, venomArrow,
} from './game';

const flat = (w = 7, h = 7): Grid => ({ w, h, height: Array(w * h).fill(0) });
const arena = (...units: Unit[]): Arena => ({ grid: flat(), units, gauge: 0 });

describe('rng & grid', () => {
  it('mulberry32 is deterministic', () => {
    const a = rng(42), b = rng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it('makeGrid is seeded', () => {
    expect(makeGrid(5).height).toEqual(makeGrid(5).height);
  });
});

describe('moveRange', () => {
  it('reaches exactly `move` steps on flat ground', () => {
    const u = makeUnit('k', 'K', 'knight', 'ally', 3, 3); // move 3
    const r = moveRange(flat(), [u], u);
    expect(r.get(idx(flat(), 3, 0))).toBe(3);
    expect(r.has(idx(flat(), 0, 0))).toBe(false); // 6 steps away
  });
  it('blocks height steps above 1 but allows steps of 1', () => {
    const g = flat();
    const u = makeUnit('k', 'K', 'knight', 'ally', 3, 3);
    g.height[idx(g, 4, 3)] = 2; // cliff to the east
    g.height[idx(g, 2, 3)] = 1; // step to the west
    const r = moveRange(g, [u], u);
    expect(r.has(idx(g, 4, 3))).toBe(false);
    expect(r.get(idx(g, 2, 3))).toBe(1);
    expect(r.has(idx(g, 5, 3))).toBe(false); // around the cliff costs 4 > move 3
  });
  it('enemies block, allies can be passed but not occupied', () => {
    const g = flat();
    const u = makeUnit('k', 'K', 'knight', 'ally', 0, 0);
    const friend = makeUnit('f', 'F', 'archer', 'ally', 1, 0);
    const foe = makeUnit('e', 'E', 'brute', 'enemy', 0, 1);
    const r = moveRange(g, [u, friend, foe], u);
    expect(r.has(idx(g, 1, 0))).toBe(false);
    expect(r.get(idx(g, 2, 0))).toBe(2);
    expect(r.has(idx(g, 0, 1))).toBe(false);
    expect(r.get(idx(g, 1, 1))).toBe(2); // routed through the friend's tile
    expect(r.has(idx(g, 0, 2))).toBe(false); // the foe forces a 4-step detour
  });
});

describe('battle phase', () => {
  const setup = () => {
    const target = makeUnit('t', 'T', 'stalker', 'enemy', 3, 3);
    target.hp = target.maxHp = 500; // tanky so we can count hits
    const sword = makeUnit('w', 'W', 'swordsman', 'ally', 3, 4, 0, true); // range 1, adjacent
    const archer = makeUnit('a', 'A', 'archer', 'ally', 3, 0); // range 3, dist 3
    const mage = makeUnit('m', 'M', 'mage', 'ally', 0, 0); // range 2, dist 6 -> out of range
    const priest = makeUnit('p', 'P', 'priest', 'ally', 1, 3); // range 2, dist 2
    priest.acted = true; // already acted this round -> can't join
    return { target, sword, archer, mage, priest, bp: new BattlePhase(arena(target, sword, archer, mage, priest), target, sword) };
  };

  it('in-range units without a combo join with class pips, out-of-range and spent units are greyed', () => {
    const { bp, mage, priest } = setup();
    expect(bp.pips).toEqual({ w: CLASSES.swordsman.pips, a: CLASSES.archer.pips, m: 0, p: 0 });
    expect(bp.press(mage.id, 0.1)).toBeNull();
    expect(bp.press(priest.id, 0.1)).toBeNull();
  });

  it('a character with a combo has one press per move, whatever its class, and its hits are its share of a full blow', () => {
    const target = makeUnit('t', 'T', 'brute', 'enemy', 3, 3), band = newCampaign().roster.map((r, i) => makeUnit(r.id, r.name, r.cls, 'ally', [3, 3, 2, 4][i], [4, 2, 3, 3][i], 0, !!r.hero));
    target.hp = 500;
    const bp = new BattlePhase(arena(target, ...band), target, band[0]);
    expect(bp.pips).toEqual({ wylfred: 4, ylva: 3, orm: CLASSES.mage.pips, hild: CLASSES.priest.pips });
    const hits = [0, 0.8, 1.6, 2.4, 3.2].map(t => bp.press('wylfred', t));
    expect(hits.map(h => h?.dmg ?? 0)).toEqual([...[1, 2, 3, 4].map(n => damage(band[0].atk, target.def, blowOf('wylfred') * chainMult(n))), 0]);
    expect([bp.pips.wylfred, bp.gauge]).toEqual([0, 4 * gaugeOf('wylfred', GAUGE_PER_HIT)]);
    expect(bp.press('ylva', 3.2)!.dmg).toBe(damage(band[1].atk, target.def, chainMult(5)));
    expect(bp.gauge).toBe(4 * gaugeOf('wylfred', GAUGE_PER_HIT) + GAUGE_PER_HIT);
    const s = { ...createStage(newCampaign(), 0), grid: flat(), units: [target, ...band] };
    expect(attackPreview(s, band[0], target).dmg).toBe(hits[0]!.dmg); // the tooltip promises what the first hit deals
  });

  it('pips are consumed and exhaust', () => {
    const { bp } = setup();
    expect(bp.press('w', 0.1)).not.toBeNull();
    expect(bp.press('w', 0.2)).not.toBeNull();
    expect(bp.press('w', 0.3)).toBeNull();
    expect(bp.pips.w).toBe(0);
  });

  it('chain grows within the window, multiplies damage, resets after a gap', () => {
    const { bp, target } = setup();
    const h1 = bp.press('a', 0.0)!, h2 = bp.press('a', 1.0)!, h3 = bp.press('a', 4.0)!;
    expect([h1.chain, h2.chain, h3.chain]).toEqual([1, 2, 1]);
    expect(h1.dmg).toBe(damage(8, target.def));
    expect(h2.dmg).toBe(damage(8, target.def, chainMult(2)));
    expect(h2.dmg).toBeGreaterThan(h1.dmg);
  });

  it('forecast is what the next press deals, chain link and burned AP included', () => {
    for (const ap of [0, 2, 5]) for (const [links, gap] of [[0, 0], [1, 1], [3, 1.5], [3, 1.6]]) {
      const target = makeUnit('t', 'T', 'stalker', 'enemy', 2, 2);
      target.hp = 999;
      const w = makeUnit('w', 'W', 'archer', 'ally', 2, 0), orm = makeUnit('orm', 'Orm', 'mage', 'ally', 2, 1);
      orm.ap = ap;
      const bp = new BattlePhase(arena(target, w, orm), target, w);
      for (let i = 0; i < links; i++) expect(bp.forecast(w, i * 0.1)).toBe(bp.press('w', i * 0.1)!.dmg);
      const t = (links - 1) * 0.1 + gap, chain = links && gap <= CHAIN_WINDOW ? links + 1 : 1;
      const said = bp.forecast(orm, t);
      expect(orm.ap).toBe(ap); // looking burns nothing
      expect(said).toBe(damage(orm.atk, target.def, (1 + 0.5 * ap) * chainMult(chain)));
      expect(bp.press('orm', t)).toMatchObject({ dmg: said, chain });
    }
  });

  it('soul crush needs a full gauge and fires once', () => {
    const target = makeUnit('t', 'T', 'stalker', 'enemy', 2, 2);
    target.hp = 999;
    const allies = [[2, 1], [2, 3], [1, 2], [3, 2]].map(([x, y], i) => makeUnit(`u${i}`, 'U', 'swordsman', 'ally', x, y));
    const bp = new BattlePhase(arena(target, ...allies), target, allies[0]);
    expect(bp.soulCrush(0)).toBeNull();
    const need = Math.ceil(100 / GAUGE_PER_HIT);
    for (let i = 0; i < need; i++) bp.press(allies[i % 4].id, i * 0.2);
    expect(bp.gauge).toBe(100);
    const c = bp.soulCrush(2)!;
    expect(c.crush).toBe(true);
    expect(c.dmg).toBeGreaterThan(30);
    expect(bp.soulCrush(2.1)).toBeNull();
  });

  it('ends on timer or when all pips are spent; target retaliates on the leader', () => {
    const { bp, sword } = setup();
    expect(bp.over(DURATION)).toBe(true);
    const { bp: bp2 } = setup();
    bp2.press('w', 0); bp2.press('w', 0.1); bp2.press('a', 0.2); bp2.press('a', 0.3);
    expect(bp2.over(0.4)).toBe(false);
    bp2.press('a', 0.4);
    expect(bp2.over(0.5)).toBe(false); // 5 hits -> soul crush ready keeps the phase open
    bp2.soulCrush(0.5);
    expect(bp2.over(0.6)).toBe(true);
    const hp = sword.hp;
    expect(bp.finish().retaliation?.victim).toBe(sword);
    expect(sword.hp).toBeLessThan(hp);
    expect(sword.acted).toBe(true);
  });
});

describe('overkill -> sin', () => {
  it('converts damage beyond HP into sin, capped per enemy', () => {
    const target = makeUnit('t', 'T', 'brute', 'enemy', 1, 0);
    target.hp = 5;
    const w = makeUnit('w', 'W', 'swordsman', 'ally', 0, 0);
    w.atk = 200;
    const bp = new BattlePhase(arena(target, w), target, w);
    const h = bp.press('w', 0)!;
    expect(h.overkill).toBe(h.dmg - 5);
    expect(target.hp).toBe(0);
    bp.press('w', 0.5); // hitting the corpse
    expect(target.sin).toBe(SIN_CAP);
    expect(bp.finish().retaliation).toBeNull(); // dead targets don't retaliate
  });

  it('stage quota is met by summed sin', () => {
    const s = createStage(newCampaign(), 0);
    const foes = s.units.filter(u => u.team === 'enemy');
    expect(quotaMet(s)).toBe(false);
    foes[0].sin = 40; foes[1].sin = s.quota - 40;
    expect(stageSin(s)).toBe(s.quota);
    expect(quotaMet(s)).toBe(true);
  });

  it('missing the quota spawns a stalker next stage; meeting it grants a relic', () => {
    const c = newCampaign();
    endStage(c, createStage(c, 0));
    expect(c.stalker).toBe(true);
    expect(createStage(c, 1).units.some(u => u.cls === 'stalker')).toBe(true);
    const s = createStage(c, 1);
    s.units.find(u => u.team === 'enemy')!.sin = s.quota;
    expect(endStage(c, s).met).toBe(true);
    expect(c.relics).toBe(1);
    expect(c.stalker).toBe(false);
  });
});

describe('destiny plume', () => {
  it('refuses the protagonist', () => {
    const c = newCampaign(), s = createStage(c, 0);
    expect(usePlume(c, s, s.units.find(u => u.hero)!)).toBe(false);
    expect(c.plumeUses).toBe(0);
  });
  it('once per stage: boosts, heals party, fills quota, ally dies at stage end', () => {
    const c = newCampaign(), s = createStage(c, 0);
    const [hero, ylva, orm] = s.units;
    hero.hp = 1;
    const atk = ylva.atk;
    expect(usePlume(c, s, ylva)).toBe(true);
    expect(usePlume(c, s, orm)).toBe(false);
    expect(c.plumeUses).toBe(1);
    expect(ylva.atk).toBe(atk * 2);
    expect(hero.hp).toBe(hero.maxHp);
    expect(quotaMet(s)).toBe(true);
    const res = endStage(c, s);
    expect(res.lost).toEqual(['Ylva']);
    expect(c.roster.some(r => r.id === 'ylva')).toBe(false);
  });
});

describe('endings', () => {
  it('picks ending by plume uses', () => {
    expect(ending(0)).toBe('best');
    expect(ending(1)).toBe('atonement');
    expect(ending(2)).toBe('dark');
    expect(ending(3)).toBe('dark');
    expect(ending(4)).toBe('gameover');
    expect(ending(0, true)).toBe('gameover');
  });
});

describe('AP & turns', () => {
  it('idle units regen the max, active units the base', () => {
    const idle = makeUnit('a', 'A', 'mage', 'ally', 0, 0), busy = makeUnit('b', 'B', 'mage', 'ally', 1, 0);
    idle.ap = busy.ap = 0;
    busy.moved = true;
    regenAp(idle); regenAp(busy);
    expect(idle.ap).toBe(AP_IDLE);
    expect(busy.ap).toBe(AP_BASE);
    idle.ap = MAX_AP; regenAp(idle);
    expect(idle.ap).toBe(MAX_AP);
  });
  it('mage spell consumes AP for a stronger hit', () => {
    const target = makeUnit('t', 'T', 'stalker', 'enemy', 2, 0);
    target.hp = 999;
    const m = makeUnit('m', 'M', 'mage', 'ally', 0, 0);
    m.ap = 4;
    const h = new BattlePhase(arena(target, m), target, m).press('m', 0)!;
    expect(h.dmg).toBe(damage(m.atk, target.def, 3));
    expect(m.ap).toBe(0);
  });
  it.each(Array.from({ length: MAX_AP + 1 }, (_, ap) => ap))("the preview promises what Orm's spell deals with %i AP, on level, high and low ground", ap => {
    for (const [own, foe] of [[1, 1], [2, 1], [1, 2]]) {
      const s = createTraining(), orm = s.units.find(u => u.id === 'orm')!, target = s.units.find(u => u.team === 'enemy')!;
      orm.x = 2; orm.y = 6; target.x = 3; target.y = 6;
      s.grid.height[idx(s.grid, 2, 6)] = own; s.grid.height[idx(s.grid, 3, 6)] = foe;
      orm.ap = ap;
      const { dmg } = attackPreview(s, orm, target);
      expect(orm.ap).toBe(ap); // looking burns nothing
      expect(dmg).toBe(new BattlePhase(s, target, orm).press('orm', 0)!.dmg);
      expect(dmg).toBe(damage(orm.atk, target.def, heightMult(s.grid, orm, target) * (1 + 0.5 * ap)));
    }
  });
  it('enemy phase moves enemies toward allies and new round regens', () => {
    const c = newCampaign(), s = createStage(c, 0);
    const before = s.units.filter(u => u.team === 'enemy').map(u => u.x);
    enemyTurn(s);
    const after = s.units.filter(u => u.team === 'enemy').map(u => u.x);
    expect(after.some((x, i) => x < before[i])).toBe(true);
    startAllyPhase(s);
    expect(s.round).toBe(2);
    expect(s.units[0].ap).toBe(2 + AP_IDLE);
  });
});

// ---------- picking ----------

describe('pickNearest', () => {
  it('takes the candidate nearest the camera, ties to the lower tile, none -> null', () => {
    expect(pickNearest([{ tile: 5, depth: 9 }, { tile: 7, depth: 4 }, { tile: 2, depth: 6 }])).toBe(7);
    expect(pickNearest([{ tile: 9, depth: 3 }, { tile: 4, depth: 3 }])).toBe(4);
    expect(pickNearest([])).toBeNull();
  });
});

// ---------- height ----------

const spawnTiles = (g: Grid) => [...ALLY_SPAWN, ...ENEMY_SPAWN].map(([x, y]) => idx(g, x, y));
const maxStep = (g: Grid) => Math.max(...g.height.map((h, i) => Math.max(...neighbours(g, i).map(j => Math.abs(h - g.height[j])))));

describe('terrain', () => {
  it('connected() sees through gentle slopes and is blocked by a cliff wall', () => {
    const g = flat(5, 5);
    g.height[idx(g, 1, 0)] = 1; g.height[idx(g, 2, 0)] = 2;
    expect(connected(g, [0, idx(g, 2, 0), idx(g, 4, 4)])).toBe(true);
    for (let y = 0; y < 5; y++) g.height[idx(g, 2, y)] = 3;
    expect(connected(g, [0, idx(g, 4, 4)])).toBe(false);
  });
  it('stage maps have real relief: pits, cliffs and a 3+ level spread, and stay connected', () => {
    for (let n = 0; n < STAGES.length; n++) {
      const g = stageGrid(n);
      expect(connected(g, spawnTiles(g))).toBe(true);
      expect(Math.max(...g.height) - Math.min(...g.height)).toBeGreaterThanOrEqual(3);
      expect(g.height).toContain(0); // low-ground pit
      expect(maxStep(g)).toBeGreaterThanOrEqual(2); // a terrace edge / pillar survived
    }
  });
  it('every spawn reaches every enemy spawn on 200 random seeds per stage', () => {
    for (let n = 0; n < STAGES.length; n++) for (let s = 0; s < 200; s++) {
      const g = stageGrid(n, s * 101 + 7);
      expect(connected(g, spawnTiles(g))).toBe(true);
    }
  });
  it('makeGrid with features is deterministic', () => {
    expect(makeGrid(3, STAGES[2].features).height).toEqual(makeGrid(3, STAGES[2].features).height);
  });
});

describe('height in combat', () => {
  it('+15% from above, -15% from below', () => {
    const g = flat();
    g.height[idx(g, 0, 0)] = 2;
    expect(heightMult(g, { x: 0, y: 0 }, { x: 1, y: 0 })).toBe(1.15);
    expect(heightMult(g, { x: 1, y: 0 }, { x: 0, y: 0 })).toBe(0.85);
    expect(heightMult(g, { x: 1, y: 0 }, { x: 2, y: 0 })).toBe(1);
  });
  it('ranged units gain +1 range from 2+ levels up (capped), melee never', () => {
    const g = flat();
    const archer = makeUnit('a', 'A', 'archer', 'ally', 0, 0), sword = makeUnit('w', 'W', 'swordsman', 'ally', 3, 1);
    expect(inRange(g, archer, { x: 4, y: 0 })).toBe(false);
    g.height[idx(g, 0, 0)] = 2;
    expect(inRange(g, archer, { x: 4, y: 0 })).toBe(true);
    g.height[idx(g, 0, 0)] = 6;
    expect(inRange(g, archer, { x: 5, y: 0 })).toBe(false); // cap +1
    g.height[idx(g, 3, 1)] = 4;
    expect(inRange(g, sword, { x: 3, y: 3 })).toBe(false);
  });
  it('battle hits, retaliation and the attack preview use the height modifier', () => {
    const target = makeUnit('t', 'T', 'stalker', 'enemy', 1, 0);
    target.hp = 999;
    const w = makeUnit('w', 'W', 'swordsman', 'ally', 0, 0, 0, true);
    const a = arena(target, w);
    a.grid.height[0] = 1;
    expect(new BattlePhase(a, target, w).press('w', 0)!.dmg).toBe(damage(w.atk, target.def, 1.15));
    const bp = new BattlePhase(a, target, w);
    const hp = w.hp;
    expect(bp.finish().retaliation!.dmg).toBe(damage(target.atk, w.def, 0.85));
    expect(w.hp).toBe(hp - damage(target.atk, w.def, 0.85));
    const s = { ...createStage(newCampaign(), 0), grid: a.grid, units: [w, target] };
    expect(attackPreview(s, w, target)).toMatchObject({ dmg: damage(w.atk, target.def, 1.15), mult: 1.15, dh: 1, joiners: 1 });
  });
});

// ---------- persistent soul crush gauge ----------

describe('soul crush gauge', () => {
  it('persists across battle phases, decays 20 per round, is spent on use, once per phase', () => {
    const s = createStage(newCampaign(), 0);
    s.grid = flat(10, 10);
    const target = s.units.find(u => u.team === 'enemy')!;
    target.x = 2; target.y = 4; target.hp = 999;
    const w = s.units[0]; // hero at 0,4 -> move adjacent
    w.x = 1; w.y = 4;
    const bp1 = new BattlePhase(s, target, w);
    bp1.press('wylfred', 0); bp1.press('wylfred', 0.2);
    bp1.finish();
    s.gauge += 20; // his two lighter hits alone would decay to nothing
    expect(s.gauge).toBe(2 * gaugeOf('wylfred', GAUGE_PER_HIT) + 20);
    startAllyPhase(s);
    expect(s.gauge).toBe(2 * gaugeOf('wylfred', GAUGE_PER_HIT) + 20 - GAUGE_DECAY);
    s.gauge = 100;
    const bp2 = new BattlePhase(s, target, w);
    expect(bp2.crushReady).toBe(true);
    expect(bp2.soulCrush(0)!.crush).toBe(true);
    expect(s.gauge).toBe(0);
    s.gauge = 100; // refilled mid-phase: still only once per phase
    expect(bp2.soulCrush(0.1)).toBeNull();
    expect(new BattlePhase(s, target, w).crushReady).toBe(true);
    startAllyPhase(s); startAllyPhase(s); startAllyPhase(s); startAllyPhase(s); startAllyPhase(s); startAllyPhase(s);
    expect(s.gauge).toBe(0);
  });
});

// ---------- status effects ----------

describe('status effects', () => {
  it('poison: 8% max HP at the start of its side phase for 3 turns, never lethal, healed by the priest', () => {
    const s = createStage(newCampaign(), 0);
    const ylva = s.units[1], foe = s.units.find(u => u.team === 'enemy')!;
    ylva.poison = POISON_TURNS; foe.poison = POISON_TURNS;
    const hp = ylva.hp, bite = Math.round(ylva.maxHp * 0.08);
    expect(beginEnemyPhase(s).map(t => t.unit)).toEqual([foe]); // only the enemy side ticks
    startAllyPhase(s); startAllyPhase(s); startAllyPhase(s); startAllyPhase(s);
    expect(ylva.hp).toBe(hp - 3 * bite);
    expect(ylva.poison).toBe(0);
    ylva.hp = 1; ylva.poison = 2;
    startAllyPhase(s);
    expect(ylva.hp).toBe(1);
    ylva.poison = 2;
    heal(s.units[3], ylva); // the priest cures it
    expect(ylva.poison).toBe(0);
  });
  it('Venom Arrow costs AP, deals a height-scaled hit and poisons', () => {
    const s = createStage(newCampaign(), 0);
    s.grid = flat(10, 10);
    const ylva = s.units[1], foe = s.units.find(u => u.team === 'enemy')!;
    foe.x = 3; foe.y = 5; // ylva at 1,5: dist 2
    ylva.ap = VENOM_AP - 1;
    expect(venomArrow(s, ylva, foe)).toBeNull();
    ylva.ap = VENOM_AP + 1;
    const hp = foe.hp;
    expect(venomArrow(s, ylva, foe)).toBe(damage(ylva.atk, foe.def));
    expect(foe.hp).toBe(hp - damage(ylva.atk, foe.def));
    expect(foe.poison).toBe(POISON_TURNS);
    expect(ylva.ap).toBe(1);
    expect(ylva.acted).toBe(true);
    expect(venomArrow(s, s.units[2], foe)).toBeNull(); // mages can't
  });
  it('Seidr Witch attacks poison', () => {
    const s = createStage(newCampaign(), 0);
    s.grid = flat(10, 10);
    const witch = s.units.find(u => u.cls === 'warlock')!;
    s.units.filter(u => u.team === 'enemy' && u !== witch).forEach(u => (u.hp = 0));
    s.units.filter(u => u.team === 'ally').forEach((u, i) => { u.x = 0; u.y = i * 2; });
    witch.x = 2; witch.y = 0;
    const ev = enemyAct(s, witch);
    expect(ev.poisoned).toBe(true);
    expect(s.units.find(u => u.id === ev.targetId)!.poison).toBe(POISON_TURNS);
  });
  it('knight chain of 3+ staggers: the target cannot move in its next phase, then recovers', () => {
    const c = newCampaign();
    chooseFaction(c, 'a');
    const s = createStage(c, 1);
    s.grid = flat(10, 10);
    const bersi = s.units.find(u => u.id === 'bersi')!, w = s.units[0], foe = s.units.find(u => u.team === 'enemy')!;
    foe.x = 5; foe.y = 5; foe.hp = 999;
    bersi.x = 4; bersi.y = 5; w.x = 5; w.y = 4;
    const bp = new BattlePhase(s, foe, w);
    expect(bp.press('wylfred', 0)!.stagger).toBeUndefined();
    expect(bp.press('bersi', 0.3)!.stagger).toBeUndefined(); // chain 2
    expect(bp.press('bersi', 0.6)!.stagger).toBe(true); // chain 3
    bp.finish();
    beginEnemyPhase(s);
    expect([...moveRange(s.grid, s.units, foe).keys()]).toEqual([idx(s.grid, 5, 5)]);
    startAllyPhase(s);
    expect(foe.stagger).toBe(false);
    expect(moveRange(s.grid, s.units, foe).size).toBeGreaterThan(1);
  });
  it('the Plume clears statuses and blocks new ones', () => {
    const c = newCampaign(), s = createStage(c, 0), ylva = s.units[1];
    ylva.poison = 2; ylva.stagger = true;
    usePlume(c, s, ylva);
    expect([ylva.poison, ylva.stagger]).toEqual([0, false]);
    const witch = makeUnit('x', 'X', 'warlock', 'enemy', ylva.x + 1, ylva.y);
    const hero = s.units[0];
    hero.x = 9; hero.y = 9;
    s.units = [hero, ylva, witch];
    s.grid = flat(10, 10);
    expect(enemyAct(s, witch).poisoned).toBe(false);
    expect(ylva.poison).toBe(0);
  });
});

describe('stage-end fates', () => {
  it('lists each ally as standing, fallen (recovers) or plume-sacrificed (removed)', () => {
    const c = newCampaign(), s = createStage(c, 0);
    usePlume(c, s, s.units[1]);
    s.units[2].hp = 0;
    const r = endStage(c, s);
    expect(r.fates).toEqual([
      { name: 'Wylfred', fate: 'standing' }, { name: 'Ylva', fate: 'plume' }, { name: 'Orm', fate: 'fallen' }, { name: 'Hild', fate: 'standing' },
    ]);
    expect(c.roster.map(r => r.id)).toEqual(['wylfred', 'orm', 'hild']); // Orm is back next stage
    expect(createStage(c, 1).units.find(u => u.id === 'orm')!.hp).toBeGreaterThan(0);
  });
});
