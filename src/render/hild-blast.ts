// Hild's battle-phase attack outside her sprite, as pure maths (no DOM, no Three): the wind of light that rises round her, the light that runs into the head of her staff, the blast she lets go, and what it
// bursts into: light, sparks and a little pale dust. White and the gold of her sun; bound by the Bead it is black in violet, like Orm's orbs (spell.ts). scene.ts draws it, painted/hild-attack.ts is her own part.
// Frames are 1/30 s steps from the press; lengths are whole buffer pixels, y up; each function says what its (0, 0) is.
import { Dot, Plot } from './arrow';
import { EOUT, Pt } from './keys';
import { BAYER4, hash } from './pixel';

/** Her clip is CAST frames (1.2 s: the lock in core/combo.ts). She gathers light on frames CHARGE[0] to CHARGE[1], lets it go on RELEASE, and it strikes on IMPACT, FLIGHT frames later however far the target is;
 *  the last of the dust is out at END, DUST frames after that: all is over. */
export const CAST = 36, CHARGE: Pt = [2, 18], FLIGHT = 3, IMPACT = 22, RELEASE = IMPACT - FLIGHT, DUST = 22, END = IMPACT + DUST;

/** The light from white to dark; its dust from pale to dark; the same two for the Bead, whose light is black at heart. */
export const INKS = [
  '#ffffff', '#fffbdc', '#ffee9a', '#f9cf4e', '#dd9430', '#8f5620',
  '#fdf4d8', '#dccba2', '#a8926c',
  '#08050f', '#f0d8ff', '#cf8cff', '#a24cf0', '#6a2abc', '#32125a',
  '#a394b4', '#6c5a80', '#40304f',
];
export const BEAD = 9;
const WHITE = 0, HOT = 1, PALE = 2, GOLD = 3, AMBER = 4, DARK = 5, DUSTY = 6;
const ramp = (f: number, a: number, b: number) => Math.max(0, Math.min(1, (f - a) / (b - a))), R = Math.round, thin = (x: number, y: number, u: number) => BAYER4[((y & 3) << 2) + (x & 3)] < u * 16;
const el = (bead: boolean) => (bead ? BEAD : 0), spark = (tone: number, bead: boolean) => (bead ? BEAD + Math.max(1, tone) : tone); // a speck is never black: it would be lost

/** The middle of the sun on her staff on every frame of the clip, from the middle of her soles, x toward the target (hild-blast.test.ts holds it to painted/hild-attack.ts). */
export const SUN: Pt[] = [[9, 21], [9, 19], [9, 19], [10, 18], [11, 19], [11, 19], [11, 19], [11, 18], [11, 18], [11, 18], [11, 18], [11, 18], [11, 18], [11, 17], [11, 17], [8, 21], [8, 22], [7, 21], [11, 13], [11, 8], [8, 9], [7, 9], [8, 9], [8, 9], [8, 9], [8, 9], [9, 10], [9, 11], [9, 11], [11, 12], [11, 16], [12, 17], [12, 18], [9, 20], [9, 21], [9, 21]];
export const sunAt = (f: number): Pt => SUN[Math.max(0, Math.min(CAST - 1, f))];
/** Where the blast strikes: its chest, from the middle of the target's soles. */
export const HIT: Pt = [0, 13];

// ---------- the wind ----------

const GUSTS = 34, RX = 14, SQUASH = 0.6; // as in spell.ts: what lies flat is 0.6 as high as wide
/** The wind from below, from the middle of her soles: rings that run out over the ground and streaks of light that shoot up out of it all round her, thicker until she lets go. near: what passes before her. */
export function windAt(f: number, near: boolean, bead: boolean): Dot[] {
  const p = new Plot();
  for (let born = CHARGE[0] + 1; born < RELEASE - 5; born += 4) { // the rings, broken, wider and fainter
    const u = (f - born) / 7, r = 7 + 13 * EOUT(u);
    if (u >= 0 && u < 1) for (let i = 0; i < 150; i++) { const th = (2 * Math.PI * i) / 150, y = r * SQUASH * Math.sin(th); if (y < 0 === near && hash(i >> 3, born, 19) > 0.15 + 0.35 * u) p.put(R(r * Math.cos(th)), R(y), spark(u < 0.4 ? HOT : PALE, bead), 0.75 - 0.4 * u); }
  }
  for (let k = 0; k < GUSTS; k++) {
    const h = (n: number) => hash(k, n, 83), born = CHARGE[0] + Math.floor((k / GUSTS) ** 0.8 * (RELEASE - CHARGE[0] - 3)), life = 7 + Math.floor(3 * h(1)), u = (f - born) / life, th = 2 * Math.PI * ((k * 0.382) % 1);
    if (u < 0 || u >= 1 || Math.sin(th) < 0 !== near) continue;
    const r = RX * (0.55 + 0.6 * h(2)), x = R(r * Math.cos(th)), y0 = r * SQUASH * Math.sin(th), low = R(y0 + (28 + 14 * h(3)) * u ** 1.3), long = R((5 + 7 * h(4)) * Math.sin(Math.PI * Math.min(1, 0.25 + u)));
    if (long > 1) for (let j = 0; j <= long; j++) p.put(x, low + j, spark(j === long ? WHITE : j > long / 2 ? HOT : PALE, bead), (u < 0.7 ? 1 : 0.65) * (j > long * 0.6 ? 1 : j > long * 0.3 ? 0.7 : 0.4));
  }
  return p.dots();
}

// ---------- the charge ----------

const MOTES = 24;
/** The light that runs into the staff's head, from sunAt(f): specks that spiral in from all sides, each with its tail, and the glow they feed, which swells and flickers; a flash as it leaves. */
export function gatherAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), full = ramp(f, CHARGE[0], CHARGE[1] - 2), after = f - RELEASE;
  if (f < CHARGE[0] || after > 3) return [];
  const disc = (r: number, ink: number, a: number) => { for (let y = -Math.ceil(r); y <= r; y++) for (let x = -Math.ceil(r); x <= r; x++) if (Math.hypot(x, y) <= r) p.put(x, y, ink, a); };
  if (after < 0) {
    const beat = (f >> 1) % 2, r = 2 + 6 * full;
    if (full > 0.15) { disc(r + 2 + beat, el(bead) + GOLD, bead ? 0.25 : 0.13); disc(r, el(bead) + (bead ? AMBER : PALE), bead ? 0.4 : 0.24); }
    for (let k = 0; k < MOTES; k++) {
      const h = (n: number) => hash(k, n, 61), life = 7 + Math.floor(3 * h(1)), born = CHARGE[0] - 1 + Math.floor((k / MOTES) * (CHARGE[1] - CHARGE[0] - 5)), far = 13 + 10 * h(2);
      for (let tail = 5; tail >= 0; tail--) {
        const u = (f - born - tail * 0.4) / life;
        if (u < 0 || u >= 1 || f - born >= life) continue;
        const d = far * (1 - u ** 1.6), th = 2 * Math.PI * ((k * 0.618) % 1) + 1.5 * u * u;
        p.put(R(d * Math.cos(th)), R(d * Math.sin(th)), spark([WHITE, HOT, PALE, GOLD, GOLD, AMBER][tail], bead), [1, 1, 0.85, 0.7, 0.55, 0.4][tail]);
      }
    }
    if (full > 0.55) { // the heart of it, a star that trembles
      const arm = 4 + R(4 * ramp(full, 0.55, 1)) - beat * 2;
      for (let n = -arm; n <= arm; n++) for (const [x, y] of [[n, 0], [0, n]]) p.put(x, y, Math.abs(n) < 2 ? el(bead) + WHITE : spark(Math.abs(n) < arm - 2 ? WHITE : PALE, bead), Math.abs(n) > arm - 2 ? 0.7 : 1);
      disc(full > 0.9 ? 2.3 : 1.5, el(bead) + WHITE, 1);
    }
  } else flash(p, [5.5, 5, 3, 1.5][after], [15, 11, 7, 4][after], after, bead);
  return p.dots();
}
/** A burst of light at (0, 0): a white disc (the Bead's: a black hole in a pale rim) and a star of four long and four short rays. */
function flash(p: Plot, r: number, ray: number, age: number, bead: boolean) {
  const m = Math.ceil(ray);
  for (let y = -m; y <= m; y++) for (let x = -m; x <= m; x++) {
    const a = Math.abs(x), b = Math.abs(y), d = Math.hypot(x, y), long = Math.min(a, b) <= (1 - Math.max(a, b) / ray) * 2.2 && Math.max(a, b) <= ray, short = Math.abs(a - b) <= 0.8 * (1 - d / (ray * 0.8)) * 2 && d < ray * 0.75;
    if (d <= r) p.put(x, y, bead ? (d < r - 2 ? BEAD : BEAD + (d < r - 1 ? 1 : 2)) : d < r - 1.6 + (age < 2 ? 1 : 0) ? WHITE : PALE);
    else if (d <= r + 1.2) p.put(x, y, el(bead) + (bead ? 3 : PALE), 0.9);
    else if (long || short) p.put(x, y, spark(Math.max(a, b) < ray * 0.6 ? WHITE + +(age > 1) : age < 2 ? PALE : GOLD, bead), d > ray * 0.8 ? 0.7 : 1);
  }
}

// ---------- the blast ----------

export const TRAIL = 4;
/** The blast from (0, 0), the sun of her staff on RELEASE, to (dx, dy), whole pixels: a beam whose blunt head is at the target exactly on IMPACT, whatever the distance; then its foot runs after it, it wears thin,
 *  and it is gone within TRAIL frames. Two threads of light wind about it. */
export function blastAt(dx: number, dy: number, f: number, bead: boolean): Dot[] {
  const t = f - RELEASE, p = new Plot(), long = Math.hypot(dx, dy);
  if (t < 1 || t >= FLIGHT + TRAIL || !long) return [];
  const c = dx / long, s = dy / long, head = long * Math.min(1, t / FLIGHT), old = Math.max(0, t - FLIGHT), foot = long * [0, 0.3, 0.6, 0.82][old], wide = [4.4, 3.4, 2.2, 1.2][old], m = 9;
  for (let y = Math.min(0, dy) - m; y <= Math.max(0, dy) + m; y++) for (let x = Math.min(0, dx) - m; x <= Math.max(0, dx) + m; x++) {
    const u = x * c + y * s, v = y * c - x * s, near = ramp(u, foot, foot + long * 0.45 + 6), cap = head - u;
    if (u < foot || cap < 0) continue;
    const half = wide * (0.45 + 0.55 * near) * (cap < wide && t < FLIGHT ? Math.sqrt(1 - (1 - cap / wide) ** 2) : 1) + 0.5 * Math.sin(0.55 * u - 2.1 * f), d = Math.abs(v) / Math.max(0.5, half);
    if (d <= 1) p.put(x, y, el(bead) + (d < 0.42 ? WHITE : d < 0.62 ? HOT : d < 0.82 ? PALE : GOLD), d < 0.82 ? 1 : 0.9);
    else if (Math.abs(v) < half + 1.3 && !thin(x, y, old / 3)) p.put(x, y, el(bead) + AMBER, 0.45);
  }
  for (let u = Math.max(foot, head - 34); u < head - 3; u += 0.5) for (const k of [1, -1]) { // the threads
    const w = k * (wide + 2) * Math.sin(0.42 * u - 1.2 * f), x = R(u * c - w * s), y = R(u * s + w * c);
    if (Math.abs(w) > wide - 0.5) p.put(x, y, spark(old ? GOLD : HOT, bead), old ? 0.6 : 0.95);
  }
  return p.dots();
}

// ---------- the impact ----------

const BLAST = 10, SPARKS = 14;
/** The burst, age frames after it struck, round the spot (HIT): a white flash with long rays, a ring that flies apart, sparks. */
export function impactAt(age: number, bead: boolean): Dot[] {
  const p = new Plot(), u = age / BLAST, r = 6 + 14 * EOUT(u);
  if (age < 0 || age >= BLAST) return [];
  if (age > 0) for (let y = -23; y <= 23; y++) for (let x = -23; x <= 23; x++) { // the ring, and a veil of light in it that is eaten up from the middle
    const d = Math.hypot(x, y), th = Math.atan2(y, x), at = d + (1.8 * Math.sin(5 * th + 1) + 1.6 * Math.sin(9 * th)) * u, wide = age < 3 ? 2.6 : age < 6 ? 1.8 : 1.1;
    if (Math.abs(at - r) < wide / 2) { if (hash(R(th * 6), 5, 41) > (age - 2) / 8) p.put(x, y, spark(age < 3 ? WHITE : age < 5 ? HOT : age < 7 ? PALE : GOLD, bead), age < 7 ? 1 : 0.7); }
    else if (at < r && at > r * ramp(age, 0, 5) && !thin(x, y, ramp(age, 2, 7))) p.put(x, y, el(bead) + (at > r * 0.75 ? PALE : GOLD), at > r * 0.75 ? 0.55 : 0.35);
  }
  for (let k = 0; k < SPARKS; k++) {
    const h = (n: number) => hash(k, n, 29), life = 6 + Math.floor(4 * h(1)), v = age / life, th = 2 * Math.PI * ((k + 0.6 * h(2)) / SPARKS), d = 7 + (14 + 10 * h(3)) * EOUT(v);
    if (age < 1 || v >= 1) continue;
    for (let n = 0; n < (v < 0.5 ? 4 : 2); n++) p.put(R((d - n) * Math.cos(th)), R((d - n) * Math.sin(th)), spark(n ? (v < 0.5 ? PALE : GOLD) : v < 0.7 ? WHITE : PALE, bead), n > 2 ? 0.7 : 1);
  }
  if (age < 5) flash(p, [7.5, 9, 6.5, 4, 2][age], [20, 23, 17, 11, 6][age], age, bead);
  return p.dots();
}

export const SPECKS = 24, PUFFS = 8;
/** Speck k of the dust, age frames after the blast struck: thrown out, then slow and sinking a little, or drifting up. null: not there. */
export function speckAt(k: number, age: number) {
  const h = (n: number) => hash(k, n, 71), born = 1 + (k % 4), life = Math.min(DUST - born, 11 + Math.floor(10 * h(1))), u = (age - born) / life, th = 2 * Math.PI * ((k * 0.618) % 1), out = 4 + (9 + 11 * h(2)) * EOUT(Math.min(1, u * 1.3));
  return u < 0 || u >= 1 ? null : { x: R(out * Math.cos(th) + 1.3 * Math.sin(0.35 * age + 6 * h(3))), y: R(0.8 * out * Math.sin(th) + (h(4) < 0.35 ? -9 : 8) * u * u), u, big: k % 3 === 0 };
}
/** The dust of the light, round the same spot: a few pale puffs that roll out to both sides low down, swell and shrink away, and specks of light that twinkle in them and go out one by one. */
export function dustAt(age: number, bead: boolean): Dot[] {
  const p = new Plot();
  for (let k = 0; k < PUFFS; k++) {
    const h = (n: number) => hash(k, n, 67), born = 1 + (k % 3), u = (age - born) / (DUST - 6 - born - Math.floor(5 * h(1))), side = k % 2 ? 1 : -1, out = (6 + 5 * (k >> 1)) * EOUT(u) + 2;
    if (u < 0 || u >= 1) continue;
    const cx = side * out, cy = -11 + 6 * h(2) + (4 + 9 * h(3)) * u, r = (3.6 - 0.35 * (k >> 1) + 0.8 * h(4)) * (u < 0.3 ? 0.6 + 1.3 * u : 1 - 0.85 * ((u - 0.3) / 0.7) ** 1.5);
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
      const X = R(cx) + x, Y = R(cy) + y, d = Math.hypot(x, y) / r, lit = (1.3 * y - 0.6 * x) / r;
      if (d <= 1 && r > 0.8 && !(d > 0.8 && (X + Y) & 1)) p.put(X, Y, (bead ? BEAD : 0) + DUSTY + (lit > 0.1 ? 0 : lit > -0.8 ? 1 : 2), u < 0.5 ? 0.85 : u < 0.8 ? 0.65 : 0.45);
    }
  }
  for (let k = 0; k < SPECKS; k++) {
    const q = speckAt(k, age);
    if (!q) continue;
    const arm = q.big ? (q.u < 0.55 ? 2 : q.u < 0.8 ? 1 : 0) : +(q.u < 0.45), dim = (age + k) % 5 === 0 ? 1 : 0, ink = Math.min(AMBER, dim + (q.u < 0.4 ? WHITE : q.u < 0.65 ? PALE : q.u < 0.85 ? GOLD : AMBER));
    for (let n = -arm; n <= arm; n++) for (const [x, y] of [[n, 0], [0, n]]) p.put(q.x + x, q.y + y, spark(n ? Math.min(DARK, ink + 1 + +(Math.abs(n) > 1)) : ink, bead), q.u < 0.8 ? 1 : 0.75);
  }
  return p.dots();
}
