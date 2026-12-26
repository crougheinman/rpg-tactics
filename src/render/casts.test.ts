import { describe, expect, it } from 'vitest';
import { ATTACK } from '../core/combo';
import { Piece, SPELLS, Stand } from './casts';
import * as Crows from './crows';
import * as Blast from './hild-blast';
import { COMBO_MOVE } from './painted';
import * as Orbs from './spell';

const names = Object.keys(SPELLS), frames = (n: string) => Array.from({ length: SPELLS[n].end + 3 }, (_, f) => f);
/** Soles on the middle of a pixel column, as sprites stand; the target `dx` to the side. */
const stand = (dx: number, lift = 0): Stand => ({ feet: { x: 0.5, y: lift }, tile: { x: 0.5, y: 0 }, to: { x: dx + 0.5, y: -10 }, ground: { x: dx + 0.5, y: -10 }, dir: Math.sign(dx) });
const all = (ps: Piece[]) => ps.flatMap(p => p.dots.map(d => ({ ...d, x: p.x + d.x, y: p.y + d.y, layer: p.layer })));

describe.each(names)('%s\'s spell', name => {
  const k = SPELLS[name];
  it('has a painted clip, a line in ATTACK, and strikes as often as that says, inside the clip', () => {
    const { hits, lock } = ATTACK[name.toLowerCase()], clip = COMBO_MOVE[name][k.move];
    expect([k.impacts.length, clip.lift.length, clip.cast]).toEqual([hits, lock * 30, true]);
    expect(k.impacts).toEqual([...k.impacts].sort((a, b) => a - b));
    expect(k.impacts.at(-1)!).toBeLessThan(clip.lift.length);
    expect(k.busy).toBeLessThanOrEqual(clip.lift.length); expect(k.end).toBeGreaterThan(clip.lift.length);
  });
  it('splits any damage into whole parts that add up to it, one per impact', () => {
    for (let n = 0; n < 100; n++) { const s = k.split(n); expect([s.length, s.reduce((a, b) => a + b)]).toEqual([k.impacts.length, n]); expect(s.every(Number.isInteger)).toBe(true); }
  });
  it('bursts on the target at each impact, and has nothing left at its end', () => {
    for (const bead of [false, true]) {
      for (const f of k.impacts) expect(k.draw(f, bead, stand(60)).some(p => p.layer === 'over' && p.dots.length > 0 && Math.abs(p.x - 60) < 6)).toBe(true);
      expect(all(k.draw(k.end, bead, stand(60)))).toEqual([]);
    }
  });
  it('uses only its own colours', () => { for (const f of frames(name)) for (const bead of [false, true]) for (const d of all(k.draw(f, bead, stand(60)))) if (!k.inks[d.ink]) throw new Error(`${f}: ink ${d.ink}`); });
  it('turns round with the caster: whatever flies starts on the target\'s side', () => {
    const start = { Orm: Orbs.RELEASES[0] + 1, Hild: Blast.RELEASE + 1, Svala: Crows.RELEASES[0] + 1 }[name]!;
    for (const dx of [60, -60]) {
      const xs = k.draw(start, false, stand(dx)).filter(p => p.layer === 'air').flatMap(p => p.dots.map(d => p.x + d.x));
      expect(xs.reduce((s, x) => s + x, 0) / xs.length * Math.sign(dx)).toBeGreaterThan(name === 'Orm' ? -20 : 5); // three orbs still float over Orm's head
    }
  });
});

describe('the scene\'s mesh', () => {
  it('holds all three spells at once (3000 quads), at any distance in reach', () => {
    const peak = (n: string) => Math.max(...[[30, 0], [90, 0], [-90, 16]].flatMap(([dx, lift]) => frames(n).map(f => all(SPELLS[n].draw(f, false, stand(dx, lift))).length)));
    expect(names.map(peak).reduce((a, b) => a + b)).toBeLessThan(3000);
  });
});

describe('where the pieces hang', () => {
  it('Svala\'s crows leave the hand she throws with: measured from her tile, however high she is', () => {
    const f = Crows.RELEASES[1], at = (lift: number) => SPELLS.Svala.draw(f, false, stand(60, lift)).filter(p => p.layer === 'air').map(p => [p.x, p.y]);
    expect(at(16)).toEqual(at(0));
    expect(at(0)).toEqual(Crows.FROM.map(([x, y]) => [x, y]));
  });
  it('Hild\'s light hangs on the sun of her staff, mirrored pixel for pixel when she turns round', () => {
    for (let f = 3; f < Blast.RELEASE + 3; f++) for (const dir of [1, -1]) {
      const g = SPELLS.Hild.draw(f, false, stand(60 * dir))[3], [x, y] = Blast.sunAt(f);
      expect([g.x, g.y]).toEqual([dir * x, y]); // column 14 of the frame is 0; mirrored, it is 17, and the pixel n to its right is the one n to its left
    }
  });
  it('Hild\'s wind has a half behind her and a half before her', () => {
    const [far, near] = SPELLS.Hild.draw(12, false, stand(60));
    expect([far.layer, near.layer, far.dots.length > 0, near.dots.length > 0]).toEqual(['behind', 'before', true, true]);
  });
});
