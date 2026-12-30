import { unzip } from 'fflate';

const IN_PACK = /(?:^|\/)textures\/blocks?\/([a-z0-9_]+)\.png$/i, LOOSE = /([a-z0-9_]+)\.png$/i;

async function decode(out: Map<string, ImageBitmap>, name: string, data: Blob): Promise<void> {
  try { out.set(name.toLowerCase(), await createImageBitmap(data)); } catch { /* PNG inválido: mantém a textura atual */ }
}

const readZip = (buf: Uint8Array) => new Promise<Record<string, Uint8Array>>((ok, fail) => {
  let total = 0;
  unzip(buf, { filter: (f) => IN_PACK.test(f.name) && f.originalSize < 8e6 && (total += f.originalSize) < 256e6 }, (e, files) => (e ? fail(new Error('Não foi possível abrir o .zip.')) : ok(files)));
});

export interface NamedFile { path: string; data: Blob }

/** Extrai texturas de blocos de zips, pastas e PNGs avulsos. */
export async function readPack(files: NamedFile[]): Promise<Map<string, ImageBitmap>> {
  const out = new Map<string, ImageBitmap>();
  for (const f of files) {
    if (/\.zip$/i.test(f.path)) {
      const entries = await readZip(new Uint8Array(await f.data.arrayBuffer()));
      await Promise.all(Object.entries(entries).map(([n, d]) => decode(out, IN_PACK.exec(n)![1], new Blob([d as Uint8Array<ArrayBuffer>]))));
    }
  }
  const pngs = files.filter((f) => /\.png$/i.test(f.path)), structured = pngs.some((f) => IN_PACK.test(f.path));
  await Promise.all(pngs.map((f) => { const m = (structured ? IN_PACK : LOOSE).exec(f.path); return m ? decode(out, m[1], f.data) : undefined; }));
  return out;
}

/** Percorre pastas soltas na janela. */
export async function filesFromDrop(dt: DataTransfer): Promise<NamedFile[]> {
  const out: NamedFile[] = [];
  const entries = [...dt.items].map((i) => i.webkitGetAsEntry()).filter((e): e is FileSystemEntry => !!e);
  if (!entries.length) return [...dt.files].map((f) => ({ path: f.name, data: f }));
  const walk = async (e: FileSystemEntry): Promise<void> => {
    if (e.isFile) { const f = await new Promise<File>((ok, no) => (e as FileSystemFileEntry).file(ok, no)); out.push({ path: e.fullPath.slice(1), data: f }); return; }
    const reader = (e as FileSystemDirectoryEntry).createReader();
    for (;;) { const batch = await new Promise<FileSystemEntry[]>((ok, no) => reader.readEntries(ok, no)); if (!batch.length) break; await Promise.all(batch.map(walk)); }
  };
  await Promise.all(entries.map(walk));
  return out;
}
