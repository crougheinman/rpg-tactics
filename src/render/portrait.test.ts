import { describe, expect, it } from 'vitest';
import { RECRUITS, newCampaign } from '../core/game';
import story from '../data/story.json';
import { MOODS, PAINTED, portrait, svgPortrait } from './portrait';

describe('painted portraits', () => {
  it('every mapped slug has a file and every file is mapped', () => {
    // lazy glob: only the matched paths are used, nothing is imported (no @types/node for fs)
    const files = Object.keys(import.meta.glob('../../public/portraits/*.webp')).map(p => p.slice(p.lastIndexOf('/') + 1, -5)).sort();
    expect(files).toEqual([...new Set(PAINTED.values()), ...MOODS].sort());
  });

  it('cast on either team and foe classes get the image; everyone else keeps the SVG', () => {
    for (const [name, cls, team] of [['Wylfred', 'swordsman', 'ally'], ['hel', undefined, undefined], ['Svala', 'mage', 'enemy'], ['Bersi', 'knight', 'enemy'],
      ['Gondul', 'knight', 'enemy'], ['Draugr', 'brute', 'enemy'], ['Seidr Witch', 'warlock', 'enemy'], ['Reaver Archer', 'skirmisher', 'enemy']] as const)
      expect(portrait(name, cls, team)).toMatch(/^<img [^>]*src="\/portraits\/[a-z-]+\.webp"/);
    expect(portrait('Draugr', 'brute', 'enemy')).toContain('draugr.webp');
    expect(portrait('Seidr Witch', 'warlock', 'enemy')).toContain('seidr-witch.webp');
    expect(portrait('Reaver Archer', 'skirmisher', 'enemy')).toContain('reaver-archer.webp');
    expect(portrait('Wylfred', 'swordsman', 'ally', 1, 'angry')).toContain('wylfred-angry.webp');
    expect(portrait('Wylfred', 'swordsman', 'ally', 1, 'sleepy')).toContain('wylfred.webp"');
    expect(portrait('Ylva', 'archer', 'ally', 1, 'angry')).toContain('ylva-angry.webp');
    expect(portrait('Bersi', 'knight', 'ally', 1, 'smile')).toContain('bersi.webp"'); // no such mood yet: neutral
    for (const [name, cls] of [['Hel-Hound', 'stalker'], ['Swordsman', 'swordsman']] as const)
      expect(portrait(name, cls, 'enemy')).toMatch(/^<svg/);
  });

  it('Gondul: painted neutral and angry, with her brooch also on the procedural fallback', () => {
    expect(portrait('Gondul')).toContain('gondul.webp"');
    expect(portrait('Gondul', 'knight', 'ally', 1, 'angry')).toContain('gondul-angry.webp"');
    expect(svgPortrait('Gondul', 'knight')).toMatch(/^<svg[^]*#b0703a/);
  });

  it('everyone the plume can take has a Wylfred whisper, then Hel taunting and laughing last, in moods that are painted', () => {
    const names = [...newCampaign().roster, ...Object.values(RECRUITS)].filter(r => !r.hero).map(r => r.name).sort();
    expect(names).toEqual(['Bersi', 'Hild', 'Orm', 'Svala', 'Ylva']);
    expect(Object.keys(story.plume).sort()).toEqual(names);
    for (const [name, lines] of Object.entries(story.plume)) {
      expect(lines[0].who).toBe(name);
      expect(lines.map(l => l.who)).toEqual([name, 'Wylfred', 'Hel', 'Wylfred', 'Hel']);
      for (const l of lines) expect(MOODS.has(`${PAINTED.get(l.who.toLowerCase())}-${l.mood}`), `${l.who} ${l.mood}`).toBe(true);
    }
  });

  it('everyone the plume can take has a farewell with Wylfred, opened and closed by the chosen, then Hel laughing silently', () => {
    expect(Object.keys(story.plumeDeath).sort()).toEqual(['Bersi', 'Hild', 'Orm', 'Svala', 'Ylva']);
    for (const [name, { farewell, hel }] of Object.entries(story.plumeDeath)) {
      expect(farewell.map(l => l.who)).toEqual([name, 'Wylfred', name, 'Wylfred', name]);
      expect(hel.map(l => [l.who, l.sfx])).toEqual([['Hel', 'laughSoft']]);
      for (const l of [...farewell, ...hel]) expect(MOODS.has(`${PAINTED.get(l.who.toLowerCase())}-${l.mood}`), `${l.who} ${l.mood}`).toBe(true);
    }
  });
});
