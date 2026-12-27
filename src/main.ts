/// <reference types="vite/client" />
import { initAudio, setMood, sfx, toggleMute } from './audio';
import { BattlePhase, Hit } from './core/battle';
import { ATTACK, Attacks } from './core/combo';
import * as G from './core/game';
import { fill, scene } from './core/story';
import { BATTLE_PAGES, Ev, Training, markTrainingDone, pick, trainingDone } from './core/tutorial';
import story from './data/story.json';
import { preloadPainted } from './render/art';
import { preloadGondul } from './render/gondul';
import { HALL as SPOT, HALL_W, hallGrid } from './render/finale';
import { HelWant, preloadHel } from './render/hel';
import { IMPACT_MS, Mark, View } from './render/scene';
import { CRUSH_CINE, CrushCine } from './render/crush-cine';
import { COUNT, CALM, END, FREEZE, HOLD, IMPACT, LIFT, countUp, shares } from './render/crush';
import { ZOOM_MAX, pinchStep } from './render/fit';
import { SPELLS } from './render/casts';
import { HALL, YARD } from './render/surround';
import { cord, splash } from './ui/title';
import * as UI from './ui/ui';

const SAVE = 'plume-tactics-save-2'; // ponytail: the save key is bumped when the hero was renamed, so an older save is ignored instead of loading a hero with a stale id
const view = new View(UI.$('view'));
view.covered = () => (document.body.classList.contains('talking') ? UI.$('dialogue').getBoundingClientRect().bottom : 0); // keeps Gondul and Hel clear of the box
const painted = Promise.all([preloadPainted(), preloadGondul(), preloadHel()]);
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
/** A stage scene. Gondul comes onto the field with her first line and leaves when the scene ends (stage 3 keeps her on her pillar; a line that has a cue of its own keeps it). */
async function talk(lines: Parameters<typeof UI.dialogue>[0], onCue: (cue: string) => void) {
  const first = lines.findIndex(l => l.who === 'Gondul');
  await UI.dialogue(lines.map((l, i) => (i === first && !l.cue ? { ...l, cue: 'gondul' } : l)), cue => (cue === 'gondul' ? view.gondulHere(true) : onCue(cue)));
  view.gondulHere(false);
}
const frame = () => new Promise(r => requestAnimationFrame(r));
const load = (): G.Campaign | null => JSON.parse(localStorage.getItem(SAVE) ?? 'null');

// Visible-time clock: a hidden tab contributes nothing and one frame never counts for more than 100 ms.
// ponytail: below 10 fps the battle timer runs slower than wall-clock; acceptable for a prototype.
let lastNow = performance.now();
document.addEventListener('visibilitychange', () => { lastNow = performance.now(); });
const visibleDt = () => {
  const n = performance.now(), dt = document.hidden ? 0 : Math.min(0.1, Math.max(0, (n - lastNow) / 1000));
  lastNow = n;
  return dt;
};

let c: G.Campaign, s: G.Stage;
let attacks = new Attacks(); // attack locks and combos, new with every stage
let sel: G.Unit | null = null, origin: { x: number; y: number } | null = null;
let mode: 'idle' | 'busy' | 'battle' = 'busy';
let aim: 'venom' | null = null;
let hovered: number | null = null, mouse = { x: 0, y: 0 };
let touch = matchMedia('(pointer: coarse)').matches; // last pointer was a finger: no hover, taps inspect first
let battleKeys: ((e: KeyboardEvent) => void) | null = null;
let stageDone: ((r: 'win' | 'lose') => void) | null = null;
let train: Training | null = null; // set while the training grounds are running
let trainSkipped = false;

const W = () => s.grid.w;
const unitAt = (i: number) => s.units.find(u => G.alive(u) && G.idx(s.grid, u.x, u.y) === i);
const allies = () => s.units.filter(u => u.team === 'ally' && G.alive(u));
const byId = (id: string) => s.units.find(u => u.id === id)!;
const canVenom = (u: G.Unit | null) => !!u && G.CLASSES[u.cls].skill === 'venom' && !u.acted && u.ap >= G.VENOM_AP;
/** A click on u would attack, loose the venom arrow or heal (touch asks for a second tap first, as desktop hovers first). */
const acts = (u: G.Unit | undefined) => !!sel && !sel.acted && !!u && u !== sel && G.inRange(s.grid, sel, u) && (u.team === 'enemy' || (sel.cls === 'priest' && !aim));

function preview(a: G.Unit, t: G.Unit) {
  const p = G.attackPreview(s, a, t);
  const hg = p.dh > 0 ? `<span style="color:#9fe07a">high ground +15%</span>` : p.dh < 0 ? `<span style="color:#e07a6a">low ground &minus;15%</span>` : 'level ground';
  const venom = aim === 'venom' ? ' &middot; <span style="color:#9fe07a">Venom: poisons 3 turns</span>' : '';
  return `${aim === 'venom' ? 'Venom Arrow' : `${a.name} strikes`}: <b>${p.dmg}</b> ${aim === 'venom' ? 'damage' : 'on the first hit'} (${hg})${p.rangeBonus ? ' &middot; +1 range from height' : ''}${venom}
    ${aim ? '' : `<br/>Each chain link adds 15%<br/>${p.joiners} unit(s) can join the battle phase`}`;
}

function coach() {
  const l = train && mode === 'idle' ? train.current : null;
  UI.coach(l && pick(l.text, touch), train?.step, () => { train?.next(); coach(); }, skipTraining);
}
/** A game event for the training lessons (no-op outside training). */
const ev = (e: Ev) => { if (train?.event(e)) coach(); };
function skipTraining() {
  trainSkipped = true;
  if (stageDone) { const done = stageDone; stageDone = null; mode = 'busy'; done('win'); }
}

function refresh() {
  if (!s) return;
  UI.hud(s, c.plumeUses);
  coach();
  const h = hovered !== null ? unitAt(hovered) : undefined;
  if (h?.team === 'enemy' && !sel) ev('inspect');
  UI.unitPanel(h ?? sel);
  const m = new Map<number, Mark>();
  if (sel) {
    const here = G.idx(s.grid, sel.x, sel.y);
    if (!sel.moved && !aim) for (const i of G.moveRange(s.grid, s.units, sel).keys()) if (i !== here) m.set(i, 'move');
    if (!sel.acted) for (let i = 0; i < W() * s.grid.h; i++) {
      if (i === here || !G.inRange(s.grid, sel, { x: i % W(), y: Math.floor(i / W()) })) continue;
      const o = unitAt(i);
      if (o?.team === 'enemy') m.set(i, 'target');
      else if (o && sel.cls === 'priest' && !aim) m.set(i, 'heal');
      else if (!m.has(i)) m.set(i, 'range');
    }
  } else if (h?.team === 'enemy') for (const i of G.moveRange(s.grid, s.units, h).keys()) m.set(i, 'threat');
  view.highlight(m, sel ? G.idx(s.grid, sel.x, sel.y) : null);
  marked = [...m].filter(([, k]) => k !== 'range').map(([i]) => i);
  UI.$('actions').hidden = !sel;
  placeActions();
  if (h && mode !== 'battle') {
    let pv = sel && !sel.acted && h.team === 'enemy' && G.inRange(s.grid, sel, h) ? preview(sel, h) : undefined;
    if (touch && mode === 'idle' && acts(h)) pv = `${pv ?? `${sel!.name} mends ${h.name}`}<br/><b style="color:var(--gold)">Tap again to ${h.team === 'enemy' ? 'strike' : 'mend'}</b>`;
    // touch: the unit panel already shows the tapped unit, so the tooltip only appears when it carries the odds
    UI.tip(touch && !pv ? null : UI.tipHtml(h, G.hAt(s.grid, h), pv), mouse.x, mouse.y, touch);
  } else UI.tip(null);
  const idle = mode === 'idle';
  (UI.$('btnWait') as HTMLButtonElement).disabled = !idle || !sel || sel.acted;
  (UI.$('btnVenom') as HTMLButtonElement).disabled = !idle || !canVenom(sel);
  UI.$('btnVenom').classList.toggle('on', aim === 'venom');
  UI.$('btnVenom').setAttribute('aria-pressed', `${aim === 'venom'}`);
  (UI.$('btnPlume') as HTMLButtonElement).disabled = !idle || !sel || sel.hero || s.plumeUsed;
  (UI.$('btnEnd') as HTMLButtonElement).disabled = !idle;
  (UI.$('btnCancel') as HTMLButtonElement).disabled = !idle || !sel;
  (UI.$('btnZoomIn') as HTMLButtonElement).disabled = view.zoomLevel >= ZOOM_MAX;
  (UI.$('btnZoomOut') as HTMLButtonElement).disabled = view.zoomLevel <= 1;
}

const sheet = matchMedia('(pointer: coarse), (max-width: 1100px), (max-height: 500px)'); // same tier as in index.html: there the actions sit in the bottom sheet
let marked: number[] = []; // tiles that answer a click now: the stack keeps off them if it can
/** Desktop: the action stack stands beside the selected unit. Measured at its tile, not at the sprite, so it is ready while the unit still walks. */
function placeActions(keep = false) {
  if (!sel || sheet.matches) return;
  const u0 = { ...sel, id: '' }, at = (p: { x: number; y: number }) => view.screenOf({ ...u0, x: p.x, y: p.y });
  UI.placeActions(at(sel), s.units.filter(u => u !== sel && G.alive(u)).map(at), marked.map(i => at({ x: i % W(), y: Math.floor(i / W()) })), cv.clientWidth / cv.width, keep);
}
let turning = false;
function rotate(dir: number) {
  if (document.body.classList.contains('grim')) return; // the field is out of sight
  view.rotate(dir);
  if (turning) return;
  turning = true;
  const follow = () => { if (turning) { placeActions(true); requestAnimationFrame(follow); } }; // only during the 1 s turn; onViewChange ends it
  follow();
}

function checkOutcome() {
  const o = G.outcome(s);
  if (o && stageDone) { const done = stageDone; stageDone = null; mode = 'busy'; done(o); }
  return !!o;
}

function afterAction() {
  sel = null; origin = null; aim = null; mode = 'idle';
  if (touch) { hovered = null; view.hover(null); } // a finger is not resting on the target: drop the inspected tile
  view.sync();
  refresh();
  if (!checkOutcome() && allies().every(a => a.acted)) void endTurn();
}

const logTicks = (ticks: G.Tick[]) => ticks.forEach(t => { UI.float(view.screenOf(t.unit), `${t.dmg}`, 'heal'); UI.log(`Poison gnaws at ${t.unit.name} (${t.dmg}).`); });

// ---------- ally actions ----------

function click(i: number) {
  if (mode !== 'idle') return;
  const u = unitAt(i);
  if (aim === 'venom' && sel) {
    if (u?.team === 'enemy') {
      const dmg = G.venomArrow(s, sel, u);
      if (dmg !== null) {
        view.strike(sel.id, u.id);
        setTimeout(() => { UI.float(view.screenOf(u), `${dmg}`); sfx('hit'); view.shake(0.18); }, IMPACT_MS); // when the blow lands
        UI.log(`${sel.name} looses a Venom Arrow at ${u.name} for ${dmg}${u.poison ? '; poison takes hold' : ''}.`);
        if (!G.alive(u)) { sfx('death'); UI.log(`${u.name} is slain.`); }
        ev('venom');
        return afterAction();
      }
    }
    aim = null;
    return refresh();
  }
  if (sel && !sel.acted && u && u !== sel && G.inRange(s.grid, sel, u)) {
    if (u.team === 'enemy') return void battle(sel, u);
    if (sel.cls === 'priest') {
      return void mend(sel, u);
    }
  }
  if (u?.team === 'ally' && !u.acted) { sel = u; origin = null; sfx('click'); ev('select'); return refresh(); }
  if (sel && !sel.moved && !u && G.moveRange(s.grid, s.units, sel).has(i)) {
    origin = { x: sel.x, y: sel.y };
    sel.x = i % W(); sel.y = Math.floor(i / W());
    sel.moved = true;
    view.sync(); sfx('click'); ev('move');
    return refresh();
  }
  sel = null;
  refresh();
}

/** The healer casts for 1 s; the rules, the number and the sound come as the light lands on the ally. */
async function mend(healer: G.Unit, u: G.Unit) {
  mode = 'busy'; sel = null; aim = null; hovered = null; view.hover(null); // no marks round the circle
  document.body.classList.add('mend');
  const show = () => { refresh(); UI.unitPanel(u); }; // the ally's HP fill while the light is on them
  show();
  await Promise.all([healer, u].map(a => view.arrived(a.id)));
  view.mend(healer.id, u.id, () => {
    const amt = G.heal(healer, u);
    const p = view.screenOf(u), side = view.screenOf(healer).x > p.x ? -1 : 1;
    UI.float({ x: p.x + side * (34 + (10 * cv.clientWidth) / cv.width), y: p.y }, `+${amt}`, 'heal'); // beside the light, away from the healer: on it no number can be read
    sfx('heal');
    UI.log(`${healer.name} mends ${u.name} for ${amt}.`);
    show();
  });
  await view.settle();
  document.body.classList.remove('mend');
  ev('heal');
  afterAction();
  if (!touch) hoverAt(mouse.x, mouse.y); // what the cursor rests on
}

function cancel() {
  if (mode !== 'idle' || !sel) return;
  if (aim) aim = null;
  else if (origin && !sel.acted) { sel.x = origin.x; sel.y = origin.y; sel.moved = false; origin = null; view.sync(); }
  else sel = null;
  refresh();
}

function wait() {
  if (mode !== 'idle' || !sel || sel.acted) return;
  sel.acted = sel.moved = true;
  afterAction();
}

function venom() {
  if (mode !== 'idle' || !canVenom(sel)) return;
  aim = aim ? null : 'venom';
  refresh();
}

async function plume() {
  if (mode !== 'idle' || !sel || sel.hero || s.plumeUsed) return;
  const u = sel;
  mode = 'busy';
  const ok = await UI.screen(`<h2>Destiny Bead</h2><p>Thread Hel's bead through ${u.name}'s heart?\nThey gain terrible strength, the band is made whole and Hel's quota is filled.\nPoison and stagger cannot touch them.\nWhen this battle ends, ${u.name} dies forever.\n\n(Beads spent so far: ${c.plumeUses}.)</p>`,
    [{ label: 'Do it', value: 'y' }, { label: 'Not yet', value: 'n' }]);
  if (ok !== 'y' || !G.usePlume(c, s, u)) { mode = 'idle'; return refresh(); }
  sel = null; hovered = null; view.hover(null); // no arrow, no marks in the dark; the chosen is selected again afterwards
  refresh();
  const cls = document.body.classList;
  cls.add('cine'); // the HUD steps back
  sfx('rumble');
  await view.plumeCinematic(u.id, skipped => { // 9 s, or until a tap / click / Space / Enter
    sfx('plume');
    if (!skipped) { cls.add('white'); cls.toggle('low', view.screenOf(u).y < innerHeight / 2); } // the banner reads on white, clear of the chosen
    UI.banner('DESTINY BEAD');
  });
  UI.log(`${u.name} is bound by the bead. Their fate is sealed.`);
  await sleep(300); // a beat on the glowing chosen; the tap that skipped cannot land on anything
  const talk = UI.dialogue((story.plume as Record<string, { who: string; text: string; mood?: string }[]>)[u.name] ?? []); // the chosen's words, then Aldric's whisper
  cls.remove('cine', 'white', 'low'); // the HUD stays hidden while they talk
  await talk;
  sel = u; mode = 'idle';
  ev('plume'); // the training lesson moves on only now, when its strip can show
  refresh();
}

/** The battle is won and the plume was used: before the outro its chosen says farewell to Aldric in a white paradise, the runes leave the body, it dies,
 *  and Hel laughs under her breath. Presentation only: G.endStage has already taken the chosen out of the band. */
async function farewell(u: G.Unit) {
  type Lines = Parameters<typeof UI.dialogue>[0];
  const talk = (story.plumeDeath as unknown as Record<string, { farewell: Lines; hel: Lines }>)[u.name];
  if (!talk) return;
  const cls = document.body.classList;
  sel = null; aim = null; hovered = null; view.hover(null);
  refresh();
  cls.add('cine'); // no HUD, no hover until Hel speaks
  sfx('heal');
  await UI.paradise(true);
  await UI.dialogue(talk.farewell);
  void UI.paradise(false); // the light goes out over the close-up
  sfx('leave');
  await view.plumeFarewell(u.id, () => { u.hp = 0; sfx('death'); }); // 8.5 s, or until a tap / click / Space / Enter
  sfx('toll');
  await UI.died(u.name, () => view.endFarewell()); // the camera goes back while the screen is black
  const laugh = UI.dialogue(talk.hel);
  cls.remove('cine'); // the HUD stays hidden while she talks
  await laugh;
}

/** The last scene (after the stage 3 outro, before the ending card): Gondul takes the band, Aldric last, out of the field in white feathers; a white screen says where they are; in her throne room (flat floor,
 *  black stone, a violet runner: `finale.ts`) they stand to either side while Aldric walks the runner to her, and they talk (`story.finale`, by ending). Presentation only: nothing here touches the rules,
 *  the roster or the save. */
async function finale() {
  const cls = document.body.classList, hero = s.units.find(u => u.hero)!, band = s.units.filter(u => u.team === 'ally' && !u.hero && c.roster.some(r => r.id === u.id)), crowd = [...band, hero];
  sel = null; aim = null; hovered = null; view.hover(null); view.highlight(new Map(), null);
  UI.$('hud').hidden = true;
  for (const u of crowd) { u.acted = false; u.hp = Math.max(u.hp, 1); } // the field is quiet: nobody lies hurt, nobody is dimmed
  const hel = (cue: string) => { if (cue.startsWith('hel:')) void view.hel(cue.slice(4) as HelWant); else if (cue === 'spear') view.spear(true); };
  await talk(scene(story.finale.lift, c), hel);
  cls.add('cine');
  sfx('heal');
  for (const u of crowd) { view.banish(u.id); await sleep(u === hero ? 200 : 450); } // one after the other, Aldric last
  await view.settle();
  await UI.meanwhile("Meanwhile, in Gondul's hall\u2026", () => { // behind the white the hall is built and the band is set in it, unseen
    band.forEach((u, i) => { u.x = SPOT.seats[i] % HALL_W; u.y = Math.floor(SPOT.seats[i] / HALL_W); });
    hero.x = SPOT.entry % HALL_W; hero.y = Math.floor(SPOT.entry / HALL_W);
    view.build(hallGrid(), crowd, 2701, 2, HALL);
    view.throne(SPOT.throne);
    for (const u of crowd) view.hide(u.id);
  }, () => { sfx('heal'); for (const u of crowd) view.banish(u.id, true); }); // they come out of the white as feathers fall
  if (innerWidth < 760) view.zoomBy(1); // a phone's width: the hall one step closer
  await view.settle();
  hero.x = SPOT.stop % HALL_W; hero.y = Math.floor(SPOT.stop / HALL_W);
  view.sync();
  await view.arrived(hero.id);
  await sleep(500);
  cls.remove('cine');
  await talk(scene(story.finale.talk, c), hel);
}

/** Who strikes in a Soul Crush, what each of them dealt of it, and where the numbers stand: over the heads (y) of the target and of the band crowding round it, or under their feet. */
function credit({ target, leader, allies, joined }: BattlePhase, h: Hit) {
  const band = [leader, ...allies.filter(a => a !== leader && joined.has(a.id))], dealt = shares(band.map(a => (joined.has(a.id) ? a.atk : 0)), h.dmg);
  const over = () => { const t = view.screenOf(target), ys = [t, ...band.map(view.screenOf, view)].filter(p => Math.abs(p.x - t.x) < 90).map(p => p.y); return { x: t.x, y: Math.min(...ys), feet: Math.max(...ys) + (30 * cv.clientWidth) / cv.width }; };
  return { band, parts: band.map((a, i) => ({ name: a.name, dmg: dealt[i] })).filter(p => p.dmg), over };
}

/** The Soul Crush cinematic (3 s, timeline: crush.ts), or its end state at a tap / click / Space / Enter. The blow h is already dealt: presentation only. */
async function soulCrush(bp: BattlePhase, h: Hit) {
  const { target, leader } = bp, own = CRUSH_CINE[leader.name];
  if (own && view.canStage(leader.id)) return soloCrush(bp, h, own);
  const { band, parts, over } = credit(bp, h);
  const cls = document.body.classList, head = view.screenOf(target), counted = IMPACT + 3 * parts.length; // the total starts when the last share is in
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let stack: ReturnType<typeof UI.tally> | null = null;
  const blow = (now: boolean) => { if (!calm) UI.$('banner').classList.remove('show'); sfx('crush'); stack = UI.tally(over(), parts, h.overkill, now); if (now) stack.total(h.dmg); };
  const freed = () => { cls.add('spent'); UI.drainGauge(); }; // the HUD returns
  UI.$('banner').classList.remove('show'); // an earlier banner would play again in the new style
  cls.add('crush');
  cls.toggle('low', calm || head.y < innerHeight * 0.42); // the banner keeps clear of the target and (calm: both show at once) of the numbers
  cls.toggle('spent', calm); // calm: the HUD stays
  if (!calm) sfx('crushCharge');
  const cut = await view.soulCrush(target.id, band.map(a => a.id), f => {
    if (f === FREEZE) UI.cutin(head.x < innerWidth / 2 ? 'R' : 'L');
    if (f === (calm ? HOLD : 20)) UI.banner('SOUL CRUSH');
    if (f === IMPACT) blow(calm);
    if (!calm && f >= counted && f <= counted + COUNT) stack!.total(countUp(h.dmg, f - counted + 1));
    if (turning) stack?.at(over());
    if (f === LIFT) { UI.cutin('out'); freed(); }
    if (f === END - 6) UI.hud(s, c.plumeUses); // the souls reach the Sin meter
  }, h.overkill && !calm ? UI.sinAt() : null, calm);
  UI.$('banner').classList.remove('show');
  UI.cutin('none');
  if (cut !== null) {
    if (cut <= IMPACT) blow(true); else { stack!.total(h.dmg); stack!.show(); }
    if (cut <= LIFT) freed();
    await sleep(500);
  }
  UI.hud(s, c.plumeUses);
  stack!.end();
  cls.remove('crush', 'spent', 'low');
}

/** A leader's own Soul Crush (cine: its timeline), played on its own stage, or cut short by a tap / click / Space / Enter. The blow h is already dealt: its many hits only share out the damage. Then the battlefield again, and the count. */
async function soloCrush(bp: BattlePhase, h: Hit, cine: CrushCine) {
  const { target } = bp, slain = !G.alive(target), dealt = shares(cine.hits.map(x => x.weight), h.dmg), { parts, over } = credit(bp, h);
  const cls = document.body.classList, banner = UI.$('banner').classList;
  let said: string | null = null;
  banner.remove('show'); // an earlier banner would play again in the new style
  cls.add('crush', 'grim');
  await view.leaderCrush(target.id, bp.leader.id, cine, f => {
    if (cine.cuts.includes(f)) UI.clearFloats();
    const line = cine.captions.find(l => f >= l.f && f < l.to)?.text ?? null, cue = cine.cues[f];
    if (line !== said) UI.caption(said = line);
    if (f === cine.eyes?.f) UI.eyes('in');
    if (f === cine.eyes?.to) UI.eyes('out');
    if (f === cine.banner.f) UI.banner(cine.title);
    if (f === cine.banner.to) banner.remove('show');
    if (cue) sfx(cue);
    cine.hits.forEach((hit, i) => {
      if (hit.f !== f) return;
      if (!cue) sfx(hit.heavy ? 'hit' : 'chain', i + 1); // one sound a frame
      const v = cine.victimAt(f, slain), p = view.stageScreen(v.x, v.y + 24);
      if (dealt[i]) UI.float({ x: p.x + ((i % 3) - 1) * 40, y: p.y }, `${dealt[i]}`, 'grim', 350); // side by side: they come 2 frames apart
    });
  });
  UI.clearFloats(); UI.caption(null); UI.eyes('none');
  banner.remove('show');
  sfx('crush');
  view.shake(0.25);
  const stack = UI.tally(over(), parts, h.overkill, false);
  cls.add('spent'); // the HUD returns
  UI.drainGauge();
  for (let k = 1 - 3 * parts.length; k <= COUNT; k++) { if (k > 0) stack.total(countUp(h.dmg, k)); await sleep(1000 / 30); } // the total starts when the last share is in
  await sleep(500);
  UI.hud(s, c.plumeUses);
  stack.end();
  cls.remove('crush', 'grim', 'spent');
}

async function battle(leader: G.Unit, target: G.Unit) {
  mode = 'battle';
  aim = null;
  UI.tip(null);
  refresh();
  if (train) {
    if (!train.battleSeen) { train.battleSeen = true; await UI.dialogue(BATTLE_PAGES.map(text => ({ who: '', text: pick(text, touch) }))); }
    ev('battle');
  }
  const bp = new BattlePhase(s, target, leader), team = bp.allies, owed = { hp: 0, sin: 0 }; // owed: dealt by the rules, but its blow has not landed yet
  let t = 0; // visible seconds since the phase opened; pauses while the tab is hidden and during a Soul Crush
  let cine: Promise<void> | null = null; // a Soul Crush is playing: no blows, no clock
  await Promise.all(team.filter(a => ATTACK[a.id] && bp.canJoin(a)).map(a => view.arrived(a.id))); // a move cannot play while he still walks
  attacks.unlock();
  visibleDt();
  const render = () => UI.renderBattle(bp, t, attacks, owed);
  const onHit = (h: Hit, off = { x: 0, y: 0 }, last = true, shake = 0.18) => { // the blow lands; off: px the number stands away from the target's head; last: the HUD may show what the rules have dealt; shake: seconds
    const p = view.screenOf(target);
    if (h.dmg) UI.float({ x: p.x + off.x, y: p.y + off.y }, `${h.dmg}`);
    if (h.overkill) UI.float({ x: p.x, y: p.y + 26 }, `+${h.overkill} sin`, 'sin');
    if (h.stagger) { UI.float({ x: p.x, y: p.y - 30 }, 'STAGGER', 'sin'); UI.log(`${byId(h.unitId).name}'s chain staggers ${target.name}: it cannot move next phase.`); }
    sfx(h.chain >= 3 ? 'chain' : 'hit', h.chain);
    view.shake(shake);
    if (last) UI.hud(s, c.plumeUses);
  };
  const press = (id: string) => {
    if (cine || attacks.wait(id, t)) return;
    const u = byId(id), ap = u.ap, { hp, sin } = target;
    const h = bp.press(id, t);
    if (!h) return;
    if (G.CLASSES[u.cls].skill === 'spell' && ap) UI.log(`${u.name} burns ${ap} AP on a spell.`);
    if (!ATTACK[id]) { view.strike(id, target.id, true); return onHit(h); } // real time: a press lands within ~0.13 s
    const dhp = hp - target.hp, dsin = target.sin - sin; // his whole move plays: all that shows waits for its blow
    owed.hp += dhp; owed.sin += dsin;
    const land = (n: number) => { const hp = Math.min(n, owed.hp); owed.hp -= hp; owed.sin -= n - hp; }; // whichever blow lands first takes the hp, though the rules dealt it to an earlier press
    const move = attacks.take(id, t);
    if (!ATTACK[id].hits) return view.combo(id, target.id, move, () => { land(dhp + dsin); onHit(h); render(); });
    const { split, shake } = SPELLS[u.name], parts = split(h.dmg), last = parts.length - 1;
    let left = dhp; // one hit for the rules, shown as several (Orm's orbs, Svala's crows): each takes its share of the hp, the last one the rest, and with it come the sin and the chain's stagger
    view.cast(id, target.id, i => {
      const hp = i < last ? Math.min(left, parts[i]) : left;
      left -= hp;
      land(i < last ? hp : hp + dsin);
      onHit({ ...h, dmg: parts[i], ...(i < last && { overkill: 0, stagger: false }), ...(i && { chain: 1 }) }, { x: 30 * (i - last / 2), y: -26 }, i === last, shake); // only the first rings the chain; the numbers side by side, clear of the fire
      render();
    });
  };
  // a combo's blow on its way lands first; nothing else can happen meanwhile (cine is set: no presses, no clock)
  const crush = () => { if (!cine && bp.crushReady && !bp.over(t)) cine = view.landed().then(() => soulCrush(bp, bp.soulCrush(t)!)); };
  battleKeys = e => {
    const n = Number(e.key);
    if (n >= 1 && n <= team.length) press(team[n - 1].id);
    if (e.code === 'Space') { e.preventDefault(); crush(); }
  };
  UI.openBattle(bp, press, crush);
  view.prepareCrush(leader.id);
  while (!bp.over(t)) {
    render();
    await frame();
    const dt = visibleDt();
    if (!cine) { t += dt; continue; }
    await cine;
    cine = null;
    attacks.unlock(); // it outlasted them
    visibleDt(); // the cinematic's time does not count
    ev('crush');
  }
  attacks.unlock();
  render();
  battleKeys = null;
  await Promise.all([sleep(500), view.landed(true)]); // the last combo move plays to its end
  UI.closeBattle();
  const { retaliation } = bp.finish();
  if (!G.alive(target)) { sfx('death'); UI.log(`${target.name} is slain. Sin reaped: ${target.sin}.`); }
  else UI.log(`${target.name} endures with ${target.hp} HP.`);
  if (retaliation) {
    view.strike(target.id, retaliation.victim.id);
    await sleep(IMPACT_MS);
    UI.float(view.screenOf(retaliation.victim), `${retaliation.dmg}`);
    sfx('hurt'); view.shake();
    UI.log(`${target.name} strikes back at ${retaliation.victim.name} for ${retaliation.dmg}.`);
  }
  afterAction();
}

async function endTurn() {
  if (mode !== 'idle') return;
  mode = 'busy'; sel = null; origin = null; aim = null;
  ev('endturn');
  logTicks(G.beginEnemyPhase(s));
  refresh();
  UI.banner('ENEMY PHASE');
  await sleep(1000);
  for (const e of s.units.filter(u => u.team === 'enemy' && G.alive(u))) {
    if (e.stagger) UI.log(`${e.name} is staggered and holds its ground.`);
    const ev = G.enemyAct(s, e);
    view.sync();
    await view.settle();
    await sleep(ev.from === ev.to ? 120 : 200);
    if (ev.targetId) {
      const v = byId(ev.targetId);
      view.strike(e.id, v.id);
      await sleep(IMPACT_MS);
      UI.float(view.screenOf(v), `${ev.dmg}`);
      sfx('hurt'); view.shake(0.15);
      UI.log(`${e.name} hits ${v.name} for ${ev.dmg}${ev.poisoned ? ' and poisons them' : ''}.`);
      if (!G.alive(v)) { sfx('death'); UI.log(`${v.name} falls!`); }
      await view.settle(); // the swing finishes and a slain unit finishes falling
    }
    refresh();
    if (checkOutcome()) return;
  }
  logTicks(G.startAllyPhase(s));
  UI.banner('ALLY PHASE');
  mode = 'idle';
  refresh();
}

// ---------- campaign flow ----------

async function campaign() {
  backdrop(false);
  for (;;) {
    localStorage.setItem(SAVE, JSON.stringify(c));
    s = G.createStage(c, c.stage);
    attacks = new Attacks();
    sel = null; aim = null; mode = 'busy';
    view.build(s.grid, s.units, G.STAGES[c.stage].seed, c.stage);
    setMood(c.stage);
    UI.$('hud').hidden = false;
    UI.$('log').innerHTML = '';
    refresh();
    const st = story.stages[c.stage];
    UI.banner(st.title);
    if (c.stalker) UI.log("Hel's hound has caught your scent: last quota was missed.");
    if (touch) UI.log('Tap a unit, then a tile to move; tap a foe to see the odds, again to strike. Drag to pan.');
    await sleep(1200);
    await talk(scene(st.intro, c), cue => { if (cue.startsWith('hel:')) void view.hel(cue.slice(4) as HelWant); });
    await view.hel('gone'); // she sinks before the first turn
    const result = new Promise<'win' | 'lose'>(r => (stageDone = r));
    UI.banner('ALLY PHASE');
    mode = 'idle';
    refresh();
    if ((await result) === 'lose') {
      await sleep(900);
      const e = story.endings.gameover;
      await UI.screen(`<h2>${e.title}</h2><p>${story.defeat}</p>`, [{ label: 'Rise again', value: '', sub: 'reload from stage start' }]);
      c = load() ?? G.newCampaign();
      continue;
    }
    UI.banner('VICTORY');
    await sleep(1200);
    const r = G.endStage(c, s);
    const chosen = s.units.find(u => u.plumed && G.alive(u)); // fell in the battle: nothing left to say farewell to
    if (chosen) await farewell(chosen); // before the outro: there the band already speaks of the chosen as dead
    await talk(scene(st.outro, c, r.lost), cue => { if (cue === 'spear') view.spear(true); });
    const last = c.stage >= G.STAGES.length; // the Sin quota of the last battle changes nothing: its scene is the ending
    if (!last || G.ending(c.plumeUses) === 'gameover') await UI.screen(`<h2>${st.title} &mdash; cleared</h2><p>Sin offered to Hel: ${s.plumeFilled ? 'filled by the bead' : r.sin} / ${s.quota}
      ${r.met ? 'Hel is sated.' : 'Hel is not sated.'} ${c.stage >= G.STAGES.length ? '' : r.met ? 'A bone relic hardens thy band: +1 ATK, +3 HP to all.' : 'Her hound shall hunt thee in the next battle.'}</p>
      ${UI.fatesHtml(r.fates)}<small>Only a Bead costs lives: the fallen rise again for the next battle.</small>`, [{ label: 'Onward', value: '' }]);
    if (G.ending(c.plumeUses) === 'gameover') {
      const e = story.endings.gameover;
      await UI.screen(`<h2>${e.title}</h2><p>Four souls given; Hel claims the fifth.\n${e.text}</p>`, [{ label: 'Rise again', value: '' }]);
      c = load() ?? G.newCampaign();
      continue;
    }
    const omen = scene(st.omen ?? [], c);
    if (omen.length) await UI.screen(`<div class="omen">${UI.face('Gondul')}</div><h2>Omen</h2>${omen.map(l => `<p>${l.text}</p>`).join('')}`, [{ label: 'Onward', value: '' }]);
    if (c.stage === 1 && !c.faction) {
      const ch = story.choice;
      const f = (await UI.screen(`<h2>The Crossroads</h2><p>${ch.prompt}</p>`, ch.options.map(o => ({ label: o.label, value: o.id, sub: o.desc })))) as 'a' | 'b';
      G.chooseFaction(c, f);
      await UI.dialogue(scene(ch.recruit, c));
    }
    if (last) {
      localStorage.removeItem(SAVE);
      const e = story.endings[G.ending(c.plumeUses)];
      await finale();
      UI.$('hud').hidden = true;
      await UI.screen(`<h1>${e.title}</h1><p>${fill(e.text, c)}</p><small>Beads of sin spent: ${c.plumeUses}.</small>`, [{ label: 'Return to title', value: '' }]);
      history.replaceState(null, '', location.pathname + location.search); // a dev hash (#stage=3) would send the reload straight back into a stage, past the title's options
      location.reload();
      return;
    }
  }
}

/** The training grounds: a scripted fight on its own map with a throwaway band (the real campaign and save are never touched). */
async function training() {
  backdrop(false);
  const real = c;
  c = G.newCampaign();
  trainSkipped = false;
  for (;;) {
    s = G.createTraining();
    attacks = new Attacks();
    train = new Training(s);
    sel = null; aim = null; hovered = null; mode = 'busy';
    view.build(s.grid, s.units, G.TRAINING_SEED, 0, YARD);
    setMood(0);
    UI.$('hud').hidden = false;
    UI.$('log').innerHTML = '';
    refresh();
    UI.banner('TRAINING GROUNDS');
    await sleep(1200);
    await UI.dialogue([
      { who: '', text: 'Before the real war, a quiet yard. Four sparring partners, three weak foes, and every rule you will need.' },
      { who: '', text: 'Follow the lesson strip. It waits for you: nothing here is timed except the battle phase, and nobody is lost for good.' },
    ]);
    const result = new Promise<'win' | 'lose'>(r => (stageDone = r));
    UI.banner('ALLY PHASE');
    mode = 'idle';
    refresh();
    const r = await result;
    if (r === 'lose') {
      await sleep(900);
      await UI.screen('<h2>The yard is lost</h2><p>Aldric or the whole band fell. No harm done: nothing here counts.</p>', [{ label: 'Try again', value: '' }]);
      continue;
    }
    break;
  }
  train = null;
  UI.coach(null);
  if (!trainSkipped) {
    UI.banner('TRAINING COMPLETE');
    await sleep(1200);
    await UI.screen(`<h2>Training complete</h2><p>You know the whole loop: look, move, strike together, heal, poison, crush, and the price of the bead.</p>
      <small>The war begins now. Replay this from the title screen any time.</small>`, [{ label: 'Begin the war', value: '' }]);
  }
  markTrainingDone(localStorage);
  UI.$('hud').hidden = true;
  c = real;
}

/** Dev-only jump: #stage=3&plume=2&faction=b starts that stage with that many plume uses (relics assumed earned).
 *  The first `plume` companions are gone; &fallen=hild,svala names them instead. */
function devCampaign(): G.Campaign | null {
  if (!import.meta.env.DEV || !location.hash) return null;
  const q = new URLSearchParams(location.hash.slice(1)), n = Math.min(3, Math.max(1, Number(q.get('stage') ?? 1))) - 1;
  const d = G.newCampaign();
  if (n > 0) G.chooseFaction(d, q.get('faction') === 'b' ? 'b' : 'a');
  const mates = d.roster.filter(r => !r.hero).map(r => r.id), plume = Number(q.get('plume') ?? 0);
  const gone = q.get('fallen')?.split(',').filter(id => mates.includes(id));
  Object.assign(d, { stage: n, relics: n, plumeUses: gone?.length ?? plume, roster: d.roster.filter(r => !(gone ?? mates.slice(0, plume)).includes(r.id)) });
  return d;
}

let turner = 0;
/** The title page and its scenery: the training yard, idling, a quarter turn every 9 s. Nothing of it is a stage: s stays empty, so no HUD, hover or refresh runs on it. */
function backdrop(on: boolean) {
  clearInterval(turner);
  UI.$('title').hidden = !on;
  s = undefined!; sel = null; // the yard just trained in is over
  if (!on) return view.home();
  const yard = G.createTraining();
  view.build(yard.grid, yard.units, G.TRAINING_SEED, 0, YARD);
  view.highlight(new Map(), null);
  view.hover(null);
  UI.$('title').classList.remove('dark');
  turner = window.setInterval(() => { if (!document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches) view.rotate(1); }, 9000);
}

async function title() {
  // the first tap / click / key starts sound (pointerup from a finger and touchend count as the gesture on mobile browsers)
  for (const ev of ['pointerup', 'touchend', 'keydown']) addEventListener(ev, initAudio, { capture: true });
  void painted.then(() => backdrop(true)); // sprite sheets are cached on first use, so the field waits for the stills
  await splash(`${touch ? 'Tap' : 'Click'} to begin`);
  initAudio(); // first user gesture: only now may sound start
  sfx('click');
  await painted;
  if (import.meta.env.DEV && location.hash === '#training') { c = G.newCampaign(); await training(); c = G.newCampaign(); return void campaign(); }
  const dev = devCampaign();
  if (dev) { c = dev; return void campaign(); }
  const saved = load();
  let choice: string;
  for (;;) {
    choice = await cord([
      ...(saved ? [{ label: 'Continue', value: 'cont', rune: 'road', sub: `Stage ${saved.stage + 1}`, spent: saved.plumeUses } as const] : []),
      { label: 'New game', value: 'new', rune: 'day' },
      { label: 'Training grounds', value: 'train', rune: 'war' },
    ], !touch);
    if (choice === 'train') { await training(); backdrop(true); continue; }
    if (choice === 'new' && !trainingDone(localStorage)) {
      const t = await cord([{ label: 'Begin training', value: 'train', rune: 'war', sub: 'recommended' }, { label: 'Skip', value: 'skip', rune: 'day', sub: 'I know how to play' }], !touch,
        '<div class="ask"><h2>New to the cold hall?</h2><p>The training grounds teach every combat rule in about ten minutes. Nothing there touches your saga.</p></div>');
      if (t === 'train') await training();
      markTrainingDone(localStorage); // asked once; the title's bead replays it
    }
    break;
  }
  c = choice === 'cont' && saved ? saved : G.newCampaign();
  void campaign();
}

if (import.meta.env.DEV) {
  // Dev console hooks for playtesting the flow: __dev.win() / __dev.lose() end the current stage.
  Object.assign(window, {
    __dev: {
      view,
      state: () => ({ c, s, mode }),
      screen: (id: string) => view.screenOf(byId(id)),
      sync: () => { view.sync(); refresh(); },
      win: () => { s.units.forEach(u => u.team === 'enemy' && (u.hp = 0)); view.sync(); checkOutcome(); },
      lose: () => { s.units.forEach(u => u.hero && (u.hp = 0)); checkOutcome(); },
      // __dev.crush('Ylva') plays that leader's own Soul Crush on the first living foe (40 damage), as if the gauge were full; the leader must be on the field.
      crush: async (name: string, dmg = 40) => {
        const leader = s.units.find(u => u.name === name && G.alive(u)), target = s.units.find(u => u.team === 'enemy' && G.alive(u)), cine = CRUSH_CINE[name];
        if (!leader || !target || !cine) return `no ${name} / foe / cinematic here`;
        view.prepareCrush(leader.id);
        const bp = new BattlePhase(s, target, leader);
        target.hp = Math.max(0, target.hp - dmg);
        UI.openBattle(bp, () => {}, () => {}); // loads the leader's angry bust for the eye strip, as a real battle phase does
        await soloCrush(bp, { unitId: leader.id, dmg, chain: 1, overkill: 0, crush: true }, cine);
        UI.closeBattle();
        view.sync(); refresh();
        return 'done';
      },
    },
  });
}

// ---------- input ----------

const cv = view.renderer.domElement;
const SHOW = '.cine, .crush, .mend'; // a cinematic or a mending is on: the pointer marks nothing
const hoverAt = (x: number, y: number) => {
  if (!s) return;
  mouse = { x, y };
  if (document.body.matches(SHOW)) return; // no gold tile wandering through the Plume's dark, none on the healing circle
  const i = view.pick(x, y);
  if (i === hovered) return UI.placeTip(x, y);
  hovered = i;
  view.hover(i);
  refresh();
};
/** Touch tap: show the tapped tile's unit (panel, tooltip, threat) like a hover; a tap that would act needs a second tap on the same tile. */
function tap(x: number, y: number) {
  const i = view.pick(x, y, true);
  if (i === null) return;
  const u = unitAt(i), confirm = mode === 'idle' && acts(u) && i === hovered;
  const head = u ? view.screenOf(u) : { x, y };
  mouse = head;
  hovered = i;
  view.hover(i);
  if (mode !== 'idle' || (acts(u) && !confirm)) { if (mode === 'idle') sfx('click'); return refresh(); }
  click(i);
}
// Pointer Events: mouse and pen hover + click as before; a finger taps (under 10 px of travel) or drags to pan; a second finger cancels the gesture.
const downs = new Map<number, { x: number; y: number; moved: boolean }>();
let pinchD = 0; // distance between two fingers at the last zoom step
const pinchDist = () => { const [a, b] = [...downs.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
addEventListener('pointerdown', e => { touch = e.pointerType === 'touch'; }, { capture: true });
cv.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  downs.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: downs.size > 0 });
  for (const d of downs.values()) if (downs.size > 1) d.moved = true;
  if (downs.size === 2) pinchD = pinchDist();
});
cv.addEventListener('pointermove', e => {
  if (e.pointerType !== 'touch') return hoverAt(e.clientX, e.clientY);
  const d = downs.get(e.pointerId);
  if (d && downs.size === 2) { // two fingers: a spread or pinch zooms one integer step about their midpoint, then the baseline resets
    d.x = e.clientX; d.y = e.clientY;
    const step = pinchStep(pinchDist() / (pinchD || 1)), [a, b] = [...downs.values()];
    if (step) { view.zoomBy(step, (a.x + b.x) / 2, (a.y + b.y) / 2); pinchD = pinchDist(); refresh(); }
    return;
  }
  if (!d || downs.size > 1) return;
  if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10) d.moved = true;
  if (d.moved) { view.panBy(e.clientX - d.x, e.clientY - d.y); d.x = e.clientX; d.y = e.clientY; placeActions(true); }
});
cv.addEventListener('pointerup', e => {
  const d = downs.get(e.pointerId);
  downs.delete(e.pointerId);
  if (!d || d.moved || !s) return;
  if (view.skipPlume() || document.body.matches(SHOW)) return;
  if (e.pointerType === 'touch') return tap(e.clientX, e.clientY);
  const i = view.pick(e.clientX, e.clientY);
  if (i !== null) click(i);
});
cv.addEventListener('pointercancel', e => downs.delete(e.pointerId));
UI.$('btnZoomIn').onclick = () => { view.zoomBy(1); refresh(); };
UI.$('btnZoomOut').onclick = () => { view.zoomBy(-1); refresh(); };
cv.addEventListener('pointerleave', e => { if (e.pointerType === 'touch') return; hovered = null; view.hover(null); if (s) refresh(); });
view.onViewChange = () => { turning = false; placeActions(); if (touch) { if (s) refresh(); } else hoverAt(mouse.x, mouse.y); }; // re-pick under the still cursor
cv.addEventListener('contextmenu', e => { e.preventDefault(); if (!touch) cancel(); }); // a finger's long press is not a right click
const mute = () => {
  const m = toggleMute();
  UI.log(m ? 'Sound muted.' : 'Sound on.');
  UI.$('btnMute').querySelector('span')!.textContent = m ? 'Sound' : 'Mute';
  UI.$('btnMute').setAttribute('aria-pressed', `${m}`);
};
UI.$('btnWait').onclick = wait;
UI.$('btnVenom').onclick = venom;
UI.$('btnPlume').onclick = () => void plume();
UI.$('btnEnd').onclick = () => void endTurn();
UI.$('btnCancel').onclick = cancel;
UI.$('btnRotL').onclick = () => rotate(-1);
UI.$('btnRotR').onclick = () => rotate(1);
UI.$('btnMute').onclick = mute;
addEventListener('keydown', e => {
  if (e.code === 'KeyM') return mute();
  if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && view.skipPlume()) return e.preventDefault();
  if (e.code === 'KeyQ') rotate(-1);
  if (e.code === 'KeyE') rotate(1);
  if (battleKeys) return battleKeys(e);
  if (mode !== 'idle') return;
  if (e.code === 'Escape') cancel();
  if (e.code === 'KeyW') wait();
  if (e.code === 'KeyV') venom();
  if (e.code === 'KeyB') void plume();
  if (e.code === 'Enter' && !e.repeat && !(e.target instanceof HTMLButtonElement)) void endTurn(); // Enter on a button reached with Tab presses that button
});
UI.$('hud').addEventListener('mousedown', e => e.preventDefault()); // a clicked button takes no focus, so Enter stays End Turn

if (import.meta.env.DEV && location.hash === '#gallery') void Promise.all([import('./render/gallery'), painted]).then(([m]) => m.gallery());
else void title();
