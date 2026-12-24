// Ylva's battle-phase combo: three shots played in turn, 30 frames each, from the rest pose back to it, so any may follow any. She lets go on RELEASE (9); the
// arrow itself, the wing of the third shot and its dust fly outside her 32 px frame, so the scene draws them (../arrow.ts), placed by COMBO_MOVE's `shot`.
import type { Wing } from '../arrow';
import { ELIN, EOUT, Pt, frames30 } from '../keys';
import type { ComboMove } from './wylfred-combo';
import type { Clip, Kit, PaintedSpec, Rig } from './engine';

/** Patch-only parts: Z the legs of the crouch (far knee up, near shin on the ground), Y the squat seen from behind, 1-4 her upper body turned away: to the right,
 *  right and away, away, left and away (her own PixelLab rotations, in the still's colours). Rig.back picks the view, 5 = the still mirrored. */
export const crouched: PaintedSpec['patch'] = {
  Z: [22, 6, ['..............KKKK....', '.............K7d77K...', '.............Kdqd77K..', '.............K777d7K..', '..............KKd77K..', '...............K7d3K..', '.KKKK..........Kd73K..', 'K37d3KKKKKKKK.K37dd7K.', 'KKKKKKKKKKKKKKKKKKKKKK']],
  Y: [26, 8, ['..KKK........KKK..', '.K733K......K337K.', '.K7333K....K3337K.', 'K7d33KK....KK33d7K', 'KKKKKK......KKKKKK']],
  1: [1, 9, ['....KK..........', '....KKKKK.......', '...K8ggggKKK....', '..KgGGGGGgggK...', '.K8GGGGGNNgGgK..', 'KghhGGGNNNgtngK.', 'KghhGhhNNgffgnK.', 'KghhhgnNGjwww8K.', 'KGwG8gnnhjmmkK..', 'KGGG11ggd1lg1K..',
    'K8ggfftl1KKK1K..', 'KKKgffgl1pa1yK..', 'KpkgG7gl11111K..', 'KkpGG7gG1111K...', '2Kw3t22al111K...', 'K8Kdd3aaaaaKK...', 'K8Kdd2222aaaK...', 'Ktttd3Kaa223kK..', 'Kttg33Kjww2aa7K.', '.KtK3K7ak22a7K..', '..KKaKKd72222K..', '..KaaKd7K33fK...', '..KaaK11K222K...', '.KaaKK1qaaad7K..', '.aaaKKhyyGKwwK..', 'KaaaKaKKKKKKK...']],
  2: [1, 8, ['.KK............', 'KUa..KKKKKKK...', 'UajKK88hhhhgK..', 'KUjK88hhGGGGhK.', 'KjK88hhGGnnnnGK', '.KKhhhhGGnnnn8K', '.KghhhhhhnnnhgK', '.Kj8hhhhhhhgG8K', '.KjGGGGGjjjjGhK', '.K8hGGgnmjj1ttK', '.KggGGgGhgfftaK', '.K88GG8hh8tKKKK',
    '.K88GG8hh88KkpK', '.K88GG88h88mpkK', '.K888GGg8h883kK', '.K8g8GGg8h8KddK', '.K88Ggggg8dd3K.', '.K88GgggggddKaK', 'KaK8h8888d3KywK', 'KfK88888d322kKK', 'Kf22gtt722aa3dK', 'Klaa2222aaaa33K', '.Kaaaaaaaaaa31K', '.KaaaaaaaaaaKqK', '.KaaaaaaaaaaKKK', '.KaaaaaaaaaKK..']],
  3: [2, 5, ['.KK.....KKKKKK......', '.KUK..KK888888K.....', '.KaUKKhhhh8hhh8K....', '..yyK8hhhh8hhhh8K...', '..Kua8hhhh88hhhh8K..', '...Ky8hhhh88hhhh8K..', '...Ky88hhh8888h88K..', '....Kjjhhh8888hkkK..', '...KfjjmmGGGyyyjjfK.', '...KftggGGgGGgGGtfK.',
    '...KfthGG88GGgGGtfKp', '....KthGG888G8GGtKkp', '....KtgGG888G8G8tKjw', '.....KgGG888G8G8KddK', 'K2....K8GG888G8Gg3dK', 'KgK..K28GG88GG8GgddK', '.K2m.Kaa8G88GG8G8tK.', '.KgKkKw27888Gh88t3K.', '.KgKK3a227888ggd2K3K', '.KmyKd7aaad88872aa3K', '..K3177aaa22222aaa1K', '..Kq1lKaaaaaaaaaaauK', '...KqkKaaaaaaaaaaaKK', '...KKmKaaaaaaaaaaaK.', '..KKp.KaaaaaaaaaaaK.']],
  4: [2, 6, ['......KKKKKKKK......', '.....KjUKG8888K.....', '.....KkaUKGG88gK....', '....KKapKnnGGh88K...', '...K8aukGGGGhh8hK...', '...KuUyKGnGh8hhhK...', '...UayyghhhK8hhhK...', '...KUakkjjjjGGGGGK..', '...KK1tg1jkkwgGGGK..', '...Ka1lgff8ghgGG8K..',
    '...K11lgffh8h8GG8K..', '...K11l878h8h8GG8K..', '....K1l878h8h8GG883.', '....KKh878h8h8GG883.', '.....KGdatggh8GG8K33', 'K2K.Khg22ttghhgG8K33', 'K82kKhKaa2dghhhG8K3.', '.K8KhjKwwa2tgggg7K3.', '.KgKKK77kaa28ggtK...', '.KdkKKd32aaa2d87K...', '..Kyq173Kaaaaa22K...', '...K117K2aaaaaaaK...', '...Kq1Kaa2aaaaaaaK..', '....K7ynGKaaaaaaaaK.', '....KKyK2KaaaaaaKK..']],
};
const LEVEL = 5; // how far she goes down
/** Everything over the hips sinks by Y, the skirt is squashed onto the ground between the feet. */
export const squash = (Y: number) => (_: number, y: number): Pt => [0, Y - Math.max(0, Y - 3) * Math.min(1, Math.max(0, (y - 21) / 5))];
/** She stands, or crouches, with her back to us. */
export function turned({ X, Y, stamp }: Pick<Kit, 'X' | 'Y' | 'stamp'>, { back }: Rig) {
  stamp('Y', 0, 0);
  if (back < 5) return stamp(`${back}`, X, 0, squash(Y));
  const over = (part: string) => stamp(part, 34 + X, 0, (x, y) => [-2 * x, squash(Y)(x, y)[1]]);
  for (const part of 'CQBKGWFHAP') over(part);
}
export const TURNED = 1; // the lowest Rig.back that is a view

const UP = -Math.PI / 2, p = (o: Partial<Rig>) => o;
const rest = p({ sway: [0, -1] }); // idle frame 0, hem and all; back in it by 26, for hem and braid follow late

/** 1: upright, feet together: an arrow from the quiver, drawn to the chin, loosed; the bow arm stays up after it, then sinks. */
const aim = p({ hand: [27, 18], ang: UP, far: [4, -6], pull: 1, ff: [1, 0], nf: [-1, 0], fx: 2 });
const gone = p({ hand: [26, 18], ang: UP, far: [-2, -5], pull: 1, ff: [1, 0], nf: [-1, 0] });
const straight: Clip = [[0, rest], [2, { hand: [23, 20], ang: -1.4, far: [-1, -9] }, EOUT], [3, { hand: [24, 19], ang: UP, far: [1, -8], fx: 1 }], [4, { hand: [24, 18], ang: UP, far: [9, -5], fx: 2 }, ELIN], [7, aim, EOUT], [8, { ...aim, far: [3, -6] }],
  [9, { ...gone, lean: 1, far: [-1, -5], fx: 5, sway: [2, -1], tail: [-2, 0] }, ELIN], [10, { ...gone, lean: 1, far: [-3, -5], fx: 5, sway: [2, -1] }], [11, { ...gone, fx: 5, far: [-3, -4] }], [13, { ...gone, far: [-2, -4], tail: [1, 0] }], [16, { ...gone, far: [-2, -3], hand: [26, 19] }],
  [19, { ...gone, far: [-1, -2], hand: [25, 20], ang: -1.45, pull: 0.5 }], [22, { hand: [24, 21], ang: -1.3, far: [-1, -1], ff: [1, 0] }], [25, { hand: [23, 22], ang: -1.1, bob: 1 }], [26, rest], [29, rest]];

/** 2: she drops onto one knee, the arrow already on the string, the bow canted, and shoots from below. */
const low = p({ bob: LEVEL, two: 1, lean: 0 });
const kneeAim = p({ ...low, hand: [27, 16], ang: -1.35, far: [4, -8], pull: 1, head: [1, 0], fx: 2 });
const kneeGone = p({ ...low, hand: [27, 16], ang: -1.35, far: [-3, -5], pull: 1, head: [1, 0] });
const crouch: Clip = [[0, rest], [1, { bob: 1, far: [-1, -4], hand: [23, 21] }, ELIN], [2, { bob: 3, two: 0.4, hand: [24, 20], ang: -1.4, far: [-1, -9], ff: [3, 0], nf: [-2, 0] }, ELIN], [3, { ...low, hand: [25, 17], ang: -1.4, far: [2, -9], fx: 1 }, ELIN], [4, { ...low, hand: [25, 16], ang: -1.4, far: [9, -7], fx: 2, sway: [2, -2], tail: [0, -1] }, ELIN],
  [7, kneeAim, EOUT], [8, { ...kneeAim, far: [3, -8], bob: 6 }], [9, { ...kneeGone, lean: 1, far: [-1, -6], fx: 5, sway: [3, -1], tail: [-2, 0] }, ELIN], [10, { ...kneeGone, lean: 1, fx: 5, sway: [3, -2] }, ELIN], [11, { ...kneeGone, fx: 5, far: [-4, -5] }], [13, { ...kneeGone, tail: [1, 0] }],
  [16, { ...kneeGone, hand: [26, 17], far: [-2, -4], bob: 6 }], [19, { ...kneeGone, hand: [25, 18], ang: -1.3, far: [-1, -2], head: [0, 0] }], [21, { ...low, hand: [24, 19], ang: -1.25, far: [-1, -1], bob: 4 }], [22, { bob: 3, two: 0.4, hand: [24, 20], ang: -1.2, ff: [3, 0], nf: [-2, 0] }], [24, { bob: 1, hand: [23, 21], ang: -1.1, ff: [1, 1], nf: [-1, 0] }], [26, rest], [29, rest]];

/** 3: down and once round on her heels, the wing growing out of her back, up into the full draw with a glowing arrow, loosed. */
const spin = (back: number, o: Partial<Rig> = {}) => p({ ...low, back, ...o });
const charge = p({ ...low, bob: 6, hand: [28, 14], ang: UP, far: [3, -9], pull: 1, fx: 6, lean: -1, head: [1, 0], sway: [-2, -3] });
const freed = p({ ...charge, hand: [27, 14], far: [-3, -7], fx: 0, lean: 0, sway: [0, 0] });
const winged: Clip = [[0, rest], [1, { bob: 3, two: 0.4, ff: [3, 0], nf: [-2, 0], hand: [23, 21] }, ELIN], [2, spin(1), ELIN], [3, spin(2, { bob: 6 }), ELIN], [4, spin(3, { bob: 6 }), ELIN], [5, spin(4, { bob: 6 }), ELIN], [6, spin(5), ELIN],
  [7, { ...charge, hand: [26, 14], far: [7, -9], sway: [-3, -4] }, ELIN], [8, charge, EOUT], [9, { ...freed, lean: 1, far: [-1, -8], fx: 5, sway: [4, -3], tail: [-2, 0] }, ELIN], [10, { ...freed, lean: 1, far: [-4, -7], fx: 5, sway: [4, -3], tail: [-2, 0] }, ELIN], [11, { ...freed, far: [-5, -6], fx: 5 }],
  [14, { ...freed, far: [-4, -5], sway: [2, -2], tail: [1, 0] }], [17, { ...freed, bob: 5, hand: [27, 15], far: [-3, -4] }], [20, { ...freed, bob: 5, hand: [25, 17], ang: -1.35, far: [-1, -2], head: [0, 0] }], [22, { ...low, hand: [24, 19], ang: -1.25, far: [-1, -1], bob: 4 }], [23, { bob: 3, two: 0.4, hand: [24, 20], ang: -1.2, ff: [3, 0], nf: [-2, 0] }],
  [25, { bob: 1, hand: [23, 21], ang: -1.1, ff: [1, 1], nf: [-1, 0] }], [26, rest], [29, rest]];

export const combo: Clip[] = [straight, crouch, winged];

const none = frames30(() => 0);
/** Where the wing sits in her frame, to which side and how far it has grown, frame by frame up to the release (0-8). */
const wing: Wing[] = [null, { at: [8, 23], side: -1, grow: 0.1 }, { at: [8, 24], side: -0.9, grow: 0.2 }, { at: [10, 25], side: -0.75, grow: 0.34, over: true }, { at: [13, 25], side: -0.5, grow: 0.5, over: true }, { at: [15, 25], side: 0.6, grow: 0.64, over: true }, { at: [20, 24], side: 0.9, grow: 0.78 },
  { at: [8, 24], side: -1, grow: 0.9 }, { at: [8, 24], side: -1, grow: 1 }];
export const ylvaMove: ComboMove[] = [
  { lift: none, slide: none, shot: { from: [21, 18] } },
  { lift: none, slide: none, shot: { from: [22, 20] } },
  { lift: none, slide: none, shot: { from: [22, 19], wing } },
];
