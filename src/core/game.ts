// Pure game logic: no DOM, no Three.js. Everything deterministic from seeds.
import { blowOf } from './combo';

export const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const hashStr = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
};

// ---------- classes & units ----------

export type ClassId = 'swordsman' | 'knight' | 'archer' | 'mage' | 'priest' | 'brute' | 'skirmisher' | 'warlock' | 'stalker';
export interface ClassDef { name: string; move: number; range: number; hp: number; atk: number; def: number; pips: number; skill?: 'spell' | 'heal' | 'venom'; poisons?: boolean }

export const CLASSES: Record<ClassId, ClassDef> = {
  swordsman: { name: 'Swordsman', move: 4, range: 1, hp: 40, atk: 11, def: 6, pips: 2 },
  knight: { name: 'Knight', move: 3, range: 1, hp: 46, atk: 10, def: 8, pips: 2 },
  archer: { name: 'Archer', move: 4, range: 3, hp: 24, atk: 8, def: 3, pips: 3, skill: 'venom' },
  mage: { name: 'Mage', move: 3, range: 2, hp: 20, atk: 9, def: 2, pips: 1, skill: 'spell' },
  priest: { name: 'Priest', move: 3, range: 2, hp: 22, atk: 5, def: 3, pips: 1, skill: 'heal' },
  brute: { name: 'Draugr', move: 3, range: 1, hp: 30, atk: 11, def: 4, pips: 0 },
  skirmisher: { name: 'Reaver Archer', move: 4, range: 3, hp: 20, atk: 8, def: 2, pips: 0 },
  warlock: { name: 'Seidr Witch', move: 3, range: 2, hp: 18, atk: 9, def: 2, pips: 0, poisons: true },
  stalker: { name: 'Hel-Hound', move: 5, range: 1, hp: 34, atk: 10, def: 4, pips: 0 },
};

export interface Unit {
  id: string; name: string; cls: ClassId; team: 'ally' | 'enemy'; hero: boolean;
  x: number; y: number; hp: number; maxHp: number; atk: number; def: number;
  ap: number; sin: number; moved: boolean; acted: boolean; plumed: boolean;
  poison: number; stagger: boolean; // poison = phases left; stagger = cannot move during its side's next phase
}

export const MAX_AP = 5, AP_BASE = 1, AP_IDLE = 3, SIN_CAP = 100;
export const POISON_TURNS = 3, POISON_PCT = 0.08, VENOM_AP = 2, GAUGE_MAX = 100, GAUGE_DECAY = 20;
export const alive = (u: Unit) => u.hp > 0;
export const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const damage = (atk: number, def: number, mult = 1) => Math.max(1, Math.round(atk * mult - def / 2));

export function makeUnit(id: string, name: string, cls: ClassId, team: Unit['team'], x: number, y: number, bonus = 0, hero = false): Unit {
  const c = CLASSES[cls];
  const hp = c.hp + bonus * 3;
  return { id, name, cls, team, hero, x, y, hp, maxHp: hp, atk: c.atk + bonus, def: c.def, ap: 2, sin: 0, moved: false, acted: false, plumed: false, poison: 0, stagger: false };
}

/** Idle (didn't move or act last round) units regenerate the maximum amount. */
export function regenAp(u: Unit) {
  u.ap = Math.min(MAX_AP, u.ap + (!u.moved && !u.acted ? AP_IDLE : AP_BASE));
}

/** Plume-bound units are immune; returns whether the status took hold. */
export function applyStatus(u: Unit, kind: 'poison' | 'stagger') {
  if (u.plumed || !alive(u)) return false;
  if (kind === 'poison') u.poison = POISON_TURNS; else u.stagger = true;
  return true;
}

export const statusTags = (u: Unit) => [u.poison > 0 && `PSN ${u.poison}`, u.stagger && 'STG', u.plumed && 'IMM'].filter(Boolean) as string[];

// ---------- grid, height & pathing ----------

export interface Grid { w: number; h: number; height: number[] }
export const idx = (g: Grid, x: number, y: number) => y * g.w + x;
export const hAt = (g: Grid, p: { x: number; y: number }) => g.height[idx(g, p.x, p.y)];

/** High ground: +15% damage from above, -15% from below. */
export const heightMult = (g: Grid, a: { x: number; y: number }, b: { x: number; y: number }) => {
  const d = hAt(g, a) - hAt(g, b);
  return d > 0 ? 1.15 : d < 0 ? 0.85 : 1;
};
/** Ranged classes gain +1 range when at least 2 levels above the target (cap +1). */
export const rangeBonus = (g: Grid, cls: ClassId, from: { x: number; y: number }, to: { x: number; y: number }) =>
  CLASSES[cls].range > 1 && hAt(g, from) - hAt(g, to) >= 2 ? 1 : 0;
export const canHit = (g: Grid, cls: ClassId, from: { x: number; y: number }, to: { x: number; y: number }) =>
  dist(from, to) <= CLASSES[cls].range + rangeBonus(g, cls, from, to);
export const inRange = (g: Grid, a: Unit, b: { x: number; y: number }) => canHit(g, a.cls, a, b);

export function neighbours(g: Grid, i: number) {
  const x = i % g.w, y = Math.floor(i / g.w), out: number[] = [];
  if (x > 0) out.push(i - 1);
  if (x < g.w - 1) out.push(i + 1);
  if (y > 0) out.push(i - g.w);
  if (y < g.h - 1) out.push(i + g.w);
  return out;
}

/** Lower any tile more than 1 above a neighbour until every step is climbable. */
export function relax(g: Grid) {
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < g.w * g.h; i++) for (const j of neighbours(g, i))
      if (g.height[i] - g.height[j] > 1) { g.height[i] = g.height[j] + 1; changed = true; }
  }
}

/** Terrain-only flood fill (height step <= 1): is every tile in `tiles` reachable from the first? */
export function connected(g: Grid, tiles: number[]) {
  const seen = new Set([tiles[0]]), queue = [tiles[0]];
  while (queue.length) {
    const i = queue.pop()!;
    for (const j of neighbours(g, i))
      if (!seen.has(j) && Math.abs(g.height[i] - g.height[j]) <= 1) { seen.add(j); queue.push(j); }
  }
  return tiles.every(t => seen.has(t));
}

export type Feature =
  | { k: 'hill'; x: number; y: number; r: number }
  | { k: 'pit' | 'terrace'; x: number; y: number; w: number; h: number };

/** Value noise + hand-placed hills/pits (gentle, relaxed) then terraces (cliffs with stairs at both ends) and rock pillars. */
export function makeGrid(seed: number, features: Feature[] = [], w = 10, h = 10): Grid {
  const r = rng(seed), S = 3; // value noise lattice every S tiles
  const lw = Math.ceil(w / S) + 2, lat = Array.from({ length: lw * lw }, r);
  const sm = (t: number) => t * t * (3 - 2 * t);
  const height: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const gx = x / S, gy = y / S, ix = Math.floor(gx), iy = Math.floor(gy), fx = sm(gx - ix), fy = sm(gy - iy);
    const v = (a: number, b: number) => lat[(iy + b) * lw + ix + a];
    const n = (v(0, 0) * (1 - fx) + v(1, 0) * fx) * (1 - fy) + (v(0, 1) * (1 - fx) + v(1, 1) * fx) * fy;
    height.push(1 + Math.floor(n * 3));
  }
  const g: Grid = { w, h, height };
  const rect = (f: { x: number; y: number; w: number; h: number }, fn: (i: number) => void) => {
    for (let y = f.y; y < f.y + f.h; y++) for (let x = f.x; x < f.x + f.w; x++) if (x >= 0 && y >= 0 && x < w && y < h) fn(idx(g, x, y));
  };
  for (const f of features) {
    if (f.k === 'hill') for (let i = 0; i < w * h; i++) height[i] += Math.max(0, f.r + 1 - dist({ x: i % w, y: Math.floor(i / w) }, f));
    if (f.k === 'pit') rect(f, i => (height[i] = 0));
  }
  relax(g);
  for (const f of features) if (f.k === 'terrace') {
    rect(f, i => (height[i] += 2));
    const my = f.y + (f.h >> 1);
    for (const x of [f.x - 1, f.x + f.w]) if (x >= 0 && x < w) { // stairs: one step below the terrace edge
      const i = idx(g, x, my);
      height[i] = Math.max(height[i], height[idx(g, x < f.x ? f.x : f.x + f.w - 1, my)] - 1);
    }
  }
  for (let k = 0; k < 2; k++) height[idx(g, 3 + Math.floor(r() * 4), 1 + Math.floor(r() * (h - 2)))] += 2;
  return g;
}

/** Terrain walking distance (height step <= 1, units ignored) from the nearest of `sources` to every tile. */
export function pathDist(g: Grid, sources: number[]) {
  const d = Array<number>(g.w * g.h).fill(Infinity), queue = [...sources];
  for (const s of sources) d[s] = 0;
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    for (const j of neighbours(g, i))
      if (d[j] === Infinity && Math.abs(g.height[i] - g.height[j]) <= 1) { d[j] = d[i] + 1; queue.push(j); }
  }
  return d;
}

/** BFS move range: tile index -> step cost. Height steps > 1 and enemy-occupied tiles block; allies can be passed through but not ended on. */
export function moveRange(g: Grid, units: Unit[], u: Unit): Map<number, number> {
  const occ = new Map(units.filter(alive).map(o => [idx(g, o.x, o.y), o]));
  const start = idx(g, u.x, u.y), seen = new Map([[start, 0]]), queue = [start];
  const move = u.stagger ? 0 : CLASSES[u.cls].move;
  while (queue.length) {
    const i = queue.shift()!, d = seen.get(i)!;
    if (d >= move) continue;
    for (const j of neighbours(g, i)) {
      if (seen.has(j) || Math.abs(g.height[i] - g.height[j]) > 1) continue;
      const o = occ.get(j);
      if (o && o.team !== u.team) continue;
      seen.set(j, d + 1);
      queue.push(j);
    }
  }
  for (const i of seen.keys()) if (i !== start && occ.has(i)) seen.delete(i);
  return seen;
}

/** Deterministic picking: of all tiles the cursor ray touches (terrain or a unit standing there), take the one nearest the camera; ties -> lower index. */
export function pickNearest(cands: { tile: number; depth: number }[]): number | null {
  let best: { tile: number; depth: number } | null = null;
  for (const c of cands) if (!best || c.depth < best.depth - 1e-6 || (Math.abs(c.depth - best.depth) <= 1e-6 && c.tile < best.tile)) best = c;
  return best ? best.tile : null;
}

// ---------- campaign, stages, sin, plume, endings ----------

export interface RosterEntry { id: string; name: string; cls: ClassId; hero?: boolean }
export interface Campaign { stage: number; roster: RosterEntry[]; plumeUses: number; faction: 'a' | 'b' | null; relics: number; stalker: boolean }

export const RECRUITS: Record<'a' | 'b', RosterEntry> = {
  a: { id: 'bersi', name: 'Bersi', cls: 'knight' },
  b: { id: 'svala', name: 'Svala', cls: 'mage' },
};

// Tuned with src/core/sim.test.ts (greedy player, ~200 seeds).
// Quotas of stages 1-2 are kept low enough that most wins meet them: a miss brings the hound and costs the relic, which cuts the next stage's win rate by more than half.
export const STAGES: { seed: number; quota: number; enemies: ClassId[]; level: number; features: Feature[] }[] = [
  { seed: 11, quota: 30, enemies: ['brute', 'brute', 'skirmisher', 'warlock'], level: 0,
    features: [{ k: 'hill', x: 3, y: 2, r: 2 }, { k: 'pit', x: 4, y: 6, w: 2, h: 2 }, { k: 'terrace', x: 6, y: 3, w: 2, h: 3 }] },
  { seed: 23, quota: 50, enemies: ['brute', 'brute', 'skirmisher', 'warlock', 'skirmisher'], level: 2,
    features: [{ k: 'pit', x: 3, y: 3, w: 2, h: 3 }, { k: 'pit', x: 6, y: 7, w: 2, h: 2 }, { k: 'hill', x: 6, y: 2, r: 2 }, { k: 'terrace', x: 5, y: 5, w: 2, h: 2 }] },
  { seed: 37, quota: 110, enemies: ['brute', 'brute', 'brute', 'warlock'], level: 4,
    features: [{ k: 'terrace', x: 3, y: 1, w: 4, h: 2 }, { k: 'terrace', x: 3, y: 7, w: 4, h: 2 }, { k: 'pit', x: 4, y: 4, w: 2, h: 2 }, { k: 'hill', x: 8, y: 5, r: 1 }] },
];

export const newCampaign = (): Campaign => ({
  stage: 0, plumeUses: 0, faction: null, relics: 0, stalker: false,
  roster: [
    { id: 'wylfred', name: 'Wylfred', cls: 'swordsman', hero: true },
    { id: 'ylva', name: 'Ylva', cls: 'archer' },
    { id: 'orm', name: 'Orm', cls: 'mage' },
    { id: 'hild', name: 'Hild', cls: 'priest' },
  ],
});

export function chooseFaction(c: Campaign, f: 'a' | 'b') {
  c.faction = f;
  c.roster.push({ ...RECRUITS[f] });
}

export interface Stage { idx: number; grid: Grid; units: Unit[]; round: number; phase: 'ally' | 'enemy'; quota: number; plumeUsed: boolean; plumeFilled: boolean; gauge: number }

export const ALLY_SPAWN = [[0, 4], [1, 5], [0, 6], [1, 3], [0, 2], [1, 7]];
export const ENEMY_SPAWN = [[9, 5], [8, 4], [9, 3], [8, 6], [9, 7], [8, 2], [9, 1], [8, 8]];

/** Stage map: retry a few noise seeds keeping the hand-placed features; flatten as the last resort so every spawn reaches every enemy spawn. */
export function stageGrid(n: number, seed = STAGES[n].seed): Grid {
  const spawns = (g: Grid) => [...ALLY_SPAWN, ...ENEMY_SPAWN].map(([x, y]) => idx(g, x, y));
  let g!: Grid;
  for (let k = 0; k < 8; k++) {
    g = makeGrid(seed + k * 7919, STAGES[n].features);
    if (connected(g, spawns(g))) return g;
  }
  relax(g);
  return g;
}

export function createStage(c: Campaign, n: number, mapSeed?: number): Stage {
  const def = STAGES[n], grid = stageGrid(n, mapSeed);
  const units = c.roster.map((r, i) => makeUnit(r.id, r.name, r.cls, 'ally', ALLY_SPAWN[i][0], ALLY_SPAWN[i][1], c.relics, !!r.hero));
  const foes: [ClassId, string][] = def.enemies.map(cls => [cls, CLASSES[cls].name]);
  if (c.stalker) foes[foes.length - 1] = ['stalker', 'Hel-Hound']; // the hound takes the last foe's place: harder, not hopeless
  if (n === 2 && c.faction) { const rival = RECRUITS[c.faction === 'a' ? 'b' : 'a']; foes.push([rival.cls, rival.name]); }
  foes.forEach(([cls, name], i) => units.push(makeUnit(`e${i}`, name, cls, 'enemy', ENEMY_SPAWN[i][0], ENEMY_SPAWN[i][1], def.level)));
  return { idx: n, grid, units, round: 1, phase: 'ally', quota: def.quota, plumeUsed: false, plumeFilled: false, gauge: 0 };
}

/** The training grounds (tutorial): a hand-set map and a throwaway band, outside the campaign. A raised plateau sits beside the first foe, a second foe holds a hill, Orm starts wounded so the priest has work. */
export const TRAINING_SEED = 5;
export function createTraining(): Stage {
  const w = 10, h = 10, height = Array<number>(w * h).fill(1);
  const raise = (x0: number, y0: number, x1: number, y1: number) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) height[y * w + x] = 2; };
  raise(4, 3, 5, 5); raise(7, 1, 9, 3);
  const spots = [[2, 4], [1, 4], [2, 5], [1, 5]];
  const units = newCampaign().roster.map((r, i) => makeUnit(r.id, r.name, r.cls, 'ally', spots[i][0], spots[i][1], 0, !!r.hero));
  const orm = units[2];
  orm.hp = Math.round(orm.maxHp * 0.6);
  const foes: [ClassId, number, number, number, number][] = [['brute', 6, 4, 26, 6], ['skirmisher', 8, 2, 16, 5], ['warlock', 8, 6, 18, 5]]; // class, x, y, hp, atk: gentle on purpose
  foes.forEach(([cls, x, y, hp, atk], i) => { const u = makeUnit(`e${i}`, CLASSES[cls].name, cls, 'enemy', x, y); u.hp = u.maxHp = hp; u.atk = atk; units.push(u); });
  return { idx: 0, grid: { w, h, height }, units, round: 1, phase: 'ally', quota: 30, plumeUsed: false, plumeFilled: false, gauge: 0 };
}

export const stageSin = (s: Stage) => s.units.reduce((a, u) => a + (u.team === 'enemy' ? u.sin : 0), 0);
export const quotaMet = (s: Stage) => s.plumeFilled || stageSin(s) >= s.quota;

export function outcome(s: Stage): 'win' | 'lose' | null {
  if (s.units.some(u => u.hero && !alive(u))) return 'lose';
  if (!s.units.some(u => u.team === 'ally' && alive(u))) return 'lose';
  if (!s.units.some(u => u.team === 'enemy' && alive(u))) return 'win';
  return null;
}

export interface Tick { unit: Unit; dmg: number }
/** Poison bites at the start of its victim's phase. ponytail: poison never kills (floors at 1 HP), so phase starts can't end a stage. */
function poisonTick(s: Stage, team: Unit['team']): Tick[] {
  const out: Tick[] = [];
  for (const u of s.units) if (u.team === team && alive(u) && u.poison > 0) {
    const dmg = Math.min(u.hp - 1, Math.max(1, Math.round(u.maxHp * POISON_PCT)));
    u.hp -= dmg; u.poison--;
    out.push({ unit: u, dmg });
  }
  return out;
}

/** Enemy phase begins: allies' stagger wears off, enemy poison ticks. */
export function beginEnemyPhase(s: Stage): Tick[] {
  s.phase = 'enemy';
  for (const u of s.units) if (u.team === 'ally') u.stagger = false;
  return poisonTick(s, 'enemy');
}

/** New round: enemies' stagger wears off, Soul Crush gauge decays, allies regen AP and take poison. */
export function startAllyPhase(s: Stage): Tick[] {
  s.phase = 'ally';
  s.round++;
  s.gauge = Math.max(0, s.gauge - GAUGE_DECAY);
  for (const u of s.units) if (u.team === 'enemy') u.stagger = false;
  for (const u of s.units) if (u.team === 'ally' && alive(u)) { regenAp(u); u.moved = u.acted = false; }
  return poisonTick(s, 'ally');
}

/** Priest heal: spends all AP, effect scales with AP spent. Also cures poison. */
export function heal(healer: Unit, target: Unit) {
  const amt = 6 + 5 * healer.ap;
  healer.ap = 0;
  healer.acted = healer.moved = true;
  const before = target.hp;
  target.hp = Math.min(target.maxHp, target.hp + amt);
  target.poison = 0;
  return target.hp - before;
}

/** Archer skill: a single poisoned shot outside the battle phase. Returns damage, or null if not allowed. */
export function venomArrow(s: Stage, a: Unit, t: Unit): number | null {
  if (CLASSES[a.cls].skill !== 'venom' || a.acted || a.ap < VENOM_AP || t.team === a.team || !alive(t) || !inRange(s.grid, a, t)) return null;
  a.ap -= VENOM_AP;
  a.acted = a.moved = true;
  const dmg = damage(a.atk, t.def, heightMult(s.grid, a, t));
  t.sin = Math.min(SIN_CAP, t.sin + Math.max(0, dmg - t.hp));
  t.hp = Math.max(0, t.hp - dmg);
  applyStatus(t, 'poison');
  return dmg;
}

/** What a's next battle-phase hit on t is multiplied by, before the chain: height, its share of a blow, and the AP a spell burns (+50% each). */
export const pressMult = (g: Grid, a: Unit, t: Unit) =>
  heightMult(g, a, t) * blowOf(a.id) * (CLASSES[a.cls].skill === 'spell' ? 1 + 0.5 * a.ap : 1);

/** What the selected unit's strike would do, for the hover preview. */
export function attackPreview(s: Stage, a: Unit, t: Unit) {
  const dh = hAt(s.grid, a) - hAt(s.grid, t), mult = heightMult(s.grid, a, t);
  const joiners = s.units.filter(u => u.team === 'ally' && alive(u) && (u === a || !u.acted) && inRange(s.grid, u, t)).length;
  return { dmg: damage(a.atk, t.def, pressMult(s.grid, a, t)), mult, dh, rangeBonus: rangeBonus(s.grid, a.cls, a, t), joiners };
}

/** Destiny Plume: once per stage, non-hero ally. Boost, full party heal, fills quota, cures/blocks statuses; the ally dies when the battle ends. */
export function usePlume(c: Campaign, s: Stage, u: Unit): boolean {
  if (s.plumeUsed || u.hero || u.team !== 'ally' || !alive(u)) return false;
  s.plumeUsed = s.plumeFilled = u.plumed = true;
  c.plumeUses++;
  u.atk *= 2; u.def += 5; u.ap = MAX_AP; u.moved = u.acted = false;
  u.poison = 0; u.stagger = false;
  for (const a of s.units) if (a.team === 'ally' && alive(a)) a.hp = a.maxHp;
  return true;
}

export type Fate = 'plume' | 'fallen' | 'standing';
/** Close out a won stage: plume-bound allies die forever; knocked-out allies recover. Quota reward or stalker penalty, advance. */
export function endStage(c: Campaign, s: Stage) {
  const met = quotaMet(s);
  const fates = s.units.filter(u => u.team === 'ally').map(u => ({ name: u.name, fate: (u.plumed ? 'plume' : alive(u) ? 'standing' : 'fallen') as Fate }));
  const lost = fates.filter(f => f.fate === 'plume').map(f => f.name);
  c.roster = c.roster.filter(r => !s.units.some(u => u.id === r.id && u.plumed));
  if (met) c.relics++;
  c.stalker = !met;
  c.stage++;
  return { met, lost, fates, sin: stageSin(s) };
}

export type Ending = 'best' | 'atonement' | 'dark' | 'gameover';
export function ending(plumeUses: number, heroDead = false): Ending {
  if (heroDead || plumeUses >= 4) return 'gameover';
  return plumeUses === 0 ? 'best' : plumeUses === 1 ? 'atonement' : 'dark';
}

// ---------- enemy AI ----------

export interface AiEvent { id: string; from: number; to: number; targetId?: string; dmg?: number; poisoned?: boolean }

/** One enemy acts: if it can reach an attack position, strike the weakest reachable foe (high ground preferred); else close in on the nearest. */
export function enemyAct(s: Stage, e: Unit): AiEvent {
  const g = s.grid, foes = s.units.filter(u => u.team === 'ally' && alive(u));
  const from = idx(g, e.x, e.y), walk = pathDist(g, foes.map(f => idx(g, f.x, f.y)));
  let best = { tile: from, score: -Infinity, foe: undefined as Unit | undefined };
  for (const tile of moveRange(g, s.units, e).keys()) {
    const p = { x: tile % g.w, y: Math.floor(tile / g.w) };
    const near = -Math.min(99, walk[tile]); // no target: close in along walkable ground, not as the crow flies
    if (near > best.score) best = { tile, score: near, foe: undefined };
    for (const f of foes) if (canHit(g, e.cls, p, f)) {
      const score = 1000 - f.hp + dist(p, f) + g.height[tile] * 0.5; // prefer the weakest; ranged units stand back
      if (score > best.score) best = { tile, score, foe: f };
    }
  }
  e.x = best.tile % g.w; e.y = Math.floor(best.tile / g.w);
  const ev: AiEvent = { id: e.id, from, to: best.tile };
  if (best.foe) {
    ev.targetId = best.foe.id;
    ev.dmg = damage(e.atk, best.foe.def, heightMult(g, e, best.foe));
    best.foe.hp = Math.max(0, best.foe.hp - ev.dmg);
    if (CLASSES[e.cls].poisons) ev.poisoned = applyStatus(best.foe, 'poison');
  }
  return ev;
}

export function enemyTurn(s: Stage): AiEvent[] {
  beginEnemyPhase(s);
  const ev: AiEvent[] = [];
  for (const e of s.units.filter(u => u.team === 'enemy' && alive(u))) {
    if (outcome(s)) break;
    ev.push(enemyAct(s, e));
  }
  return ev;
}
