// Blackwing Hex, Svala's isolated Soul Crush: the phase boundaries and the eighteen hits, as pure data (no DOM, no Three).
// Frames are 1/30 s steps, 0 to END (5 s). blackwing.ts (tables and effects), painted/svala-crush.ts (the clip) and the scene's wiring all read the same numbers from here.

export const INVOKE = 0, SIGIL = 13, FEATHERS = 25, VOLLEY = 31, SPIN = 63, SUMMON = 69, SHRED = 81, FOCUS = 106, HOLD = 116, SNAP = 125, BURST = 131, RECOVER = 139, END = 150;

/** The three staff motions (left-to-right, right-to-left, a forward thrust) each loose a stream of crows on STREAMS[i]; they are seen in flight for FLIGHT frames, land on STREAMS[i] + FLIGHT and pierce twice (the second 2 frames later). */
export const FLIGHT = 3, STREAMS = [34, 46, 58], LANDS = STREAMS.map(f => f + FLIGHT);

/** One of the eighteen hits: the frame it lands on, its share of the damage and heavy = a hit-stop and a harder shake on it. */
export interface Hit { f: number; weight: number; heavy?: true }
export const HITS: Hit[] = [
  ...LANDS.flatMap(f => [0, 2].map(d => ({ f: f + d, weight: 1 }))), // 1-6 the crow streams: 37 39 | 49 51 | 61 63
  ...[83, 86, 89, 92, 95, 98, 101, 103, 105].map(f => ({ f, weight: 1 })), // 7-15 the swarm tornado shreds
  { f: 131, weight: 3, heavy: true }, { f: 135, weight: 2 }, { f: 137, weight: 2 }, // 16-18 the detonation
];

/** The frame the figures and loose sparks SHOW on raw frame f: a one-frame stop on each stream's first pierce, three frames on the detonation (131-133 hold 131). Never above f, never going back. The camera, quake and flashes keep running on raw f. */
export const clock = (f: number) => f >= 131 && f <= 133 ? 131 : LANDS.includes(f - 1) ? f - 1 : f;
