// How fast a character attacks in the battle phase, and which attack comes next. Pure: main.ts feeds it the phase's clock, ui.ts draws it.

/** One line per character (unit id) that does not strike as fast as the button is pressed. lock: seconds the button rests after a press (its animation is 1 s
 *  long); moves: attacks played in turn, one per press (the art: a `combo` in its PaintedSpec). Everyone else: no lock, the one plain attack. */
export const ATTACK: Record<string, { lock: number; moves: number }> = {
  wylfred: { lock: 1, moves: 4 },
};

/** Make one per stage: the move carries over from one battle phase to the next, the lock does not (each phase has its own clock t, in seconds). */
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
