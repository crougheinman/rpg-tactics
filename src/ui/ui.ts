// DOM overlay: HUD, unit panel, dialogue, screens, battle-phase panel, popups.
import { BattlePhase, DURATION } from '../core/battle';
import { CLASSES, ClassId, Fate, GAUGE_MAX, MAX_AP, Stage, Unit, hashStr, quotaMet, stageSin, statusTags } from '../core/game';
import { Sfx, sfx } from '../audio';
import { FEATHER, FEATHER_INK, paradise as paintParadise } from '../render/paradise';
import { portrait } from '../render/portrait';

export const $ = (id: string) => document.getElementById(id)!;
const esc = (s: string) => s.replace(/[&<>]/g, c => `&#${c.charCodeAt(0)};`);

const CAST: Record<string, ClassId> = { Wylfred: 'swordsman', Ylva: 'archer', Orm: 'mage', Hild: 'priest', Bersi: 'knight', Svala: 'mage', Gondul: 'knight' };
export const face = (name: string, cls?: ClassId, team?: Unit['team'], seed?: number, mood?: string) => portrait(name, cls ?? CAST[name], team, seed, mood);

const pips = (n: number, max: number) => Array.from({ length: max }, (_, i) => `<span class="pip${i < n ? ' on' : ''}"></span>`).join('');
const bar = (v: number, max: number, cls = '') => `<div class="bar ${cls}"><i style="transform:scaleX(${Math.max(0, Math.min(1, v / max))})"></i></div>`;

export function hud(s: Stage, plumeUses: number) {
  $('phase').innerHTML = `<b>${s.phase === 'ally' ? 'ALLY PHASE' : 'ENEMY PHASE'}</b> &middot; Round ${s.round}`;
  const sin = stageSin(s), met = quotaMet(s);
  $('sin').innerHTML = `Sin ${s.plumeFilled ? '(Plume)' : sin} / quota ${s.quota} ${met ? '&#10003;' : ''}${bar(s.plumeFilled ? s.quota : sin, s.quota, met ? 'met' : '')}
    Soul Crush ${Math.round(s.gauge)} / ${GAUGE_MAX}${bar(s.gauge, GAUGE_MAX, s.gauge >= GAUGE_MAX ? 'met' : 'crush')}
    <small style="color:var(--dim)">Hel's plume used ${plumeUses}&times; in total${s.plumeUsed ? ' &middot; spent this stage' : ''}</small>`;
}

const badges = (u: Unit) => statusTags(u).map(t => `<span class="badge ${t.slice(0, 3).toLowerCase()}">${t}</span>`).join('');

/** Small tooltip that follows the cursor (moved with transform, not layout props). finger: (x, y) is the tapped unit's head, so clear the
 *  finger: sit below its feet, or over its head near the bottom edge. */
export function tip(html: string | null, x = 0, y = 0, finger = false) {
  const t = $('tip');
  t.hidden = !html;
  if (!html) return;
  t.innerHTML = html;
  placeTip(x, y, finger);
}
export const placeTip = (x: number, y: number, finger = false) => {
  const t = $('tip'), h = finger ? t.offsetHeight : 0, below = y + 44;
  const top = !finger ? Math.min(y + 16, innerHeight - 130) : below + h <= innerHeight - 8 ? below : Math.max(8, y - h - 12);
  t.style.transform = `translate(${Math.max(4, Math.min(x + 16, innerWidth - 250))}px, ${top}px)`;
};

export const tipHtml = (u: Unit, height: number, preview?: string) =>
  `<b style="color:${u.team === 'ally' ? 'var(--gold)' : '#e07a6a'}">${esc(u.name)}</b> <small>${CLASSES[u.cls].name === u.name ? '' : `${CLASSES[u.cls].name} &middot; `}height ${height}</small>
   <br/>HP ${u.hp}/${u.maxHp} ${badges(u)}${preview ? `<div class="pv">${preview}</div>` : ''}`;

const FATE: Record<Fate, string> = {
  standing: '<span style="color:#9fe07a">Unharmed</span> &mdash; never fell this battle',
  fallen: '<span style="color:var(--gold)">Fallen, recovered</span> &mdash; knocked out; rejoins next stage',
  plume: '<span style="color:#e06cff">Plume-sacrificed</span> &mdash; given to Hel; gone forever',
};
export const fatesHtml = (fates: { name: string; fate: Fate }[]) =>
  `<table class="fates">${fates.map(f => `<tr><td>${esc(f.name)}</td><td>${FATE[f.fate]}</td></tr>`).join('')}</table>`;

export function unitPanel(u: Unit | null) {
  $('panel').hidden = !u;
  if (!u) return;
  const c = CLASSES[u.cls];
  ($('panel').querySelector('.portrait') as HTMLElement).innerHTML = face(u.name, u.cls, u.team, hashStr(u.id + u.name)); // same seed as the unit's sprite
  ($('panel').querySelector('.info') as HTMLElement).innerHTML = `<b style="color:${u.team === 'ally' ? 'var(--gold)' : '#d06a5a'}">${esc(u.name)}</b>${c.name === u.name ? '' : ` &middot; ${c.name}`}
    <br/>HP ${u.hp}/${u.maxHp}${bar(u.hp, u.maxHp, 'hp')}
    ${u.team === 'ally' ? `AP ${pips(u.ap, MAX_AP)}<br/>` : `Sin ${u.sin}/100<br/>`}
    ATK ${u.atk} DEF ${u.def} MOV ${c.move} RNG ${c.range} ${badges(u)}
    ${u.plumed ? '<br/><span style="color:#e06cff">Plume-bound: immune, doomed</span>' : u.acted ? '<br/><i>spent</i>' : ''}`;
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

export function flash(color: string) {
  const f = $('flash');
  f.style.background = color;
  f.classList.remove('go');
  void f.offsetWidth;
  f.classList.add('go');
}

export function float(p: { x: number; y: number }, text: string, cls = '') {
  const d = document.createElement('div');
  d.className = `float ${cls}`;
  d.textContent = text;
  d.style.left = `${p.x + (Math.random() - 0.5) * 30}px`;
  d.style.top = `${p.y}px`;
  $('floats').appendChild(d);
  setTimeout(() => d.remove(), 1000); // the float animation is 30 frames at 30 fps
}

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
  const b = $('battle');
  b.hidden = false;
  b.innerHTML = `<div><b id="bTarget"></b></div><div class="bar timer"><i id="bTime"></i></div>
    <div class="chain" id="bChain"></div><div>Soul Crush ${bar(bp.gauge, GAUGE_MAX, 'crush')}</div>
    <div class="units">${bp.allies.map((a, i) => `<button class="ub" data-id="${a.id}"><kbd>${i + 1}</kbd> ${esc(a.name)}<br/><span></span></button>`).join('')}</div>
    <button id="crush" disabled>SOUL CRUSH<span class="key"> (Space)</span></button>`;
  b.querySelectorAll<HTMLButtonElement>('.ub').forEach(el => press(el, () => onPress(el.dataset.id!)));
  press($('crush') as HTMLButtonElement, onCrush);
}

/** Timed buttons: a finger or pen fires on touch-down (no wait for the lift); the click that follows it is swallowed. A mouse still fires on click. */
function press(el: HTMLButtonElement, fn: () => void) {
  let downAt = -1e9;
  el.onpointerdown = e => { if (e.pointerType !== 'mouse' && !el.disabled) { downAt = performance.now(); fn(); } };
  el.onclick = () => { if (performance.now() - downAt > 700) fn(); };
}

export function renderBattle(bp: BattlePhase, t: number) {
  const tg = bp.target;
  $('bTarget').innerHTML = `${esc(tg.name)} &middot; HP ${tg.hp}/${tg.maxHp} &middot; <span style="color:#e06cff">Sin ${tg.sin}</span>`;
  $('bTime').style.transform = `scaleX(${Math.max(0, 1 - t / DURATION)})`;
  $('bChain').textContent = bp.chain > 1 ? `${bp.chain} CHAIN` : '';
  ($('battle').querySelector('.bar:not(.timer) > i') as HTMLElement).style.transform = `scaleX(${bp.gauge / GAUGE_MAX})`;
  $('battle').querySelectorAll<HTMLButtonElement>('.ub').forEach(el => {
    const a = bp.allies.find(u => u.id === el.dataset.id)!;
    el.classList.toggle('out', !bp.canJoin(a));
    el.disabled = !bp.pips[a.id];
    el.querySelector('span')!.innerHTML = bp.canJoin(a) ? pips(bp.pips[a.id], CLASSES[a.cls].pips) : '<small>out of reach</small>';
  });
  const c = $('crush') as HTMLButtonElement;
  c.disabled = !bp.crushReady;
  c.classList.toggle('ready', bp.crushReady);
}

export const closeBattle = () => { $('battle').hidden = true; };
