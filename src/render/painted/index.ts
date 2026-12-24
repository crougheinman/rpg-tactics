// The painted units' animation specs, under the same keys as PAINTED_SPRITES in art.ts: an ally's name, 'foe:' + name on the enemy side. `undefined`: no spec
// yet, the still is shown unanimated (staticFrames). To add one: write <name>.ts beside this file, import it here and put it on its character's line.
// A foe's spec is written on its still MIRRORED to face right, like every ally's (stillFor in art.ts does that; the finished frames are mirrored back).
// Bersi and Svala as foes: the ally's file and spec, with the cloth dyed (foe-cloth.ts).
import { bersi } from './bersi';
import { draugr } from './draugr';
import { PaintedSpec } from './engine';
import { helHound } from './hel-hound';
import { hild } from './hild';
import { reaverArcher } from './reaver-archer';
import { seidrWitch } from './seidr-witch';
import { svala } from './svala';
import { orm } from './orm';
import { wylfred } from './wylfred';
import { ylva } from './ylva';

export { paintedCombo, paintedFrames, staticFrames } from './engine';
export { FOE_CLOTH, crimson, foeCloth } from './foe-cloth';
export { COMBO_MOVE } from './wylfred-combo';

export const PAINTED_SPECS: Record<string, PaintedSpec | undefined> = {
  Bersi: bersi,
  Hild: hild,
  Orm: orm,
  Svala: svala,
  Wylfred: wylfred,
  Ylva: ylva,
  'foe:Bersi': bersi,
  'foe:Draugr': draugr,
  'foe:Hel-Hound': helHound,
  'foe:Reaver Archer': reaverArcher,
  'foe:Seidr Witch': seidrWitch,
  'foe:Svala': svala,
};
