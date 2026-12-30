import type { LibraryIndex } from '@blockforge/voxel-core';
import { strFromU8, unzipSync } from 'fflate';
import libraryUrl from './assets/library.zip?inline';
import thumbsUrl from './assets/thumbs.zip?inline';

/** Embutidos como data URL: funcionam igual no servidor, no HTML único e no APK. */
function open(url: string): Record<string, Uint8Array> {
  const text = atob(url.slice(url.indexOf(',') + 1)), bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return unzipSync(bytes);
}
const files = open(libraryUrl), thumbs = open(thumbsUrl);
export const library = JSON.parse(strFromU8(files['index.json'])) as LibraryIndex;

export const libraryBytes = (id: string): Uint8Array => files[`${id}.bin`].slice();

const urls = new Map<string, string>();
export function thumbUrl(id: string): string | undefined {
  const known = urls.get(id), data = thumbs[`${id}.webp`];
  if (known || !data) return known;
  const url = URL.createObjectURL(new Blob([data as Uint8Array<ArrayBuffer>], { type: 'image/webp' }));
  urls.set(id, url);
  return url;
}
