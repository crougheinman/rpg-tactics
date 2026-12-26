// Elemental Convergence, Orm's isolated Soul Crush: the phase boundaries and the sixteen hits, as pure data (no DOM, no Three).
// Frames are 1/30 s steps, 0 to END (5 s). elemental.ts (tables and effects), painted/orm-crush.ts (the clip) and the scene's wiring all read the same numbers from here.

export const PLANT = 0, STRIKE = 11, CHANNEL = 21, SWEEP = 31, LOCK = 56, BARRAGE = 66, PIVOT = 101, ASCEND = 106, HOLD = 119, SLASH = 129, DETONATE = 135, RECOVER = 141, END = 150;

/** The four orbs in the order they fly: fire (crimson), ice (cyan), lightning (violet and gold), wind (emerald). */
export const ELEMENTS = ['fire', 'ice', 'lightning', 'wind'] as const;
/** Orb i is flicked off its magic circle on FLICKS[i], seen in flight for FLIGHT frames and first lands on FLICKS[i] + FLIGHT; its three ticks land 2 frames apart. */
export const FLIGHT = 3, FLICKS = [66, 75, 83, 92], LANDS = FLICKS.map(f => f + FLIGHT);

/** One of the sixteen hits: the frame it lands on, its share of the damage and heavy = a hit-stop and a harder shake on it. */
export interface Hit { f: number; weight: number; heavy?: true }
export const HITS: Hit[] = [
  ...LANDS.flatMap(f => [0, 2, 4].map(d => ({ f: f + d, weight: 1 }))), // 1-12 four orbs, three ticks each: 69 71 73 | 78 80 82 | 86 88 90 | 95 97 99
  { f: 135, weight: 3, heavy: true }, { f: 138, weight: 2 }, { f: 139, weight: 2 }, { f: 140, weight: 2 }, // 13-16 the pillar
];

/** The frame the figures and loose sparks SHOW on raw frame f: a 2-frame stop on the first tick of every orb (the frame after it repeats it) and three frames on the detonation (135-137 hold 135). Never above f, never going back. The camera, quake and flashes keep running on raw f. */
export const clock = (f: number) => f >= 135 && f <= 137 ? 135 : LANDS.includes(f - 1) ? f - 1 : f;
