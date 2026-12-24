// Orm's spell outside his sprite, as pure maths (no DOM, no Three): the rune circle under the target, the four orbs over his staff, their flight, and what they burst into:
// light, sparks and smoke. Red, green, blue, yellow; bound by the Bead all four are black in a violet aura. scene.ts draws it, painted/orm-spell.ts is his own part.
// Frames are 1/30 s steps from the press; lengths are whole buffer pixels, y up.
import { Dot, Plot } from './arrow';
import { EOUT, Pt } from './keys';
import { BAYER4, hash } from './pixel';

/** His clip is CAST frames (1.2 s: the lock in core/combo.ts). The circle draws itself on frames DRAW[0] to DRAW[1]; orb i takes shape from SUMMON[i], leaves on RELEASES[i] and strikes on IMPACTS[i], FLIGHT frames later
 *  however far the target is; its smoke is gone SMOKE frames after that, the last of it at END: all is over. */
export const CAST = 36, FLIGHT = 3, SMOKE = 16, DRAW: Pt = [2, 10], SUMMON = [3, 5, 7, 9], IMPACTS = [18, 22, 26, 30], RELEASES = IMPACTS.map(f => f - FLIGHT), END = IMPACTS[3] + SMOKE;
export const ORBS = 4;

/** The damage in ORBS whole parts that add up to it, the larger ones first: 22 is 6, 6, 5, 5 and 1 is 1, 0, 0, 0. */
export const split = (total: number) => Array.from({ length: ORBS }, (_, i) => Math.floor(total / ORBS) + +(i < total % ORBS));

/** [hot, light, mid, dark] of red, green, blue, yellow, and of the Bead's orbs (BEAD); then the smoke's light to dark, white, and the black of the Bead's orbs. */
export const INKS = [
  '#ffd9b8', '#ff6b45', '#dc2c30', '#78142a',
  '#e0ffb8', '#74e858', '#2c9c40', '#14502e',
  '#d2f4ff', '#58b8ff', '#2c60dc', '#1c2a7c',
  '#fff8c8', '#ffe04e', '#e09c1c', '#8a4e10',
  '#f0d8ff', '#bc62ff', '#7430c8', '#32125a',
  '#b4aca4', '#857d78', '#595356', '#363038',
  '#ffffff', '#08050f',
];
export const BEAD = 4;
const HOT = 0, LIGHT = 1, MID = 2, DARK = 3, GREY = 20, WHITE = 24, BLACK = 25;
const ramp = (f: number, a: number, b: number) => Math.max(0, Math.min(1, (f - a) / (b - a))), R = Math.round;
/** The colours orb i comes in. */
export const element = (i: number, bead: boolean) => (bead ? BEAD : i % ORBS) * 4;

// ---------- the circle ----------

const RX = 20, SQUASH = 0.6; // px across; the camera looks down at 37 degrees, so what lies flat is 0.6 as high as wide
const RUNES = ['#.#|###|#.#', '##.|#.#|#..', '.#.|###|.#.', '#..|#.#|###', '##.|.#.|.##', '#.#|.#.|#.#', '###|#..|#.#', '.##|##.|.#.']; // too small to be read, meant to look like futhark
/** The rune circle on the ground, round the middle of the target's tile: a double ring, a star of two squares and eight runes. It draws itself clockwise from the back, each quarter in the colour of its orb; the quarter flares
 *  when that orb strikes; then it crumbles. */
export function circleAt(f: number, bead: boolean): Dot[] {
  const p = new Plot(), drawn = ramp(f, DRAW[0] - 1, DRAW[1]), gone = ramp(f, IMPACTS[3] + 2, IMPACTS[3] + 12);
  if (f < DRAW[0] || gone >= 1) return [];
  /** A point of the circle at `turn` (0-1, clockwise from the back) and radius r; false: not drawn yet. */
  const put = (turn: number, r: number, tone: number, a: number, fill = false) => {
    turn -= Math.floor(turn);
    if (turn > drawn) return;
    const th = 2 * Math.PI * turn, x = R(r * Math.sin(th)), y = R(r * SQUASH * Math.cos(th)), q = Math.min(3, Math.floor(turn * 4)), flare = f - IMPACTS[q];
    if (gone && BAYER4[((y & 3) << 2) + (x & 3)] < gone * 16) return;
    const lead = drawn < 1 && drawn - turn < 0.05, wave = ((f >> 1) + Math.floor(turn * 16)) % 8 < 2; // the pen's bright point; later a glint that runs round
    p.put(x, y, lead || (flare >= 0 && flare < 3) ? (fill ? element(q, bead) + LIGHT : WHITE) : element(q, bead) + (wave && tone < DARK ? Math.max(HOT, tone - 1) : tone), a);
  };
  const line = (n: number, f: (u: number) => void) => { for (let i = 0; i < n; i++) f(i / n); };
  for (let y = -RX; y <= RX; y++) for (let x = -RX; x <= RX; x++) { // a breath of its colour over the ground inside it
    const r = Math.hypot(x, y / SQUASH);
    if (r < RX - 0.5 && Math.abs(y) < RX * SQUASH) put(Math.atan2(x, y / SQUASH) / (2 * Math.PI), r, bead ? DARK : MID, bead ? 0.5 : 0.26, true);
  }
  line(160, u => put(u, RX, LIGHT, 1));
  line(160, u => put(u, RX + 1.2, DARK, 0.8));
  line(120, u => put(u, RX - 7, MID, 1));
  for (const at of [0, 0.125]) line(120, u => { // the star: two squares, a straight line from corner to corner
    const k = Math.floor(u * 4), t = u * 4 - k, [a, b] = [k, k + 1].map(c => 2 * Math.PI * (c / 4 + at)), x = Math.sin(a) + (Math.sin(b) - Math.sin(a)) * t, y = Math.cos(a) + (Math.cos(b) - Math.cos(a)) * t;
    put(Math.atan2(x, y) / (2 * Math.PI), Math.hypot(x, y) * (RX - 7), at ? DARK : LIGHT, 1);
  });
  RUNES.forEach((rune, i) => { // upright in the picture, on the band between the rings
    const turn = (i + 0.5) / 8, th = 2 * Math.PI * turn, cx = R((RX - 3.3) * Math.sin(th)), cy = R((RX - 3.3) * SQUASH * Math.cos(th));
    if (turn < drawn) rune.split('|').forEach((row, j) => [...row].forEach((c, k) => { const x = cx + k - 1, y = cy + 1 - j; if (c === '#') put(Math.atan2(x, y / SQUASH) / (2 * Math.PI), Math.hypot(x, y / SQUASH), HOT, 1); }));
  });
  return p.dots();
}

// ---------- the orbs ----------

/** Orb i while it floats, from the middle of his soles, x toward the target: a crown over his staff that turns slowly, each orb bobbing; size 0-3. null: not there yet, or on its way. */
export function orbAt(i: number, f: number) {
  if (f < SUMMON[i] || f > RELEASES[i]) return null;
  const a = Math.PI * (0.8 - i / 2) - 0.08 * (f - SUMMON[0]); // the first to go is at the front
  return { x: R(3 + 14 * Math.cos(a)), y: R(45 + 8.5 * Math.sin(a) + Math.sin(0.55 * f + 1.7 * i)), size: Math.min(3, f - SUMMON[i]) };
}
/** Where orb i strikes the target, from its chest: not four times the same spot. */
export const HITS: Pt[] = [[-3, 4], [4, -1], [-2, -4], [2, 2]];

function ball(p: Plot, x: number, y: number, size: number, el: number, f: number) {
  const b = new Plot(), bead = el === BEAD * 4, r2 = [0.5, 1, 5.5, 10.5][size];
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (i * i + j * j <= r2) {
    const lit = j - i; // the light comes from the upper left
    b.put(i, j, size < 2 ? (bead ? el + HOT : WHITE) : bead ? (i === -1 && j === 1 ? el + LIGHT : i * i + j * j > 6 && lit < -2 ? el + DARK : BLACK) : i === -1 && j === 1 ? WHITE : lit > 2 ? el + HOT : lit > 0 ? el + LIGHT : lit > -4 ? el + MID : el + DARK);
  }
  const beat = (f >> 1) % 2, halo = (r2: number, ink: number, a: number) => { for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) if (i * i + j * j <= r2 && !b.has(i, j)) b.put(i, j, ink, a); };
  if (size === 3) { halo(18, el + LIGHT, bead ? 1 : 0.6); halo(bead && beat ? 34 : 29, el + MID, bead ? (beat ? 0.8 : 0.55) : beat ? 0.45 : 0.25); } // the Bead's aura is solid, and it beats
  else b.ring(el + LIGHT, 0.8);
  b.each((i, j, ink, a) => p.put(x + i, y + j, ink, a));
}
/** Orb i as it is summoned and floats at (0, 0): a spark, a bead, a ball in its halo. */
export function floatAt(i: number, f: number, bead: boolean): Dot[] {
  const o = orbAt(i, f), p = new Plot(), el = element(i, bead);
  if (!o) return [];
  ball(p, 0, 0, o.size, el, f);
  if (o.size < 3) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let n = 2; n < 6 - o.size; n++) p.put(x * (n + o.size), y * (n + o.size), el + HOT, 0.9); // it flashes into being
  return p.dots();
}
/** Orb i in flight, from (0, 0) to (dx, dy), whole pixels: at the target exactly on its impact frame, whatever the distance, and there no more; the light it leaves behind thins out within TRAIL frames. */
export const TRAIL = 4;
export function flightAt(i: number, dx: number, dy: number, f: number, bead: boolean): Dot[] {
  const t = f - RELEASES[i], long = Math.max(Math.abs(dx), Math.abs(dy), 1), p = new Plot(), el = element(i, bead);
  if (t < 1 || t >= FLIGHT + TRAIL) return [];
  const head = (n: number) => Math.min(FLIGHT, n) / FLIGHT, tall = Math.abs(dx) >= Math.abs(dy);
  for (let s = 0; s <= long; s++) {
    const u = s / long;
    if (u > head(t)) break;
    let age = 0; // frames since it passed here
    while (age < t && head(t - age - 1) >= u) age++;
    if (t > FLIGHT) age = Math.max(age, t - FLIGHT);
    if (age >= TRAIL) continue;
    const x = R(dx * u), y = R(dy * u), half = [2, 1, 0, 0][age], a = [0.9, 0.65, 0.45, 0.25][age];
    for (let o = -half; o <= half; o++) { const c = Math.abs(o) === half ? (bead ? LIGHT : MID) : bead ? DARK : age ? MID : LIGHT; p.put(x + (tall ? 0 : o), y + (tall ? o : 0), el + c, a); }
  }
  if (t < FLIGHT) ball(p, R(dx * head(t)), R(dy * head(t)), 3, el, f);
  return p.dots();
}

// ---------- the impact ----------

const BLAST = 10, SPARKS = 12;
/** The burst of orb i, age frames after it struck, round the spot: a white core, a ring that flies apart, sparks that fall. The Bead's core is a black hole with a violet rim. */
export function burstAt(i: number, age: number, bead: boolean): Dot[] {
  const p = new Plot(), el = element(i, bead);
  if (age < 0 || age >= BLAST) return [];
  const u = age / BLAST, r = 5 + 12 * EOUT(u), hollow = [0, 0, 0.3, 0.45, 0.6, 0.72, 0.84][age] ?? 1, thick = age < 2 ? 3 : age < 5 ? 2.2 : 1.3;
  for (let y = -18; y <= 18; y++) for (let x = -18; x <= 18; x++) {
    const d = Math.hypot(x, y), th = Math.atan2(y, x), ragged = d + (1.3 * Math.sin(3 * th + 2 * i) + 1.1 * Math.sin(8 * th + i)) * u;
    if (age < 4 && d < [5.5, 7.5, 6, 3.5][age]) { // the flash
      const deep = d / [5.5, 7.5, 6, 3.5][age];
      p.put(x, y, bead && age ? (deep < 0.62 ? BLACK : deep < 0.82 ? el + LIGHT : el + HOT) : deep < [1, 0.6, 0.35, 0][age] ? WHITE : deep < 0.75 ? el + HOT : el + LIGHT);
    } else if (age > 1 && ragged < r && ragged > r * hollow) { // the fire behind the ring, eaten up from the inside
      const band = (ragged / r - hollow) / (1 - hollow);
      if (band > 0.3 || (x + y) & 1) p.put(x, y, el + (band > 0.65 ? LIGHT : band > 0.3 ? MID : DARK), 0.9);
    }
    if (age && Math.abs(ragged - r) < thick / 2 && hash(R(th * 6), i, 41) > (age - 4) / 7) p.put(x, y, el + (age === 2 ? HOT : age < 6 ? LIGHT : age < 8 ? MID : DARK), age < 8 ? 1 : 0.7);
  }
  for (let k = 0; k < SPARKS; k++) {
    const h = (n: number) => hash(i * SPARKS + k, n, 29), life = 6 + Math.floor(4 * h(1)), v = age / life, th = 2 * Math.PI * ((k + 0.6 * h(2)) / SPARKS), d = 6 + (12 + 10 * h(3)) * EOUT(v);
    if (age < 1 || v >= 1) continue;
    const x = R(d * Math.cos(th)), y = R(d * Math.sin(th) - 8 * v * v), c = el + (v < 0.35 ? HOT : v < 0.7 ? LIGHT : MID);
    p.put(x, y, c);
    if (v < 0.6) { p.put(R((d - 2) * Math.cos(th)), R((d - 2) * Math.sin(th) - 8 * v * v), c); if (k % 2) { p.put(x + 1, y, c); p.put(x, y - 1, c); p.put(x + 1, y - 1, c); } }
  }
  return p.dots();
}

const PUFFS = 7;
/** Puff k of the smoke of orb i, age frames after it struck: thrown out of the blast, then drifting up, swelling and thinning. null: not there. */
export function puffAt(i: number, k: number, age: number) {
  const h = (n: number) => hash(i * PUFFS + k, n, 67), born = 1 + (k % 4), life = SMOKE - born - Math.floor(3 * h(1)), u = (age - born) / life;
  if (u < 0 || u >= 1) return null;
  const th = 2 * Math.PI * ((k + 0.5 * h(2)) / PUFFS), out = (5 + 8 * h(3)) * EOUT(u);
  return { x: R(out * Math.cos(th) + 1.5 * Math.sin(0.3 * age + 6 * h(4))), y: R(0.6 * out * Math.sin(th) - 1 + (9 + 11 * h(5)) * u), r: (2.2 + 1.6 * h(6)) * (0.7 + 0.9 * EOUT(u)), u };
}
/** The smoke of orb i: grey puffs lit from the upper left, their undersides still in its colour at first; ragged at the edge, they thin out pixel by pixel. */
export function smokeAt(i: number, age: number, bead: boolean): Dot[] {
  const p = new Plot(), el = element(i, bead);
  for (let k = 0; k < PUFFS; k++) {
    const q = puffAt(i, k, age);
    if (!q) continue;
    for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) {
      const X = q.x + x, Y = q.y + y, d = Math.hypot(x, y) / q.r, lit = (1.3 * y - 0.6 * x) / q.r;
      if (d > 1 || (d > 0.78 && (X + Y) & 1) || BAYER4[((Y & 3) << 2) + (X & 3)] < 16 * ramp(q.u, 0.55, 1) * (0.4 + d)) continue;
      p.put(X, Y, age < 6 && lit < -0.7 ? el + DARK : GREY + +bead + (lit > 0.15 ? 0 : lit > -0.8 ? 1 : 2), q.u < 0.4 ? 0.85 : q.u < 0.7 ? 0.7 : 0.5);
    }
  }
  return p.dots();
}
