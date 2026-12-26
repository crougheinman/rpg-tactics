// Headless balance guard: a greedy "reasonable player" plays whole campaigns on seeded maps.
import { describe, expect, it } from 'vitest';
import { BattlePhase, CHAIN_WINDOW, DURATION } from './battle';
import { ATTACK, Attacks } from './combo';
import * as G from './game';

type Rand = () => number;
const pos = (g: G.Grid, i: number) => ({ x: i % g.w, y: Math.floor(i / g.w) });
const foes = (s: G.Stage) => s.units.filter(u => u.team === 'enemy' && G.alive(u));
const team = (s: G.Stage) => s.units.filter(u => u.team === 'ally' && G.alive(u));

/** A human-ish battle phase: presses spaced 0.3-0.9 s, 15% of gaps fumble the chain, nobody pressed while his button rests; Soul Crush as soon as it is ready. */
function fight(s: G.Stage, leader: G.Unit, target: G.Unit, r: Rand) {
  const bp = new BattlePhase(s, target, leader), rest = new Attacks();
  const order = bp.allies.filter(a => bp.pips[a.id] > 0).sort((a, b) => (a === leader ? -1 : b === leader ? 1 : 0));
  let t = 0;
  for (let round = 0; round < Math.max(...Object.values(ATTACK).map(a => a.moves)) && !bp.over(t); round++) for (const a of order) {
    if (!bp.pips[a.id] || !G.alive(target)) continue;
    t += rest.wait(a.id, t) * (ATTACK[a.id]?.lock ?? 0);
    if (bp.over(t)) break;
    bp.press(a.id, t);
    rest.take(a.id, t);
    if (bp.crushReady) { bp.soulCrush((t += 0.2)); rest.unlock(); }
    t += r() < 0.15 ? CHAIN_WINDOW + 0.1 : 0.3 + r() * 0.6;
  }
  if (bp.crushReady && t < DURATION && G.alive(target)) bp.soulCrush(t);
  bp.finish();
}

/** Best tile from which `u` can hit `t`: prefer high ground, then (ranged) distance. */
function attackTile(s: G.Stage, u: G.Unit, t: G.Unit) {
  const g = s.grid;
  let best: number | null = null, score = -Infinity;
  for (const i of u.moved ? [G.idx(g, u.x, u.y)] : G.moveRange(g, s.units, u).keys()) {
    const p = pos(g, i);
    if (!G.canHit(g, u.cls, p, t)) continue;
    const sc = g.height[i] * 2 + G.dist(p, t) - foes(s).filter(f => f !== t && G.dist(f, p) <= 2).length * 3;
    if (sc > score) { score = sc; best = i; }
  }
  return best;
}

function moveTo(s: G.Stage, u: G.Unit, i: number) {
  const p = pos(s.grid, i);
  if (p.x !== u.x || p.y !== u.y) { u.x = p.x; u.y = p.y; u.moved = true; }
}

function allyPhase(c: G.Campaign, s: G.Stage, r: Rand, plume: boolean) {
  const g = s.grid;
  // Plume: when the hero is in trouble, burn the strongest companion.
  const hero = team(s).find(u => u.hero)!;
  if (plume && !s.plumeUsed && (hero.hp < hero.maxHp * 0.5 || team(s).length < 3)) {
    const pick = team(s).filter(u => !u.hero).sort((a, b) => b.atk - a.atk)[0];
    if (pick) G.usePlume(c, s, pick);
  }
  // Priest: heal the most wounded reachable ally below 60%.
  for (const p of team(s).filter(u => G.CLASSES[u.cls].skill === 'heal' && !u.acted)) {
    const need = (u: G.Unit) => u.hp / u.maxHp - (u.hero ? 0.2 : 0);
    const hurt = team(s).filter(u => u !== p && need(u) < 0.6).sort((a, b) => need(a) - need(b))[0];
    if (!hurt) continue;
    for (const i of G.moveRange(g, s.units, p).keys()) if (G.canHit(g, p.cls, pos(g, i), hurt)) { moveTo(s, p, i); G.heal(p, hurt); break; }
  }
  // Focus fire: pick the enemy the most allies can reach this turn (weakest first), move everyone in, then fight.
  for (let guard = 0; guard < 6; guard++) {
    const free = team(s).filter(u => !u.acted && !(u.hero && u.hp < u.maxHp * 0.45 && team(s).length > 1));
    let focus: G.Unit | null = null, reach: G.Unit[] = [], best = -Infinity;
    for (const f of foes(s)) {
      const rs = free.filter(u => attackTile(s, u, f) !== null);
      const sc = rs.length * 100 - f.hp;
      if (rs.length && sc > best) { best = sc; focus = f; reach = rs; }
    }
    if (!focus) break;
    for (const u of reach) { const i = attackTile(s, u, focus); if (i !== null) moveTo(s, u, i); }
    const leader = reach.filter(u => !u.hero || u.hp > u.maxHp * 0.7).sort((a, b) => b.hp - a.hp)[0] ?? reach[0]; // the healthiest takes the retaliation
    fight(s, leader, focus, r);
    if (G.outcome(s)) return;
  }
  // Leftovers: archers snipe with Venom Arrow, everyone else closes in (hero holds back when hurt).
  for (const u of team(s).filter(u => !u.acted)) {
    const near = foes(s).sort((a, b) => G.dist(a, u) - G.dist(b, u))[0];
    if (!near) return;
    if (G.CLASSES[u.cls].skill === 'venom' && u.ap >= G.VENOM_AP) {
      const tgt = foes(s).find(f => !f.poison && attackTile(s, u, f) !== null);
      if (tgt) { moveTo(s, u, attackTile(s, u, tgt)!); G.venomArrow(s, u, tgt); continue; }
    }
    if (u.moved) continue;
    const walk = G.pathDist(g, foes(s).map(f => G.idx(g, f.x, f.y)));
    let bi = G.idx(g, u.x, u.y), bd = walk[bi];
    if (u.hero && u.hp < u.maxHp * 0.5 && team(s).length > 1) { // retreat: maximise the distance to the closest enemy
      const safety = (i: number) => Math.min(...foes(s).map(f => G.dist(pos(g, i), f)));
      for (const i of G.moveRange(g, s.units, u).keys()) if (safety(i) > safety(bi)) bi = i;
      moveTo(s, u, bi);
      continue;
    }
    for (const i of G.moveRange(g, s.units, u).keys()) {
      const d = walk[i];
      if (d < bd && d >= 2) { bd = d; bi = i; } // stop short so the enemy walks into our battle range
    }
    moveTo(s, u, bi);
  }
}

function playStage(c: G.Campaign, s: G.Stage, r: Rand, plume: boolean): 'win' | 'lose' {
  for (; s.round <= 30; G.startAllyPhase(s)) {
    allyPhase(c, s, r, plume);
    if (G.outcome(s)) return G.outcome(s)!;
    G.enemyTurn(s);
    if (G.outcome(s)) return G.outcome(s)!;
  }
  return 'lose';
}

/**
 * Per-stage win rate. Isolated mode starts every stage from the canonical "quota met so far" state
 * (full roster + recruit, relics = stage index, no hound) so the Plume's per-stage effect is measured cleanly;
 * campaign mode chains stages, so missed quotas (hound) and plume deaths carry over.
 */
function simulate(seeds: number, plume: boolean, chain = false) {
  const tries = [0, 0, 0], wins = [0, 0, 0];
  for (let seed = 0; seed < seeds; seed++) {
    const r = G.rng(seed * 7 + 1), c = G.newCampaign();
    for (let n = 0; n < G.STAGES.length; n++) {
      if (!chain) {
        Object.assign(c, G.newCampaign(), { stage: n, relics: n });
        if (n > 0) G.chooseFaction(c, seed % 2 ? 'a' : 'b');
      }
      const s = G.createStage(c, n, seed * 131 + n);
      tries[n]++;
      const res = playStage(c, s, r, plume);
      if (res === 'lose') { if (chain) break; continue; }
      wins[n]++;
      G.endStage(c, s);
      if (chain && n === 0) G.chooseFaction(c, seed % 2 ? 'a' : 'b');
    }
  }
  return wins.map((w, i) => Math.round((100 * w) / Math.max(1, tries[i])));
}

describe('balance (greedy player, 200 seeds)', () => {
  it('win rate per stage stays in band; the Plume makes it easier', () => {
    const no = simulate(200, false), yes = simulate(200, true), camp = simulate(200, false, true);
    console.log(`win % per stage  no plume: ${no.join(' / ')}  with plume: ${yes.join(' / ')}  chained campaign, no plume: ${camp.join(' / ')}`);
    expect(no[0]).toBeGreaterThanOrEqual(80); expect(no[0]).toBeLessThanOrEqual(98);
    expect(no[1]).toBeGreaterThanOrEqual(62); expect(no[1]).toBeLessThanOrEqual(88);
    expect(no[2]).toBeGreaterThanOrEqual(45); expect(no[2]).toBeLessThanOrEqual(75);
    for (let n = 0; n < 3; n++) expect(yes[n]).toBeGreaterThanOrEqual(Math.min(99, no[n] + 5));
    // Chained: a missed quota must hurt (below the fresh start) without sinking the run.
    expect(camp[1]).toBeGreaterThanOrEqual(62); expect(camp[1]).toBeLessThan(no[1]);
    expect(camp[2]).toBeGreaterThanOrEqual(38); expect(camp[2]).toBeLessThan(no[2]);
  }, 30_000);
});