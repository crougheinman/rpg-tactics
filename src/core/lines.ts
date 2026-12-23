// Story lines that survive a Plume death: a line spoken by (or, with "needs", answering) an ally who is no longer in the band is swapped for its "gone" lines, or dropped.
import type { Sfx } from '../audio';
export interface Line { who: string; text: string; mood?: string; sfx?: Sfx; needs?: string; gone?: Line[] }

/** The allies whose absence matters: Wylfred, Hel and the narrator ('') are always there. */
export const MORTAL = ['Ylva', 'Orm', 'Hild', 'Bersi', 'Svala'];

export function resolveLines(lines: Line[], present: (name: string) => boolean): Line[] {
  return lines.flatMap(l => {
    const who = l.needs ?? l.who;
    if (!MORTAL.includes(who) || present(who)) return [l];
    return l.gone ?? [];
  });
}
