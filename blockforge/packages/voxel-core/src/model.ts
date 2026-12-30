import { VoxelGrid } from './grid.ts';
import type { Vec3 } from './types.ts';

/** Um bloco ou vários; com vários, cada "pixel" do modelo sorteia um (textura estável em qualquer escala). */
export type Mat = string | string[];
export type Face = 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom';
/** Detalhe pintado: face, x, y (canto superior esquerdo vendo a face de frente), largura, altura, material. */
export type Decal = [Face, number, number, number, number, Mat];

export interface Cube {
  /** Canto mínimo, em pixels do modelo (16 = 1 bloco de mob real). +Z é a frente. */
  from: Vec3;
  size: Vec3;
  mat: Mat;
  decals?: Decal[];
}

export interface Bone {
  name: string;
  parent?: string;
  pivot: Vec3;
  /** Rotação em graus, ordem Z·Y·X (igual ao Blockbench). */
  rot?: Vec3;
  cubes: Cube[];
}

export type Pose = Record<string, { rot?: Vec3; move?: Vec3 }>;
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

function rasterize(solids: Solid[], lo: Vec3, hi: Vec3, scale: number): VoxelGrid {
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
    const mats = Array.isArray(cube.mat) ? cube.mat : [cube.mat];
    const [W, H, D] = cube.size;
    // Voxel → pixel do modelo, por eixo.
    const px = [W / (2 * half[0]), H / (2 * half[1]), D / (2 * half[2])];
    // Cada detalhe ocupa no mínimo um voxel, mesmo em escalas pequenas.
    const decals = (cube.decals ?? []).map(([face, x, y, dw, dh, mat]) => {
      const pu = face === 'left' || face === 'right' ? px[2] : px[0];
      const pv = face === 'top' || face === 'bottom' ? px[2] : px[1];
      return { face, u: x + dw / 2, v: y + dh / 2, hu: Math.max(dw, pu) / 2 + EPS, hv: Math.max(dh, pv) / 2 + EPS, mats: Array.isArray(mat) ? mat : [mat] };
    }).reverse();

    const x1 = to(cx, ext[0], size[0]), y1 = to(cy, ext[1], size[1]), z1 = to(cz, ext[2], size[2]);
    for (let y = from(cy, ext[1]); y <= y1; y++) for (let z = from(cz, ext[2]); z <= z1; z++) for (let x = from(cx, ext[0]); x <= x1; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, dz = z + 0.5 - cz;
      const a = dx * ax[0][0] + dy * ax[0][1] + dz * ax[0][2]; if (Math.abs(a) > half[0] + EPS) continue;
      const b = dx * ax[1][0] + dy * ax[1][1] + dz * ax[1][2]; if (Math.abs(b) > half[1] + EPS) continue;
      const e = dx * ax[2][0] + dy * ax[2][1] + dz * ax[2][2]; if (Math.abs(e) > half[2] + EPS) continue;
      // Posição em pixels dentro do cubo.
      const lx = (a + half[0]) * px[0], ly = (b + half[1]) * px[1], lz = (e + half[2]) * px[2];
      let choice = mats;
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
        if (depth < 1 && Math.abs(u - d.u) <= d.hu && Math.abs(v - d.v) <= d.hv) { choice = d.mats; break; }
      }
      const id = choice.length === 1 ? choice[0]
        : choice[hash(Math.floor(lx + EPS), Math.floor(ly + EPS), Math.floor(lz + EPS), seed) % choice.length];
      grid.data[grid.index(x, y, z)] = idx(id);
    }
  }
  return grid.trim();
}

export interface VoxelizeOptions { height: number; pose?: Pose; hollow?: boolean }

/** Escala o modelo para exatamente `height` blocos; o resto acompanha na mesma proporção. */
export function voxelizeModel(model: Model, { height, pose = {}, hollow = true }: VoxelizeOptions): VoxelGrid {
  const world = solve(model, pose);
  const lo: Vec3 = [Infinity, Infinity, Infinity], hi: Vec3 = [-Infinity, -Infinity, -Infinity];
  const solids: Solid[] = [];
  model.bones.forEach((bone, bi) => bone.cubes.forEach((cube, ci) => {
    const m = world.get(bone.name)!;
    const h: Vec3 = [cube.size[0] / 2, cube.size[1] / 2, cube.size[2] / 2];
    const c: Vec3 = [cube.from[0] + h[0], cube.from[1] + h[1], cube.from[2] + h[2]];
    solids.push({ m, c, h, cube, seed: bi * 97 + ci });
    for (let k = 0; k < 8; k++) {
      const p = apply(m, c[0] + (k & 1 ? h[0] : -h[0]), c[1] + (k & 2 ? h[1] : -h[1]), c[2] + (k & 4 ? h[2] : -h[2]));
      for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], p[a]); hi[a] = Math.max(hi[a], p[a]); }
    }
  }));
  if (!solids.length) throw new Error('O modelo não contém nenhum cubo.');

  // Cantos girados e peças finas podem somar ou perder uma camada: ajusta até a altura bater.
  const span = Math.max(hi[1] - lo[1], 1e-3);
  let scale = height / span, small = 0, big = Infinity;
  let grid = rasterize(solids, lo, hi, scale), best = grid;
  for (let i = 0; i < 24 && grid.size[1] !== height; i++) {
    if (grid.size[1] < height) small = scale; else big = scale;
    scale = big === Infinity ? scale * (1 + 0.6 / height) : small === 0 ? scale * (1 - 0.6 / height) : (small + big) / 2;
    grid = rasterize(solids, lo, hi, scale);
    if (Math.abs(grid.size[1] - height) < Math.abs(best.size[1] - height)) best = grid;
  }
  const out = grid.size[1] === height ? grid : best;
  return hollow ? out.hollow() : out;
}
