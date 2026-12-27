// The white feathers a unit leaves in when Gondul takes it (the last scene, finale.ts), as pure maths, no DOM, no Three: scene.ts draws the dots over the figure while it glows and fades.
// Frames are 1/30 s steps from the first glow; x is centred on the feet, y goes up from them, whole buffer pixels.
import { Dot, Plot } from './arrow';
import { hash } from './pixel';

/** Steps from the first glow until the unit is gone: the glow takes the first GLOW, the unit then fades over the rest; the feathers drift on to END. */
export const VANISH = 36, GLOW = 12, END = VANISH + 14; // END: the last feather has landed
const FEATHERS = 22, LIFE = 24, WHITE = 0, PALE = 1, GOLD = 2; // inks: arrow.ts INKS

/** The feathers at step f, and the sparks the glow throws before them. A feather is 3 x 3 px and tilts one way, then the other, as it falls and drifts. */
export function feathersAt(seed: number, f: number): Dot[] {
  const p = new Plot();
  for (let i = 0; i < FEATHERS; i++) {
    const age = f - (4 + Math.floor(hash(i, 1, seed) * 14)), h = (k: number) => hash(i, k, seed);
    if (age < 0 || age >= LIFE) continue;
    const x = Math.round((h(2) - 0.5) * 16 + Math.sin((age + i * 3) / 5) * 3), y = Math.round(3 + h(3) * 20 + age * 0.9), a = age < LIFE - 9 ? 1 : age < LIFE - 4 ? 0.65 : 0.35, left = ((age >> 1) + i) & 1;
    for (const [dx, dy] of left ? [[0, 2], [1, 2], [1, 1], [2, 1], [2, 0]] : [[1, 2], [2, 2], [0, 1], [1, 1], [0, 0]]) p.put(x + dx, y + dy, dy === 0 ? PALE : WHITE, a);
    if (age < 3) p.put(x + 1, y + 3, GOLD, 0.9); // a spark where it comes loose
  }
  return p.dots();
}
