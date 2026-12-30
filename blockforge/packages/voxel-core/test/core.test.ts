import { describe, expect, it } from 'vitest';
import * as core from '../src/index.ts';
import { AIR, VoxelGrid, type PoseId } from '../src/index.ts';

const doc = (g: VoxelGrid, category: core.Category = 'custom') => core.gridToDocument(g, core.createMeta({ name: 'Teste', category }));

/** Componentes conexos (26 vizinhos) dos blocos aceitos pelo filtro. */
function components(g: VoxelGrid, ok: (id: string) => boolean = () => true): number {
  const [sx, sy, sz] = g.size, pass = g.palette.map((e, i) => i > 0 && ok(e.blockId)), seen = new Uint8Array(g.data.length);
  let n = 0;
  for (let s = 0; s < g.data.length; s++) {
    if (seen[s] || !pass[g.data[s]]) continue;
    n++;
    const stack = [s]; seen[s] = 1;
    while (stack.length) {
      const i = stack.pop()!, x = i % sx, z = Math.floor(i / sx) % sz, y = Math.floor(i / (sx * sz));
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
        const X = x + a, Y = y + b, Z = z + c;
        if (X < 0 || Y < 0 || Z < 0 || X >= sx || Y >= sy || Z >= sz) continue;
        const j = g.index(X, Y, Z);
        if (!seen[j] && pass[g.data[j]]) { seen[j] = 1; stack.push(j); }
      }
    }
  }
  return n;
}

/** Executa os comandos gerados numa grade vazia. */
function runCommands(text: string, size: core.Vec3): VoxelGrid {
  const g = new VoxelGrid(size), n = (s: string) => Number(s.slice(1) || 0);
  for (const line of text.split('\n')) {
    if (!line || line[0] === '#') continue;
    const p = line.split(' '), fill = p[0] === 'fill', state = p[fill ? 7 : 4], m = /^([^[]+)(?:\[(.*)\])?$/.exec(state)!;
    const props = m[2] ? Object.fromEntries(m[2].split(',').map((k) => k.split('='))) : undefined;
    const a = p.slice(1, 4).map(n), b = fill ? p.slice(4, 7).map(n) : a;
    expect((b[0] - a[0] + 1) * (b[1] - a[1] + 1) * (b[2] - a[2] + 1)).toBeLessThanOrEqual(32768);
    for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) for (let x = a[0]; x <= b[0]; x++) {
      expect(g.get(x, y, z)).toBe(0);
      g.set(x, y, z, m[1], props);
    }
  }
  return g;
}
const same = (a: VoxelGrid, b: VoxelGrid) => {
  expect(a.size).toEqual(b.size);
  for (let i = 0; i < a.data.length; i++) if (core.entryKey(a.palette[a.data[i]]) !== core.entryKey(b.palette[b.data[i]])) throw new Error(`Diferença na célula ${i}`);
};

describe('documento', () => {
  it('ida e volta em RLE, com materiais e instâncias iguais', () => {
    for (const b of core.BUILDINGS) {
      const { grid, category } = core.generate({ kind: 'building', id: b.id }), d = doc(grid, category);
      expect(core.validateDocument(JSON.parse(JSON.stringify(d)))).toEqual([]);
      const back = core.documentToGrid(d);
      same(grid, back);
      const total = d.materialsSummary.reduce((s, m) => s + m.count, 0);
      expect(core.buildInstances(back).reduce((s, i) => s + i.count, 0)).toBe(total);
      for (const m of d.materialsSummary) expect(m.stacks * 64 + m.remainder).toBe(m.count);
    }
  });
  it('rejeita documentos adulterados', () => {
    const good = doc(core.buildShape({ shape: 'sphere', size: [9, 9, 9], block: 'stone' }));
    const bad = (f: (d: any) => void) => { const d = structuredClone(good); f(d); return core.validateDocument(d); };
    expect(core.validateDocument(good)).toEqual([]);
    expect(bad((d) => { d.materialsSummary[0].count++; })).not.toEqual([]);
    expect(bad((d) => { d.layers[0].data[1]++; })).not.toEqual([]);
    expect(bad((d) => { d.layers[0].data[0] = 99; })).not.toEqual([]);
    expect(bad((d) => { d.bounds.size[0] = 193; })).not.toEqual([]);
    expect(bad((d) => { d.palette['1'].blockId = 'x\nop me'; })).not.toEqual([]);
    expect(core.validateDocument(null)).not.toEqual([]);
  });
  it('aceita camadas raw', () => {
    const d = doc(core.buildShape({ shape: 'box', size: [3, 2, 2], block: 'stone' }));
    d.layers = d.layers.map((l) => ({ y: l.y, encoding: 'raw', data: [...core.decodeRLE(l.data, 6)] }));
    expect(core.validateDocument(d)).toEqual([]);
    expect(core.documentToGrid(d).count()).toBe(12);
  });
});

describe('mcfunction', () => {
  it('reproduz exatamente a construção', () => {
    for (const spec of [{ kind: 'building', id: 'ravenwick' }, { kind: 'building', id: 'castle' }, { kind: 'mob', mob: 'iron_golem', height: 24, pose: 'kneel_flower' }] as core.GenerateSpec[]) {
      const { grid } = core.generate(spec), text = core.toMcfunction(grid, core.createMeta({ name: 'T' }));
      same(grid, runCommands(text, grid.size));
      expect(text.split('\n').length).toBeLessThan(grid.count() * 0.9);
    }
  });
  it('respeita o limite de 32768 blocos por /fill', () => {
    const g = core.buildShape({ shape: 'box', size: [64, 40, 64], block: 'stone' });
    same(g, runCommands(core.toMcfunction(g, core.createMeta({ name: 'T' })), g.size));
  });
});

describe('mobs', () => {
  const FLOATING = new Set(['blaze', 'breeze']);
  it('catálogo completo', () => expect(core.MOBS).toHaveLength(43));
  for (const m of core.MOBS) it(`${m.name}: altura exata e corpo conectado em todas as poses`, () => {
    for (const pose of m.poses) for (const height of [8, 12, 24, 47]) {
      const g = core.buildMob({ mob: m.id, pose, height });
      expect(g.size[1], `${pose} ${height}`).toBe(height);
      if (!FLOATING.has(m.id)) expect(components(g), `${pose} ${height}`).toBe(1);
      expect(core.sizeErrors(g.size, 'mob')).toEqual([]);
    }
  });
  it('altura máxima dentro dos limites em todas as poses', () => {
    for (const m of core.MOBS) for (const pose of m.poses) {
      const g = core.buildMob({ mob: m.id, height: 120, pose });
      expect.soft(g.size[1], `${m.id} ${pose}`).toBe(120);
      expect.soft(core.sizeErrors(g.size, 'mob'), `${m.id} ${pose} ${g.size}`).toEqual([]);
    }
  }, 60_000);
  it('golem ajoelhado mantém a flor ligada à mão de 8 a 120 blocos', () => {
    const red = /red_(concrete|wool)|redstone_block/, stem = /green_(concrete|wool)/;
    for (let height = 8; height <= 120; height++) {
      const g = core.buildMob({ mob: 'iron_golem', pose: 'kneel_flower', height });
      expect(g.size[1], `h=${height}`).toBe(height);
      expect(components(g), `h=${height}`).toBe(1);
      // No modelo maciço (o oco remove o trecho de caule escondido dentro da mão) a flor é uma peça só.
      const solid = core.buildMob({ mob: 'iron_golem', pose: 'kneel_flower', height, hollow: false });
      expect(components(solid, (id) => stem.test(id)), `caule h=${height}`).toBe(1);
      if (height >= 24) expect(components(solid, (id) => stem.test(id) || red.test(id)), `flor h=${height}`).toBeLessThanOrEqual(3); // flor + dois olhos
    }
  }, 60_000);
  it('recusa pose inexistente', () => expect(() => core.buildMob({ mob: 'pig', pose: 'hold_block' as PoseId, height: 12 })).toThrow());
});

describe('construções, estilos e escala', () => {
  it('Ravenwick mede 11×9×15', () => expect(core.buildBuilding('ravenwick').size).toEqual([11, 9, 15]));
  it('só usa blocos do catálogo', () => {
    for (const b of core.BUILDINGS) for (const s of ['original', ...core.STYLES.map((x) => x.id)])
      for (const e of core.restyle(core.buildBuilding(b.id), s, false).palette) if (e.blockId !== AIR.blockId) expect(core.BLOCKS.has(e.blockId), e.blockId).toBe(true);
    for (const m of core.MOBS) for (const pose of m.poses) for (const e of core.buildMob({ mob: m.id, pose, height: 30 }).palette.slice(1)) expect(core.BLOCKS.has(e.blockId), `${m.id} ${e.blockId}`).toBe(true);
  });
  it('trocar estilo preserva a quantidade de blocos e muda a paleta', () => {
    const g = core.buildBuilding('ravenwick');
    for (const s of core.STYLES) {
      const r = core.restyle(g, s.id, false);
      expect(r.count()).toBe(g.count());
      expect(core.summarizeMaterials(r)).not.toEqual(core.summarizeMaterials(g));
    }
  });
  it('amplia seguindo a geometria', () => {
    const g = core.buildBuilding('ravenwick', 2);
    expect(g.size).toEqual([22, 18, 30]);
    expect(g.palette.some((e) => e.blockId.endsWith('_stairs'))).toBe(false);
    expect(() => core.buildBuilding('castle', 5)).toThrow();
  });
});

describe('prompt local', () => {
  const cases: [string, (s: core.PromptResult) => boolean][] = [
    ['golem de ferro ajoelhado com uma flor de 48 blocos', ({ spec }) => spec.kind === 'mob' && spec.mob === 'iron_golem' && spec.pose === 'kneel_flower' && spec.height === 48],
    ['golem de neve', ({ spec }) => spec.kind === 'mob' && spec.mob === 'snow_golem'],
    ['um dragão gigante', ({ spec }) => spec.kind === 'mob' && spec.mob === 'ender_dragon'],
    ['cubo de magma', ({ spec }) => spec.kind === 'mob' && spec.mob === 'magma_cube'],
    ['castelo com duas torres no estilo sakura', ({ spec, style }) => spec.kind === 'building' && spec.id === 'castle' && style === 'sakura'],
    ['esfera oca de vidro 15', ({ spec }) => spec.kind === 'shape' && spec.shape === 'sphere' && !!spec.hollow && spec.size[0] === 15 && spec.block === 'glass'],
    ['casa de tijolo 12x14 com 2 andares', ({ spec }) => spec.kind === 'plan' && spec.plan.size[0] === 14],
    ['qualquer coisa', ({ spec }) => spec.kind === 'plan'],
    ['', ({ spec }) => spec.kind === 'plan'],
  ];
  for (const [text, ok] of cases) it(`"${text}"`, () => {
    const r = core.interpretPrompt(text);
    expect(ok(r), JSON.stringify(r.spec).slice(0, 200)).toBe(true);
    const g = core.generate(r.spec);
    expect(core.validateDocument(doc(g.grid, g.category))).toEqual([]);
  });
  it('corrige blocos inventados', () => {
    expect(core.safeBlock('minecraft:polished_oak_stairs')).toBe('minecraft:oak_stairs');
    expect(core.safeBlock('')).toBe('minecraft:stone');
  });
});

describe('importadores', () => {
  const cube = 'v 0 0 0\nv 1 0 0\nv 1 1 0\nv 0 1 0\nv 0 0 1\nv 1 0 1\nv 1 1 1\nv 0 1 1\nusemtl red\nf 1 2 3 4\nf 5 6 7 8\nf 1 2 6 5\nf 4 3 7 8\nf 1 4 8 5\nf -7 -6 -2 -3\n';
  it('OBJ vira casca fechada com a cor do material', () => {
    const g = core.voxelizeObj(cube, { height: 10, colors: core.parseMtl('newmtl red\nKd 0.55 0.12 0.12') });
    expect(g.size).toEqual([10, 10, 10]);
    expect(g.count()).toBe(1000 - 512);
    expect(g.palette[1].blockId).toBe('minecraft:red_concrete');
  });
  it('OBJ inválido gera erro claro', () => { expect(() => core.voxelizeObj('v 0 0 0', { height: 8 })).toThrow(/faces/); expect(() => core.voxelizeObj('v 0 0 0\nf 1 2 3', { height: 8 })).toThrow(/corrompido/); });
  it('bbmodel com grupo girado', () => {
    const g = core.voxelizeBlockbench({ meta: {}, elements: [{ uuid: 'a', from: [0, 0, 0], to: [4, 16, 4], origin: [0, 0, 0] }], outliner: [{ uuid: 'g', origin: [0, 0, 0], rotation: [0, 0, 90], children: ['a'] }] }, { height: 8 });
    expect(g.size).toEqual([32, 8, 8]);
  });
  it('geometria Bedrock com filho antes do pai', () => {
    const g = core.voxelizeBlockbench({ 'minecraft:geometry': [{ bones: [{ name: 'b', parent: 'a', cubes: [{ origin: [0, 8, 0], size: [8, 8, 8] }] }, { name: 'a', cubes: [{ origin: [0, 0, 0], size: [8, 8, 8] }] }] }] }, { height: 16 });
    expect(g.size).toEqual([8, 16, 8]);
  });
  it('imagem vira relevo com a orientação correta', () => {
    const g = core.imageToGrid([255, 0, 0, 255, 0, 0, 0, 0, 255, 255, 255, 255, 0, 0, 0, 255], 2, 2);
    expect(g.count()).toBe(3);
    expect(g.get(1, 1, 0)).toBe(0);
  });
});
