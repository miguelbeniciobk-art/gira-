import { readFileSync } from 'node:fs';
import { unzipSync, strFromU8 } from 'fflate';
import { describe, expect, it } from 'vitest';
import * as core from '../src/index.ts';

const files = unzipSync(readFileSync(new URL('../../../apps/web/src/assets/library.zip', import.meta.url)));
const index = JSON.parse(strFromU8(files['index.json'])) as core.LibraryIndex;

describe('biblioteca de construções', () => {
  it('tem centenas de itens, todos com arquivo e autores', () => {
    expect(index.items.length).toBeGreaterThan(400);
    expect(new Set(index.items.map((m) => m.id)).size).toBe(index.items.length);
    for (const m of index.items) { expect(files[`${m.id}.bin`], m.id).toBeDefined(); expect(index.authors[m.style]?.length, m.style).toBeGreaterThan(0); expect(core.LIBRARY_CATEGORIES[m.cat]).toBeDefined(); }
  });
  it('todas abrem com tamanho, contagem e blocos conhecidos', () => {
    const unknown = new Set<string>(), noTexture = new Set<string>();
    for (const m of index.items) {
      const g = core.decodeLibrary(files[`${m.id}.bin`]);
      expect(g.size, m.id).toEqual(m.size);
      expect(g.count(), m.id).toBe(m.count);
      expect(Math.max(...g.size)).toBeLessThanOrEqual(core.MAX_SIZE);
      for (const e of g.palette.slice(1)) {
        if (!/^minecraft:[a-z0-9_]+$/.test(e.blockId)) unknown.add(e.blockId);
        for (const f of ['side', 'top', 'front'] as const) if (!core.faceTextures(core.textureKey(e), f).some((n) => core.ATLAS_INDEX.has(n))) noTexture.add(`${e.blockId}:${f}`);
      }
    }
    expect([...unknown]).toEqual([]);
    expect([...noTexture]).toEqual([]);
  });
  it('vai e volta pelo BuildDocument e bate com o InstancedMesh', () => {
    for (const m of index.items.filter((_, i) => i % 40 === 0)) {
      const g = core.decodeLibrary(files[`${m.id}.bin`]), doc = core.gridToDocument(g, core.createMeta({ name: m.name }));
      expect(core.validateDocument(doc), m.id).toEqual([]);
      expect(core.documentToGrid(core.parseDocument(JSON.parse(JSON.stringify(doc)))).count()).toBe(m.count);
      expect(core.buildInstances(g).reduce((s, b) => s + b.count, 0)).toBe(m.count);
      expect(core.toMcfunction(g, doc.meta).length).toBeGreaterThan(100);
    }
  });
});

describe('formas e oclusão', () => {
  const boxes = (id: string, properties?: Record<string, string>) => core.blockShape({ blockId: `minecraft:${id}`, properties }).boxes;
  it('escada de canto e muro ligados', () => {
    expect(boxes('oak_stairs', { facing: 'north', shape: 'straight' })).toHaveLength(2);
    expect(boxes('oak_stairs', { facing: 'east', shape: 'inner_left' })).toHaveLength(3);
    expect(boxes('oak_stairs', { facing: 'east', half: 'bottom' })[1]).toEqual([0.5, 0.5, 0, 1, 1, 1]);
    expect(boxes('cobblestone_wall', { north: 'low', east: 'tall', up: 'true' })).toHaveLength(3);
  });
  it('cantos fechados escurecem e cubos soltos não', () => {
    const g = new core.VoxelGrid([3, 2, 1]);
    g.set(0, 0, 0, 'stone');
    expect([...core.buildInstances(g)[0].ao!]).toEqual([0, 0]);
    g.set(1, 1, 0, 'stone');
    expect(core.buildInstances(g)[0].ao!.some(Boolean)).toBe(true);
  });
});
