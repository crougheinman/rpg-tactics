// How fast and how often a character attacks in the battle phase, and which attack comes next. Pure: main.ts feeds it the phase's clock, ui.ts draws it.

/** One line per character (unit id) that does not strike as fast as the button is pressed. lock: seconds the button rests after a press (a move is
 *  1 s long; a press before that cuts its settling back to rest); moves: attacks played in turn, one per press (the art: a `combo` in its PaintedSpec), and the
 *  presses it has in a battle phase (Hild's `combo` holds her mending on the field, too, which is no press); blow: a hit's share of its full damage (tuned with sim.test.ts). Everyone else: no lock, the one plain attack, the presses of its
 *  class, whole blows. gauge: what a hit adds to the Soul Crush gauge, if not battle.ts GAUGE_PER_HIT. hits: a spell whose damage lands in that many parts (render/casts.ts), all of it a single press and a single hit for the rules; the lock is the length of the cast. */
export const ATTACK: Record<string, { lock: number; moves: number; blow?: number; gauge?: number; hits?: number }> = {
  wylfred: { lock: 0.8, moves: 4, blow: 0.6, gauge: 10 }, // a swordsman has 2 presses: four lighter blows, which fill the Soul Crush gauge as much as two
  ylva: { lock: 1, moves: 3 },
  orm: { lock: 1.2, moves: 1, hits: 4 }, // a mage's single press: four orbs
  hild: { lock: 1.2, moves: 1, hits: 1 }, // a priest's single press: a blast of light
  svala: { lock: 1.2, moves: 1, hits: 3 }, // a mage's: three crows
};

/** Presses per battle phase: one per combo move, or else the class's pips. */
export const pipsFor = (id: string, classPips: number) => ATTACK[id]?.moves ?? classPips;
/** What one of its hits is multiplied by. */
export const blowOf = (id: string) => ATTACK[id]?.blow ?? 1;
/** What one of its hits adds to the Soul Crush gauge. */
export const gaugeOf = (id: string, perHit: number) => ATTACK[id]?.gauge ?? perHit;

/** Make one per stage (a Soul Crush shows the last move, but is no press: it takes none and locks nothing): the move carries over from one battle phase to the next, the lock does not (each phase has its own clock t, in seconds). */
export class Attacks {
  private count = new Map<string, number>();
  private free = new Map<string, number>();
  constructor(private table = ATTACK) {}
  /** The move the next press plays, from 0. */
  next(id: string) { return (this.count.get(id) ?? 0) % (this.table[id]?.moves ?? 1); }
  /** The part of the lock still to run, 1 to 0; a press is only good at 0. */
  wait(id: string, t: number) { const { lock } = this.table[id] ?? { lock: 0 }; return lock ? Math.max(0, ((this.free.get(id) ?? 0) - t) / lock) : 0; }
  /** An accepted press at t: locks the button and returns the move to play. */
  take(id: string, t: number) {
    const move = this.next(id);
    this.count.set(id, move + 1);
    this.free.set(id, t + (this.table[id]?.lock ?? 0));
    return move;
  }
  /** Ends every lock: a new phase, or a Soul Crush that outlasted them. */
  unlock() { this.free.clear(); }
}
