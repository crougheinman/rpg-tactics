import { describe, expect, it } from 'vitest';
import { PAINTED, portrait } from './portrait';

describe('painted portraits', () => {
  it('every mapped slug has a file and every file is mapped', () => {
    // lazy glob: only the matched paths are used, nothing is imported (no @types/node for fs)
    const files = Object.keys(import.meta.glob('../../public/portraits/*.jpg')).map(p => p.slice(p.lastIndexOf('/') + 1, -4)).sort();
    expect(files).toEqual([...new Set(PAINTED.values())].sort());
  });

  it('cast on either team and foe classes get the image; everyone else keeps the SVG', () => {
    for (const [name, cls, team] of [['Wylfred', 'swordsman', 'ally'], ['hel', undefined, undefined], ['Svala', 'mage', 'enemy'], ['Bersi', 'knight', 'enemy'],
      ['Gondul', 'knight', 'enemy'], ['Draugr', 'brute', 'enemy'], ['Seidr Witch', 'warlock', 'enemy'], ['Reaver Archer', 'skirmisher', 'enemy']] as const)
      expect(portrait(name, cls, team)).toMatch(/^<img [^>]*src="\/portraits\/[a-z-]+\.jpg"/);
    expect(portrait('Draugr', 'brute', 'enemy')).toContain('draugr.jpg');
    expect(portrait('Seidr Witch', 'warlock', 'enemy')).toContain('seidr-witch.jpg');
    expect(portrait('Reaver Archer', 'skirmisher', 'enemy')).toContain('reaver-archer.jpg');
    for (const [name, cls] of [['Hel-Hound', 'stalker'], ['Swordsman', 'swordsman']] as const)
      expect(portrait(name, cls, 'enemy')).toMatch(/^<svg/);
  });
});
