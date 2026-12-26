// Ruinous Grudge, Aldric's isolated Soul Crush: the phase boundaries and the sixteen hits, as pure data (no DOM, no Three).
// Frames are 1/30 s steps, 0 to END (5 s). grim.ts (tables and effects), painted/aldric-grim.ts (the clip) and the scene's wiring all read the same numbers from here.

export const CHARGE = 0, DASH = 7, RAM = 15, CUT1 = 18, CUT2 = 28, CUT3 = 38, CROSS = 48, THROW = 53, RELEASE = 57, BURST = 62, LEAP = 86, APPEAR = 91, HANG = 98, DIVE = 113, SEVER = 122, LAND = 130, RISE = 141, END = 150;

/** One of the sixteen hits: the frame it lands on, its share of the damage (the total is split in these proportions) and heavy = a short freeze and a harder shake on it. */
export interface Hit { f: number; weight: number; heavy?: true }
export const HITS: Hit[] = [
  { f: 15, weight: 2, heavy: true }, // 1 shoulder ram
  { f: 22, weight: 1 }, { f: 24, weight: 1 }, // 2-3 slash 1
  { f: 32, weight: 1 }, { f: 34, weight: 1 }, // 4-5 slash 2
  { f: 42, weight: 2, heavy: true }, { f: 45, weight: 1 }, // 6-7 launcher
  { f: 65, weight: 1 }, { f: 67, weight: 1 }, { f: 73, weight: 1 }, { f: 75, weight: 1 }, { f: 81, weight: 1 }, { f: 83, weight: 1 }, // 8-13 three zaps, two ticks each
  { f: 116, weight: 1 }, { f: 119, weight: 1 }, { f: 121, weight: 4, heavy: true }, // 14-16 the X
];
/** The electric sphere pulses (the first frame of each zap pair). */
export const ZAPS = [65, 73, 81];

/** The frame the figures and loose sparks SHOW on raw frame f: the 2-3 frame hit-stops hold 15, 42 and 121; the camera, quake, flashes and the X slice keep running on raw f. Never above f, never going back. */
export const clock = (f: number) => f >= 15 && f <= 17 ? 15 : f === 43 ? 42 : f >= 121 && f <= 124 ? 121 : f;
