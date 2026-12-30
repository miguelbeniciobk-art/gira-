import { mkdirSync, writeFileSync } from 'node:fs';
import { createMeta, generate, gridToDocument, parseDocument, type GenerateSpec } from '../src/index.ts';

const dir = new URL('../../../examples/', import.meta.url);
mkdirSync(dir, { recursive: true });
const specs: [string, GenerateSpec][] = [
  ['golem_papoula_24', { kind: 'mob', mob: 'iron_golem', height: 24, pose: 'kneel_flower' }],
  ['enderman_grama_48', { kind: 'mob', mob: 'enderman', height: 48, pose: 'hold_block' }],
  ['casa_ravenwick', { kind: 'building', id: 'ravenwick' }],
];
for (const [file, spec] of specs) {
  const g = generate(spec);
  const doc = parseDocument(gridToDocument(g.grid, createMeta({ name: g.name, category: g.category, id: file, createdAt: '2026-01-01T00:00:00.000Z' })));
  writeFileSync(new URL(`${file}.json`, dir), `${JSON.stringify(doc)}\n`);
  console.log(`${file}.json  ${doc.bounds.size.join('x')}`);
}
