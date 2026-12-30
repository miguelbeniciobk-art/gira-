import { nearestBlock } from './blocks.ts';
import { VoxelGrid } from './grid.ts';
import { voxelizeModel, type Bone, type Cube } from './model.ts';
import type { Vec3 } from './types.ts';

export type RGB = [number, number, number];
const strip = (id: string) => id.slice(10);
const vec = (v: unknown): Vec3 => {
  const a = Array.isArray(v) ? v.map(Number) : [];
  if (a.length < 3 || a.slice(0, 3).some((n) => !Number.isFinite(n))) throw new Error('O modelo contém coordenadas inválidas.');
  return [a[0], a[1], a[2]];
};

/** Lê as cores difusas (`Kd`) de um `.mtl`. */
export function parseMtl(text: string): Map<string, RGB> {
  const out = new Map<string, RGB>();
  let name = '';
  for (const line of text.split('\n')) {
    const p = line.trim().split(/\s+/);
    if (p[0] === 'newmtl') name = p.slice(1).join(' ');
    else if (p[0] === 'Kd') out.set(name, [1, 2, 3].map((i) => Math.round(Number(p[i]) * 255)) as RGB);
  }
  return out;
}

export function voxelizeObj(text: string, opts: { height: number; block?: string; colors?: Map<string, RGB> }): VoxelGrid {
  const v: number[] = [], tris: number[] = [], mats: string[] = [];
  const base = opts.block ?? 'light_gray_concrete';
  let mat = base;
  for (const raw of text.split('\n')) {
    const p = raw.trim().split(/\s+/);
    if (p[0] === 'v') v.push(Number(p[1]), Number(p[2]), Number(p[3]));
    else if (p[0] === 'usemtl') {
      const c = opts.colors?.get(p.slice(1).join(' '));
      mat = c ? strip(nearestBlock(...c)) : base;
    } else if (p[0] === 'f') {
      const idx = p.slice(1).map((s) => { const i = parseInt(s, 10); return i < 0 ? v.length / 3 + i : i - 1; });
      for (let i = 2; i < idx.length; i++) { tris.push(idx[0], idx[i - 1], idx[i]); mats.push(mat); }
    }
  }
  const n = v.length / 3;
  if (!tris.length) throw new Error('O arquivo OBJ não contém faces.');
  if (tris.some((i) => !(i >= 0 && i < n)) || v.some((c) => !Number.isFinite(c))) throw new Error('O arquivo OBJ está corrompido.');
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const i of tris) for (let a = 0; a < 3; a++) { const c = v[i * 3 + a]; if (c < lo[a]) lo[a] = c; if (c > hi[a]) hi[a] = c; }
  const span = hi[1] - lo[1];
  if (!(span > 0)) throw new Error('O modelo não tem altura.');
  const scale = opts.height / span, size = [0, 1, 2].map((a) => (a === 1 ? opts.height : Math.max(1, Math.ceil((hi[a] - lo[a]) * scale - 1e-6)))) as Vec3;
  if (size.some((s) => s > 512)) throw new Error(`O modelo ficaria com ${size.join('×')} blocos; reduza a altura.`);
  const grid = new VoxelGrid(size);
  const P = (i: number) => [0, 1, 2].map((a) => (v[i * 3 + a] - lo[a]) * scale);
  for (let t = 0; t < mats.length; t++) {
    const a = P(tris[t * 3]), b = P(tris[t * 3 + 1]), c = P(tris[t * 3 + 2]);
    // Amostragem mais densa que meio voxel: a superfície não abre buracos.
    const steps = Math.max(1, Math.ceil(Math.max(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2])) * 2.5));
    const id = grid.paletteIndex({ blockId: `minecraft:${mats[t].replace(/^minecraft:/, '')}` });
    for (let i = 0; i <= steps; i++) for (let j = 0; j <= steps - i; j++) {
      const u = i / steps, w = j / steps, q = [0, 1, 2].map((k) => Math.min(size[k] - 1, Math.max(0, Math.floor(a[k] + (b[k] - a[k]) * u + (c[k] - a[k]) * w))));
      grid.data[grid.index(q[0], q[1], q[2])] = id;
    }
  }
  return grid.trim();
}

/** Cor média de uma textura (índice) numa região UV em pixels; ausente = sem textura decodificada. */
export type TextureSampler = (texture: number, uv: number[]) => RGB | undefined;
const FALLBACK = ['light_gray_concrete', 'light_blue_wool', 'yellow_wool', 'orange_wool', 'red_wool', 'purple_wool', 'blue_wool', 'lime_wool'];

/** Blockbench olha para −Z; o BlockForge olha para +Z. */
const flipRoot: Bone = { name: '__root', pivot: [0, 0, 0], rot: [0, 180, 0], cubes: [] };

export function voxelizeBlockbench(json: any, opts: { height: number; sample?: TextureSampler }): VoxelGrid {
  const bones: Bone[] = [{ ...flipRoot }];
  let serial = 0;
  const matOf = (faces: any, color: number): string => {
    for (const f of ['north', 'south', 'east', 'west', 'up', 'down']) {
      const face = faces?.[f];
      if (!face || face.texture == null || !Array.isArray(face.uv)) continue;
      const c = opts.sample?.(Number(String(face.texture).replace('#', '')) || 0, face.uv);
      if (c) return strip(nearestBlock(...c));
    }
    return FALLBACK[Math.abs(color | 0) % FALLBACK.length];
  };
  const addCube = (from: Vec3, to: Vec3, mat: string, parent: string, pivot?: Vec3, rot?: Vec3) => {
    const size = to.map((v, i) => Math.max(0.01, Math.abs(v - from[i]))) as Vec3, lo = from.map((v, i) => Math.min(v, to[i])) as Vec3;
    bones.push({ name: `c${serial++}`, parent, pivot: pivot ?? [0, 0, 0], rot, cubes: [{ from: lo, size, mat } satisfies Cube] });
  };

  if (Array.isArray(json?.['minecraft:geometry'])) {
    // Geometria Bedrock: X espelhado em relação ao Blockbench.
    const geo = json['minecraft:geometry'][0], list: any[] = geo?.bones ?? [];
    const names = new Set(list.map((b) => String(b.name))), done = new Set<string>();
    const visit = (b: any) => {
      const name = String(b.name);
      if (done.has(name)) return;
      done.add(name);
      const parent = b.parent != null && names.has(String(b.parent)) ? String(b.parent) : undefined;
      if (parent) visit(list.find((x) => String(x.name) === parent));
      const p = vec(b.pivot ?? [0, 0, 0]), r = vec(b.rotation ?? [0, 0, 0]);
      bones.push({ name: `b_${name}`, parent: parent ? `b_${parent}` : '__root', pivot: [-p[0], p[1], p[2]], rot: [-r[0], -r[1], r[2]], cubes: [] });
      (b.cubes ?? []).forEach((c: any, i: number) => {
        const o = vec(c.origin), s = vec(c.size), g = Number(c.inflate) || 0, cp = c.pivot ? vec(c.pivot) : p, cr = vec(c.rotation ?? [0, 0, 0]);
        addCube([-(o[0] + s[0]) - g, o[1] - g, o[2] - g], [-o[0] + g, o[1] + s[1] + g, o[2] + s[2] + g], matOf(null, list.indexOf(b) + i), `b_${name}`, [-cp[0], cp[1], cp[2]], [-cr[0], -cr[1], cr[2]]);
      });
    };
    list.forEach(visit);
  } else if (Array.isArray(json?.elements)) {
    const byId = new Map<string, any>(json.elements.map((e: any, i: number) => [String(e.uuid ?? i), e]));
    const groups = new Map<string, any>((json.groups ?? []).filter((g: any) => g?.uuid).map((g: any) => [String(g.uuid), g]));
    const used = new Set<string>();
    const element = (e: any, parent: string) => {
      if (e.type && e.type !== 'cube') return;
      if (e.visibility === false || e.export === false) return;
      const r = e.rotation;
      let rot: Vec3 = [0, 0, 0], pivot: Vec3 = e.origin ? vec(e.origin) : [0, 0, 0];
      if (Array.isArray(r)) rot = vec(r);
      else if (r && typeof r === 'object') { rot = ['x', 'y', 'z'].map((a) => (r.axis === a ? Number(r.angle) || 0 : 0)) as Vec3; pivot = vec(r.origin ?? [8, 8, 8]); }
      const g = Number(e.inflate) || 0, f = vec(e.from), t = vec(e.to);
      addCube([f[0] - g, f[1] - g, f[2] - g], [t[0] + g, t[1] + g, t[2] + g], matOf(e.faces, e.color ?? serial), parent, pivot, rot);
    };
    const walk = (nodes: any[], parent: string, depth: number) => {
      if (depth > 64) throw new Error('Hierarquia do modelo profunda demais.');
      for (const node of nodes) {
        if (typeof node === 'string' || typeof node === 'number') {
          const e = byId.get(String(node));
          if (e && !used.has(String(node))) { used.add(String(node)); element(e, parent); }
        } else if (node && typeof node === 'object') {
          const g = { ...groups.get(String(node.uuid)), ...node }, name = `g${serial++}`;
          bones.push({ name, parent, pivot: vec(g.origin ?? [0, 0, 0]), rot: vec(g.rotation ?? [0, 0, 0]), cubes: [] });
          walk(g.children ?? [], name, depth + 1);
        }
      }
    };
    if (json.meta && Array.isArray(json.outliner)) walk(json.outliner, '__root', 0);
    for (const [id, e] of byId) if (!used.has(id)) element(e, '__root');
  } else throw new Error('JSON não reconhecido: use BuildDocument, .bbmodel, geometria Bedrock ou modelo Java com "elements".');
  if (bones.length < 2) throw new Error('O modelo não contém nenhum cubo.');
  return voxelizeModel({ bones }, { height: opts.height });
}

/** Relevo a partir de uma imagem RGBA: 1 pixel = 1 bloco, em pé ou deitado. */
export function imageToGrid(rgba: ArrayLike<number>, w: number, h: number, flat = false): VoxelGrid {
  const grid = new VoxelGrid(flat ? [w, 1, h] : [w, h, 1]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (rgba[i + 3] < 128) continue;
    const id = nearestBlock(rgba[i], rgba[i + 1], rgba[i + 2]);
    if (flat) grid.set(x, 0, y, id); else grid.set(x, h - 1 - y, 0, id);
  }
  if (!grid.count()) throw new Error('A imagem é totalmente transparente.');
  return grid;
}
