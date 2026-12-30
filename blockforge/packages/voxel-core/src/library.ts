import { AIR, VoxelGrid } from './grid.ts';
import type { PaletteEntry, Vec3 } from './types.ts';

export type LibraryCategory = 'castle' | 'house' | 'town' | 'military' | 'mystic' | 'ship';
export const LIBRARY_CATEGORIES: Record<LibraryCategory, string> = { castle: 'Castelos', house: 'Casas', town: 'Vila', military: 'Militar', mystic: 'Místico', ship: 'Navios e praças' };
export interface LibraryItem { id: string; name: string; style: string; cat: LibraryCategory; size: Vec3; count: number }
export interface LibraryIndex { source: string; license: string; authors: Record<string, string[]>; items: LibraryItem[] }

/** Lê `minecraft:x[a=b,c=d]` (o prefixo é opcional). */
export function parseState(s: string): PaletteEntry {
  const cut = s.indexOf('['), name = cut < 0 ? s : s.slice(0, cut), blockId = name.includes(':') ? name : `minecraft:${name}`;
  return cut < 0 ? { blockId } : { blockId, properties: Object.fromEntries(s.slice(cut + 1, -1).split(',').map((kv) => kv.split('=') as [string, string])) };
}

/** Formato de tools/import-minecolonies.py: cabeçalho JSON, quebra de linha e pares (repetições, índice) em varint. */
export function decodeLibrary(bytes: Uint8Array): VoxelGrid {
  const cut = bytes.indexOf(10);
  if (cut < 0) throw new Error('Construção da biblioteca inválida.');
  const head = JSON.parse(new TextDecoder().decode(bytes.subarray(0, cut))) as { size: Vec3; palette: string[] };
  const data = new Uint16Array(head.size[0] * head.size[1] * head.size[2]);
  let at = cut + 1, n = 0;
  const varint = () => { let v = 0, shift = 0, b: number; do { b = bytes[at++]; v |= (b & 127) << shift; shift += 7; } while (b & 128); return v; };
  while (at < bytes.length) { const run = varint(), v = varint(); data.fill(v, n, n + run); n += run; }
  if (n !== data.length) throw new Error('Construção da biblioteca incompleta.');
  return new VoxelGrid(head.size, [AIR, ...head.palette.map(parseState)], data);
}
