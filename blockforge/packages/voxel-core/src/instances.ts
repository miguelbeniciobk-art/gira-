import type { VoxelGrid } from './grid.ts';
import { blockShape, isOpaqueCube } from './shapes.ts';

/** Instâncias de uma entrada da paleta, ordenadas por Y. */
export interface InstanceBatch {
  paletteIndex: number;
  count: number;
  /** Matrizes 4×4 por colunas, prontas para `InstancedMesh.instanceMatrix`. */
  matrices: Float32Array;
  /** `prefix[y]` = quantas instâncias ficam abaixo da camada `y`; tamanho sizeY + 1. */
  prefix: Uint32Array;
  /**
   * Oclusão ambiente de cubos cheios: 2 bits por canto de face (0 = livre, 3 = canto fechado),
   * faces na ordem +X −X +Y −Y +Z −Z e cantos na ordem do BoxGeometry; 2 inteiros por instância.
   */
  ao?: Uint32Array;
}

/** Por canto de face: deslocamentos na grade dos dois vizinhos laterais e do diagonal. */
const CORNERS: [number, number, number][][] = [];
{
  // Sinais (u, v) dos quatro vértices de cada face, como o THREE.BoxGeometry os gera.
  const faces: { n: [number, number, number]; u: [number, number, number]; v: [number, number, number] }[] = [
    { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] }, { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
    { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] }, { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
    { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] }, { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
  ];
  for (const f of faces) for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const at = (i: number, j: number) => f.n.map((n, k) => n + f.u[k] * i + f.v[k] * j) as [number, number, number];
    CORNERS.push([at(a, 0), at(0, b), at(a, b)]);
  }
}

export function buildInstances(grid: VoxelGrid): InstanceBatch[] {
  const [sx, sy, sz] = grid.size, d = grid.data, n = grid.palette.length;
  const counts = new Uint32Array(n);
  for (const v of d) counts[v]++;
  const out: (InstanceBatch | undefined)[] = [];
  const opaque = Uint8Array.from(grid.palette, (e, i) => (i && isOpaqueCube(e) ? 1 : 0));
  for (let i = 1; i < n; i++) if (counts[i]) out[i] = { paletteIndex: i, count: 0, matrices: new Float32Array(counts[i] * 16), prefix: new Uint32Array(sy + 1), ...(blockShape(grid.palette[i]).full ? { ao: new Uint32Array(counts[i] * 2) } : {}) };
  const solid = (x: number, y: number, z: number) => (x >= 0 && z >= 0 && y >= 0 && x < sx && y < sy && z < sz ? opaque[d[(y * sz + z) * sx + x]] : 0);
  let i = 0;
  for (let y = 0; y < sy; y++) {
    for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) {
      const v = d[i++];
      if (!v) continue;
      const b = out[v]!, k = b.count++, o = k * 16, m = b.matrices;
      m[o] = m[o + 5] = m[o + 10] = m[o + 15] = 1;
      m[o + 12] = x; m[o + 13] = y; m[o + 14] = z;
      if (!b.ao) continue;
      for (let c = 0; c < 24; c++) {
        const [s, t, q] = CORNERS[c];
        const s1 = solid(x + s[0], y + s[1], z + s[2]), s2 = solid(x + t[0], y + t[1], z + t[2]);
        const level = s1 && s2 ? 3 : s1 + s2 + solid(x + q[0], y + q[1], z + q[2]);
        if (level) b.ao[k * 2 + (c >> 4)] |= level << ((c & 15) * 2);
      }
    }
    for (const b of out) if (b) b.prefix[y + 1] = b.count;
  }
  return out.filter((b): b is InstanceBatch => !!b);
}
