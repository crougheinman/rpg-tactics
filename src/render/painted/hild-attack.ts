// Hild's part in her battle-phase blast: CAST (36) frames from the rest pose back to it. She plants herself and holds the sun staff before her, eyes shut, while light runs into it and a wind from below blows her
// hair up over her head; she draws the staff back, throws it out level (RELEASE) and is shoved back by what leaves it; the hair comes down last. Motes, wind, blast and dust are the scene's (../hild-blast.ts).
import { CAST, RELEASE } from '../hild-blast';
import { ELIN, EOUT, Ease, Key } from '../keys';
import type { Clip, Rig } from './engine';
import type { ComboMove } from './wylfred-combo';

/** A key whose hair is blown up by `up`; its flutter runs with the frames. */
const k = (f: number, up: number, o: Partial<Rig>, ease?: Ease): Key<Rig> => [f, { ...o, wind: [up, f] }, ease];
const brace: Partial<Rig> = { hand: [22, 18], ang: -1.12, tip: 0, bob: 4, head: [0, 1], lean: 1, far: [2, -2], ff: [1, 0], nf: [-1, 0], shut: 1 };
const coil: Partial<Rig> = { ...brace, hand: [22, 15], ang: -1.42, tip: 0, lean: 0, far: [1, -4], pull: 1 };
const thrust: Partial<Rig> = { hand: [21, 18], ang: -0.06, tip: 5, bob: 4, head: [1, 1], lean: 2, far: [-1, -2], ff: [2, 0], nf: [-1, 0], tail: [-1, 0], pull: 1 };
const shove: Partial<Rig> = { ...thrust, hand: [20, 18], ang: -0.12, lean: 0, far: [-2, -3] };

const attack: Clip = [k(0, 0, {}), k(2, 0, { hand: [23, 21], bob: 1, far: [0, 1] }), k(5, 0.3, { ...brace, bob: 2, pull: 0.3 }, EOUT), k(8, 0.62, { ...brace, bob: 3, pull: 0.5 }), k(11, 0.85, { ...brace, hand: [22, 17], pull: 0.7 }), k(14, 1, { ...brace, hand: [22, 18], pull: 0.9 }),
  k(16, 1, { ...coil, lean: 0 }, EOUT), k(RELEASE - 2, 1, { ...coil, bob: 5, lean: -1 }), k(RELEASE - 1, 1, { ...thrust, hand: [21, 17], ang: -0.6, tip: 3, lean: 1 }, ELIN), k(RELEASE, 1, thrust, ELIN), k(20, 1, shove, ELIN), k(21, 1, { ...shove, lean: -1 }, ELIN), k(22, 1, { ...shove, pull: 0 }, ELIN),
  k(24, 0.92, { ...shove, pull: 0 }), k(28, 0.55, { ...shove, pull: 0, bob: 2, head: [0, 1], lean: 1, far: [-1, -1], nf: [0, 0] }), k(31, 0.28, { hand: [22, 17], ang: -0.8, tip: 2, bob: 1, lean: 1, far: [0, -1], ff: [1, 0] }), k(33, 0, { hand: [23, 21], br: 1 }), k(34, 0, {}), k(CAST - 1, 0, {})];
export const hildAttack: Clip[] = [attack];

const none = Array<number>(CAST).fill(0);
export const hildAttackMove: ComboMove[] = [{ lift: none, slide: none, cast: true }];
