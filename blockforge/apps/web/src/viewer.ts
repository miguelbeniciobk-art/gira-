import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { blockInfo, blockShape, faceTextures, textureKey, type BlockShape, type Box, type FaceKind, type InstanceBatch, type PaletteEntry, type Vec3 } from '@blockforge/voxel-core';
import { PlayerMode } from './player.ts';
import { TextureLibrary } from './textures.ts';
import type { View } from './worker.ts';

export type GhostMode = 'off' | 'glass' | 'wire';
export type GridMode = 'off' | '1' | '5' | '16';
const FACES: FaceKind[] = ['side', 'top', 'bottom', 'front'];
const DIRS = ['east', 'west', 'up', 'down', 'south', 'north'];

interface Batch { data: InstanceBatch; mesh: THREE.InstancedMesh; ghost?: THREE.InstancedMesh; entry: PaletteEntry }
const isShared = (e: PaletteEntry) => blockInfo(e.blockId).transparent;

/** Caixa com UV recortada da textura conforme sua posição no bloco. */
function boxGeometry(b: Box, front: string | undefined, shape: BlockShape, index: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(b[3] - b[0], b[4] - b[1], b[5] - b[2]);
  g.translate((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2);
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = g.getAttribute('uv'), own = shape.uvs?.[index];
  const corner = new Float32Array(p.count).fill(-1);
  for (let i = 0; i < p.count; i++) {
    if (shape.full) corner[i] = i;
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), flat = n.getY(i) !== 0;
    if (own) { const r = flat ? own.top : own.side; uv.setXY(i, (r[0] + uv.getX(i) * (r[2] - r[0])) / 16, 1 - (r[3] - uv.getY(i) * (r[3] - r[1])) / 16); continue; }
    if (flat) {
      let u = x, v = 1 - z;
      for (let k = shape.turns ?? 0; k > 0; k--) [u, v] = [1 - v, u];
      uv.setXY(i, u, v);
    } else if (n.getX(i) !== 0) uv.setXY(i, n.getX(i) > 0 ? 1 - z : z, y);
    else uv.setXY(i, n.getZ(i) > 0 ? x : 1 - x, y);
  }
  g.setAttribute('corner', new THREE.BufferAttribute(corner, 1));
  g.clearGroups();
  // Faces na ordem +X −X +Y −Y +Z −Z, 6 índices cada.
  for (let f = 0; f < 6; f++) g.addGroup(f * 6, 6, DIRS[f] === front ? 3 : f === 2 ? 1 : f === 3 ? 2 : 0);
  return g;
}

/** Junta as peças e reordena os índices para haver um único draw call por material. */
function merged(parts: THREE.BufferGeometry[], remap: number[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts, false)!, buckets: number[][] = [[], [], [], []], index = g.index!;
  let at = 0;
  for (const p of parts) {
    for (const gr of p.groups) for (let i = 0; i < gr.count; i++) buckets[remap[gr.materialIndex!]].push(index.getX(at + gr.start + i));
    at += p.index!.count;
    p.dispose();
  }
  g.clearGroups();
  g.setIndex(buckets.flat());
  at = 0;
  buckets.forEach((b, m) => { if (b.length) g.addGroup(at, b.length, m); at += b.length; });
  return g;
}

/** Faces com a mesma textura compartilham o material de menor índice. */
function materialSlots(key: string): number[] {
  const keys = FACES.map((f) => faceTextures(key, f).join());
  return keys.map((k) => keys.indexOf(k));
}

function geometryFor(e: PaletteEntry): THREE.BufferGeometry {
  const s = blockShape(e), slots = materialSlots(textureKey(e)), parts = s.boxes.map((b, i) => boxGeometry(b, e.properties?.facing ?? (e.blockId.endsWith(':barrel') ? 'up' : undefined), s, i));
  if (s.cross) for (const a of [Math.PI / 4, -Math.PI / 4]) {
    const g = new THREE.PlaneGeometry(1, 1);
    g.rotateY(a); g.translate(0.5, 0.5 + (e.blockId.includes('potted_') ? 0.3 : 0), 0.5);
    g.setAttribute('corner', new THREE.BufferAttribute(new Float32Array(4).fill(-1), 1));
    g.addGroup(0, 6, s.boxes.length ? 3 : 0);
    parts.push(g);
  }
  const g = merged(parts, slots);
  // Troncos deitados: gira o bloco inteiro.
  const axis = e.properties?.axis;
  if (axis === 'x' || axis === 'z') { g.translate(-0.5, -0.5, -0.5); if (axis === 'x') g.rotateZ(Math.PI / 2); else g.rotateX(Math.PI / 2); g.translate(0.5, 0.5, 0.5); }
  return g;
}

/** Camada de corte: o topo exposto por ela não recebe a sombra das camadas ocultas. */
const cut = { value: 1e6 };
/** Oclusão ambiente: escurece cantos entre cubos com os 2 bits por vértice calculados no worker. */
function withOcclusion(shader: THREE.WebGLProgramParametersWithUniforms): void {
  shader.uniforms.uCut = cut;
  shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
    attribute uvec2 ao; attribute float corner; uniform float uCut; varying float vAo;`).replace('#include <begin_vertex>', `#include <begin_vertex>
    vAo = 1.0;
    int c = int(corner + 0.5);
    if (corner >= 0.0 && !(c >= 8 && c < 12 && instanceMatrix[3].y + 1.5 > uCut)) {
      uint bits = c < 16 ? ao.x >> uint(c * 2) : ao.y >> uint((c - 16) * 2);
      vAo = 1.0 - float(bits & 3u) * 0.17;
    }`);
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAo;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vAo;');
}
const backdrops = new Map<boolean, THREE.Texture>();
function backdrop(sky: boolean): THREE.Texture {
  let t = backdrops.get(sky);
  if (!t) {
    const c = document.createElement('canvas'), g = c.getContext('2d')!;
    c.width = 4; c.height = 256;
    const f = g.createLinearGradient(0, 0, 0, 256);
    for (const [at, color] of sky ? [[0, '#5fa4dc'], [0.6, '#b4daf0'], [1, '#e6f2ee']] as const : [[0, '#15181c'], [0.55, '#262c33'], [1, '#1a1d20']] as const) f.addColorStop(at, color);
    g.fillStyle = f; g.fillRect(0, 0, 4, 256);
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    backdrops.set(sky, t);
  }
  return t;
}

export class Viewer {
  readonly textures = new TextureLibrary();
  readonly player: PlayerMode;
  onPick?: (at: Vec3 | null) => void;
  /** Camadas visíveis (1..altura). */
  layer = 1;

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(45, 1, 0.1, 4000);
  private orbit: OrbitControls;
  private root = new THREE.Group();
  private batches: Batch[] = [];
  private view?: View;
  private ghost: GhostMode = 'off';
  private grid?: THREE.GridHelper;
  private gridMode: GridMode = '1';
  private sky = false;
  private hemi = new THREE.HemisphereLight(0xffffff, 0x6b6258, 1.7);
  private sun = new THREE.DirectionalLight(0xfff3e0, 2.4);
  private ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.32 }));
  private cursor = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.02, 1.02, 1.02)), new THREE.LineBasicMaterial({ color: 0xffb184, depthTest: false }));
  private dirty = true;
  private last = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.radius = 3;
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.cursor.visible = false;
    this.cursor.renderOrder = 10;
    this.scene.add(this.root, this.hemi, this.sun, this.sun.target, this.ground, this.cursor);
    this.camera.position.set(30, 24, 40);
    this.orbit = new OrbitControls(this.camera, canvas);
    this.orbit.enableDamping = true;
    this.orbit.maxPolarAngle = Math.PI * 0.95;
    this.orbit.addEventListener('change', () => this.invalidate());
    this.player = new PlayerMode(this.camera, canvas, (x, y, z) => this.solidTop(x, y, z));
    this.player.onExit = () => { this.orbit.enabled = true; this.frame(); };
    this.setTheme(false);
    this.bindPicking();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement!);
    this.resize();
    this.renderer.setAnimationLoop((t) => this.tick(t));
  }

  invalidate(): void { this.dirty = true; }

  private tick(t: number): void {
    const dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t;
    if (this.player.active) { this.player.update(dt); this.dirty = true; } else this.orbit.update();
    if (!this.dirty) return;
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
  }

  resize(): void {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement!;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.invalidate();
  }

  setTheme(sky: boolean): void {
    this.sky = sky;
    this.scene.background = backdrop(sky);
    this.hemi.intensity = sky ? 2.4 : 2;
    this.sun.intensity = sky ? 3.1 : 2.8;
    this.setGrid(this.gridMode);
  }

  setGrid(mode: GridMode): void {
    this.gridMode = mode;
    if (this.grid) { this.scene.remove(this.grid); this.grid.dispose(); this.grid = undefined; }
    if (mode !== 'off') {
      const [sx, , sz] = this.view?.size ?? [16, 16, 16], step = Number(mode);
      const n = Math.min(400, Math.ceil((Math.max(sx, sz) * 1.6 + 8) / step / 2) * 2), c = this.sky ? [0x4d7f9e, 0x7fb0cf] : [0x596066, 0x30363a];
      this.grid = new THREE.GridHelper(n * step, n, c[0], c[1]);
      // Alinha as linhas às bordas dos blocos quando a medida é ímpar.
      this.grid.position.set((sx % 2) / 2, -0.01, (sz % 2) / 2);
      this.scene.add(this.grid);
    }
    this.invalidate();
  }

  show(view: View, reframe: boolean): void {
    this.view = view;
    for (const b of this.batches) this.dispose(b);
    this.root.clear();
    const [sx, sy, sz] = view.size;
    this.root.position.set(-sx / 2, 0, -sz / 2);
    this.batches = view.batches.map((data) => {
      const entry = view.palette[data.paletteIndex], geometry = geometryFor(entry);
      if (data.ao) geometry.setAttribute('ao', new THREE.InstancedBufferAttribute(data.ao, 2));
      const mesh = new THREE.InstancedMesh(geometry, this.materials(entry), 0);
      mesh.instanceMatrix = new THREE.InstancedBufferAttribute(data.matrices, 16);
      mesh.count = data.count;
      mesh.frustumCulled = false;
      mesh.castShadow = !isShared(entry);
      mesh.receiveShadow = true;
      mesh.name = entry.blockId;
      this.root.add(mesh);
      return { data, mesh, entry };
    });
    const r = Math.hypot(sx, sy, sz) / 2 + 2, cam = this.sun.shadow.camera;
    this.sun.position.set(r * 1.1, r * 2 + sy / 2, r * 1.4);
    this.sun.target.position.set(0, sy / 2, 0);
    Object.assign(cam, { left: -r, right: r, top: r, bottom: -r, near: 0.5, far: r * 6 });
    cam.updateProjectionMatrix();
    this.sun.shadow.normalBias = 0.04 + r / 2048;
    this.ground.scale.setScalar(r * 12);
    this.ground.position.y = -0.02;
    this.cursor.visible = false;
    this.setGrid(this.gridMode);
    this.setLayer(reframe ? sy : Math.min(this.layer, sy));
    if (reframe) { if (this.player.active) this.player.exit(); else this.frame(); }
  }

  private materials(e: PaletteEntry): THREE.Material[] {
    const info = blockInfo(e.blockId), shape = blockShape(e), key = textureKey(e), thin = shape.cross || shape.small;
    const make = (face: FaceKind) => {
      const map = this.textures.texture(key, face);
      const m = new THREE.MeshLambertMaterial({
        map, color: e.tint ?? 0xffffff, transparent: !!info.transparent, alphaTest: info.transparent ? 0.02 : !shape.full || info.pattern === 'leaves' || /spawner|grate/.test(key) ? 0.4 : 0, depthWrite: e.blockId !== 'minecraft:water',
        side: thin ? THREE.DoubleSide : THREE.FrontSide, ...(info.emissive ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.55 } : {}),
      });
      if (shape.full) m.onBeforeCompile = withOcclusion;
      return m;
    };
    const made: THREE.Material[] = [];
    return materialSlots(key).map((slot, i) => (made[i] = made[slot] ?? make(FACES[slot])));
  }

  private dispose(b: Batch): void {
    for (const m of [b.mesh, b.ghost]) {
      if (!m) continue;
      for (const x of new Set([m.material].flat())) x.dispose();
      m.dispose();
    }
    b.mesh.geometry.dispose();
  }

  setLayer(layer: number): void {
    this.layer = layer;
    cut.value = layer;
    for (const b of this.batches) { b.mesh.count = b.data.prefix[layer]; b.mesh.visible = b.mesh.count > 0; }
    this.updateGhost();
    this.renderer.shadowMap.needsUpdate = true;
    this.invalidate();
  }

  setGhost(mode: GhostMode): void {
    if (mode !== this.ghost) for (const b of this.batches) if (b.ghost) { this.root.remove(b.ghost); (b.ghost.material as THREE.Material).dispose(); b.ghost.dispose(); b.ghost = undefined; }
    this.ghost = mode;
    this.updateGhost();
    this.invalidate();
  }

  /** As camadas futuras usam as mesmas matrizes em ordem inversa, então basta ajustar `count`. */
  private updateGhost(): void {
    if (this.ghost === 'off') return;
    for (const b of this.batches) {
      const rest = b.data.count - b.data.prefix[this.layer];
      if (rest && !b.ghost) {
        const src = b.data.matrices, rev = new Float32Array(src.length);
        for (let i = 0; i < b.data.count; i++) rev.set(src.subarray(i * 16, i * 16 + 16), (b.data.count - 1 - i) * 16);
        const mat = new THREE.MeshBasicMaterial({ color: blockInfo(b.entry.blockId).color, transparent: true, depthWrite: false, opacity: this.ghost === 'wire' ? 0.16 : 0.1, wireframe: this.ghost === 'wire' });
        b.ghost = new THREE.InstancedMesh(b.mesh.geometry, mat, 0);
        b.ghost.instanceMatrix = new THREE.InstancedBufferAttribute(rev, 16);
        b.ghost.frustumCulled = false;
        this.root.add(b.ghost);
      }
      if (b.ghost) { b.ghost.count = rest; b.ghost.visible = rest > 0; }
    }
  }

  /** Total de instâncias existentes nos InstancedMesh, por bloco (independe da camada visível). */
  instanceCounts(): Map<string, number> {
    const out = new Map<string, number>();
    for (const b of this.batches) out.set(b.entry.blockId, (out.get(b.entry.blockId) ?? 0) + b.mesh.instanceMatrix.count);
    return out;
  }
  /** Instâncias realmente desenhadas agora. */
  drawnCount(): number { return this.batches.reduce((s, b) => s + b.mesh.count, 0); }

  frame(): void {
    if (!this.view) return;
    const [sx, sy, sz] = this.view.size, r = Math.hypot(sx, sy, sz) / 2, half = Math.tan((this.camera.fov / 2) * Math.PI / 180) * Math.min(1, this.camera.aspect);
    const dist = Math.max(6, (r / half) * 1.16);
    // Alvo um pouco abaixo do centro: a barra de camadas cobre a base da cena.
    this.orbit.target.set(0, sy / 2 - r * 0.1, 0);
    this.camera.position.set(dist * 0.5, sy / 2 + dist * 0.34, dist * 0.8);
    this.camera.near = 0.1;
    this.camera.far = dist * 6 + 500;
    this.camera.updateProjectionMatrix();
    this.orbit.maxDistance = dist * 4;
    this.orbit.update();
    this.invalidate();
  }

  /** Imagem do modelo sem grade nem chão, usada por tools/make-thumbs.mjs. */
  snapshot(w: number, h: number): string {
    if (this.grid) this.grid.visible = false;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.frame();
    const [, sy] = this.view!.size;
    this.orbit.target.y = sy / 2;
    this.camera.position.sub(new THREE.Vector3(0, sy / 2, 0)).multiplyScalar(0.8).add(new THREE.Vector3(0, sy / 2, 0));
    this.camera.lookAt(this.orbit.target);
    this.renderer.render(this.scene, this.camera);
    return this.canvas.toDataURL('image/webp', 0.72);
  }

  togglePlayer(): boolean {
    if (this.player.active) { this.player.exit(); return false; }
    if (!this.view) return false;
    const [sx, , sz] = this.view.size;
    this.orbit.enabled = false;
    this.cursor.visible = false;
    this.player.enter(sx % 2 ? 0 : 0.5, 0, sz / 2 + 5);
    return true;
  }

  /** Altura da superfície de colisão no bloco que contém o ponto (mundo), ou -1 se for livre. */
  private solidTop(wx: number, wy: number, wz: number): number {
    if (wy < 0) return 0;
    const v = this.view;
    if (!v) return -1;
    const [sx, sy, sz] = v.size, x = Math.floor(wx + sx / 2), y = Math.floor(wy), z = Math.floor(wz + sz / 2);
    if (x < 0 || z < 0 || x >= sx || z >= sz || y >= sy) return -1;
    const i = v.data[(y * sz + z) * sx + x];
    if (!i) return -1;
    const s = blockShape(v.palette[i]);
    if (!s.solid) return -1;
    const lx = wx + sx / 2 - x, ly = wy - y, lz = wz + sz / 2 - z;
    let top = -1;
    for (const b of s.boxes) if (lx >= b[0] && lx <= b[3] && lz >= b[2] && lz <= b[5] && ly >= b[1] && ly < b[4]) top = Math.max(top, y + b[4]);
    return top;
  }

  private bindPicking(): void {
    let sx = 0, sy = 0, t = 0;
    this.canvas.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; t = performance.now(); });
    this.canvas.addEventListener('pointerup', (e) => {
      if (this.player.active || e.button !== 0 || Math.hypot(e.clientX - sx, e.clientY - sy) > 5 || performance.now() - t > 600) return;
      const at = this.pick(e.clientX, e.clientY);
      this.select(at);
      this.onPick?.(at);
    });
  }

  select(at: Vec3 | null): void {
    this.cursor.visible = !!at;
    if (at) this.cursor.position.set(...at).addScalar(0.5).add(this.root.position);
    this.invalidate();
  }

  /** Percorre a grade ao longo do raio (DDA): custo independe do número de blocos. */
  pick(clientX: number, clientY: number): Vec3 | null {
    const v = this.view;
    if (!v) return null;
    const r = this.canvas.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.camera);
    const o = ray.ray.origin.clone().sub(this.root.position), d = ray.ray.direction, size = [v.size[0], this.layer, v.size[2]];
    const hit = new THREE.Ray(o, d).intersectBox(new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(...(size as Vec3))), new THREE.Vector3());
    if (!hit) return null;
    const start = o.x >= 0 && o.y >= 0 && o.z >= 0 && o.x <= size[0] && o.y <= size[1] && o.z <= size[2] ? o : hit;
    const p = start.toArray(), dir = d.toArray(), cell = p.map((c, i) => Math.min(size[i] - 1, Math.max(0, Math.floor(c)))), step = dir.map(Math.sign);
    const delta = dir.map((c) => (c ? Math.abs(1 / c) : Infinity)), next = dir.map((c, i) => (c ? ((c > 0 ? cell[i] + 1 : cell[i]) - p[i]) / c : Infinity));
    while (cell.every((c, i) => c >= 0 && c < size[i])) {
      if (v.data[(cell[1] * v.size[2] + cell[2]) * v.size[0] + cell[0]]) return cell as Vec3;
      const a = next[0] < next[1] ? (next[0] < next[2] ? 0 : 2) : next[1] < next[2] ? 1 : 2;
      cell[a] += step[a];
      next[a] += delta[a];
    }
    return null;
  }
}
