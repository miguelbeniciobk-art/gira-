import { Builder } from './builder.ts';
import { BLOCKS, shapeOf, variant } from './blocks.ts';
import { fullId, type VoxelGrid } from './grid.ts';
import { MAX_SIZE, type Category, type Vec3 } from './types.ts';

export const SHAPES = { sphere: 'Esfera', dome: 'Cúpula', cylinder: 'Cilindro', cone: 'Cone', pyramid: 'Pirâmide', box: 'Caixa', torus: 'Rosca', arch: 'Arco' } as const;
export type ShapeId = keyof typeof SHAPES;

/** Função de pertencimento em coordenadas normalizadas (-1..1 em X/Z e 0..1 em Y). */
const INSIDE: Record<ShapeId, (x: number, y: number, z: number) => boolean> = {
  sphere: (x, y, z) => x * x + (2 * y - 1) ** 2 + z * z <= 1,
  dome: (x, y, z) => x * x + y * y + z * z <= 1,
  cylinder: (x, _y, z) => x * x + z * z <= 1,
  cone: (x, y, z) => Math.hypot(x, z) <= 1 - y,
  pyramid: (x, y, z) => Math.max(Math.abs(x), Math.abs(z)) <= 1 - y,
  box: () => true,
  torus: (x, y, z) => ((Math.hypot(x, z) - 0.68) / 0.32) ** 2 + (2 * y - 1) ** 2 <= 1,
  arch: (x, y) => x * x + y * y <= 1 && (x / 0.62) ** 2 + (y / 0.7) ** 2 > 1,
};

export interface ShapeOptions { shape: ShapeId; size: Vec3; block: string; hollow?: boolean }

function fillShape(b: Builder, o: ShapeOptions, at: Vec3): void {
  const [w, h, d] = o.size, test = INSIDE[o.shape];
  // Tolerância de meio voxel arredonda melhor formas pequenas.
  const n = (i: number, s: number) => ((i + 0.5) / s) * 2 - 1;
  const has = (x: number, y: number, z: number) => x >= 0 && y >= 0 && z >= 0 && x < w && y < h && z < d && test(n(x, w), (y + 0.5) / h, n(z, d));
  for (let y = 0; y < h; y++) for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
    if (!has(x, y, z)) continue;
    if (o.hollow && has(x - 1, y, z) && has(x + 1, y, z) && has(x, y - 1, z) && has(x, y + 1, z) && has(x, y, z - 1) && has(x, y, z + 1)) continue;
    b.set(at[0] + x, at[1] + y, at[2] + z, o.block);
  }
}

export function buildShape(o: ShapeOptions): VoxelGrid {
  if (o.size.some((v) => !Number.isInteger(v) || v < 1 || v > MAX_SIZE)) throw new Error(`Cada dimensão deve ficar entre 1 e ${MAX_SIZE}.`);
  const b = new Builder(o.size);
  fillShape(b, o, [0, 0, 0]);
  return b.grid.trim();
}

// ------------------------------------------------------------------- planos

export const PLAN_OPS = ['box', 'walls', 'clear', 'gable_roof', 'pyramid_roof', 'sphere', 'dome', 'cylinder', 'cone', 'battlements', 'door'] as const;
export type PlanOp = (typeof PLAN_OPS)[number];
export interface PlanStep {
  op: PlanOp;
  /** Cantos inclusivos. */
  from: number[];
  to: number[];
  block: string;
  /** Telhado de duas águas: eixo da cumeeira. */
  axis?: 'x' | 'z';
  hollow?: boolean;
}
export interface BuildPlan { name: string; category: Category; size: number[]; steps: PlanStep[] }

/** Corrige IDs inventados por um modelo de linguagem ou digitados pelo usuário. */
export function safeBlock(raw: string): string {
  const id = fullId(String(raw).toLowerCase().trim().replace(/\s+/g, '_').replace(/\[.*$/, ''));
  if (BLOCKS.has(id)) return id;
  const words = id.slice(id.indexOf(':') + 1).split('_');
  let best = 'minecraft:stone', score = 0;
  for (const k of BLOCKS.keys()) {
    if (shapeOf(k) !== shapeOf(id)) continue;
    const w = k.slice(10).split('_'), hits = words.filter((x) => w.includes(x)).length, s = hits / (words.length + w.length - hits);
    if (s > score) { score = s; best = k; }
  }
  return best;
}

export function compilePlan(plan: BuildPlan): VoxelGrid {
  const size = plan.size.map((v) => Math.round(v)) as Vec3;
  if (size.length !== 3 || size.some((v) => !(v >= 1 && v <= MAX_SIZE))) throw new Error(`O plano tem dimensões inválidas (${plan.size.join('×')}).`);
  if (!plan.steps.length || plan.steps.length > 2000) throw new Error('O plano precisa ter entre 1 e 2000 passos.');
  const b = new Builder(size);
  for (const s of plan.steps) {
    const p = [...s.from, ...s.to].map((v) => Math.round(v));
    if (p.length !== 6 || p.some((v) => !Number.isFinite(v))) throw new Error('O plano contém coordenadas inválidas.');
    const lo = [0, 1, 2].map((i) => Math.max(0, Math.min(p[i], p[i + 3]))) as Vec3, hi = [0, 1, 2].map((i) => Math.min(size[i] - 1, Math.max(p[i], p[i + 3]))) as Vec3;
    if (lo.some((v, i) => v > hi[i])) continue;
    const block = safeBlock(s.block), dims = [hi[0] - lo[0] + 1, hi[1] - lo[1] + 1, hi[2] - lo[2] + 1] as Vec3;
    const facing = lo[2] > size[2] / 2 ? 'north' : lo[2] < size[2] / 4 ? 'south' : lo[0] < size[0] / 2 ? 'east' : 'west';
    switch (s.op) {
      case 'box': b.box(...lo, ...hi, block, defaults(block)); break;
      case 'walls': b.walls(...lo, ...hi, block, defaults(block)); break;
      case 'clear': b.box(...lo, ...hi, 'air'); break;
      case 'battlements': b.battlements(lo[0], hi[1], lo[2], hi[0], hi[2], block); break;
      case 'door': b.door(lo[0], lo[1], lo[2], shapeOf(block) === 'door' ? block.slice(10, -5) : 'oak', facing); break;
      case 'gable_roof': {
        const st = variant(block, 'stairs'), sl = variant(block, 'slab'), full = st && sl ? block : 'minecraft:dark_oak_planks';
        b.gable(lo[0], lo[1], lo[2], hi[0], hi[2], st && sl ? st : 'dark_oak_stairs', full, st && sl ? sl : 'dark_oak_slab', s.axis ?? 'z');
        break;
      }
      case 'pyramid_roof': fillShape(b, { shape: 'pyramid', size: dims, block, hollow: s.hollow }, lo); break;
      default: fillShape(b, { shape: s.op, size: dims, block, hollow: s.hollow }, lo);
    }
  }
  const grid = b.finish();
  if (!grid.count()) throw new Error('O plano não gerou nenhum bloco.');
  return grid;
}

function defaults(id: string): Record<string, string> | undefined {
  if (/_(log|stem)$|:(hay_block|quartz_pillar)$/.test(id)) return { axis: 'y' };
  if (id.endsWith('_leaves')) return { persistent: 'true' };
  if (id.endsWith('_stairs')) return { facing: 'north', half: 'bottom', shape: 'straight', waterlogged: 'false' };
  if (id.endsWith('_slab')) return { type: 'bottom', waterlogged: 'false' };
  if (id === 'minecraft:water') return { level: '0' };
  return undefined;
}

export interface HouseOptions { width: number; depth: number; floors: number; wall: string; roof: string; frame: string; flat?: boolean; name?: string }

/** Casa paramétrica usada pelo gerador local. */
export function housePlan(o: HouseOptions): BuildPlan {
  const w = Math.min(64, Math.max(7, o.width)), d = Math.min(64, Math.max(7, o.depth)), floors = Math.min(8, Math.max(1, o.floors)), H = 4;
  const x1 = w, z1 = d, wallTop = floors * H, roofH = o.flat ? 1 : Math.floor((w + 2) / 2) + 1;
  const size = [w + 2, wallTop + roofH + 1, d + 2], cx = Math.floor((w + 1) / 2);
  const s: PlanStep[] = [
    { op: 'box', from: [0, 0, 0], to: [w + 1, 0, d + 1], block: 'grass_block' }, { op: 'box', from: [1, 0, 1], to: [x1, 0, z1], block: 'cobblestone' },
    { op: 'box', from: [2, 0, 2], to: [x1 - 1, 0, z1 - 1], block: 'oak_planks' }, { op: 'walls', from: [1, 1, 1], to: [x1, wallTop, z1], block: o.wall },
  ];
  for (let f = 0; f < floors; f++) {
    const y = f * H;
    if (f) s.push({ op: 'box', from: [2, y, 2], to: [x1 - 1, y, z1 - 1], block: 'oak_planks' }, { op: 'walls', from: [1, y, 1], to: [x1, y, z1], block: o.frame });
    for (let x = 3; x < x1 - 1; x += 3) for (const z of [1, z1]) if (f || z === 1 || Math.abs(x - cx) > 1) s.push({ op: 'box', from: [x, y + 2, z], to: [x, y + 3, z], block: 'glass_pane' });
    for (let z = 3; z < z1 - 1; z += 3) for (const x of [1, x1]) s.push({ op: 'box', from: [x, y + 2, z], to: [x, y + 3, z], block: 'glass_pane' });
    s.push({ op: 'box', from: [cx, y + H, Math.floor(d / 2)], to: [cx, y + H, Math.floor(d / 2)], block: 'glowstone' });
  }
  for (const x of [1, x1]) for (const z of [1, z1]) s.push({ op: 'box', from: [x, 1, z], to: [x, wallTop, z], block: o.frame });
  if (o.flat) s.push({ op: 'box', from: [0, wallTop + 1, 0], to: [w + 1, wallTop + 1, d + 1], block: o.roof });
  else {
    s.push({ op: 'gable_roof', from: [0, wallTop, 0], to: [w + 1, wallTop + roofH, d + 1], block: o.roof, axis: 'z' });
    for (let i = 1; i < Math.floor((w + 2) / 2); i++) for (const z of [1, z1]) s.push({ op: 'box', from: [i + 1, wallTop + i, z], to: [w - i, wallTop + i, z], block: o.wall });
  }
  s.push({ op: 'door', from: [cx, 1, z1], to: [cx, 2, z1], block: 'spruce_door' });
  return { name: o.name ?? `Casa ${w}×${d}`, category: 'custom', size, steps: s };
}
