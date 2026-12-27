// Pure: where the last scene stands (2026-12-27, reworked the same day). After the stage 3 battle Gondul takes the band, Aldric last, out of the field in white feathers; after a white
// screen they stand in her throne room, a flat hall of black stone with a violet runner, and Aldric walks the runner to her. No DOM, no Three: tiles are grid indices.
import { Grid } from '../core/game';

export const HALL_W = 10, HALL_H = 7;
/** Every tile of the floor is level: nobody climbs anything in here. */
export const hallGrid = (): Grid => ({ w: HALL_W, h: HALL_H, height: Array<number>(HALL_W * HALL_H).fill(1) });

const at = (x: number, y: number) => y * HALL_W + x;
/** x runs from the throne (0) to the doors (9), y across. The throne stands against the far wall in the middle; Gondul hovers before it on the runner; the band stands to either side of the runner
 *  (the first of them nearest the throne); Aldric comes in at the doors and walks the runner to `stop`; Hel (dark ending) rises beside the dais; banners hang on the walls' feet. */
export const HALL = {
  throne: at(1, 3), gondul: at(3, 3), entry: at(9, 3), stop: at(5, 3), hel: at(2, 1),
  seats: [at(4, 1), at(4, 5), at(6, 1), at(6, 5)],
  banners: [at(2, 0), at(5, 0), at(8, 0), at(0, 1), at(0, 5)],
};

/** The runner: three tiles wide down the middle from x = 2 to the doors. Which edges of tile (x, y) are its border (-x, -y, +x, +y), and whether the -x edge is its fringed end. Null off the runner. */
export function runner(x: number, y: number): { edge: [boolean, boolean, boolean, boolean]; fringe: boolean } | null {
  if (x < 2 || y < 2 || y > 4) return null;
  return { edge: [false, y === 2, false, y === 4], fringe: x === 2 };
}
