// The archer's shot outside her sprite, as pure maths (no DOM, no Three): the arrow that crosses the field, and the wing of light on her back that falls to dust as she
// lets go. scene.ts draws it, painted/ylva-combo.ts tunes it. Frames are those of a combo move (1/30 s); lengths are whole buffer pixels, y up.
import { ATTACK_IMPACT, EOUT, Pt } from './keys';
import { hash } from './pixel';

/** The arrow leaves the string on RELEASE, is drawn in flight for FLIGHT frames, however far the target is, and lands with the blow. */
export const FLIGHT = 3, RELEASE = ATTACK_IMPACT - FLIGHT;
/** The wing on one frame: its root [column, row] in the sprite's frame, the side it spreads to (1 toward the target, -1 away, less = foreshortened), its growth 0-1, over: in front of her. */
export type Wing = { at: Pt; side: number; grow: number; over?: boolean } | null;
/** from: the string's middle at the release [column, row]; wing: frames 0 to RELEASE - 1. A shot with a wing has the glowing arrow. */
export interface Shot { from: Pt; wing?: Wing[] }

/** A run of w pixels, 1 px high; ink: an entry of INKS. */
export interface Dot { x: number; y: number; w: number; ink: number; a: number }
const WHITE = 0, PALE = 1, GOLD = 2, AMBER = 3, DARK = 4, SHAFT = 5, STEEL = 6, FLETCH = 7;
export const INKS = ['#ffffff', '#fff3c4', '#fbde74', '#d5832b', '#010d1f', '#f0b34c', '#e0eaed', '#4aaca2'];

/** Shared with spell.ts. Pixels by place, a later one over an earlier one; joined into runs. */
export class Plot {
  private rows = new Map<number, Map<number, [number, number]>>();
  put(x: number, y: number, ink: number, a = 1) { let r = this.rows.get(y); if (!r) this.rows.set(y, r = new Map()); r.set(x, [ink, a]); }
  has(x: number, y: number) { return !!this.rows.get(y)?.has(x); }
  /** Every pixel that is there now (f may add more). */
  each(f: (x: number, y: number, ink: number, a: number) => void) { for (const [x, y, ink, a] of [...this.rows].flatMap(([y, r]) => [...r].map(([x, [ink, a]]) => [x, y, ink, a]))) f(x, y, ink, a); }
  /** n rings of ink around what is there. */
  ring(ink: number, a: number, n = 1) { for (; n > 0; n--) this.each((x, y) => { for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!this.has(x + i, y + j)) this.put(x + i, y + j, ink, a); }); return this; }
  dots(): Dot[] {
    const out: Dot[] = [];
    for (const [y, r] of this.rows) for (const x of [...r.keys()].sort((a, b) => a - b)) {
      const [ink, a] = r.get(x)!, d = out.at(-1);
      if (d && d.y === y && d.x + d.w === x && d.ink === ink && d.a === a) d.w++; else out.push({ x, y, w: 1, ink, a });
    }
    return out;
  }
}

const LENGTH = 12, TRAIL = 4; // the arrow; frames until its glowing trail is gone
/** How far (px) the arrow's point is from the string on frame f, d px from it to the target. */
export const reachAt = (d: number, f: number) => { const from = Math.min(LENGTH, Math.round(d / 2)); return f < RELEASE ? 0 : Math.round(from + ((d - from) * Math.min(FLIGHT, f - RELEASE)) / FLIGHT); };
/** The arrow at (0, 0), whole pixels from the string to (dx, dy), the target's body. [] before the release; from ATTACK_IMPACT on only the fading trail and the star of the glowing one. */
export function arrowAt(dx: number, dy: number, f: number, glow: boolean): Dot[] {
  const d = Math.hypot(dx, dy), long = Math.max(Math.abs(dx), Math.abs(dy)), k = d / (long || 1); // k: px along the way per pixel of the line
  if (f < RELEASE || f >= ATTACK_IMPACT + TRAIL || !d || (!glow && f >= ATTACK_IMPACT)) return [];
  const across: Pt = Math.abs(dx) >= Math.abs(dy) ? [0, 1] : [1, 0], at = (s: number): Pt => [Math.round((dx * s) / d) + 0, Math.round((dy * s) / d) + 0];
  const line = (a: number, b: number, draw: (x: number, y: number, s: number) => void) => { for (let i = Math.max(0, Math.ceil(a / k)); i <= Math.floor(b / k + 0.01); i++) draw(...at(i * k), i * k); };
  const head = reachAt(d, f), tail = Math.max(0, head - LENGTH), flying = f < ATTACK_IMPACT, p = new Plot();
  // where the arrow was: a faint streak, or the glowing one's thinning trail
  if (!glow) line(tail - 10, tail - 1, (x, y, s) => p.put(x, y, STEEL, s > tail - 5 ? 0.6 : 0.3));
  else line(0, flying ? tail : d - 3, (x, y, s) => {
    let age = 0; // frames since the arrow's tail passed here
    while (f - age > RELEASE && reachAt(d, f - age) - LENGTH > s) age++;
    if (!flying) age = Math.max(age, f - ATTACK_IMPACT + 1);
    if (age >= TRAIL) return;
    const a = 1 - age / TRAIL;
    for (const o of age < 2 ? [-1, 1] : []) p.put(x + o * across[0], y + o * across[1], AMBER, a);
    p.put(x, y, age < 2 ? PALE : GOLD, a);
  });
  if (flying) {
    const body = new Plot(), core = glow ? WHITE : SHAFT;
    line(tail, head, (x, y, s) => {
      body.put(x, y, s > head - 3 ? (glow ? WHITE : STEEL) : s < tail + 3 && head >= LENGTH ? (glow ? PALE : FLETCH) : core);
      if ((s > head - 4 && s <= head - 2.5) || (s < tail + 2 && head >= LENGTH)) for (const o of [-1, 1]) body.put(x + o * across[0], y + o * across[1], glow ? PALE : s < tail + 2 ? FLETCH : STEEL); // barbs and feathers
    });
    if (glow) body.ring(GOLD, 1).ring(AMBER, 0.55); else body.ring(DARK, 1);
    for (const q of body.dots()) for (let i = 0; i < q.w; i++) p.put(q.x + i, q.y, q.ink, q.a);
  } else {
    const n = 7 - 2 * (f - ATTACK_IMPACT); // it bursts into a star
    for (let i = -n; i <= n; i++) { const c = Math.abs(i) > n - 2 ? GOLD : WHITE; p.put(dx + i, dy, c); p.put(dx, dy + i, c); if (Math.abs(i) < n / 2) { p.put(dx + i, dy + i, PALE); p.put(dx + i, dy - i, PALE); } }
  }
  return p.dots();
}

// The wing, spread to +x from its root at (0, 0): feathers fan out from an arm that rises from her shoulder. [place on the arm 0-1, angle, length, width], the short ones by the body first.
const ARM: Pt[] = [[0, 0], [5, 7], [8, 15]];
const FEATHERS: [number, number, number, number][] = [[0.1, -0.75, 8, 1.6], [0.28, -0.5, 11, 1.7], [0.46, -0.22, 13, 1.8], [0.62, 0.08, 14, 1.8], [0.76, 0.38, 14.5, 1.8], [0.88, 0.68, 15, 1.8], [0.96, 0.98, 14.5, 1.7], [1, 1.26, 13, 1.5]];
const armAt = (t: number): Pt => { const i = t < 0.5 ? 0 : 1, u = t * 2 - i; return [0, 1].map(k => ARM[i][k] + (ARM[i + 1][k] - ARM[i][k]) * u) as Pt; };
/** The bare wing: a bud (grow 0.1) that gets its feathers one after the other until it is whole (1). */
function plume(side: number, grow: number) {
  const p = new Plot(), size = 0.3 + 0.7 * EOUT(grow), wide = Math.max(0.2, Math.abs(side)), fs = FEATHERS.map(([t, a, len, w], i) => ({ o: armAt(t).map(v => v * size), c: Math.cos(a), s: Math.sin(a), len: len * size * Math.min(1, Math.max(0, grow * 2.2 - i * 0.16)), w: w * (0.6 + 0.4 * size) }));
  for (let y = -12; y <= 32; y++) for (let x = 0; x <= 26; x++) {
    let ink = -1;
    const X = (x + 0.25) / wide;
    for (const { o, c, s, len, w } of [...fs].reverse()) { // the long outer feathers lie behind the inner ones
      const u = (X - o[0]) * c + (y - o[1]) * s, v = (y - o[1]) * c - (X - o[0]) * s, half = w * Math.min(1, (len - u) / 3 + 0.25);
      if (len > 1 && u >= -1 && u <= len && Math.abs(v) <= half) ink = v < -half * 0.35 ? GOLD : u > len - 3 ? PALE : WHITE;
    }
    for (let t = 0; t <= 1; t += 0.05) { const [ax, ay] = armAt(t); if (Math.hypot(X - ax * size, y - ay * size) < 0.6 + size) ink = WHITE; }
    if (ink >= 0) p.put(side < 0 ? -x : x, y, ink);
  }
  return p;
}
/** The wing glows: a rim of gold and a breathing halo, 1-2 px of amber. f: the frame. */
export const wingAt = (side: number, grow: number, f: number): Dot[] => plume(side, grow).ring(GOLD, 0.9).ring(AMBER, f % 2 ? 0.5 : 0.35, 1 + (f % 2)).dots();

/** From the release on the wing is white dust: it crumbles from the tips to the root, and the grains drift off behind her and up, swaying, until they fade (all gone by frame 29). */
export function dustAt(side: number, f: number): Dot[] {
  const age = f - RELEASE, p = new Plot(), dir = Math.sign(side);
  if (age < 0 || f > 28) return [];
  let i = 0;
  plume(side, 1).each((x, y, ink) => {
    const h = (n: number) => hash(++i, n, 83), far = Math.min(1, Math.hypot(x, y) / 28), go = 1 + Math.round(5 * (1 - far) + 4 * h(1)), t = age - go, life = 7 + Math.floor(5 * h(2));
    if (t < 0) return p.put(x, y, age && ink === GOLD ? PALE : WHITE, age && ink === GOLD ? 0.75 : 1); // still in its place, white now
    if (t >= life || h(3) < 0.55) return;
    const u = t / life;
    p.put(x + dir * Math.round(t * (0.3 + 0.9 * h(4))) + Math.round(1.4 * Math.sin(t * 0.5 + 6 * h(5))), y + Math.round(t * (0.2 + 0.7 * h(6))), u < 0.6 ? WHITE : PALE, u < 0.35 ? 1 : u < 0.7 ? 0.7 : 0.4);
  });
  return (age === 0 ? p.ring(PALE, 0.7) : p).dots();
}
