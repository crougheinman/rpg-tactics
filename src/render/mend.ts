// Hild's mending outside her sprite, as pure maths (no DOM, no Three): the green circle that draws itself under the ally, the light that comes down on them from above, and the motes it leaves.
// scene.ts draws it, painted/hild-mend.ts is her own part. Frames are 1/30 s steps from the order; lengths are whole buffer pixels, y up.
import { Dot, Plot } from './arrow';
import { EOUT, Pt } from './keys';
import { BAYER4, hash } from './pixel';

/** Her clip is MEND frames (1 s). The circle draws itself on frames DRAW[0] to DRAW[1]; the light shows high above on FALL and reaches the ground on LAND: there the wounds close (scene.ts runs onLand);
 *  the circle has crumbled by GONE, the last motes are out at END: all is over. */
export const MEND = 30, DRAW: Pt = [1, 10], FALL = 11, LAND = 16, GONE = 30, END = 34;

/** white, then green from hot to dark, and the gold of her sun. */
export const INKS = ['#ffffff', '#eaffd0', '#a8f27a', '#4cc75a', '#1f8448', '#0d4634', '#ffe99a'];
const WHITE = 0, HOT = 1, LIGHT = 2, MID = 3, DEEP = 4, DARK = 5, GOLD = 6;
const ramp = (f: number, a: number, b: number) => Math.max(0, Math.min(1, (f - a) / (b - a))), R = Math.round, thin = (x: number, y: number, u: number) => BAYER4[((y & 3) << 2) + (x & 3)] < u * 16;

// ---------- on the ground ----------

const RX = 20, SQUASH = 0.6; // as in spell.ts: a circle lying flat is 0.6 as high as wide
const LEAF = ['..#..', '.#.#.', '#.#.#', '.#.#.', '..#..']; // the sign at the four quarters
/** The circle round the middle of the ally's tile: a double ring, a flower of four petals and a sign at each quarter. It draws itself clockwise from the back, shines as the light lands and sends out a ring of light, then crumbles. */
export function circleAt(f: number): Dot[] {
  const p = new Plot(), drawn = ramp(f, DRAW[0] - 1, DRAW[1]), gone = ramp(f, LAND + 4, GONE), flare = f >= LAND && f < LAND + 4;
  if (f < DRAW[0] || gone >= 1) return [];
  /** A point of the circle at `turn` (0-1, clockwise from the back) and radius r, if the pen has been there. */
  const put = (turn: number, r: number, ink: number, a = 1) => {
    turn -= Math.floor(turn);
    if (turn > drawn) return;
    const th = 2 * Math.PI * turn, x = R(r * Math.sin(th)), y = R(r * SQUASH * Math.cos(th)), pen = drawn < 1 && drawn - turn < 0.06;
    if (gone && thin(x, y, gone)) return;
    p.put(x, y, a < 1 ? (flare ? LIGHT : ink) : pen ? WHITE : flare ? Math.max(HOT, ink - 2) : ink, a);
  };
  const line = (n: number, r: (u: number) => number, ink: number, a = 1) => { for (let i = 0; i < n; i++) put(i / n, r(i / n), ink, a); };
  for (let y = -RX; y <= RX; y++) for (let x = -RX; x <= RX; x++) { // a breath of green over the ground inside it
    const r = Math.hypot(x, y / SQUASH);
    if (r < RX - 0.5) put(Math.atan2(x, y / SQUASH) / (2 * Math.PI), r, MID, 0.3);
  }
  line(160, () => RX + 1.2, DARK, 0.8);
  line(160, () => RX, LIGHT);
  line(130, () => RX - 5, MID);
  line(200, u => (RX - 6) * Math.abs(Math.cos(4 * Math.PI * u)), LIGHT);
  for (let q = 0; q < 4; q++) { // the signs stand on the inner ring, between the petals
    const turn = (q + 0.5) / 4, th = 2 * Math.PI * turn, cx = R((RX - 4) * Math.sin(th)), cy = R((RX - 4) * SQUASH * Math.cos(th));
    if (turn < drawn) LEAF.forEach((row, j) => [...row].forEach((c, i) => { if (c === '#' && !(gone && thin(cx + i - 2, cy + 2 - j, gone))) p.put(cx + i - 2, cy + 2 - j, flare ? WHITE : HOT); }));
  }
  const age = f - LAND, r = 4 + 24 * EOUT(age / 8);
  if (age >= 0 && age < 8) for (let i = 0; i < 220; i++) for (let w = 0; w < (age < 3 ? 3 : age < 6 ? 2 : 1); w++) { // the ring of light that runs out from the spot
    const th = (2 * Math.PI * i) / 220, x = R((r - w) * Math.sin(th)), y = R((r - w) * SQUASH * Math.cos(th));
    if (!thin(x, y, ramp(age, 4, 9))) p.put(x, y, age < 2 ? WHITE : age < 5 ? HOT : LIGHT);
  }
  return p.dots();
}

// ---------- the light ----------

const TOP = 104;
/** How far above the ground the light's lower end is: it falls faster and faster to 0 on LAND, stands, and is drawn up again. */
export const lowAt = (f: number) => (f < LAND ? R(84 * (1 - ((f - FALL + 1) / (LAND - FALL + 1)) ** 2)) : R(5.5 * Math.max(0, f - LAND - 5) ** 1.6));
/** Half its width. */
const halfAt = (f: number) => (f < LAND ? 3 : [8, 10, 9.5, 9, 8, 7, 6, 5, 4, 3, 2, 1.5][f - LAND] ?? 0);
/** The shaft of light over the ally, from the soles: the far side of it, or (near) the pale veil that passes in front of the figure. */
export function lightAt(f: number, near: boolean): Dot[] {
  const p = new Plot(), w = halfAt(f), low = lowAt(f);
  if (f < FALL || !w || (near && f < LAND - 1)) return [];
  for (let x = -Math.ceil(w); x <= w; x++) {
    const u = Math.abs(x) / w, foot = low + R(f < LAND ? 5 * u * u : -Math.sqrt(Math.max(0, 1 - u * u)) * w * SQUASH * (near ? 1 : 0.6)), run = hash(x, 3, 7);
    if (u > 1) continue;
    for (let y = foot; y < (near ? 46 : TOP); y++) {
      const tip = f < LAND && y < low + 9 - 4 * u, clear = tip ? 1 : Math.floor(5 * (1 - (near ? ramp(y, 22, 46) : ramp(y, 44, TOP))) + BAYER4[((y & 3) << 2) + (x & 3)] / 16) / 5; // tip: the falling end burns white; clear: above, it comes out of nothing
      if (!clear) continue;
      const streak = ((y + 7 * f + R(40 * run)) % 26) < 7 && run > 0.35; // light running down in it
      if (near) { if (u < 0.75 || streak) p.put(x, y, streak ? WHITE : HOT, clear * (streak ? 0.5 : 0.22)); continue; }
      p.put(x, y, tip || (u < 0.3 && clear > 0.7) ? WHITE : streak ? GOLD : u < (clear > 0.7 ? 0.62 : 0.4) ? HOT : u < 0.86 ? LIGHT : MID, clear * (tip ? 1 : u < 0.3 ? 0.95 : u < 0.62 ? 0.8 : u < 0.86 ? 0.55 : 0.4));
    }
  }
  if (!near && f < FALL + 3) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let n = 1; n < 9 - 2 * (f - FALL); n++) p.put(i * n, low + 3 + j * n, n < 4 ? WHITE : LIGHT); // a star where it opens
  return p.dots();
}

// ---------- the motes ----------

export const MOTES = 26, EARLY = 6;
/** Mote k, from the soles: the first EARLY of them are specks that lift off the ring behind the pen, the others what the light turns into; near: before the ally. null: not there. */
export function moteAt(k: number, f: number) {
  const h = (n: number) => hash(k, n, 53), early = k < EARLY, born = early ? 3 + k : LAND + 1 + Math.floor((k - EARLY) * 0.36), life = 8 + Math.floor(4 * h(1)), u = (f - born) / life;
  if (u < 0 || u >= 1) return null;
  const th = 2 * Math.PI * (early ? 0.25 - (born - DRAW[0]) / (DRAW[1] - DRAW[0]) : (k * 0.382) % 1), out = early ? RX : 7 + 10 * h(2);
  return { x: R(out * Math.cos(th) + 1.2 * Math.sin(0.5 * f + 6 * h(3))), y: R(out * SQUASH * Math.sin(th) + (early ? 10 : 9 + 17 * h(4)) * u ** 0.8 + (early ? 0 : 4 + 14 * h(5) * (1 - 0.2 * u))), u, near: Math.sin(th) < 0, big: !early && k % 2 === 0 };
}
/** The green motes that rise from the ally: little crosses and sparks, white first, then green, then out. */
export function motesAt(f: number, near: boolean): Dot[] {
  const p = new Plot();
  for (let k = 0; k < MOTES; k++) {
    const m = moteAt(k, f);
    if (!m || m.near !== near) continue;
    const ink = m.u < 0.25 ? WHITE : m.u < 0.55 ? HOT : m.u < 0.8 ? LIGHT : MID, arm = m.big ? (m.u < 0.6 ? 2 : m.u < 0.85 ? 1 : 0) : +(m.u < 0.35);
    if (arm > 1) for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [3, 0], [-3, 0], [0, 3], [0, -3]]) p.put(m.x + x, m.y + y, DEEP, 0.75);
    for (let a = -arm; a <= arm; a++) for (const [x, y] of [[a, 0], [0, a]]) p.put(m.x + x, m.y + y, a ? (arm > 1 && Math.abs(a) > 1 ? Math.min(MID, ink + 1) : ink) : m.u < 0.55 ? WHITE : ink);
    if (!m.big) p.put(m.x, m.y - 1 - arm, MID, 0.6);
  }
  return p.dots();
}
