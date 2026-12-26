import { beforeAll, describe, expect, it } from 'vitest';
import { CLASSES, chooseFaction, createStage, newCampaign } from '../core/game';
import { ANIM, ANIM_LEN, ANIM_ROWS, ATTACK_IMPACT, FH, FRAMES, FW, PAINTED_SPRITES, paintedKey, paintedLook, spriteFrames, stillFor, stillOf } from './art';
import { RELEASE } from './arrow';
import { CAST as CROWS, FROM, RELEASES as THROWS } from './crows';
import { GONDUL_PNG } from './gondul'; // scenery with a pipeline of their own: gondul.test.ts, hel.test.ts
import { HITS, clock } from './grim-time';
import { RELEASE as LAST, SHOTS } from './luminous-time';
import { HEL_PNG } from './hel';
import { CAST as BLAST, RELEASE as BLASTED } from './hild-blast';
import { LAND, MEND } from './mend';
import { CAST, FLIGHT, RELEASES } from './spell';
import { COMBO_MOVE, FOE_CLOTH, PAINTED_SPECS, crimson, foeCloth, paintedCombo, paintedCrush, paintedFrames, staticFrames } from './painted';
import { placesAt } from './painted/ylva-crush';
import { Ix, RGB, dist, flipX } from './pixel';
import { decode } from './png.fixture';

const rgbaOf = (key: string) => decode(pngs[`../../public/${PAINTED_SPRITES[key][0]}`]);
const load = async (key: string) => stillFor(key, await rgbaOf(key)); // facing right, as the engine gets it
const pngs = import.meta.glob<string>('../../public/sprites/*.png', { query: '?inline', import: 'default', eager: true });

describe('painted sprites', () => {
  it('every entry has a file and every file an entry (one each, but for the foes in the ally\'s file); every entry has a line in PAINTED_SPECS', () => {
    expect(Object.keys(pngs).map(p => p.slice('../../public/'.length)).filter(f => f !== GONDUL_PNG && f !== HEL_PNG).sort()).toEqual(Object.entries(PAINTED_SPRITES).filter(([k]) => !FOE_CLOTH[k]).map(([, p]) => p[0]).sort());
    for (const k of Object.keys(FOE_CLOTH)) expect([PAINTED_SPRITES[k], PAINTED_SPECS[k]]).toEqual([PAINTED_SPRITES[k.slice(4)], PAINTED_SPECS[k.slice(4)]]);
    expect(Object.keys(PAINTED_SPECS).sort()).toEqual(Object.keys(PAINTED_SPRITES).sort());
  });
  it('stillOf keeps the exact colours and drops transparent pixels', () => {
    const rgba = new Uint8ClampedArray(FW * FH * 4), set = (x: number, y: number, ...c: number[]) => rgba.set(c, (y * FW + x) * 4);
    set(5, 6, 13, 57, 201, 255); set(6, 6, 200, 1, 2, 255); set(7, 6, 9, 9, 9, 0);
    const { img, pal } = stillOf(rgba);
    expect([5, 6].map(x => pal[img.px[6 * FW + x]])).toEqual([[13, 57, 201], [200, 1, 2]]);
    expect([...img.px].filter(v => v >= 0)).toHaveLength(2);
  });
});

const box = (f: Ix) => { const xs: number[] = [], ys: number[] = []; f.px.forEach((v, p) => { if (v >= 0) { xs.push(p % FW); ys.push(Math.floor(p / FW)); } }); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };
const diff = (a: Ix, b: Ix) => a.px.reduce((n, v, i) => n + +(v !== b.px[i]), 0);

describe.each(Object.entries(PAINTED_SPRITES))('painted still of %s', (key, [, dx, dy]) => {
  it('stands on the anchor and is not cut by its shift', async () => {
    const { img } = await load(key), b = box(img);
    expect([b.x0 + dx >= 0, b.x1 + dx < FW, b.y0 + dy >= 0, b.y1 + dy]).toEqual([true, true, true, FH - 1]);
  });
  it('without a spec: held still over the code sprite\'s death and ko', async () => {
    const { img, pal } = await load(key), code = spriteFrames('swordsman', 1, 'ally'), s = staticFrames(img, pal, code, dx, dy), rgb = (f: number, p: number[][]) => [...(p === s.pal ? s : code).frames[f].px].map(v => (v < 0 ? '' : `${p[v]}`));
    expect(s.frames).toHaveLength(FRAMES);
    for (const k of ['idle', 'attack', 'hit'] as const) for (const f of ANIM[k]) expect(s.frames[f]).toBe(s.frames[0]);
    expect(s.frames[0].px.filter(v => v >= 0)).toHaveLength(img.px.filter(v => v >= 0).length);
    expect(new Set(ANIM.walk.map(f => s.frames[f])).size).toBe(box(img).y0 + dy > 0 ? 2 : 1); // no free row above: no bob
    for (const f of [...ANIM.death, ...ANIM.ko]) expect(rgb(f, s.pal)).toEqual(rgb(f, code.pal));
  });
});

describe('painted foes', () => {
  const code = spriteFrames('brute', 1, 'enemy', 'Draugr');
  it('are picked by side and name: generic foes and the rivals of stage 3 yes, the rest of the cast on the enemy side or a foe\'s name among the allies no', () => {
    const painted = (team: 'ally' | 'enemy', name: string) => paintedKey(team, name) in PAINTED_SPRITES;
    for (const n of [CLASSES.brute.name, CLASSES.warlock.name, CLASSES.skirmisher.name, CLASSES.stalker.name]) expect([n, painted('enemy', n), painted('ally', n)]).toEqual([n, true, false]);
    for (const n of ['Aldric', 'Ylva', 'Orm', 'Hild', 'Bersi', 'Svala']) expect([n, painted('ally', n), painted('enemy', n)]).toEqual([n, true, n === 'Bersi' || n === 'Svala']);
    for (const f of ['a', 'b'] as const) { // the recruit turned down is there, under a painted name
      const c = newCampaign();
      chooseFaction(c, f);
      const foes = createStage(c, 2).units.filter(u => u.team === 'enemy');
      expect(foes.map(u => u.name)).toContain(f === 'a' ? 'Svala' : 'Bersi');
      expect(foes.filter(u => !painted('enemy', u.name))).toEqual([]);
    }
    expect([CLASSES.archer.name, 'Gondul', ''].some(n => painted('enemy', n))).toBe(false);
  });
  it.each(Object.keys(PAINTED_SPRITES).filter(k => k.startsWith('foe:') && !FOE_CLOTH[k]))('%s, unanimated: the file\'s own left-facing pixels on the mirrored anchor, over the code foe\'s death and ko', async key => {
    const [, dx, dy] = PAINTED_SPRITES[key], file = stillOf(await rgbaOf(key)).img, { img, pal } = await load(key), { frames } = paintedLook(key, { img, pal }, code);
    expect([...img.px]).toEqual([...flipX(file).px]);
    file.px.forEach((v, p) => { if (v >= 0) expect(frames[0].px[p - dx + dy * FW]).toBe(v); }); // mirrored back: dx counts the other way
    expect(frames[0].px.filter(v => v >= 0)).toHaveLength(file.px.filter(v => v >= 0).length);
    for (const f of [...ANIM.death, ...ANIM.ko]) expect([...frames[f].px]).toEqual([...code.frames[f].px].map(v => (v < 0 ? v : v + pal.length)));
  });
  it('with a spec: every finished frame is mirrored; an ally\'s is not', async () => {
    const [key] = Object.keys(PAINTED_SPRITES).filter(k => k.startsWith('foe:')), foe = await load(key), ally = await load('Aldric');
    expect(paintedLook(key, { ...foe, frames: [foe.img] }, code)).toEqual({ pal: foe.pal, frames: [flipX(foe.img)] });
    expect(paintedLook('Aldric', { ...ally, frames: [ally.img] }, code)).toEqual({ pal: ally.pal, frames: [ally.img] });
  });
});

describe('an ally\'s still as a foe', () => {
  const hue = ([r, g, b]: number[]) => { const hi = Math.max(r, g, b), d = hi - Math.min(r, g, b); return d ? 60 * (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) : 0; };
  const luma = ([r, g, b]: number[]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  it('crimson dyes saturated blues, teals and indigos in their order of brightness, and nothing else', () => {
    const blues: RGB[] = [[52, 56, 100], [82, 108, 150], [107, 142, 182], [125, 162, 199]], dyed = blues.map(c => crimson(c, 0.36));
    for (const c of [...dyed, crimson([19, 156, 154], 0.36), crimson([61, 55, 114], 0.36)]) { expect(Math.abs(hue(c) - 345)).toBeLessThan(3); expect(c[0]).toBeGreaterThan(1.8 * c[1]); }
    expect(dyed.map(luma)).toEqual(dyed.map(luma).sort((a, b) => a - b));
    const kept: RGB[] = [[0, 1, 5], [5, 1, 27], [252, 190, 153], [212, 126, 91], [232, 170, 62], [91, 44, 32], [149, 178, 195], [93, 109, 138], [236, 249, 242], [128, 128, 128]]; // outline, skin, gold, leather, steel, white
    for (const c of kept) expect(crimson(c, 0.36)).toEqual(c);
  });
  it.each(Object.entries(FOE_CLOTH))('%s: only cloth changes, the silhouette and the ally do not; the sheet is the ally\'s mirrored', async (key, [parts, minSat]) => {
    const rgba = await rgbaOf(key), before = rgba.slice(), mask = PAINTED_SPECS[key]!.mask, out = foeCloth(rgba, mask, parts, minSat);
    let dyed = 0;
    for (let p = 0; p < FW * FH; p++) {
      const [a, b] = [rgba, out].map(s => [...s.slice(p * 4, p * 4 + 4)]), k = mask[Math.floor(p / FW)][p % FW];
      expect(b[3]).toBe(a[3]);
      if (`${a}` === `${b}`) { if (parts.includes(k) && a[3]) expect(crimson(a.slice(0, 3) as RGB, minSat)).toEqual(a.slice(0, 3)); continue; }
      dyed++;
      expect([parts.includes(k), hue(a) >= 150 && hue(a) <= 260, Math.max(...a.slice(0, 3)) - Math.min(...a.slice(0, 3)) >= 30]).toEqual([true, true, true]);
    }
    expect(dyed).toBeGreaterThan(30);
    expect(rgba).toEqual(before);
    expect(foeCloth(rgba, mask, parts, minSat)).toEqual(out);
    const [, dx, dy] = PAINTED_SPRITES[key], shape = (f: Ix) => f.px.map(v => +(v >= 0)).join('');
    const sheet = async (k: string) => { const s = await load(k); return paintedLook(k, { ...s, frames: paintedFrames(s.img, PAINTED_SPECS[k]!, dx, dy) }, spriteFrames('brute', 1, 'enemy', 'Draugr')).frames; };
    const foe = await sheet(key), ally = await sheet(key.slice(4));
    foe.forEach((f, i) => expect(shape(f)).toBe(shape(flipX(ally[i])))); // all 180, death and ko too
  });
});

// every character with a spec, no edits needed here for a new one
describe.each(Object.entries(PAINTED_SPECS).flatMap(([n, s]) => (s ? [[n, s] as const] : [])))('painted animation of %s', (name, spec) => {
  const [, dx, dy] = PAINTED_SPRITES[name];
  let still: Ix, frames: Ix[], pal: RGB[];
  beforeAll(async () => { ({ img: still, pal } = await load(name)); frames = paintedFrames(still, spec, dx, dy); });
  const of = (k: keyof typeof ANIM) => ANIM[k].map(f => frames[f]), distinct = (k: keyof typeof ANIM) => new Set(of(k).map(f => f.px.join())).size;
  const near = (a: number, b: number) => b >= 0 && dist(pal[a], pal[b]) < 100; // a still has a few blacks one step apart

  it('has a 32x32 mask, and inks that sit on the figure', () => {
    expect(spec.mask.map(r => r.length)).toEqual(Array(FH).fill(FW));
    for (const [k, [x, y]] of Object.entries(spec.inks)) expect([k, still.px[y * FW + x] >= 0]).toEqual([k, true]);
  });
  it('is 30 frames per animation, deterministic, in the still\'s own colours', () => {
    expect(frames).toHaveLength(FRAMES);
    for (const k of ANIM_ROWS) expect(of(k).filter(Boolean)).toHaveLength(ANIM_LEN);
    for (const f of frames) { expect([f.w, f.h, f.px.length]).toEqual([FW, FH, FW * FH]); expect(Math.max(...f.px)).toBeLessThan(pal.length); }
    expect(paintedFrames(still, spec, dx, dy).map(f => f.px.join())).toEqual(frames.map(f => f.px.join()));
  });
  it('idle frame 0 is the still (hems may be tucked in a little)', () => {
    let off = 0, all = 0;
    still.px.forEach((v, p) => { const x = p % FW, y = Math.floor(p / FW); if (spec.mask[y][x] !== '.' && v >= 0) { all++; off += +!near(v, frames[0].px[(y + dy) * FW + x + dx]); } });
    expect(off / all).toBeLessThan(0.08);
  });
  it('is never cut by the frame; the soles (the far foot a row higher) / the lying body rest on the ground rows', () => {
    frames.forEach((f, i) => { const b = box(f), rows = i >= ANIM.death[15] ? [FH - 3, FH - 1] : [FH - 2, FH - 1]; expect([i, b.x0 > 0, b.x1 < FW - 1, b.y0 > 0, b.y1 >= rows[0] && b.y1 <= rows[1]]).toEqual([i, true, true, true, true]); });
  });
  it('leaves no pinholes and no loose pixels', () => {
    frames.forEach((f, i) => f.px.forEach((v, p) => {
      const n = [p - 1, p + 1, p - FW, p + FW].filter(q => f.px[q] >= 0).length;
      if (v < 0 ? n === 4 : n === 0) throw new Error(`frame ${i}: ${v < 0 ? 'hole' : 'loose pixel'} at ${p % FW},${Math.floor(p / FW)}`);
    }));
  });
  it('moves as many small steps, not a few held poses', () => {
    expect(distinct('idle')).toBeGreaterThanOrEqual(8);
    expect(distinct('walk')).toBeGreaterThanOrEqual(12);
    const idle = of('idle');
    idle.forEach((f, i) => expect(diff(f, idle[(i + 1) % ANIM_LEN])).toBeLessThan(200)); // the head moving 1 px is ~170; no whole-figure jumps
  });
  it('strikes on the impact frame, and death ends in the ko pose, lying', () => {
    expect(diff(frames[ANIM.attack[0]], frames[ANIM.attack[ATTACK_IMPACT]])).toBeGreaterThan(80);
    expect(diff(frames[ANIM.death[ANIM_LEN - 1]], frames[ANIM.ko[0]])).toBe(0);
    const lying = box(frames[ANIM.ko[0]]);
    expect(lying.x1 - lying.x0).toBeGreaterThan(1.3 * (lying.y1 - lying.y0));
  });
});

describe('painted Aldric', () => {
  const [, dx, dy] = PAINTED_SPRITES.Aldric, spec = PAINTED_SPECS.Aldric!;
  it('is pixel for pixel what he was before the engine was shared (update the checksum when his art changes on purpose)', async () => {
    let h = 0x811c9dc5; // FNV-1a over both bytes of every pixel of the 180 frames
    for (const f of paintedFrames((await load('Aldric')).img, spec, dx, dy)) for (const v of f.px) for (const b of [v & 255, (v >> 8) & 255]) h = Math.imul(h ^ b, 0x01000193);
    expect((h >>> 0).toString(16)).toBe('3fef2eef');
  });
  it('the blow reaches well past the resting sword on the impact frame', async () => {
    const frames = paintedFrames((await load('Aldric')).img, spec, dx, dy), [a, b] = [ANIM.attack[0], ANIM.attack[ATTACK_IMPACT]].map(f => box(frames[f]));
    expect(b.x1 - a.x1).toBeGreaterThanOrEqual(5);
  });
});

const fnv = (fs: Ix[]) => { let h = 0x811c9dc5; for (const f of fs) for (const v of f.px) for (const b of [v & 255, (v >> 8) & 255]) h = Math.imul(h ^ b, 0x01000193); return (h >>> 0).toString(16); };
const combos: Record<string, Ix[][]> = {};
const CASTS: Record<string, number[]> = { // casters: the length of each move's clip, as long as what the scene draws for it says
  Orm: [CAST],
  Svala: [CROWS],
  Hild: [MEND, BLAST],
};
/** A leap that turns the figure over in mid-air: the highest its lift goes (else 10), and the frames in which it need not stand on the frame's ground row, for it turns about the frame's middle. */
const FLIPS: Record<string, { top: number; air: [number, number] }> = { Svala: { top: 16, air: [9, 25] } };

// every character with a combo, no edits needed here for a new one
describe.each(Object.keys(COMBO_MOVE))('%s\'s combo', name => {
  const [, dx, dy] = PAINTED_SPRITES[name], spec = PAINTED_SPECS[name]!, n = COMBO_MOVE[name].length;
  let still: Ix, colours: number, idle: Ix, combo: Ix[][];
  beforeAll(async () => { const s = await load(name); still = s.img; colours = s.pal.length; idle = paintedFrames(still, spec, dx, dy)[0]; combo = combos[name] = paintedCombo(still, spec, dx, dy); });
  const each = (f: (img: Ix, move: number, i: number) => void) => combo.forEach((fs, m) => fs.forEach((img, i) => f(img, m + 1, i)));

  it('is 30 frames per move (a spell: as its own timeline says), deterministic, in the still\'s own colours; a spec without one has none', () => {
    expect(combo.map(m => m.length)).toEqual(CASTS[name] ?? Array(n).fill(ANIM_LEN));
    each(f => { expect([f.w, f.h, f.px.length]).toEqual([FW, FH, FW * FH]); expect(Math.max(...f.px)).toBeLessThan(colours); });
    expect(paintedCombo(still, spec, dx, dy).map(m => m.map(f => f.px.join()))).toEqual(combo.map(m => m.map(f => f.px.join())));
    expect(paintedCombo(still, { ...spec, combo: undefined }, dx, dy)).toEqual([]);
  });
  it('every move starts and ends exactly on idle frame 0, so any may follow any', () => {
    for (const m of combo) expect([diff(m[0], idle), diff(m.at(-1)!, idle)]).toEqual([0, 0]);
  });
  it('is never cut by the frame, and something of the figure is on the ground row in every frame (a leap is COMBO_MOVE\'s; a flip has none under it while it turns)', () => {
    each((f, m, i) => { const b = box(f), [from, to] = FLIPS[name]?.air ?? [0, -1], air = i >= from && i <= to; expect([m, i, b.x0 > 0, b.x1 < FW - 1, b.y0 > 0, air ? b.y1 <= FH - 1 && COMBO_MOVE[name][m - 1].lift[i] > 0 : b.y1 === FH - 1]).toEqual([m, i, true, true, true, true]); });
  });
  it('leaves no pinholes and no loose pixels', () => {
    each((f, m, i) => f.px.forEach((v, p) => {
      const n = [p - 1, p + 1, p - FW, p + FW].filter(q => f.px[q] >= 0).length;
      if (v < 0 ? n === 4 : n === 0) throw new Error(`move ${m} frame ${i}: ${v < 0 ? 'hole' : 'loose pixel'} at ${p % FW},${Math.floor(p / FW)}`);
    }));
  });
  it('flows: many distinct images, at most 3 alike in a row, and no two moves strike alike', () => {
    for (const m of combo) {
      expect(new Set(m.map(f => f.px.join())).size).toBeGreaterThanOrEqual(24);
      let run = 1;
      m.forEach((f, i) => { run = i && !diff(f, m[i - 1]) ? run + 1 : 1; expect(run).toBeLessThanOrEqual(3); });
    }
    for (let a = 0; a < n; a++) for (let b = 0; b < a; b++) expect(diff(combo[a][ATTACK_IMPACT], combo[b][ATTACK_IMPACT])).toBeGreaterThan(80);
  });
  it('is marked as a cast if it is one, so that a Soul Crush leaves it out', () => { expect(COMBO_MOVE[name].map(m => !!m.cast)).toEqual(Array(n).fill(name in CASTS)); });
  it('COMBO_MOVE: whole pixels for every frame, none on the first and the last', () => {
    for (const [v, len] of COMBO_MOVE[name].flatMap((m, i) => [m.lift, m.slide].map(v => [v, combo[i].length] as const))) { expect(v).toHaveLength(len); expect(v.every(n => Number.isInteger(n) && n >= 0 && n <= (FLIPS[name]?.top ?? 10))).toBe(true); expect([v[0], v[len - 1]]).toEqual([0, 0]); }
  });
});

describe('Aldric\'s four cuts', () => {
  it('are pixel for pixel what they were before Ylva had a combo (update the checksum when his art changes on purpose)', () => {
    expect(fnv(combos.Aldric.flat())).toBe('20912e31');
  });
  it('land on the impact frame: as far out as the frame allows, well past the resting sword, and further than the frames before it', () => {
    for (const m of combos.Aldric) {
      const x = m.map(f => box(f).x1);
      expect(x[ATTACK_IMPACT] - x[0]).toBeGreaterThanOrEqual(6);
      expect(Math.max(...x.slice(0, ATTACK_IMPACT))).toBeLessThan(x[ATTACK_IMPACT]);
    }
  });
  it('only the 3rd move slides (back, and in again for the blow) and only the 4th lifts (one arc, down before 18)', () => {
    const zero = Array(ANIM_LEN).fill(0), [a, b, c, d] = COMBO_MOVE.Aldric, slide = c.slide, lift = d.lift, top = lift.indexOf(Math.max(...lift));
    expect([a.lift, a.slide, b.lift, b.slide, c.lift, d.slide]).toEqual(Array(6).fill(zero));
    expect(Math.max(...slide)).toBeGreaterThanOrEqual(5);
    expect(slide[ATTACK_IMPACT]).toBeLessThanOrEqual(1);
    expect(top).toBeGreaterThanOrEqual(8); expect(top).toBeLessThanOrEqual(12);
    lift.forEach((v, i) => { if (i) expect(i <= top ? v >= lift[i - 1] : v <= lift[i - 1]).toBe(true); });
    expect(lift.slice(18).every(v => v === 0)).toBe(true);
    expect(lift[ATTACK_IMPACT]).toBeGreaterThan(0); // the cut comes down with him
  });
});

// Aldric's part in his isolated Soul Crush
describe('Aldric\'s Ruinous Grudge', () => {
  const [, dx, dy] = PAINTED_SPRITES.Aldric, spec = PAINTED_SPECS.Aldric!, CELL = 48, PAD = 8, SOLES = 39, air = (i: number) => i >= 86 && i <= 121;
  let still: Ix, pal: RGB[], frames: Ix[], idle: Ix;
  const extent = (f: Ix) => { const at = [...f.px].flatMap((v, p) => (v >= 0 ? [[p % CELL, Math.floor(p / CELL)]] : [])), xs = at.map(a => a[0]), ys = at.map(a => a[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };
  beforeAll(async () => { ({ img: still, pal } = await load('Aldric')); frames = paintedCrush(still, spec, dx, dy); idle = paintedFrames(still, spec, dx, dy)[0]; });

  it('is 150 frames of 48x48, deterministic, in the still\'s own colours; a spec without the clip has none', () => {
    expect(frames).toHaveLength(150);
    for (const f of frames) { expect([f.w, f.h, f.px.length]).toEqual([CELL, CELL, CELL * CELL]); expect(Math.max(...f.px)).toBeLessThan(pal.length); }
    expect(fnv(paintedCrush(still, spec, dx, dy))).toBe(fnv(frames));
    expect(paintedCrush(still, { ...spec, crush: undefined }, dx, dy)).toEqual([]);
  });
  it('starts and ends exactly on idle frame 0, on the anchor of the larger cell', () => {
    for (const f of [frames[0], frames[149]]) f.px.forEach((v, p) => { const x = p % CELL - PAD, y = Math.floor(p / CELL) - PAD; if (v !== (x >= 0 && y >= 0 && x < FW && y < FH ? idle.px[y * FW + x] : -1)) throw new Error(`differs at ${x},${y}`); });
  });
  it('is never cut by the cell, and its lowest pixel is on the soles\' row in every frame on the ground', () => {
    frames.forEach((f, i) => { const b = extent(f); expect([i, b.x0 > 0, b.x1 < CELL - 1, b.y0 > 0, air(i) ? b.y1 < CELL - 1 : b.y1 === SOLES]).toEqual([i, true, true, true, true]); });
  });
  it('is one figure: no scraps beside it, no pinholes', () => {
    frames.forEach((f, i) => {
      const near = (p: number) => [p % CELL ? p - 1 : -1, p % CELL < CELL - 1 ? p + 1 : -1, p - CELL, p + CELL], seen = new Set<number>(), sizes: number[] = [];
      f.px.forEach((v, p) => {
        if (v < 0) { if (near(p).every(q => f.px[q] >= 0)) throw new Error(`frame ${i}: hole at ${p % CELL},${Math.floor(p / CELL)}`); return; }
        if (seen.has(p)) return;
        const part = [p];
        seen.add(p);
        for (const q of part) for (const n of near(q)) if (f.px[n] >= 0 && !seen.has(n)) { seen.add(n); part.push(n); }
        sizes.push(part.length);
      });
      expect([i, sizes.length]).toEqual([i, 1]);
    });
  });
  it('strikes a pose of its own on every hit of the shoulder and the sword, and flows in between', () => {
    const blows = HITS.map(h => clock(h.f)).filter(f => f < 62 || f > 85);
    for (const a of blows) for (const b of blows) if (a < b) expect([a, b, diff(frames[a], frames[b]) > 80]).toEqual([a, b, true]);
    expect(new Set(frames.map(f => f.px.join())).size).toBeGreaterThanOrEqual(120);
  });
  it('coils low, rams head first, throws the free hand out, hangs with the blade high behind him, kneels', () => {
    const [stand, coil, ram, thrown, hang, kneel] = [0, 6, 15, 57, 105, 133].map(i => extent(frames[i]));
    expect([coil.y0 - stand.y0 >= 4, ram.x1 - stand.x1 >= 10, thrown.x1 - stand.x1 >= 8, hang.y0 <= stand.y0 - 6 && hang.x0 < 8, kneel.y0 - stand.y0 >= 4]).toEqual(Array(5).fill(true));
  });
});

// Ylva's part in hers
describe('Ylva\'s Luminous Drift', () => {
  const [, dx, dy] = PAINTED_SPRITES.Ylva, spec = PAINTED_SPECS.Ylva!, CELL = 48, PAD = 8, SOLES = 39, FOOT = 22, FULL = LAST - 1, air = (i: number) => i >= 23 && i <= 139;
  let still: Ix, pal: RGB[], frames: Ix[], idle: Ix;
  const extent = (f: Ix) => { const at = [...f.px].flatMap((v, p) => (v >= 0 ? [[p % CELL, Math.floor(p / CELL)]] : [])), xs = at.map(a => a[0]), ys = at.map(a => a[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };
  beforeAll(async () => { ({ img: still, pal } = await load('Ylva')); frames = paintedCrush(still, spec, dx, dy); idle = paintedFrames(still, spec, dx, dy)[0]; });

  it('is 150 frames of 48x48, deterministic, in the still\'s own colours', () => {
    expect(frames).toHaveLength(150);
    for (const f of frames) { expect([f.w, f.h, f.px.length]).toEqual([CELL, CELL, CELL * CELL]); expect(Math.max(...f.px)).toBeLessThan(pal.length); }
    expect(fnv(paintedCrush(still, spec, dx, dy))).toBe(fnv(frames));
  });
  it('Aldric\'s is pixel for pixel what it was before she had one (update the checksum when his art changes on purpose)', async () => {
    const [, x, y] = PAINTED_SPRITES.Aldric;
    expect(fnv(paintedCrush((await load('Aldric')).img, PAINTED_SPECS.Aldric!, x, y))).toBe('c468c45');
  });
  it('starts and ends exactly on idle frame 0, on the anchor of the larger cell', () => {
    for (const f of [frames[0], frames[149]]) f.px.forEach((v, p) => { const x = p % CELL - PAD, y = Math.floor(p / CELL) - PAD; if (v !== (x >= 0 && y >= 0 && x < FW && y < FH ? idle.px[y * FW + x] : -1)) throw new Error(`differs at ${x},${y}`); });
  });
  it('is never cut by the cell; on the ground (before 23, from 140 on) her lowest pixel is on the soles\' row', () => {
    frames.forEach((f, i) => { const b = extent(f); expect([i, b.x0 > 0, b.x1 < CELL - 1, b.y0 > 0, air(i) ? b.y1 < CELL - 1 : b.y1 === SOLES]).toEqual([i, true, true, true, true]); });
  });
  it('is one figure: no scraps beside it, no pinholes', () => {
    frames.forEach((f, i) => {
      const near = (p: number) => [p % CELL ? p - 1 : -1, p % CELL < CELL - 1 ? p + 1 : -1, p - CELL, p + CELL], seen = new Set<number>(), sizes: number[] = [];
      f.px.forEach((v, p) => {
        if (v < 0) { if (near(p).every(q => f.px[q] >= 0)) throw new Error(`frame ${i}: hole at ${p % CELL},${Math.floor(p / CELL)}`); return; }
        if (seen.has(p)) return;
        const part = [p];
        seen.add(p);
        for (const q of part) for (const n of near(q)) if (f.px[n] >= 0 && !seen.has(n)) { seen.add(n); part.push(n); }
        sizes.push(part.length);
      });
      expect([i, sizes.length]).toEqual([i, 1]);
    });
  });
  it('has a pose of its own on every release, at the full draw and on her knee; the string lets go exactly on the release', () => {
    const own = [...SHOTS, FULL, 140];
    for (const a of own) for (const b of own) if (a < b) expect([a, b, diff(frames[a], frames[b]) > 80]).toEqual([a, b, true]);
    for (const s of [...SHOTS, LAST]) expect([s, diff(frames[s - 1], frames[s]) > 100]).toEqual([s, true]);
  });
  it('flows, and holds still only at the top and while the scene holds the impact; the slow draw never repeats a frame', () => {
    expect(new Set(frames.map(f => f.px.join())).size).toBeGreaterThanOrEqual(135);
    frames.forEach((f, i) => { if (i && !diff(f, frames[i - 1])) expect([i, (i > 78 && i < 86) || (i > 119 && i < 126) || i === 149]).toEqual([i, true]); });
  });
  it('opens up, dips, kicks her legs out in front, draws straight down, flings the hand back, kneels', () => {
    const [stand, chest, dip, kick, full, flung, kneel] = [0, 12, 20, 74, FULL, 109, 142].map(i => extent(frames[i]));
    expect([chest.x1 - stand.x1 >= 5 && chest.x0 < stand.x0, dip.y0 - stand.y0 >= 3, kick.x1 > stand.x1 + 5 && kick.y1 < SOLES, full.y1 >= SOLES + 5, flung.x0 < stand.x0 && flung.y0 < full.y0, kneel.y0 - stand.y0 >= 5]).toEqual(Array(6).fill(true));
  });
  it('placesAt says where her hands are: skin there on every shot; the last arrow hangs straight down from her cheek', () => {
    const skin = new Set(['1', 'q'].map(k => still.px[spec.inks[k][1] * FW + spec.inks[k][0]]));
    for (const i of [...SHOTS, FULL, LAST]) for (const [x, y] of [placesAt(i).bow, placesAt(i).hand]) {
      const p = (SOLES - y) * CELL + FOOT + x;
      expect([i, [p - 1, p, p + 1, p + CELL].some(q => skin.has(frames[i].px[q]))]).toEqual([i, true]);
    }
    for (const s of SHOTS) expect(placesAt(s).aim).toBeLessThan(-0.7); // at the target far below
    const { bow, hand, aim } = placesAt(FULL);
    expect([bow[0] - hand[0], Math.round((aim * 180) / Math.PI)]).toEqual([0, -90]);
    expect(hand[1] - bow[1]).toBeGreaterThanOrEqual(12);
  });
});

describe('Orm\'s spell', () => {
  it('is one clip; his plain animations are what they were without it (update the checksum when his art changes on purpose)', async () => {
    const [, dx, dy] = PAINTED_SPRITES.Orm;
    expect(combos.Orm).toHaveLength(1);
    expect(fnv(paintedFrames((await load('Orm')).img, PAINTED_SPECS.Orm!, dx, dy))).toBe('57f16b82');
  });
  it('he thrusts the staff out for every orb he lets go', () => {
    const x = combos.Orm[0].map(f => box(f).x1);
    for (const f of RELEASES) expect(Math.max(...x.slice(f, f + FLIGHT + 1))).toBeGreaterThan(x[0] + 2);
  });
});

describe('Hild\'s mending', () => {
  it('is one clip, before her blast; her plain animations are what they were without them (update the checksum when her art changes on purpose)', async () => {
    const [, dx, dy] = PAINTED_SPRITES.Hild;
    expect(combos.Hild).toHaveLength(2);
    expect(fnv(paintedFrames((await load('Hild')).img, PAINTED_SPECS.Hild!, dx, dy))).toBe('1f6b9a81');
  });
  it('is not her attack: the staff is up while the circle is drawn, and bowed as the light lands, not thrust out', async () => {
    const [, dx, dy] = PAINTED_SPRITES.Hild, { img } = await load('Hild'), plain = paintedFrames(img, PAINTED_SPECS.Hild!, dx, dy), [m] = combos.Hild;
    expect(diff(m[LAND], plain[ANIM.attack[ATTACK_IMPACT]])).toBeGreaterThan(80);
    expect(diff(m[LAND], m[8])).toBeGreaterThan(80);
  });
});

describe('Hild\'s blast', () => {
  /** Pixels of the figure left of and above her head in the still: only hair that is blown up gets there. */
  const up = (i: number) => combos.Hild[1][i].px.filter((v, p) => v >= 0 && p % FW < 5 && p < 11 * FW).length;
  it('her hair hangs at first, stands up before she lets go, and hangs again at the end', () => {
    expect([up(0), up(BLAST - 1)]).toEqual([0, 0]);
    for (let i = 13; i <= BLASTED; i++) expect([i, up(i) > 12]).toEqual([i, true]);
    expect(up(8)).toBeLessThan(up(13));
  });
  it('it flutters while it stands: no two frames of the charge alike', () => { for (let i = 10; i < BLASTED; i++) expect(diff(combos.Hild[1][i], combos.Hild[1][i - 1])).toBeGreaterThan(10); });
});

describe('Svala\'s backflip', () => {
  it('is one clip; her plain animations are what they were without it (update the checksum when her art changes on purpose)', async () => {
    const [, dx, dy] = PAINTED_SPRITES.Svala;
    expect(combos.Svala).toHaveLength(1);
    expect(fnv(paintedFrames((await load('Svala')).img, PAINTED_SPECS.Svala!, dx, dy))).toBe('12d7f73e');
  });
  it('goes high up and down in one arc, drifts back a little and is home again', () => {
    const [{ lift, slide }] = COMBO_MOVE.Svala, top = lift.indexOf(Math.max(...lift));
    expect(lift[top]).toBeGreaterThanOrEqual(14);
    lift.forEach((v, i) => { if (i) expect(i <= top ? v >= lift[i - 1] : v <= lift[i - 1]).toBe(true); });
    expect(Math.max(...slide)).toBeGreaterThanOrEqual(3); expect(Math.max(...slide)).toBeLessThanOrEqual(8);
  });
  it('turns her once round, backward: the robe goes to the front, over her head on top, to the back, and down again', async () => {
    const { img } = await load('Svala'), { mask, inks } = PAINTED_SPECS.Svala!, [m] = combos.Svala, worn = (parts: string) => new Set([...img.px].filter((_, q) => parts.includes(mask[Math.floor(q / FW)][q % FW])));
    const head = worn('HTSN'), robe = new Set([...worn('KBF')].filter(v => !head.has(v))), skin = img.px[inks.H[1] * FW + inks.H[0]];
    const mean = (f: Ix, is: (v: number) => boolean) => { const p = [...f.px].flatMap((v, q) => (is(v) ? [[q % FW, Math.floor(q / FW)]] : [])); return [0, 1].map(k => p.reduce((s, c) => s + c[k], 0) / p.length); };
    const [start, back, over, front, end] = [9, 13, 17, 21, 25].map(i => { const [a, b] = [mean(m[i], v => robe.has(v)), mean(m[i], v => v === skin)]; return [a[0] - b[0], a[1] - b[1]]; }); // from the face to the robe
    expect([start[1], back[0], -over[1], -front[0], end[1]].map(d => d > 4)).toEqual([true, true, true, true, true]);
  });
  it('she lets the crows go in mid-air, near where the scene makes them appear', () => {
    const [{ lift, slide }] = COMBO_MOVE.Svala;
    THROWS.forEach((f, i) => {
      const b = box(combos.Svala[0][f]), x = FROM[i][0] + 14 + slide[f], y = FH - 1 - FROM[i][1] + lift[f];
      expect(lift[f]).toBeGreaterThan(10);
      expect([x >= b.x0 && x <= b.x1 + 4, y >= b.y0 && y <= b.y1]).toEqual([true, true]);
    });
  });
});

describe('Ylva\'s three shots', () => {
  const height = (m: number, i: number) => { const b = box(combos.Ylva[m][i]); return b.y1 - b.y0 + 1; };
  it('are three; her plain animations are what they were without them (update the checksum when her art changes on purpose)', async () => {
    const [, dx, dy] = PAINTED_SPRITES.Ylva;
    expect(combos.Ylva).toHaveLength(3);
    expect(fnv(paintedFrames((await load('Ylva')).img, PAINTED_SPECS.Ylva!, dx, dy))).toBe('8b945894');
  });
  it('1 is shot upright, 2 and 3 from a crouch at least 4 px lower that lasts from the draw to well after the blow', () => {
    for (let i = 0; i < ANIM_LEN; i++) expect(height(0, 0) - height(0, i)).toBeLessThanOrEqual(1);
    for (const m of [1, 2]) for (let i = 3; i <= 18; i++) expect(height(0, 0) - height(m, i)).toBeGreaterThanOrEqual(4);
  });
  it('the string lets go on the release: the picture changes there, and each move has its arrow; only the 3rd has the wing, whole just before it', () => {
    for (const m of combos.Ylva) expect(diff(m[RELEASE - 1], m[RELEASE])).toBeGreaterThan(100);
    const [a, b, c] = COMBO_MOVE.Ylva.map(m => m.shot!);
    expect([a.wing, b.wing, c.wing!.length]).toEqual([undefined, undefined, RELEASE]);
    const grow = c.wing!.map(w => w?.grow ?? 0);
    expect(grow).toEqual([...grow].sort((x, y) => x - y));
    expect([grow[0], grow[RELEASE - 1]]).toEqual([0, 1]);
  });
});
