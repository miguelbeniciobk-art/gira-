import { blockInfo, shapeOf } from './blocks.ts';
import { blockShape } from './shapes.ts';
import { VoxelGrid } from './grid.ts';
import { MAX_SIZE, type Vec3 } from './types.ts';

type Props = Record<string, string>;

/** Pequena API de construção sobre a grade; tudo que cai fora dos limites é ignorado. */
export class Builder {
  grid: VoxelGrid;
  constructor(size: Vec3) { this.grid = new VoxelGrid(size); }

  set(x: number, y: number, z: number, id: string, p?: Props): this { this.grid.set(x, y, z, id, p); return this; }

  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, id: string, p?: Props): this {
    const [sx, sy, sz] = this.grid.size;
    for (let y = Math.max(0, Math.min(y0, y1)); y <= Math.min(sy - 1, Math.max(y0, y1)); y++)
      for (let z = Math.max(0, Math.min(z0, z1)); z <= Math.min(sz - 1, Math.max(z0, z1)); z++)
        for (let x = Math.max(0, Math.min(x0, x1)); x <= Math.min(sx - 1, Math.max(x0, x1)); x++) this.grid.set(x, y, z, id, p);
    return this;
  }

  /** Só as quatro paredes. */
  walls(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, id: string, p?: Props): this {
    return this.box(x0, y0, z0, x1, y1, z0, id, p).box(x0, y0, z1, x1, y1, z1, id, p)
      .box(x0, y0, z0, x0, y1, z1, id, p).box(x1, y0, z0, x1, y1, z1, id, p);
  }

  /** Ameias alternadas sobre um retângulo. */
  battlements(x0: number, y: number, z0: number, x1: number, z1: number, id: string): this {
    for (let x = x0; x <= x1; x++) for (const z of [z0, z1]) if ((x - x0) % 2 === 0) this.set(x, y, z, id);
    for (let z = z0; z <= z1; z++) for (const x of [x0, x1]) if ((z - z0) % 2 === 0) this.set(x, y, z, id);
    return this;
  }

  door(x: number, y: number, z: number, wood: string, facing: string, hinge = 'left'): this {
    const p = { facing, hinge, open: 'false', powered: 'false' };
    return this.set(x, y, z, `${wood}_door`, { ...p, half: 'lower' }).set(x, y + 1, z, `${wood}_door`, { ...p, half: 'upper' });
  }

  /** Telhado de duas águas com cumeeira no eixo maior indicado; devolve o Y do topo. */
  gable(x0: number, y: number, z0: number, x1: number, z1: number, stairs: string, full: string, slab: string, axis: 'x' | 'z' = 'z', infill?: string, overhang = 0): number {
    const along = axis === 'z' ? [z0, z1] : [x0, x1], across = axis === 'z' ? [x0, x1] : [z0, z1];
    const width = across[1] - across[0] + 1, steps = Math.floor(width / 2);
    const put = (a: number, h: number, t: number, id: string, p?: Props) => (axis === 'z' ? this.set(a, h, t, id, p) : this.set(t, h, a, id, p));
    const up = axis === 'z' ? ['east', 'west'] : ['south', 'north'];
    for (let i = 0; i < steps; i++) for (let t = along[0]; t <= along[1]; t++) {
      put(across[0] + i, y + i, t, stairs, { facing: up[0], half: 'bottom', shape: 'straight', waterlogged: 'false' });
      put(across[1] - i, y + i, t, stairs, { facing: up[1], half: 'bottom', shape: 'straight', waterlogged: 'false' });
      if (infill && (t === along[0] + overhang || t === along[1] - overhang))
        for (let a = across[0] + i + 1; a < across[1] - i; a++) if (i > 0 || overhang === 0) put(a, y + i, t, infill);
    }
    let top = y + steps - 1;
    if (width % 2) {
      const m = across[0] + steps;
      for (let t = along[0]; t <= along[1]; t++) { put(m, top, t, full); put(m, top + 1, t, slab, { type: 'bottom', waterlogged: 'false' }); }
      top++;
    }
    return top;
  }

  /** Liga cercas, painéis e grades aos vizinhos. */
  finish(): VoxelGrid {
    const g = this.grid, [sx, sy, sz] = g.size;
    const joins = (x: number, y: number, z: number, kind: string) => {
      if (!g.get(x, y, z)) return 'false';
      const e = g.entry(x, y, z), s = shapeOf(e.blockId);
      if (s === 'fence' || s === 'pane') return String(s === kind);
      return String(s === 'full' && blockShape(e).solid && !e.blockId.endsWith('_leaves'));
    };
    for (let y = 0; y < sy; y++) for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) {
      if (!g.get(x, y, z)) continue;
      const id = g.entry(x, y, z).blockId, kind = shapeOf(id);
      if (kind !== 'fence' && kind !== 'pane') continue;
      g.set(x, y, z, id, { north: joins(x, y, z - 1, kind), south: joins(x, y, z + 1, kind), east: joins(x + 1, y, z, kind), west: joins(x - 1, y, z, kind), waterlogged: 'false' });
    }
    return g.compact();
  }
}

/**
 * Amplia uma construção k vezes. Cada bloco vira k³ sub-blocos seguindo sua própria geometria,
 * então uma escada ampliada continua inclinada. Itens pequenos permanecem com 1 bloco.
 */
export function scaleGrid(src: VoxelGrid, k: number): VoxelGrid {
  if (k === 1) return src;
  const size = src.size.map((v) => v * k) as Vec3;
  if (size.some((v) => v > MAX_SIZE)) throw new Error(`Escala ${k}× resulta em ${size.join('×')}, acima do limite de ${MAX_SIZE}.`);
  const out = new VoxelGrid(size), [sx, sy, sz] = src.size, e = 1e-6;
  const pattern = src.palette.map((entry) => {
    const s = blockShape(entry), base = blockInfo(entry.blockId).base, cells: Vec3[] = [];
    const small = !!s.small;
    if (small) cells.push([k >> 1, entry.properties?.hanging === 'true' ? k - 1 : 0, k >> 1]);
    else for (let y = 0; y < k; y++) for (let z = 0; z < k; z++) for (let x = 0; x < k; x++) {
      if (s.boxes.some((b) => x / k < b[3] - e && (x + 1) / k > b[0] + e && y / k < b[4] - e && (y + 1) / k > b[1] + e && z / k < b[5] - e && (z + 1) / k > b[2] + e)) cells.push([x, y, z]);
    }
    return { cells, id: small || !base ? entry : { blockId: base } };
  });
  const map = pattern.map((p, i) => (i ? out.paletteIndex(p.id) : 0));
  for (let y = 0; y < sy; y++) for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) {
    const v = src.get(x, y, z);
    if (v) for (const [dx, dy, dz] of pattern[v].cells) out.data[out.index(x * k + dx, y * k + dy, z * k + dz)] = map[v];
  }
  return out;
}
