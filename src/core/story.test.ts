import { describe, expect, it } from 'vitest';
import story from '../data/story.json';
import { Campaign, STAGES, chooseFaction, createStage, endStage, ending, newCampaign, usePlume } from './game';
import { MOODS, PAINTED } from '../render/portrait';
import { Beat, Line, fallen, fill, scene } from './story';

const FACTIONS = ['a', 'b'] as const;
const COMPANIONS = ['Ylva', 'Orm', 'Hild'], RECRUIT = { a: 'Bersi', b: 'Svala' };
const GONDUL = ['0 outro', '1 outro', '2 intro', 'finale lift', 'finale talk']; // scenes she speaks in, whatever was sacrificed
const scenes: [string, Beat[]][] = [
  ...story.stages.flatMap((s, i): [string, Beat[]][] => [[`${i} intro`, s.intro], [`${i} outro`, s.outro], ...(s.omen ? [[`${i} omen`, s.omen] as [string, Beat[]]] : [])]),
  ['recruit', story.choice.recruit],
  ['finale lift', story.finale.lift], // the last scene: Gondul lifts the band to a throne, then Aldric walks to her and they talk
  ['finale talk', story.finale.talk],
];
const all = scenes.flatMap(([at, beats]) => beats.flat().map((l: Line) => ({ at, l })));

/** Campaign with these companions already given to the Plume. */
const camp = (gone: string[] = [], faction: 'a' | 'b' | null = null, plumeUses = gone.length): Campaign => {
  const c = newCampaign();
  if (faction) chooseFaction(c, faction);
  c.roster = c.roster.filter(r => !gone.includes(r.name));
  return { ...c, plumeUses };
};

describe('scene', () => {
  const said = (l: Partial<Line>, c: Campaign, lost?: string[]) => scene([{ who: '', text: 'x', ...l }], c, lost).length === 1;
  it('checks each condition, and all of them together', () => {
    const c = camp(['Ylva', 'Orm'], 'a');
    expect(['0', '1', '2', '>=1', '>=2', '>=3'].filter(plume => said({ if: { plume } }, c))).toEqual(['2', '>=1', '>=2']);
    expect([said({ if: { fallen: 'Orm' } }, c), said({ if: { fallen: 'Hild' } }, c)]).toEqual([true, false]);
    expect([said({ if: { lost: 'Orm' } }, c, ['Orm']), said({ if: { lost: 'Ylva' } }, c, ['Orm']), said({ if: { lost: 'Orm' } }, c)]).toEqual([true, false, false]);
    expect([said({ if: { faction: 'a' } }, c), said({ if: { faction: 'b' } }, c)]).toEqual([true, false]);
    expect(said({ if: { faction: 'a', plume: '0' } }, c)).toBe(false);
  });
  it('silences the dead and falls through to the next alternative', () => {
    const beats = [[{ who: 'Hild', text: 'h' }, { who: 'Ylva', text: 'y' }], { who: 'Hild', text: 'again' }];
    expect(scene([{ who: 'Hel', text: 'ha', mood: 'grin', sfx: 'laugh', if: { plume: '0' } }], camp())).toEqual([{ who: 'Hel', text: 'ha', mood: 'grin', sfx: 'laugh' }]);
    expect(scene(beats, camp()).map(l => l.text)).toEqual(['h', 'again']);
    expect(scene(beats, camp(['Hild'])).map(l => l.text)).toEqual(['y']);
  });
  it('derives the fallen from the roster (so old saves work) and names them', () => {
    const save = JSON.parse(JSON.stringify(camp(['Ylva', 'Bersi'], 'a'))) as Campaign;
    expect(fallen(save)).toEqual(['Ylva', 'Bersi']);
    expect(fallen(camp())).toEqual([]);
    expect([['Orm'], ['Orm', 'Ylva'], ['Ylva', 'Orm', 'Hild']].map(g => fill('{fallen}.', camp(g)))).toEqual(['Orm.', 'Ylva and Orm.', 'Ylva, Orm and Hild.']);
  });
});

describe('story.json', () => {
  it('every line is well-formed', () => {
    const names = [...COMPANIONS, 'Bersi', 'Svala'];
    const ok: Record<string, (v: string) => boolean> = {
      plume: v => /^(>=)?\d$/.test(v), fallen: v => names.includes(v), lost: v => names.includes(v), faction: v => v === 'a' || v === 'b',
    };
    for (const { at, l } of all) {
      const msg = `${at}: ${l.text}`;
      expect(['', 'Hel', 'Gondul', 'Aldric', ...names], msg).toContain(l.who);
      expect(l.text.trim(), msg).not.toBe('');
      expect(Object.keys(l).filter(k => !['who', 'text', 'if', 'mood', 'cue'].includes(k)), msg).toEqual([]);
      if (l.mood) expect(MOODS.has(`${PAINTED.get(l.who.toLowerCase())}-${l.mood}`), `${msg} [${l.mood}]`).toBe(true);
      for (const [k, v] of Object.entries(l.if ?? {})) expect(ok[k]?.(v!), `${msg} [${k}]`).toBe(true);
    }
  });

  it('the last scene: Gondul lifts the band with the warp cue, and in the talk the spear comes down on exactly one line (Gondul\'s), whatever was sacrificed', () => {
    expect(all.filter(({ l }) => l.cue === 'spear').map(({ at, l }) => [at, l.who])).toEqual(Array(3).fill(['finale talk', 'Gondul']));
    expect(all.filter(({ l }) => l.cue === 'warp').map(({ at }) => at)).toEqual(['finale lift']);
    for (const gone of [[], ['Orm'], ['Orm', 'Ylva']]) {
      const c = camp(gone, 'a');
      expect(scene(story.finale.talk, c).map(l => l.cue).filter(l => l === 'spear')).toEqual(['spear']);
      expect(scene(story.finale.lift, c).map(l => l.cue).filter(Boolean)).toEqual(['warp']);
      expect(scene(story.stages[2].outro, c).some(l => l.cue), 'the outro moves nothing now').toBe(false);
    }
  });

  it('Hel rises with the first line she speaks in every stage opening, whatever was sacrificed, and is cued nowhere else', () => {
    const hers = all.filter(({ l }) => l.cue?.startsWith('hel:'));
    for (const { at, l } of hers) { expect([l.who, at.endsWith('intro') || at === 'finale talk'], l.text).toEqual(['Hel', true]); expect(['idle', 'held', 'laugh']).toContain(l.cue!.slice(4)); }
    for (const st of story.stages) for (const f of FACTIONS) for (const gone of [[], ['Orm'], ['Orm', 'Ylva'], [...COMPANIONS, RECRUIT[f]]])
      expect(scene(st.intro, camp(gone, f)).find(l => l.who === 'Hel')!.cue, st.title).toMatch(/^hel:/);
  });

  it('no dead speaker and no empty scene for any stage x plume count x fallen set x faction', () => {
    let n = 0;
    for (const f of FACTIONS) for (let bits = 0; bits < 16; bits++) for (let plume = 0; plume <= 4; plume++) for (const [at, beats] of scenes) {
      const gone = [...COMPANIONS, RECRUIT[f]].filter((_, i) => bits >> i & 1);
      for (const lost of [[], ...gone.map(g => [g])]) {
        const lines = scene(beats, camp(gone, f, plume), lost);
        const allDead = gone.length === 4 && at === 'recruit'; // that scene has only the recruit in it
        if (!allDead && !(at === 'recruit' && gone.includes(RECRUIT[f]))) expect(lines.length, `${at} ${f} ${gone} x${plume}`).toBeGreaterThan(0);
        expect(lines.filter(l => gone.includes(l.who)), `${at} ${f} ${gone} x${plume}`).toEqual([]);
        n++;
      }
    }
    expect(n).toBe(2 * 5 * scenes.length * (16 + 32)); // every fallen set, with nobody or any one of them just lost
  });

  it('with the whole band gone, stage 2 still reads as a scene without them', () => {
    for (const f of FACTIONS) for (const at of ['1 intro', '1 outro']) {
      const lines = scene(scenes.find(([k]) => k === at)![1], camp([...COMPANIONS, RECRUIT[f]], f));
      expect(lines.length, at).toBeGreaterThan(3);
      expect(lines.every(l => ['', 'Hel', 'Gondul', 'Aldric'].includes(l.who)), at).toBe(true);
    }
  });

  it('Gondul answers the sacrifice count: 0, 1 and 2 never sound alike, and she names the dead', () => {
    const says = (at: string, gone: string[]) => scene(scenes.find(([k]) => k === at)![1], camp(gone, 'a')).filter(l => l.who === 'Gondul').map(l => l.text);
    for (const at of ['1 outro', '2 intro', 'finale talk']) {
      const [clean, one, two] = [[], ['Orm'], ['Orm', 'Ylva']].map(g => says(at, g).join(' '));
      expect(new Set([clean, one, two]).size, at).toBe(3);
      if (at !== 'finale talk') expect([one, two].map(t => t.includes('Orm')), at).toEqual([true, true]);
    }
  });

  it('every playable campaign: full scenes, only people present speak, and every line is reachable', () => {
    const heard = new Set<string>(), raw = (l: { who: string; text: string }, c: Campaign) =>
      all.filter(a => a.l.who === l.who && fill(a.l.text, c) === l.text).forEach(a => heard.add(a.l.text));
    let paths = 0;
    const play = (at: string, c: Campaign, lost?: string[]) => {
      const lines = scene(scenes.find(([k]) => k === at)![1], c, lost);
      const rival = at === '2 intro' ? [c.faction === 'a' ? 'Svala' : 'Bersi'] : []; // the unchosen one bars the bridge
      const present = ['', 'Hel', 'Gondul', ...c.roster.map(r => r.name), ...rival];
      expect(lines.length, at).toBeGreaterThanOrEqual(at === 'recruit' || at.endsWith('omen') ? 1 : 2);
      if (GONDUL.includes(at)) expect(lines.some(l => l.who === 'Gondul'), `Gondul in ${at}`).toBe(true);
      for (const l of lines) {
        expect(present, `${at}: ${l.text}`).toContain(l.who);
        expect(l.text, at).not.toMatch(/\{|^([\s,]|\.(?!\.\.))/); // an unfilled or empty {fallen}
        raw(l, c);
      }
    };
    const walk = (c: Campaign, f: 'a' | 'b') => {
      if (c.stage >= STAGES.length) {
        paths++;
        play('finale lift', c);
        play('finale talk', c);
        const e = ending(c.plumeUses), text = fill(story.endings[e].text, c);
        expect(e).not.toBe('gameover');
        for (const name of fallen(c)) expect(text).toContain(name);
        expect(text).not.toContain('{');
        return;
      }
      play(`${c.stage} intro`, c);
      for (const victim of [null, ...c.roster.filter(r => !r.hero).map(r => r.id)]) {
        const d = structuredClone(c), s = createStage(d, d.stage);
        expect(s.units.some(u => u.name === 'Gondul')).toBe(false); // she speaks, she never fights
        if (victim) expect(usePlume(d, s, s.units.find(u => u.id === victim)!)).toBe(true);
        const { lost } = endStage(d, s);
        play(`${d.stage - 1} outro`, d, lost);
        if (d.stage < STAGES.length) play(`${d.stage - 1} omen`, d);
        if (d.stage === 1) { chooseFaction(d, f); play('recruit', d); }
        walk(d, f);
      }
    };
    for (const f of FACTIONS) walk(newCampaign(), f);
    expect(paths).toBe(2 * 60); // per faction: 1 clean run, 11 with one sacrifice, 9+9+12 with two, 3*3*2 with three
    // nobody can be gone before the first battle: this alternate only plays through the dev hash (#stage=1&fallen=ylva)
    expect(all.map(a => a.l.text).filter(t => !heard.has(t))).toEqual(["The ridge is silent but for the wind. The dead stand where his father's hall once stood."]);
  });
});
