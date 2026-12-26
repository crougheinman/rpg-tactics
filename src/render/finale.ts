// Pure: where the last scene stands (2026-12-27). After the stage 3 battle Gondul lifts what is left of the band to a throne on the ally side of the field,
// and Aldric walks to the foot of her pillar. No DOM, no Three: tiles are grid indices.
import { Grid, idx, pathDist } from '../core/game';

/** The throne and the tiles the band is set down on. `taken`: [x, y] of anything that must stay clear (props, her pillar, Hel's tile). `crowd`: how many stand by it.
 *  The throne is the highest free tile in the ally half that has `crowd` free tiles within two steps and not more than one level apart; the band stands in front of it
 *  (toward the camera, larger x + y) so it never hides them. Null if the map has no such place. */
export function staging(g: Grid, taken: number[][], crowd: number): { throne: number; seats: number[] } | null {
  const busy = new Set(taken.map(([x, y]) => idx(g, x, y)));
  const at = (i: number) => [i % g.w, Math.floor(i / g.w)];
  const cand = [...g.height.keys()].filter(i => g.height[i] > 0 && !busy.has(i) && at(i)[0] < g.w / 2).flatMap(i => {
    const [x, y] = at(i);
    const seats = [...g.height.keys()].filter(j => {
      const [a, b] = at(j), d = Math.max(Math.abs(a - x), Math.abs(b - y));
      return j !== i && !busy.has(j) && d <= 2 && Math.abs(g.height[j] - g.height[i]) <= 1 && g.height[j] > 0;
    }).sort((p, q) => dist(at(p), [x, y]) - dist(at(q), [x, y]) || (at(q)[0] + at(q)[1]) - (at(p)[0] + at(p)[1]) || p - q).slice(0, crowd);
    return seats.length === crowd ? [{ throne: i, seats }] : [];
  });
  const mid = [g.w * 0.25, g.h / 2];
  return cand.sort((a, b) => g.height[b.throne] - g.height[a.throne] || dist(at(a.throne), mid) - dist(at(b.throne), mid) || a.throne - b.throne)[0] ?? null;
}
const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Where Aldric stops: of the tiles he can walk to from `from` (height steps <= 1) and that are free, the one nearest the pillar `perch`; ties go to the lower index. */
export function stopTile(g: Grid, from: number, perch: number, taken: number[]): number {
  const d = pathDist(g, [from]), px = perch % g.w, py = Math.floor(perch / g.w), free = [...d.keys()].filter(i => Number.isFinite(d[i]) && (i === from || !taken.includes(i)));
  return free.sort((a, b) => Math.hypot((a % g.w) - px, Math.floor(a / g.w) - py) - Math.hypot((b % g.w) - px, Math.floor(b / g.w) - py) || a - b)[0];
}
