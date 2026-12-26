// The painted units' animation specs, under the same keys as PAINTED_SPRITES in art.ts: an ally's name, 'foe:' + name on the enemy side. `undefined`: no spec
// yet, the still is shown unanimated (staticFrames). To add one: write <name>.ts beside this file, import it here and put it on its character's line.
// A foe's spec is written on its still MIRRORED to face right, like every ally's (stillFor in art.ts does that; the finished frames are mirrored back).
// Bersi and Svala as foes: the ally's file and spec, with the cloth dyed (foe-cloth.ts).
import { bersi } from './bersi';
import { draugr } from './draugr';
import { PaintedSpec } from './engine';
import { helHound } from './hel-hound';
import { hild } from './hild';
import { hildAttackMove } from './hild-attack';
import { hildMove } from './hild-mend';
import { reaverArcher } from './reaver-archer';
import { seidrWitch } from './seidr-witch';
import { svala } from './svala';
import { svalaMove } from './svala-attack';
import { orm } from './orm';
import { ormMove } from './orm-spell';
import { aldric } from './aldric';
import { ComboMove, aldricMove } from './aldric-combo';
import { ylva } from './ylva';
import { ylvaMove } from './ylva-combo';

export { paintedCombo, paintedCrush, paintedFrames, staticFrames } from './engine';
export { FOE_CLOTH, crimson, foeCloth } from './foe-cloth';

/** What the scene adds to each move of a combo, by name: one entry per clip in the spec's `combo`. Hild's first is no attack: it is how she mends on the field; her blast is the second. */
export const COMBO_MOVE: Record<string, ComboMove[]> = { Aldric: aldricMove, Ylva: ylvaMove, Orm: ormMove, Svala: svalaMove, Hild: [...hildMove, ...hildAttackMove] };
export type { ComboMove };

export const PAINTED_SPECS: Record<string, PaintedSpec | undefined> = {
  Bersi: bersi,
  Hild: hild,
  Orm: orm,
  Svala: svala,
  Aldric: aldric,
  Ylva: ylva,
  'foe:Bersi': bersi,
  'foe:Draugr': draugr,
  'foe:Hel-Hound': helHound,
  'foe:Reaver Archer': reaverArcher,
  'foe:Seidr Witch': seidrWitch,
  'foe:Svala': svala,
};
