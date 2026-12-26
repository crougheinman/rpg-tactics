// Aldric's part in his Soul Crush, Ruinous Grudge: 150 frames on 48x48 cells (paintedCrush), frame f = his pose on the cinematic's frame f (grim-time.ts; the
// stage shows clock(f)). Only posing, facing right: where he is, how high and which way he looks is grim.ts' leaderAt, the big arcs and the Bead are its draw().
import { EIN, ELIN, EOUT, Pt } from '../keys';
import type { Clip, Rig } from './engine';

const p = (o: Partial<Rig>) => o;
const rest = p({ sway: [0, -1] }); // idle frame 0, hem and all
const G = { free: 1, ground: 1 } as const, AIR = { free: 2 } as const; // on the ground / off it
const wide = { nf: [-4, 0] as Pt, ff: [5, 0] as Pt };

// 1: coiled low with the free shoulder in front and the blade level behind the hip; the ram, all of him in one line from the hind foot to that shoulder; the front foot planted
const coil = p({ ...G, bob: 5, lean: -1, head: [2, 0], nod: 1, hand: [11, 20], ang: 2.95, arm: [-1, -3], nf: [-5, 0], ff: [4, 0], sway: [2, 0] });
const ram = p({ ...G, free: 2, flip: -0.35, bob: 1, lean: 3, head: [1, 1], hand: [9, 20], ang: 2.45, arm: [-3, -4], nf: [-9, 0], ff: [5, 0], sway: [-1, -2], tail: [-1, -1] });
const plant = p({ ...G, flip: -0.12, bob: 4, lean: 3, head: [1, 1], hand: [8, 21], ang: 2.7, arm: [1, -2], nf: [-7, 0], ff: [7, 0], sway: [1, -2] });

// 2: up from the hip; the backhand (the stage mirrors him on 29-30: the blade points ahead there and behind on 31, so on the screen it stays on one side until it whips across); the heavy uppercut
const low = p({ ...G, bob: 5, lean: 0, head: [1, 1], hand: [10, 20], ang: 2.85, arm: [2, -2], ...wide, sway: [2, -1] });
const high = p({ ...G, bob: 0, lean: 3, head: [-1, 0], hand: [25, 13], ang: -0.95, arm: [-2, 1], ...wide, sway: [-1, -2] });
const back = p({ ...G, bob: 3, lean: 3, hand: [21, 17], ang: 0.05, arm: [-3, 1], ...wide, sway: [-2, -2], tail: [-1, -1] });
const under = p({ ...G, bob: 5, lean: -1, head: [2, 1], nod: 1, hand: [10, 20], ang: 2.9, arm: [3, -1], nf: [-5, 0], ff: [4, 0], sway: [2, 0] });
const up = p({ ...G, bob: -2, lean: 4, head: [0, -1], hand: [25, 8], ang: -1.3, arm: [1, 3], nf: [-6, 0], ff: [1, 2], sway: [0, 1], tail: [0, 1] });

// 3: the crouch behind the target; the free hand whips the Bead up from the hip (it leaves on 57) and stays held out toward the sphere, clenched at each zap; the spring
const crouch = p({ ...G, bob: 5, lean: 1, hand: [9, 18], ang: 3.05, arm: [3, 2], nf: [-5, 0], ff: [5, 0], sway: [0, -1] });
const cocked = p({ ...G, bob: 4, lean: -2, head: [2, 1], hand: [11, 19], ang: 2.95, arm: [-8, 1], nf: [-4, 0], ff: [6, 0], sway: [2, 0] });
const thrown = p({ ...G, bob: 2, lean: 4, head: [0, -1], hand: [6, 17], ang: 3.2, arm: [8, -13], nf: [-7, 0], ff: [5, 0], sway: [-2, -2], tail: [-1, -1] });
const watch = p({ ...G, bob: 4, lean: 0, head: [0, -1], hand: [9, 20], ang: 2.95, arm: [6, -5], nf: [-4, 0], ff: [5, 0] });
const jolt = p({ ...watch, bob: 5, lean: -1, head: [-1, 0], hand: [10, 20], sway: [-2, -1], tail: [-2, -1], arm: [3, -7] });
const spring = p({ ...AIR, bob: -4, lean: 1, head: [0, -1], hand: [9, 23], ang: 1.9, arm: [4, -18], nf: [-2, -4], ff: [-2, -2], sway: [2, 2], tail: [1, 2] });

// 4: curled as he appears; the hang: blade far back over the shoulder, free hand down, knees drawn up, eyes on the target below
const curled = p({ ...AIR, flip: -0.12, bob: 2, head: [0, 1], nod: 1, hand: [7, 15], ang: -2.2, arm: [2, -1], nf: [0, 3], ff: [2, 5], sway: [0, -3], tail: [0, -3] });
const hang = p({ ...AIR, flip: -0.2, bob: 0, lean: 0, head: [1, 1], nod: 2, hand: [7, 9], ang: -2.45, arm: [5, 5], nf: [-2, 2], ff: [2, 5], sway: [-1, -3], tail: [-1, -2] });

// 5: head first with the blade ahead of him, one cut down across, the other straight back; the three-point landing; up again
const dive = p({ ...AIR, flip: -1.3, bob: 0, lean: 0, hand: [14, 5], ang: -2.6, arm: [-3, 2], nf: [-1, -4], ff: [-3, -2], sway: [-1, 1], tail: [0, 2] });
const kneel = p({ ...G, bob: 4, lean: 3, head: [1, 1], nod: 1, kneel: 1, nf: [0, 0], ff: [3, 0], hand: [6, 17], ang: 3.5, arm: [8, 3], sway: [0, -1] });

export const crush: Clip = [
  [0, { ...rest, free: 1 }], [3, { ...coil, bob: 3, ang: 2.2, hand: [9, 21], nod: 0 }, EIN], [5, coil, EOUT], [6, { ...coil, lean: -2 }],
  [7, { ...ram, flip: -0.15, bob: 4, lean: 3, nf: [-8, 0], ff: [4, 0] }, ELIN], [9, ram, EOUT], [12, { ...ram, ff: [6, 0], nf: [-10, 0], sway: [-2, -2] }], [14, { ...ram, flip: -0.4, lean: 5 }], [15, { ...ram, flip: -0.42, lean: 5, bob: 2, shut: 1, sway: [0, -2] }, ELIN], [17, plant],
  [20, low], [21, { ...low, ang: 3 }], [22, { ...G, bob: 3, lean: 2, hand: [21, 20], ang: 0.35, arm: [0, 0], ...wide, sway: [1, 0] }, ELIN], [23, { ...high, bob: 1, hand: [22, 17], ang: -0.3 }, ELIN], [24, { ...high, ang: -0.75 }, ELIN], [27, { ...high, hand: [24, 11], ang: -1.2 }],
  [28, { ...back, lean: 1, hand: [21, 14], ang: -0.6, pull: 0.25 }], [29, { ...back, lean: 0, hand: [20, 18], ang: -0.2, pull: 0.2 }, ELIN], [30, { ...back, lean: 1, hand: [18, 19], ang: 0.1 }, ELIN], [31, { ...back, lean: 0, hand: [10, 19], ang: 2.9, pull: 0.1, sway: [2, -2] }, ELIN],
  [32, { ...back, hand: [20, 19], ang: 0.2 }, ELIN], [34, { ...back, lean: 4, hand: [22, 16], ang: -0.2 }], [37, { ...back, lean: 3, hand: [21, 16], ang: -0.4 }],
  [40, under], [41, { ...under, lean: 1, hand: [15, 22], ang: 1.2, pull: 0.3 }, ELIN], [42, { ...G, bob: 0, lean: 5, hand: [22, 14], ang: -0.7, arm: [-3, 2], nf: [-8, 0], ff: [4, 0], sway: [-1, 1] }, ELIN], [43, { ...up, bob: -1, hand: [25, 11], ang: -0.95, ff: [3, 1] }, ELIN], [45, up, EOUT], [47, { ...up, ang: -1.55, hand: [24, 8], ff: [0, 3] }],
  [48, { ...crouch, bob: 4, hand: [10, 15], ang: 3.6, sway: [0, -3] }, ELIN], [49, crouch, EOUT], [50, { ...crouch, lean: 2, head: [1, 0], nod: 1 }], [52, { ...crouch, bob: 4 }],
  [55, cocked], [56, { ...cocked, lean: -3, hand: [13, 19], arm: [-9, 2] }], [57, thrown, ELIN], [58, { ...thrown, lean: 5, arm: [9, -10] }], [59, { ...thrown, lean: 4, bob: 3, arm: [9, -5] }], [61, { ...thrown, hand: [7, 18], bob: 4, lean: 2, arm: [7, -4] }],
  [64, watch], [65, jolt, ELIN], [67, jolt], [70, watch], [72, { ...watch, br: 1 }], [73, jolt, ELIN], [75, jolt], [78, watch], [80, { ...watch, br: 1 }], [81, jolt, ELIN], [83, jolt], [84, { ...watch, bob: 5 }], [86, { ...crouch, lean: 2, nod: 1, head: [1, 1], hand: [8, 20], arm: [-2, 1] }],
  [87, { ...spring, bob: 0, arm: [6, -10], nf: [-2, -2], ff: [-2, 0] }, ELIN], [88, spring, ELIN], [90, { ...spring, bob: -5 }],
  [91, curled, ELIN], [94, { ...curled, flip: -0.05, bob: 1, hand: [7, 11], arm: [4, 1] }], [98, hang, EOUT], [112, { ...hang, flip: -0.26, hand: [7, 10], ang: -2.7, nf: [-1, 3], ff: [3, 6], sway: [-2, -4] }],
  [113, { ...hang, flip: -0.6, hand: [8, 12], ang: -2.8, pull: 0.1 }, ELIN], [115, dive], [116, { ...dive, hand: [22, 6], ang: -1.15 }, ELIN], [117, { ...dive, hand: [24, 13], ang: -0.4 }, ELIN], [118, { ...dive, hand: [15, 5], ang: -2.4 }, ELIN], [119, { ...dive, hand: [24, 14], ang: -0.25 }, ELIN], [120, { ...dive, hand: [23, 19], ang: 0.2 }, ELIN], [121, { ...dive, hand: [19, 22], ang: 0.6 }, ELIN],
  [122, { ...G, flip: -0.5, bob: 3, lean: 2, hand: [18, 21], ang: 0.9, nf: [-3, 0], ff: [2, 0], sway: [-1, -1] }, ELIN], [125, { ...G, flip: -0.3, bob: 3, lean: 2, hand: [12, 21], ang: 2.2, arm: [4, 0], nf: [-4, 0], ff: [3, 0] }], [128, { ...kneel, kneel: 0, nf: [-5, 0], hand: [9, 20], ang: 2.8, arm: [5, 1] }], [130, { ...kneel, bob: 5, arm: [8, 2] }, ELIN],
  [132, { ...kneel, bob: 5, lean: 4, head: [2, 1], arm: [7, 2] }, EOUT], [135, kneel], [137, { ...kneel, br: 1, arm: [8, 2] }], [140, { ...kneel, nod: 0, head: [1, 0] }],
  [143, { ...G, bob: 3, lean: 2, hand: [9, 20], ang: 2.6, arm: [2, 1], nf: [-2, 0], ff: [3, 0] }], [146, { ...rest, free: 1, hand: [11, 22], ang: 1 }], [148, rest], [149, rest],
];
