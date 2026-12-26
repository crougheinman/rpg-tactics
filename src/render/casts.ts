// The battle-phase spells by their caster's name (as in COMBO_MOVE): what main.ts and scene.ts need to know of each. Pure: a spell says where its pieces go on the screen, scene.ts puts them there.
import { Dot } from './arrow';
import * as Crows from './crows';
import * as Blast from './hild-blast';
import * as Orbs from './spell';

type Spot = { x: number; y: number };
/** How deep a piece lies in the field: flat on the target's tile, behind or before the caster, at the target, over that, or before everything. */
export type Layer = 'ground' | 'behind' | 'before' | 'target' | 'over' | 'air';
/** Dots round (x, y); a later piece lies over an earlier one of the same depth. */
export interface Piece { layer: Layer; dots: Dot[]; x: number; y: number }
/** Screen pixels, y up: the soles of the caster as they stand and on the tile (a leap leaves it), the target's soles and tile; dir: 1 when the target is on the right, else -1. */
export interface Stand { feet: Spot; tile: Spot; to: Spot; ground: Spot; dir: number }
export interface Spell {
  move: number; // which clip of the caster's combo it is
  impacts: number[]; // the frames it strikes on
  busy: number; // until this frame the caster fills the place where badge and selection arrow stand
  end: number; // all is over
  inks: string[];
  shake: number; // seconds the ground shakes at each impact (an ordinary hit: 0.18)
  split: (total: number) => number[]; // the damage, a part per impact
  draw: (f: number, bead: boolean, at: Stand) => Piece[]; // bead: the caster is bound by it
}

const R = Math.round, piece = (layer: Layer, dots: Dot[], x: number, y: number): Piece => ({ layer, dots, x, y }), each = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));
/** A sprite's soles are the middle of a pixel column: the left edge of that pixel, from which x (toward the target) counts. */
const from = (p: Spot, [x, y]: readonly number[], dir = 1): Spot => ({ x: p.x - 0.5 + dir * x, y: p.y + y });

const orm: Spell = {
  move: 0, impacts: Orbs.IMPACTS, busy: Orbs.RELEASES[Orbs.ORBS - 1], end: Orbs.END, inks: Orbs.INKS, shake: 0.18, split: Orbs.split, // busy: the orbs float over his head
  draw(f, bead, { feet, to, ground, dir }) {
    const hit = each(Orbs.ORBS, i => ({ x: R(to.x) + Orbs.HITS[i][0], y: R(to.y) + 13 + Orbs.HITS[i][1] }));
    return [
      piece('ground', Orbs.circleAt(f, bead), ground.x, ground.y),
      ...hit.map((h, i) => piece('target', Orbs.smokeAt(i, f - Orbs.IMPACTS[i], bead), h.x, h.y)),
      ...hit.flatMap((h, i) => {
        const o = Orbs.orbAt(i, f), s = Orbs.orbAt(i, Orbs.RELEASES[i])!, x = R(feet.x) + dir * s.x, y = R(feet.y) + s.y;
        return [piece('air', Orbs.flightAt(i, h.x - x, h.y - y, f, bead), x, y), ...(o ? [piece('air', Orbs.floatAt(i, f, bead), feet.x + dir * o.x, feet.y + o.y)] : [])];
      }),
      ...hit.map((h, i) => piece('over', Orbs.burstAt(i, f - Orbs.IMPACTS[i], bead), h.x, h.y)),
    ];
  },
};

const hild: Spell = {
  move: 1, impacts: [Blast.IMPACT], busy: 30, end: Blast.END, inks: Blast.INKS, shake: 0.4, split: total => [total], // move 0 is how she mends on the field; busy: her hair stands on end
  draw(f, bead, { feet, to, dir }) {
    const o = from(feet, [0, 0]), sun = from(feet, Blast.sunAt(f), dir), s = from(feet, Blast.sunAt(Blast.RELEASE), dir), h = from(to, Blast.HIT), age = f - Blast.IMPACT;
    return [
      piece('behind', Blast.windAt(f, false, bead), o.x, o.y),
      piece('before', Blast.windAt(f, true, bead), o.x, o.y),
      piece('target', Blast.dustAt(age, bead), h.x, h.y),
      piece('before', Blast.gatherAt(f, bead), sun.x, sun.y),
      piece('air', Blast.blastAt(R(h.x - s.x), R(h.y - s.y), f, bead), s.x, s.y),
      piece('over', Blast.impactAt(age, bead), h.x, h.y),
    ];
  },
};

const svala: Spell = {
  move: 0, impacts: Crows.IMPACTS, busy: 27, end: Crows.END, inks: Crows.INKS, shake: 0.18, split: Crows.split, // busy: she is in the air
  draw(f, bead, { tile, to, dir }) {
    const hit = Crows.SPOTS.map(([x, y]) => from(to, [x, y + 13]));
    return [
      ...hit.map((h, i) => piece('target', Crows.smokeAt(i, f - Crows.IMPACTS[i], bead), h.x, h.y)),
      ...hit.flatMap((h, i) => {
        const s = from(tile, Crows.FROM[i], dir);
        return [piece('over', Crows.burstAt(i, f - Crows.IMPACTS[i], bead), h.x, h.y), piece('air', Crows.crowAt(i, R(h.x - s.x), R(h.y - s.y), f, bead), s.x, s.y)];
      }),
    ];
  },
};

export const SPELLS: Record<string, Spell> = { Orm: orm, Hild: hild, Svala: svala };
