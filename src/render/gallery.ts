// Dev-only art review page (open /#gallery): every class sprite and every portrait at in-game, 1x and 2x sizes.
import { CLASSES, ClassId, hashStr } from '../core/game';
import { Team, unitSprite } from './art';
import { portrait } from './portrait';

const NAMED: [string, ClassId, Team][] = [['Wylfred', 'swordsman', 'ally'], ['Ylva', 'archer', 'ally'], ['Orm', 'mage', 'ally'], ['Hild', 'priest', 'ally'],
  ['Bersi', 'knight', 'ally'], ['Svala', 'mage', 'ally'], ['Bersi', 'knight', 'enemy'], ['Svala', 'mage', 'enemy']];

export function gallery() {
  const fig = (inner: string, label: string) => `<figure style="display:inline-block;margin:6px;text-align:center;vertical-align:bottom">${inner}<figcaption style="font-size:11px;color:#a8987c">${label}</figcaption></figure>`;
  const img = (c: HTMLCanvasElement, sc: number) => `<img src="${c.toDataURL()}" width="${c.width * sc}" height="${c.height * sc}" style="background:#6a5a44">`;
  const sprite = (name: string, cls: ClassId, team: Team, seed: number, sizes: number[]) =>
    fig(sizes.map(sc => img(unitSprite(cls, seed, team, name), sc)).join(' '), `${name || CLASSES[cls].name} ${team === 'enemy' ? '(foe)' : ''}`);
  const face = (name: string, cls: ClassId, team: Team, seed?: number) =>
    fig([72, 110, 220].map(px => `<div style="display:inline-block;width:${px}px;height:${px}px;border:1px solid #6a5438;margin:2px">${portrait(name, cls, team, seed)}</div>`).join(''), name || CLASSES[cls].name);
  const classes = Object.keys(CLASSES) as ClassId[], h = (t: string) => `<h2 style="color:#d8b25a;font-weight:normal">${t}</h2>`;
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;overflow:auto;z-index:50;padding:16px;background:#2a2119;user-select:text';
  el.innerHTML = h('Named cast: in-game size / 1x canvas') + NAMED.map(([n, c, t]) => sprite(n, c, t, hashStr(n), [0.5, 1])).join('')
    + h('Classes: ally / foe, three seeds each, in-game size') + (['ally', 'enemy'] as Team[]).map(t => `<div>${classes.map(c => [1, 2, 3].map(i => sprite('', c, t, hashStr(`e${i}${c}`), [0.5])).join('')).join('')}</div>`).join('')
    + h('Classes at 2x') + classes.map(c => sprite('', c, c === 'brute' || c === 'skirmisher' || c === 'warlock' || c === 'stalker' ? 'enemy' : 'ally', hashStr(`e1${c}`), [2])).join('')
    + h('Portraits: panel 72 / dialogue 110 / 2x') + [['Hel', 'swordsman', 'enemy'] as [string, ClassId, Team], ...NAMED].map(([n, c, t]) => face(n, c, t)).join('')
    + classes.map(c => [1, 2].map(i => face(CLASSES[c].name, c, c === 'brute' || c === 'skirmisher' || c === 'warlock' || c === 'stalker' ? 'enemy' : 'ally', hashStr(`e${i}${c}`))).join('')).join('');
  document.body.appendChild(el);
}
