import { describe, expect, it } from 'vitest';
import { CLASSES, ClassId } from '../core/game';
import { ANIM, ANIM_LEN, ANIM_ROWS, ATTACK_IMPACT, FH, FRAMES, FW, STAGE_PROPS, houndPoses, look, poses, propPixels, spriteFrames } from './art';
import { INK, Ix, MASTER, MASTER_RGB, DARK, cleanup, flipX, limitPalette, FAMILIES, lum, outline, ramp } from './pixel';
import { SIDE_H, TILE, tileSide, tileTop } from './tiles';

const ix = (w: number, h: number, rows: string[]): Ix => ({ w, h, px: Int16Array.from(rows.join(''), ch => (ch === '.' ? -1 : parseInt(ch, 36))) });
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

describe('palette', () => {
  it('limitPalette keeps at most N colours and always the reserved ones', () => {
    const counts = MASTER.map((_, i) => (i * 37) % 11 + 1);
    const kept = limitPalette(counts, 16, [INK, 35, 7]);
    expect(kept.length).toBeLessThanOrEqual(16);
    expect(kept).toEqual(expect.arrayContaining([INK, 35, 7]));
  });
  it('ramp: every master colour is in a family; light >= base >= shade in luminance, same family', () => {
    for (let i = 0; i < MASTER.length; i++) expect(FAMILIES.some(f => f.includes(i))).toBe(true);
    for (const c of MASTER_RGB) {
      const [l, m, s] = ramp(c), f = FAMILIES.find(f => f.includes(m))!;
      expect(f).toContain(l); expect(f).toContain(s);
      expect(lum(MASTER_RGB[l])).toBeGreaterThanOrEqual(lum(MASTER_RGB[m]));
      expect(lum(MASTER_RGB[s])).toBeLessThanOrEqual(lum(MASTER_RGB[m]));
    }
  });
});

describe('pixel passes', () => {
  it('outline: the ink only lands on transparent pixels that touch the figure', () => {
    const src = ix(8, 8, ['........', '........', '..3333..', '..3333..', '..3333..', '..3333..', '........', '........']);
    const out = outline(src, new Int32Array(64).fill(1), MASTER.map((_, i) => i), INK);
    for (let p = 0; p < 64; p++) {
      if (src.px[p] >= 0) { expect(out.px[p]).toBe(src.px[p]); continue; } // one part: nothing inside changes
      const x = p % 8, y = p >> 3, touches = N4.some(([dx, dy]) => src.px[(y + dy) * 8 + x + dx] >= 0 && x + dx >= 0 && x + dx < 8);
      expect(out.px[p]).toBe(touches ? INK : -1);
    }
  });
  it('outline: a part behind a front part gets a line in the dark partner of its own colour', () => {
    const src = ix(4, 1, ['5566']), dark = DARK;
    const out = outline(src, Int32Array.from([1, 1, 2, 2]), dark, INK);
    expect([...out.px]).toEqual([5, dark[5], 6, 6]);
    expect(lum(MASTER_RGB[dark[5]])).toBeLessThan(lum(MASTER_RGB[5]));
    expect(FAMILIES.find(f => f.includes(5))).toContain(dark[5]); // same family: no hue jump
    expect(DARK.every((d, i) => (i === INK) === (d === INK))).toBe(true); // the ink is never an interior contour
  });
  it('cleanup fills an interior orphan but keeps 1 px lines in the open', () => {
    expect(cleanup(ix(3, 3, ['111', '121', '111'])).px[4]).toBe(1);
    expect([...cleanup(ix(3, 3, ['...', '.2.', '...'])).px]).toEqual([-1, -1, -1, -1, 2, -1, -1, -1, -1]);
  });
  it('bare pixels cast no ink; flipX mirrors', () => {
    const src = ix(3, 1, ['.5.']), out = outline(src, Int32Array.from([0, 1, 0]), MASTER.map((_, i) => i), INK, Uint8Array.from([0, 1, 0]));
    expect([...out.px]).toEqual([-1, 5, -1]);
    expect([...flipX(ix(3, 1, ['12.'])).px]).toEqual([-1, 2, 1]);
  });
});

describe('terrain textures', () => {
  it('are deterministic per seed, vary per tile and stay inside the master palette', () => {
    for (let st = 0; st < 3; st++) for (const k of ['ground', 'rock', 'low'] as const) {
      const a = tileTop(st, k, 2, 3, 77), b = tileTop(st, k, 2, 3, 77);
      expect([...a.px]).toEqual([...b.px]);
      expect([...a.px]).not.toEqual([...tileTop(st, k, 2, 3, 78).px]);
      expect(a.px.length).toBe(TILE * TILE);
      expect([...a.px, ...tileSide(st, k, 5).px].every(v => v >= 0 && v < MASTER.length)).toBe(true);
    }
    expect([...tileTop(0, 'ground', 1, 1, 9).px]).not.toEqual([...tileTop(0, 'ground', 4, 1, 9).px]);
    expect(tileSide(1, 'ground', 3).px.length).toBe(TILE * SIDE_H);
  });
});

describe('animation frames', () => {
  it('six animations of 30 frames, one sheet row each; every class and the hound has a pose per frame', () => {
    expect(ANIM_LEN).toBe(30);
    expect(FRAMES).toBe(180);
    expect(Object.keys(ANIM)).toEqual([...ANIM_ROWS]);
    expect(Object.fromEntries(Object.entries(ANIM).map(([k, v]) => [k, v.length]))).toEqual({ idle: 30, walk: 30, attack: 30, hit: 30, death: 30, ko: 30 });
    ANIM_ROWS.forEach((k, r) => expect(ANIM[k]).toEqual([...Array(30).keys()].map(i => r * 30 + i))); // contiguous: row r of the sheet grid
    for (const c of Object.keys(CLASSES) as ClassId[]) expect(poses(c)).toHaveLength(FRAMES);
    expect(houndPoses()).toHaveLength(FRAMES);
    for (const c of Object.keys(CLASSES) as ClassId[]) expect(poses(c)[ANIM.attack[ATTACK_IMPACT]].fx).toBe(1); // the blow carries the effect
  });
  it('animations join up: attack and hit end on idle frame 0, death ends on ko frame 0 (pixel-identical)', () => {
    for (const cls of Object.keys(CLASSES) as ClassId[]) for (const team of ['ally', 'enemy'] as const) {
      const { frames } = spriteFrames(cls, 77, team), px = (f: number) => [...frames[f].px];
      expect(px(ANIM.attack[29])).toEqual(px(ANIM.idle[0]));
      expect(px(ANIM.hit[29])).toEqual(px(ANIM.idle[0]));
      expect(px(ANIM.death[29])).toEqual(px(ANIM.ko[0]));
    }
  }, 30000);
});

describe('field sprites', () => {
  const classes = Object.keys(CLASSES) as ClassId[];
  const opaque = (img: Ix) => [...img.px].filter(v => v >= 0).length;
  it('every class and team: 180 frames of 32x32, <= 10 master colours, deterministic, chibi height, no orphan or floating pixels, ink only on the silhouette', () => {
    for (const cls of classes) for (const team of ['ally', 'enemy'] as const) for (const seed of [1, 77, 4242]) {
      const a = spriteFrames(cls, seed, team), b = spriteFrames(cls, seed, team);
      expect(a.frames).toHaveLength(FRAMES);
      expect(a.pal.length).toBeLessThanOrEqual(10);
      expect(a.kept.every(i => i >= 0 && i < MASTER.length)).toBe(true);
      expect(a.frames.map(f => [...f.px])).toEqual(b.frames.map(f => [...f.px]));
      const ink = a.kept.indexOf(INK), orphans: string[] = [];
      a.frames.forEach((f, fi) => {
        expect(f.w * f.h).toBe(FW * FH);
        expect([...f.px].every(v => v >= -1 && v < a.pal.length)).toBe(true);
        expect(opaque(f)).toBeGreaterThan(120);
        for (let y = 1; y < FH - 1; y++) for (let x = 1; x < FW - 1; x++) { // no orphans: a pixel unlike all 8 neighbours, which agree
          const p = y * FW + x, ns = [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => f.px[p + dy * FW + dx])).filter((_, i) => i !== 4);
          if (ns[0] >= 0 && ns.every(v => v === ns[0]) && f.px[p] !== ns[0]) orphans.push(`${cls} ${team} ${seed} f${fi} ${x},${y} ${f.px[p]}/${ns[0]}`);
          if (f.px[p] >= 0 && ns.every(v => v < 0)) orphans.push(`floating ${cls} ${team} ${seed} f${fi} ${x},${y}`);
        }
      });
      expect(orphans).toEqual([]);
      if (cls !== 'stalker') { // the standing frame: ~26 px figure plus wings / horns / spear tip
        const rows = [...Array(FH).keys()].filter(y => [...a.frames[0].px.slice(y * FW, y * FW + FW)].some(v => v >= 0));
        expect(rows.at(-1)! - rows[0] + 1).toBeGreaterThanOrEqual(24);
        expect(rows.at(-1)! - rows[0] + 1).toBeLessThanOrEqual(30);
      }
      // the silhouette is ink: every opaque pixel touching transparency (4-neighbourhood) is ink, except bare strings/trails and the eyes
      const f0 = a.frames[0];
      let edge = 0, inked = 0;
      for (let p = 0; p < f0.px.length; p++) {
        const x = p % FW, y = (p / FW) | 0;
        if (f0.px[p] < 0) continue;
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => x + dx < 0 || y + dy < 0 || x + dx >= FW || y + dy >= FH || f0.px[(y + dy) * FW + x + dx] < 0)) { edge++; if (f0.px[p] === ink) inked++; }
      }
      expect(inked / edge).toBeGreaterThan(0.9);
      // ...and the ink stays on the silhouette: inside the figure only the hand-placed eye / mouth marks are ink (<= 4 per frame)
      a.frames.forEach(f => {
        const inside = [...f.px.keys()].filter(p => f.px[p] === ink && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => (f.px[p + dy * FW + dx] ?? -1) >= 0 && (p % FW) + dx >= 0 && (p % FW) + dx < FW));
        expect(inside.length).toBeLessThanOrEqual(4);
        // speckle guard: lone non-ink pixels (no same-colour 8-neighbour) are only the deliberate ones: iris, studs, gem, fletching, hands
        const lone = [...f.px.keys()].filter(p => f.px[p] >= 0 && f.px[p] !== ink && ![-FW - 1, -FW, -FW + 1, -1, 1, FW - 1, FW, FW + 1].some(o => Math.abs(((p + o) % FW) - (p % FW)) <= 1 && f.px[p + o] === f.px[p]));
        expect(lone.length).toBeLessThanOrEqual(20);
        // nothing is cut off by the frame: no coloured pixel on the border (horns, staff heads, spear tips, sparks stay inside)
        expect([...f.px.keys()].filter(p => f.px[p] >= 0 && f.px[p] !== ink && (p < FW || p >= FW * (FH - 1) || p % FW === 0 || p % FW === FW - 1))).toEqual([]);
      });
    }
  }, 240000); // 180 frames x 54 sheets, each checked pixel by pixel
  it('the cast look the same whatever the seed: women never roll a beard', () => {
    for (const [n, c] of [['Ylva', 'archer'], ['Hild', 'priest'], ['Svala', 'mage']] as const) for (const t of ['ally', 'enemy'] as const)
      for (let seed = 0; seed < 300; seed++) expect(look(n, c, t, seed).beard).toBe(false);
  });
  it('props are deterministic and stay in the master palette', () => {
    STAGE_PROPS.forEach((kinds, st) => kinds.forEach(k => {
      const a = propPixels(k, 3, st);
      expect([...a.px]).toEqual([...propPixels(k, 3, st).px]);
      expect([...a.px].every(v => v >= -1 && v < MASTER.length)).toBe(true);
    }));
  });
});
