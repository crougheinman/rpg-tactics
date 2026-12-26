// Arsenal of War, Bersi's isolated Soul Crush: the phase boundaries and the fourteen hits, as pure data (no DOM, no Three).
// Frames are 1/30 s steps, 0 to END (5 s). arsenal.ts (tables and effects), painted/bersi-crush.ts (the clip) and the scene's wiring all read the same numbers from here.

export const GUARD = 0, BASH = 9, THRUST = 19, SWAP1 = 29, WINDUP = 33, CLEAVE = 43, SWAP2 = 55, RUSH = 63, SWAP3 = 89, HIGH = 97, HOLD = 107, SUNDER = 119, CRATER = 126, SETTLE = 134, END = 150;

/** The weapon in his hands: 0 sword and shield, 1 great axe, 2 two hand axes, 3 bastard sword, back to 0 on the last swap. Each swap flashes on SWAPS[i] (the old weapon dissolves in sparks, the new one is clamped on the same frame). */
export const SWAPS = [30, 57, 92, 140];
export const weaponAt = (f: number) => f < SWAPS[0] ? 0 : f < SWAPS[1] ? 1 : f < SWAPS[2] ? 2 : f < SWAPS[3] ? 3 : 0;

/** One of the fourteen hits: the frame it lands on, its share of the damage and heavy = a harder shake on it. */
export interface Hit { f: number; weight: number; heavy?: true }
export const HITS: Hit[] = [
  { f: 13, weight: 2, heavy: true }, // 1 shield bash
  { f: 21, weight: 1 }, { f: 26, weight: 1 }, // 2-3 thrust, rising cut
  { f: 47, weight: 3, heavy: true }, { f: 51, weight: 3, heavy: true }, // 4-5 great axe cleave (launches the target back a little)
  { f: 67, weight: 1 }, { f: 72, weight: 1 }, // 6-7 right hook, left cross
  { f: 78, weight: 1 }, { f: 80, weight: 1 }, // 8-9 spinning double X-rend
  { f: 85, weight: 1 }, { f: 87, weight: 1 }, // 10-11 double uppercut, the target pops into the air
  { f: 122, weight: 2 }, { f: 124, weight: 2 }, { f: 126, weight: 5, heavy: true }, // 12-14 the sundering slash, the last at the bottom of the arc
];

/** How many raw frames the figures and loose sparks hold the SAME picture on: a hit-stop. [frame, total frames shown as that frame]: 2 on every heavy impact and 1 extra frame on each flurry blow, 3 on the last. */
export const STOPS: [number, number][] = [[13, 2], [47, 2], [51, 2], [67, 2], [72, 2], [78, 2], [80, 2], [85, 2], [87, 2], [126, 3]];
/** The frame the figures and loose sparks SHOW on raw frame f. Never above f, never going back. The camera, quake and flashes keep running on raw f. */
export const clock = (f: number) => { for (const [s, n] of STOPS) if (f >= s && f < s + n) return s; return f; };
