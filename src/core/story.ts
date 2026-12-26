// Pure dialogue picker: which lines of src/data/story.json play, given who was given to the Plume. The dead never speak: their line is skipped,
// or replaced when it sits in an array of alternatives.
import type { Sfx } from '../audio';
import { Campaign, RECRUITS, newCampaign } from './game';

/** All given conditions must hold. `plume`: exact count "1" or at least ">=2"; `fallen`: ever sacrificed; `lost`: sacrificed in the battle just won. */
export interface Cond { plume?: string; fallen?: string; lost?: string; faction?: string }
/** `mood` picks a painted portrait variant (MOODS in portrait.ts), `sfx` plays as the line appears, `cue` moves something on the field then ("spear": Gondul lowers hers; "hel:idle" / "hel:held" / "hel:laugh": Hel rises if she is not there yet, then stands, holds out the beads or laughs). */
export interface Line { who: string; text: string; mood?: string; sfx?: Sfx; cue?: string; if?: Cond }
/** An array is a set of alternatives: only the first line that can play does. */
export type Beat = Line | Line[];

/** Names given to the Plume, in roster order. Only the Plume removes roster entries, so nothing extra is saved. */
export const fallen = (c: Campaign) => [...newCampaign().roster, ...(c.faction ? [RECRUITS[c.faction]] : [])]
  .filter(r => !c.roster.some(x => x.id === r.id)).map(r => r.name);

/** Replaces {fallen} with "Ylva", "Ylva and Orm", "Ylva, Orm and Hild". */
export const fill = (text: string, c: Campaign) => text.replace('{fallen}', fallen(c).join(', ').replace(/, ([^,]*)$/, ' and $1'));

export function scene(beats: Beat[], c: Campaign, lost: string[] = []) {
  const dead = fallen(c);
  const plays = ({ who, if: q = {} }: Line) => !dead.includes(who)
    && (!q.plume || (q.plume.startsWith('>=') ? c.plumeUses >= Number(q.plume.slice(2)) : c.plumeUses === Number(q.plume)))
    && (!q.fallen || dead.includes(q.fallen))
    && (!q.lost || lost.includes(q.lost))
    && (!q.faction || c.faction === q.faction);
  return beats.flatMap(b => [b].flat().find(plays) ?? []).map(({ if: _, ...l }) => ({ ...l, text: fill(l.text, c) }));
}
