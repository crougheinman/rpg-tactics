// Layered SVG bust portraits: 3/4 view facing right, cel-shaded, strand hair, class headwear, accent rim light.
import { ClassId, hashStr } from '../core/game';
import { Look, OUT, Pt, Team, look, mix, tones } from './art';

let uid = 0; // unique gradient/clip ids: the same portrait can sit in the panel and the dialogue at once
const f = (n: number) => +n.toFixed(1);
/** Tapered strand from a root of half-width w to a sharp tip, bowed sideways by `bend`. */
const strand = ([x0, y0]: Pt, [x1, y1]: Pt, w: number, bend: number) => {
  const l = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l, ny = (x1 - x0) / l, cx = (x0 + x1) / 2 + nx * bend, cy = (y0 + y1) / 2 + ny * bend;
  return `M${f(x0 + nx * w)} ${f(y0 + ny * w)}Q${f(cx + nx * w * 0.6)} ${f(cy + ny * w * 0.6)} ${f(x1)} ${f(y1)}Q${f(cx - nx * w * 0.6)} ${f(cy - ny * w * 0.6)} ${f(x0 - nx * w)} ${f(y0 - ny * w)}Z`;
};
const EYE = 'M-5 .5Q0-4 5-1.2Q4.4 3.8 0 4Q-3.4 3.8-5 .5Z';

/** Painted busts in public/portraits (the one exception to zero-asset art; prompts in docs/portrait-prompts.md).
 *  Keys: lower-case cast names (either team keeps its own face), then foe classes for unnamed units. */
export const PAINTED = new Map(Object.entries({
  wylfred: 'wylfred', ylva: 'ylva', orm: 'orm', hild: 'hild', bersi: 'bersi', svala: 'svala', hel: 'hel', gondul: 'gondul',
  brute: 'draugr', warlock: 'seidr-witch', skirmisher: 'reaver-archer',
}));
/** Mood variants of a painted bust: `<slug>-<mood>.webp` (same crop and size as the neutral one). A line asks for one with `mood`; unknown combos fall back to neutral. */
export const MOODS = new Set([
  'wylfred-angry', 'wylfred-grin', 'wylfred-pained', 'wylfred-smile',
  'ylva-angry', 'ylva-pained', 'ylva-smile',
  'orm-angry', 'orm-pained', 'orm-smile',
  'hild-pained', 'hild-smile',
  'bersi-angry', 'bersi-grin',
  'svala-angry', 'svala-grin', 'svala-pained',
  'gondul-angry',
  'hel-angry', 'hel-grin',
]);
export const paintedSlug = (name: string, cls?: ClassId) => PAINTED.get(name.toLowerCase()) ?? (cls && PAINTED.get(cls));

/** Portrait for a character: the painted bust when there is one, else the procedural SVG (named cast and Hel fixed, everyone else varied by `seed`). */
export function portrait(name: string, cls: ClassId = 'swordsman', team: Team = 'ally', seed = hashStr(name), mood = ''): string {
  let slug = paintedSlug(name, cls);
  if (slug && MOODS.has(`${slug}-${mood}`)) slug += `-${mood}`;
  if (slug) return `<img class="painted" src="${import.meta.env.BASE_URL}portraits/${slug}.webp" alt="${name}" draggable="false" decoding="async">`;
  return svgPortrait(name, cls, team, seed);
}

/** Procedural layered SVG bust (fallback; also shown next to the painted ones in the gallery). */
export function svgPortrait(name: string, cls: ClassId = 'swordsman', team: Team = 'ally', seed = hashStr(name)): string {
  const hel = name === 'Hel', L: Look = look(name, cls, team, seed), id = `pt${uid++}`;
  const defs: string[] = [], o: string[] = [];
  let gn = 0;
  const grad = (c: string, kind: 'cel' | 'metal' | 'soft' = 'cel', y2 = 0.35) => {
    const [hi, mid, sh] = tones(c), gid = `${id}g${gn++}`;
    const st: [number, string][] = kind === 'metal' ? [[0, '#fff'], [0.12, '#fff'], [0.12, hi], [0.3, hi], [0.3, mid], [0.56, mid], [0.56, sh], [0.82, sh], [0.82, mid], [1, mid]]
      : kind === 'soft' ? [[0, hi], [0.45, mid], [1, sh]] : [[0, hi], [0.22, hi], [0.22, mid], [0.62, mid], [0.62, sh], [1, sh]];
    defs.push(`<linearGradient id="${gid}" x2="1" y2="${y2}">${st.map(([p, s]) => `<stop offset="${p}" stop-color="${s}"/>`).join('')}</linearGradient>`);
    return `url(#${gid})`;
  };
  const P = (d: string, fill: string, ink = 0.7, extra = '') =>
    o.push(`<path d="${d}" fill="${fill}"${ink ? ` stroke="${OUT}" stroke-width="${ink}" stroke-linejoin="round"` : ''}${extra}/>`);
  const S = (d: string, col: string, w: number, extra = '') => o.push(`<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round"${extra}/>`);

  defs.push(`<radialGradient id="${id}bg" cx=".4" cy=".38" r=".75"><stop offset="0" stop-color="${mix(L.accent, '#2a2230', 0.55)}"/><stop offset=".6" stop-color="${mix(L.accent, '#120e16', 0.84)}"/><stop offset="1" stop-color="#09070b"/></radialGradient><radialGradient id="${id}v" r=".72"><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>`);
  o.push(`<rect x="-5" y="-5" width="110" height="110" fill="url(#${id}bg)"/>`,
    `<circle cx="54" cy="44" r="36" fill="none" stroke="${L.trim}" stroke-opacity=".22" stroke-width=".7" stroke-dasharray="1 3 7 3"/>`,
    `<circle cx="54" cy="44" r="31" fill="none" stroke="${L.trim}" stroke-opacity=".12" stroke-width="2.5"/>`,
    `<path d="M-5-5H38L8 105H-5Z" fill="#fff" opacity=".035"/>`, '<g transform="translate(-8.3 -3) scale(1.15)">'); // tight bust crop: hair and shoulders spill past the frame
  if (cls === 'stalker' && !hel) { houndHead(grad, P, S, L); return wrap(id, defs, o); }

  const male = !L.fem, robed = cls === 'mage' || cls === 'priest' || cls === 'warlock' || hel;
  const armored = !hel && (cls === 'swordsman' || cls === 'knight' || cls === 'brute'), ranger = cls === 'archer' || cls === 'skirmisher';
  const [, , skinSh] = tones(L.skin), [hairHi, , hairSh] = tones(L.hair), m = L.mood * 1.6;
  const capeCol = mix(L.accent, team === 'ally' && !hel ? '#1c2434' : '#1a1018', 0.45);
  const covered = L.head === 'helm' || L.head === 'hood';

  // ---- behind the head: wings and spear, cape, veil, long or tied hair
  if (L.head === 'valkyrie') {
    for (const [a, b, w, bd] of [[[30, 92], [-4, 60], 7, -5], [[32, 88], [-2, 42], 7, -6], [[34, 84], [4, 24], 7, -7], [[36, 80], [15, 9], 6.5, -6],
      [[74, 92], [104, 62], 7, 5], [[74, 88], [104, 44], 7, 6], [[72, 84], [98, 27], 7, 7]] as [Pt, Pt, number, number][]) P(strand(a, b, w, bd), grad('#a7b3cc', 'soft'), 0.6);
    P('M85.6 106L82.8 24H85L88.6 106Z', grad('#7a5c40'), 0.6);
    P('M83.8 1C88.6 8 89 15 85.4 24H82.6C79 15 79.4 8 83.8 1Z', grad(L.metal, 'metal'), 0.7);
    S('M81.6 25.4L86.6 25.2', L.trim, 2.2);
  }
  if (armored) P('M-6 106L-2 84C10 72 30 66 52 66C74 66 94 72 106 84L106 106Z', grad(capeCol, 'soft'));
  if (L.head === 'horns' && cls === 'warlock') P('M40 26C24 40 18 70 14 106H34C34 80 38 56 46 34Z', mix(L.cloth, '#000000', 0.2), 0.6, ' opacity=".85"');
  if (!covered && (L.style === 1 || hel)) {
    P('M44 18C30 22 25 40 27 58C28 72 22 86 14 106H46C47 92 49 80 52 70C62 64 71 58 74 46C78 32 72 20 60 15Z', grad(L.hair));
    for (const [a, b, w, bd] of [[[30, 56], [10, 104], 5, 4], [[36, 62], [24, 106], 4, -3], [[70, 50], [80, 92], 4, -4]] as [Pt, Pt, number, number][]) P(strand(a, b, w, bd), grad(L.hair), 0.6);
  }
  if (!covered && L.style === 2) for (const [b, w, bd] of [[[4, 36], 6, -8], [[8, 56], 5, -6], [[14, 66], 3.5, -4]] as [Pt, number, number][]) P(strand([40, 26], b, w, bd), grad(L.hair), 0.6);
  if (L.head === 'hood') P('M30 80C22 56 26 28 44 15C60 5 80 12 84 30C87 44 82 58 74 68Z', grad(mix(L.cloth, '#1c1820', 0.35)));

  // ---- bust: shoulders and class clothing
  P('M-4 106L-2 88C4 79 18 74 34 72.5L48 71H64C78 72 90 77 97 86L104 106Z', grad(robed ? L.cloth : under(L), 'soft'));
  P('M49 58L48.5 82H63.5L63 56Z', grad(L.skin, 'cel', 0), 0.7);
  P('M48.6 60L48.5 70C54 72 60 70 63.2 64L63 58Z', skinSh, 0); // jaw shadow on the neck
  if (armored) {
    if (cls === 'brute' || name === 'Bersi') P('M30 78L36 66L40 73L44 63L49 71L54 62L58 71L63 62L67 71L72 64L76 76C62 82 44 82 30 78Z', grad(cls === 'brute' ? '#4a3f3c' : '#8a7660'));
    P('M36 106L34 84C42 76 56 74 66 75C74 76 80 80 82 86L84 106Z', grad(L.metal, 'metal', 0.2));
    S('M40 82C50 77 62 77 72 80', L.trim, 1.4);
    S('M58 80L57 106', tones(L.metal)[2], 0.8);
    P('M72 76C82 75 92 80 96 88L90 92C86 86 80 82 72 82Z', grad(L.metal, 'metal'));
    P('M-6 100C2 88 14 83 34 84L33 92C20 91 8 96-4 106Z', grad(L.metal, 'metal'));
    P('M-8 88C-2 72 12 64 28 65C35 66 39 72 37 80C24 78 10 83-6 96Z', grad(L.metal, 'metal'));
    S('M-5 94C8 82 22 79 36 80', L.trim, 1.6);
    S('M-4 104C8 93 20 90 33 91', L.trim, 1.2);
    for (const [x, y] of [[8, 76], [18, 71], [28, 69]]) o.push(`<circle cx="${x}" cy="${y}" r="1.1" fill="${L.trim}" stroke="${OUT}" stroke-width=".4"/>`);
    if (cls === 'brute') for (const [x, y, tx, ty] of [[6, 74, 0, 56], [16, 69, 14, 50], [26, 67, 28, 50]]) P(`M${x - 3} ${y}L${tx} ${ty}L${x + 3} ${y - 1}Z`, grad('#d8ccb0'), 0.6);
  } else if (robed) {
    P('M43 64C42 70 43 76 46 80L56 86L66 79C69 74 70 68 69 62C66 70 60 74 56 74C51 74 46 70 43 64Z', grad(hel ? '#2a2632' : L.cloth));
    S('M43 64C42 70 43 76 46 80L56 86L66 79C69 74 70 68 69 62', L.trim, 1.2);
    if (cls === 'priest') for (const d of ['M38 82L44 106H51L46 82Z', 'M68 81L66 106H73L75 82Z']) P(d, grad(L.trim));
    if (hel) for (const [a, b] of [[[40, 80], [2, 70]], [[40, 84], [6, 92]], [[70, 80], [104, 68]], [[70, 84], [102, 94]]] as Pt[][]) P(strand(a, b, 4, a[0] < 50 ? -4 : 4), grad('#1e1a26'), 0.6);
    o.push(`<path d="M56 79.5L58.4 83L56 86.5L53.6 83Z" fill="${L.accent}" stroke="${OUT}" stroke-width=".5"/>`);
  } else if (ranger) {
    P('M36 106L37 80C46 74.5 64 74 74 78L80 106Z', grad('#6b4f3a'));
    S('M30 106L76 76', '#3a2a22', 3);
    P('M-4 100C0 82 18 72 40 70C44 78 46 84 44 90C30 90 14 96 4 106Z', grad(ranger && team === 'enemy' ? capeCol : mix(L.cloth, '#1c2028', 0.2), 'soft'));
    P('M68 72C84 74 96 82 102 94L104 106H84C82 94 76 86 68 80Z', grad(mix(L.cloth, '#1c2028', 0.35), 'soft'));
    for (const x of [22, 27, 32]) P(strand([x + 2, 72], [x - 2, 56], 2, -1), x === 27 ? L.accent : '#ece6d6', 0.5);
    o.push(`<circle cx="44" cy="86" r="2.4" fill="${L.trim}" stroke="${OUT}" stroke-width=".6"/><circle cx="44" cy="86" r="1.1" fill="${L.accent}"/>`);
  }
  if (L.head === 'valkyrie') { // the bronze brooch of Wylfred's father, its pin mended with wire (stage 2 dialogue points at it)
    o.push(`<circle cx="57" cy="83.5" r="4.4" fill="none" stroke="${OUT}" stroke-width="3.6"/><circle cx="57" cy="83.5" r="4.4" fill="none" stroke="#b0703a" stroke-width="2.2"/>`);
    S('M51 87.6L63.6 79', '#e0a868', 1.2);
    S('M59.6 80L62 83.2M61 79.2L63.2 82.2', '#d8dce4', 0.7);
  }
  if (L.style === 3) for (let i = 0; i < 9; i++) P(`M${f(39 - i * 0.7)} ${f(54 + i * 5.6)}m-3.4 0a3.4 3.2 0 1 0 6.8 0a3.4 3.2 0 1 0-6.8 0`, grad(L.hair), 0.6);

  // ---- face
  const face = male ? 'M45.5 25C40.5 31 39 40 40 48C41 57 46.5 64 57 69C60.5 67.5 63.5 64 65.5 59C67 55 67.6 51 68 47.5L69.8 45.2C70 39 68 32 64 26Z'
    : 'M46 25C41 31 39.5 40 40.5 48C41.5 56 47 63 56 67.5C59.5 66 62.5 62.5 64.5 58C66.5 53.5 67 50 67.5 47L69.2 45C69.4 39 67.5 32 63.5 26Z';
  defs.push(`<clipPath id="${id}f"><path d="${face}"/></clipPath><clipPath id="${id}e"><path d="${EYE}"/></clipPath>`,
    `<linearGradient id="${id}i" x2="0" y2="1"><stop offset="0" stop-color="${mix(L.eye, '#100c18', 0.65)}"/><stop offset=".55" stop-color="${L.eye}"/><stop offset="1" stop-color="${mix(L.eye, '#ffffff', 0.4)}"/></linearGradient>`,
    `<filter id="${id}b" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="1.4"/></filter>`);
  P('M42.5 43C38.5 41 36.8 45.5 38.4 50C39.5 53 41.6 54.4 43.6 53Z', grad(L.skin), 0.6);
  S('M41.4 45.6C40 46.6 40.2 49 41.6 50.6', skinSh, 0.6);
  P(face, L.skin, 0.8);
  const bangs = male || cls === 'brute'
    ? [[[46, 18], [41.5, 37], 3.4, -1.5], [[52, 17], [50.5, 35.5], 3.6, -1], [[58, 17], [60, 34], 3.4, 1], [[64, 19], [67.5, 35.5], 3, 2], [[69, 22], [73, 34], 2.6, 2.5]]
    : [[[47, 19], [43.5, 41], 3.2, -2], [[52, 18], [50, 40], 3.4, -1.5], [[57, 18], [58.5, 37.5], 3.2, 1], [[62, 19], [65, 41], 3, 2], [[67, 21], [70.5, 38], 2.6, 2.5]];
  const bangD = (bangs as [Pt, Pt, number, number][]).map(([a, b, w, bd]) => strand(a, b, w, bd));
  o.push(`<g clip-path="url(#${id}f)"><path d="M62 18C66 34 66 50 57 72H84V18Z" fill="${skinSh}"/>`,
    hel ? `<path d="M59 18C55 32 61 44 56.5 56C54.5 62 58 66 60 72H86V18Z" fill="#7d8a96"/><path d="M61 30L66 36L63 41M65 52L60 56L62 61" fill="none" stroke="#3a4250" stroke-width=".7"/>${[30, 38, 46, 54, 62].map(y => `<path d="M${f(57 + Math.sin(y) * 1.5 - 1.6)} ${y}h3.2" stroke="#2a2430" stroke-width=".6"/>`).join('')}` : '',
    covered ? '' : `<g transform="translate(1 2.8)" fill="${skinSh}">${bangD.map(d => `<path d="${d}"/>`).join('')}</g>`,
    L.head === 'helm' || cls === 'brute' ? `<path d="M30 26H80V40C66 34 52 34 40 40Z" fill="${skinSh}"/>` : '',
    `</g>`);
  o.push(`<ellipse cx="48.5" cy="55" rx="3.2" ry="1.4" fill="#e88a8a" opacity="${cls === 'brute' || hel ? 0 : 0.22}"/><ellipse cx="64.4" cy="54.4" rx="1.8" ry="1.2" fill="#e88a8a" opacity="${cls === 'brute' || hel ? 0 : 0.18}"/>`);

  // eyes: near eye full width, far eye foreshortened and mirrored; the gaze points the way the face turns
  const glowEyes = cls === 'brute' || cls === 'warlock';
  const eye = (x: number, sx: number, ix: number, dead = false) => {
    const lash = male ? '' : `<path d="M-5.2.6L-7.4-1.4L-5.6-.4Z" fill="${OUT}"/>`;
    const iris = dead ? `<ellipse cx="${ix}" cy=".4" rx="2.6" ry="3" fill="${L.eye}" filter="url(#${id}b)"/><circle cx="${ix}" cy=".4" r="1.2" fill="#e8ffff"/>`
      : glowEyes ? `<ellipse cx="${ix}" cy=".6" rx="3" ry="3.2" fill="${L.eye}" filter="url(#${id}b)"/><ellipse cx="${ix}" cy=".6" rx="1.6" ry="2.2" fill="#f4ffe8"/>`
      : `<ellipse cx="${ix}" cy=".7" rx="2.8" ry="3.4" fill="url(#${id}i)"/><ellipse cx="${ix}" cy=".9" rx="1.2" ry="1.8" fill="${mix(L.eye, '#0a0810', 0.75)}"/><circle cx="${ix - 1}" cy="-.9" r="1" fill="#fff"/><circle cx="${ix + 1.1}" cy="2.1" r=".5" fill="#fff" opacity=".8"/>`;
    o.push(`<g transform="translate(${x} 47) scale(${sx} ${male ? 0.82 : 1}) rotate(${f(-m * 2)})">`,
      `<path d="${EYE}" fill="${dead || glowEyes ? '#161018' : '#f6f1ea'}"/><g clip-path="url(#${id}e)">${iris}</g>`,
      `<path d="M-4.4-1.8Q0-5.4 4.6-3.2" fill="none" stroke="${skinSh}" stroke-width=".5"/>`,
      `<path d="M-5.8.8Q-.5-5.4 5.6-1.6L5.2-.4Q-.4-3.6-5 1.6Z" fill="${OUT}"/>${lash}`,
      `<path d="M-3.6 3.6Q0 4.8 4 2.6" fill="none" stroke="#7a5a5a" stroke-width=".5" opacity=".7"/></g>`);
  };
  eye(51, 1, 1.1);
  eye(63.8, -0.62, -1.4, hel);
  const browCol = mix(L.old ? '#c8c4bc' : L.hair, OUT, 0.35), bw = male ? 1.6 : 1.1;
  S(`M45 ${f(41.4 - m * 0.4)}Q50 ${f(38.4 - m * 0.2)} 55.5 ${f(40.2 + m)}`, browCol, bw);
  S(`M61 ${f(40 + m)}Q64.4 ${f(38.4 - m * 0.2)} 67.8 ${f(40.4 - m * 0.4)}`, browCol, bw * 0.85);
  S('M61.4 50.6L62.8 55.4L60.6 56', mix(skinSh, OUT, 0.3), 0.8);
  S('M56.6 60.4Q59 61.2 61.8 60.2', hel ? '#4a2a4a' : '#8a4a48', hel ? 1.4 : 0.9);
  if (L.old) { S('M45.5 52.5Q49 54.4 53 52.8', skinSh, 0.6); S('M58 57Q56.6 60 57 63', skinSh, 0.5); S('M47 30Q54 28 61 30', skinSh, 0.5); }
  if (L.scar) S('M64.6 41L61.8 54.4', '#b0605a', 0.8);
  if (L.beard) {
    P(`M40.5 49C41 59 47 ${L.old ? 80 : 70} 57 ${L.old ? 88 : 74}C62 ${L.old ? 84 : 72} 65.5 64 66.6 56C63 60 60 62.4 57 62.4C51 62 46 57 42.5 50Z`, grad(L.hair), 0.6);
    P('M54 59.4C56 57.8 60 57.6 63.4 58.8C60 59.8 57 60 54 59.4Z', L.hair, 0.4);
  }
  if (glowEyes || hel) o.push(`<path d="M41 54C46 58 50 59 54 58" fill="none" stroke="${skinSh}" stroke-width=".6"/>`); // gaunt cheek

  // ---- hair front, shine, rim light
  if (!covered) {
    P('M38.5 50C35 38 38 24 48 17.5C57 12 69 14 74 22C78 29 77 38 72.5 45C71 38 68 31 63 27.5C56 28 49 29 43.5 31C41.5 37 41.4 44 42.2 50Z', grad(L.hair));
    for (const d of bangD) P(d, grad(L.hair, 'cel', 0.9), 0.6);
    if (L.fem || L.style === 1) P(strand([42, 30], [39, 68], 3, -3), grad(L.hair), 0.6);
    if (male && L.style !== 1) for (const [a, b] of [[[40, 30], [33, 50]], [[42, 36], [37, 56]]] as Pt[][]) P(strand(a, b, 3, -2), grad(L.hair), 0.6);
    S('M44.5 27Q54 19.5 66 23', hairHi, 2.2, ' stroke-dasharray="4 2.4" opacity=".85"');
    S('M62 14C70 15.5 76 23 76 32', L.accent, 1.3, ' opacity=".85"');
  }
  S(male ? 'M64.5 27C68.4 33 70.2 39 70 45.2L68.2 47.4C67.8 51 67 55 65.4 59' : 'M64 27C67.8 33 69.6 39 69.4 45L67.6 47C67.2 51 66.4 55 64.5 58.5', L.accent, 1.1, ' opacity=".8"');
  void hairSh;

  // ---- headwear
  const wing = (a: Pt, b: Pt, w: number, bd: number) => P(strand(a, b, w, bd), grad('#f2f0ec'), 0.6);
  const feather = ([ax, ay]: Pt, [bx, by]: Pt, col: string) => { // leaf vane, quill, notched barbs: widest mid-length so it never reads as a horn
    const l = Math.hypot(bx - ax, by - ay), nx = (ay - by) / l, ny = (bx - ax) / l, mx = (ax + bx) / 2, my = (ay + by) / 2;
    P(`M${ax} ${ay}Q${f(mx + nx * 8)} ${f(my + ny * 8)} ${bx} ${by}Q${f(mx - nx * 5)} ${f(my - ny * 5)} ${ax} ${ay}Z`, grad(col, 'soft'), 0.6);
    S(`M${ax} ${ay}L${bx} ${by}`, mix(col, '#ffffff', 0.45), 0.5);
    for (const [t, side] of [[0.4, 8], [0.62, 8], [0.5, -5]]) {
      const e = side * 2 * t * (1 - t), x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
      S(`M${f(x + nx * e)} ${f(y + ny * e)}L${f(x + (bx - ax) * 0.07 + nx * e * 0.35)} ${f(y + (by - ay) * 0.07 + ny * e * 0.35)}`, '#120e16', 0.8);
    }
  };
  const band = (col: string, w: number) => { S('M41.5 34Q55 26.5 70 31.5', OUT, w + 1.2); S('M41.5 34Q55 26.5 70 31.5', col, w); };
  switch (hel ? 'crown' : L.head) {
    case 'helm':
      P(strand([56, 14], [22, 3], 5, -7), grad(L.accent, 'soft'), 0.6);
      P('M37.5 50C34.5 34 39 20 52 14.5C64 10 75 16 77.5 28C78.5 34 77 40 74 45L71 44C70 37 67 32 62 29.5C54 30 47 31.5 42.5 34L42 50Z', grad(L.metal, 'metal'));
      S('M42.5 34C50 30 60 28.5 70.5 31', L.trim, 2);
      P('M37.6 46L43.6 47.6L45.4 61L39.6 58Z', grad(L.metal, 'metal'), 0.6);
      wing([40, 34], [14, 4], 4.5, -4); wing([40, 38], [10, 17], 4, -3); wing([41, 42], [12, 30], 3.4, -2);
      wing([74, 30], [92, 10], 3.2, 3); wing([75, 34], [96, 22], 2.8, 2);
      break;
    case 'valkyrie': // open winged helm: the dome sits on the hair, fringe and long locks stay free
      P('M39.5 35C37.5 24 42 16 52 12.6C64 9 75.5 15 77.4 27C77.8 30 77.4 33 76.4 35.4C72 30.4 66 28 59.6 28C52 28 45 30.6 39.5 35Z', grad(L.metal, 'metal'));
      P('M54 28.4L57.6 11L62 28.2L58.4 36Z', grad(L.trim), 0.6);
      S('M40 35Q56 25.4 76 34.6', L.trim, 2);
      o.push(`<circle cx="58" cy="28.8" r="1.7" fill="${L.accent}" stroke="${OUT}" stroke-width=".5"/>`);
      wing([42, 34], [14, 1], 5, -6); wing([42, 37], [9, 12], 4.6, -5); wing([42, 40], [8, 24], 4, -4); wing([43, 43], [13, 36], 3.2, -3);
      wing([75, 31], [93, 3], 3.8, 5); wing([76, 34], [97, 14], 3.4, 4); wing([76, 37], [96, 26], 2.8, 3);
      break;
    case 'hood':
      P('M34 76C26 56 28 30 44 16C58 6 76 10 82 26C86 38 84 52 78 62L74 56C76 46 74 34 66 27C58 22 48 24 43 31C38 40 38 56 42 72Z', grad(L.cloth));
      S('M42 72C38 56 38 40 43 31C48 24 58 22 66 27C74 34 76 46 74 56', tones(L.cloth)[2], 1.6, ' opacity=".7"');
      break;
    case 'tiara':
      wing([42, 33], [28, 16], 3.4, -3); wing([42, 35], [26, 25], 3, -2); wing([69.5, 31], [79, 17], 2.6, 2);
      band(L.trim, 2.2);
      P('M56 25.6L58.4 29.6L56 33.2L53.6 29.6Z', L.accent, 0.6);
      break;
    case 'circlet':
      if (cls === 'archer' || name === 'Svala') feather([41, 33], [12, 20], name === 'Svala' ? '#2a2632' : L.accent);
      band(L.trim, 1.4);
      o.push(`<circle cx="56" cy="29.2" r="1.6" fill="${L.accent}" stroke="${OUT}" stroke-width=".5"/>`);
      break;
    case 'band':
      P(strand([41, 34], [8, 44], 2.6, -4), L.accent, 0.6); P(strand([41, 35], [12, 56], 2.2, -6), L.accent, 0.6);
      band(L.accent, 2.4);
      break;
    case 'bare': // Wylfred: Hel's raven plume tucked behind the ear
      feather([42, 42], [14, 60], '#2a2434');
      break;
    case 'horns': {
      const bone = cls === 'brute' ? '#d8ccb0' : '#3a2f3a';
      if (cls === 'brute') P('M37.5 50C34.5 34 39 20 52 14.5C64 10 75 16 77.5 28C78.5 34 77 40 74 45L71 44C70 37 67 32 62 29.5C54 30 47 31.5 42.5 34L42 50Z', grad(L.metal, 'metal'));
      else band('#3a2f3a', 2.6);
      P('M42 30C32 26 24 16 22-2C30 10 36 16 47 22Z', grad(bone), 0.7);
      P('M68 24C76 18 82 8 86-4C89 10 84 22 73 30Z', grad(bone), 0.7);
      if (cls === 'warlock') for (const x of [50, 56, 62]) P(`M${x - 2} 29L${x} ${x === 56 ? 16 : 20}L${x + 2} 28.6Z`, grad(bone), 0.5);
      break;
    }
    case 'crown':
      P('M38 36C50 27 62 26 75 30L76 34C62 30 50 31 39 39Z', grad('#2e2a36', 'metal'), 0.7);
      for (const [x, tx, ty] of [[42, 38, 14], [48, 47, 4], [55, 56, -4], [62, 65, 4], [69, 75, 14]]) P(`M${x - 2.6} 33L${tx} ${ty}L${x + 2.6} 31Z`, grad('#2e2a36'), 0.6);
      for (const x of [48, 55, 62]) o.push(`<circle cx="${x}" cy="31.4" r="1.2" fill="${L.accent}"/>`);
      break;
  }
  return wrap(id, defs, o);
}

const under = (L: Look) => mix(L.cloth, '#1a1620', 0.45);
const wrap = (id: string, defs: string[], body: string[]) =>
  `<svg viewBox="0 0 100 100" width="100%" height="100%" style="display:block" xmlns="http://www.w3.org/2000/svg" data-p="${id}"><defs>${defs.join('')}</defs>${body.join('')}</g><rect width="100" height="100" fill="url(#${id}v)"/></svg>`;

/** Hel-hound bust: black wolf head in 3/4, bristling mane, ember eye. */
function houndHead(grad: (c: string, k?: 'cel' | 'metal' | 'soft', y2?: number) => string, P: (d: string, fill: string, ink?: number) => void,
  S: (d: string, col: string, w: number, extra?: string) => void, L: Look) {
  P('M-6 106C-2 70 12 48 32 40L62 50C66 72 72 90 78 106Z', grad('#24212a', 'soft'));
  P('M4 70L-4 54L12 60L8 42L22 52L22 34L34 46L38 30L44 44Z', grad('#24212a'), 0.7);
  P('M36 34L30 6L48 26Z', grad('#34303c'), 0.7); P('M48 28L52 2L60 26Z', grad('#2a2630'), 0.7);
  P('M30 44C34 30 46 24 58 26C66 27 72 32 78 38L94 48C97 51 96 56 92 58L80 62C76 66 70 68 62 66C52 72 40 68 34 60C30 56 29 50 30 44Z', grad('#34303c'));
  P('M78 58H92L86 65L72 67Z', '#4a1418', 0.6);
  for (const x of [76, 80, 84, 88]) P(`M${x} 58L${x + 1.4} 61.6L${x + 2.6} 58Z`, '#f2ead8', 0.3);
  P('M92 49.6C95 48.6 97.4 50.4 96.4 53C94.6 53.6 92.6 52.6 92 49.6Z', '#141018', 0.4);
  P('M58 40.6C61 38 66 37.6 69 39.4C66.6 42.6 61.6 43.4 58 40.6Z', '#ff6a2a', 0.6);
  S('M56 37Q63 33 70 36.6', '#141018', 1.6);
  S('M38 40Q46 34 56 32M36 50Q44 46 52 46', '#4e4858', 0.8, ' opacity=".8"');
  S('M58 26C66 27 72 32 78 38L94 48', L.accent, 1.1, ' opacity=".85"');
}
