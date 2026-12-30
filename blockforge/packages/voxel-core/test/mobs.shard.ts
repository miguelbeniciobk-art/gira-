import { describe, expect, it } from 'vitest';
import * as core from '../src/index.ts';
import { type PoseId, type VoxelGrid } from '../src/index.ts';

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

const FLOATING = new Set(['blaze', 'breeze']);

/** Os testes de mobs são pesados: cada arquivo `mobs.N.test.ts` roda uma fatia em paralelo. */
export function mobShard(part: number, of: number): void {
  describe(`mobs ${part + 1}/${of}`, () => {
    core.MOBS.filter((_, i) => i % of === part).forEach((m) => it(`${m.name}: altura exata, corpo conectado e limites em todas as poses`, () => {
      expect(m.poses.length).toBeGreaterThanOrEqual(10);
      for (const pose of m.poses) for (const height of [8, 12, 24, 47, 120]) {
        const g = core.buildMob({ mob: m.id, pose, height });
        expect(g.size[1], `${pose} ${height}`).toBe(height);
        if (!FLOATING.has(m.id) && height < 120) expect(components(g), `${pose} ${height}`).toBe(1);
        expect(core.sizeErrors(g.size, 'mob'), `${pose} ${g.size}`).toEqual([]);
      }
    }, 60_000));
    it('golem ajoelhado mantém a flor ligada à mão', () => {
      const red = /red_(concrete|wool)|redstone_block/, stem = /green_(concrete|wool)/;
      for (let height = 8 + part; height <= 120; height += of) {
        const g = core.buildMob({ mob: 'iron_golem', pose: 'kneel_flower', height });
        expect(g.size[1], `h=${height}`).toBe(height);
        expect(components(g), `h=${height}`).toBe(1);
        // No modelo maciço (o oco remove o trecho de caule escondido dentro da mão) a flor é uma peça só.
        const solid = core.buildMob({ mob: 'iron_golem', pose: 'kneel_flower', height, hollow: false });
        expect(components(solid, (id) => stem.test(id)), `caule h=${height}`).toBe(1);
        expect(components(solid, (id) => stem.test(id) || red.test(id)), `flor h=${height}`).toBe(1);
      }
    }, 60_000);
  });
  if (part) return;
  it('catálogo completo', () => expect(core.MOBS).toHaveLength(43));
  it('recusa pose inexistente', () => expect(() => core.buildMob({ mob: 'pig', pose: 'hold_block' as PoseId, height: 12 })).toThrow());
  it('ajuste manual muda a pose e respeita a altura', () => {
    for (const m of core.MOBS) {
      const parts = core.mobParts(m.id), last = parts[parts.length - 1].id;
      const a = core.buildMob({ mob: m.id, height: 30 }), b = core.buildMob({ mob: m.id, height: 30, tweaks: { [last]: [40, 20, 10] } });
      expect(b.size[1]).toBe(30);
      expect([...b.size, ...b.data].join() === [...a.size, ...a.data].join(), m.id).toBe(false);
    }
  });
}
