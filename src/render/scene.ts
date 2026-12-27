// Three.js view: pixel-art terrain columns, animated sprite-sheet billboards, props, highlights, picking, camera.
// The whole scene renders into a low-res buffer (1 buffer pixel = 1 sprite pixel = 1/24 world unit, about one tile texel) upscaled
// by an integer factor with nearest-neighbour, so sprites, tile textures and edges share one pixel grid.
import * as THREE from 'three';
import { ALLY_SPAWN, ENEMY_SPAWN, Grid, Unit, alive, hashStr, neighbours, pathDist, pickNearest, rng, statusTags } from '../core/game';
import { ANIM, ANIM_LEN, ANIM_ROWS, ATTACK_IMPACT, Anim, CX, FH, FOOT_X, FW, STAGE_PROPS, SPRITE_FOOT, Sheet, comboSheet, crushSheet, propPixels, propSprite, unitSheet } from './art';
import { Dot, INKS, RELEASE, arrowAt, dustAt as wingDust, wingAt } from './arrow';
import { BLOOD, BRIGHT, DARK_BLOOD, bleed, dropAt, poolAt, redSheet } from './blood';
import { Layer, SPELLS, Spell } from './casts';
import { CALM, END as CRUSHED, FREEZE, HOLD, IMPACT, ORB, Rect, SHARDS, SWING, WISPS, crushAt, glowAt, shardAt, slashAt, soulAt, soulGlyphs, wispAt } from './crush';
import { CRUSH_CINE, CrushCine, Shot, StageLayer } from './crush-cine';
import { END as FEATHERED, GLOW, VANISH, feathersAt } from './feathers';
import { HALL as SPOT, runner } from './finale';
import { HH, HW, H_ANCHOR, H_ROWS, H_TOP, Haunt, HelWant, helSheet, helTile, stepHel } from './hel';
import { GH, GW, G_ANCHOR, G_ROWS, G_TOP, Hover, gondulSheet, gondulTile, stepHover } from './gondul';
import { Ix, MASTER, MASTER_RGB, blit, hash } from './pixel';
import { BURST, CELL, CineState, END, GLOW_PAD, LAND, LEAVE, OVER, PUFF, RUNES, SMOKE, SPARK, cineAt, dustAt, farewellAt, glowSheet, glyphs, leaveAt, puffAt, runeAt } from './plume';
import type { ComboMove } from './painted';
import { END as MEND_END, INKS as MEND_INKS, LAND as MENDED, circleAt as mendCircle, lightAt, motesAt } from './mend';
import { SIDE_H, TILE, TileKind, carpet, tileSide, tileTop } from './tiles';
import { CEIL, CLOUD_H, CLOUD_W, Cell, FACES, FACE_H, FACE_W, FLOOR, HALL, HORIZON, LIP_H, MIST, Place, RING, Surround, backdrop, clouds, faces, hazeOf, landTop, mistAt, mistSea, surround } from './surround';
import { ZOOM_MAX, nearestWithin, panLimit, shotScale, viewScale, zoomPan } from './fit';

const STEP = 0.5; // world height per terrain level
const FOG = 0x2a2119;
const PX = 1 / 24; // world units per pixel: a 26 px figure stands ~1.1 tiles tall
const SPRITE_H = FH * PX, HEAD = 1.15, DEPTH_BIAS = 0.6, WALK = 2.3; // HEAD: world units from the feet to just above the head; WALK: tiles per second (one 30-frame, 1 s gait cycle covers ~2.3 tiles)
// Everything that moves is simulated in fixed steps of 1/30 s and drawn as it stands: every sprite animation (idle, walk, attack, hit, death, ko) is 30 frames
// = 1 s, and so are the camera turn, the shake, the tile pulse, the selection arrow, the red hit flash and the corpse fade.
const FPS = 30, STEP_DT = 1 / FPS;
const GROUND = 40; // rows of a crush stage's backdrop below y = 0 (GROUND_ROW in grim.ts); its middle column is x = 0
const FADE = 15; // steps (0.5 s) Gondul takes to come or go over a stages 1-2 field
const KO_HOLD = 2 * ANIM_LEN; // frames a knocked-out unit lies (two loops) before it fades over ANIM_LEN more
/** Milliseconds from a strike() call to the blow landing: the moment to pop the damage number and play the hit sound. */
export const IMPACT_MS = ((ATTACK_IMPACT + 1) * 1000) / FPS;

/** Overlay styles: unlit, fog-free, opacity-pulsed fills plus an opaque frame so they read on every terrain shade. */
export type Mark = 'move' | 'range' | 'target' | 'heal' | 'threat';
const MARKS: Record<Mark, { color: number; fill: number }> = {
  move: { color: 0x2fd8e8, fill: 0.42 },
  range: { color: 0xff3a2a, fill: 0.22 },
  target: { color: 0xff2a1a, fill: 0.6 },
  heal: { color: 0x6cff6a, fill: 0.5 },
  threat: { color: 0xff9a2a, fill: 0.35 },
};
const GOLD = 0xffd84a;
// per stage: fog/background, sky + ground light, sun, drifting motes (ash, fen spores, snow) and their fall speed (negative rises)
const ENV = [
  { fog: 0x2a2119, sky: 0xd8c8a8, ground: 0x3a2a1a, sun: 0xffe2b0, mote: 0xb8a890, fall: 0.35 },
  { fog: 0x1d2019, sky: 0xc8c8a0, ground: 0x2a2a1a, sun: 0xf2e2b4, mote: 0xa0b46a, fall: -0.12 },
  { fog: 0x181b22, sky: 0xc4ccd6, ground: 0x22242e, sun: 0xe2e8f4, mote: 0xece2cc, fall: 0.6 },
  { fog: 0x0e0a10, sky: 0xe6d2a4, ground: 0x3a2a30, sun: 0xffd9a0, mote: 0xf0d999, fall: -0.06 }, // 3: Gondul's hall, lit by braziers
];

// Square frame = 4-segment ring turned 45°. (ShapeGeometry would pull ~24 kB of triangulation code into the Three chunk.)
const frameGeo = (outer: number, inner: number) => new THREE.RingGeometry(inner * Math.SQRT2, outer * Math.SQRT2, 4, 1, Math.PI / 4);
const unlit = (color: number, opacity: number) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide });
const pixelTex = (c: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const ixTex = (im: Ix) => { // no canvas: a data texture, flipped so that v runs up as in pixelTex
  const d = new Uint8ClampedArray(im.w * im.h * 4), flip = new Int16Array(im.px.length);
  for (let y = 0; y < im.h; y++) flip.set(im.px.subarray(y * im.w, (y + 1) * im.w), (im.h - 1 - y) * im.w);
  blit({ ...im, px: flip }, MASTER_RGB, d, im.w);
  const t = new THREE.DataTexture(d, im.w, im.h); // nearest-filtered by default
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
};
/** Pack equally sized indexed images into a cols-wide atlas texture. */
function atlas(imgs: Ix[], cols: number) {
  const { w, h } = imgs[0], c = document.createElement('canvas');
  c.width = cols * w; c.height = Math.ceil(imgs.length / cols) * h;
  const d = new ImageData(c.width, c.height);
  imgs.forEach((im, i) => blit(im, MASTER_RGB, d.data, c.width, (i % cols) * w, Math.floor(i / cols) * h));
  c.getContext('2d')!.putImageData(d, 0, 0);
  return pixelTex(c);
}

function badgeTexture(text: string) {
  const c = document.createElement('canvas');
  c.width = 48; c.height = 10; // 1 texel = 1 buffer pixel (see the badge's scale)
  const g = c.getContext('2d')!;
  g.font = 'bold 7px Georgia, serif';
  const w = Math.min(46, Math.ceil(g.measureText(text).width) + 4), x = 24 - (w >> 1);
  g.fillStyle = MASTER[0]; g.fillRect(x, 0, w, 10);
  g.fillStyle = MASTER[22]; g.fillRect(x, 0, w, 1); g.fillRect(x, 9, w, 1); g.fillRect(x, 0, 1, 10); g.fillRect(x + w - 1, 0, 1, 10);
  g.fillStyle = text.includes('PSN') ? '#9fe07a' : text.includes('IMM') ? '#e06cff' : '#ffd84a';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 24, 5.5);
  return pixelTex(c);
}

/** The glow of a whole sheet (unit or combo) on the same frame grid, each frame 2 px wider all round (glowSheet). */
function glowTex(c: HTMLCanvasElement) {
  const g = glowSheet(c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data, c.width, c.height, FW, FH), tex = new THREE.DataTexture(g.data, g.w, g.h); // nearest-filtered by default
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  tex.repeat.set(FW / c.width, FH / c.height);
  return tex;
}
/** The violet glow of a Plume-bound unit: a second billboard over its sprite. userData.own: its map, but for a combo move in a Soul Crush, or a spell. */
function haloSprite(sheet: Sheet) {
  const tex = glowTex(sheet.canvas), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  s.scale.set((FW + 2 * GLOW_PAD) * PX, (FH + 2 * GLOW_PAD) * PX, 1);
  s.userData.own = tex;
  return s;
}

/** A scenery material: the vertex attribute haze = (how far the land has dissolved 0..1, brightness). Both, and the sinking of everything into the mist below y = -1, go in stippled steps on the
 *  texture's own pixels: first the haze's colour, then holes that show the painted backdrop, so the land has no edge. corner (billboards only): offset from the foot in the screen plane. */
function hazy<M extends THREE.MeshToonMaterial | THREE.MeshBasicMaterial>(mat: M, place: Place, mode: 'land' | 'board' | 'mist' = 'land'): M {
  const mist = mistAt(place), [r, g, b] = MASTER_RGB[hazeOf(place)].map(v => (v / 255).toFixed(4));
  mat.customProgramCacheKey = () => `haze${mode}${place}`;
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', `attribute vec2 haze; attribute vec2 corner; varying vec2 vHaze; varying vec3 vAt;\nvoid main() { vHaze = haze; vAt = position;`)
      .replace('#include <project_vertex>', `#include <project_vertex>${mode === 'board' ? '\nmvPosition.xyz += vec3(corner, 0.3); vAt.y += corner.y; gl_Position = projectionMatrix * mvPosition;' : ''}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', `varying vec2 vHaze; varying vec3 vAt;
        const int B4[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
        void main() {
          ivec2 tx = ivec2(${mode === 'mist' ? 'gl_FragCoord.xy' : 'floor(vMapUv * vec2(textureSize(map, 0)))'}) & 3;
          float dith = (float(B4[tx.y * 4 + tx.x]) + 0.5) / 16.0;
          ${mode === 'mist' ? `float r = length(vAt.xz); if (dith < max((r - ${mist.from.toFixed(1)}) / ${(mist.to - mist.from).toFixed(1)}, (${(mist.gap + 3.5).toFixed(1)} - r) / 3.5)) discard;` : `float gone = max(vHaze.x, clamp((-0.6 - vAt.y) / 6.0, 0.0, 1.0));
          if (dith < (gone - 0.45) / 0.55) discard;`}`)
      .replace('#include <fog_fragment>', '#ifdef USE_FOG\ngl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, min(0.6, smoothstep(fogNear, fogFar, vFogDepth)));\n#endif') // the far side of the ring stays land, not a flat shape
      .replace('#include <dithering_fragment>', mode === 'mist' ? '' : `
          gl_FragColor.rgb *= vHaze.y;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(${r}, ${g}, ${b}), min(1.0, floor(gone * 1.7 * 5.0 + dith) / 5.0));`);
  };
  return mat;
}

/** Steps into its vanishing a unit is (backwards while it comes in). */
const vanished = (e: SpriteEntry) => (e.vanish!.back ? FEATHERED - e.vanish!.f : e.vanish!.f);
type Quads = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
/** Geometry for up to n coloured quads, refilled every step. */
function quadGeo(n: number) {
  const geo = new THREE.BufferGeometry(), attr = (k: number) => new THREE.BufferAttribute(new Float32Array(n * 4 * k), k).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', attr(3)).setAttribute('uv', attr(2)).setAttribute('color', attr(4));
  return geo.setIndex(Array.from({ length: n }, (_, i) => [0, 1, 2, 2, 1, 3].map(v => i * 4 + v)).flat());
}
/** The farewell's blood: what lies on the ground is drawn beneath the chosen, what flies above it; red is the crimson copy of its sprite, faded in over it. */
interface Blood { red: THREE.Sprite; ground: Quads; air: Quads; flow: ReturnType<typeof bleed> }

/** A running Destiny Plume cinematic, or (with home) the farewell of the chosen after the battle, or (with crush) a Soul Crush, whose e is the target. fx rides on the camera (its units are world units in the screen plane), so pan, zoom and Q/E cannot break it. */
interface Cine {
  e: SpriteEntry; f: number; end: number; at: (f: number) => CineState; done: () => void;
  steady: number; // until this frame the chosen hangs still while the ground quakes
  cueAt: number; cue?: (skipped: boolean) => void; // called once: at frame cueAt (the explosion / the fall), or by a skip
  home?: { zoom: number; pan: THREE.Vector2; to: number }; // farewell: the player's camera, to come back to, and the zoom of the close-up
  blood?: Blood; // farewell: until its end or a skip
  crush?: { from: number; on: (f: number) => void; souls: number; to: { x: number; y: number } | null }; // from: its first frame; on: called on every step; to: the Sin meter (toView pixels), if souls fly there
  lit: SpriteEntry[]; // the figures above the dark: e, and in a Soul Crush the band after it
  fx: THREE.Group;
  dark: Quads; rim: Quads; white: Quads;
  quads: Quads; n: number; // runes and smoke: one mesh of glyph quads, n used
}
/** The stage of a leader's own Soul Crush (crush-cine.ts): a scene of its own on the same renderer, 1 world unit = 1 stage pixel, drawn in renderOrder without depth. Built once per leader and kept. */
interface Kit {
  scene: THREE.Scene; cam: THREE.OrthographicCamera; // the camera's left bottom corner is its position
  sheet: { tex: THREE.Texture; cols: number; rows: number; count: number; cell: number };
  leader: THREE.Sprite; target: THREE.Sprite; shadows: THREE.Sprite[]; // shadows: the leader's, the target's
  layers: Record<StageLayer, Quads>; white: Quads; black: Quads; inks: THREE.Color[];
}
/** One playing on it. f: the frame on show; e: the target, whose own texture its figure borrows (worn: how the world left it); done gets the frame it was skipped at, or null. */
interface Staged { kit: Kit; cine: CrushCine; f: number; shot: Shot; e: SpriteEntry; worn: { repeat: THREE.Vector2; offset: THREE.Vector2 }; slain: boolean; bead: boolean; on: (f: number) => void; done: (cut: number | null) => void }
const QUADS = 2 * RUNES.length + SMOKE.length;
const TO_GOLD = [3.9, 3.9, 0.26]; // turns the violet of a halo sheet (linear light) into flame gold

// at = feet position on the tile; the sprite itself sits DEPTH_BIAS toward the camera along the view axis (invisible in an
// orthographic view) so the billboard's head is not swallowed by a higher tile behind it.
// ponytail: the bias also lets a feet-level sliver poke over a 1-level ledge in front; fine at these heights.
interface SpriteEntry {
  s: THREE.Sprite; tex: THREE.Texture; sheet: Sheet; unit: Unit; badge: THREE.Sprite; badgeKey: string;
  at: THREE.Vector3; tile: number; path: number[]; seg: { from: THREE.Vector3; to: THREE.Vector3; u: number } | null;
  anim: Anim; f: number; walkF: number; hitIn: number; flash: number; mended: number; frame: number; phase: number; opacity: number; glow: number; halo: THREE.Sprite | null; // f: frames into the current anim; hitIn: steps until the victim's recoil; flash, mended: red / green tint steps left
  move: number; combo: { tex: THREE.Texture; shadow: THREE.Sprite; moves: ComboMove[]; canvas: HTMLCanvasElement; glow?: THREE.Texture } | null; // move: the combo's row that plays instead of the plain attack while anim is 'attack' (-1: none); shadow: stays on the tile while the move lifts the figure; glow: its halo sheet, made for the first Soul Crush
  cut: { move: number; f: number } | null; // the combo move the current one cut short, and the frame it had come to
  vanish: { f: number; back: boolean } | null; // the last scene: glows, fades out in white feathers and is gone (f counts up to FEATHERED), or comes back the same way (back: time runs the other way)
}

/** The combo move a Soul Crush shows: the last; -1, the plain attack, for whoever has none, and for a caster: a spell (casts.ts) is too long to land with the others' blows. */
const finisher = (c: SpriteEntry['combo']) => (c && !c.moves.at(-1)!.cast ? c.moves.length - 1 : -1);
const GREEN = new THREE.Color('#c4ffae'); // the tint of a unit whose wounds close

export class View {
  renderer = new THREE.WebGLRenderer({ antialias: false });
  scene = new THREE.Scene();
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  private yaw = Math.PI / 4;
  private yawFrom = Math.PI / 4;
  private yawTo = Math.PI / 4;
  private yawF = ANIM_LEN; // steps into the current turn (ANIM_LEN = settled)
  private shakeF = 0; private shakeX = 0; private shakeY = 0;
  private quakeX = 0; private quakeY = 0; // the Plume's ground shake: whole buffer pixels in the screen plane, apart from the hit shake
  private cine: Cine | null = null;
  private stage: Staged | null = null; // while it plays, the world stands still and is not drawn
  private kits = new Map<string, Kit>(); // by the leader's id
  private frame = 0; // global 30 fps step counter
  private acc = 0;
  private world = new THREE.Group();
  private tiles: THREE.Mesh[] = [];
  private overlays: { fill: THREE.Mesh; frame: THREE.Mesh; base: number }[] = [];
  private hoverMark: THREE.Group;
  private selMark: THREE.Group;
  private selTile: number | null = null;
  private selArrow: THREE.Sprite;
  private pan = new THREE.Vector2(); // touch drag: screen-plane camera offset in world units
  private zoom = 1; // touch zoom: integer multiplier of the fit scale
  private cssPerPx = 1; // CSS pixels per buffer pixel (n / devicePixelRatio)
  private sized = ''; private fitted = ''; // the window (and zoom) the buffer, and the world's view and sky, were last made for
  private flip = false; // true when Q/E turned the view so the sides face the other way: every sheet is mirrored
  private sprites = new Map<string, SpriteEntry>();
  private blows: { v: SpriteEntry | undefined; left: number; land: () => void }[] = []; // combo blows on their way, steps left until they land
  private shots: { a: SpriteEntry; v: SpriteEntry; move: ComboMove; f: number }[] = []; // arrows (and wings) of the combo moves being played; f: the move's frame
  private shotQuads: Quads[]; // [what lies behind its archer, what lies in front], in the screen plane like a Cine's fx; made once, refilled every step
  private shotInks = INKS.map(c => new THREE.Color(c));
  private spells: { a: SpriteEntry; v: SpriteEntry; bead: boolean; kind: Spell | null; f: number }[] = []; // spells being cast (casts.ts), or (kind null) an ally v being mended (circle, light, motes: mend.ts); bead: the caster was Plume-bound as they began
  private spellQuads: Quads; // one mesh like shotQuads, but every quad has its own depth
  private spellInks = new Map([MEND_INKS, ...Object.values(SPELLS).map(k => k.inks)].map(inks => [inks, inks.map(c => new THREE.Color(c))]));
  private props: { s: THREE.Sprite; tile: number }[] = [];
  private gondul: { s: THREE.Sprite; tex: THREE.Texture; tile: number; hover: Hover; fixed: boolean; fade: number; want: number } | null = null; // scenery, not a unit: never picked. Stage 3: always there on the pillar nobody can reach. Stages 1-2: fades in on a free tile while she talks (`gondul()`)
  private seat: { s: THREE.Sprite; tile: number; fade: number } | null = null; // the throne of the last scene: scenery, never picked
  private queen: { s: THREE.Sprite; tex: THREE.Texture; tile: number; haunt: Haunt } | null = null; // Hel in a stage's opening scene: scenery as well, there only while people talk
  private drop = 0; // buffer pixels the picture is lowered by while the dialogue box would cover Gondul or Hel
  /** Height in CSS px that the dialogue box covers at the top of the screen now (0 = none); set by main. */
  covered = () => 0;
  private around: Surround | null = null; // the scenery round the grid (surround.ts): decoration, never in `tiles`, so never picked
  private land: Place = 0;
  private drift: { tex: THREE.Texture; every: number }[] = []; // clouds and mist: one texel every so many steps
  private sky: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; // the clouds in front of the painted backdrop; rides on the camera
  private motes!: THREE.Points;
  private moteFall = 0.35;
  private grid!: Grid;
  private raycaster = new THREE.Raycaster();
  private toonRamp: THREE.DataTexture;
  private hemi = new THREE.HemisphereLight(0xd8c8a8, 0x3a2a1a, 1.3);
  private sun = new THREE.DirectionalLight(0xffe2b0, 2.1);

  constructor(host: HTMLElement) {
    this.renderer.domElement.style.imageRendering = 'pixelated';
    host.appendChild(this.renderer.domElement);
    this.scene.background = new THREE.Color(FOG);
    this.scene.fog = new THREE.Fog(FOG, 20, 38);
    this.sun.position.set(-3, 12, 7); // from the upper left of the default view: matches the sprites' light
    this.scene.add(this.hemi, this.sun, this.world);
    this.toonRamp = new THREE.DataTexture(new Uint8Array([110, 180, 255]), 3, 1, THREE.RedFormat);
    this.toonRamp.magFilter = this.toonRamp.minFilter = THREE.NearestFilter;
    this.toonRamp.needsUpdate = true;
    const goldMark = (fill: number) => {
      const g = new THREE.Group();
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.96), unlit(GOLD, fill));
      const fr = new THREE.Mesh(frameGeo(0.5, 0.4), unlit(GOLD, 1));
      f.renderOrder = fr.renderOrder = 3;
      g.add(f, fr);
      g.rotation.x = -Math.PI / 2;
      g.visible = false;
      this.scene.add(g);
      return g;
    };
    this.hoverMark = goldMark(0.18);
    this.selMark = goldMark(0.3);
    // a small bobbing pixel arrow over the selected unit, so a unit half hidden behind another still shows it is the one selected
    const ac = document.createElement('canvas'), ag = ac.getContext('2d')!;
    ac.width = 7; ac.height = 5;
    ['0000000', '0GGGGG0', '.0GGG0.', '..0G0..', '...0...'].forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch !== '.') { ag.fillStyle = MASTER[ch === '0' ? 0 : 22]; ag.fillRect(x, y, 1, 1); }
    }));
    this.selArrow = new THREE.Sprite(new THREE.SpriteMaterial({ map: pixelTex(ac), transparent: true, depthTest: false, fog: false }));
    this.selArrow.scale.set(7 * PX, 5 * PX, 1);
    this.selArrow.center.set(0.5, 0);
    this.selArrow.renderOrder = 6;
    this.selArrow.visible = false;
    this.scene.add(this.selArrow);
    [this.spellQuads, ...this.shotQuads] = [3000, 1600, 1600].map(n => {
      const m = new THREE.Mesh(quadGeo(n), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
      m.frustumCulled = false;
      m.geometry.setDrawRange(0, 0); // empty but never hidden: its shader is compiled long before the first shot
      this.scene.add(m);
      return m;
    });
    this.sky = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ alphaTest: 0.5, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
    this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.sky.visible = false; // drawn first, over the backdrop and under the whole world
    this.scene.add(this.sky);
    this.spellQuads.renderOrder = 4; // over the marked tiles, under a Soul Crush's dark
    // window resize covers rotation and most URL-bar changes; the visual viewport catches the rest on mobile browsers
    addEventListener('resize', () => this.resize());
    visualViewport?.addEventListener('resize', () => this.resize());
    this.resize();
    // Time-based animation with a clamped delta; nothing advances while the tab is hidden, and the clock resets on return.
    let last = performance.now();
    document.addEventListener('visibilitychange', () => { last = performance.now(); });
    const loop = (now: number) => {
      if (!document.hidden) this.tick(Math.min(0.1, Math.max(0, (now - last) / 1000)));
      last = now;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /** Integer upscale n (see viewScale: the largest that shows the whole map; 3 on a 1280x800 desktop); the camera then maps exactly 1 buffer
   *  pixel to PX. The real devicePixelRatio keeps n device pixels per buffer pixel, so pixels stay crisp at any DPR. */
  private resize() {
    const on = this.stage, dpr = devicePixelRatio || 1, n = on ? shotScale(innerWidth, innerHeight, dpr, on.shot.w, on.shot.h) : viewScale(innerWidth, innerHeight, dpr, 1 / PX) * this.zoom, key = `${innerWidth}x${innerHeight}@${dpr}x${this.zoom}`, now = on ? `${key} ${n}` : key;
    if (now === this.sized) return;
    this.sized = now;
    this.cssPerPx = n / dpr;
    const bw = Math.ceil((innerWidth * dpr) / n), bh = Math.ceil((innerHeight * dpr) / n); // exact n x n blocks: CSS size = buffer x n (a hair past the window; body clips)
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(bw, bh, false);
    Object.assign(this.renderer.domElement.style, { width: `${(bw * n) / dpr}px`, height: `${(bh * n) / dpr}px` });
    if (on) { // the world's own view waits
      Object.assign(on.kit.cam, { left: 0, right: bw, bottom: 0, top: bh });
      return on.kit.cam.updateProjectionMatrix();
    }
    Object.assign(this.camera, { left: (-bw * PX) / 2, right: (bw * PX) / 2, top: (bh * PX) / 2, bottom: (-bh * PX) / 2 });
    this.camera.updateProjectionMatrix();
    if (key === this.fitted) return; // back from a stage: nothing has changed
    this.fitted = key;
    this.paintSky();
    if (this.motes) (this.motes.material as THREE.PointsMaterial).size = 2 / this.renderer.getPixelRatio();
    queueMicrotask(() => this.onViewChange?.());
  }

  /** The painted distance, exactly as large as the buffer; it belongs to the screen and stays put when the view turns, pans or shakes. */
  private paintSky() {
    if (!this.grid) return;
    const w = this.camera.right * 2 / PX, h = this.camera.top * 2 / PX, old = this.scene.background;
    this.scene.background = ixTex(backdrop(this.land, Math.round(w), Math.round(h)));
    if (old instanceof THREE.Texture) old.dispose();
    const map = this.sky.material.map!;
    map.repeat.x = Math.round(w) / CLOUD_W;
    this.sky.geometry.dispose();
    this.sky.geometry = new THREE.PlaneGeometry(w * PX, CLOUD_H * PX).translate(((Math.round(w) & 1) * PX) / 2, (Math.round(h * (0.5 - HORIZON)) - 4) * PX, -1);
    this.sky.visible = true;
  }

  /** Touch drag: slide the camera in the screen plane, a few tiles at most each way. */
  panBy(dx: number, dy: number) {
    if (this.cine?.home || this.stage) return; // they hold the camera
    const k = PX / this.cssPerPx;
    this.setPan(this.pan.x - dx * k, this.pan.y + dy * k);
  }
  private setPan(x: number, y: number) {
    const l = panLimit(this.camera.right, this.camera.top); // the camera half extents are the view's half size in world units
    this.pan.set(Math.max(-l.x, Math.min(l.x, x)), Math.max(-l.y, Math.min(l.y, y)));
  }

  get zoomLevel() { return this.zoom; }
  /** One zoom step (dir +1 in, -1 out) about the screen point (cx, cy) in CSS px; the point under the fingers stays put. Returns whether it changed. */
  zoomBy(dir: number, cx = innerWidth / 2, cy = innerHeight / 2) {
    const z = Math.max(1, Math.min(ZOOM_MAX, this.zoom + dir));
    if (z === this.zoom || this.cine?.home || this.stage) return false;
    const k1 = PX / this.cssPerPx;
    this.zoom = z;
    this.resize();
    const p = zoomPan(this.pan, { x: cx - innerWidth / 2, y: cy - innerHeight / 2 }, k1, PX / this.cssPerPx);
    this.setPan(p.x, p.y);
    return true;
  }

  private pos(x: number, y: number) {
    return new THREE.Vector3(x - this.grid.w / 2 + 0.5, (this.grid.height[y * this.grid.w + x] + 1) * STEP, y - this.grid.h / 2 + 0.5);
  }
  private tilePos(i: number) { return this.pos(i % this.grid.w, Math.floor(i / this.grid.w)); }

  /** The scenery ring: columns merged into one mesh (tops, faces with their overhanging lips), trees and stones into a second (billboards turned by the shader), a sheet of mist below. Four draw calls. */
  private landscape(seed: number, place: Place) {
    const { grid, world } = this, ring = this.around = surround(grid, seed, place), { cells, at } = ring;
    const level = (x: number, y: number) => (x >= 0 && y >= 0 && x < grid.w && y < grid.h ? grid.height[y * grid.w + x] : at(x, y)?.h ?? FLOOR);
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], haze: number[] = [], corner: number[] = [], index: number[][] = [[], []];
    const quad = (m: number, p: number[][], n: number[], t: number[], hz: number[]) => { // corners tl, tr, bl, br; t: u0, v0 (top), u1, v1 (bottom)
      const o = pos.length / 3;
      for (const [i, c] of p.entries()) { pos.push(...c); nor.push(...n); uv.push(i & 1 ? t[2] : t[0], i > 1 ? t[3] : t[1]); haze.push(...hz); }
      index[m].push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    };
    const mesh = (mats: THREE.Material[]) => {
      const geo = new THREE.BufferGeometry(), attr = (a: number[], k: number) => new THREE.BufferAttribute(new Float32Array(a), k);
      geo.setAttribute('position', attr(pos, 3)).setAttribute('normal', attr(nor, 3)).setAttribute('uv', attr(uv, 2)).setAttribute('haze', attr(haze, 2));
      if (corner.length) geo.setAttribute('corner', attr(corner, 2));
      geo.setIndex(index.flat());
      mats.forEach((_, i) => geo.addGroup(i ? index[0].length : 0, index[i].length, i));
      const m = new THREE.Mesh(geo, mats);
      m.frustumCulled = false;
      world.add(m);
      for (const a of [pos, nor, uv, haze, corner, ...index]) a.length = 0;
    };
    const dim = (d: number) => 0.74 - 0.34 * Math.min(1, d / RING); // darker than the playable ground, more so toward the screen's edge
    const N4 = [[-1, 0], [0, -1], [1, 0], [0, 1]], cols = Math.ceil(Math.sqrt(cells.length)), rows = Math.ceil(cells.length / cols), tops = cells.map(c => {
      const hs = N4.map(([a, b]) => level(c.x + a, c.y + b) - c.h);
      return landTop(place, c, seed, hs.map(v => v > 0), hs.map(v => v < 0));
    });
    const side = faces(place, seed), W = side.w, H = side.h;
    cells.forEach((c: Cell, i) => {
      const x = c.x - grid.w / 2, z = c.y - grid.h / 2, y = (c.h + 1) * STEP, hz = [c.fade, dim(c.d)], cx = i % cols, cy = Math.floor(i / cols);
      quad(0, [[x, y, z], [x + 1, y, z], [x, y, z + 1], [x + 1, y, z + 1]], [0, 1, 0], [cx / cols, 1 - cy / rows, (cx + 1) / cols, 1 - (cy + 1) / rows], hz);
      N4.forEach(([a, b], e) => {
        const to = level(c.x + a, c.y + b);
        if (to >= c.h || (place === 1 && to === FLOOR)) return; // (the fen has no cliffs: its water just ends in the mist)
        const m = Math.max(0, FACES.indexOf(c.kind)), low = (to + 1) * STEP, o = 0.006, k = a ? c.y : c.x, u0 = (m * FACE_W + (((k % 4) + 4) % 4) * TILE) / W, u1 = u0 + TILE / W, V = (yy: number) => 1 - ((CEIL + 1) * STEP - yy) * TILE / H;
        const px = a > 0 ? x + 1 : x, pz = b > 0 ? z + 1 : z, L = e === 0 ? [px, z] : e === 1 ? [x + 1, pz] : e === 2 ? [px, z + 1] : [x, pz], R = e === 0 ? [px, z + 1] : e === 1 ? [x, pz] : e === 2 ? [px, z] : [x + 1, pz];
        const face = (d: number, y1: number, y0: number, t: number[]) => quad(1, [[L[0] + a * d, y1, L[1] + b * d], [R[0] + a * d, y1, R[1] + b * d], [L[0] + a * d, y0, L[1] + b * d], [R[0] + a * d, y0, R[1] + b * d]], [a, 0, b], t, hz);
        face(0, y, low, [u0, V(y), u1, V(low)]);
        const lip = Math.min(LIP_H, (y - low) * TILE);
        if (c.kind !== 'low') face(o, y, y - lip / TILE, [u0, 1 - FACE_H / H, u1, 1 - (FACE_H + lip) / H]);
      });
    });
    const toon = (map: THREE.Texture) => hazy(new THREE.MeshToonMaterial({ map, gradientMap: this.toonRamp, alphaTest: 0.5 }), place);
    mesh([toon(atlas(tops, cols)), toon(ixTex(side))]);
    // trees, stones, wrecks: every distinct picture once in one strip
    const art = new Map<string, { im: Ix; u: number }>();
    let w = 0, h = 1;
    for (const p of ring.props) if (!art.has(p.kind + p.seed)) { const im = propPixels(p.kind, p.seed * 7 + 1, place); art.set(p.kind + p.seed, { im, u: w }); w += im.w; h = Math.max(h, im.h); }
    if (w) {
      const strip: Ix = { w, h, px: new Int16Array(w * h).fill(-1) };
      for (const { im, u } of art.values()) for (let y = 0; y < im.h; y++) strip.px.set(im.px.subarray(y * im.w, (y + 1) * im.w), y * w + u);
      for (const p of ring.props) {
        const { im, u } = art.get(p.kind + p.seed)!, foot = [p.x + 0.5 - grid.w / 2, (p.h + 1) * STEP, p.y + 0.5 - grid.h / 2], l = (-im.w / 2) * PX, t = (im.h - 2) * PX;
        quad(0, [foot, foot, foot, foot], [0, 1, 0], [u / w, 1, (u + im.w) / w, 1 - im.h / h], [p.fade, dim(p.d) * 0.95]);
        corner.push(l, t, -l, t, l, -2 * PX, -l, -2 * PX);
      }
      mesh([hazy(new THREE.MeshBasicMaterial({ map: ixTex(strip), alphaTest: 0.5 }), place, 'board')]);
    }
    const sea = ixTex(mistSea(place)), size = 4 * MIST / TILE, puff = ixTex(clouds(place));
    sea.wrapS = sea.wrapT = puff.wrapS = THREE.RepeatWrapping;
    sea.repeat.set(4, 4);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2).translate(0, mistAt(place).y, 0), hazy(new THREE.MeshBasicMaterial({ map: sea, alphaTest: 0.5, fog: false }), place, 'mist'));
    world.add(plane);
    this.sky.material.map?.dispose();
    this.sky.material.map = puff; this.sky.material.needsUpdate = true;
    this.drift = [{ tex: puff, every: 5 }, { tex: sea, every: 9 }];
  }

  /** place: the land around the grid, by default the stage's own (the training yard has its own land but stage 1's tiles). */
  build(grid: Grid, units: Unit[], seed: number, stage = 0, place = stage as Place) {
    this.endStage(true);
    this.endCine();
    this.blows = []; this.shots = []; this.spells = [];
    for (const e of this.sprites.values()) if (e.combo) for (const t of [e.tex, e.combo.tex, e.combo.glow, e.halo?.userData.own as THREE.Texture | undefined]) t?.dispose(); // the sheets its sprite and halo do not wear now are not in the world
    // free the last build's GPU memory. Kept: the toon ramp (a gradientMap, not a map) and the one geometry that three shares between all sprites
    this.world.traverse(o => {
      const { geometry, material } = o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial | THREE.MeshBasicMaterial[]>;
      if (!(o instanceof THREE.Sprite)) geometry?.dispose();
      for (const m of material ? [material].flat() : []) { m.map?.dispose(); m.dispose(); }
    });
    this.world.clear();
    this.sprites.clear();
    this.tiles = []; this.overlays = []; this.props = []; this.seat = null;
    this.grid = grid;
    this.land = place;
    this.landscape(seed, place);
    this.paintSky();
    this.pan.set(0, 0);
    if (this.zoom !== 1) { this.zoom = 1; this.resize(); }
    const r = rng(seed), outline = new THREE.MeshBasicMaterial({ color: 0x120c08, side: THREE.BackSide });
    const fillGeo = new THREE.PlaneGeometry(0.9, 0.9), ringGeo = frameGeo(0.46, 0.38), n = grid.w * grid.h;
    // textures: one atlas of tile tops and one of side strips, built once per stage
    const kind = (i: number): TileKind => grid.height[i] === 0 ? 'low' : neighbours(grid, i).every(j => grid.height[j] <= grid.height[i] - 2) ? 'rock' : 'ground';
    const higher = (x: number, y: number, i: number) => x >= 0 && y >= 0 && x < grid.w && y < grid.h && grid.height[y * grid.w + x] > grid.height[i];
    const tops: Ix[] = [], sides: Ix[] = [];
    const look = place === HALL ? 3 : stage; // the hall's own floor
    for (let i = 0; i < n; i++) {
      const x = i % grid.w, y = Math.floor(i / grid.w), top = tileTop(look, kind(i), x, y, seed, [higher(x - 1, y, i), higher(x, y - 1, i), higher(x + 1, y, i), higher(x, y + 1, i)]), rug = place === HALL ? runner(x, y) : null;
      tops.push(rug ? carpet(top, rug.edge, rug.fringe, seed + i) : top);
      sides.push(tileSide(look, kind(i), seed + i * 31));
    }
    const mat = (map: THREE.Texture) => new THREE.MeshToonMaterial({ map, gradientMap: this.toonRamp });
    const topM = mat(atlas(tops, grid.w)), sideM = mat(atlas(sides, grid.w));
    const TW = grid.w * TILE, TH = grid.h * TILE, SH = grid.h * SIDE_H;
    for (let i = 0; i < n; i++) {
      const x = i % grid.w, y = Math.floor(i / grid.w), top = (grid.height[i] + 1) * STEP, levels = grid.height[i] + 1;
      const geo = new THREE.BoxGeometry(1, top, 1), uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let v = 0; v < 24; v++) { // faces px, nx, py, ny, pz, nz: 4 vertices each; py = top
        const f = v >> 2, u0 = uv.getX(v), v0 = uv.getY(v);
        if (f === 2) uv.setXY(v, ((x + u0) * TILE) / TW, 1 - ((y + 1 - v0) * TILE) / TH);
        else uv.setXY(v, ((x + u0) * TILE) / TW, 1 - (y * SIDE_H + (1 - v0) * Math.min(SIDE_H, levels * 8)) / SH);
      }
      const m = new THREE.Mesh(geo, [sideM, sideM, topM, sideM, sideM, sideM]);
      m.position.set(x - grid.w / 2 + 0.5, top / 2, y - grid.h / 2 + 0.5);
      m.userData.tile = i;
      const o = new THREE.Mesh(geo, outline);
      o.scale.setScalar(1.035);
      m.add(o);
      const fill = new THREE.Mesh(fillGeo, unlit(0xffffff, 0.4)), frame = new THREE.Mesh(ringGeo, unlit(0xffffff, 0.95));
      for (const ov of [fill, frame]) {
        ov.rotation.x = -Math.PI / 2;
        ov.position.copy(this.pos(x, y)).y += 0.015;
        ov.visible = false;
        ov.renderOrder = 2;
      }
      this.world.add(m, fill, frame);
      this.tiles.push(m); this.overlays.push({ fill, frame, base: 0.4 });
    }
    // drifting motes: ash, fen spores or snow
    const pts = new Float32Array(600);
    for (let i = 0; i < pts.length; i++) pts[i] = (r() - 0.5) * (i % 3 === 1 ? 12 : 16) + (i % 3 === 1 ? 6 : 0);
    const env = ENV[place === HALL ? 3 : stage] ?? ENV[0];
    (this.scene.fog as THREE.Fog).color.setHex(env.fog);
    this.hemi.color.setHex(env.sky); this.hemi.groundColor.setHex(env.ground); this.sun.color.setHex(env.sun);
    this.moteFall = env.fall;
    this.motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pts, 3)),
      new THREE.PointsMaterial({ color: env.mote, size: 2 / this.renderer.getPixelRatio(), transparent: true, opacity: 0.75 }));
    this.world.add(this.motes);
    // props: seeded scatter, at least 2 tiles from every spawn/unit and from each other, pushed toward a tile corner.
    // Decoration only: never picked, never blocking (and see-through when someone stands on the tile).
    const away = [...units.map(u => [u.x, u.y]), ...ALLY_SPAWN, ...ENEMY_SPAWN], placed: number[][] = [], kinds = place === HALL ? [] : STAGE_PROPS[stage] ?? [];
    const order = [...Array(n).keys()].sort((a, b) => hashStr(`${seed}p${a}`) - hashStr(`${seed}p${b}`));
    const perch = place === HALL ? SPOT.gondul : gondulTile(stage, grid), her = gondulSheet();
    this.gondul = null;
    this.drop = 0;
    if (her && (perch !== null || (place === stage && stage < 2))) { // (the training yard has no scene of hers)
      const tex = pixelTex(her.canvas), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.3 }));
      s.scale.set(GW * PX, GH * PX, 1);
      s.visible = perch !== null;
      this.world.add(s);
      this.gondul = { s, tex, tile: perch ?? -1, hover: { row: 'idle', f: 0, low: false }, fixed: perch !== null, fade: perch === null ? 0 : FADE, want: perch === null ? 0 : FADE };
    }
    for (const i of order) {
      if (i === perch) continue;
      const x = i % grid.w, y = Math.floor(i / grid.w), pk = kinds[placed.length % kinds.length];
      if (!pk || placed.length >= 6) break;
      if ([...away, ...placed].some(([ax, ay]) => Math.abs(ax - x) + Math.abs(ay - y) < 2) || (pk !== 'reeds' && grid.height[i] === 0)) continue;
      placed.push([x, y]);
      const art = propSprite(pk, hashStr(`${seed}${i}`) % 4, stage), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pixelTex(art), alphaTest: 0.5, transparent: true }));
      s.center.set(0.5, 2 / art.height);
      s.scale.set(art.width * PX, art.height * PX, 1);
      s.userData.off = new THREE.Vector3(r() < 0.5 ? -0.28 : 0.28, 0, r() < 0.5 ? -0.28 : 0.28);
      this.world.add(s);
      this.props.push({ s, tile: i });
    }
    if (place === HALL) for (const i of SPOT.banners) { // banners stand against the walls
      const art = propSprite('banner', i % 4, 2), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pixelTex(art), alphaTest: 0.5, transparent: true }));
      s.center.set(0.5, 2 / art.height);
      s.scale.set(art.width * PX, art.height * PX, 1);
      s.userData.off = new THREE.Vector3(i % grid.w === 0 ? -0.3 : 0, 0, i % grid.w === 0 ? 0 : -0.3); // pushed to the wall
      this.world.add(s);
      this.props.push({ s, tile: i });
    }
    const cold = helSheet(), pit = place === HALL ? SPOT.hel : place === stage ? helTile(grid, [...units.map(u => [u.x, u.y]), ...placed, ...(perch === null ? [] : [[perch % grid.w, Math.floor(perch / grid.w)]])]) : null; // the training yard has no opening of hers
    this.queen = null;
    if (pit !== null && cold) {
      const tex = pixelTex(cold.canvas), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.3 }));
      s.scale.set(HW * PX, HH * PX, 1);
      s.visible = false;
      this.world.add(s);
      this.queen = { s, tex, tile: pit, haunt: { row: null, f: 0, back: false, want: 'gone' } };
    }
    for (const u of units) {
      const sheet = unitSheet(u.cls, hashStr(u.id + u.name), u.team, u.name), tex = pixelTex(sheet.canvas);
      tex.repeat.set(1 / ANIM_LEN, 1 / ANIM_ROWS.length);
      // alphaTest: the empty quad must not write depth and cut the tile highlights behind it (the shadow, alpha ~0.35, still draws)
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.3 }));
      s.center.set(u.team === 'enemy' ? 1 - FOOT_X : FOOT_X, SPRITE_FOOT); // feet on the tile centre
      s.scale.set(FW * PX, SPRITE_H, 1);
      const at = this.pos(u.x, u.y);
      s.position.copy(at);
      const badge = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, fog: false }));
      badge.scale.set(48 * PX, 10 * PX, 1);
      badge.center.set(0.5, 0);
      badge.renderOrder = 5; // follows the sprite's head in tick()
      badge.visible = false;
      this.world.add(s, badge);
      const moves = u.team === 'ally' ? comboSheet(u.name) : undefined, shadow = moves && new THREE.Sprite(new THREE.SpriteMaterial({ map: pixelTex(moves.shadow), transparent: true, alphaTest: 0.3 }));
      if (shadow) { shadow.scale.copy(s.scale); shadow.visible = false; this.world.add(shadow); }
      this.sprites.set(u.id, { s, tex, sheet, unit: u, badge, badgeKey: '', at, tile: u.y * grid.w + u.x, path: [], seg: null, anim: 'idle', f: 0, walkF: 0, hitIn: 0, flash: 0, mended: 0, frame: 0, phase: Math.floor(r() * ANIM_LEN), opacity: 1, glow: 0, halo: null,
        move: -1, cut: null, vanish: null, combo: moves && shadow ? { tex: pixelTex(moves.canvas), shadow, moves: moves.moves, canvas: moves.canvas } : null });
    }
  }

  /** Units whose tile changed walk there along a terrain path (height step <= 1), animated in tick. */
  sync() {
    for (const e of this.sprites.values()) {
      const to = e.unit.y * this.grid.w + e.unit.x;
      if (to === e.tile) continue;
      const d = pathDist(this.grid, [to]), path: number[] = [];
      for (let cur = e.tile; cur !== to && Number.isFinite(d[cur]) && path.length < 40;) {
        cur = neighbours(this.grid, cur).find(j => d[j] === d[cur] - 1 && Math.abs(this.grid.height[j] - this.grid.height[cur]) <= 1)!;
        path.push(cur);
      }
      if (path.at(-1) !== to) path.push(to); // unreachable by walking (an undo): go straight
      e.path = path; e.tile = to;
    }
  }

  private async until(done: () => boolean) { while (!done()) await new Promise(r => requestAnimationFrame(r)); }
  /** Resolves once every unit has finished walking, attacking, recoiling and (for the slain) falling. */
  settle() {
    const busy = (e: SpriteEntry) => (!!e.vanish && (e.vanish.back || e.vanish.f < FEATHERED)) || e.path.length > 0 || e.hitIn > 0 || e.anim === 'attack' || e.anim === 'hit' || e.anim === 'death';
    return this.until(() => !this.blows.length && !this.spells.length && ![...this.sprites.values()].some(busy));
  }
  /** Resolves once the unit stands on its tile. */
  arrived(id: string) { return this.until(() => !this.sprites.get(id)?.path.length); }
  /** Resolves once every combo blow has landed; whole: once the moves (and the smoke of a spell) have played to their end, too. */
  landed(whole = false) { return this.until(() => !this.blows.length && !(whole && (this.spells.length || [...this.sprites.values()].some(e => e.anim === 'attack' && e.move >= 0)))); }

  /** Grid attack: the attacker plays its 30-frame attack; the victim (if any) recoils, or falls if it is dead, when the blow lands (IMPACT_MS later).
   *  fast (real-time battle phase): skip most of the wind-up so a button press lands within ~0.13 s. */
  strike(attackerId: string, victimId?: string, fast = false) {
    const a = this.sprites.get(attackerId), from = fast ? ATTACK_IMPACT - 3 : 0;
    if (a) { a.anim = 'attack'; a.f = from; a.move = -1; }
    const v = victimId ? this.sprites.get(victimId) : undefined;
    if (v) v.hitIn = ATTACK_IMPACT - from + 1;
  }

  /** Battle phase: the attacker plays move n (from 0) of its combo, whole, unless the next one cuts it short (once its blow has landed: the button's lock sees to that);
   *  without a combo sheet its plain attack, in the same time. The victim recoils as the blow lands (IMPACT_MS later), and onBlow runs in that very step. A victim slain by the rules meanwhile stands until the last blow on its way has landed. */
  combo(attackerId: string, victimId: string, n: number, onBlow: () => void) {
    const a = this.sprites.get(attackerId);
    if (a) a.cut = a.anim === 'attack' && a.move >= 0 && a.f < this.length(a) ? { move: a.move, f: a.f } : null;
    this.strike(attackerId);
    const v = this.sprites.get(victimId);
    if (a) this.play(a, n, v);
    this.blows.push({ v, left: ATTACK_IMPACT + 1, land: onBlow });
  }
  /** Battle phase: like combo(), for a caster, whose spell may strike several times (its timeline: SPELLS in casts.ts): the victim recoils at each impact, onBlow(i) runs in that very step, and it falls with the last at the earliest. */
  cast(casterId: string, victimId: string, onBlow: (i: number) => void) {
    const kind = SPELLS[this.sprites.get(casterId)!.unit.name], v = this.conjure(casterId, victimId, kind);
    kind.impacts.forEach((f, i) => this.blows.push({ v, left: f + 1, land: () => onBlow(i) }));
  }
  /** Field heal (timeline: mend.ts): a circle draws itself under the ally, light comes down on them, and onLand runs in the very step it lands, as they flush green. A healer without a combo sheet makes the plain attack's gesture. */
  mend(healerId: string, allyId: string, onLand: () => void) {
    const v = this.conjure(healerId, allyId, null);
    this.blows.push({ v: undefined, left: MENDED + 1, land: () => { if (v) v.mended = 15; onLand(); } }); // no v: they do not recoil
  }
  private conjure(casterId: string, targetId: string, kind: Spell | null) {
    const a = this.sprites.get(casterId), v = this.sprites.get(targetId);
    this.strike(casterId);
    if (a) this.play(a, kind?.move ?? 0); // Hild's first move is how she mends
    if (a?.combo && a.unit.plumed) a.combo.glow ??= glowTex(a.combo.canvas); // the violet glow stays on the caster meanwhile
    if (a && v) this.spells = [...this.spells.filter(s => s.a !== a), { a, v, bead: a.unit.plumed, kind, f: 0 }];
    return v;
  }
  /** Frames of the attack clip the unit plays or played last. */
  private length({ combo, move }: SpriteEntry) { return combo?.moves[move]?.lift.length ?? ANIM_LEN; }
  /** The attack clip just started is move n (from 0) of its combo, with its arrow, if it has one; without a combo, or for n = -1, the plain attack. */
  private play(a: SpriteEntry, n: number, v?: SpriteEntry) {
    this.shots = this.shots.filter(s => s.a !== a); // the last arrow is home
    a.move = a.combo && n >= 0 ? n % a.combo.moves.length : -1;
    const move = a.combo?.moves[a.move];
    if (move?.shot && v) this.shots.push({ a, v, move, f: 0 }); // the arrow lands in the very step of the blow, so whoever waits for the blows waits for it, too
  }

  /** The last scene: a throne stands on `tile` from now on (it fades in); never picked, gone with the next build(). */
  throne(tile: number) {
    if (this.seat) return;
    const art = propSprite('throne', 0, 2), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pixelTex(art), alphaTest: 0.5, transparent: true }));
    s.center.set(0.5, 2 / art.height);
    s.scale.set(art.width * PX, art.height * PX, 1);
    s.visible = false;
    this.world.add(s);
    this.seat = { s, tile, fade: 0 };
  }
  /** The last scene: the unit glows and dissolves into white feathers (back: it comes out of them again). settle() waits for it. hide() has it gone at once, to come in later. */
  banish(id: string, back = false) { const e = this.sprites.get(id); if (e) e.vanish = { f: 0, back }; }
  hide(id: string) { const e = this.sprites.get(id); if (e) e.vanish = { f: FEATHERED, back: false }; }
  /** Tiles ([x, y]) that scenery stands on, for the last scene to keep clear: props, Gondul's pillar, Hel's tile. */
  reserved() {
    const w = this.grid.w;
    return [...this.props.map(p => p.tile), ...(this.gondul && this.gondul.tile >= 0 ? [this.gondul.tile] : []), ...(this.queen ? [this.queen.tile] : [])].map(i => [i % w, Math.floor(i / w)]);
  }

  /** Gondul (stage 3) lowers her spear toward the party and keeps it there, or raises it again; the move starts when her hover loop comes round. */
  spear(low: boolean) { if (this.gondul) this.gondul.hover.low = low; }

  /** Gondul appears over the field while she talks (stages 1-2; in stage 3 she is always there), or goes again. The tile is chosen when she comes, clear of every living unit and prop. */
  gondulHere(on: boolean) {
    const g = this.gondul;
    if (!g || g.fixed) return; // stage 3: nothing to do
    if (on && g.want === 0) {
      const w = this.grid.w, at = (i: number) => [i % w, Math.floor(i / w)], live = [...this.sprites.values()].filter(e => alive(e.unit));
      const tile = helTile(this.grid, [...live.map(e => [e.unit.x, e.unit.y]), ...this.props.map(p => at(p.tile))]);
      if (tile === null) return;
      g.tile = tile;
    }
    g.want = on ? FADE : 0;
  }

  /** Hel, in a stage's opening scene: she rises if she is not there yet, then does what is asked; 'gone' sends her back down. Resolves at once, or for 'gone' once she has left. */
  async hel(want: HelWant) {
    const q = this.queen;
    if (!q) return;
    q.haunt.want = want;
    if (want === 'gone') await this.until(() => !q.haunt.row || this.queen !== q);
  }

  highlight(tiles: Map<number, Mark>, selected: number | null) {
    this.overlays.forEach((o, i) => {
      const k = tiles.get(i);
      o.fill.visible = o.frame.visible = k !== undefined;
      if (k === undefined) return;
      const st = MARKS[k];
      (o.fill.material as THREE.MeshBasicMaterial).color.setHex(st.color);
      (o.frame.material as THREE.MeshBasicMaterial).color.setHex(st.color);
      o.base = st.fill;
    });
    this.place(this.selMark, selected);
    this.selTile = selected;
  }

  hover(i: number | null) { this.place(this.hoverMark, i); }

  private place(m: THREE.Object3D, i: number | null) {
    m.visible = i !== null && !!this.grid;
    if (m.visible) m.position.copy(this.tilePos(i!)).y += 0.03;
  }

  /** Cursor -> tile. Candidates are the first terrain column hit and the tiles of live units whose hit mask (current frame, the figure grown by 2 px) is hit; the tile nearest the camera wins.
   *  touch: a finger is wider than a sprite, so when that lands on an empty tile, the unit whose body centre is nearest within a finger radius wins instead. */
  pick(cx: number, cy: number, touch = false): number | null {
    if (!this.grid) return null;
    const r = this.renderer.domElement.getBoundingClientRect();
    this.raycaster.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), this.camera);
    const dir = this.camera.getWorldDirection(new THREE.Vector3());
    const depth = (tile: number) => this.tilePos(tile).sub(this.camera.position).dot(dir);
    const cands: { tile: number; depth: number }[] = [];
    const ht = this.raycaster.intersectObjects(this.tiles, false)[0];
    if (ht && !this.buried(ht.point, dir)) cands.push({ tile: ht.object.userData.tile as number, depth: depth(ht.object.userData.tile) });
    const live = [...this.sprites.values()].filter(e => alive(e.unit));
    for (const h of this.raycaster.intersectObjects(live.map(e => e.s), false)) {
      const e = live.find(e => e.s === h.object)!, tile = e.unit.y * this.grid.w + e.unit.x;
      if (!h.uv) continue;
      const x = (e.frame % ANIM_LEN) * FW + Math.min(FW - 1, Math.floor((this.flip ? 1 - h.uv.x : h.uv.x) * FW)), y = Math.floor(e.frame / ANIM_LEN) * FH + Math.min(FH - 1, Math.floor((1 - h.uv.y) * FH));
      if (e.sheet.hit[y * FW * ANIM_LEN + x]) cands.push({ tile, depth: depth(tile) }); // the figure plus a 2 px margin, not the empty quad
    }
    const t = pickNearest(cands);
    if (!touch || (t !== null && live.some(e => e.unit.y * this.grid.w + e.unit.x === t))) return t;
    // ponytail: radius 16-24 CSS px around the body centre; a tap on the near half of a tile beside a unit can go to the unit
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    const bodies = live.map(e => ({ tile: e.unit.y * this.grid.w + e.unit.x, ...this.toScreen(e.s.position.clone().addScaledVector(up, 13 * PX)) }));
    return nearestWithin(cx, cy, bodies, Math.min(24, Math.max(16, 16 * this.cssPerPx))) ?? t;
  }

  /** Is this point of a playable column hidden by the scenery (its buried side, say)? Walks back toward the camera over the scenery's heights. */
  private buried(p: THREE.Vector3, dir: THREE.Vector3) {
    for (let t = 0.02; t < 1.8 * RING; t += 0.1) {
      const c = this.around?.at(Math.floor(p.x - dir.x * t + this.grid.w / 2), Math.floor(p.z - dir.z * t + this.grid.h / 2));
      if (c && p.y - dir.y * t < (c.h + 1) * STEP) return true;
    }
    return false;
  }

  /** A quarter turn over 30 steps (1 s), eased; pressing again mid-turn continues from where the camera is. */
  rotate(dir: number) { this.yawFrom = this.yaw; this.yawTo += (dir * Math.PI) / 2; this.yawF = 0; }
  /** Back to the opening view at once, ending a turn under way (the title page turns the field; the stage after it starts as ever). */
  home() { this.yaw = this.yawTo = Math.PI / 4; this.yawF = ANIM_LEN; this.onViewChange?.(); }
  /** Called once when a Q/E turn has settled and after a resize (main re-picks the tile under the cursor). */
  onViewChange?: () => void;
  /** t seconds of shake (t * 30 frames, amplitude fading out; a 0.25 shake is 7 frames). */
  shake(t = 0.25) { this.shakeF = Math.max(this.shakeF, Math.round(t * FPS)); }

  // ---------- Destiny Plume ----------

  /** The Destiny Plume cinematic (timeline: plume.ts). The chosen's billboard is drawn after the dark / white overlays (renderOrder), so they cover everything
   *  but it. onBurst fires once, at the explosion (or at the skip). Resolves after 9 s or skipPlume(), with everything of it disposed. */
  async plumeCinematic(id: string, onBurst?: (skipped: boolean) => void) {
    await this.settle();
    this.endCine();
    const e = this.sprites.get(id);
    if (!e) return onBurst?.(true);
    this.seek(e);
    await new Promise<void>(done => { this.cine = { ...this.veil([e]), e, f: 0, end: END, at: cineAt, steady: BURST, cueAt: BURST, cue: onBurst, done }; });
  }

  /** Panned out of a zoomed view: bring the unit back. */
  private seek(e: SpriteEntry) {
    const c = this.toView(e.s.position), hw = this.camera.right / PX, hh = this.camera.top / PX;
    if (Math.abs(c.x) > hw - 24 || Math.abs(c.y) > hh - 48) this.setPan(this.pan.x + c.x * PX, this.pan.y + c.y * PX);
  }

  /** The Soul Crush (timeline: crush.ts), after the rules were applied: the band (attacker ids) gathers over the target and strikes it as one; it recoils or, at
   *  hp 0, falls, once. Whoever has a combo strikes with its last move, the others (a caster, and in calm all) with the plain attack. sin: screen point the freed souls fly to (overkill), else they rise and fade. calm: the reduced-motion version. on(f) runs on every step it
   *  reaches. Resolves after 3 s or skipPlume() with everything of it disposed; the value is the frame it was skipped at, or null. */
  async soulCrush(id: string, band: string[], on: (f: number) => void, sin: { x: number; y: number } | null, calm = false) {
    this.endCine();
    const e = this.sprites.get(id), lit = [id, ...band].map(i => this.sprites.get(i)!), from = calm ? HOLD : 0, end = calm ? CALM : CRUSHED;
    if (!e) return null;
    this.seek(e);
    const r = this.renderer.domElement.getBoundingClientRect(), k = this.cssPerPx;
    const to = sin && { x: (sin.x - r.left - r.width / 2) / k, y: (r.top + r.height / 2 - sin.y) / k };
    if (e.anim === 'ko') e.f = 0; // struck when already slain: the body is there for the blow and fades under the last souls
    e.hitIn = Infinity; // not before IMPACT, though its hp are gone already
    if (calm) this.swing(lit, true);
    else for (const { combo } of lit) if (combo && finisher(combo) >= 0) combo.glow ??= glowTex(combo.canvas); // now, while all stands still
    let c!: Cine;
    await new Promise<void>(done => {
      c = this.cine = { ...this.veil(lit, soulGlyphs(), 420), e, f: from, end, at: f => crushAt(f, calm), steady: 0, cueAt: -1, done,
        crush: { from, on, souls: calm ? 0 : (alive(e.unit) ? 14 : 26) + (to ? 6 : 0), to } };
    });
    return c.f > c.end ? null : c.f;
  }
  /** Starts the band's attack clips, each combo's last move among them (whoever still walks is on its tile now); calm: the plain attack, at its blow. */
  private swing([e, ...band]: SpriteEntry[], calm = false) {
    for (const a of band) {
      if (a.path.length) { a.at.copy(this.tilePos(a.tile)); a.path = []; a.seg = null; }
      Object.assign(a, { anim: 'attack', f: calm ? ATTACK_IMPACT : 0, cut: null });
      this.play(a, calm ? -1 : finisher(a.combo), e);
    }
  }

  // ---------- a leader's own Soul Crush, on its own stage (timeline and effects: a CrushCine) ----------

  /** Builds the leader's stage and its shaders ahead of time, once, so that its first frame does not hitch. Does nothing for a leader who has none, or whose sheet did not load. */
  prepareCrush(id: string) {
    const name = this.sprites.get(id)?.unit.name ?? '', cine = CRUSH_CINE[name], art = cine && !this.kits.has(id) ? crushSheet(name) : undefined;
    if (!art) return;
    const scene = new THREE.Scene(), flat = { depthTest: false, depthWrite: false, fog: false, toneMapped: false, transparent: true };
    const add = <O extends THREE.Object3D>(o: O, order: number) => { o.renderOrder = order; o.frustumCulled = false; scene.add(o); return o; };
    const figure = (map: THREE.Texture, order: number, opts = {}) => { // its position is its left bottom corner
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ ...flat, map, alphaTest: 0.5, ...opts }));
      s.center.set(0, 0);
      return add(s, order);
    };
    const tex = pixelTex(art.canvas), leader = figure(tex, 5), target = figure(tex, 3); // (the target's own texture comes with it; any will do for the shader)
    leader.scale.set(art.cell, art.cell, 1); target.scale.set(FW, FH, 1);
    // the backdrop: x = 0 is its middle column, y = 0 its row GROUND from the bottom; it repeats sideways, and its edge rows go on upward and downward
    const back = cine.backdrop(), far = ixTex(back), SIZE = 4096, wall = new THREE.PlaneGeometry(SIZE, SIZE);
    far.wrapS = THREE.RepeatWrapping;
    far.repeat.set(SIZE / back.w, SIZE / back.h);
    far.offset.set(0.5 - SIZE / 2 / back.w, (GROUND - SIZE / 2) / back.h);
    const plane = (order: number, opts: THREE.MeshBasicMaterialParameters) => add(new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(wall, new THREE.MeshBasicMaterial({ ...flat, ...opts })), order);
    plane(0, { map: far, transparent: false });
    const spot = ixTex({ w: 20, h: 4, px: Int16Array.from({ length: 80 }, (_, p) => (((p % 20) - 9.5) / 10) ** 2 + ((Math.floor(p / 20) - 1.5) / 2.1) ** 2 < 1 ? 0 : -1) });
    const layer = (order: number) => { const m = add(new THREE.Mesh(quadGeo(4000), new THREE.MeshBasicMaterial({ ...flat, vertexColors: true })), order); m.geometry.setDrawRange(0, 0); return m; };
    const kit: Kit = {
      scene, cam: new THREE.OrthographicCamera(0, 1, 1, 0, 0.1, 100), sheet: { tex, cols: art.cols, rows: Math.ceil(art.count / art.cols), count: art.count, cell: art.cell },
      leader, target, shadows: [1, 1].map(o => figure(spot, o, { alphaTest: 0 })), layers: { back: layer(2), mid: layer(4), front: layer(6), screen: layer(7) },
      white: plane(8, { color: 0xffffff }), black: plane(9, { color: 0x000000 }), inks: cine.inks.map(c => new THREE.Color(c)),
    };
    this.renderer.compile(scene, kit.cam);
    for (const t of [tex, far, spot]) this.renderer.initTexture(t);
    this.kits.set(id, kit);
  }
  /** Can this leader's own cinematic play? Not without its sheet, nor under reduced motion: then the generic one does. */
  canStage(id: string) { this.prepareCrush(id); return this.kits.has(id) && !matchMedia('(prefers-reduced-motion: reduce)').matches; }

  /** The leader's own Soul Crush, after the rules were applied: the battlefield stands still and out of sight while cine plays on its stage. on(f) runs on every frame, once it is placed (stageScreen() is right then).
   *  Resolves with null, or with the frame it was skipped at, the battlefield back in view: a slain target lies there if the whole of it was seen, any other recoils or falls now. */
  leaderCrush(targetId: string, leaderId: string, cine: CrushCine, on: (f: number) => void): Promise<number | null> {
    this.prepareCrush(leaderId);
    this.endCine();
    const kit = this.kits.get(leaderId), e = this.sprites.get(targetId);
    if (!kit || !e) return Promise.resolve(null);
    kit.target.material.map = e.tex;
    return new Promise(done => {
      this.stage = { kit, cine, f: -1, shot: cine.shotAt(0), e, worn: { repeat: e.tex.repeat.clone(), offset: e.tex.offset.clone() }, slain: !alive(e.unit), bead: !!this.sprites.get(leaderId)?.unit.plumed, on, done };
      this.stepStage(); // the first frame is there before anything is drawn again
    });
  }

  /** A point of the stage (stage pixels) on the screen, in CSS px. */
  stageScreen(x: number, y: number) {
    const { position: p, top } = this.stage!.kit.cam, r = this.renderer.domElement.getBoundingClientRect(), k = this.cssPerPx;
    return { x: r.left + (x - p.x) * k, y: r.top + (top - (y - p.y)) * k };
  }

  /** The next frame of the stage; false once it is over. Everything on whole pixels. */
  private stepStage() {
    const g = this.stage!, { kit: k, cine, e } = g, f = ++g.f;
    if (f >= cine.end) { this.endStage(); return false; }
    g.shot = cine.shotAt(f);
    this.resize();
    const w = k.cam.right, h = k.cam.top, quake = cine.quakeAt(f), jolt = (n: number) => Math.round((hash(f, n, 5) * 2 - 1) * quake);
    const cx = Math.round(g.shot.x - w / 2) + jolt(1), cy = Math.round(g.shot.y - h / 2) + jolt(2);
    k.cam.position.set(cx, cy, 10);
    const show = (tex: THREE.Texture, i: number, cols: number, rows: number, dir: number) => {
      tex.repeat.set(dir / cols, 1 / rows);
      tex.offset.set(((i % cols) + (dir < 0 ? 1 : 0)) / cols, (rows - 1 - Math.floor(i / cols)) / rows);
    };
    const a = cine.leaderAt(f), v = cine.victimAt(f, g.slain), { sheet } = k, pad = (sheet.cell - FW) / 2; // a cell of the sheet is a unit's 32 px frame with pad more on every side
    show(sheet.tex, Math.min(cine.clock(f), sheet.count - 1), sheet.cols, sheet.rows, a.dir);
    k.leader.position.set(a.x - (a.dir > 0 ? pad + CX : sheet.cell - 1 - pad - CX), a.y - pad, 0);
    k.leader.visible = a.seen;
    show(e.tex, v.frame, ANIM_LEN, ANIM_ROWS.length, 1);
    k.target.position.set(v.x - (FW - 1 - CX), v.y, 0); // a foe's own frames face left
    if (v.flash) k.target.material.color.setRGB(1, 0.42, 0.35); else k.target.material.color.setHex(0xffffff);
    k.shadows.forEach((s, i) => { // smaller and fainter the higher they are
      const p = i ? v : a, r = Math.max(4, 10 - Math.floor(p.y / 12));
      s.scale.set(2 * r, 4, 1);
      s.position.set(p.x - r, -3, 0);
      s.material.opacity = 0.2 + 0.03 * r;
      s.visible = i > 0 || a.seen;
    });
    const { white, black } = cine.veilAt(f);
    for (const [m, o] of [[k.white, white], [k.black, black]] as const) { m.visible = o > 0; m.material.opacity = o; }
    const used = { back: 0, mid: 0, front: 0, screen: 0 };
    for (const { layer, dots, x, y } of cine.draw(f, { w, h }, g.bead)) {
      const { position: p, color } = k.layers[layer].geometry.attributes, x0 = layer === 'screen' ? cx + Math.floor(w / 2) + x : x, y0 = layer === 'screen' ? cy + Math.floor(h / 2) + y : y;
      for (const d of dots) {
        const n = used[layer]++, c = k.inks[d.ink];
        if (n * 4 >= p.count) break;
        for (let i = 0; i < 4; i++) { p.setXYZ(n * 4 + i, x0 + d.x + (i & 1) * d.w, y0 + d.y + (i >> 1), 0); color.setXYZW(n * 4 + i, c.r, c.g, c.b, d.a); }
      }
    }
    for (const [name, { geometry: geo }] of Object.entries(k.layers)) {
      const n = Math.min(used[name as StageLayer], geo.attributes.position.count / 4);
      geo.setDrawRange(0, n * 6);
      if (n) geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
    }
    g.on(f);
    return true;
  }

  /** The one way off the stage: played out, skipped, or torn down by build(). */
  private endStage(skipped = false) {
    const g = this.stage;
    if (!g) return false;
    this.stage = null;
    g.e.tex.repeat.copy(g.worn.repeat); g.e.tex.offset.copy(g.worn.offset);
    this.resize();
    if (g.e.anim === 'ko') g.e.f = 0; // slain before the blow: the body is there again
    if (g.slain && !skipped) Object.assign(g.e, { anim: 'ko', f: 0, hitIn: 0 }); // seen falling: it lies there
    else g.e.hitIn = 1;
    g.done(skipped ? g.f : null);
    return true;
  }

  /** The farewell (timeline: plume.ts): the camera closes in on the chosen alone in the dark, the runes leave its body for 5 s, it falls and dies.
   *  onFall fires once, as it lands (or at a skip), and must make the unit dead (hp 0): that starts the sprite's own death. Resolves with the body on its
   *  tile and the dark and the close-up still standing; endFarewell(), called under the death banner, gives the camera back. */
  async plumeFarewell(id: string, onFall: (skipped: boolean) => void) {
    await this.settle();
    this.endCine();
    const e = this.sprites.get(id);
    if (!e) return onFall(true);
    const home = { zoom: this.zoom, pan: this.pan.clone(), to: Math.min(ZOOM_MAX, this.zoom + 1) };
    const veil = this.veil([e]), blood = this.bleed(e, veil.over);
    await new Promise<void>(done => { this.cine = { ...veil, blood, e, f: 0, end: OVER, at: farewellAt, steady: 0, cueAt: LAND, cue: onFall, done, home }; });
  }
  endFarewell() { if (this.cine?.home) this.endCine(); }

  /** The farewell's camera: from the player's view (k = 0) to the chosen, a little below the centre, one zoom step closer (k = 1). On the way camera.zoom
   *  scales the picture; on arrival the integer upscale takes over, so the close-up is as pixel-crisp as any other view. Follows a Q/E turn. */
  private closeUp(c: Cine, k: number) {
    const { zoom, pan, to } = c.home!, cam = this.camera;
    this.shakeX = this.shakeY = this.quakeX = this.quakeY = 0;
    if (k < 1) cam.zoom = (to / zoom) ** k;
    else if (this.zoom !== to) { cam.zoom = 1; this.zoom = to; this.resize(); }
    cam.updateProjectionMatrix();
    this.pan.set(0, 0);
    this.cam();
    const v = this.toView(c.e.at), hw = cam.right / PX, hh = cam.top / PX, low = (hh * zoom) / (k < 1 ? to : zoom) * 0.14 + 13;
    // the feet land on the buffer's grid (the anchor is the middle of a pixel column), so no texel edge falls on a pixel centre
    this.pan.set((v.x - (Math.floor(hw) + 0.5 - hw)) * PX, (v.y + Math.round(low + hh) - hh) * PX).lerpVectors(pan, this.pan.clone(), k);
  }

  private bleed(e: SpriteEntry, over: ReturnType<View['veil']>['over']): Blood {
    const { canvas: c } = e.sheet, flow = bleed(hashStr(e.unit.id)), n = 3 * flow.drops.length + flow.bursts.length;
    const map = new THREE.DataTexture(redSheet(c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data, c.width, c.height), c.width, c.height);
    map.colorSpace = THREE.SRGBColorSpace;
    map.needsUpdate = true;
    map.repeat.copy(e.tex.repeat);
    const red = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
    red.scale.copy(e.s.scale);
    red.renderOrder = 11;
    red.visible = false;
    this.scene.add(red);
    const mat = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false });
    return { red, flow, ground: over(quadGeo(n), mat(), 10), air: over(quadGeo(n), mat(), 11.5) };
  }

  /** Takes the blood and the red away (the end, or a skip). */
  private wipe(c: Cine) {
    const b = c.blood;
    if (!b) return;
    c.blood = undefined;
    this.scene.remove(b.red);
    b.red.material.map!.dispose(); b.red.material.dispose();
    for (const m of [b.ground, b.air]) { c.fx.remove(m); m.geometry.dispose(); m.material.dispose(); }
  }

  /** One step of the blood; (x, y) is the spot on the ground beneath the chosen (toView pixels). */
  private stepBlood({ flow, ground, air }: Blood, f: number, x: number, y: number) {
    const hw = this.camera.right / PX, hh = this.camera.top / PX, ox = Math.round(x + hw) - hw, oy = Math.round(y + hh) - hh, used = new Map([[ground, 0], [air, 0]]);
    const put = (m: Quads, px: number, py: number, w: number, h: number, ink: string) => {
      const { position: p, color } = m.geometry.attributes, n = used.get(m)!, col = new THREE.Color(ink);
      if (n * 4 >= p.count) return;
      used.set(m, n + 1);
      for (let i = 0; i < 4; i++) {
        p.setXYZ(n * 4 + i, (ox + px + (i & 1) * w) * PX, (oy + py + (i >> 1) * h) * PX, 0);
        color.setXYZW(n * 4 + i, col.r, col.g, col.b, 1);
      }
    };
    const pool = poolAt(f);
    for (const [px, py, w] of pool) put(ground, px, py, w, 1, DARK_BLOOD);
    for (const [px, py, w] of pool.slice(1, -1)) if (w > 8) put(ground, px + 2, py, w - 5, 1, BLOOD); // the wet middle
    for (const b of flow.bursts) if (f >= b.at && f < b.at + 4) { const r = f < b.at + 2 ? 1 : 0; put(air, b.x - r, b.y - r, 2 * r + 1 + (b.n > 14 ? 1 : 0), 2 * r + 1, BRIGHT); } // the skin breaks
    for (const d of flow.drops) {
      const p = dropAt(d, f), age = f - d.born;
      if (!p) continue;
      if (p.down) { const w = (d.big ? 2 : 1) + (f > d.land + 5 ? 1 : 0); put(ground, p.x, p.y, w, 1, f < d.land + 12 ? BLOOD : d.big ? BLOOD : DARK_BLOOD); continue; }
      if (age < 7) for (const back of [1, 2]) { const q = dropAt(d, f - back); if (q) put(air, q.x, q.y, 1, 1, BRIGHT); } // a tight streak at first, then single drops
      put(air, p.x, p.y, d.big ? 2 : 1, d.big ? 2 : 1, age < 9 || d.big ? BRIGHT : BLOOD);
    }
    for (const [m, n] of used) { m.geometry.setDrawRange(0, n * 6); m.geometry.attributes.position.needsUpdate = m.geometry.attributes.color.needsUpdate = true; }
  }

  /** The overlay group the cinematics draw with, its glyph atlas and room for n quads; the lit figures' billboards move above it. */
  private veil(lit: SpriteEntry[], cells = glyphs(), n = QUADS) {
    const fx = new THREE.Group(), over = <G extends THREE.BufferGeometry>(geo: G, mat: THREE.MeshBasicMaterial, order: number) => {
      const m = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(geo, mat);
      mat.depthTest = false;
      m.renderOrder = order; m.position.z = -1; m.frustumCulled = false;
      fx.add(m);
      return m;
    };
    const ink = new THREE.MeshBasicMaterial({ map: atlas(cells, cells.length), vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false });
    // drawing order: the field (0-6), dark 8, the burst's violet rim 9 and white 10 (farewell: blood on the ground 10), the chosen 11 (blood in the air 11.5), runes and smoke 12; an archer's shot 10.5 and 11.5 (stepShots)
    const dark = over(new THREE.PlaneGeometry(1, 1), unlit(0x07040c, 0), 8), disc = new THREE.CircleGeometry(1, 48);
    const rim = over(disc, unlit(new THREE.Color(MASTER[28]).getHex(), 1), 9), white = over(disc, unlit(0xffffff, 1), 10), quads = over(quadGeo(n), ink, 12);
    rim.visible = white.visible = false;
    for (const { s } of lit) { s.renderOrder = 11; s.material.depthTest = false; }
    this.scene.add(fx);
    return { fx, over, dark, rim, white, quads, n: 0, lit };
  }
  /** Jumps to the cinematic's end state (the farewell's: the body lying in the dark); false when none is running. */
  skipPlume() {
    const c = this.cine;
    if (this.stage) return this.stage.f < 10 || this.endStage(true);
    if (c?.crush && c.f < c.crush.from + 10) return true; // the press that called the crush, or its double tap
    if (!c?.home) return this.endCine();
    if (c.f >= c.end) return false;
    if (c.f < 10) return true; // the second half of a double tap on the last line
    c.f = c.end;
    this.wipe(c);
    c.cue?.(true); c.cue = undefined;
    Object.assign(c.e, { anim: 'ko', f: 0 });
    c.done();
    return true;
  }

  private endCine() {
    const c = this.cine;
    if (!c) return false;
    this.cine = null;
    this.quakeX = this.quakeY = 0;
    this.wipe(c);
    this.scene.remove(c.fx);
    for (const m of c.fx.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[]) { m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); }
    for (const e of c.lit) {
      e.s.renderOrder = 0;
      Object.assign(e.s.material, { depthTest: true, alphaTest: 0.3 });
      e.glow = c.crush ? 0 : 1;
    }
    if (c.crush && c.e.hitIn === Infinity) c.e.hitIn = 1; // skipped before the blow: it lands now
    if (c.crush && c.f <= c.end) { // skipped: no blow, leap, arrow or wing goes on after it
      for (const a of c.lit.slice(1)) if (a.anim === 'attack') a.anim = 'idle';
      this.shots = [];
    }
    c.cue?.(true);
    if (c.home) { // the camera goes home; the body is gone
      this.zoom = c.home.zoom; this.pan.copy(c.home.pan);
      this.camera.zoom = 1; this.camera.updateProjectionMatrix();
      this.resize();
      Object.assign(c.e, { anim: 'ko', f: KO_HOLD + ANIM_LEN, glow: 0 });
      c.e.s.visible = false;
      if (c.e.halo) c.e.halo.visible = false;
    }
    c.done();
    return true;
  }

  /** A world point in the screen plane: buffer pixels from the view's centre, y up. */
  private toView(p: THREE.Vector3) {
    const d = p.clone().sub(this.camera.position).applyQuaternion(this.camera.quaternion.clone().invert());
    return { x: d.x / PX, y: d.y / PX };
  }

  /** One glyph quad centred on (x, y) (toView pixels), on whole buffer pixels; lit multiplies its colour. w x h: the size, for the solid cells. */
  private quad(c: Cine, cell: number, x: number, y: number, a: number, lit = 1, w = CELL, h = CELL) {
    const { position: p, uv, color } = c.quads.geometry.attributes, hw = this.camera.right / PX, hh = this.camera.top / PX, cells = (c.quads.material.map!.image as HTMLCanvasElement).width / CELL;
    if (c.n * 4 >= p.count) return;
    const x0 = Math.round(x - w / 2 + hw) - hw, y0 = Math.round(y - h / 2 + hh) - hh, v = c.n++ * 4;
    for (let i = 0; i < 4; i++) {
      p.setXYZ(v + i, (x0 + (i & 1) * w) * PX, (y0 + (i >> 1) * h) * PX, 0);
      uv.setXY(v + i, (cell + (i & 1)) / cells, i >> 1);
      color.setXYZW(v + i, lit, lit, lit, a);
    }
  }

  /** One step of the Soul Crush's wisps, slashes, shards and freed souls; chest: the target's. */
  private stepCrush(c: Cine, { souls, to }: NonNullable<Cine['crush']>, chest: { x: number; y: number }) {
    const f = c.f, rect = ([x, y, w, h, cell]: Rect) => this.quad(c, cell, chest.x + x + w / 2, chest.y + y, 1, 1, w, h);
    if (c.end !== CALM && f >= FREEZE) c.lit.slice(1).forEach((ally, m) => {
      const p = this.toView(ally.s.position), sx = p.x - chest.x, sy = p.y + 13 - chest.y;
      for (let i = 0; i < WISPS; i++) for (const back of [6, 4, 2, 0]) { // the tail first, so the head lies on it
        const w = wispAt(m, i, f - back, sx, sy);
        if (w && f < HOLD && !(w.behind && Math.abs(w.x) < 7)) this.quad(c, ORB + Math.ceil(back / 4), chest.x + w.x, chest.y + w.y, back ? w.a * (1 - back / 10) : w.a);
      }
    });
    if (c.end !== CALM) for (let i = 0; i < SHARDS; i++) { const s = shardAt(i, f); if (s) rect(s); }
    c.lit.slice(1).forEach((_, i) => slashAt(i, f).forEach(rect));
    for (let i = 0; i < souls; i++) {
      const dest = to && i % 2 ? { x: to.x - chest.x, y: to.y - chest.y } : null; // every second one is Hel's
      for (const back of dest ? [4, 2, 0] : [0]) { const s = soulAt(i, f - back, dest); if (s) this.quad(c, back ? ORB + 1 + (back >> 2) : s.cell, chest.x + s.x, chest.y + s.y, back ? 0.6 : s.a); }
    }
  }

  /** One step of the cinematic's overlays, runes and smoke, after the sprites were placed. */
  private stepCine(c: Cine, st: CineState) {
    const f = c.f, hw = this.camera.right / PX, hh = this.camera.top / PX, feet = this.toView(c.e.s.position), chest = { x: feet.x, y: feet.y + 13 };
    c.dark.visible = st.dark > 0;
    c.dark.material.opacity = st.dark;
    c.dark.scale.set((2 * hw + 2) * PX, (2 * hh + 2) * PX, 1);
    const full = (Math.hypot(hw + Math.abs(chest.x), hh + Math.abs(chest.y)) + 4) * PX;
    c.white.visible = st.disc > 0 && st.white > 0;
    c.rim.visible = c.white.visible && st.disc < 1;
    c.white.material.opacity = st.white;
    c.white.scale.setScalar(Math.max(PX, full * st.disc));
    c.rim.scale.setScalar(full * st.disc + 10 * PX);
    for (const m of [c.white, c.rim]) { m.position.x = chest.x * PX; m.position.y = chest.y * PX; }
    c.n = 0;
    if (c.crush) this.stepCrush(c, c.crush, chest);
    else if (c.home) {
      for (const r of LEAVE) {
        const p = leaveAt(r, f, hw, hh, chest.x, chest.y), old = leaveAt(r, f - 6, hw, hh, chest.x, chest.y);
        if (old && p) this.quad(c, r.glyph, old.x, old.y, 0.3 * p.a, 1);
        if (p) this.quad(c, r.glyph, p.x, p.y, p.a, 2.6 - 1.2 * p.u); // bright from the body, then its plain violet
        if (p && f >= r.start + 4 && f < r.start + 9) this.quad(c, SPARK, p.x, p.y, 0.5, 1.6); // a faint glint, only once it is clear of the body
      }
      if (c.blood) this.stepBlood(c.blood, f, feet.x - (st.sway ?? 0), feet.y - st.lift);
      for (const p of dustAt(f)) if (p) this.quad(c, PUFF + p.size, feet.x + p.x, feet.y + p.y, p.a);
    } else for (const r of RUNES) {
      const p = runeAt(r, f, hw, hh, chest.x, chest.y), old = runeAt(r, f - 5, hw, hh, chest.x, chest.y);
      if (old && p) this.quad(c, r.glyph, old.x, old.y, 0.3 * old.a, 1); // a faint afterimage
      if (p) this.quad(c, r.glyph, p.x, p.y, p.a, 1.3 + 1.6 * p.u);
      else if (f > r.end && f <= r.end + 6) this.quad(c, SPARK + Math.floor((f - r.end - 1) / 2), chest.x, chest.y, 1, 3);
    }
    const ground = feet.y - st.lift;
    if (!c.home && !c.crush) for (const s of SMOKE) { const p = puffAt(s, f); if (p) this.quad(c, PUFF + p.size, feet.x + p.x, ground + p.y, p.a); }
    c.quads.geometry.setDrawRange(0, c.n * 6);
    for (const a of Object.values(c.quads.geometry.attributes)) a.needsUpdate = true;
    if (f === c.cueAt) { c.cue?.(false); c.cue = undefined; }
    if (c.home) { if (f < c.end && ++c.f === c.end) c.done(); } // then it holds until endFarewell()
    else if (++c.f > c.end) this.endCine();
  }

  /** Where an ally's combo move faces: to the foes' side like everyone, but an archer or a caster turns round for a target behind them. */
  private facesLeft(e: SpriteEntry) {
    const shot = this.shots.find(s => s.a === e) ?? this.spells.find(s => s.a === e), dx = shot ? this.toView(shot.v.at).x - this.toView(e.at).x : 0;
    return Math.abs(dx) > 3 ? dx < 0 : this.flip;
  }

  /** One step of the arrows in flight, the wing and its dust, after the sprites were placed: everything on whole buffer pixels of the screen plane.
   *  How deep each piece lies is its z; a Soul Crush's lit figures leave no depth, so there the drawing order alone puts it above the dark, behind or before them. */
  private stepShots(hold: boolean) {
    const hw = this.camera.right / PX, hh = this.camera.top / PX, crush = !!this.cine?.crush, used = [0, 0];
    this.shotQuads.forEach((m, i) => { m.renderOrder = crush ? 10.5 + i : 4; m.material.depthTest = !crush; });
    const put = (front: boolean, dots: Dot[], x: number, y: number, z: number, dir = 1) => {
      const k = +front, { position: p, color } = this.shotQuads[k].geometry.attributes, x0 = Math.round(x + hw) - hw, y0 = Math.round(y + hh) - hh;
      for (const d of dots) {
        const n = used[k];
        if (n * 4 >= p.count) return;
        const c = this.shotInks[d.ink], l = x0 + (dir > 0 ? d.x : 1 - d.x - d.w);
        for (let i = 0; i < 4; i++) { p.setXYZ(n * 4 + i, (l + (i & 1) * d.w) * PX, (y0 + d.y + (i >> 1)) * PX, z); color.setXYZW(n * 4 + i, c.r, c.g, c.b, d.a); }
        used[k]++;
      }
    };
    for (const { a, v, move: { shot }, f: next } of this.shots) {
      const f = hold ? next - 1 : next; // a hit-stop keeps showing the last frame, as the sprites do: the arrow hangs in the air
      const dir = this.facesLeft(a) ? -1 : 1, feet = this.toView(a.s.position), z = a.s.position.clone().sub(this.camera.position).dot(this.camera.getWorldDirection(new THREE.Vector3()));
      const at = ([col, row]: [number, number]) => ({ x: feet.x + dir * (col + 0.5 - FOOT_X * FW), y: feet.y + FH - 1 - row }), { from, wing } = shot!;
      const w = wing?.[Math.min(f, RELEASE - 1)];
      if (w) { const o = at(w.at), over = !!w.over && f < RELEASE; put(over, f < RELEASE ? wingAt(w.side, w.grow, f) : wingDust(w.side, f), Math.floor(o.x), o.y, -z + (over ? 0.05 : -0.05), dir); }
      const o = at(from), to = this.toView(v.s.position), dx = Math.round(to.x - o.x), dy = Math.round(to.y + 11 - o.y);
      put(true, arrowAt(dx, dy, f, !!wing), Math.floor(o.x), o.y, -1);
    }
    for (const e of this.sprites.values()) if (e.vanish && vanished(e) < FEATHERED) { // the feathers of a unit being taken (or brought) by Gondul
      const feet = this.toView(e.s.position);
      put(true, feathersAt(hashStr(e.unit.id), vanished(e)), Math.floor(feet.x), feet.y, -1);
    }
    if (!hold) this.shots = this.shots.filter(s => ++s.f < ANIM_LEN);
    this.shotQuads.forEach(({ geometry: g }, k) => {
      g.setDrawRange(0, used[k] * 6);
      if (used[k]) g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
    });
  }

  /** One step of the spells: everything on whole buffer pixels of the screen plane, but as deep as it is in the field: what is drawn on the ground lies there, fire and smoke stand at the target, only what flies is before all. */
  private stepSpells(hold: boolean) {
    const hw = this.camera.right / PX, hh = this.camera.top / PX, look = this.camera.getWorldDirection(new THREE.Vector3()), { position: p, color } = this.spellQuads.geometry.attributes;
    const deep = (at: THREE.Vector3) => at.clone().sub(this.camera.position).dot(look), back = Math.hypot(look.x, look.z) / -look.y; // back: how much further away the ground is per unit up the screen
    let n = 0;
    const put = (dots: Dot[], x: number, y: number, z: number, rise: number, inks: THREE.Color[]) => {
      const x0 = Math.round(x + hw) - hw, y0 = Math.round(y + hh) - hh;
      for (const d of dots) {
        if (n * 4 >= p.count) return;
        const c = inks[d.ink];
        for (let i = 0; i < 4; i++) { p.setXYZ(n * 4 + i, (x0 + d.x + (i & 1) * d.w) * PX, (y0 + d.y + (i >> 1)) * PX, z - rise * d.y * PX); color.setXYZW(n * 4 + i, c.r, c.g, c.b, d.a); }
        n++;
      }
    };
    for (const { a, v, bead, kind, f: next } of this.spells) {
      const f = hold ? next - 1 : next, inks = this.spellInks.get(kind?.inks ?? MEND_INKS)!;
      if (!kind) { // the ally stands in the light: some of it behind them, a veil of it in front
        const feet = this.toView(v.s.position), ground = this.toView(v.at), z = -deep(v.s.position);
        put(mendCircle(f), ground.x, ground.y, -deep(v.at) + 0.06, back, inks);
        for (const near of [false, true]) for (const dots of [lightAt(f, near), motesAt(f, near)]) put(dots, feet.x, feet.y, z + (near ? 0.3 : -0.05), 0, inks);
        continue;
      }
      const near = -deep(a.s.position), front = -deep(v.s.position) + 0.3, z: Record<Layer, number> = { ground: -deep(v.at) + 0.06, behind: near - 0.05, before: near + 0.3, target: front, over: front + 0.02, air: -1 };
      const at = { feet: this.toView(a.s.position), tile: this.toView(a.at), to: this.toView(v.s.position), ground: this.toView(v.at), dir: this.facesLeft(a) ? -1 : 1 };
      for (const { layer, dots, x, y } of kind.draw(f, bead, at)) put(dots, x, y, z[layer], layer === 'ground' ? back : 0, inks);
    }
    if (!hold) this.spells = this.spells.filter(s => ++s.f < (s.kind?.end ?? MEND_END));
    this.spellQuads.geometry.setDrawRange(0, n * 6);
    if (n) p.needsUpdate = color.needsUpdate = true;
  }

  /** Screen position of a unit's head, for DOM popups. */
  screenOf(u: Unit) {
    const p = (this.sprites.get(u.id)?.s.position ?? this.pos(u.x, u.y)).clone();
    return this.toScreen(p.addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion), HEAD));
  }
  private toScreen(p: THREE.Vector3) {
    p.project(this.camera);
    const r = this.renderer.domElement.getBoundingClientRect();
    return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
  }

  /** One 1/30 s step of a sprite: advances its animation counters and the walk, returns the sheet frame to show. */
  private animate(e: SpriteEntry): number {
    if (e.vanish && e.vanish.f < FEATHERED) e.vanish.f++;
    if (e.vanish?.back && e.vanish.f >= FEATHERED) e.vanish = null;
    const live = alive(e.unit), over = e.anim === 'death' || e.anim === 'ko', due = this.blows.some(b => b.v === e); // due: a combo's blow is on its way, and the unit stands until it lands
    if (e.hitIn > 0 && --e.hitIn === 0 && !over) { e.anim = live || due ? 'hit' : 'death'; e.f = 0; e.flash = ANIM_LEN; }
    else if (!live && !over && !due && e.hitIn <= 0) { e.anim = 'death'; e.f = 0; } // dead with no blow pending (poison, a Plume sacrifice)
    if (e.anim === 'death' && e.f >= ANIM_LEN) { e.anim = 'ko'; e.f = 0; }
    if (e.flash > 0) e.flash--;
    if (e.mended > 0) e.mended--;
    const moving = live && e.path.length > 0;
    if (moving) { // walk the path one tile segment at a time; hop when the height changes
      e.seg ??= { from: e.at.clone(), to: this.tilePos(e.path[0]), u: 0 };
      const sg = e.seg, len = Math.max(0.3, Math.hypot(sg.to.x - sg.from.x, sg.to.z - sg.from.z));
      sg.u = Math.min(1, sg.u + (STEP_DT * WALK) / len);
      e.at.lerpVectors(sg.from, sg.to, sg.u);
      if (sg.from.y !== sg.to.y) e.at.y += Math.sin(Math.PI * sg.u) * 0.3;
      if (sg.u >= 1) { e.at.copy(sg.to); e.path.shift(); e.seg = null; }
    }
    const f = e.f++, w = moving ? e.walkF++ : (e.walkF = 0);
    e.opacity = e.anim === 'ko' ? Math.max(0, 1 - Math.max(0, f - KO_HOLD) / ANIM_LEN) : 1;
    if (e.vanish) e.opacity = Math.ceil(5 * (1 - Math.max(0, Math.min(1, (vanished(e) - GLOW) / (VANISH - GLOW))))) / 5; // fifths, as everything that fades here
    if (e.anim === 'death') return ANIM.death[f];
    if (e.anim === 'ko') return ANIM.ko[f % ANIM_LEN];
    if (moving) return ANIM.walk[w % ANIM_LEN];
    if (e.anim === 'attack' && f < this.length(e)) return ANIM.attack[Math.min(f, ANIM_LEN - 1)]; // a longer clip has its own sheet (step)
    if (e.anim === 'hit' && f < ANIM_LEN) return ANIM.hit[f];
    e.anim = 'idle';
    return ANIM.idle[(this.frame + e.phase) % ANIM_LEN];
  }

  /** The camera from the stepped yaw and shake, plus the touch pan (applied every draw so dragging stays responsive). */
  private cam() {
    this.camera.position.set(Math.sin(this.yaw) * 20 + this.shakeX, 16 + this.shakeY, Math.cos(this.yaw) * 20);
    this.camera.lookAt(0, 1, 0);
    this.camera.translateX(this.pan.x + this.quakeX * PX).translateY(this.pan.y + (this.quakeY + this.drop) * PX);
    for (const o of [this.cine?.fx, this.sky, this.spellQuads, ...this.shotQuads]) if (o) { o.position.copy(this.camera.position); o.quaternion.copy(this.camera.quaternion); }
  }

  /** Called every display frame: runs the 30 fps simulation steps that are due, then draws. */
  private tick(dt: number) {
    this.acc += dt;
    for (let n = 0; this.acc >= STEP_DT && n < 3; n++) { this.acc -= STEP_DT; this.step(); }
    if (this.acc >= STEP_DT) this.acc = 0; // fell behind (slow device, hidden tab): drop the backlog
    if (this.stage) return this.renderer.render(this.stage.kit.scene, this.stage.kit.cam);
    this.cam();
    this.renderer.render(this.scene, this.camera);
  }

  private step() {
    if (this.stage && this.stepStage()) return;
    const cine = this.cine, st = cine && cine.at(cine.f), hold = !!st?.hold; // hold: the sprites' clocks stand still
    if (cine?.crush) {
      cine.crush.on(cine.f);
      if (cine.f === SWING) this.swing(cine.lit);
      if (cine.f === IMPACT) { cine.e.hitIn = 1; cine.e.flash = ANIM_LEN; } // its hit or death starts in this very step
    }
    if (!hold) for (const b of this.blows.filter(b => --b.left <= 0)) {
      this.blows.splice(this.blows.indexOf(b), 1);
      if (b.v) b.v.hitIn = 1; // the hit or the fall starts in this very step
      b.land();
    }
    const f30 = (hold ? this.frame : this.frame++) % ANIM_LEN, wave = Math.sin((2 * Math.PI * f30) / ANIM_LEN); // one 30-frame cycle = 1 s
    if (this.yawF < ANIM_LEN) {
      const u = ++this.yawF / ANIM_LEN;
      this.yaw = this.yawFrom + (this.yawTo - this.yawFrom) * u * u * (3 - 2 * u);
      if (this.yawF === ANIM_LEN) { this.yaw = this.yawTo; queueMicrotask(() => this.onViewChange?.()); } // after this step's camera update
    }
    if (cine?.home) this.closeUp(cine, st!.focus!);
    // ponytail: random jolt, capped so a long shake fades in, snapped to whole buffer pixels (a 0.18 s hit shakes ~3 px)
    const sh = Math.min(this.shakeF > 0 ? this.shakeF-- / FPS : 0, 0.25) * 1.6, jolt = () => Math.round((Math.random() - 0.5) * sh / PX) * PX;
    this.shakeX = jolt(); this.shakeY = jolt();
    if (cine && st) [this.quakeX, this.quakeY] = [1, 2].map(k => Math.round((hash(cine.f, k, 5) * 2 - 1) * st.quake));
    this.cam();
    const pulse = 0.75 + 0.25 * wave, seen = cine?.crush ? 1 - st!.dark : 1; // the marked tiles' frames would glare through a Soul Crush's dark
    for (const o of this.overlays) if (o.fill.visible) {
      (o.fill.material as THREE.MeshBasicMaterial).opacity = o.base * pulse * seen;
      (o.frame.material as THREE.MeshBasicMaterial).opacity = 0.95 * seen;
    }
    (this.hoverMark.children[1] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.opacity = 0.7 + 0.3 * pulse;
    const toCam = this.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(-DEPTH_BIAS);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion), right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const occupied = new Set<number>();
    // the foes start on +x (ENEMY_SPAWN): when Q/E turns +x to screen-left, mirror every sheet so both sides still face each other
    this.flip = right.x < 0;
    let arrowAt: THREE.Vector3 | null = null;
    const glowPulse = 0.8 + 0.6 * Math.round(2 + 2 * Math.cos((Math.PI * this.frame) / ANIM_LEN)) / 4; // the Plume glow breathes over 2 s in five levels
    for (const e of this.sprites.values()) {
      const { s, unit, badge } = e;
      if (alive(unit)) occupied.add(e.tile);
      const f = hold ? e.frame : this.animate(e);
      e.frame = f;
      const col = f % ANIM_LEN, row = Math.floor(f / ANIM_LEN);
      e.tex.repeat.x = (this.flip ? -1 : 1) / ANIM_LEN; e.tex.offset.x = (col + (this.flip ? 1 : 0)) / ANIM_LEN;
      e.tex.offset.y = (ANIM_ROWS.length - 1 - row) / ANIM_ROWS.length;
      s.center.x = (unit.team === 'enemy') !== this.flip ? 1 - FOOT_X : FOOT_X; // the feet stay on the tile centre either way
      s.position.copy(e.at).add(toCam);
      const cb = ANIM_ROWS[row] === 'attack' && e.move >= 0 ? e.combo : null; // a combo move: its own sheet, and the steps the 32 px frame has no room for
      s.material.map = cb ? cb.tex : e.tex;
      if (e.combo) e.combo.shadow.visible = false;
      if (cb) {
        // every move starts from the rest pose: a cut one settles for one step more in its place, so the blade does not jump there
        const shown = e.f - 1, cols = cb.canvas.width / FW, [mv, col] = !shown && e.cut ? [e.cut.move, e.cut.f] : [e.move, shown], { lift, slide } = cb.moves[mv], n = cb.moves.length, left = this.facesLeft(e), away = left ? 1 : -1; // backward on the screen
        cb.tex.repeat.set((left ? -1 : 1) / cols, 1 / n);
        cb.tex.offset.set((col + (left ? 1 : 0)) / cols, (n - 1 - mv) / n);
        s.center.x = left ? 1 - FOOT_X : FOOT_X;
        cb.shadow.visible = lift[col] > 0;
        cb.shadow.position.copy(e.at).addScaledVector(toCam, 0.97); // just behind the figure
        cb.shadow.center.copy(s.center);
        s.position.addScaledVector(up, lift[col] * PX).addScaledVector(right, away * slide[col] * PX);
      }
      const chosen = cine?.e === e, li = cine ? cine.lit.indexOf(e) : -1, lit = li >= 0;
      if (lit) { // it floats; until the burst it hangs steady while the ground quakes beneath it. In a Soul Crush the band floats and the target trembles
        const still = cine!.f < cine!.steady ? 1 : 0, lift = chosen && cine.crush ? 0 : st!.lift;
        s.position.addScaledVector(up, (lift + still * this.quakeY) * PX).addScaledVector(right, ((chosen ? st!.sway ?? 0 : 0) + still * this.quakeX) * PX);
        s.material.alphaTest = lift > 0 ? 0.5 : 0.3; // no contact shadow under its soles in mid-air
      }
      const m = s.material, k = e.flash / ANIM_LEN; // the red hit tint fades out over 30 frames
      m.opacity = e.opacity;
      s.visible = m.opacity > 0;
      if (e.flash > 0) m.color.setRGB(1, 1 - 0.58 * k, 1 - 0.65 * k);
      else if (chosen && cine.blood && st!.red) { const g = Math.max(0, 1 - 1.4 * st!.red); m.color.setRGB(1, g, g); } // its own colours lose green and blue, so none turns grey under the red
      else m.color.setHex(e.anim === 'ko' ? 0x9a9aa4 : unit.team === 'ally' && unit.acted && !cine?.home && !this.spells.some(c => !c.kind && c.a === e) ? 0x8a8070 : 0xffffff);
      if (e.mended > 0) m.color.lerp(GREEN, e.mended / 15);
      if (e.vanish) m.color.setScalar(1 + 11 * Math.min(1, vanished(e) / GLOW)); // blown out to white as it goes or comes (the sheets are dark: 12x leaves only white)
      // Plume-bound: the violet glow, held back until the runes are absorbed; it goes out as the unit falls
      e.glow = lit ? (cine!.crush ? st!.glow * glowAt(cine!.f, li) : st!.glow) : Math.max(0, Math.min(1, e.glow + (unit.plumed && alive(unit) ? 1 : -1) / 15));
      if (e.glow > 0 && !e.halo) this.world.add(e.halo = haloSprite(e.sheet));
      if (chosen && cine.blood) { // it reddens under the fading glow, and stays red to the end
        const r = cine.blood.red;
        r.visible = s.visible && st!.red! > 0;
        r.position.copy(s.position).addScaledVector(toCam, 0.015);
        r.center.copy(s.center);
        r.material.map!.repeat.copy(e.tex.repeat); r.material.map!.offset.copy(e.tex.offset);
        r.material.opacity = st!.red! * e.opacity;
      }
      if (e.halo) {
        const h = e.halo, gold = lit && cine!.crush, worn = cb?.glow && (gold || cb.moves[e.move].cast) ? cb : null, k = e.glow * (gold ? 1 : glowPulse);
        h.visible = e.glow > 0 && s.visible && (!cb || !!worn); // its own frames are the plain sheet's
        h.position.copy(s.position).addScaledVector(toCam, 0.03);
        h.renderOrder = s.renderOrder;
        h.center.set((s.center.x * FW + GLOW_PAD) / (FW + 2 * GLOW_PAD), (s.center.y * FH + GLOW_PAD) / (FH + 2 * GLOW_PAD));
        const t = h.material.map = worn ? worn.glow! : h.userData.own as THREE.Texture, { repeat, offset } = worn ? worn.tex : e.tex;
        t.repeat.x = repeat.x; t.offset.copy(offset);
        h.material.blendSrc = gold ? THREE.SrcAlphaFactor : THREE.OneFactor; // gold: the rim alone, the figure keeps its colours (alpha 0 inside)
        if (gold) h.material.color.fromArray(TO_GOLD).multiplyScalar(k); else h.material.color.setScalar(k);
        h.material.opacity = Math.min(1, k);
        h.material.depthTest = s.material.depthTest;
      }
      const key = alive(unit) ? statusTags(unit).join(' ') : '';
      if (key !== e.badgeKey) {
        e.badgeKey = key;
        badge.material.map?.dispose();
        badge.material.map = key ? badgeTexture(key) : null;
        badge.material.needsUpdate = true;
      }
      const casting = this.spells.some(c => c.a === e && c.f < (c.kind?.busy ?? MENDED)); // orbs, a raised staff or a leap are where badge and arrow stand
      badge.visible = !!key && s.visible && !lit && !casting;
      badge.position.copy(s.position).addScaledVector(up, HEAD); // billboards are screen-aligned: offset along the camera's up
      if (e.tile === this.selTile && alive(unit) && !lit && !casting) arrowAt = badge.position.clone().addScaledVector(up, ((badge.visible ? 11 : 1) + Math.round(1 + wave)) * PX); // the arrow bobs 0-2 px over 30 frames
    }
    this.stepShots(hold);
    this.stepSpells(hold);
    this.selArrow.visible = !!arrowAt;
    if (arrowAt) this.selArrow.position.copy(arrowAt);
    // a prop on a tile someone stands on (or walks onto) goes translucent so it never hides a unit
    const pBias = toCam.clone().multiplyScalar(0.5);
    for (const p of this.props) {
      const on = occupied.has(p.tile);
      Object.assign(p.s.material, { opacity: on ? 0.35 : 1, alphaTest: on ? 0.01 : 0.5 });
      p.s.position.copy(this.tilePos(p.tile)).add(pBias).add(p.s.userData.off);
    }
    const th = this.seat;
    if (th) {
      th.fade = Math.min(FADE, th.fade + 1);
      th.s.visible = true;
      (th.s.material as THREE.SpriteMaterial).opacity = Math.ceil(th.fade / FADE * 5) / 5;
      th.s.position.copy(this.tilePos(th.tile)).add(pBias);
    }
    let over = -this.drop; // px by which the dialogue box covers the tallest of the two
    const box = this.covered(), edge = this.camera.top / PX - box / this.cssPerPx;
    const cameo = ({ s, tex, tile }: { s: THREE.Sprite; tex: THREE.Texture; tile: number }, f: number, rows: number, [ax, ay]: readonly [number, number], top: number) => {
      tex.repeat.set((this.flip ? -1 : 1) / ANIM_LEN, 1 / rows);
      tex.offset.set(((f % ANIM_LEN) + (this.flip ? 1 : 0)) / ANIM_LEN, (rows - 1 - Math.floor(f / ANIM_LEN)) / rows);
      s.center.set(this.flip ? ax : 1 - ax, ay); // their sheets face left, toward the party, like a foe's
      s.position.copy(this.tilePos(tile)).add(toCam);
      if (box) over = Math.max(over, this.toView(s.position).y + top + 2 - edge); // the whole head above the box's lower edge
    };
    const g = this.gondul;
    if (g) {
      g.fade += Math.sign(g.want - g.fade);
      g.s.visible = g.fade > 0;
      (g.s.material as THREE.SpriteMaterial).opacity = Math.ceil(g.fade / FADE * 5) / 5; // fifths, so the dissolve stays in pixel-art steps
      const f = stepHover(g.hover);
      if (g.s.visible) cameo(g, f, G_ROWS.length, G_ANCHOR, G_TOP);
    }
    if (this.queen) {
      const f = stepHel(this.queen.haunt);
      this.queen.s.visible = f >= 0;
      if (f >= 0) cameo(this.queen, f, H_ROWS.length, H_ANCHOR, H_TOP);
    }
    this.drop = Math.max(0, this.drop + Math.max(-3, Math.min(3, Math.ceil(over)))); // slides there in whole pixels
    if (!hold) for (const { tex, every } of this.drift) if (this.frame % every === 0) tex.offset.x = (tex.offset.x + 1 / (tex.image as { width: number }).width) % 1;
    if (this.motes && !hold) {
      const a = this.motes.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < a.count; i++) {
        let y = a.getY(i) - STEP_DT * this.moteFall;
        if (y < 0) y += 12;
        if (y > 12) y -= 12;
        a.setY(i, y);
        a.setX(i, a.getX(i) + Math.sin(y + i) * STEP_DT * 0.1);
      }
      a.needsUpdate = true;
    }
    if (cine && st) this.stepCine(cine, st);
  }
}
