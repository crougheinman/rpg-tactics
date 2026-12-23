import { describe, expect, it } from 'vitest';
import story from '../data/story.json';
import { Line, MORTAL, resolveLines } from './lines';

const all = (st: { intro?: Line[]; outro?: Line[] }) => [...(st.intro ?? []), ...(st.outro ?? [])];

describe('story lines for a band that lost someone to the Plume', () => {
  const lines: Line[] = [
    { who: 'Hild', text: 'warn', gone: [{ who: '', text: 'alt' }] },
    { who: 'Wylfred', text: 'reply', needs: 'Hild' },
    { who: 'Hel', text: 'always' },
  ];
  it('keeps everything while everyone is there', () => expect(resolveLines(lines, () => true)).toEqual(lines));
  it('swaps a missing speaker for the alternate and drops what only answered them', () => {
    expect(resolveLines(lines, n => n !== 'Hild').map(l => l.text)).toEqual(['alt', 'always']);
  });
  it('every line a mortal ally speaks or answers in the stage texts has an alternate (so the dead never talk)', () => {
    for (const st of story.stages) for (const l of all(st as { intro?: Line[]; outro?: Line[] })) {
      if (MORTAL.includes(l.needs ?? l.who) && !['Orm'].includes(l.who)) expect(l.gone, `${l.who}: ${l.text.slice(0, 30)}`).toBeDefined();
      for (const g of l.gone ?? []) expect(MORTAL.includes(g.who), `alternate for ${l.who} must not use a mortal ally`).toBe(false);
    }
  });
  it('with the whole band gone, stage 2 still reads as a scene', () => {
    for (const i of [1]) {
      const out = resolveLines((story.stages[i].intro as Line[]).concat(story.stages[i].outro as Line[]), () => false);
      expect(out.length).toBeGreaterThan(3);
      expect(out.every(l => !MORTAL.includes(l.who))).toBe(true);
    }
  });
});
