// The painted allies' animation specs, by name (the keys of PAINTED_SPRITES in art.ts). `undefined`: no spec yet, the still is shown unanimated (staticFrames).
// To add one: write <name>.ts beside this file, import it here and put it on its character's line.
import { bersi } from './bersi';
import { PaintedSpec } from './engine';
import { hild } from './hild';
import { svala } from './svala';
import { orm } from './orm';
import { wylfred } from './wylfred';
import { ylva } from './ylva';

export { paintedFrames, staticFrames } from './engine';

export const PAINTED_SPECS: Record<string, PaintedSpec | undefined> = {
  Bersi: bersi,
  Hild: hild,
  Orm: orm,
  Svala: svala,
  Wylfred: wylfred,
  Ylva: ylva,
};
