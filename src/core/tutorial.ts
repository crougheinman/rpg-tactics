// Stage-1 coaching: a few short tips, each shown until the player has done what it describes, then never again.
// Pure (no DOM): the store is anything with getItem/setItem, so tests can pass a fake.
export type Tip = 'select' | 'move' | 'attack' | 'battle';
export interface Ctx { stage: number; sel: boolean; moved: boolean; acted: boolean; foeInRange: boolean }

const KEY = 'plume-tutorial';
export const TIPS: Record<Tip, { pc: string; touch: string }> = {
  select: { pc: 'Click one of your units to select it.', touch: 'Tap one of your units to select it.' },
  move: { pc: 'Cyan tiles show where it can walk. Click one to move there. Esc steps back.', touch: 'Cyan tiles show where it can walk. Tap one to move there. Back steps back.' },
  attack: {
    pc: 'A red-marked foe is in reach. Hover it to read the odds, then click to strike. Higher ground adds 15% damage. Wait (W) skips the attack.',
    touch: 'A red-marked foe is in reach. Tap it to read the odds, tap again to strike. Higher ground adds 15% damage. Wait skips the attack.',
  },
  battle: {
    pc: 'Battle phase: every ally in reach gets a button (keys 1-9), and each press is one blow. Presses less than 1.5 s apart build a chain, +15% damage per link. You have six seconds. A full Soul Crush bar unlocks Space.',
    touch: 'Battle phase: every ally in reach gets a button, and each tap is one blow. Taps less than 1.5 s apart build a chain, +15% damage per link. You have six seconds. A full Soul Crush bar unlocks its button.',
  },
};

export class Tutorial {
  private done: Set<Tip>;
  private off: boolean;
  constructor(private store: Pick<Storage, 'getItem' | 'setItem'>) {
    let v: { done?: Tip[]; off?: boolean } = {};
    try { v = JSON.parse(store.getItem(KEY) ?? '{}') ?? {}; } catch { /* a corrupt save just restarts the tips */ }
    this.done = new Set(v.done ?? []);
    this.off = !!v.off;
  }
  private save() { this.store.setItem(KEY, JSON.stringify({ done: [...this.done], off: this.off })); }
  private finish(t: Tip) { if (!this.done.has(t)) { this.done.add(t); this.save(); } }
  skip() { this.off = true; this.save(); }

  /** The tip to show for this moment, or null. Marks tips complete as their action happens. */
  tip(c: Ctx): Tip | null {
    if (this.off || c.stage !== 0) return null;
    if (c.sel) this.finish('select');
    if (c.moved || c.acted) this.finish('move');
    if (c.acted) this.finish('attack');
    if (!this.done.has('select')) return 'select';
    if (!c.sel || c.acted) return null;
    if (c.foeInRange && !this.done.has('attack')) return 'attack';
    return !this.done.has('move') && !c.moved ? 'move' : null;
  }

  /** The battle-phase explainer: given once, when the first phase is about to start (the timer is running during the phase, so it comes before). */
  battle(stage: number): boolean {
    if (this.off || stage !== 0 || this.done.has('battle')) return false;
    this.finish('battle');
    return true;
  }
}
