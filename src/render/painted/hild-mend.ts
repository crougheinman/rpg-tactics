// Hild's part in mending an ally on the field: MEND (30) frames from the rest pose back to it. She lifts the sun staff and stirs the air with it, eyes shut, while the circle draws itself under the ally, bows it to
// them as the light lands (LAND) and lets it sink. Circle, light and motes are the scene's (../mend.ts). Her battle attack is hild-attack.ts, the Soul Crush keeps the plain `attack`.
import { LAND, MEND } from '../mend';
import { ELIN, EOUT, Pt } from '../keys';
import type { Clip, Rig } from './engine';
import type { ComboMove } from './wylfred-combo';

const p = (o: Partial<Rig>) => o;
/** The staff's head going round over her: hand and angle; the near hand is held out over the ground. */
const stir = (x: number, y: number, ang: number, pull: number, o: Partial<Rig> = {}) => p({ hand: [x, y] as Pt, ang, pull, bob: -1, far: [1, -2], tip: -1, sway: [1, -1], shut: 1, ...o });
const bow = p({ hand: [22, 18], ang: -0.72, tip: 1, lean: 1, far: [2, -3], ff: [1, 0], pull: 1, sway: [-1, -2], tail: [1, 0], shut: 1 });

const mend: Clip = [[0, {}], [2, { hand: [23, 21], bob: 1, far: [0, 1], pull: 0.15 }], [4, stir(23, 17, -1.42, 0.45), EOUT], [6, stir(24, 17, -1.12, 0.6)], [8, stir(24, 15, -1.3, 0.75, { sway: [0, -2] })], [10, stir(23, 15, -1.62, 0.6, { sway: [2, -1] })], [12, stir(23, 17, -1.42, 0.8, { sway: [2, -1] })],
  [14, stir(24, 15, -1.3, 1, { far: [1, -3], bob: 0 })], [LAND, bow, ELIN], [17, { ...bow, hand: [22, 19], bob: 1 }, ELIN], [18, { ...bow, hand: [22, 19], bob: 1, pull: 0.85 }], [21, { ...bow, hand: [22, 18], pull: 0.45, sway: [0, -1] }],
  [24, { hand: [23, 17], ang: -1.15, far: [1, -1], pull: 0.25, sway: [1, 0] }], [26, { hand: [23, 21], br: 1 }], [28, {}], [MEND - 1, {}]];
export const hildMend: Clip[] = [mend];

const none = Array<number>(MEND).fill(0);
export const hildMove: ComboMove[] = [{ lift: none, slide: none, cast: true }];
