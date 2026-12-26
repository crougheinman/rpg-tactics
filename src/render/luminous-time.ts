// Luminous Drift, Ylva's isolated Soul Crush: the phase boundaries and the ten hits, as pure data (no DOM, no Three).
// Frames are 1/30 s steps, 0 to END (5 s). luminous.ts (tables and effects), painted/ylva-crush.ts (the clip) and the scene's wiring all read the same numbers from here.

export const UNFURL = 0, WINDUP = 13, ASCENT = 23, VOLLEY = 31, PIVOT = 71, APEX = 76, DRAW = 86, RELEASE = 106, TRAVEL = 113, IMPACT = 123, DISPERSE = 129, DESCENT = 137, RISE = 145, END = 150;

/** The five volley arrows: nocked and drawn over 8 frames each, loosed on SHOTS[i], seen in flight for FLIGHT frames and landing on SHOTS[i] + FLIGHT. */
export const FLIGHT = 3, SHOTS = [38, 46, 54, 62, 70], LANDS = SHOTS.map(f => f + FLIGHT);
/** The finishing arrow: loosed on RELEASE, a beam in flight until it lands on IMPACT. */
export const FINAL = { from: RELEASE, to: IMPACT };

/** One of the ten hits: the frame it lands on, its share of the damage and heavy = a hit-stop and a harder shake on it. */
export interface Hit { f: number; weight: number; heavy?: true }
export const HITS: Hit[] = [
  { f: 41, weight: 1 }, { f: 43, weight: 1 }, // arrow 1 pins twice
  { f: 49, weight: 1 }, { f: 51, weight: 1 }, // arrow 2
  { f: 57, weight: 1 }, { f: 59, weight: 1 }, // arrow 3
  { f: 65, weight: 1 }, { f: 67, weight: 1 }, // arrow 4
  { f: 73, weight: 1 }, // arrow 5
  { f: 123, weight: 6, heavy: true }, // 10 the finishing arrow
];

/** The frame the figures and loose sparks SHOW on raw frame f: a one-frame stop on every volley landing, three frames on the finishing arrow (123-125 hold 123). Never above f, never going back. The camera, quake and flashes keep running on raw f. */
export const clock = (f: number) => f >= 123 && f <= 125 ? 123 : LANDS.includes(f - 1) ? f - 1 : f;
