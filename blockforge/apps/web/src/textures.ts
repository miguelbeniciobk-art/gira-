import * as THREE from 'three';
import { blockInfo, hexToRgb, type Pattern } from '@blockforge/voxel-core';

export type FaceKind = 'side' | 'top' | 'bottom' | 'front';
const S = 32;

const BIOME: [RegExp, string][] = [[/^grass_block_top$|^short_grass$/, '#7cbd4b'], [/^spruce_leaves$/, '#619961'], [/^birch_leaves$/, '#80a755'], [/^(oak|jungle|acacia|dark_oak|mangrove)_leaves$/, '#5fae32'], [/^water_still$/, '#3f76e4']];

/** Nomes de arquivo candidatos (sem .png) de uma face num resource pack. */
export function textureNames(blockId: string, face: FaceKind): string[] {
  const info = blockInfo(blockId), id = (info.base && !/_(door|trapdoor)$|iron_bars$/.test(blockId) ? info.base : blockId).replace(/^.*:/, '');
  const top = face === 'top' || face === 'bottom';
  if (/_(log|stem)$/.test(id) || id === 'quartz_pillar') return top ? [`${id}_top`] : [id];
  if (id.endsWith('_door')) return [`${id}_bottom`];
  switch (id) {
    case 'grass_block': return face === 'bottom' ? ['dirt'] : top ? ['grass_block_top'] : ['grass_block_side'];
    case 'dirt_path': return face === 'bottom' ? ['dirt'] : [top ? 'dirt_path_top' : 'dirt_path_side'];
    case 'smooth_quartz': return ['quartz_block_bottom'];
    case 'quartz_block': return [face === 'top' ? 'quartz_block_top' : face === 'bottom' ? 'quartz_block_bottom' : 'quartz_block_side'];
    case 'smooth_sandstone': return ['sandstone_top'];
    case 'sandstone': return [top ? `sandstone_${face}` : 'sandstone'];
    case 'snow_block': return ['snow'];
    case 'magma_block': return ['magma'];
    case 'water': return ['water_still'];
    case 'bookshelf': return top ? ['oak_planks'] : ['bookshelf'];
    case 'crafting_table': return face === 'bottom' ? ['oak_planks'] : [top ? 'crafting_table_top' : 'crafting_table_side'];
    case 'furnace': return [top ? 'furnace_top' : face === 'front' ? 'furnace_front' : 'furnace_side'];
    case 'barrel': return [face === 'top' ? 'barrel_top' : face === 'bottom' ? 'barrel_bottom' : 'barrel_side'];
    case 'carved_pumpkin': return [top ? 'pumpkin_top' : face === 'front' ? 'carved_pumpkin' : 'pumpkin_side'];
    case 'pumpkin': return [top ? 'pumpkin_top' : 'pumpkin_side'];
    case 'hay_block': case 'bone_block': return [top ? `${id}_top` : `${id}_side`];
    case 'deepslate': case 'blackstone': return top ? [`${id}_top`, id] : [id];
    default: return [id];
  }
}

function rng(seed: string): () => number {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}

/** Desenha uma textura pixel-art 32×32 original (nenhum arquivo da Mojang é usado). */
function paint(ctx: CanvasRenderingContext2D, blockId: string, face: FaceKind): void {
  const info = blockInfo(blockId), r = rng(blockId + (face === 'top' || face === 'bottom' ? 'top' : 'side'));
  let base = hexToRgb(info.color), pattern: Pattern = info.pattern;
  const c2 = hexToRgb(info.color2 ?? info.color), top = face === 'top' || face === 'bottom';
  const img = ctx.createImageData(S, S), d = img.data;
  const px = (x: number, y: number, c: number[], k = 1, a = 255) => {
    if (x < 0 || y < 0 || x >= S || y >= S) return;
    const i = (y * S + x) * 4;
    for (let n = 0; n < 3; n++) d[i + n] = Math.max(0, Math.min(255, c[n] * k + (k > 1 ? (k - 1) * 22 : 0)));
    d[i + 3] = a;
  };
  const each = (f: (x: number, y: number) => void) => { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) f(x, y); };
  // Grão em células 2×2: lembra a textura 16×16 clássica com meio passo de detalhe.
  const grain = Array.from({ length: 256 }, () => r()), fine = Array.from({ length: 1024 }, () => r());
  const n = (x: number, y: number, amp: number) => 1 + (grain[(y >> 1) * 16 + (x >> 1)] - 0.5) * amp + (fine[y * 32 + x] - 0.5) * amp * 0.45;
  const noise = (amp: number) => each((x, y) => px(x, y, base, n(x, y, amp)));
  const bevel = (x: number, y: number, w: number, h: number, gx: number, gy: number, amp: number, gap: number) => {
    const lx = x - gx, ly = y - gy;
    return ly >= h - 1 || lx >= w - 1 ? gap : (ly === 0 || lx === 0 ? 1.13 : ly === h - 2 || lx === w - 2 ? 0.88 : 1) * n(x, y, amp);
  };

  if (pattern === 'grass') { if (face === 'top') { base = c2; pattern = 'noise'; } else if (face === 'bottom') pattern = 'noise'; }
  if (pattern === 'log' && top) {
    each((x, y) => { const q = Math.max(Math.abs(x - 15.5), Math.abs(y - 15.5)); px(x, y, q > 13.5 ? base : c2, q > 13.5 ? n(x, y, 0.2) : (Math.floor(q / 2) % 2 ? 0.86 : 1.02) * n(x, y, 0.08)); });
    ctx.putImageData(img, 0, 0); return;
  }
  switch (pattern) {
    case 'planks': each((x, y) => { const row = y >> 3, seam = (row * 13 + 7) % 32; px(x, y, base, y % 8 === 7 || x === seam ? 0.68 : (y % 8 === 0 ? 1.1 : 1) * (1 + (fine[row * 97 + (y % 8) * 31 + (x >> 2) & 1023] - 0.5) * 0.18) * n(x, y, 0.07)); }); break;
    case 'log': case 'bark': each((x, y) => { const k = grain[(x >> 1) * 7 % 256]; px(x, y, base, (0.78 + k * 0.42) * n(x, y >> 2 << 1, 0.14)); }); break;
    case 'stone': case 'noise': noise(/terracotta|calcite/.test(blockId) ? 0.07 : pattern === 'stone' ? 0.2 : 0.24); if (pattern === 'stone' && !blockId.includes('calcite')) for (let i = 0; i < 9; i++) { const x = Math.floor(r() * 26), y = Math.floor(r() * 31), w = 3 + Math.floor(r() * 6); for (let k = 0; k < w; k++) px(x + k, y, base, 0.8); } break;
    case 'cobble': {
      const pts = Array.from({ length: 14 }, () => [r() * S, r() * S, 0.82 + r() * 0.36]);
      const mossy = blockId.includes('mossy');
      each((x, y) => {
        let a = 1e9, b = 1e9, k = 1;
        for (const [qx, qy, t] of pts) { let dx = Math.abs(x - qx), dy = Math.abs(y - qy); dx = Math.min(dx, S - dx); dy = Math.min(dy, S - dy); const q = Math.hypot(dx, dy); if (q < a) { b = a; a = q; k = t; } else if (q < b) b = q; }
        const gap = b - a < 1.6, moss = mossy && grain[(y >> 2) * 8 + (x >> 2)] > 0.6;
        px(x, y, moss ? [88, 110, 46] : base, gap ? 0.62 : k * n(x, y, 0.12));
      }); break;
    }
    case 'bricks': { const mossy = blockId.includes('mossy'), h = /^minecraft:(bricks|brick_)/.test(blockId) ? 8 : 16, w = 16; each((x, y) => { const row = Math.floor(y / h), gx = Math.floor((x + row * 8) / w) * w - row * 8, moss = mossy && grain[(y >> 2) * 8 + (x >> 2)] > 0.66; px(x, y, moss ? [88, 110, 46] : base, bevel(x, y, w, h, gx, row * h, 0.12, 0.6) * (0.94 + fine[(row * 5 + Math.floor((x + row * 8) / w)) & 1023] * 0.12)); }); break; }
    case 'tiles': each((x, y) => px(x, y, base, bevel(x, y, 16, 16, x & 16, y & 16, 0.1, 0.72))); break;
    case 'smooth': each((x, y) => px(x, y, base, (x === 0 || y === 0 ? 1.05 : x === 31 || y === 31 ? 0.93 : 1) * n(x, y, 0.05))); break;
    case 'wool': each((x, y) => px(x, y, base, ((x + y * 2) % 8 < 2 ? 0.9 : (x * 3 + y) % 8 < 2 ? 1.05 : 1) * n(x, y, 0.12))); break;
    case 'metal': each((x, y) => px(x, y, base, (x === 0 || y === 0 ? 1.18 : x === 31 || y === 31 ? 0.72 : (y >> 2) % 2 ? 0.97 : 1.03) * n(x, y, 0.04))); break;
    case 'crystal': each((x, y) => { const v = Math.sin((x + y * 0.6) * 0.5) + Math.sin((x * 0.4 - y) * 0.7), hot = info.color2 && Math.abs(v) < 0.14; px(x, y, hot ? c2 : base, hot ? 1 : (v > 0.9 ? 1.18 : v < -0.9 ? 0.82 : 1) * n(x, y, 0.1)); }); break;
    case 'glow': each((x, y) => { const q = Math.hypot((x % 16) - 7.5, (y % 16) - 7.5); px(x, y, q < 5 ? c2 : base, (q < 5 ? 1.02 : 0.95) * n(x, y, 0.1)); }); break;
    case 'glass': each((x, y) => { const edge = x < 2 || y < 2 || x > 29 || y > 29, shine = (x + y > 18 && x + y < 22 && x < 15) || (x + y > 38 && x + y < 41 && x > 14); px(x, y, base, edge ? 1 : 1.1, edge ? 235 : shine ? 190 : 84); }); break;
    case 'water': each((x, y) => px(x, y, base, 1 + Math.sin((y + Math.sin(x * 0.4) * 2) * 0.8) * 0.09, 178)); break;
    case 'leaves': each((x, y) => { const g = grain[(y >> 1) * 16 + (x >> 1)]; px(x, y, base, g < 0.17 ? 0.45 : 0.72 + g * 0.55); }); break;
    case 'grass': each((x, y) => { const edge = 5 + Math.floor(grain[x >> 1] * 5); px(x, y, y < edge ? c2 : base, n(x, y, 0.24)); }); break;
    case 'books': if (top) { base = hexToRgb('#a2824e'); noise(0.12); } else each((x, y) => { const shelf = y % 16 < 2 || y % 16 > 14, hue = [[150, 50, 40], [60, 90, 140], [70, 110, 60], [160, 130, 60], [100, 60, 110]][Math.floor(grain[(y >> 4) * 16 + (x >> 2)] * 5)]; px(x, y, shelf ? base : hue, shelf ? 1 : (x % 4 === 3 ? 0.55 : 1) * n(x, y, 0.1)); }); break;
    case 'crafting': each((x, y) => { const g = top ? x > 3 && x < 28 && y > 3 && y < 28 && (x % 8 === 4 || y % 8 === 4) : y < 6 || x < 3 || x > 28; px(x, y, g ? c2 : base, n(x, y, 0.14)); }); break;
    case 'furnace': noise(0.14); if (face === 'front') for (let y = 17; y < 28; y++) for (let x = 7; x < 25; x++) px(x, y, [28, 26, 26], n(x, y, 0.2)); break;
    case 'barrel': each((x, y) => px(x, y, base, top ? (Math.hypot(x - 15.5, y - 15.5) < 5 ? 0.3 : x % 8 === 7 ? 0.7 : 1) * n(x, y, 0.1) : (x % 8 === 7 ? 0.68 : y === 6 || y === 25 ? 0.5 : 1) * n(x, y, 0.1))); break;
    case 'hay': each((x, y) => px(x, y, !top && (y > 5 && y < 9 || y > 22 && y < 26) && blockId.includes('hay') ? [142, 52, 32] : base, (x % 4 === 0 ? 0.76 : 1) * n(x, y, 0.22))); break;
    case 'pumpkin': each((x, y) => px(x, y, base, (x % 8 === 0 ? 0.76 : 1) * n(x, y, 0.12))); if (face === 'front') { const hole = (x0: number, y0: number, w: number, h: number) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) px(x, y, c2); }; hole(6, 9, 7, 6); hole(19, 9, 7, 6); hole(7, 20, 18, 5); } break;
    case 'door': each((x, y) => { const panel = x > 4 && x < 27 && (y > 3 && y < 14 || y > 17 && y < 28); px(x, y, base, (x < 2 || x > 29 ? 0.7 : panel ? 0.84 : 1.04) * n(x, y, 0.1)); }); for (let y = 14; y < 18; y++) px(26, y, [60, 56, 52]); break;
    case 'trapdoor': each((x, y) => { const hole = (x % 16 > 4 && x % 16 < 12 && y % 16 > 4 && y % 16 < 12); px(x, y, base, (hole ? 0.55 : x % 16 === 0 || y % 16 === 0 ? 0.75 : 1) * n(x, y, 0.1)); }); break;
    case 'lantern': each((x, y) => { const g = x > 10 && x < 21 && y > 17 && y < 29; px(x, y, g ? c2 : base, n(x, y, 0.12)); }); break;
    case 'flower': {
      if (blockId === 'minecraft:short_grass') { for (let i = 0; i < 13; i++) { const x = 2 + i * 2.2, h = 10 + r() * 16; for (let k = 0; k < h; k++) { const q = Math.round(x + Math.sin(k * 0.12 + i) * k * 0.12); px(q, 31 - k, c2, 0.75 + k * 0.02); px(q + 1, 31 - k, c2, 0.65 + k * 0.02); } } break; }
      for (let y = 12; y < 32; y++) { px(15, y, c2, 0.9); px(16, y, c2, 1.05); }
      for (let k = 0; k < 6; k++) { px(17 + k, 26 - k, c2, 1.05); px(14 - k, 28 - k, c2, 0.95); }
      for (let y = 4; y < 14; y++) for (let x = 9; x < 23; x++) { const q = Math.hypot(x - 15.5, (y - 8.5) * 1.35); if (q < 7) px(x, y, base, q < 2 ? (blockId.includes('poppy') ? 0.25 : 0.8) : q > 5.4 ? 0.8 : 1); }
    }
  }
  ctx.putImageData(img, 0, 0);
}

interface Slot { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture; blockId: string; face: FaceKind }

/** Texturas por face; um resource pack redesenha as já em uso, sem recriar a cena. */
export class TextureLibrary {
  private slots = new Map<string, Slot>();
  private pack = new Map<string, ImageBitmap>();

  get packSize(): number { return this.pack.size; }

  texture(blockId: string, face: FaceKind): THREE.CanvasTexture { return this.slot(blockId, face).texture; }
  thumbnail(blockId: string): string {
    return this.slot(blockId, 'side').canvas.toDataURL();
  }

  private slot(blockId: string, face: FaceKind): Slot {
    const key = `${blockId}|${face}`;
    let s = this.slots.get(key);
    if (!s) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = S;
      const texture = new THREE.CanvasTexture(canvas);
      texture.magFilter = THREE.NearestFilter;
      texture.minFilter = THREE.NearestMipmapLinearFilter;
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      s = { canvas, texture, blockId, face };
      this.slots.set(key, s);
      this.draw(s);
    }
    return s;
  }

  private draw({ canvas, texture, blockId, face }: Slot): void {
    const name = textureNames(blockId, face).find((n) => this.pack.has(n)), img = name ? this.pack.get(name)! : undefined;
    // Texturas animadas são tiras verticais: usa só o primeiro quadro.
    const size = img ? Math.min(256, Math.max(S, img.width)) : S;
    if (canvas.width !== size) { canvas.width = canvas.height = size; texture.dispose(); }
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.clearRect(0, 0, size, size);
    if (!img || !name) paint(ctx, blockId, face);
    else {
      ctx.imageSmoothingEnabled = false;
      const edge = Math.min(img.width, img.height);
      ctx.drawImage(img, 0, 0, edge, edge, 0, 0, size, size);
      const tint = BIOME.find(([re]) => re.test(name))?.[1];
      if (tint) {
        ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = tint; ctx.fillRect(0, 0, size, size);
        ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(img, 0, 0, edge, edge, 0, 0, size, size);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    texture.needsUpdate = true;
  }

  applyPack(images: Map<string, ImageBitmap>): void {
    for (const [k, v] of images) { this.pack.get(k)?.close(); this.pack.set(k, v); }
    for (const s of this.slots.values()) this.draw(s);
  }
  clearPack(): void {
    for (const v of this.pack.values()) v.close();
    this.pack.clear();
    for (const s of this.slots.values()) this.draw(s);
  }
}
