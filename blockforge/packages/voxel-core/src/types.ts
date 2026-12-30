export type Vec3 = [number, number, number];
export type Category = 'mob' | 'medieval' | 'castle' | 'modern' | 'custom';
export type Edition = 'java' | 'bedrock';

export const CATEGORIES: Category[] = ['mob', 'medieval', 'castle', 'modern', 'custom'];
export const MAX_SIZE = 192;
export const MOB_MIN_HEIGHT = 8;
export const MOB_MAX_HEIGHT = 120;
/** Mobs compridos (dragão, tartaruga) passam de 192 na horizontal quando a altura chega a 120. */
export const MOB_MAX_HORIZONTAL = 512;
export const DEFAULT_MC_VERSION = '1.21.4';

export interface PaletteEntry {
  blockId: string;
  properties?: Record<string, string>;
  tint?: string;
}

export interface BuildMeta {
  id: string;
  name: string;
  category: Category;
  editionTarget: Edition;
  minecraftVersion: string;
  createdAt: string;
}

/**
 * Uma camada horizontal. Células em ordem Z e depois X (`z * sizeX + x`).
 * - `rle`: pares achatados `[índiceDaPaleta, repetições, ...]`
 * - `raw`: um índice por célula
 */
export interface Layer {
  y: number;
  encoding: 'rle' | 'raw';
  data: number[];
}

export interface MaterialCount {
  blockId: string;
  count: number;
  stacks: number;
  remainder: number;
}

export interface BuildDocument {
  schemaVersion: 1;
  meta: BuildMeta;
  bounds: { size: Vec3 };
  /** O índice "0" é sempre ar. */
  palette: Record<string, PaletteEntry>;
  layers: Layer[];
  materialsSummary: MaterialCount[];
}
