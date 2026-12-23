// The frame grid, the animation timeline and its keyframe helpers, shared by the code sprites (art.ts) and the painted ones (painted/). Pure, imports nothing.
export type Pt = [number, number];

export const FW = 32, FH = 32, ANIM_LEN = 30, IDLE = ANIM_LEN;
/** Sheet rows, top to bottom: every animation is ANIM_LEN frames played at 30 fps (1 s). */
export const ANIM_ROWS = ['idle', 'walk', 'attack', 'hit', 'death', 'ko'] as const;
export type Anim = typeof ANIM_ROWS[number];
export const FRAMES = ANIM_LEN * ANIM_ROWS.length;
export const CX = 14; // body centre column: the room in front is for weapons
/** Sprite anchor: [x, y] fractions of the frame (y from the bottom) where the boot soles meet the tile centre. Foes are mirrored: x -> 1 - x. */
export const SPRITE_FOOT = 1 / FH, FOOT_X = (CX + 0.5) / FW;
/** Frame indices per animation (units and the Hel-hound alike): frame f sits at column f % ANIM_LEN, row floor(f / ANIM_LEN) of the sheet. */
export const ANIM = Object.fromEntries(ANIM_ROWS.map((k, r) => [k, Array.from({ length: ANIM_LEN }, (_, i) => r * ANIM_LEN + i)])) as Record<Anim, number[]>;
/** The column of ANIM.attack where the blow lands (the victim's hit / death starts here). */
export const ATTACK_IMPACT = 12;

/** A soft 0..1..0 wave over one loop (p in loops), `lag` later. */
export const smooth = (p: number, lag: number) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (p - lag));
export type Ease = (t: number) => number;
export const EIO: Ease = t => t * t * (3 - 2 * t), EIN: Ease = t => t * t, EOUT: Ease = t => 1 - (1 - t) * (1 - t), ELIN: Ease = t => t;
/** [frame, overrides of the base pose, easing into this key from the one before (default ease in-out)] */
export type Key<T> = [number, Partial<T>, Ease?];
/** A keyframed curve over the frames: numbers and points interpolate, `steps` fields (effects, face) switch when their key is reached. */
export function track<T extends object>(base: T, keys: Key<T>[], steps: string[]): (f: number) => T {
  const ks = keys.map(([f, o, e]) => [f, { ...base, ...o }, e ?? EIO] as const);
  return f => {
    f = Math.max(ks[0][0], Math.min(ks[ks.length - 1][0], f));
    let i = 0;
    while (i < ks.length - 2 && ks[i + 1][0] <= f) i++;
    const [f0, a] = ks[i], [f1, b, e] = ks[i + 1], t = e(Math.min(1, (f - f0) / (f1 - f0))), out: Record<string, unknown> = { ...a };
    for (const k of Object.keys(a)) {
      const x = (a as Record<string, unknown>)[k], y = (b as Record<string, unknown>)[k];
      out[k] = steps.includes(k) ? (t >= 1 ? y : x) : typeof x === 'number' ? x + ((y as number) - x) * t : Array.isArray(x) ? x.map((v, j) => v + ((y as number[])[j] - v) * t) : x;
    }
    return out as T;
  };
}
export const frames30 = <T,>(f: (i: number) => T) => Array.from({ length: ANIM_LEN }, (_, i) => f(i));
