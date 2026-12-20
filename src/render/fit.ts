// Pure screen-fit helpers for the scene (no DOM, no Three): the integer upscale and the touch pick.

/** World units the view must show so the whole 10x10 map fits: ~10.5 tall (terrain columns + sprites) and 13 across (the map
 *  diamond is ~14.1 wide but its outermost tile centres span 12.7, so at worst half of a corner tile's tip is cut). */
export const MAP_H = 10.5, MAP_W = 13;

/**
 * Integer upscale n (device pixels per buffer pixel; 1 buffer pixel = 1/pxPerUnit world unit): the largest n that still shows
 * the whole map. A 1280x800 desktop keeps n = 3 (as before); phones get ~1 CSS px per buffer pixel. Never below 1.
 */
export function viewScale(cssW: number, cssH: number, dpr: number, pxPerUnit = 24) {
  const fit = (css: number, units: number) => Math.floor((css * dpr) / pxPerUnit / units);
  return Math.max(1, Math.min(fit(cssH, MAP_H), fit(cssW, MAP_W)));
}

/** Nearest candidate (screen px) within r of (x, y); ties go to the lower tile index. Null when none is close enough. */
export function nearestWithin(x: number, y: number, cands: { tile: number; x: number; y: number }[], r: number): number | null {
  let best: number | null = null, bd = r * r;
  for (const c of cands) {
    const d = (c.x - x) ** 2 + (c.y - y) ** 2;
    if (d < bd || (d === bd && (best === null || c.tile < best))) { best = c.tile; bd = d; }
  }
  return best;
}
