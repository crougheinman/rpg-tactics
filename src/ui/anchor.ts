// Pure placement maths for the HUD parts that stand beside a unit (action stack, tooltip). No DOM.
export interface Box { x: number; y: number; w: number; h: number }

const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** The first of `spots` (top-left corners) for a w x h box that, pushed inside `view`, covers the least: never `hard` boxes if any spot
 *  allows it, then as little of the `soft` ones as possible. `i` is the index of the chosen spot. */
export function settle(spots: number[][], w: number, h: number, view: Box, hard: Box[], soft: Box[] = []) {
  let best = { x: 0, y: 0, i: 0 }, least = Infinity;
  spots.forEach(([sx, sy], i) => {
    const x = Math.round(Math.max(view.x, Math.min(sx, view.x + view.w - w))), y = Math.round(Math.max(view.y, Math.min(sy, view.y + view.h - h)));
    const cost = (bs: Box[]) => bs.reduce((n, b) => n + overlap({ x, y, w, h }, b), 0), c = cost(hard) * 1000 + cost(soft);
    if (c < least) { least = c; best = { x, y, i }; }
  });
  return best;
}
