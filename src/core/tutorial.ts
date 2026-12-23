// The training grounds: a scripted run of lessons, each finished by a game event (or the Next button).
// Pure (no DOM): main.ts reports events, the UI shows `Training.current`. Texts use [pc|touch] alternatives.
import { GAUGE_MAX, Stage } from './game';

export type Ev = 'inspect' | 'select' | 'move' | 'battle' | 'heal' | 'endturn' | 'venom' | 'crush' | 'plume' | 'next';
export interface Lesson { id: string; on: Ev[]; text: string; enter?: (s: Stage) => void }

export const LESSONS: Lesson[] = [
  { id: 'inspect', on: ['inspect'], text: 'Welcome to the training grounds. Look before you leap: [hover over|tap] the Draugr on the right. Red tiles show everywhere it can reach next turn, and the card at the bottom shows its stats.' },
  { id: 'select', on: ['select'], text: 'Now pick a fighter. [Click|Tap] Wylfred, the swordsman. ([Q and E turn the camera.|Use the Turn buttons to turn the camera.])' },
  { id: 'move', on: ['move'], text: 'Cyan tiles are where he can walk. Step onto the raised ground beside the Draugr: attacking from higher ground adds 15% damage, from lower ground it costs 15%.' },
  { id: 'attack', on: ['battle'], text: 'Strike together. Every ally in reach joins the battle phase, so first bring Orm the mage up beside Wylfred (Ylva keeps her arrows for later). Then [hover the Draugr to read the odds and click it|tap the Draugr to read the odds, and tap again] to start the battle phase.' },
  { id: 'debrief', on: ['next'], text: 'Everyone who joined has spent their turn and is dimmed. Hitting a foe that is already beaten is overkill: it turns into Sin, and Hel wants Sin. Watch the Sin meter at the top; each real stage has a quota.' },
  { id: 'heal', on: ['heal'], text: 'Orm took a wound on the march. Select Hild the priest, walk her within two tiles of Orm, then [click|tap] Orm to mend them. Healing uses her action.' },
  { id: 'endturn', on: ['endturn'], text: 'Units that do not move or act regain more AP next round, and Wait ([W|button]) ends a unit\'s turn without acting. When you are done, press End Turn ([Enter, or |]the gold button at the bottom): the foes then move and strike.' },
  { id: 'venom', on: ['venom'], text: 'Ylva\'s arrows can poison. Select her, press Venom Arrow ([V|button]), which costs 2 AP, then [click|tap] a foe within three tiles. Poison keeps biting for three turns.' },
  { id: 'crush', on: ['crush'], enter: s => { s.gauge = GAUGE_MAX; }, text: 'The Soul Crush bar has been filled for training. Start a battle phase against a foe, let two or three allies strike first, then press [Space|the SOUL CRUSH button]: one huge blow that counts every ally who joined. Once per phase.' },
  { id: 'plume', on: ['plume', 'next'], text: 'Destiny Bead ([B|button]): once per stage, a non-hero ally is bound by one of Hel\'s beads: massive strength, full healing, the quota filled. They die forever and the ending darkens. It is only practice here, nobody real is lost. Try it on Hild, or press Next.' },
  { id: 'finish', on: [], text: 'Last step: defeat the remaining foes. You win when every foe falls, and lose if Wylfred falls or the whole band does.' },
];

export const BATTLE_PAGES = [
  'Battle phase! Every ally in reach gets a button ([keys 1-9|tap it]). Each press is one blow, and you have six seconds. The pips under a name are the blows that ally has left.',
  'Blows less than 1.5 seconds apart build a chain: every link adds 15% damage. A mage spends all its AP on one much stronger spell.',
  'Every blow fills the Soul Crush bar. When it is full you may use it once per phase. A foe left standing hits back at the leader, so finish it.',
];

export const pick = (text: string, touch: boolean) => text.replace(/\[([^|\]]*)\|([^\]]*)\]/g, (_, a, b) => (touch ? b : a));

export class Training {
  i = 0;
  battleSeen = false;
  constructor(private stage: Stage) { LESSONS[0].enter?.(stage); }
  get current(): Lesson | null { return LESSONS[this.i] ?? null; }
  get step() { return `${Math.min(this.i + 1, LESSONS.length)}/${LESSONS.length}`; }
  /** A game event happened; moves on when it is the one the current lesson waits for. */
  event(e: Ev): boolean {
    const cur = this.current;
    if (!cur || !cur.on.includes(e)) return false;
    this.i++;
    this.current?.enter?.(this.stage);
    return true;
  }
  /** The Next button: skip the current lesson (never past the last one, which ends with the stage). */
  next() { if (this.i < LESSONS.length - 1) { this.i++; this.current?.enter?.(this.stage); } }
}

const KEY = 'plume-training';
type Store = Pick<Storage, 'getItem' | 'setItem'>;
export const trainingDone = (st: Store) => st.getItem(KEY) === 'done';
export const markTrainingDone = (st: Store) => st.setItem(KEY, 'done');
