import type { PaletteEntry, Vec3 } from './types.ts';

export const AIR: PaletteEntry = { blockId: 'minecraft:air' };

export function fullId(id: string): string {
  return id.includes(':') ? id : `minecraft:${id}`;
}

export function entryKey(e: PaletteEntry): string {
  const p = e.properties;
  const props = p ? Object.keys(p).sort().map((k) => `${k}=${p[k]}`).join(',') : '';
  return `${e.blockId}[${props}]${e.tint ?? ''}`;
}

/** Texto de estado de bloco usado em comandos e esquemas: `minecraft:x[a=b,c=d]`. */
export function blockState(e: PaletteEntry): string {
  const p = e.properties;
  if (!p || !Object.keys(p).length) return e.blockId;
  return `${e.blockId}[${Object.keys(p).sort().map((k) => `${k}=${p[k]}`).join(',')}]`;
}

/** Grade densa de blocos. Índice = `(y * sizeZ + z) * sizeX + x`; valor 0 = ar. */
export class VoxelGrid {
  readonly size: Vec3;
  palette: PaletteEntry[];
  readonly data: Uint16Array;
  private keys = new Map<string, number>();

  constructor(size: Vec3, palette: PaletteEntry[] = [AIR], data?: Uint16Array) {
    this.size = size;
    this.palette = palette;
    this.data = data ?? new Uint16Array(size[0] * size[1] * size[2]);
    palette.forEach((e, i) => { const k = entryKey(e); if (!this.keys.has(k)) this.keys.set(k, i); });
  }

  index(x: number, y: number, z: number): number {
    return (y * this.size[2] + z) * this.size[0] + x;
  }

  inside(x: number, y: number, z: number): boolean {
    return x >= 0 && y >= 0 && z >= 0 && x < this.size[0] && y < this.size[1] && z < this.size[2];
  }

  get(x: number, y: number, z: number): number {
    return this.inside(x, y, z) ? this.data[this.index(x, y, z)] : 0;
  }

  entry(x: number, y: number, z: number): PaletteEntry {
    return this.palette[this.get(x, y, z)];
  }

  paletteIndex(entry: PaletteEntry): number {
    const key = entryKey(entry);
    let i = this.keys.get(key);
    if (i === undefined) {
      i = this.palette.length;
      if (i > 65535) throw new Error('Paleta excede 65535 entradas.');
      this.palette.push(entry);
      this.keys.set(key, i);
    }
    return i;
  }

  set(x: number, y: number, z: number, id: string, properties?: Record<string, string>): void {
    if (!this.inside(x, y, z)) return;
    const blockId = fullId(id);
    this.data[this.index(x, y, z)] =
      blockId === 'minecraft:air' ? 0 : this.paletteIndex(properties ? { blockId, properties } : { blockId });
  }

  clone(): VoxelGrid {
    return new VoxelGrid([...this.size], this.palette.map((e) => ({ ...e })), this.data.slice());
  }

  count(): number {
    let n = 0;
    for (const v of this.data) if (v) n++;
    return n;
  }

  /** Une entradas repetidas e remove as que não são usadas. */
  compact(): VoxelGrid {
    const used = new Uint8Array(this.palette.length);
    for (const v of this.data) used[v] = 1;
    const palette: PaletteEntry[] = [AIR];
    const seen = new Map<string, number>([[entryKey(AIR), 0]]);
    const remap = new Uint16Array(this.palette.length);
    this.palette.forEach((e, i) => {
      if (i === 0 || !used[i]) return;
      const k = entryKey(e);
      let j = seen.get(k);
      if (j === undefined) { j = palette.length; palette.push(e); seen.set(k, j); }
      remap[i] = j;
    });
    return new VoxelGrid([...this.size], palette, this.data.map((v) => remap[v]));
  }

  /** Recorta para a menor caixa que contém blocos. */
  trim(): VoxelGrid {
    const [sx, sy, sz] = this.size;
    const lo = [sx, sy, sz], hi = [-1, -1, -1];
    let i = 0;
    for (let y = 0; y < sy; y++) for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) {
      if (!this.data[i++]) continue;
      if (x < lo[0]) lo[0] = x; if (x > hi[0]) hi[0] = x;
      if (y < lo[1]) lo[1] = y; if (y > hi[1]) hi[1] = y;
      if (z < lo[2]) lo[2] = z; if (z > hi[2]) hi[2] = z;
    }
    if (hi[0] < 0) return new VoxelGrid([1, 1, 1]);
    const size: Vec3 = [hi[0] - lo[0] + 1, hi[1] - lo[1] + 1, hi[2] - lo[2] + 1];
    const out = new VoxelGrid(size, this.palette);
    for (let y = 0; y < size[1]; y++) for (let z = 0; z < size[2]; z++) {
      const from = this.index(lo[0], y + lo[1], z + lo[2]);
      out.data.set(this.data.subarray(from, from + size[0]), out.index(0, y, z));
    }
    return out;
  }

  /** Remove blocos totalmente cercados, deixando apenas a casca visível. */
  hollow(): VoxelGrid {
    const [sx, sy, sz] = this.size, d = this.data;
    const out = new VoxelGrid([...this.size], this.palette);
    const layer = sx * sz;
    let i = 0;
    for (let y = 0; y < sy; y++) for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++, i++) {
      if (!d[i]) continue;
      const buried = x > 0 && x < sx - 1 && y > 0 && y < sy - 1 && z > 0 && z < sz - 1 &&
        d[i - 1] && d[i + 1] && d[i - sx] && d[i + sx] && d[i - layer] && d[i + layer];
      if (!buried) out.data[i] = d[i];
    }
    return out;
  }
}
