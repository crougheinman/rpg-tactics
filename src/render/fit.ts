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

/** The same for a cinematic's camera shot (crush-cine.ts): the largest whole n that still shows w x h stage pixels (1 stage pixel = 1 buffer pixel). */
export const shotScale = (cssW: number, cssH: number, dpr: number, w: number, h: number) => Math.max(1, Math.floor(Math.min((cssW * dpr) / w, (cssH * dpr) / h)));

/** Touch zoom multiplies the integer upscale (x1, x2, x3), so pixels stay crisp and the picking maths is unchanged. */
export const ZOOM_MAX = 3;

/** A pinch ratio (current finger distance / distance at the last step) turns into one zoom step: spread = in, pinch = out. */
export const pinchStep = (ratio: number): -1 | 0 | 1 => (ratio > 1.3 ? 1 : ratio < 1 / 1.3 ? -1 : 0);

/** Camera pan after the zoom changed from k1 to k2 world units per CSS px, keeping the world point under the screen point p
 *  (CSS px from the view centre, y down) where it is. Pan is the screen-plane camera offset: pan.y grows upward, pan.x rightward. */
export function zoomPan(pan: { x: number; y: number }, p: { x: number; y: number }, k1: number, k2: number) {
  return { x: pan.x + p.x * (k1 - k2), y: pan.y - p.y * (k1 - k2) };
}

/** How far the camera may slide: at least the old 5 x 3.5 tiles, and enough that a zoomed-in view still reaches the map's far edges
 *  (map half-extent 7.5 across / 6.25 tall including the sprites, minus what the view already shows). */
export const panLimit = (viewHalfW: number, viewHalfH: number) => ({ x: Math.max(5, 7.5 - viewHalfW), y: Math.max(3.5, 6.25 - viewHalfH) });

/** Nearest candidate (screen px) within r of (x, y); ties go to the lower tile index. Null when none is close enough. */
export function nearestWithin(x: number, y: number, cands: { tile: number; x: number; y: number }[], r: number): number | null {
  let best: number | null = null, bd = r * r;
  for (const c of cands) {
    const d = (c.x - x) ** 2 + (c.y - y) ** 2;
    if (d < bd || (d === bd && (best === null || c.tile < best))) { best = c.tile; bd = d; }
  }
  return best;
}
