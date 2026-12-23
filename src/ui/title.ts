// The title page: the game's name over the idling training yard, and the menu as beads on a cord. Markup and styles: #title in index.html.
import { $ } from './ui';

export interface Bead { label: string; value: string; rune: keyof typeof RUNES; sub?: string; spent?: number }

/** 5x7 pixel runes cut into the beads: raidho (the road goes on), dagaz (a new day), tiwaz (the warrior). */
const RUNES = {
  road: 'M0 0h1v7h-1zM1 0h2v1h-2zM3 1h1v2h-1zM1 3h2v1h-2zM2 4h1v1h-1zM3 5h1v2h-1z',
  day: 'M0 0h1v7h-1zM4 0h1v7h-1zM1 2h1v1h-1zM3 2h1v1h-1zM2 3h1v1h-1zM1 4h1v1h-1zM3 4h1v1h-1z',
  war: 'M2 0h1v7h-1zM1 1h1v1h-1zM3 1h1v1h-1zM0 2h1v1h-1zM4 2h1v1h-1z',
};
const CORD = 4; // four souls end the saga (G.ending), so a save shows four beads

/** Hel's cord of a saved campaign: true for each bead already spent. */
export const spentRow = (spent: number) => Array.from({ length: CORD }, (_, i) => i < spent);

/** The bead an arrow key moves to from bead i of n, round the end; null for any other key. */
export function nextBead(i: number, n: number, key: string) {
  const d = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 0;
  return d ? (i + d + n) % n : null;
}

/** The first screen: one click, tap or key anywhere (browsers allow sound only after a gesture). */
export function splash(text: string) {
  $('titleMenu').innerHTML = `<button id="begin"><span>${text}</span></button>`;
  draw();
  addEventListener('resize', () => { if (!$('title').hidden) draw(); }); // the splash runs once per page load
  return new Promise<void>(res => {
    const go = (e: Event) => {
      if (e instanceof KeyboardEvent) { if (e.repeat || !['Enter', 'Space'].includes(e.code)) return; e.preventDefault(); } // or the same press would also push the bead that gets the focus
      removeEventListener('keydown', go);
      $('titleMenu').innerHTML = '';
      res();
    };
    addEventListener('keydown', go);
    $('begin').onclick = go;
  });
}

/** Strings the choices on the cord; resolves with the chosen value. A bead with `spent` is the save: violet, with its own small cord. ask: HTML shown above the cord. */
export function cord(beads: Bead[], focus: boolean, ask = '') {
  const menu = $('titleMenu'), born = performance.now();
  menu.innerHTML = `${ask}<div class="cord" role="group" aria-label="Menu">${beads.map((b, i) => {
    const save = b.spent !== undefined, name = [b.label, b.sub, save && `${b.spent} of ${CORD} beads spent`].filter(Boolean).join(', ');
    return `<button style="--i:${i}" aria-label="${name}"><i class="bead${save ? ' lit' : ''}"><svg viewBox="0 0 5 7" aria-hidden="true"><path d="${RUNES[b.rune]}"/></svg></i>
      <span class="lbl">${b.label}${b.sub ? `<small>${b.sub}</small>` : ''}${save ? `<span class="spent">${spentRow(b.spent!).map(on => `<i class="bead${on ? ' lit' : ''}"></i>`).join('')}</span>` : ''}</span></button>`;
  }).join('')}</div>`;
  const els = [...menu.querySelectorAll<HTMLButtonElement>('.cord button')];
  draw();
  if (focus) els[0].focus();
  return new Promise<string>(res => els.forEach((el, i) => {
    el.onkeydown = e => {
      const to = nextBead(i, els.length, e.key);
      if (to !== null) els[to].focus();
      if (to !== null || (e.repeat && e.key === 'Enter')) e.preventDefault(); // a held Enter does not run on into the next choice
    };
    el.onclick = e => {
      if (e.detail && performance.now() - born < 350) return; // the second tap of a double tap, on beads that have only just appeared
      menu.innerHTML = '';
      res(beads[i].value);
    };
  }));
}

/** Draws the ropes at 2 CSS px per pixel: one holds the bead over the title, one runs through the menu's beads (across the screen, or down it when they are stacked). */
function draw() {
  const P = 2, title = $('title'), menu = $('titleMenu'), cv = $('rope') as HTMLCanvasElement, g = cv.getContext('2d')!;
  cv.width = Math.floor(title.clientWidth / P);
  cv.height = Math.floor(Math.max(title.clientHeight, menu.offsetTop + menu.offsetHeight) / P);
  const rope = (from: number, to: number, at: (t: number) => number, down = false) => {
    for (let t = Math.round(from); t < to; t++) for (let d = -2; d <= 2; d++) {
      g.fillStyle = Math.abs(d) === 2 ? '#0b0704' : ['#a8895c', '#6a5438', '#6a5438', '#3a2b1c'][(t + d + 2) % 4]; // four pixels per twist
      const c = Math.round(at(t)) + d;
      g.fillRect(down ? c : t, down ? t : c, 1, 1);
    }
  };
  // offsets, not rects: the beads may still be sliding in
  const mid = (el: HTMLElement) => { const o = el.offsetParent as HTMLElement, own = o === title; return { x: (el.offsetLeft + el.offsetWidth / 2 + (own ? 0 : o.offsetLeft)) / P, y: (el.offsetTop + el.offsetHeight / 2 + (own ? 0 : o.offsetTop)) / P }; };
  const top = mid(title.querySelector<HTMLElement>('header .bead')!), at = [...menu.querySelectorAll<HTMLElement>('button > .bead')].map(mid);
  rope(0, top.y, () => top.x, true);
  if (!at.length) return;
  const a = at[0], z = at[at.length - 1];
  const down = z.y > a.y, rise = down ? 40 : 14; // the ends climb to the screen's edges; the weight of the beads leaves a slight sag between them
  rope(0, a.x, x => a.y - rise * (1 - x / a.x) ** 2);
  if (down) return rope(a.y, cv.height, () => a.x, true);
  rope(z.x, cv.width, x => z.y - rise * ((x - z.x) / (cv.width - z.x)) ** 2);
  for (let i = 1; i < at.length; i++) { const l = at[i - 1].x, w = at[i].x - l; rope(l, l + w, x => a.y + 12 * ((x - l) / w) * (1 - (x - l) / w)); }
}
