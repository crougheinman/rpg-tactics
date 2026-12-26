// Sanctified Verdict, Hild's isolated Soul Crush: the phase boundaries and the twelve hits, as pure data (no DOM, no Three).
// Frames are 1/30 s steps, 0 to END (5 s). sanctified.ts (tables and effects), painted/hild-crush.ts (the clip) and the scene's wiring all read the same numbers from here.

export const PRAYER = 0, RAISE = 13, SURGE = 25, STEP = 31, SEAL = 47, BARRAGE = 61, GATHER = 89, LEVITATE = 96, SOLAR = 109, COMMAND = 123, PILLAR = 129, TOUCHDOWN = 137, END = 150;

/** Six ribbons of light lance from the upper halo into the ground sigil: ribbon i is loosed on RIBBONS[i], is seen in flight for FLIGHT frames and lands on RIBBONS[i] + FLIGHT. */
export const FLIGHT = 3, RIBBONS = [61, 66, 71, 76, 81, 85], LANDS = RIBBONS.map(f => f + FLIGHT);

/** One of the twelve hits: the frame it lands on, its share of the damage and heavy = a hit-stop and a harder shake on it. */
export interface Hit { f: number; weight: number; heavy?: true }
export const HITS: Hit[] = [
  { f: 64, weight: 1 }, { f: 66, weight: 1 }, // ribbons 1 and 2 sear twice
  { f: 69, weight: 1 }, { f: 71, weight: 1 },
  { f: 74, weight: 1 }, { f: 79, weight: 1 }, { f: 84, weight: 1 }, { f: 88, weight: 1 }, // 1-8: ribbons 3-6 once each
  { f: 129, weight: 3, heavy: true }, { f: 132, weight: 2 }, { f: 134, weight: 2 }, { f: 136, weight: 2 }, // 9-12 the pillar
];

/** The frame the figures and loose sparks SHOW on raw frame f: a one-frame stop on each ribbon's landing, three frames on the pillar (129-131 hold 129). Never above f, never going back. The camera, quake and flashes keep running on raw f. */
export const clock = (f: number) => f >= 129 && f <= 131 ? 129 : LANDS.includes(f - 1) ? f - 1 : f;
