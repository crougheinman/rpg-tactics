// DOM overlay: HUD, unit panel, dialogue, screens, battle-phase panel, popups.
import { BattlePhase, DURATION } from '../core/battle';
import { ATTACK, Attacks, pipsFor } from '../core/combo';
import { CLASSES, ClassId, Fate, GAUGE_MAX, MAX_AP, Stage, Unit, hashStr, quotaMet, stageSin, statusTags } from '../core/game';
import { Sfx, sfx } from '../audio';
import { FEATHER, FEATHER_INK, paradise as paintParadise } from '../render/paradise';
import { portrait } from '../render/portrait';
import { Box, settle } from './anchor';

export const $ = (id: string) => document.getElementById(id)!;
const esc = (s: string) => s.replace(/[&<>]/g, c => `&#${c.charCodeAt(0)};`);

const CAST: Record<string, ClassId> = { Aldric: 'swordsman', Ylva: 'archer', Orm: 'mage', Hild: 'priest', Bersi: 'knight', Svala: 'mage', Gondul: 'knight' };
export const face = (name: string, cls?: ClassId, team?: Unit['team'], seed?: number, mood?: string) => portrait(name, cls ?? CAST[name], team, seed, mood);

const pips = (n: number, max: number) => Array.from({ length: max }, (_, i) => `<span class="pip${i < n ? ' on' : ''}"></span>`).join('');
const bar = (v: number, max: number, cls = '') => `<div class="bar ${cls}"><i style="transform:scaleX(${Math.max(0, Math.min(1, v / max))})"></i></div>`;

export function hud(s: Stage, plumeUses: number) {
  const sin = stageSin(s), met = quotaMet(s), full = s.gauge >= GAUGE_MAX;
  const meter = (label: string, value: string, b: string, gold: boolean) => `<div class="meter"><div><span>${label}</span><span class="${gold ? 'met' : ''}">${value}</span></div>${b}</div>`;
  $('top').classList.toggle('foe', s.phase !== 'ally');
  $('phase').innerHTML = `<small>Round ${s.round}</small><b>${s.phase === 'ally' ? 'ALLY' : 'ENEMY'}<span class="long"> PHASE</span></b>`;
  $('sin').innerHTML = `${meter('Sin', `${s.plumeFilled ? 'Bead' : `${sin} / <span class="long">quota </span>${s.quota}`}${met ? ' &#10003;' : ''}`, bar(s.plumeFilled ? s.quota : sin, s.quota, met ? 'met' : ''), met)}
    ${meter('<span class="long">Soul </span>Crush', full ? 'Ready' : `${Math.round(s.gauge)}<span class="long"> / ${GAUGE_MAX}</span>`, bar(s.gauge, GAUGE_MAX, full ? 'met' : 'crush'), full)}
    <div class="uses${s.plumeUsed ? ' spent' : ''}" title="Hel's beads spent ${plumeUses} time(s) in total${s.plumeUsed ? ', spent this stage' : ''}"><small>Beads</small>${plumeUses}&times;<span class="long"> spent</span></div>`;
}

const badges = (u: Unit) => statusTags(u).map(t => `<span class="badge ${t.slice(0, 3).toLowerCase()}">${t}</span>`).join('');

/** The HUD parts on screen now, as boxes (hidden ones and `display: contents` wrappers have no size). */
const boxes = (...ids: string[]): Box[] => ids.map(id => $(id).getBoundingClientRect()).filter(r => r.width).map(r => ({ x: r.x, y: r.y, w: r.width, h: r.height }));
const screenBox = (m: number): Box => ({ x: m, y: m, w: innerWidth - 2 * m, h: innerHeight - 2 * m });

/** Small tooltip that follows the cursor (moved with transform, not layout props), clear of the HUD. finger: (x, y) is the tapped unit's head,
 *  so clear the finger too: sit over its head, or below its feet. */
export function tip(html: string | null, x = 0, y = 0, finger = false) {
  const t = $('tip');
  t.hidden = !html;
  if (!html) return;
  t.innerHTML = html;
  placeTip(x, y, finger);
}
export const placeTip = (x: number, y: number, finger = false) => {
  const t = $('tip'), w = t.offsetWidth, h = t.offsetHeight, L = x - 16 - w, R = x + 16;
  const spots = finger ? [[x - w / 2, y - h - 12], [x - w / 2, y + 44], [x - 24, y + 44], [x + 28, y - 8], [x - 28 - w, y - 8]] : [[R, y + 16], [L, y + 16], [R, y - 16 - h], [L, y - 16 - h]];
  const p = settle(spots, w, h, screenBox(8), boxes('top', 'tools', 'coach', 'log', 'sheet', 'panel', 'actions', 'btnEnd'), finger ? [{ x: x - 16, y, w: 32, h: 40 }] : []);
  t.style.transform = `translate(${p.x}px, ${p.y}px)`;
};

let spot = 0; // side of the unit the action stack stands on: left, right, above, below
/** Desktop: stand the action stack beside the selected unit, clear of the HUD and, as far as possible, of `others` (units) and `tiles` (the marked ones):
 *  the points above a head standing there. k = CSS px per sprite pixel. keep: stay on the same side (while the camera turns). */
export function placeActions(head: { x: number; y: number }, others: { x: number; y: number }[], tiles: { x: number; y: number }[], k: number, keep = false) {
  const a = $('actions'), w = a.offsetWidth, h = a.offsetHeight, mid = head.y + 14 * k - h / 2;
  const spots = [[head.x - 18 * k - w, mid], [head.x + 18 * k, mid], [head.x - w / 2, head.y - 12 * k - h], [head.x - w / 2, head.y + 32 * k]];
  const order = keep ? [spot] : head.x < innerWidth / 2 ? [0, 1, 2, 3] : [1, 0, 2, 3];
  const p = settle(order.map(i => spots[i]), w, h, screenBox(16), boxes('top', 'coach', 'panel', 'log', 'help', 'btnEnd'), [...[head, ...others].map(u => ({ x: u.x - 10 * k, y: u.y, w: 20 * k, h: 28 * k })), ...tiles.map(t => ({ x: t.x - 10 * k, y: t.y + 22 * k, w: 20 * k, h: 12 * k }))]);
  spot = order[p.i];
  a.style.setProperty('--x', `${p.x}px`);
  a.style.setProperty('--y', `${p.y}px`);
}

export const tipHtml = (u: Unit, height: number, preview?: string) =>
  `<b style="color:${u.team === 'ally' ? 'var(--gold)' : '#e07a6a'}">${esc(u.name)}</b> <small>${CLASSES[u.cls].name === u.name ? '' : `${CLASSES[u.cls].name} &middot; `}height ${height}</small>
   <br/>HP ${u.hp}/${u.maxHp} ${badges(u)}${preview ? `<div class="pv">${preview}</div>` : ''}`;

const FATE: Record<Fate, string> = {
  standing: '<span style="color:#9fe07a">Unharmed</span> &mdash; never fell this battle',
  fallen: '<span style="color:var(--gold)">Fallen, recovered</span> &mdash; knocked out; rejoins next stage',
  plume: '<span style="color:#e06cff">Bead-sacrificed</span> &mdash; given to Hel; gone forever',
};
export const fatesHtml = (fates: { name: string; fate: Fate }[]) =>
  `<table class="fates">${fates.map(f => `<tr><td>${esc(f.name)}</td><td>${FATE[f.fate]}</td></tr>`).join('')}</table>`;

export function unitPanel(u: Unit | null) {
  $('panel').hidden = !u;
  if (!u) return;
  $('panel').classList.toggle('foe', u.team === 'enemy');
  const c = CLASSES[u.cls];
  ($('panel').querySelector('.portrait') as HTMLElement).innerHTML = face(u.name, u.cls, u.team, hashStr(u.id + u.name)); // same seed as the unit's sprite
  ($('panel').querySelector('.info') as HTMLElement).innerHTML = `<div class="nm"><b>${esc(u.name)}</b> <small>${c.name === u.name ? '' : c.name}${u.acted ? ' &middot; <i>spent</i>' : ''}</small></div>
    <div class="hpr">HP ${u.hp}/${u.maxHp}${bar(u.hp, u.maxHp, 'hp')}</div>
    <div class="ap">${u.team === 'ally' ? `AP &nbsp;${pips(u.ap, MAX_AP)}` : `Sin ${u.sin}/100`}${badges(u)}</div>
    <div class="st">${([['ATK', u.atk], ['DEF', u.def], ['MOV', c.move], ['RNG', c.range]] as const).map(([k, v]) => `<span>${k} <b>${v}</b></span>`).join('')}</div>
    ${u.plumed ? '<div class="note">Bead-bound: immune, doomed</div>' : ''}`;
}

export function log(msg: string) {
  const l = $('log');
  l.insertAdjacentHTML('afterbegin', `<div>${esc(msg)}</div>`);
  while (l.children.length > 7) l.lastChild!.remove();
}

/** The training lesson strip; null hides it. */
export function coach(text: string | null, step = '', onNext?: () => void, onSkip?: () => void) {
  const c = $('coach');
  c.hidden = !text;
  if (!text) return;
  (c.querySelector('.t') as HTMLElement).textContent = text;
  (c.querySelector('.n') as HTMLElement).textContent = `Lesson ${step}`;
  ($('coachNext') as HTMLButtonElement).onclick = () => onNext?.();
  ($('coachSkip') as HTMLButtonElement).onclick = () => onSkip?.();
}

export function banner(text: string) {
  const b = $('banner');
  b.textContent = text;
  b.classList.remove('show');
  void b.offsetWidth;
  b.classList.add('show');
}

export function float(p: { x: number; y: number }, text: string, cls = '', ms = 1000) { // ms: how long its CSS animation runs (1 s: 30 frames at 30 fps)
  const d = document.createElement('div');
  d.className = `float ${cls}`;
  d.textContent = text;
  d.style.left = `${p.x + (Math.random() - 0.5) * 30}px`;
  d.style.top = `${p.y}px`;
  $('floats').appendChild(d);
  setTimeout(() => d.remove(), ms);
}
/** Every number on screen goes at once (a camera cut). */
export const clearFloats = () => $('floats').replaceChildren();

// ---------- Soul Crush ----------

/** The leader's bust (loaded by openBattle) slides into the bottom corner on that side, or out again; 'none' drops it. */
export function cutin(show: 'L' | 'R' | 'out' | 'none') {
  const L = $('spkL'), R = $('spkR');
  if (show === 'R') R.append(...L.childNodes); // that slot mirrors its bust: it always looks at the target
  for (const [side, el] of [['L', L], ['R', R]] as const) {
    if (show === side) { el.hidden = false; el.classList.add('cutin'); }
    if (show === 'out') el.classList.add('out');
    if (show === 'none') { el.hidden = true; el.classList.remove('cutin', 'out'); if (el === R) L.append(...R.childNodes); }
  }
}

/** A leader's own cinematic: a band across the leader's angry eyes (its bust is loaded by openBattle) shoots in from the left, or out to the right; 'none' drops it. */
export function eyes(show: 'in' | 'out' | 'none') {
  const e = $('eyes');
  if (show === 'in') e.hidden = false;
  e.classList.toggle('out', show === 'out');
  if (show === 'none') e.hidden = true;
}
/** What the leader shouts in it, across the lower third; null: nothing. */
export function caption(text: string | null) {
  const c = $('cap');
  c.hidden = true;
  c.textContent = text;
  void c.offsetWidth; // each line comes in anew
  c.hidden = !text;
}

/** The Soul Crush's damage stack, over the target's head (y), or under its feet where the banner leaves no room: each ally's share pops in 3 frames after the one before (CSS), then the total, counted up by the caller, and the sin.
 *  now: all of it at once. */
type Stand = { x: number; y: number; feet: number };
export function tally(head: Stand, parts: { name: string; dmg: number }[], sin: number, now: boolean) {
  const d = document.createElement('div'), n = parts.length;
  d.className = `tally${now ? ' now' : ''}`;
  d.innerHTML = `${n > 1 ? parts.map((p, i) => `<span style="--i:${i}">${esc(p.name)} <b>${p.dmg}</b></span>`).join('') : ''}<strong></strong>${sin ? `<em style="--i:${n + 5}">+${sin} sin</em>` : ''}`;
  $('floats').append(d);
  const at = (p: Stand) => {
    const w = d.offsetWidth / 2 + 8, y = p.y - 4 - d.offsetHeight, top = $('top').getBoundingClientRect().bottom + 6; // the HUD comes back while it stands
    d.style.transform = `translate(${Math.round(Math.max(w, Math.min(innerWidth - w, p.x)))}px, ${Math.round(y < top ? p.feet : y)}px) translateX(-50%)`;
  };
  const total = (v: number) => { d.querySelector('strong')!.textContent = v ? `${v}` : ''; };
  at(head);
  return { at, total, show: () => d.classList.add('now'), end: () => { d.classList.add('go'); setTimeout(() => d.remove(), 900); } };
}

/** The Soul Crush meter of the banner runs empty in 12 steps; the next hud() draws the numbers. */
export const drainGauge = () => { const i = $('sin').querySelector<HTMLElement>('.meter:nth-child(2) .bar > i')!; Object.assign(i.style, { transition: 'transform .5s steps(12)', transform: 'scaleX(0)' }); };
/** Middle of the Sin bar: where the souls of an overkill fly. */
export const sinAt = () => { const r = $('sin').querySelector('.bar')!.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };

/** Wait for click / tap (on the box or the dimmed screen around it) / Space / Enter. */
const advance = () => new Promise<void>(res => {
  const done = (e: Event) => {
    if (e instanceof KeyboardEvent && !['Space', 'Enter'].includes(e.code)) return;
    removeEventListener('keydown', done); $('dialogue').removeEventListener('click', done); $('dim').removeEventListener('click', done);
    res();
  };
  setTimeout(() => { addEventListener('keydown', done); $('dialogue').addEventListener('click', done); $('dim').addEventListener('click', done); }, 150);
});

/** While talking, body.talking hides the HUD/battle/popups and dims the map (CSS) so only the dialogue box stays lit. */
export async function dialogue(lines: { who: string; text: string; mood?: string; sfx?: Sfx; cue?: string }[], onCue?: (cue: string) => void) {
  const d = $('dialogue'), spk = { L: $('spkL'), R: $('spkR') }, sides = ['L', 'R'] as const;
  let last: 'L' | 'R' = 'R'; // the first speaker lands on the left
  d.hidden = false;
  document.body.classList.add('talking');
  for (const l of lines) {
    let side = sides.find(s => spk[s].dataset.who === l.who);
    if (l.who && !side) side = last === 'L' ? 'R' : 'L'; // a new voice answers from the opposite side
    if (side && l.who) { // (re)draw only when the face changes: same speaker, same mood keeps the image
      const key = `${l.who}|${l.mood ?? ''}`;
      if (spk[side].dataset.face !== key) { spk[side].dataset.who = l.who; spk[side].dataset.face = key; spk[side].innerHTML = face(l.who, undefined, undefined, undefined, l.mood); }
    }
    if (side) last = side;
    for (const s of sides) { spk[s].hidden = !l.who || !spk[s].dataset.who; spk[s].classList.toggle('on', s === side); }
    if (l.sfx) sfx(l.sfx); // e.g. Hel's laugh as her line appears
    if (l.cue) onCue?.(l.cue);
    (d.querySelector('.name') as HTMLElement).textContent = l.who;
    (d.querySelector('.text') as HTMLElement).innerHTML = l.who ? esc(l.text) : `<i>${esc(l.text)}</i>`;
    await advance();
  }
  d.hidden = spk.L.hidden = spk.R.hidden = true;
  for (const s of sides) { delete spk[s].dataset.who; delete spk[s].dataset.face; spk[s].innerHTML = ''; }
  document.body.classList.remove('talking');
}

const PIXEL = 3; // CSS px per pixel of the paradise painting, about the size of a sprite pixel on a desktop
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
/** Fades the white paradise in over the field, or out again (1 s); body.paradise also turns the dialogue to parchment. Feathers and motes drift through it. */
export async function paradise(on: boolean) {
  const p = $('paradise');
  if (on) {
    const w = Math.ceil(innerWidth / PIXEL), h = Math.ceil(innerHeight / PIXEL), sky = canvas(w, h), f = canvas(FEATHER[0].length, FEATHER.length), g = f.getContext('2d')!;
    sky.getContext('2d')!.putImageData(new ImageData(paintParadise(w, h), w, h), 0, 0);
    FEATHER.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = FEATHER_INK[ch]; g.fillRect(x, y, 1, 1); } }));
    const url = f.toDataURL();
    p.replaceChildren(sky);
    // negative delays: they are already under way when the light comes up. every fourth is a feather, the rest are motes of light
    p.insertAdjacentHTML('beforeend', Array.from({ length: 28 }, (_, i) => `<i class="${i % 4 ? 'mote' : i % 8 ? 'feather left' : 'feather'}" style="left:${(i * 61.8 + 7) % 100}%;animation-delay:${-(i * 3.7) % 14}s${i % 4 ? '' : `;background-image:url(${url})`}"></i>`).join(''));
    p.hidden = false;
    void p.offsetWidth; // the fade starts from the transparent state
  }
  document.body.classList.toggle('paradise', on);
  await new Promise(r => setTimeout(r, 1000));
  if (!on) { p.hidden = true; p.replaceChildren(); }
}

/** The white of a change of place: the paradise fades in over the field (1 s), `text` comes up in its middle, `between` runs while nothing else shows (the next place is built), and after `hold` ms
 *  it all fades out again (1 s; `fading` runs as it starts). A tap / click / Space / Enter after the first 1.5 s of the words ends the wait early. */
export async function meanwhile(text: string, between: () => void, fading: () => void, hold = 5500) {
  const m = $('meanwhile');
  m.textContent = text;
  await paradise(true);
  between();
  m.classList.add('show');
  await new Promise<void>(res => {
    const end = (e?: Event) => { if (e instanceof KeyboardEvent && (e.repeat || !['Space', 'Enter'].includes(e.code))) return; clearTimeout(t); clearTimeout(arm); removeEventListener('keydown', end); removeEventListener('click', end); res(); };
    const t = setTimeout(end, hold), arm = setTimeout(() => { addEventListener('keydown', end); addEventListener('click', end); }, 1500);
  });
  m.classList.remove('show');
  fading();
  await paradise(false);
}

/** The death banner: 2 s of black with "<NAME> HAS DIED". covered runs once while nothing of the field shows. A tap / click / Space / Enter ends it early. */
export function died(name: string, covered: () => void) {
  const d = $('death');
  (d.querySelector('b') as HTMLElement).textContent = `${name} has died`.toUpperCase();
  d.hidden = false;
  return new Promise<void>(res => {
    let over = false;
    const end = (e?: Event) => {
      if (over || (e instanceof KeyboardEvent && (e.repeat || !['Space', 'Enter'].includes(e.code)))) return;
      over = true;
      timers.forEach(clearTimeout);
      removeEventListener('keydown', end); d.removeEventListener('click', end);
      covered(); // again if it already ran: harmless
      d.hidden = true;
      res();
    };
    const timers = [setTimeout(() => { addEventListener('keydown', end); d.addEventListener('click', end); }, 300), // not the tap that skipped the runes
      setTimeout(covered, 1000), setTimeout(end, 2000)];
  });
}

/** Full-screen card with buttons; resolves with the chosen value. */
export function screen(html: string, buttons: { label: string; value: string; sub?: string }[]) {
  const s = $('screen');
  s.hidden = false;
  s.innerHTML = `<div class="inner">${html}<div class="btns"></div></div>`;
  return new Promise<string>(res => {
    for (const b of buttons) {
      const el = document.createElement('button');
      el.innerHTML = `${esc(b.label)}${b.sub ? `<small>${esc(b.sub)}</small>` : ''}`;
      el.onclick = () => { s.hidden = true; res(b.value); };
      s.querySelector('.btns')!.appendChild(el);
    }
  });
}

// ---------- battle phase panel ----------

export function openBattle(bp: BattlePhase, onPress: (id: string) => void, onCrush: () => void) {
  const b = $('battle'), l = bp.leader;
  $('spkL').innerHTML = face(l.name, l.cls, l.team, hashStr(l.id + l.name), 'angry'); // hidden, so it is loaded when a Soul Crush needs it
  $('eyes').innerHTML = face(l.name, l.cls, l.team, hashStr(l.id + l.name), 'angry');
  b.hidden = false;
  b.innerHTML = `<div><b id="bTarget"></b></div><div class="bar timer"><i id="bTime"></i></div>
    <div class="chain" id="bChain"></div><div>Soul Crush ${bar(bp.gauge, GAUGE_MAX, 'crush')}</div>
    <div class="units">${bp.allies.map((a, i) => `<button class="ub" data-id="${a.id}"><kbd>${i + 1}</kbd> ${esc(a.name)}<br/><span></span>${ATTACK[a.id] ? '<i class="cool"></i>' : ''}</button>`).join('')}</div>
    <button id="crush" disabled>SOUL CRUSH<span class="key"> (Space)</span></button>`;
  b.querySelectorAll<HTMLButtonElement>('.ub').forEach(el => press(el, () => onPress(el.dataset.id!)));
  press($('crush') as HTMLButtonElement, onCrush);
}

/** Timed buttons: a finger or pen fires on touch-down (no wait for the lift); the click that follows it is swallowed. A mouse still fires on click. */
function press(el: HTMLButtonElement, fn: () => void) {
  let fired = false; // by the touch-down whose click is still to come, however long the finger rests
  el.onpointerdown = e => { fired = e.pointerType !== 'mouse' && !el.disabled; if (fired) fn(); };
  el.onclick = () => { if (!fired) fn(); fired = false; };
}

/** A combo as a strip of cells: gold = the move the next press plays, brown = those before it. */
const moves = (n = 1, next: number) => n < 2 ? '' : `<span class="moves" role="img" aria-label="Next: move ${next + 1} of ${n}">${Array.from({ length: n }, (_, i) => `<i class="${i < next ? 'done' : i === next ? 'next' : ''}"></i>`).join('')}</span>`;

/** owed: hp and sin already dealt by the rules whose blow has not landed on the field yet. */
export function renderBattle(bp: BattlePhase, t: number, attacks: Attacks, owed: { hp: number; sin: number }) {
  const tg = bp.target;
  $('bTarget').innerHTML = `${esc(tg.name)} &middot; HP ${tg.hp + owed.hp}/${tg.maxHp} &middot; <span style="color:#e06cff">Sin ${tg.sin - owed.sin}</span>`;
  $('bTime').style.transform = `scaleX(${Math.max(0, 1 - t / DURATION)})`;
  $('bChain').textContent = bp.chain > 1 ? `${bp.chain} CHAIN` : '';
  ($('battle').querySelector('.bar:not(.timer) > i') as HTMLElement).style.transform = `scaleX(${bp.gauge / GAUGE_MAX})`;
  $('battle').querySelectorAll<HTMLButtonElement>('.ub').forEach(el => {
    const a = bp.allies.find(u => u.id === el.dataset.id)!, wait = bp.pips[a.id] || ATTACK[a.id]?.hits ? attacks.wait(a.id, t) : 0, cool = el.querySelector<HTMLElement>('.cool');
    el.classList.toggle('out', !bp.canJoin(a));
    el.classList.toggle('locked', wait > 0);
    if (cool) cool.style.transform = `scaleX(${wait ? 1 - Math.ceil(wait * 15) / 15 : 0})`; // fills up again until the next press; a caster's, as long as the cast lasts
    el.disabled = !bp.pips[a.id] || wait > 0;
    el.querySelector('span')!.innerHTML = bp.canJoin(a) ? pips(bp.pips[a.id], pipsFor(a.id, CLASSES[a.cls].pips)) + moves(ATTACK[a.id]?.moves, attacks.next(a.id)) + `<small class="dmg">${bp.pips[a.id] ? `${bp.forecast(a, t)} dmg` : '&nbsp;'}</small>` : '<small>out of reach</small>';
  });
  const c = $('crush') as HTMLButtonElement;
  c.disabled = !bp.crushReady;
  c.classList.toggle('ready', bp.crushReady);
}

export const closeBattle = () => { $('battle').hidden = true; $('spkL').innerHTML = $('eyes').innerHTML = ''; };
