import {
  buildInstances, createMeta, decodeLibrary, documentToGrid, generate, gridToDocument, imageToGrid, parseDocument, parseMtl, restyle, summarizeMaterials,
  toMcfunction, toStructure, voxelizeBlockbench, voxelizeObj, VoxelGrid,
  type BuildMeta, type Category, type GenerateSpec, type InstanceBatch, type MaterialCount, type PaletteEntry, type StructureFormat, type TextureSampler, type Vec3,
} from '@blockforge/voxel-core';
import { gzipSync } from 'fflate';

export type WorkerRequest =
  | { type: 'generate'; spec: GenerateSpec; style: string }
  | { type: 'library'; bytes: Uint8Array; name: string; category: Category; style: string }
  | { type: 'load'; text: string; height: number; style: string }
  | { type: 'obj'; text: string; mtl?: string; height: number; name: string; style: string }
  | { type: 'image'; rgba: Uint8ClampedArray; w: number; h: number; flat: boolean; name: string; style: string }
  | { type: 'style'; style: string }
  | { type: 'edit'; at: Vec3; all: boolean; entry: PaletteEntry | null }
  | { type: 'undo' }
  | { type: 'export'; format: 'json' | 'mcfunction' | StructureFormat; meta: BuildMeta };

export interface View {
  size: Vec3;
  palette: PaletteEntry[];
  data: Uint16Array;
  batches: InstanceBatch[];
  materials: MaterialCount[];
  canUndo: boolean;
  /** Presente quando a construção mudou (não só estilo ou edição). */
  source?: { name: string; category: Category; meta?: BuildMeta };
}
export type WorkerReply = { id: number } & ({ ok: true; view?: View; text?: string; bytes?: Uint8Array<ArrayBuffer> } | { ok: false; error: string });

let base = new VoxelGrid([1, 1, 1]), category: Category = 'custom', style = 'original', shown = base;
/** Edições manuais ficam por cima do estilo: trocar a paleta não as desfaz. */
const edits = new Map<number, PaletteEntry | null>();
let history: { cells: number[]; before: (PaletteEntry | null | undefined)[] }[] = [];

function view(source?: View['source']): View {
  let g = restyle(base, style, category === 'mob');
  if (edits.size) {
    g = new VoxelGrid([...g.size], g.palette.slice(), g.data.slice());
    for (const [i, e] of edits) g.data[i] = e ? g.paletteIndex(e) : 0;
  }
  shown = g.compact();
  return { size: shown.size, palette: shown.palette, data: shown.data.slice(), batches: buildInstances(shown), materials: summarizeMaterials(shown), canUndo: history.length > 0, source };
}

function replace(grid: VoxelGrid, name: string, cat: Category, meta?: BuildMeta): View {
  base = grid; category = cat;
  edits.clear(); history = [];
  return view({ name, category: cat, meta });
}

/** Decodifica as texturas embutidas no .bbmodel para obter as cores médias. */
async function textureSampler(json: any): Promise<TextureSampler> {
  const images: (ImageData | undefined)[] = await Promise.all((json.textures ?? []).map(async (t: any) => {
    if (typeof t?.source !== 'string' || !t.source.startsWith('data:image/')) return undefined;
    try {
      const bmp = await createImageBitmap(await (await fetch(t.source)).blob()), c = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d')!;
      c.drawImage(bmp, 0, 0);
      return c.getImageData(0, 0, bmp.width, bmp.height);
    } catch { return undefined; }
  }));
  const rw = json.resolution?.width ?? 16, rh = json.resolution?.height ?? 16;
  return (ti, uv) => {
    const img = images[ti];
    if (!img) return undefined;
    const kx = img.width / rw, ky = img.height / rh, x0 = Math.floor(Math.min(uv[0], uv[2]) * kx), x1 = Math.max(x0 + 1, Math.ceil(Math.max(uv[0], uv[2]) * kx)), y0 = Math.floor(Math.min(uv[1], uv[3]) * ky), y1 = Math.max(y0 + 1, Math.ceil(Math.max(uv[1], uv[3]) * ky));
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = Math.max(0, y0); y < Math.min(img.height, y1); y++) for (let x = Math.max(0, x0); x < Math.min(img.width, x1); x++) {
      const i = (y * img.width + x) * 4;
      if (img.data[i + 3] < 128) continue;
      r += img.data[i]; g += img.data[i + 1]; b += img.data[i + 2]; n++;
    }
    return n ? [r / n, g / n, b / n] : undefined;
  };
}

async function handle(m: WorkerRequest): Promise<{ view?: View; text?: string; bytes?: Uint8Array<ArrayBuffer> }> {
  if ('style' in m) style = m.style;
  switch (m.type) {
    case 'generate': { const g = generate(m.spec); return { view: replace(g.grid, g.name, g.category) }; }
    case 'library': return { view: replace(decodeLibrary(m.bytes), m.name, m.category) };
    case 'load': {
      let json: any;
      try { json = JSON.parse(m.text); } catch { throw new Error('O arquivo não é um JSON válido.'); }
      if (json?.schemaVersion !== undefined || json?.materialsSummary) {
        const doc = parseDocument(json);
        style = 'original';
        return { view: replace(documentToGrid(doc), doc.meta.name, doc.meta.category, doc.meta) };
      }
      return { view: replace(voxelizeBlockbench(json, { height: m.height, sample: await textureSampler(json) }), String(json?.name || 'Modelo importado'), 'custom') };
    }
    case 'obj': return { view: replace(voxelizeObj(m.text, { height: m.height, colors: m.mtl ? parseMtl(m.mtl) : undefined }), m.name, 'custom') };
    case 'image': return { view: replace(imageToGrid(m.rgba, m.w, m.h, m.flat), m.name, 'custom') };
    case 'style': return { view: view() };
    case 'edit': {
      const i = shown.index(...m.at), target = shown.data[i], cells: number[] = [];
      if (!target) return { view: view() };
      if (m.all) shown.data.forEach((v, k) => { if (v === target) cells.push(k); }); else cells.push(i);
      history.push({ cells, before: cells.map((c) => edits.get(c)) });
      if (history.length > 50) history.shift();
      for (const c of cells) edits.set(c, m.entry);
      return { view: view() };
    }
    case 'undo': {
      const h = history.pop();
      h?.cells.forEach((c, k) => { const b = h.before[k]; if (b === undefined) edits.delete(c); else edits.set(c, b); });
      return { view: view() };
    }
    case 'export': {
      if (m.format === 'json') return { text: JSON.stringify(parseDocument(gridToDocument(shown, createMeta(m.meta)))) };
      if (m.format === 'mcfunction') return { text: toMcfunction(shown, m.meta) };
      const nbt = toStructure(shown, m.meta, m.format);
      return { bytes: new Uint8Array(m.format === 'mcstructure' ? nbt : gzipSync(nbt)) };
    }
  }
}

let queue = Promise.resolve();
self.onmessage = (e: MessageEvent<{ id: number; request: WorkerRequest }>) => {
  const { id, request } = e.data;
  queue = queue.then(async () => {
    try {
      const r = await handle(request);
      const transfer: Transferable[] = r.view ? [r.view.data.buffer, ...r.view.batches.flatMap((b) => [b.matrices.buffer, b.prefix.buffer, ...(b.ao ? [b.ao.buffer] : [])])] : [];
      self.postMessage({ id, ok: true, ...r } satisfies WorkerReply, { transfer });
    } catch (err) {
      self.postMessage({ id, ok: false, error: err instanceof Error ? err.message : String(err) } satisfies WorkerReply);
    }
  });
};
