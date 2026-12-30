import type { VoxelGrid } from './grid.ts';

/** Instâncias de uma entrada da paleta, ordenadas por Y. */
export interface InstanceBatch {
  paletteIndex: number;
  count: number;
  /** Matrizes 4×4 por colunas, prontas para `InstancedMesh.instanceMatrix`. */
  matrices: Float32Array;
  /** `prefix[y]` = quantas instâncias ficam abaixo da camada `y`; tamanho sizeY + 1. */
  prefix: Uint32Array;
}

export function buildInstances(grid: VoxelGrid): InstanceBatch[] {
  const [sx, sy, sz] = grid.size, d = grid.data, n = grid.palette.length;
  const counts = new Uint32Array(n);
  for (const v of d) counts[v]++;
  const out: (InstanceBatch | undefined)[] = [];
  for (let i = 1; i < n; i++) if (counts[i]) out[i] = { paletteIndex: i, count: 0, matrices: new Float32Array(counts[i] * 16), prefix: new Uint32Array(sy + 1) };
  let i = 0;
  for (let y = 0; y < sy; y++) {
    for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) {
      const v = d[i++];
      if (!v) continue;
      const b = out[v]!, o = b.count++ * 16, m = b.matrices;
      m[o] = m[o + 5] = m[o + 10] = m[o + 15] = 1;
      m[o + 12] = x; m[o + 13] = y; m[o + 14] = z;
    }
    for (const b of out) if (b) b.prefix[y + 1] = b.count;
  }
  return out.filter((b): b is InstanceBatch => !!b);
}
