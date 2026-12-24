// Orm's part in his battle-phase spell: CAST (36) frames from the rest pose back to it. He lifts the staff and stirs the air over his head while the orbs take shape there, drops it at the target, and
// the staff kicks as each orb leaves (RELEASES). Circle, orbs, explosions and smoke are the scene's (../spell.ts). The Soul Crush keeps his plain `attack`: this one is too long for its blow.
import { CAST } from '../spell';
import { ELIN, EOUT, Pt, smooth } from '../keys';
import type { ComboMove } from './wylfred-combo';
import type { Clip, Rig } from './engine';

const UP = -Math.PI / 2, p = (o: Partial<Rig>) => o;
const rest = p({ pull: 0.8 * smooth(0, 0.25) - 0.3 }); // the crystal as on idle frame 0
const lift = p({ hand: [23, 13], ang: UP - 0.12, tip: -2, bob: 2, far: [-1, -2], nf: [-1, 0], ff: [1, 0], pull: 0.8, sway: [1, 0] });
/** Stirring: the staff's head goes round while the glow swells. */
const stir = (ang: number, x: number, y: number, pull: number, o: Partial<Rig> = {}) => p({ ...lift, hand: [x, y] as Pt, ang: UP + ang, pull, ...o });
const coil = p({ ...lift, hand: [21, 14], ang: UP - 0.3, lean: -2, bob: 2, far: [-2, -3], pull: 1, sway: [2, 0], shut: 1 });
const thrust = p({ hand: [21, 15], ang: -0.3, tip: -8, lean: 1, bob: 1, far: [-2, -1], nf: [-1, 0], ff: [2, 0], pull: 1, sway: [-2, -1] });
const kick = p({ ...thrust, hand: [20, 14], ang: -0.42, lean: 0, far: [-2, -2], sway: [-1, 0], tail: [-1, 0] }); // the shove of an orb leaving
const held = p({ ...thrust, pull: 0.55, sway: [-1, 0] });

const spell: Clip = [[0, rest], [2, { hand: [23, 19], ang: UP + 0.1, bob: 2, tip: 1, pull: 0.2, far: [0, 1] }], [4, { ...lift, pull: 0.6 }, EOUT], [6, stir(0.02, 23, 13, 0.9, { bob: 2 })], [8, stir(-0.1, 22, 14, 0.7, { bob: 1 })], [10, stir(-0.18, 22, 13, 1, { bob: 2 })], [12, stir(-0.04, 23, 14, 0.8, { bob: 1 })],
  [13, coil, ELIN], [14, { ...lift, hand: [22, 13], ang: -0.95, tip: -5, bob: 0, pull: 1, lean: 0 }, ELIN], [15, thrust, ELIN], [16, kick, ELIN], [18, held], [19, thrust, ELIN], [20, kick, ELIN], [22, held], [23, thrust, ELIN], [24, kick, ELIN], [26, held], [27, thrust, ELIN], [28, { ...kick, pull: 0.4, sway: [0, 0], tail: [0, 0] }, ELIN],
  [30, { hand: [23, 15], ang: -1.15, tip: -4, bob: 1, ff: [1, 0], pull: 0.2 }], [32, { ...rest, hand: [23, 18], ang: UP + 0.06, bob: 1, tip: 1 }], [34, rest], [35, rest]];
export const ormSpell: Clip[] = [spell];

const none = Array<number>(CAST).fill(0);
export const ormMove: ComboMove[] = [{ lift: none, slide: none, cast: true }];
