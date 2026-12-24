// Wylfred's battle-phase combo: four attacks played in turn, 30 frames each, the blow on ATTACK_IMPACT (12), from the rest pose back to it, so any may follow any.
import { ANIM_LEN, EIN, ELIN, EOUT, Pt, frames30 } from '../keys';
import type { Shot } from '../arrow';
import type { Clip, Kit, Rig } from './engine';

/** What the scene adds to the whole sprite, in sprite px per frame of each move (the 32 px frame has no room for it; as many as the move's clip is long): `lift` off the ground, `slide` backward,
 *  `shot` an arrow that flies to the target and what comes with it. `cast`: a spell of the scene's (spell.ts, mend.ts), which a Soul Crush leaves out for the plain attack. */
export interface ComboMove { lift: number[]; slide: number[]; shot?: Shot; cast?: true }
const still = frames30(() => 0), pad = (...v: number[]) => [...v, ...Array<number>(ANIM_LEN - v.length).fill(0)];
export const wylfredMove: ComboMove[] = [
  { lift: still, slide: still },
  { lift: still, slide: still },
  { lift: still, slide: pad(0, 1, 3, 5, 6, 7, 7, 7, 7, 6, 4, 2) }, // hops back, holds, lunges in for the cut
  { lift: pad(0, 0, 0, 0, 0, 3, 6, 8, 9, 10, 10, 9, 8, 6, 3), slide: still }, // a parabola: off the ground on 5, the cut on the way down, soles down on 15
];

// effects by Rig.fx (from 10; 1-4 are the plain attack's): a slash trail (ellipse about `o`, from angle a[0] to a[1], `w` px wide at the blade), a star where it lands, flying sparks
interface Fx { o?: Pt; r?: Pt; a?: Pt; w?: number; star?: [number, number, number]; sparks?: [number, number, number, number][] }
const FX: Fx[] = [
  // 10-13: 1, over the head and straight down
  { o: [15, 17], r: [15, 15], a: [-2.4, -0.75], w: 4 },
  { o: [15, 17], r: [16, 15], a: [-2, 0.05], w: 6, star: [29, 19, 3] },
  { o: [15, 17], r: [16, 14], a: [-0.9, 0.5], w: 4, star: [30, 20, 2] },
  { o: [15, 17], r: [16, 13], a: [-0.1, 0.7], w: 2, sparks: [[30, 14, 1, -1], [27, 12, 0, -1]] },
  // 14-17: 2, level across the body
  { o: [17, 19], r: [14, 6], a: [3.1, 0.9], w: 5 },
  { o: [17, 19], r: [15, 7], a: [2.8, 0], w: 7, star: [29, 19, 3] },
  { o: [17, 20], r: [15, 6], a: [1.5, -0.6], w: 3, star: [31, 18, 1] },
  { o: [17, 20], r: [15, 6], a: [0.4, -0.9], w: 2, sparks: [[29, 25, 1, 1], [31, 12, 0, -1]] },
  // 18-21: 3, from the ground behind him up past the shoulder
  { o: [15, 16], r: [13, 14], a: [2.4, 0.9], w: 4 },
  { o: [15, 16], r: [15, 14], a: [1.9, -0.3], w: 6, star: [29, 13, 3] },
  { o: [15, 16], r: [15, 14], a: [0.7, -0.75], w: 4 },
  { o: [15, 16], r: [15, 14], a: [0, -0.6], w: 2, sparks: [[26, 4, -1, -1]] },
  // 22-26: 4, the leap's cut, deeper; the landing
  { o: [14, 17], r: [15, 16], a: [-2.3, -0.8], w: 5 },
  { o: [14, 17], r: [17, 16], a: [-2.1, 0.3], w: 7, star: [29, 22, 3] },
  { o: [14, 17], r: [17, 14], a: [-0.7, 0.8], w: 5, star: [28, 25, 2] },
  { o: [14, 17], r: [17, 13], a: [0, 0.9], w: 2, sparks: [[31, 20, 1, -1], [29, 17, 0, -1]] },
  { sparks: [[31, 27, 1, -1], [28, 26, 0, -1], [5, 29, -1, 0]] },
];
type Pen = Pick<Kit, 'ink' | 'set'>;
const inside = (set: Kit['set']): Kit['set'] => (x, y, c) => { if (x >= 3 && x <= 32 && y >= 0 && y <= 30) set(x, y, c); }; // Wylfred's frame without its border, in the still's coordinates
/** The slash trail: thin where the cut began, wide and white at the blade. */
export function trail({ ink, set }: Pen, fx: number) {
  const { o, r, a, w = 0 } = FX[fx - 10] ?? {}, put = inside(set);
  if (!o || !r || !a) return;
  const lo = Math.min(...a);
  for (let y = -17; y < 18; y++) for (let x = -17; x < 18; x++) {
    let q = Math.atan2(y / r[1], x / r[0]);
    if (q < lo) q += 2 * Math.PI;
    const t = (q - a[0]) / (a[1] - a[0]), d = Math.hypot(x / r[0], y / r[1]), deep = d ? (1 - d) * Math.hypot(x, y) / d : 99, wide = w * Math.min(1, 1.3 * t);
    if (t >= 0 && t <= 1 && deep > 0.2 && deep < wide) put(o[0] + x, o[1] + y, ink(deep < wide * 0.45 ? 'h' : t > 0.55 ? 'v' : 'i'));
  }
}
/** The star and the sparks, over everything. */
export function flash({ ink, set }: Pen, fx: number) {
  const { star, sparks = [] } = FX[fx - 10] ?? {}, put = inside(set);
  if (star) {
    const [x, y, n] = star;
    for (let i = -n; i <= n; i++) { const c = ink(Math.abs(i) === n ? 'v' : 'h'); put(x + i, y, c); put(x, y + i, c); }
    if (n > 2) for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) put(x + i, y + j, ink('h'));
  }
  for (const [x, y, i, j] of sparks) { put(x, y, ink('h')); put(x + i, y, ink('v')); put(x + i, y + j, ink('v')); }
}

// Two-handed moves keep the far hand on the pommel (Rig.two); angles run on past -PI, so the blade turns the way it is swung.
const p = (o: Partial<Rig>) => o;
const rest = p({ sway: [0, -1] }); // idle frame 0, hem and all
const wide = { nf: [-2, 0] as Pt, ff: [3, 0] as Pt };

/** 1: both hands take the hilt, the blade goes up and sinks behind the head, one straight cut to the ground. */
const over = p({ hand: [12, 8], ang: -4.2, two: 1, back: 1, lean: -1, bob: 2, nf: [-1, 0], ff: [1, 0], sway: [1, 0] });
const down = p({ hand: [15, 19], ang: 0.1, two: 1, lean: 3, bob: 2, head: [0, 1], ...wide, sway: [0, -3], tail: [0, -2] });
const deep = p({ ...down, hand: [15, 20], ang: 0.5, bob: 3, sway: [0, -1], tail: [0, 0] });
const overhead: Clip = [[0, rest], [3, { hand: [17, 19], ang: -0.7, two: 1, bob: 1, lean: 1 }, EIN], [5, { hand: [16, 14], ang: -1.6, two: 1, bob: 0 }, ELIN], [6, { hand: [14, 11], ang: -2.3, two: 1 }, ELIN], [8, { ...over, bob: 1 }, EOUT], [10, { ...over, bob: 3, ang: -4.35 }],
  [11, { hand: [17, 12], ang: -0.9, two: 1, lean: 1, bob: 2, ...wide, fx: 10 }, ELIN], [12, { ...down, fx: 11 }, ELIN], [13, { ...deep, ang: 0.4, fx: 12 }], [14, { ...deep, bob: 4, ang: 0.55, fx: 13 }], [15, { ...deep, bob: 4 }], [18, { ...deep, bob: 3, head: [0, 0] }],
  [21, { ...deep, hand: [15, 21], ang: 0.45, lean: 2, bob: 2, head: [0, 0] }], [24, { hand: [13, 22], ang: 0.4, two: 0.4, lean: 1, bob: 1, nf: [-1, 0], ff: [2, 1], sway: [0, -1] }], [27, rest], [29, rest]];

/** 2: the blade is drawn back level at the waist and swept across toward the viewer, out to the far side. */
const wound = p({ hand: [18, 19], ang: 3.05, lean: -2, bob: 2, head: [1, 0], far: [-2, 0], nf: [-1, 0], ff: [2, 0], sway: [1, 0] });
const swept = p({ hand: [16, 18], ang: 0, lean: 2, bob: 2, far: [-2, 0], ...wide, sway: [0, -2] });
const past = p({ ...swept, hand: [18, 18], ang: -0.45, pull: 0.3, sway: [0, -3], tail: [0, -2] });
const level: Clip = [[0, rest], [3, { hand: [13, 22], ang: 1.3, pull: 0.3, bob: 1 }, EIN], [5, { ...wound, hand: [16, 20], ang: 2.5, bob: 1, lean: -1 }, ELIN], [8, wound, EOUT], [10, { ...wound, ang: 3.2, bob: 3 }],
  [11, { hand: [14, 20], ang: 1.2, pull: 0.45, lean: 0, bob: 2, ...wide, fx: 14 }, ELIN], [12, { ...swept, fx: 15 }, ELIN], [13, { ...past, ang: -0.3, fx: 16 }], [14, { ...past, fx: 17 }], [15, { ...past, ang: -0.55, pull: 0.4 }], [18, { ...past, ang: -0.5, pull: 0.35, bob: 1 }],
  [21, { ...swept, hand: [16, 19], ang: -0.1, bob: 1, lean: 1 }], [24, { hand: [13, 21], ang: 0.25, lean: 1, bob: 1, nf: [-1, 0], ff: [2, 1], sway: [0, -1] }], [27, rest], [29, rest]];

/** 3: he hops back (the scene slides him) with the point trailing low behind him, then cuts from the ground up past the shoulder. */
const trailing = p({ hand: [15, 20], ang: 2.7, lean: 0, bob: 3, head: [1, 0], far: [1, -1], nf: [-2, 0], ff: [4, 0], sway: [3, -2], tail: [2, -1] });
const high = p({ hand: [20, 16], ang: -0.95, lean: 2, bob: 0, head: [-1, 0], far: [-2, 1], ...wide, sway: [0, -2] });
const rising: Clip = [[0, rest], [2, { hand: [13, 22], ang: 1, lean: -1, bob: 1, nf: [-1, 0], ff: [2, 2] }], [5, { ...trailing, bob: 2, ang: 2.4, ff: [3, 1] }, ELIN], [7, trailing], [10, { ...trailing, bob: 4, ang: 2.8 }],
  [11, { hand: [15, 21], ang: 1, lean: 1, bob: 3, ...wide, fx: 18 }, ELIN], [12, { hand: [17, 17], ang: -0.25, lean: 2, bob: 1, ...wide, fx: 19, sway: [0, 1] }, ELIN], [13, { ...high, ang: -0.7, fx: 20 }], [14, { ...high, fx: 21 }], [15, { ...high, ang: -1.05 }], [18, { ...high, hand: [20, 15], ang: -1.1 }],
  [21, { ...high, hand: [18, 17], ang: -0.5, head: [0, 0] }], [24, { hand: [14, 21], ang: 0.2, lean: 1, bob: 1, nf: [-1, 0], ff: [2, 1], sway: [0, -1] }], [27, rest], [29, rest]];

/** 4: a deep crouch, the leap with the blade over the head (the scene lifts him), the cut on the way down, a crouched landing. */
const air = p({ hand: [12, 8], ang: -4, two: 1, back: 1, lean: 0, bob: 1, nf: [-2, 0], ff: [2, 3], sway: [0, 0], tail: [0, 1] });
const cut = p({ hand: [15, 19], ang: 0.35, two: 1, lean: 3, bob: 1, head: [0, 1], nf: [-3, 0], ff: [2, 2], sway: [1, -5], tail: [0, -3] });
const landed = p({ hand: [15, 20], ang: 0.55, two: 1, lean: 2, bob: 4, nf: [-3, 0], ff: [4, 0], sway: [0, -2], tail: [0, -2] });
const leap: Clip = [[0, rest], [3, { hand: [14, 19], ang: -0.3, two: 1, bob: 4, lean: 1, nf: [-2, 0], ff: [2, 0] }], [4, { hand: [15, 17], ang: -0.8, two: 1, bob: 4, lean: 1, nf: [-2, 0], ff: [2, 0] }], [6, { hand: [14, 12], ang: -2.2, two: 1, nf: [-2, 0], ff: [1, 1] }, ELIN], [8, air, EOUT], [10, { ...air, bob: 2, ang: -4.2 }],
  [11, { ...cut, hand: [17, 12], ang: -0.9, lean: 1, fx: 22 }, ELIN], [12, { ...cut, fx: 23 }, ELIN], [13, { ...cut, ang: 0.6, fx: 24 }], [14, { ...cut, ang: 0.65, fx: 25 }], [15, { ...landed, fx: 26 }, ELIN], [16, { ...landed, bob: 5 }], [19, landed],
  [22, { ...landed, hand: [15, 21], ang: 0.45, bob: 3, nf: [-2, 0], ff: [3, 0] }], [25, { hand: [13, 22], ang: 0.4, two: 0.4, lean: 1, bob: 1, nf: [-1, 0], ff: [2, 1], sway: [0, -1] }], [27, rest], [29, rest]];

export const combo: Clip[] = [overhead, level, rising, leap];
