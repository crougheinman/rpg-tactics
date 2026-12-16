// Three.js view: procedural terrain columns, billboard sprites, highlights, picking, camera.
import * as THREE from 'three';
import { Grid, Unit, alive, hashStr, neighbours, pickNearest, rng, statusTags } from '../core/game';
import { SPRITE_FOOT, unitSprite } from './art';

const STEP = 0.5; // world height per terrain level
const FOG = 0x2a2119;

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

// Square frame = 4-segment ring turned 45°. (ShapeGeometry would pull ~24 kB of triangulation code into the Three chunk.)
const frameGeo = (outer: number, inner: number) => new THREE.RingGeometry(inner * Math.SQRT2, outer * Math.SQRT2, 4, 1, Math.PI / 4);
const unlit = (color: number, opacity: number) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide });

function badgeTexture(text: string) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 32;
  const g = c.getContext('2d')!;
  g.font = 'bold 20px Georgia, serif';
  const w = Math.min(124, g.measureText(text).width + 12);
  g.fillStyle = '#140e0aee'; g.fillRect(64 - w / 2, 3, w, 26);
  g.strokeStyle = '#d8b25a'; g.strokeRect(64 - w / 2 + 0.5, 3.5, w - 1, 25);
  g.fillStyle = text.includes('PSN') ? '#9fe07a' : text.includes('IMM') ? '#e06cff' : '#ffd84a';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 64, 17);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// at = animated tile position; the sprite itself sits DEPTH_BIAS toward the camera along the view axis (invisible in an
// orthographic view) so the tall billboard's head is not swallowed by a higher tile behind it.
// ponytail: the bias also lets a feet-level sliver poke over a 1-level ledge in front; fine at these heights.
interface SpriteEntry { s: THREE.Sprite; at: THREE.Vector3; target: THREE.Vector3; unit: Unit; badge: THREE.Sprite; badgeKey: string; alpha: (uv: THREE.Vector2) => boolean; phase: number }
const SPRITE_H = 1.8, DEPTH_BIAS = 0.9;

export class View {
  renderer = new THREE.WebGLRenderer({ antialias: true });
  scene = new THREE.Scene();
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  private yaw = Math.PI / 4;
  private yawTarget = Math.PI / 4;
  private shakeT = 0;
  private time = 0;
  private world = new THREE.Group();
  private tiles: THREE.Mesh[] = [];
  private overlays: { fill: THREE.Mesh; frame: THREE.Mesh; base: number }[] = [];
  private hoverMark: THREE.Group;
  private selMark: THREE.Group;
  private sprites = new Map<string, SpriteEntry>();
  private ash!: THREE.Points;
  private grid!: Grid;
  private raycaster = new THREE.Raycaster();
  private toonRamp: THREE.DataTexture;

  constructor(host: HTMLElement) {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    host.appendChild(this.renderer.domElement);
    this.scene.background = new THREE.Color(FOG);
    this.scene.fog = new THREE.Fog(FOG, 20, 38);
    this.scene.add(new THREE.HemisphereLight(0xd8c8a8, 0x3a2a1a, 1.2));
    const sun = new THREE.DirectionalLight(0xffe2b0, 2.2);
    sun.position.set(6, 12, 4);
    this.scene.add(sun, this.world);
    this.toonRamp = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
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
    addEventListener('resize', () => this.resize());
    this.resize();
    // Time-based animation with a clamped delta; reset the clock when the tab comes back so nothing jumps.
    let last = performance.now();
    document.addEventListener('visibilitychange', () => { last = performance.now(); });
    const loop = (now: number) => {
      this.tick(Math.min(0.1, Math.max(0, (now - last) / 1000)));
      last = now;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private resize() {
    const w = innerWidth, h = innerHeight, half = 7.5;
    this.renderer.setSize(w, h);
    Object.assign(this.camera, { left: (-half * w) / h, right: (half * w) / h, top: half, bottom: -half });
    this.camera.updateProjectionMatrix();
  }

  private pos(x: number, y: number) {
    return new THREE.Vector3(x - this.grid.w / 2 + 0.5, (this.grid.height[y * this.grid.w + x] + 1) * STEP, y - this.grid.h / 2 + 0.5);
  }
  private tilePos(i: number) { return this.pos(i % this.grid.w, Math.floor(i / this.grid.w)); }

  build(grid: Grid, units: Unit[], seed: number) {
    this.world.clear();
    this.sprites.clear();
    this.tiles = []; this.overlays = [];
    this.grid = grid;
    const r = rng(seed), outline = new THREE.MeshBasicMaterial({ color: 0x120c08, side: THREE.BackSide });
    const fillGeo = new THREE.PlaneGeometry(0.9, 0.9), ringGeo = frameGeo(0.46, 0.38);
    for (let i = 0; i < grid.w * grid.h; i++) {
      const x = i % grid.w, y = Math.floor(i / grid.w), h = grid.height[i], top = (h + 1) * STEP;
      const rock = neighbours(grid, i).every(j => grid.height[j] <= h - 2), j = (r() - 0.5) * 0.06;
      const topCol = new THREE.Color().setHSL(rock ? 0.08 : 0.11 - h * 0.01, rock ? 0.08 : 0.28, Math.min(0.58, 0.26 + h * 0.055) + j);
      const sideCol = new THREE.Color().setHSL(0.07, 0.25, 0.2 + j);
      const mat = (c: THREE.Color) => new THREE.MeshToonMaterial({ color: c, gradientMap: this.toonRamp });
      const side = mat(sideCol), topM = mat(topCol);
      const geo = new THREE.BoxGeometry(1, top, 1);
      const m = new THREE.Mesh(geo, [side, side, topM, side, side, side]);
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
    // drifting ash
    const pts = new Float32Array(600);
    for (let i = 0; i < pts.length; i++) pts[i] = (r() - 0.5) * (i % 3 === 1 ? 12 : 16) + (i % 3 === 1 ? 6 : 0);
    this.ash = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pts, 3)),
      new THREE.PointsMaterial({ color: 0xb8a890, size: 0.06, transparent: true, opacity: 0.7 }));
    this.world.add(this.ash);
    for (const u of units) {
      const art = unitSprite(u.cls, hashStr(u.id + u.name), u.team, u.name), tex = new THREE.CanvasTexture(art); // linear + mipmaps: the art is drawn at ~2x screen size
      const px = art.getContext('2d')!.getImageData(0, 0, art.width, art.height).data;
      const alpha = (uv: THREE.Vector2) => px[(Math.min(art.height - 1, Math.floor((1 - uv.y) * art.height)) * art.width + Math.min(art.width - 1, Math.floor(uv.x * art.width))) * 4 + 3] > 96;
      tex.colorSpace = THREE.SRGBColorSpace;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
      s.center.set(0.5, SPRITE_FOOT); // feet on the tile centre
      s.scale.set((SPRITE_H * art.width) / art.height, SPRITE_H, 1);
      s.position.copy(this.pos(u.x, u.y));
      const badge = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, fog: false }));
      badge.scale.set(1.6, 0.4, 1);
      badge.center.set(0.5, 0);
      badge.renderOrder = 5; // follows the sprite's head in tick()
      badge.visible = false;
      this.world.add(s, badge);
      this.sprites.set(u.id, { s, at: s.position.clone(), target: s.position.clone(), unit: u, badge, badgeKey: '', alpha, phase: r() * 6 });
    }
  }

  /** Re-target every sprite to its unit's tile (animated in tick). */
  sync() {
    for (const e of this.sprites.values()) e.target.copy(this.pos(e.unit.x, e.unit.y));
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
  }

  hover(i: number | null) { this.place(this.hoverMark, i); }

  private place(m: THREE.Object3D, i: number | null) {
    m.visible = i !== null && !!this.grid;
    if (m.visible) m.position.copy(this.tilePos(i!)).y += 0.03;
  }

  /** Cursor -> tile. Candidates are the first terrain column hit and the tiles of live units whose opaque pixels are hit; the tile nearest the camera wins. */
  pick(cx: number, cy: number): number | null {
    if (!this.grid) return null;
    this.raycaster.setFromCamera(new THREE.Vector2((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1), this.camera);
    const dir = this.camera.getWorldDirection(new THREE.Vector3());
    const depth = (tile: number) => this.tilePos(tile).sub(this.camera.position).dot(dir);
    const cands: { tile: number; depth: number }[] = [];
    const ht = this.raycaster.intersectObjects(this.tiles, false)[0];
    if (ht) cands.push({ tile: ht.object.userData.tile as number, depth: depth(ht.object.userData.tile) });
    const live = [...this.sprites.values()].filter(e => alive(e.unit));
    for (const h of this.raycaster.intersectObjects(live.map(e => e.s), false)) {
      const e = live.find(e => e.s === h.object)!, tile = e.unit.y * this.grid.w + e.unit.x;
      if (h.uv && e.alpha(h.uv)) cands.push({ tile, depth: depth(tile) }); // only the drawn figure counts, not the transparent quad
    }
    return pickNearest(cands);
  }

  rotate(dir: number) { this.yawTarget += (dir * Math.PI) / 2; }
  shake(t = 0.25) { this.shakeT = Math.max(this.shakeT, t); }

  /** Screen position of a unit's head, for DOM popups. */
  screenOf(u: Unit) {
    const p = (this.sprites.get(u.id)?.s.position ?? this.pos(u.x, u.y)).clone();
    p.y += 1.55;
    p.project(this.camera);
    return { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight };
  }

  private tick(dt: number) {
    this.time += dt;
    this.yaw += (this.yawTarget - this.yaw) * (1 - Math.exp(-dt * 10));
    if (Math.abs(this.yawTarget - this.yaw) < 1e-4) this.yaw = this.yawTarget;
    this.shakeT = Math.max(0, this.shakeT - dt);
    const sh = this.shakeT * 0.6;
    this.camera.position.set(Math.sin(this.yaw) * 20 + (Math.random() - 0.5) * sh, 16 + (Math.random() - 0.5) * sh, Math.cos(this.yaw) * 20);
    this.camera.lookAt(0, 1, 0);
    const pulse = 0.75 + 0.25 * Math.sin(this.time * 4);
    for (const o of this.overlays) if (o.fill.visible) (o.fill.material as THREE.MeshBasicMaterial).opacity = o.base * pulse;
    (this.hoverMark.children[1] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.opacity = 0.7 + 0.3 * pulse;
    const toCam = this.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(-DEPTH_BIAS);
    for (const e of this.sprites.values()) {
      const { s, target, unit, badge } = e;
      e.at.lerp(target, 1 - Math.exp(-dt * 12));
      s.position.copy(e.at).add(toCam);
      s.scale.y = SPRITE_H * (1 + 0.012 * Math.sin(this.time * 2.2 + e.phase)); // idle breathing; feet stay put (bottom anchor)
      const m = s.material;
      m.opacity = alive(unit) ? 1 : Math.max(0, m.opacity - dt * 1.5);
      s.visible = m.opacity > 0;
      m.color.setHex(unit.plumed ? 0xffd0ff : unit.team === 'ally' && unit.acted ? 0x8a8070 : 0xffffff);
      const key = alive(unit) ? statusTags(unit).join(' ') : '';
      if (key !== e.badgeKey) {
        e.badgeKey = key;
        badge.material.map?.dispose();
        badge.material.map = key ? badgeTexture(key) : null;
        badge.material.needsUpdate = true;
      }
      badge.visible = !!key && s.visible;
      badge.position.set(s.position.x, s.position.y + s.scale.y, s.position.z);
    }
    if (this.ash) {
      const a = this.ash.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < a.count; i++) {
        let y = a.getY(i) - dt * 0.35;
        if (y < 0) y += 12;
        a.setY(i, y);
        a.setX(i, a.getX(i) + Math.sin(y + i) * dt * 0.1);
      }
      a.needsUpdate = true;
    }
    this.renderer.render(this.scene, this.camera);
  }
}
