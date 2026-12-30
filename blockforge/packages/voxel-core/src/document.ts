import { VoxelGrid, blockState } from './grid.ts';
import {
  CATEGORIES, DEFAULT_MC_VERSION, MAX_SIZE, MOB_MAX_HEIGHT, MOB_MAX_HORIZONTAL, MOB_MIN_HEIGHT,
  type BuildDocument, type BuildMeta, type MaterialCount, type PaletteEntry, type Vec3,
} from './types.ts';

export function encodeRLE(cells: ArrayLike<number>): number[] {
  const out: number[] = [];
  for (let i = 0; i < cells.length;) {
    const v = cells[i];
    let j = i + 1;
    while (j < cells.length && cells[j] === v) j++;
    out.push(v, j - i);
    i = j;
  }
  return out;
}

export function decodeRLE(pairs: number[], length: number): Uint16Array {
  const out = new Uint16Array(length);
  let at = 0;
  for (let i = 0; i < pairs.length; i += 2) {
    out.fill(pairs[i], at, at + pairs[i + 1]);
    at += pairs[i + 1];
  }
  if (at !== length) throw new Error(`RLE descreve ${at} células; esperado ${length}.`);
  return out;
}

export function toMaterialCount(blockId: string, count: number): MaterialCount {
  return { blockId, count, stacks: Math.floor(count / 64), remainder: count % 64 };
}

function summarize(perIndex: ArrayLike<number>, palette: PaletteEntry[]): MaterialCount[] {
  const totals = new Map<string, number>();
  palette.forEach((e, i) => {
    if (i && perIndex[i]) totals.set(e.blockId, (totals.get(e.blockId) ?? 0) + perIndex[i]);
  });
  return [...totals].map(([id, n]) => toMaterialCount(id, n))
    .sort((a, b) => b.count - a.count || a.blockId.localeCompare(b.blockId));
}

export function summarizeMaterials(grid: VoxelGrid): MaterialCount[] {
  const per = new Float64Array(grid.palette.length);
  for (const v of grid.data) per[v]++;
  return summarize(per, grid.palette);
}

export function slugify(name: string): string {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'construcao';
}

export function createMeta(partial: Partial<BuildMeta> & { name: string }): BuildMeta {
  const createdAt = partial.createdAt ?? new Date().toISOString();
  return {
    id: partial.id ?? `${slugify(partial.name)}-${Date.parse(createdAt).toString(36)}`,
    name: partial.name,
    category: partial.category ?? 'custom',
    editionTarget: partial.editionTarget ?? 'java',
    minecraftVersion: partial.minecraftVersion ?? DEFAULT_MC_VERSION,
    createdAt,
  };
}

export function gridToDocument(source: VoxelGrid, meta: BuildMeta): BuildDocument {
  const grid = source.compact();
  const [sx, sy, sz] = grid.size;
  const area = sx * sz;
  return {
    schemaVersion: 1,
    meta,
    bounds: { size: [...grid.size] },
    palette: Object.fromEntries(grid.palette.map((e, i) => [String(i), e])),
    layers: Array.from({ length: sy }, (_, y) => ({
      y, encoding: 'rle' as const, data: encodeRLE(grid.data.subarray(y * area, (y + 1) * area)),
    })),
    materialsSummary: summarizeMaterials(grid),
  };
}

/** Converte um documento já validado em grade. */
export function documentToGrid(doc: BuildDocument): VoxelGrid {
  const [sx, , sz] = doc.bounds.size;
  const palette = Object.keys(doc.palette).map(Number).sort((a, b) => a - b).map((i) => doc.palette[String(i)]);
  const grid = new VoxelGrid([...doc.bounds.size], palette);
  for (const layer of doc.layers) {
    const cells = layer.encoding === 'raw' ? layer.data : decodeRLE(layer.data, sx * sz);
    grid.data.set(cells, layer.y * sx * sz);
  }
  return grid;
}

export function sizeErrors(size: Vec3, category: string): string[] {
  const [x, y, z] = size;
  if (category === 'mob') {
    const out: string[] = [];
    if (y < MOB_MIN_HEIGHT || y > MOB_MAX_HEIGHT) out.push(`Altura do mob deve ficar entre ${MOB_MIN_HEIGHT} e ${MOB_MAX_HEIGHT} (recebido ${y}).`);
    if (x > MOB_MAX_HORIZONTAL || z > MOB_MAX_HORIZONTAL) out.push(`Largura/profundidade do mob excede ${MOB_MAX_HORIZONTAL}.`);
    return out;
  }
  return size.some((v) => v > MAX_SIZE) ? [`Dimensões ${size.join('×')} excedem o limite de ${MAX_SIZE} blocos.`] : [];
}

const isObj = (v: unknown): v is Record<string, any> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown): v is number => Number.isInteger(v);
const ID = /^[a-z0-9_.-]+:[a-z0-9_./-]+$/;
const PROP = /^[a-z0-9_]+$/;

/** Valida dados não confiáveis. Lista vazia = documento válido. */
export function validateDocument(input: unknown): string[] {
  const err: string[] = [];
  if (!isObj(input)) return ['O documento precisa ser um objeto JSON.'];
  const { meta, bounds, palette, layers, materialsSummary } = input;

  if (input.schemaVersion !== 1) err.push('schemaVersion deve ser 1.');
  if (!isObj(meta)) err.push('meta ausente.');
  else {
    for (const k of ['id', 'name', 'minecraftVersion', 'createdAt'])
      if (typeof meta[k] !== 'string' || !meta[k]) err.push(`meta.${k} deve ser um texto não vazio.`);
    if (!CATEGORIES.includes(meta.category)) err.push(`meta.category inválida: ${meta.category}.`);
    if (meta.editionTarget !== 'java' && meta.editionTarget !== 'bedrock') err.push('meta.editionTarget deve ser "java" ou "bedrock".');
  }

  const size = isObj(bounds) ? bounds.size : undefined;
  if (!Array.isArray(size) || size.length !== 3 || !size.every((v) => isInt(v) && v > 0)) {
    err.push('bounds.size deve conter três inteiros positivos.');
    return err;
  }
  err.push(...sizeErrors(size as Vec3, meta?.category));

  if (!isObj(palette)) { err.push('palette ausente.'); return err; }
  const keys = Object.keys(palette);
  const entries: PaletteEntry[] = [];
  for (let i = 0; i < keys.length; i++) {
    const e = palette[String(i)];
    if (!isObj(e)) { err.push(`palette deve ter chaves contíguas de 0 a N (falta ${i}).`); return err; }
    if (typeof e.blockId !== 'string' || !ID.test(e.blockId)) err.push(`palette[${i}].blockId inválido.`);
    if (e.properties !== undefined && (!isObj(e.properties) ||
      !Object.entries(e.properties).every(([k, v]) => PROP.test(k) && typeof v === 'string' && PROP.test(v))))
      err.push(`palette[${i}].properties inválido.`);
    if (e.tint !== undefined && !(typeof e.tint === 'string' && /^#[0-9a-f]{6}$/i.test(e.tint))) err.push(`palette[${i}].tint deve ser #rrggbb.`);
    entries.push(e as PaletteEntry);
  }
  if (entries[0]?.blockId !== 'minecraft:air') err.push('palette["0"] deve ser minecraft:air.');

  if (!Array.isArray(layers)) { err.push('layers ausente.'); return err; }
  if (err.length) return err;
  const area = size[0] * size[2];
  const counts = new Float64Array(entries.length);
  const seen = new Set<number>();
  for (const l of layers) {
    if (!isObj(l) || !isInt(l.y) || l.y < 0 || l.y >= size[1]) { err.push('Camada com y fora dos limites.'); continue; }
    if (seen.has(l.y)) err.push(`Camada ${l.y} repetida.`);
    seen.add(l.y);
    const at = `Camada ${l.y}`;
    if (!Array.isArray(l.data) || (l.encoding !== 'rle' && l.encoding !== 'raw')) { err.push(`${at}: encoding/data inválidos.`); continue; }
    const step = l.encoding === 'rle' ? 2 : 1;
    let cells = 0, bad = l.data.length % step !== 0;
    for (let i = 0; i < l.data.length && !bad; i += step) {
      const v = l.data[i], run = step === 2 ? l.data[i + 1] : 1;
      if (!isInt(v) || v < 0 || v >= entries.length || !isInt(run) || run < 1) { bad = true; break; }
      counts[v] += run;
      cells += run;
    }
    if (bad) err.push(`${at}: contém índice ou repetição inválida.`);
    else if (cells !== area) err.push(`${at}: descreve ${cells} células; esperado ${area}.`);
  }
  if (err.length) return err;

  const expected = summarize(counts, entries);
  if (!Array.isArray(materialsSummary)) return ['materialsSummary ausente.'];
  const byId = new Map(materialsSummary.map((m: any) => [m?.blockId, m]));
  const matches = byId.size === expected.length && materialsSummary.length === expected.length && expected.every((e) => {
    const m = byId.get(e.blockId);
    return m && m.count === e.count && m.stacks === e.stacks && m.remainder === e.remainder;
  });
  if (!matches) err.push('materialsSummary não corresponde aos blocos das camadas.');
  return err;
}

export function parseDocument(input: unknown): BuildDocument {
  const errors = validateDocument(input);
  if (errors.length) throw new Error(errors.slice(0, 5).join(' '));
  return input as BuildDocument;
}

// ---------------------------------------------------------------- .mcfunction

/** Blocos que dependem de apoio: precisam ser colocados depois dos demais. */
const ATTACHED = /(_door|_trapdoor|lantern|torch|ladder|_carpet|poppy|dandelion|tulip|oxeye_daisy|cornflower|allium|azure_bluet|lily_pad|vine|_bed|_button|_banner|rail|short_grass|fern|water|lava)$/;
const isAttached = (id: string) => ATTACHED.test(id) && !/sea_lantern|jack_o_lantern/.test(id);
const MAX_FILL = 32768;

export interface FillOptions { offset?: Vec3 }

/** Une blocos iguais em caixas e gera comandos `/fill` e `/setblock` relativos (`~`). */
export function toMcfunction(source: VoxelGrid, meta: BuildMeta, opts: FillOptions = {}): string {
  const grid = source.compact();
  const [sx, sy, sz] = grid.size, d = grid.data;
  const [ox, oy, oz] = opts.offset ?? [0, 0, 0];
  const done = new Uint8Array(d.length);
  const late = grid.palette.map((e) => isAttached(e.blockId));
  const solid: string[] = [], attached: string[] = [];
  const c = (n: number) => (n ? `~${n}` : '~');
  const pos = (x: number, y: number, z: number) => `${c(x + ox)} ${c(y + oy)} ${c(z + oz)}`;
  const row = (x0: number, x1: number, y: number, z: number, v: number) => {
    const base = grid.index(0, y, z);
    for (let x = x0; x <= x1; x++) if (d[base + x] !== v || done[base + x]) return false;
    return true;
  };

  let i = 0;
  for (let y = 0; y < sy; y++) for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++, i++) {
    const v = d[i];
    if (!v || done[i]) continue;
    let x1 = x, z1 = z, y1 = y;
    if (!late[v]) {
      while (x1 + 1 < sx && row(x1 + 1, x1 + 1, y, z, v)) x1++;
      const w = x1 - x + 1;
      while (z1 + 1 < sz && w * (z1 - z + 2) <= MAX_FILL && row(x, x1, y, z1 + 1, v)) z1++;
      const a = w * (z1 - z + 1);
      grow: while (y1 + 1 < sy && a * (y1 - y + 2) <= MAX_FILL) {
        for (let k = z; k <= z1; k++) if (!row(x, x1, y1 + 1, k, v)) break grow;
        y1++;
      }
    }
    for (let b = y; b <= y1; b++) for (let k = z; k <= z1; k++) {
      const s = grid.index(x, b, k);
      done.fill(1, s, s + x1 - x + 1);
    }
    const state = blockState(grid.palette[v]);
    const single = x === x1 && y === y1 && z === z1;
    (late[v] ? attached : solid).push(single
      ? `setblock ${pos(x, y, z)} ${state}`
      : `fill ${pos(x, y, z)} ${pos(x1, y1, z1)} ${state}`);
  }

  const total = solid.length + attached.length;
  const head = [
    `# BlockForge Studio - ${meta.name.replace(/[\r\n]+/g, ' ')}`,
    `# Tamanho ${sx}x${sy}x${sz} | ${total} comandos | Minecraft Java 1.13+`,
    '# Executa a partir da sua posicao: /function <namespace>:<nome>',
  ];
  if (total > 65536) head.push(`# Antes de executar: /gamerule maxCommandChainLength ${total + 1000}`);
  return [...head, ...solid, ...attached, ''].join('\n');
}
