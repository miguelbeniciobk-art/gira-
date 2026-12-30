/**
 * Exportadores binários sem dependências, para rodar no navegador e no Android.
 * Espelham services/exporter-py; tests/test_parity.py compara os dois lados.
 */
import { AIR, blockState, fullId, type VoxelGrid } from './grid.ts';
import type { BuildMeta, PaletteEntry } from './types.ts';

export type StructureFormat = 'schem' | 'litematic' | 'mcstructure';

const DATA_VERSIONS: Record<string, number> = {
  '1.20': 3463, '1.20.1': 3465, '1.20.2': 3578, '1.20.4': 3700, '1.20.6': 3839,
  '1.21': 3953, '1.21.1': 3955, '1.21.3': 4082, '1.21.4': 4189, '1.21.5': 4325, '1.21.6': 4435, '1.21.8': 4440,
};

// --------------------------------------------------------------- escrita NBT

const BYTE = 1, SHORT = 2, INT = 3, LONG = 4, BYTES = 7, STRING = 8, LIST = 9, COMPOUND = 10, INTS = 11, LONGS = 12;
interface Tag { id: number; write: (w: Writer) => void }

class Writer {
  private buf = new Uint8Array(1 << 16);
  private view = new DataView(this.buf.buffer);
  private at = 0;
  private little: boolean;
  constructor(little: boolean) { this.little = little; }

  private room(n: number): number {
    const at = this.at, need = at + n;
    if (need > this.buf.length) {
      const next = new Uint8Array(Math.max(need, this.buf.length * 2));
      next.set(this.buf);
      this.buf = next;
      this.view = new DataView(next.buffer);
    }
    this.at = need;
    return at;
  }
  u8(v: number): void { const a = this.room(1); this.view.setUint8(a, v); }
  i16(v: number): void { const a = this.room(2); this.view.setInt16(a, v, this.little); }
  i32(v: number): void { const a = this.room(4); this.view.setInt32(a, v, this.little); }
  i64(v: bigint): void { const a = this.room(8); this.view.setBigInt64(a, v, this.little); }
  bytes(b: Uint8Array): void { const a = this.room(b.length); this.buf.set(b, a); }
  /** 64 bits a partir de duas metades sem sinal. */
  halves(lo: number, hi: number): void {
    const a = this.room(8);
    this.view.setUint32(a + (this.little ? 0 : 4), lo, this.little);
    this.view.setUint32(a + (this.little ? 4 : 0), hi, this.little);
  }
  text(s: string): void {
    const b = new TextEncoder().encode(s);
    const a = this.room(2);
    this.view.setUint16(a, b.length, this.little);
    this.bytes(b);
  }
  done(): Uint8Array { return this.buf.slice(0, this.at); }
}

const byte = (v: number | boolean): Tag => ({ id: BYTE, write: (w) => w.u8(Number(v)) });
const short = (v: number): Tag => ({ id: SHORT, write: (w) => w.i16(v) });
const int = (v: number): Tag => ({ id: INT, write: (w) => w.i32(v) });
const long = (v: number): Tag => ({ id: LONG, write: (w) => w.i64(BigInt(v)) });
const string = (v: string): Tag => ({ id: STRING, write: (w) => w.text(v) });
const byteArray = (v: Uint8Array): Tag => ({ id: BYTES, write: (w) => { w.i32(v.length); w.bytes(v); } });
const intArray = (v: number[]): Tag => ({ id: INTS, write: (w) => { w.i32(v.length); v.forEach((x) => w.i32(x)); } });
/** Metades de 32 bits, a menos significativa primeiro. */
const longArray = (v: Uint32Array): Tag => ({ id: LONGS, write: (w) => { w.i32(v.length / 2); for (let i = 0; i < v.length; i += 2) w.halves(v[i], v[i + 1]); } });
const list = (id: number, items: Tag[]): Tag => ({ id: LIST, write: (w) => { w.u8(id); w.i32(items.length); items.forEach((t) => t.write(w)); } });
const intList = (v: Int32Array): Tag => ({ id: LIST, write: (w) => { w.u8(INT); w.i32(v.length); for (const x of v) w.i32(x); } });
const compound = (tags: Record<string, Tag>): Tag => ({
  id: COMPOUND,
  write: (w) => { for (const [k, t] of Object.entries(tags)) { w.u8(t.id); w.text(k); t.write(w); } w.u8(0); },
});

function file(tags: Record<string, Tag>, little = false): Uint8Array {
  const w = new Writer(little);
  w.u8(COMPOUND);
  w.text('');
  compound(tags).write(w);
  return w.done();
}

// ------------------------------------------------------------------ formatos

const sorted = (e: PaletteEntry) => Object.entries(e.properties ?? {}).sort(([a], [b]) => (a < b ? -1 : 1));
const dataVersion = (meta: BuildMeta) => DATA_VERSIONS[meta.minecraftVersion] ?? DATA_VERSIONS['1.21.4'];

function schem(grid: VoxelGrid, meta: BuildMeta): Uint8Array {
  const [sx, sy, sz] = grid.size, states = new Map<string, number>();
  const remap = grid.palette.map((e) => { const s = blockState(e); if (!states.has(s)) states.set(s, states.size); return states.get(s)!; });
  const data = new Uint8Array(grid.data.length * 3);
  let n = 0;
  for (const c of grid.data) { let v = remap[c]; while (v > 127) { data[n++] = (v & 127) | 128; v >>>= 7; } data[n++] = v; }
  return file({
    Schematic: compound({
      Version: int(3), DataVersion: int(dataVersion(meta)),
      Metadata: compound({ Name: string(meta.name), Author: string('BlockForge Studio'), Date: long(Date.now()) }),
      Width: short(sx), Height: short(sy), Length: short(sz), Offset: intArray([0, 0, 0]),
      Blocks: compound({ Palette: compound(Object.fromEntries([...states].map(([s, i]) => [s, int(i)]))), Data: byteArray(data.subarray(0, n)), BlockEntities: list(COMPOUND, []) }),
    }),
  });
}

function litematic(grid: VoxelGrid, meta: BuildMeta): Uint8Array {
  const [sx, sy, sz] = grid.size, bits = Math.max(2, 32 - Math.clz32(grid.palette.length - 1)), now = Date.now();
  // Sem alinhamento: um valor pode atravessar dois longs. `>>> 0` é implícito no Uint32Array.
  const packed = new Uint32Array(Math.ceil((grid.data.length * bits) / 64) * 2);
  for (let i = 0; i < grid.data.length; i++) {
    const at = i * bits, w = Math.floor(at / 32), s = at % 32, v = grid.data[i];
    packed[w] |= v << s;
    if (s + bits > 32) packed[w + 1] |= v >>> (32 - s);
  }
  const vec = (x: number, y: number, z: number) => compound({ x: int(x), y: int(y), z: int(z) });
  const empty = () => list(COMPOUND, []);
  return file({
    MinecraftDataVersion: int(dataVersion(meta)), Version: int(6), SubVersion: int(1),
    Metadata: compound({
      Name: string(meta.name), Author: string('BlockForge Studio'), Description: string(''), TimeCreated: long(now), TimeModified: long(now),
      RegionCount: int(1), TotalBlocks: int(grid.count()), TotalVolume: int(sx * sy * sz), EnclosingSize: vec(sx, sy, sz),
    }),
    Regions: compound({
      [meta.name]: compound({
        Position: vec(0, 0, 0), Size: vec(sx, sy, sz),
        BlockStatePalette: list(COMPOUND, grid.palette.map((e) => {
          const p = sorted(e);
          return compound({ Name: string(e.blockId), ...(p.length ? { Properties: compound(Object.fromEntries(p.map(([k, v]) => [k, string(v)]))) } : {}) });
        })),
        BlockStates: longArray(packed), Entities: empty(), TileEntities: empty(), PendingBlockTicks: empty(), PendingFluidTicks: empty(),
      }),
    }),
  });
}

function mcstructure(grid: VoxelGrid): Uint8Array {
  const [sx, sy, sz] = grid.size, indices = new Int32Array(grid.data.length);
  let n = 0;
  // O Bedrock percorre X, depois Y, depois Z (Z varia mais rápido).
  for (let x = 0; x < sx; x++) for (let y = 0; y < sy; y++) for (let z = 0; z < sz; z++) indices[n++] = grid.data[(y * sz + z) * sx + x];
  return file({
    format_version: int(1),
    size: intList(Int32Array.from(grid.size)),
    structure: compound({
      block_indices: list(LIST, [intList(indices), intList(new Int32Array(indices.length).fill(-1))]),
      entities: list(COMPOUND, []),
      palette: compound({
        default: compound({
          block_palette: list(COMPOUND, grid.palette.map((e) => { const [name, states] = toBedrock(e); return compound({ name: string(name), states: compound(states), version: int(BLOCK_VERSION) }); })),
          block_position_data: compound({}),
        }),
      }),
    }),
    structure_world_origin: intList(new Int32Array(3)),
  }, true);
}

/** NBT sem compressão; `.schem` e `.litematic` ainda precisam de gzip. */
export function toStructure(grid: VoxelGrid, meta: BuildMeta, format: StructureFormat): Uint8Array {
  if (grid.palette[0]?.blockId !== fullId(AIR.blockId)) throw new Error('O índice 0 da paleta deve ser ar.');
  return format === 'schem' ? schem(grid, meta) : format === 'litematic' ? litematic(grid, meta) : mcstructure(grid);
}

// ------------------------------------------------------------------- Bedrock

/** Estado 1.21.40.0; o jogo atualiza estados antigos ao carregar. */
const BLOCK_VERSION = (1 << 24) | (21 << 16) | (40 << 8);
const RENAMES: Record<string, string> = {
  bricks: 'brick_block', terracotta: 'hardened_clay', snow_block: 'snow', nether_bricks: 'nether_brick',
  red_nether_bricks: 'red_nether_brick', end_stone_bricks: 'end_bricks', magma_block: 'magma', slime_block: 'slime',
  dirt_path: 'grass_path', oak_door: 'wooden_door', oak_trapdoor: 'trapdoor', oak_fence_gate: 'fence_gate',
  stone_stairs: 'normal_stone_stairs', cobblestone_stairs: 'stone_stairs', prismarine_brick_stairs: 'prismarine_bricks_stairs',
  end_stone_brick_stairs: 'end_brick_stairs', stone_slab: 'normal_stone_slab', jack_o_lantern: 'lit_pumpkin', melon: 'melon_block',
  cobweb: 'web', lily_pad: 'waterlily', note_block: 'noteblock',
};
const STAIRS: Record<string, number> = { east: 0, west: 1, south: 2, north: 3 };
const FACING_6: Record<string, number> = { down: 0, up: 1, north: 2, south: 3, west: 4, east: 5 };
const DOOR: Record<string, number> = { east: 0, south: 1, west: 2, north: 3 };

function toBedrock(e: PaletteEntry): [string, Record<string, Tag>] {
  const [ns, id] = e.blockId.split(':'), p = e.properties ?? {}, s: Record<string, Tag> = {};
  if (ns !== 'minecraft') return [e.blockId, s];
  let name = id;
  const facing = p.facing ?? 'north';
  if (name.endsWith('_stairs')) {
    s.upside_down_bit = byte(p.half === 'top');
    s.weirdo_direction = int(STAIRS[facing]);
  } else if (name.endsWith('_slab')) {
    if (p.type === 'double') {
      const stem = name.slice(0, -5);
      name = stem.endsWith('_cut_copper') ? `${stem.slice(0, -11)}_double_cut_copper_slab` : stem === 'cut_copper' ? 'double_cut_copper_slab' : `${stem}_double_slab`;
    }
    s['minecraft:vertical_half'] = string(p.type === 'top' ? 'top' : 'bottom');
  } else if (name.endsWith('_trapdoor')) {
    s.direction = int(STAIRS[facing]);
    s.open_bit = byte(p.open === 'true');
    s.upside_down_bit = byte(p.half === 'top');
  } else if (name.endsWith('_door')) {
    s.direction = int(DOOR[facing]);
    s.door_hinge_bit = byte(p.hinge === 'right');
    s.open_bit = byte(p.open === 'true');
    s.upper_block_bit = byte(p.half === 'upper');
  } else if (name.endsWith('_leaves')) {
    s.persistent_bit = byte(p.persistent === 'true');
    s.update_bit = byte(0);
  } else if (name === 'lantern' || name === 'soul_lantern') s.hanging = byte(p.hanging === 'true');
  else if (name === 'water') s.liquid_depth = int(Number(p.level ?? 0));
  else if (name === 'ladder') s.facing_direction = int(FACING_6[facing]);
  else if (name === 'furnace' || name === 'carved_pumpkin' || name === 'jack_o_lantern') s['minecraft:cardinal_direction'] = string(facing);
  else if (name === 'barrel') {
    s.facing_direction = int(FACING_6[p.facing ?? 'up']);
    s.open_bit = byte(0);
  } else if (name === 'torch') s.torch_facing_direction = string('top');
  else if (p.axis) s.pillar_axis = string(p.axis);
  return [`minecraft:${RENAMES[name] ?? name}`, s];
}
