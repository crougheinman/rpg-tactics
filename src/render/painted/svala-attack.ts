// Svala's battle-phase attack: CAST (36) frames from the rest pose back to it. A deep crouch, a high backflip (the engine turns her, COMBO_MOVE's lift and slide carry her), and out of the spin her free
// hand flings a crow at the target on each of RELEASES. Crows, dust and smoke are the scene's (../crows.ts). The Soul Crush keeps her plain `attack`: this one is too long for its blow.
import { CAST } from '../crows';
import { EIN, ELIN, EOUT, Key, Pt, track } from '../keys';
import type { ComboMove } from './wylfred-combo';
import type { Clip, Rig } from './engine';

const UP = -Math.PI / 2, p = (o: Partial<Rig>) => o;
const base = p({ bob: 0, lean: 0, br: 0, head: [0, 0], hand: [12, 19], ang: UP, far: [0, 0], nf: [0, 0], ff: [0, 0], sway: [0, 0], tail: [0, 0], tip: 0, shut: 0, two: 0, back: 0 });

/** Her own use of the Rig: two = knees drawn up (0-1), back = the free arm: 1 cocked, 2 flung out at the target. */
const crouch = p({ bob: 6, lean: 1, head: [1, 1], hand: [12, 17], ang: UP - 0.12, tip: -2, far: [-2, 0], nf: [-1, 0], ff: [1, 0], sway: [-1, 0], tail: [0, 1] });
const spring = p({ bob: -1, lean: -1, hand: [12, 17], ang: UP - 0.1, tip: 4, far: [1, -3], nf: [1, 0], ff: [-1, 0], sway: [1, 1], tail: [1, 2] });
const tuck = p({ two: 1, bob: 1, head: [1, 1], hand: [12, 19], ang: UP - 0.1, tip: 5, far: [0, -1], tail: [1, -2], sway: [-1, 0], back: 1 });
const fling = p({ ...tuck, back: 2, head: [0, 1], lean: 0 });
const land = p({ ...crouch, bob: 5, far: [1, -2] });

const keys: Key<Partial<Rig>>[] = [[0, {}], [2, { bob: 1, br: 1, hand: [12, 18] }], [4, { ...crouch, bob: 4 }], [6, crouch, EOUT], [7, { ...crouch, bob: 5 }], [8, spring, ELIN], [10, { ...spring, bob: 0 }], [12, tuck], [14, fling, ELIN], [15, { ...fling, lean: 1 }], [16, tuck, ELIN], [17, fling, ELIN], [18, { ...fling, lean: 1 }], [19, tuck, ELIN],
  [20, fling, ELIN], [21, { ...fling, lean: 1 }], [22, { ...tuck, back: 0, sway: [1, 0] }, ELIN], [24, { ...spring, bob: 0, lean: 0, two: 0.5, sway: [3, 0] }], [25, { ...spring, bob: 0, lean: 0, tail: [-1, -2] }], [26, { bob: 0, far: [1, -2], tail: [0, -2] }, ELIN], [27, { ...land, bob: 4 }, ELIN], [28, land], [29, land], [32, { bob: 1, nf: [-1, 0] }], [33, {}, EIN], [35, {}]];
const pose = track(base, keys, ['shut', 'back']), SPIN: Pt = [9, 25];
/** A key for every frame: the turn and the sparks' clock (pull; round once like the idle's) run evenly through all the others. */
const flip: Clip = Array.from({ length: CAST }, (_, i): Key<Rig> => [i, { ...pose(i), flip: Math.min(4, Math.max(0, (4 * (i - SPIN[0])) / (SPIN[1] - SPIN[0]))), pull: (30 * i) / (CAST - 1) }, ELIN]);
export const svalaAttack: Clip[] = [flip];

const frames = (f: (i: number) => number) => Array.from({ length: CAST }, (_, i) => Math.max(0, Math.round(f(i))));
/** In the air from 8 to 26, 16 px up on 17; she drifts back, and shuffles up again as she rises from the landing. */
export const svalaMove: ComboMove[] = [{ lift: frames(i => 16 * (1 - ((i - 17) / 10) ** 2)), slide: frames(i => Math.min(6, 0.35 * (i - 7), 35 - i)), cast: true }];
