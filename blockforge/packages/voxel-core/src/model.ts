import { VoxelGrid } from './grid.ts';
import { pixelBlock, sampleSkin, type Side, type SkinRef } from './skins.ts';
import type { Vec3 } from './types.ts';

/** Um bloco ou vários; com vários, cada "pixel" do modelo sorteia um (textura estável em qualquer escala). */
export type Mat = string | string[] | Ramp;
/** Do mais escuro ao mais claro: pinta manchas suaves, luz no topo e bordas escuras, como uma skin. */
export interface Ramp { ramp: string[] }
export type Face = 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom';
/** Detalhe pintado: face, x, y (canto superior esquerdo vendo a face de frente), largura, altura, material. */
export type Decal = [Face, number, number, number, number, Mat];

export interface Cube {
  /** Canto mínimo, em pixels do modelo (16 = 1 bloco de mob real). +Z é a frente. */
  from: Vec3;
  size: Vec3;
  mat: Mat;
  decals?: Decal[];
  skin?: SkinRef;
  /** Desenha os detalhes mesmo quando a skin aparece inteira. */
  paint?: boolean;
  /** Blocos que a skin não pode usar. */
  avoid?: RegExp;
}

export interface Bone {
  name: string;
  parent?: string;
  pivot: Vec3;
  /** Rotação em graus, ordem Z·Y·X (igual ao Blockbench). */
  rot?: Vec3;
  cubes: Cube[];
}

export type Pose = Record<string, { rot?: Vec3; move?: Vec3; scale?: Vec3 }>;
export interface Model { bones: Bone[] }

/** Matriz 3×4 por linhas. */
type Mat34 = number[];
const RAD = Math.PI / 180;

function rotation([x, y, z]: Vec3): number[] {
  const cx = Math.cos(x * RAD), sx = Math.sin(x * RAD), cy = Math.cos(y * RAD), sy = Math.sin(y * RAD), cz = Math.cos(z * RAD), sz = Math.sin(z * RAD);
  return [
    cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx,
    sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx,
    -sy, cy * sx, cy * cx,
  ];
}
function compose(a: Mat34, b: Mat34): Mat34 {
  const o: number[] = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++)
      o.push(a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0));
  }
  return o;
}
const apply = (m: Mat34, x: number, y: number, z: number): Vec3 => [
  m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];

/** Matrizes de mundo por osso: gira em torno do pivô e herda do pai. */
function solve(model: Model, pose: Pose): Map<string, Mat34> {
  const out = new Map<string, Mat34>();
  for (const b of model.bones) {
    const p = pose[b.name] ?? {}, base = b.rot ?? [0, 0, 0], add = p.rot ?? [0, 0, 0], mv = p.move ?? [0, 0, 0];
    const r = rotation([base[0] + add[0], base[1] + add[1], base[2] + add[2]]);
    const [px, py, pz] = b.pivot;
    const local = [
      r[0], r[1], r[2], px + mv[0] - (r[0] * px + r[1] * py + r[2] * pz),
      r[3], r[4], r[5], py + mv[1] - (r[3] * px + r[4] * py + r[5] * pz),
      r[6], r[7], r[8], pz + mv[2] - (r[6] * px + r[7] * py + r[8] * pz),
    ];
    const parent = b.parent ? out.get(b.parent) : undefined;
    if (b.parent && !parent) throw new Error(`Osso ${b.name}: pai "${b.parent}" deve vir antes.`);
    out.set(b.name, parent ? compose(parent, local) : local);
  }
  return out;
}

function hash(a: number, b: number, c: number, d: number): number {
  let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 2147483647) ^ Math.imul(d, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

const EPS = 1e-6;

interface Solid { m: Mat34; c: Vec3; h: Vec3; cube: Cube; seed: number }

/** Ruído suave (bilinear) em células de `s` pixels. */
function blotch(x: number, y: number, z: number, s: number, seed: number): number {
  const p = [x / s, y / s, z / s], i = p.map(Math.floor), f = p.map((v, k) => v - i[k]);
  let out = 0;
  for (let k = 0; k < 8; k++) {
    const o = [k & 1, (k >> 1) & 1, (k >> 2) & 1], w = o.reduce((a, b, j) => a * (b ? f[j] : 1 - f[j]), 1);
    out += w * (hash(i[0] + o[0], i[1] + o[1], i[2] + o[2], seed) % 1000) / 1000;
  }
  return out;
}

function rasterize(solids: Solid[], lo: Vec3, hi: Vec3, scale: number, draft = false): VoxelGrid {
  // Um voxel de folga em cada lado para as peças finas engrossadas.
  const size = [0, 1, 2].map((a) => Math.max(1, Math.round((hi[a] - lo[a]) * scale)) + 2) as Vec3;
  const mid = [(lo[0] + hi[0]) / 2, 0, (lo[2] + hi[2]) / 2];
  const grid = new VoxelGrid(size);
  const cache = new Map<string, number>();
  const idx = (id: string) => {
    let i = cache.get(id);
    if (i === undefined) { i = grid.paletteIndex({ blockId: `minecraft:${id}` }); cache.set(id, i); }
    return i;
  };

  for (const { m, c, h, cube, seed } of solids) {
    // Centro do sólido em coordenadas de voxel.
    const w = apply(m, c[0], c[1], c[2]);
    const cx = (w[0] - mid[0]) * scale + size[0] / 2, cy = (w[1] - lo[1]) * scale + 1, cz = (w[2] - mid[2]) * scale + size[2] / 2;
    // Eixos locais (colunas). Espessura mínima = norma L1 do eixo: um plano discreto assim nunca tem furos.
    const ax = [[m[0], m[4], m[8]], [m[1], m[5], m[9]], [m[2], m[6], m[10]]];
    const half = ax.map((v, i) => Math.max(h[i] * scale, (Math.abs(v[0]) + Math.abs(v[1]) + Math.abs(v[2])) / 2));
    const ext = [0, 1, 2].map((k) => Math.abs(ax[0][k]) * half[0] + Math.abs(ax[1][k]) * half[1] + Math.abs(ax[2][k]) * half[2]);
    const from = (p: number, e: number) => Math.max(0, Math.ceil(p - e - 0.5 - EPS));
    const to = (p: number, e: number, s: number) => Math.min(s - 1, Math.floor(p + e - 0.5 + EPS));
    const [W, H, D] = cube.size;
    // Voxel → pixel do modelo, por eixo.
    const px = [W / (2 * half[0]), H / (2 * half[1]), D / (2 * half[2])];
    // Cada detalhe ocupa no mínimo um voxel, mesmo em escalas pequenas.
    const decals = (cube.skin && !cube.paint && 1 / scale < 1.4 ? [] : cube.decals ?? []).map(([face, x, y, dw, dh, mat]) => {
      const pu = face === 'left' || face === 'right' ? px[2] : px[0];
      const pv = face === 'top' || face === 'bottom' ? px[2] : px[1];
      return { face, u: x + dw / 2, v: y + dh / 2, hu: Math.max(dw, pu) / 2 + EPS, hv: Math.max(dh, pv) / 2 + EPS, mat };
    }).reverse();

    const foot = 1 / scale, core = idx(typeof cube.mat === 'string' ? cube.mat : Array.isArray(cube.mat) ? cube.mat[0] : cube.mat.ramp[0]);
    // Peças finas mostram primeiro a face larga.
    const order = [0, 1, 2].sort((p, q) => (half[p] < 1 || half[q] < 1 ? half[p] - half[q] : 0) || (p === 2 ? -1 : q === 2 ? 1 : p - q));
    const skinAt = (ref: SkinRef, lx: number, ly: number, lz: number): number => {
      const pos = [lx / px[0], ly / px[1], lz / px[2]];
      let axis = 2, near = Infinity;
      for (const k of order) { const d = Math.min(pos[k], 2 * half[k] - pos[k]); if (d < near - 1e-4) { near = d; axis = k; } }
      const plus = pos[axis] > half[axis];
      let side: Side = axis === 0 ? (plus ? 'right' : 'left') : axis === 1 ? (plus ? 'top' : 'bottom') : plus ? 'front' : 'back';
      let [bw, bh, bd] = ref.box ?? cube.size;
      const [y0, y1] = ref.part ?? [0, ref.lying ? bd : bh];
      if (ref.lying) {
        // Caixa em pé: altura = comprimento (topo na cabeça), frente = barriga.
        side = side === 'front' ? 'top' : side === 'back' ? 'bottom' : side === 'bottom' ? 'front' : side === 'top' ? 'back' : side;
        return sampleSkin(ref, [bw, bh, bd], side, (lx * bw) / W, (lz * bh) / D, bd - (ly * bd) / H, foot);
      }
      return sampleSkin(ref, [bw, bh, bd], side, (lx * bw) / W, y0 + (ly * (y1 - y0)) / H, (lz * bd) / D, foot);
    };

    const x1 = to(cx, ext[0], size[0]), y1 = to(cy, ext[1], size[1]), z1 = to(cz, ext[2], size[2]);
    for (let y = from(cy, ext[1]); y <= y1; y++) for (let z = from(cz, ext[2]); z <= z1; z++) for (let x = from(cx, ext[0]); x <= x1; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, dz = z + 0.5 - cz;
      const a = dx * ax[0][0] + dy * ax[0][1] + dz * ax[0][2]; if (Math.abs(a) > half[0] + EPS) continue;
      const b = dx * ax[1][0] + dy * ax[1][1] + dz * ax[1][2]; if (Math.abs(b) > half[1] + EPS) continue;
      const e = dx * ax[2][0] + dy * ax[2][1] + dz * ax[2][2]; if (Math.abs(e) > half[2] + EPS) continue;
      // Rascunho mede só a silhueta; o miolo nunca aparece, então dispensa a pintura.
      const deep = Math.min(half[0] - Math.abs(a), half[1] - Math.abs(b), half[2] - Math.abs(e)) > Math.max(3, scale + 2);
      if (deep || (draft && !cube.skin?.cut)) { grid.data[grid.index(x, y, z)] = core; continue; }
      // Posição em pixels dentro do cubo.
      const lx = (a + half[0]) * px[0], ly = (b + half[1]) * px[1], lz = (e + half[2]) * px[2];
      let choice = cube.mat, painted = false;
      for (const d of decals) {
        let u: number, v: number, depth: number;
        switch (d.face) {
          case 'front': u = lx; v = H - ly; depth = half[2] - e; break;
          case 'back': u = W - lx; v = H - ly; depth = half[2] + e; break;
          case 'left': u = lz; v = H - ly; depth = half[0] + a; break;
          case 'right': u = D - lz; v = H - ly; depth = half[0] - a; break;
          case 'top': u = lx; v = lz; depth = half[1] - b; break;
          default: u = lx; v = D - lz; depth = half[1] + b;
        }
        if (depth < 1 && Math.abs(u - d.u) <= d.hu && Math.abs(v - d.v) <= d.hv) { choice = d.mat; painted = true; break; }
      }
      let id: string | undefined;
      if (cube.skin && !painted) {
        const rgb = skinAt(cube.skin, lx, ly, lz);
        if (rgb >= 0) id = pixelBlock(rgb, cube.avoid);
        else if (cube.skin.cut || (cube.skin.carve && scale >= 0.9 && Math.min(half[0] - Math.abs(a), half[1] - Math.abs(b), half[2] - Math.abs(e)) < scale)) continue;
      }
      if (id === undefined) {
        if (typeof choice === 'string') id = choice;
        else if (Array.isArray(choice)) id = choice[hash(Math.floor(lx + EPS), Math.floor(ly + EPS), Math.floor(lz + EPS), seed) % choice.length];
        else {
          const qx = Math.floor(lx + EPS), qy = Math.floor(ly + EPS), qz = Math.floor(lz + EPS), n = choice.ramp.length;
          const edges = [Math.min(lx, W - lx), Math.min(ly, H - ly), Math.min(lz, D - lz)].filter((v) => v < 1).length;
          const t = 0.18 + 0.55 * blotch(qx, qy, qz, 3, seed) + 0.17 * (hash(qx, qy, qz, seed) % 100) / 100 + 0.26 * (ly / H - 0.3) - (edges > 1 ? 0.13 : 0);
          id = choice.ramp[Math.min(n - 1, Math.max(0, Math.floor(t * n)))];
        }
      }
      grid.data[grid.index(x, y, z)] = idx(id);
    }
  }
  return grid.trim();
}

/** Altura natural da pose em pixels: nesse tamanho, cada pixel da skin vira um bloco. */
export function modelHeight(model: Model, pose: Pose = {}): number {
  const world = solve(model, pose);
  let lo = Infinity, hi = -Infinity;
  for (const b of model.bones) for (const c of b.cubes) {
    const m = world.get(b.name)!, k = pose[b.name]?.scale ?? [1, 1, 1];
    for (let i = 0; i < 8; i++) {
      const p = [0, 1, 2].map((a) => b.pivot[a] + (c.from[a] + ((i >> a) & 1) * c.size[a] - b.pivot[a]) * k[a]);
      const y = apply(m, p[0], p[1], p[2])[1];
      lo = Math.min(lo, y); hi = Math.max(hi, y);
    }
  }
  return hi - lo;
}

export interface VoxelizeOptions { height: number; pose?: Pose; hollow?: boolean }

/** Escala o modelo para exatamente `height` blocos; o resto acompanha na mesma proporção. */
export function voxelizeModel(model: Model, { height, pose = {}, hollow = true }: VoxelizeOptions): VoxelGrid {
  const world = solve(model, pose);
  const lo: Vec3 = [Infinity, Infinity, Infinity], hi: Vec3 = [-Infinity, -Infinity, -Infinity];
  const solids: Solid[] = [];
  model.bones.forEach((bone, bi) => bone.cubes.forEach((cube, ci) => {
    const m = world.get(bone.name)!, k = pose[bone.name]?.scale ?? [1, 1, 1];
    const h = [0, 1, 2].map((a) => (cube.size[a] * k[a]) / 2) as Vec3;
    const c = [0, 1, 2].map((a) => bone.pivot[a] + (cube.from[a] - bone.pivot[a]) * k[a] + h[a]) as Vec3;
    solids.push({ m, c, h, cube, seed: bi * 97 + ci });
    for (let i = 0; i < 8; i++) {
      const p = apply(m, c[0] + (i & 1 ? h[0] : -h[0]), c[1] + (i & 2 ? h[1] : -h[1]), c[2] + (i & 4 ? h[2] : -h[2]));
      for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], p[a]); hi[a] = Math.max(hi[a], p[a]); }
    }
  }));
  if (!solids.length) throw new Error('O modelo não contém nenhum cubo.');

  // Cantos girados e peças finas podem somar ou perder uma camada: ajusta até a altura bater.
  const span = Math.max(hi[1] - lo[1], 1e-3);
  let scale = height / span, small = 0, big = Infinity;
  let grid = rasterize(solids, lo, hi, scale, true), best = grid, chosen = scale;
  for (let i = 0; i < 24 && grid.size[1] !== height; i++) {
    if (grid.size[1] < height) small = scale; else big = scale;
    scale = big === Infinity ? scale * (1 + 0.6 / height) : small === 0 ? scale * (1 - 0.6 / height) : (small + big) / 2;
    grid = rasterize(solids, lo, hi, scale, true);
    if (Math.abs(grid.size[1] - height) < Math.abs(best.size[1] - height)) { best = grid; chosen = scale; }
  }
  const out = rasterize(solids, lo, hi, chosen);
  return hollow ? out.hollow() : out;
}
