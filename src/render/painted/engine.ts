// Animates a painted 32x32 still (public/sprites/<name>.png) without new art: a PaintedSpec (one file per character beside this one) cuts it into parts
// with a hand-authored letter mask and says what the parts hide; every frame is the parts put back together at whole-pixel offsets. Every colour is one of
// the still's own (patches and redrawn weapons sample it by position). Pure, no DOM. All coordinates are the still's.
import { ANIM_LEN, Anim, EIN, ELIN, EOUT, FOOT_X, FRAMES, Key, Pt, frames30, smooth, track } from '../keys';
import { Ix, RGB } from '../pixel';

/** Whole-figure pose; offsets in px from the still. Points and numbers interpolate between keys, `shut`, `fx` and `back` switch when their key is reached. */
export interface Rig {
  bob: number; lean: number; br: number; head: Pt; // drop / forward shift of everything above the legs; chest-only drop (the breath); head on top of those
  hand: Pt; ang: number; far: Pt; // weapon hand (absolute, before lean and bob), weapon angle (radians, 0 = forward, + = clockwise), far hand (shield, bow) shift
  nf: Pt; ff: Pt; kneel: number; // near / far foot [shift, lift]; > 0.5: the near shin lies on the ground
  sway: Pt; tail: Pt; tip: number; shut: number; // cape / robe hem, plume or hair tip, weapon tip, eyes shut (0 / 1)
  rot: number; fy: number; // the fall (0 upright, 1 on the back), lift after it
  flip: number; // a somersault backward in mid-air, in quarter turns (4 = once round) about the frame's middle, where it has the most room; COMBO_MOVE's lift carries it
  two: number; back: number; // the far hand's way from its place (0) to the weapon's grip (1); 1: arm and weapon go behind the figure (stepped)
  wind: Pt; // loose hair blown up from below: [how far 0-1, time in frames (its flutter)]; [0, 0] = hanging as painted (Hild)
  arm: Pt; nod: number; // the free far hand's shift from its painted place, on an arm of its own ([0, 0] = as painted); the head bowed (+) or thrown back (-), about 7 degrees each
  free: number; ground: number; // both stepped, for frames with room around the figure (paintedCrush): 1 = the weapon is not shortened at the frame's edges, 2 = nor at the ground; 1 = `flip` tilts only what is above the legs, about the hips, and the lowest pixel is put on the soles' row
  pull: number; fx: number; // free for the character's own draw: a gradual one (bow string, staff glow), a stepped one (slash trail strength, arrow gone)
}
/** One animation: keyframes (frames 0-29, only what differs from the rest pose; hem and tail follow 2-3 frames late), or the pose of each frame. */
export type Clip = Key<Rig>[] | ((i: number) => Partial<Rig>);

export type Px = [x: number, y: number, colour: number];
/** What a spec's draw paints with. X / Y: the torso's whole-pixel shift, cy: the chest's (Y + the breath), hd: the head's, H: the weapon hand. */
export interface Kit {
  X: number; Y: number; cy: number; hd: Pt; H: Pt;
  /** The still's colour behind an `inks` letter. */
  ink(letter: string): number;
  set(x: number, y: number, colour: number): void;
  /** Paints a part shifted by (ox, oy), each pixel pushed further by at(x, y); a row that a stretch leaves open is filled from the one above it. */
  stamp(part: string, ox: number, oy: number, at?: (x: number, y: number) => Pt): void;
  /** Draws loose pixels with a 1 px black outline around them. */
  solid(px: Px[]): void;
  /** Every pixel whose (along, across) position on the axis from `o` at angle `a` gets a colour from `tex`, < 0 = none (inverse mapping: no holes at any angle). */
  bar(o: Pt, a: number, tex: (u: number, v: number) => number): Px[];
  /** Parts R (far) and L (near): the boot moves whole, the rows above lean from the hip to it; kneeling turns L a quarter. */
  legs(): void;
}

/** One painted character. Only mask, inks, patch, grip, ang, legs, pivot, draw and attack are needed; the rest tunes the shared animations. */
export interface PaintedSpec {
  /** 32 rows of 32: which part each pixel of the still belongs to ('.' = none). Letters are free, but legs() wants L and R. */
  mask: string[];
  /** Letter -> the pixel of the still whose colour it stands for. `K` is the outline black. */
  inks: Record<string, Pt>;
  /** Letters of every near-black outline tone (stripped and redrawn while the figure turns in the fall). Default: K. */
  blacks?: string[];
  /** What a part has where another one covers it in the still: part -> [first row, first column, rows of ink letters]. */
  patch: Record<string, [number, number, string[]]>;
  /** The weapon hand and the weapon's angle as painted. */
  grip: Pt; ang: number;
  /** First row of the trousers under the belt, first boot row, and where a kneeling shin goes: still pixel (x, y) lands on (kneel[0] - y, kneel[1] + x). */
  legs: { hip: number; boot: number; kneel: Pt };
  /** The heels: the fall turns the figure about this point. */
  pivot: Pt;
  /** Paints one frame back to front: which part goes over which, and how arm and weapon follow the hand. Runs for every frame of every animation. */
  draw(k: Kit, p: Rig): void;
  /** Rest -> wind-up -> the blow on ATTACK_IMPACT (12) -> back to rest on 29. */
  attack: Clip;
  /** Further attacks for the battle phase, played in turn (paintedCombo); same rule as `attack`, but a keyframed one runs to its last key, however long that is. */
  combo?: Clip[];
  /** His part in an isolated Soul Crush (paintedCrush): one long clip, as many frames as its last key says, on a larger cell. */
  crush?: Clip;
  /** Px: how far the chest sinks (1), the hem lifts (1.6). */
  idle?: { breath?: number; hem?: number };
  /** Px: half a step (4), foot lift (2), where the hips draw the [near, far] foot ([2, -2]), torso bob (1, upward), [weapon, far] hand swing ([2, 1]), hand lift (1). */
  walk?: { stride?: number; lift?: number; hips?: Pt; bob?: number; swing?: Pt; carry?: number };
  /** Px: thrown back (2), pressed down (1). */
  hit?: { lean?: number; bob?: number };
  /** Px the body sinks on its knees (4); what differs in the lying pose (drawn upright, then turned a quarter left: ang PI / 2 = level with the ground). */
  death?: { sink?: number; lie?: Partial<Rig> };
  /** Replaces a whole shared animation (ko always follows from the last frame of death). */
  clips?: Partial<Record<Exclude<Anim, 'attack' | 'ko'>, Clip>>;
}

const W = 64, O = 16; // working canvas (room for swings and falls), the still's origin in it
const R = Math.round;
type Img = Int16Array;

/** The parts a mask cuts a still into (with what they hide), and the pens that put them on a w x h canvas with the still's origin at (ox, oy). begin(): a new, empty frame. `reach`: how far a bar can go. */
export function pens(still: Ix, { mask, inks, patch }: Pick<PaintedSpec, 'mask' | 'inks' | 'patch'>, w = W, h = W, ox = O, oy = O, reach = 17) {
  const N = still.w, ink = (k: string) => still.px[inks[k][1] * N + inks[k][0]], parts: Record<string, Px[]> = {}, BLACK = ink('K');
  mask.forEach((row, y) => [...row].forEach((k, x) => { if (k !== '.' && still.px[y * N + x] >= 0) (parts[k] ??= []).push([x, y, still.px[y * N + x]]); }));
  for (const [k, [y0, x0, rows]] of Object.entries(patch)) rows.forEach((row, j) => [...row].forEach((c, i) => {
    if (c !== '.' && mask[y0 + j][x0 + i] !== k) (parts[k] ??= []).push([x0 + i, y0 + j, ink(c)]);
  }));

  let img: Img;
  const begin = () => (img = new Int16Array(w * h).fill(-1));
  const set: Kit['set'] = (x, y, c) => { x += ox; y += oy; if (x >= 0 && y >= 0 && x < w && y < h) img[y * w + x] = c; };
  const stamp: Kit['stamp'] = (k, dx, dy, at = () => [0, 0]) => {
    const px = (parts[k] ?? []).map(([x, y, c]): Px => { const [sx, sy] = at(x, y); return [x + dx + R(sx), y + dy + R(sy), c]; }), on = new Set(px.map(([x, y]) => y * W + x));
    for (const [x, y, c] of px) if (!on.has((y + 1) * W + x) && on.has((y + 2) * W + x)) set(x, y + 1, c);
    for (const [x, y, c] of px) set(x, y, c);
  };
  const solid: Kit['solid'] = px => { for (const [x, y] of px) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) set(x + i, y + j, BLACK); for (const [x, y, c] of px) set(x, y, c); };
  const bar: Kit['bar'] = (o, a, tex) => {
    const out: Px[] = [], c = Math.cos(a), s = Math.sin(a);
    for (let y = Math.floor(o[1]) - reach; y <= o[1] + reach + 1; y++) for (let x = Math.floor(o[0]) - reach; x <= o[0] + reach + 1; x++) {
      const t = tex((x - o[0]) * c + (y - o[1]) * s, (y - o[1]) * c - (x - o[0]) * s);
      if (t >= 0) out.push([x, y, t]);
    }
    return out;
  };
  return { parts, begin, ink, set, stamp, solid, bar };
}

/** Pure: the 6 x ANIM_LEN frames (ANIM order) of the painted figure over the still's own palette, shifted by (dx, dy) onto the sprite anchor. */
export const paintedFrames = (still: Ix, spec: PaintedSpec, dx = 0, dy = 0): Ix[] => animator(still, spec, dx, dy).rows();
/** Pure: the frames of each move of the spec's combo (ANIM_LEN, or up to its last key), made exactly like paintedFrames (same palette, same anchor); [] without one. */
export const paintedCombo = (still: Ix, spec: PaintedSpec, dx = 0, dy = 0): Ix[][] => animator(still, spec, dx, dy).combo();
/** Pure: the frames of the spec's `crush` clip, `pad` px of room on every side of the usual frame (8: 48x48, the soles on row 39); [] without one. */
export const paintedCrush = (still: Ix, spec: PaintedSpec, dx = 0, dy = 0, pad = 8): Ix[] => animator(still, spec, dx, dy).crush(pad);

function animator(still: Ix, spec: PaintedSpec, dx: number, dy: number) {
  const N = still.w, { parts, begin, ink, set, stamp, solid, bar } = pens(still, spec), blacks = (spec.blacks ?? ['K']).map(ink);
  const { hip, boot, kneel } = spec.legs;
  const leg = (k: 'L' | 'R', [fx, lift]: Pt, x0: number) => stamp(k, 0, 0, (_, y) => [x0 + (R(fx) - x0) * Math.min(1, Math.max(0, (y - hip) / (boot - hip))), y >= boot ? -R(lift) : 0]);
  /** A leg too far out for that (a lunge, a leap): redrawn as a bar from the hip `y0` px down to the boot, in the colours of its first row. */
  const reach = (k: 'L' | 'R', [fx, lift]: Pt, x0: number, y0: number) => {
    const px = parts[k] ?? [], row = px.filter(([, y]) => y === hip).sort((a, b) => a[0] - b[0]), mid = row.reduce((n, [x]) => n + x, 0) / row.length, cloth = row.map(q => q[2]).filter(c => !blacks.includes(c));
    const o: Pt = [mid + x0, hip + 1 + y0 * 0.4], to: Pt = [mid + R(fx), boot - R(lift)], len = Math.hypot(to[0] - o[0], to[1] - o[1]), wide = cloth.length / 2 + 0.2;
    solid(bar(o, Math.atan2(to[1] - o[1], to[0] - o[0]), (u, v) => (u >= -2 && u <= len && Math.abs(v) < wide - (0.7 * u) / len ? cloth[Math.min(cloth.length - 1, Math.floor(wide - v))] : -1)));
    for (const [x, y, c] of px) if (y >= boot) set(x + R(fx), y - R(lift), c);
  };

  const draw = (p: Rig, only?: 'body' | 'legs'): Img => {
    const img = begin(), X = R(p.lean), Y = R(p.bob), cy = Y + R(p.br);
    const legs = () => {
      if (only === 'body') return;
      const far = (f: Pt) => p.free > 0 && (Math.abs(f[0] - X * 0.5) > 5 || f[1] < -1);
      if (far(p.ff)) reach('R', p.ff, X * 0.7, Y); else leg('R', p.ff, X * 0.5);
      if (p.kneel > 0.5 && p.rot < 0.15) parts.L?.forEach(([x, y, c]) => set(kneel[0] - y + R(p.nf[0]), kneel[1] + x, c)); // a quarter turn, shin and boot on the ground behind the knee
      else if (far(p.nf)) reach('L', p.nf, X * 0.7, Y);
      else leg('L', p.nf, X * 0.5);
    };
    if (only === 'legs') legs();
    else spec.draw({ X, Y, cy, hd: [X + R(p.head[0]), cy + R(p.head[1])], H: [R(p.hand[0]) + X, R(p.hand[1]) + Y], ink, set, stamp, solid, bar, legs }, p);
    return img;
  };

  const [gx, gy] = spec.grip, base: Rig = { bob: 0, lean: 0, br: 0, head: [0, 0], hand: spec.grip, ang: spec.ang, far: [0, 0], nf: [0, 0], ff: [0, 0], kneel: 0, sway: [0, 0], tail: [0, 0], tip: 0, shut: 0, rot: 0, fy: 0, flip: 0, two: 0, back: 0, wind: [0, 0], arm: [0, 0], nod: 0, free: 0, ground: 0, pull: 0, fx: 0 };
  const play = (clip: Clip, lag = 2): Rig[] => {
    if (typeof clip === 'function') return frames30(i => ({ ...base, ...clip(i) }));
    const s = track(base, clip, ['shut', 'fx', 'back', 'free', 'ground']);
    return Array.from({ length: clip.at(-1)![0] + 1 }, (_, i) => ({ ...s(i), sway: s(i - lag).sway, tail: s(i - lag - 1).tail }));
  };

  // idle: a breath, each part a beat after the one before it; a blink on 16-18
  const { breath = 1, hem = 1.6 } = spec.idle ?? {};
  const idle: Clip = i => {
    const u = i / ANIM_LEN, wave = (lag: number) => breath * smooth(u, lag), br = R(wave(0));
    return { br, head: [0, R(wave(0.07)) - br], hand: [gx, gy + R(wave(0.13))], sway: [0, -R(hem * smooth(u, 0.3))], tail: [0, R(wave(0.2))], tip: wave(0.2), shut: +(i >= 16 && i <= 18) };
  };

  // walk: the code sprites' gait (two steps per loop, a planted foot slides back at the body's speed); the legs swing about hips drawn together from the wide stance
  const { stride = 4, lift = 2, hips = [2, -2], bob: rise = 1, swing = [2, 1], carry = 1 } = spec.walk ?? {};
  const foot = (u: number, at: number): Pt => { u -= Math.floor(u); if (u < 0.5) return [at + stride - 4 * stride * u, 0]; const v = 2 * u - 1; return [at - stride + 2 * stride * v * v * (3 - 2 * v), lift * Math.sin(Math.PI * v)]; };
  const tor = (u: number) => rise * (0.55 * Math.cos(4 * Math.PI * (u - 0.05)) - 0.45);
  const walk: Clip = i => {
    const u = i / ANIM_LEN, sw = Math.cos(2 * Math.PI * (u - 0.04)), bob = R(tor(u));
    return { nf: foot(u, hips[0]), ff: foot(u + 0.5, hips[1]), bob, head: [0, R(tor(u - 0.05)) - bob], hand: [gx - swing[0] * sw, gy - carry], far: [swing[1] * sw, 0], tip: -0.5 + 0.8 * Math.sin(2 * Math.PI * (u - 0.1)),
      sway: [0.6 + 0.6 * Math.sin(4 * Math.PI * (u - 0.2)), -1.2 + 1.2 * Math.sin(4 * Math.PI * (u - 0.12))], tail: [0, Math.sin(4 * Math.PI * (u - 0.15))] };
  };

  // hit: full recoil on frame 0, deepest on 3-5, a stagger step, back to the still
  const { lean: L = 2, bob: B = 1 } = spec.hit ?? {}, at = (x: number, y: number, turn: number): Partial<Rig> => ({ hand: [gx + x, gy + y], ang: spec.ang + turn });
  const hit0: Partial<Rig> = { lean: -L, bob: B, ...at(-1, -1, -0.12), shut: 1, nf: [-1, 0], ff: [1, 0], sway: [2, -1], tail: [2, 0] }, hit3: Partial<Rig> = { ...hit0, bob: 2 * B, head: [-1, 1], ...at(-1, -2, -0.22) };
  const hit: Clip = [[0, hit0], [3, hit3, EOUT], [5, hit3], [10, { lean: -L / 2, bob: B, ...at(-1, -1, -0.12), shut: 1, nf: [-2, 1], ff: [1, 0], sway: [1, 0] }], [14, { lean: -L / 2, shut: 1, nf: [-2, 0], ff: [1, 0] }],
    [17, { nf: [-2, 0], sway: [1, -2], tail: [0, -1] }], [20, { nf: [-1, 1], head: [0, 1], tip: 1 }], [23, { sway: [0, 1], br: 1, tail: [0, 1] }], [28, {}], [29, {}]];

  // death: the recoil, the knees give, the fall onto the back (accelerating), a 1 px bounce, settled. The weapon stays level with the ground as he turns.
  const { sink = 4, lie = {} } = spec.death ?? {}, knees: Partial<Rig> = { bob: sink, head: [1, 1], ...at(1, -2, -0.22), shut: 1, kneel: 1, nf: [-3, 0], ff: [2, 0], sway: [2, 0], tail: [1, 1] };
  const flat: Partial<Rig> = { rot: 1, shut: 1, head: [0, 1], hand: [gx - 1, gy - 6], ang: Math.PI / 2, sway: [5.5, 0], tail: [4, 0], ff: [-1, 0], ...lie };
  const death: Clip = [[0, hit0], [3, hit3, EOUT], [5, hit3], [8, { bob: sink / 2, ...at(0, -1, -0.12), shut: 1, nf: [0, 1], ff: [1, 0] }], [11, { ...knees, bob: 0.75 * sink }], [14, knees], [15, { ...knees, rot: 0.02 }],
    [18, { ...knees, kneel: 0, bob: 1.5 * sink, ...at(0, -4, 0.08), rot: 0.2, nf: [0, 0], sway: [4, 0] }, EIN], [22, flat, ELIN], [23, { ...flat, fy: -1 }, ELIN], [24, flat], [29, flat]];

  const c = spec.clips ?? {}, fall = play(c.death ?? death, 1), last = fall[ANIM_LEN - 1];
  // ko: the lying body breathes
  const ko: Clip = i => { const u = i / ANIM_LEN, up = R(smooth(u, 0)); return { ...last, lean: last.lean + up, head: [last.head[0] - up, last.head[1]], hand: [last.hand[0] - up + R(smooth(u, 0.12)), last.hand[1]] }; };

  // the fall turns the whole drawn figure about the heels while it slides so that it lands centred on the tile, lying on the soles' row
  const PIV = spec.pivot, box = (g: Img) => { let x0 = W, x1 = 0, y0 = W, y1 = 0; g.forEach((v, q) => { if (v >= 0) { const x = q % W - O, y = ((q / W) | 0) - O; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }); return [x0, x1, y0, y1]; };
  const [, , fy0, fy1] = box(draw(last)), slide = R(FOOT_X * N - 0.5 - dx - (fy1 - fy0) / 2) - (PIV[0] + fy0 - PIV[1]);
  const turned = (p: Rig): Img => {
    if (p.ground) { // the body tilts about the hips over legs that stand as posed; then all of it is set down on the soles' row
      const legs = p.flip ? draw(p, 'legs') : null, body = legs ? turn(draw(p, 'body'), (p.flip * Math.PI) / 2, [R(FOOT_X * N - 0.5 + p.lean) - dx, hip + 2 + R(p.bob)], 0, blacks) : draw(p);
      const out = legs ? body.map((v, i) => (v >= 0 ? v : legs[i])) : body, up = box(out)[3] - (N - 1 - dy);
      return up ? out.map((_, i) => out[i + up * W] ?? -1) : out;
    }
    const src = draw(p);
    if (p.flip % 4) return turn(src, (p.flip * Math.PI) / 2, [(N - 1) / 2 - dx, (N - 1) / 2 - dy], 0, blacks);
    if (p.rot < 0.01) return src;
    const q = (p.rot * Math.PI) / 2, out = turn(src, q, PIV, R(slide * Math.sin(q)), blacks), [x0, x1, , y1] = box(out);
    const nx = Math.max(0, 1 - dx - x0) + Math.min(0, N - 2 - dx - x1), ny = N - 1 - R(p.rot) + R(p.fy) - dy - y1; // kept inside the frame and on the ground
    return out.map((_, i) => out[i - ny * W - nx] ?? -1);
  };
  const finish = (p: Rig, pad = 0): Ix => {
    const M = N + 2 * pad, big = turned(p), px = new Int16Array(M * M).fill(-1);
    for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
      const i = (y - dy - pad + O) * W + x - dx - pad + O;
      px[y * M + x] = big[i] < 0 && [i - 1, i + 1, i - W, i + W].every(j => big[j] >= 0) ? big[i - W] : big[i]; // a pinhole between two parts takes the pixel above
    }
    px.forEach((v, i) => { if (v >= 0 && ![i % M ? i - 1 : -1, i % M < M - 1 ? i + 1 : -1, i - M, i + M].some(j => px[j] >= 0)) px[i] = -1; }); // a crumb of a slash trail that the figure cut off
    return { w: M, h: M, px };
  };
  /** For the large poses: scraps that a stretch tore off the figure go, and where a bowed head broke its outline the edge is inked again. */
  const tidy = (f: Ix, line: boolean): Ix => {
    const M = f.w, px = f.px, near4 = (i: number) => [i % M ? i - 1 : -1, i % M < M - 1 ? i + 1 : -1, i - M, i + M], seen = new Set<number>();
    px.forEach((v, i) => {
      if (v < 0 || seen.has(i)) return;
      const part = [i];
      seen.add(i);
      for (const q of part) for (const j of near4(q)) if (px[j] >= 0 && !seen.has(j)) { seen.add(j); part.push(j); }
      if (part.length < 24) for (const q of part) px[q] = -1;
    });
    return line ? { ...f, px: px.map((v, i) => (v >= 0 && near4(i).some(j => !(px[j] >= 0)) ? blacks.includes(v) ? v : blacks[0] : v)) } : f;
  };
  return {
    rows: () => [play(c.idle ?? idle), play(c.walk ?? walk), play(spec.attack), play(c.hit ?? hit), fall, play(ko)].flat().map(p => finish(p)),
    combo: () => (spec.combo ?? []).map(clip => play(clip).map(p => finish(p))),
    crush: (pad: number) => (spec.crush ? play(spec.crush).map(p => tidy(finish(p, pad), p.nod !== 0)) : []),
  };
}

/** `src` (W x W) turned left by q about `o` and slid right by t. A plain quarter turn is exact; in between the figure loses its outline, is enlarged 8x with
 * Scale2x (new pixels only copy neighbours, so no new colours), sampled at the angle, and gets a clean 1 px outline back. */
function turn(src: Img, q: number, o: Pt, t: number, blacks: number[]): Img {
  const out = new Int16Array(W * W).fill(-1), c = Math.cos(q), s = Math.sin(q), exact = Math.abs(c * s) < 0.001, near4 = (g: Img, i: number, f: (v: number) => boolean) => f(g[i - 1]) || f(g[i + 1]) || f(g[i - W]) || f(g[i + W]);
  let big = exact ? src : src.map((v, i) => (blacks.includes(v) && near4(src, i, n => !(n >= 0)) ? -1 : v)), z = 1;
  if (!exact) for (; z < 8; z *= 2) {
    const w = W * z, g = big, b = new Int16Array(w * w * 4);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, e = g[i], up = y ? g[i - w] : -1, dn = y < w - 1 ? g[i + w] : -1, l = x ? g[i - 1] : -1, r = x < w - 1 ? g[i + 1] : -1, k = up !== dn && l !== r, j = y * w * 4 + x * 2;
      b[j] = k && l === up ? l : e; b[j + 1] = k && up === r ? r : e; b[j + w * 2] = k && l === dn ? l : e; b[j + w * 2 + 1] = k && dn === r ? r : e;
    }
    big = b;
  }
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const X = x - O - o[0] - t, Y = y - O - o[1], sx = Math.floor((c * X - s * Y + o[0] + O + 0.5) * z), sy = Math.floor((s * X + c * Y + o[1] + O + 0.5) * z);
    if (sx >= 0 && sy >= 0 && sx < W * z && sy < W * z) out[y * W + x] = big[sy * W * z + sx];
  }
  return exact ? out : out.map((v, i) => (v < 0 && near4(out, i, n => n >= 0) ? blacks[0] : v));
}

/** Pure: the frames of a still that has no spec yet: held as it is in idle, walk (a 1 px bob, if there is a free row above it), attack and hit; death and ko
 * are the code sprite's. The palette is the still's followed by the code sprite's. */
export function staticFrames(still: Ix, pal: RGB[], code: { frames: Ix[]; pal: RGB[] }, dx = 0, dy = 0): { frames: Ix[]; pal: RGB[] } {
  const N = still.w, move = (oy: number): Ix => ({ ...still, px: still.px.map((_, p) => { const x = p % N - dx, y = Math.floor(p / N) - oy; return x >= 0 && y >= 0 && x < N && y < N ? still.px[y * N + x] : -1; }) });
  const rest = move(dy), up = Math.floor(rest.px.findIndex(v => v >= 0) / N) > 0 ? move(dy - 1) : rest;
  const frames = Array.from({ length: FRAMES }, (_, f): Ix => {
    const row = Math.floor(f / ANIM_LEN), i = f % ANIM_LEN;
    return row > 3 ? { ...code.frames[f], px: code.frames[f].px.map(v => (v < 0 ? v : v + pal.length)) } : row === 1 && i % 15 >= 4 && i % 15 < 11 ? up : rest;
  });
  return { frames, pal: [...pal, ...code.pal] };
}
