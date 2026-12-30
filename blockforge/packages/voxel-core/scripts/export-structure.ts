// Uso: node export-structure.ts entrada.json formato saida (usado pelos testes de paridade com o Python)
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { documentToGrid, parseDocument, toStructure, type StructureFormat } from '../src/index.ts';

const [source, format, target] = process.argv.slice(2);
const doc = parseDocument(JSON.parse(readFileSync(source, 'utf8')));
const nbt = toStructure(documentToGrid(doc), doc.meta, format as StructureFormat);
writeFileSync(target, format === 'mcstructure' ? nbt : gzipSync(nbt));
