// Dev-only art review page (open /#gallery): master palette, every cast member and class (ally and foe) as a native 1x sheet, a 3x
// live loop (all six animations in turn at 30 fps) and the 3x sheet grid with a label per row and its palette, a reference-scale strip (sprites standing on iso tiles at 1x and 3x), tile
// textures and side strips per stage, props, and the procedural SVG portraits beside the painted ones.
import { CLASSES, ClassId, hashStr } from '../core/game';
import { ANIM_LEN, ANIM_ROWS, FH, FOOT_X, FRAMES, FW, PAINTED_SPRITES, PropKind, SPRITE_FOOT, STAGE_PROPS, Team, crushSheet, paintedKey, propSprite, spriteFrames, unitSheet } from './art';
import { GH, GW, G_ROWS, gondulSheet } from './gondul';
import { HH, HW, H_ROWS, helSheet } from './hel';
import { Ix, MASTER, MASTER_RGB, blit } from './pixel';
import { paintedSlug, portrait, svgPortrait } from './portrait';
import { SIDE_H, TILE, TileKind, tileSide, tileTop } from './tiles';

const NAMED: [string, ClassId, Team][] = [['Aldric', 'swordsman', 'ally'], ['Ylva', 'archer', 'ally'], ['Orm', 'mage', 'ally'], ['Hild', 'priest', 'ally'],
  ['Bersi', 'knight', 'ally'], ['Svala', 'mage', 'ally'], ['Bersi', 'knight', 'enemy'], ['Svala', 'mage', 'enemy']];
const FOES: ClassId[] = ['brute', 'skirmisher', 'warlock', 'stalker'];
const FOE_NAMED = FOES.map((c): [string, ClassId, Team] => [CLASSES[c].name, c, 'enemy']); // named as in the game, so the painted ones show
const STAGES = ['Burning Steading', 'Fen of the Hanged', 'Cold Hall'];
const PXW = 24; // buffer pixels per world unit in the scene (1 / PX)

const ixCanvas = (img: Ix, pal = MASTER_RGB) => {
  const c = document.createElement('canvas'), d = new ImageData(img.w, img.h);
  c.width = img.w; c.height = img.h;
  blit(img, pal, d.data, img.w);
  c.getContext('2d')!.putImageData(d, 0, 0);
  return c;
};

/** A row of iso tiles (the scene's projection: yaw 45 deg, elevation ~36.9 deg) with a unit standing on each, at the scene's 1:1 pixel scale. */
function scaleStrip(stage: number, units: [ClassId, Team, string][]) {
  const k = PXW * Math.SQRT1_2, sx = k / TILE, sy = (k * 0.6) / TILE, lvl = (0.5 * 0.8 * PXW) / 8; // per texel: x, y; side px per texel row
  const dw = 2 * k, c = document.createElement('canvas');
  c.width = Math.ceil(dw * units.length + 8); c.height = 64;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  units.forEach(([cls, team, name], i) => {
    const ox = 4 + k + i * dw, oy = 30, top = ixCanvas(tileTop(stage, 'ground', i, 0, 1000 + stage)), side = ixCanvas(tileSide(stage, 'ground', 7 + i));
    g.setTransform(sx, sy, -sx, sy, ox, oy - k * 0.6); g.drawImage(top, 0, 0); // top: u -> (+x, +y), v -> (-x, +y)
    g.setTransform(sx, sy, 0, lvl, ox - k, oy); g.drawImage(side, 0, 0, TILE, 8, 0, 0, TILE, 8); // left side, 1 level
    g.setTransform(sx, -sy, 0, lvl, ox, oy + k * 0.6); g.drawImage(side, 0, 8, TILE, 8, 0, 0, TILE, 8); // right side
    g.setTransform(1, 0, 0, 1, 0, 0);
    const s = unitSheet(cls, hashStr(name || `r${cls}`), team, name), fx = team === 'enemy' ? 1 - FOOT_X : FOOT_X;
    g.drawImage(s.canvas, 0, 0, FW, FH, Math.round(ox - fx * FW), Math.round(oy - (1 - SPRITE_FOOT) * FH), FW, FH);
  });
  return c;
}

const CAMEOS = [
  { name: 'Gondul', note: 'stage 3 scenery', sheet: gondulSheet, w: GW, h: GH, rows: G_ROWS as readonly string[] },
  { name: 'Hel', note: 'stage openings', sheet: helSheet, w: HW, h: HH, rows: H_ROWS as readonly string[] },
];

export function gallery() {
  const css = 'image-rendering:pixelated;background:#5a4c3c;vertical-align:bottom';
  const fig = (inner: string, label: string) => `<figure style="display:inline-block;margin:6px;text-align:center;vertical-align:bottom">${inner}<figcaption style="font-size:11px;color:#a8987c">${label}</figcaption></figure>`;
  const img = (c: HTMLCanvasElement, sc: number, extra = '') => `<img src="${c.toDataURL()}" width="${c.width * sc}" height="${c.height * sc}" style="${css}${extra}">`;
  const swatches = (cols: number[][]) => cols.map(([r, g, b]) => `<span title="rgb(${r},${g},${b})" style="display:inline-block;width:14px;height:14px;background:rgb(${r},${g},${b})"></span>`).join('');
  const labels = `<div style="flex:none">${ANIM_ROWS.map(k => `<div style="height:${FH * 3}px;line-height:${FH * 3}px;width:44px;color:#d8b25a;font-size:11px">${k}</div>`).join('')}</div>`; // one per sheet row
  const sheet = (name: string, cls: ClassId, team: Team, seed: number) => {
    const s = unitSheet(cls, seed, team, name), code = PAINTED_SPRITES[paintedKey(team, name)] && spriteFrames(cls, seed, team, name); // painted unit: the code sprite beside it
    return `<div style="margin:10px 0"><div style="color:#c8b898;font-size:12px">${name || CLASSES[cls].name} ${team === 'enemy' ? '(foe)' : ''} &middot; ${s.pal.length} colours ${swatches(s.pal)}</div>
      <div style="display:flex;gap:8px;align-items:flex-end"><canvas data-loop="${cls}|${seed}|${team}|${name}" width="${FW * 3}" height="${FH * 3}" style="${css}"></canvas>${code ? fig(img(ixCanvas(code.frames[0], code.pal), 3), 'code sprite') : ''}${img(s.canvas, 1)}</div>
      <div style="display:flex;overflow-x:auto">${labels}${img(s.canvas, 3, ';flex:none')}</div></div>`;
  };
  const cameo = ({ name, note, sheet, w, h, rows }: typeof CAMEOS[number]) => { // scenery with a frame size of its own: the same layout as sheet(), not a unit
    const s = sheet();
    if (!s) return `<div>${name}: her still did not load</div>`;
    const labels = rows.map(k => `<div style="height:${h * 3}px;line-height:${h * 3}px;width:54px;color:#d8b25a;font-size:11px">${k}</div>`).join('');
    return `<div id="${name.toLowerCase()}" style="margin:10px 0"><div style="color:#c8b898;font-size:12px">${name} (${note}, ${w}x${h} frames) &middot; ${s.pal.length} colours ${swatches(s.pal)}</div>
      <div style="display:flex;gap:8px;align-items:flex-end"><canvas data-cameo="${name}" width="${w * 3}" height="${h * 3}" style="${css}"></canvas>${img(s.canvas, 1)}</div>
      <div style="display:flex;overflow-x:auto"><div style="flex:none">${labels}</div>${img(s.canvas, 3, ';flex:none')}</div></div>`;
  };
  const crush = (name: string) => { // the leader's clip of an isolated Soul Crush: a live loop, the sheet at 1x and 3x
    const s = crushSheet(name);
    return s ? `<div id="crush-${name.toLowerCase()}" style="margin:10px 0"><div style="color:#c8b898;font-size:12px">${name}, Soul Crush &middot; ${s.count} frames of ${s.cell}x${s.cell}</div>
      <div style="display:flex;gap:8px;align-items:flex-end"><canvas data-crush="${name}" width="${s.cell * 3}" height="${s.cell * 3}" style="${css}"></canvas>${img(s.canvas, 1)}</div>
      <div style="overflow-x:auto">${img(s.canvas, 3)}</div></div>` : '';
  };
  const classes = Object.keys(CLASSES) as ClassId[], h = (t: string) => `<h2 style="color:#d8b25a;font-weight:normal">${t}</h2>`;
  const kinds: TileKind[] = ['ground', 'rock', 'low'];
  const tiles = STAGES.map((st, i) => {
    const tops = kinds.map(k => fig([0, 1, 2].map(n => img(ixCanvas(tileTop(i, k, n, 3, 1000 + i)), 4)).join(' '), k)).join('');
    const quilt = document.createElement('canvas'); // 6x4 patch: noise is continuous across tiles, details are per tile
    quilt.width = 6 * TILE; quilt.height = 4 * TILE;
    const qd = new ImageData(quilt.width, quilt.height);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) blit(tileTop(i, y === 3 && x > 3 ? 'low' : 'ground', x, y, 1000 + i, [false, y === 2 && x === 1, false, false]), MASTER_RGB, qd.data, quilt.width, x * TILE, y * TILE);
    quilt.getContext('2d')!.putImageData(qd, 0, 0);
    const sides = fig(['ground', 'rock'].map(k => img(ixCanvas(tileSide(i, k as TileKind, 5 + i)), 3)).join(' '), `sides (${SIDE_H / 8} levels)`);
    const pr = fig(STAGE_PROPS[i].map(k => [1, 2].map(seed => `${img(propSprite(k as PropKind, seed, i), 1)} ${img(propSprite(k as PropKind, seed, i), 3)}`).join(' ')).join(' &nbsp; '), `props: ${STAGE_PROPS[i].join(', ')}`);
    return `<h3 style="color:#c8b898;font-weight:normal">${i + 1}. ${st}</h3>${tops}${fig(img(quilt, 3), 'tiled patch')}${sides}${pr}`;
  }).join('');
  const sizes = (html: () => string) => [72, 110, 220].map(px => `<div style="display:inline-block;width:${px}px;height:${px}px;border:1px solid #6a5438;margin:2px">${html()}</div>`).join('');
  const face = (name: string, cls: ClassId, team: Team) => {
    const label = `${name || CLASSES[cls].name}${team === 'enemy' ? ' (foe)' : ''}`, slug = paintedSlug(name, cls);
    return `<div>${fig(sizes(() => svgPortrait(name, cls, team)), `${label}: procedural SVG`)}${slug
      ? fig(sizes(() => portrait(name, cls, team)), `painted: portraits/${slug}.webp`)
      : fig('<div style="width:220px;height:80px;color:#a8987c;font-size:12px;padding-top:30px">no painted portrait: the game shows the SVG</div>', '')}</div>`;
  };
  const strip: [ClassId, Team, string][] = [...NAMED, ...FOE_NAMED].map(([n, c, t]) => [c, t, n]);
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;overflow:auto;z-index:50;padding:16px;background:#2a2119;user-select:text';
  el.innerHTML = h(`Master palette (${MASTER.length})`) + `<div>${MASTER.map(c => `<span style="display:inline-block;margin:2px;text-align:center;font-size:10px;color:#a8987c"><span style="display:block;width:40px;height:28px;background:${c}"></span>${c}</span>`).join('')}</div>`
    + h(`Reference scale: ${FW}x${FH} sprites on iso tiles, scene pixel scale (1 px = 1/${PXW} tile), 1x and 3x`)
    + STAGES.map((_, i) => { const c = scaleStrip(i, strip); return `<div>${img(c, 1)}</div><div>${img(c, 3)}</div>`; }).join('')
    + h(`Named cast: sheet 1x (${FRAMES} frames), live loop 3x, frames 3x`) + [...NAMED, ...FOE_NAMED.filter(([n, , t]) => PAINTED_SPRITES[paintedKey(t, n)])].map(([n, c, t]) => sheet(n, c, t, hashStr(n))).join('') + NAMED.filter(([, , t]) => t === 'ally').map(([n]) => crush(n)).join('') + CAMEOS.map(cameo).join('')
    + h('Classes: ally then foe') + classes.map(c => sheet('', c, FOES.includes(c) ? 'enemy' : 'ally', hashStr(`e1${c}`)) + sheet('', c, FOES.includes(c) ? 'ally' : 'enemy', hashStr(`e2${c}`))).join('')
    + h('Variety: three seeds per class, native size') + (['ally', 'enemy'] as Team[]).map(t => `<div>${classes.map(c => [1, 2, 3].map(i => fig(img(frame0(c, hashStr(`v${i}${c}`), t), 1), '')).join('')).join('')}</div>`).join('')
    + h('Terrain per stage: tops at 4x, patch and sides at 3x, props 1x + 3x') + tiles
    + h('Portraits: panel 72 / dialogue 110 / 2x, procedural SVG then painted') + [['Hel', 'swordsman', 'enemy'] as [string, ClassId, Team], ['Gondul', 'knight', 'ally'] as [string, ClassId, Team], ...NAMED,
      ...FOES.map(c => ['', c, 'enemy'] as [string, ClassId, Team]), ['', 'swordsman', 'ally'] as [string, ClassId, Team]].map(([n, c, t]) => face(n, c, t)).join('');
  document.body.appendChild(el);
  // live animation loops at 30 fps, every animation in turn (idle, walk, attack, hit, death, ko: 1 s each), reusing the cached sheets
  let t = 0;
  setInterval(() => {
    t++;
    for (const cv of el.querySelectorAll<HTMLCanvasElement>('canvas[data-loop]')) {
      const [cls, seed, team, name] = cv.dataset.loop!.split('|'), s = unitSheet(cls as ClassId, +seed, team as Team, name), x = cv.getContext('2d')!;
      x.imageSmoothingEnabled = false;
      x.clearRect(0, 0, cv.width, cv.height);
      const f = t % FRAMES;
      x.drawImage(s.canvas, (f % ANIM_LEN) * FW, Math.floor(f / ANIM_LEN) * FH, FW, FH, 0, 0, FW * 3, FH * 3);
    }
    for (const cv of el.querySelectorAll<HTMLCanvasElement>('canvas[data-crush]')) {
      const { canvas, count, cols, cell } = crushSheet(cv.dataset.crush!)!, x = cv.getContext('2d')!, f = t % count;
      x.imageSmoothingEnabled = false;
      x.clearRect(0, 0, cv.width, cv.height);
      x.drawImage(canvas, (f % cols) * cell, Math.floor(f / cols) * cell, cell, cell, 0, 0, cell * 3, cell * 3);
    }
    for (const { name, sheet, w, h, rows } of CAMEOS) {
      const s = sheet(), x = el.querySelector<HTMLCanvasElement>(`canvas[data-cameo="${name}"]`)?.getContext('2d'), f = t % (rows.length * ANIM_LEN);
      if (!s || !x) continue;
      x.imageSmoothingEnabled = false;
      x.clearRect(0, 0, w * 3, h * 3);
      x.drawImage(s.canvas, (f % ANIM_LEN) * w, Math.floor(f / ANIM_LEN) * h, w, h, 0, 0, w * 3, h * 3);
    }
  }, 1000 / 30);
}
const frame0 = (cls: ClassId, seed: number, team: Team) => {
  const c = document.createElement('canvas');
  c.width = FW; c.height = FH;
  c.getContext('2d')!.drawImage(unitSheet(cls, seed, team).canvas, 0, 0, FW, FH, 0, 0, FW, FH);
  return c;
};
