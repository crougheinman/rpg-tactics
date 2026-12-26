import { gaugeOf, pipsFor } from './combo';
import { CLASSES, GAUGE_MAX, Grid, SIN_CAP, Unit, alive, applyStatus, damage, heightMult, inRange, pressMult } from './game';

export interface Hit { unitId: string; dmg: number; chain: number; overkill: number; crush: boolean; stagger?: boolean }
/** The slice of a Stage a battle phase needs; the Soul Crush gauge lives here so it persists across phases. */
export interface Arena { grid: Grid; units: Unit[]; gauge: number }

export const DURATION = 6, CHAIN_WINDOW = 1.5, GAUGE_PER_HIT = 20, STAGGER_CHAIN = 3;
export const chainMult = (chain: number) => 1 + 0.15 * (chain - 1);

/**
 * Real-time battle phase against one target. The UI feeds press(unitId, t) / soulCrush(t)
 * with t = seconds of (visible) phase time; nothing here reads a clock.
 */
export class BattlePhase {
  pips: Record<string, number> = {};
  joined = new Set<string>();
  allies: Unit[];
  chain = 0;
  crushUsed = false;
  private lastHit = -Infinity;
  private finished = false;

  constructor(public arena: Arena, public target: Unit, public leader: Unit) {
    this.allies = arena.units.filter(u => u.team === 'ally' && alive(u));
    for (const a of this.allies) this.pips[a.id] = this.canJoin(a) ? pipsFor(a.id, CLASSES[a.cls].pips) : 0;
  }

  get gauge() { return this.arena.gauge; }

  canJoin(a: Unit) {
    return alive(a) && (!a.acted || a === this.leader) && inRange(this.arena.grid, a, this.target);
  }

  get crushReady() { return this.arena.gauge >= GAUGE_MAX && !this.crushUsed; }

  over(t: number) {
    return this.finished || t >= DURATION || (!Object.values(this.pips).some(p => p > 0) && !this.crushReady);
  }

  /** What a press at t would deal: its chain link and the AP a spell burns included. press() deals exactly this. */
  forecast(a: Unit, t: number) {
    return damage(a.atk, this.target.def, pressMult(this.arena.grid, a, this.target) * chainMult(this.chainAt(t)));
  }

  press(id: string, t: number): Hit | null {
    const a = this.allies.find(u => u.id === id);
    if (!a || this.over(t) || !this.pips[id]) return null;
    this.pips[id]--;
    this.joined.add(id);
    const dmg = this.forecast(a, t);
    if (CLASSES[a.cls].skill === 'spell') a.ap = 0; // the spell burned it all
    const h = this.hit(id, dmg, t, false);
    if (a.cls === 'knight' && h.chain >= STAGGER_CHAIN && applyStatus(this.target, 'stagger')) h.stagger = true;
    return h;
  }

  soulCrush(t: number): Hit | null {
    if (this.over(t) || !this.crushReady) return null;
    this.crushUsed = true;
    this.arena.gauge = 0;
    const atk = this.allies.filter(a => this.joined.has(a.id)).reduce((s, a) => s + a.atk, 0);
    const mult = 1.5 * heightMult(this.arena.grid, this.leader, this.target);
    return this.hit(this.leader.id, damage(atk, this.target.def, mult * chainMult(this.chainAt(t))), t, true);
  }

  /** The chain link a hit at t would be. */
  private chainAt(t: number) { return t - this.lastHit <= CHAIN_WINDOW ? this.chain + 1 : 1; }

  private hit(unitId: string, dmg: number, t: number, crush: boolean): Hit {
    this.chain = this.chainAt(t);
    this.lastHit = t;
    const overkill = Math.max(0, dmg - this.target.hp); // hitting a corpse is all overkill
    this.target.hp = Math.max(0, this.target.hp - dmg);
    this.target.sin = Math.min(SIN_CAP, this.target.sin + overkill);
    if (!crush) this.arena.gauge = Math.min(GAUGE_MAX, this.arena.gauge + gaugeOf(unitId, GAUGE_PER_HIT));
    return { unitId, dmg, chain: this.chain, overkill, crush };
  }

  /** Ends the phase: participants spend their action; a surviving target retaliates once on the leader. */
  finish() {
    if (this.finished) return { retaliation: null };
    this.finished = true;
    for (const a of this.allies) if (this.joined.has(a.id) || a === this.leader) a.acted = a.moved = true;
    const t = this.target, l = this.leader, g = this.arena.grid;
    if (!alive(t) || !alive(l) || !inRange(g, t, l)) return { retaliation: null };
    const dmg = damage(t.atk, l.def, heightMult(g, t, l));
    l.hp = Math.max(0, l.hp - dmg);
    return { retaliation: { victim: l, dmg } };
  }
}
