import { modelHeight, voxelizeModel, type Bone, type Cube, type Decal, type Mat, type Model, type Pose } from './model.ts';
import type { VoxelGrid } from './grid.ts';
import type { SkinRef } from './skins.ts';
import type { Vec3 } from './types.ts';

export type PoseId = 'stand' | 'kneel_flower' | 'hold_block' | 'kneel' | 'sit' | 'walk' | 'run' | 'attack' | 'celebrate' | 'wave' | 'dance' | 'jump';
export type MobGroup = 'passive' | 'neutral' | 'hostile' | 'boss';
export const POSE_NAMES: Record<PoseId, string> = {
  stand: 'Em pé', kneel_flower: 'Ajoelhado com papoula', hold_block: 'Segurando bloco de grama', kneel: 'Ajoelhado', sit: 'Sentado', walk: 'Andando',
  run: 'Correndo', attack: 'Atacando', celebrate: 'Comemorando', wave: 'Acenando', dance: 'Dançando', jump: 'Pulando',
};
export const GROUP_NAMES: Record<MobGroup, string> = { passive: 'Passivos', neutral: 'Neutros', hostile: 'Hostis', boss: 'Chefes' };

interface Rig { model: Model; poses: Partial<Record<PoseId, Pose>> }
export interface MobInfo { id: string; name: string; group: MobGroup; poses: PoseId[] }
interface MobDef { id: string; name: string; group: MobGroup; build: (pose: PoseId) => Rig }

// ---------------------------------------------------------------- utilitários

/** Cubo centrado em X: largura, y inicial, altura, z inicial, profundidade. */
const mid = (w: number, y: number, h: number, z: number, d: number, mat: Mat, decals?: Decal[]): Cube =>
  ({ from: [-w / 2, y, z], size: [w, h, d], mat, decals });
const cube = (from: Vec3, size: Vec3, mat: Mat, decals?: Decal[]): Cube => ({ from, size, mat, decals });
/** Par espelhado em X (recebe o lado +X). */
const pair = (from: Vec3, size: Vec3, mat: Mat): Cube[] => [cube(from, size, mat), cube([-from[0] - size[0], from[1], from[2]], size, mat)];
/** Dois olhos simétricos numa face de largura `w`: parte externa e pupila interna. */
const eyes = (w: number, x: number, y: number, outer: Mat, inner: Mat, ew = 1, eh = 1): Decal[] => [
  ['front', x, y, ew, eh, outer], ['front', x + ew, y, ew, eh, inner],
  ['front', w - x - ew, y, ew, eh, outer], ['front', w - x - 2 * ew, y, ew, eh, inner],
];
/** Referência de skin: textura, canto da caixa e opções. */
const sk = (t: string, u: number, v: number, o: Partial<SkinRef> = {}): SkinRef => ({ t, u, v, ...o });
const skinned = (c: Cube, skin: SkinRef, extra: Partial<Cube> = {}): Cube => ({ ...c, skin, ...extra });
/** Camada externa (roupa, lã, juba): só os pixels opacos existem. */
const over = (c: Cube, skin: SkinRef, box: Vec3): Cube => ({ ...c, skin: { ...skin, box, cut: true } });
const mirrored = (cs: Cube[], skin: SkinRef): Cube[] => cs.map((c, i) => skinned(c, { ...skin, mirror: i === 0 }));
const merge = (...ps: (Pose | undefined)[]): Pose => Object.assign({}, ...ps);

const BLACK = 'black_concrete', WHITE = 'white_concrete';

// ---------------------------------------------------------------- bípedes

interface Biped {
  leg: [number, number, number];
  body: [number, number, number];
  arm: [number, number, number];
  head: [number, number, number];
  mat: { leg: Mat; foot?: Mat; body: Mat; arm: Mat; hand?: Mat; head: Mat };
  legX?: number;
  /** Distância extra do braço ao corpo. */
  armGap?: number;
  headZ?: number;
  headDecals?: Decal[];
  bodyDecals?: Decal[];
  /** Cubos relativos ao centro/base da cabeça. */
  headExtra?: Cube[];
  /** Cubos relativos ao centro/base do corpo. */
  bodyExtra?: Cube[];
  extraBones?: (y: { hip: number; neck: number; hand: number }) => Bone[];
  poses?: Partial<Record<PoseId, Pose>>;
  /** Cantos de cada parte na skin. R fica em +X; sem canto próprio, espelha o lado L. */
  skin?: { t: string; head?: UV; body?: UV; armL?: UV; armR?: UV; legL?: UV; legR?: UV; carve?: boolean; armH?: number };
  /** Blocos que a skin não pode usar. */
  avoid?: RegExp;
  /** Mantém os detalhes pintados por cima da skin da cabeça. */
  paintHead?: boolean;
}
type UV = [number, number];
const lift = (cs: Cube[] | undefined, dy: number): Cube[] =>
  (cs ?? []).map((c) => ({ ...c, from: [c.from[0], c.from[1] + dy, c.from[2]] as Vec3 }));

/** Membro em dois segmentos que se sobrepõem na junta, para dobrar sem abrir fresta. */
function limb(name: string, parent: string, x: number, top: number, [w, h, d]: Vec3, mat: Mat, endMat: Mat | undefined, joint: string, skin?: SkinRef, avoid?: RegExp): Bone[] {
  const half = h / 2, j = top - half, foot = Math.min(half, h * 0.22), bh = skin?.box?.[1] ?? h;
  const cover = (y0: number, y1: number) => (skin ? { skin: { ...skin, box: [w, bh, d] as Vec3, part: [(y0 * bh) / h, (y1 * bh) / h] as UV }, avoid } : {});
  const lower: Cube[] = [{ ...cube([x - w / 2, top - h, -d / 2], [w, half + d / 2, d], mat), ...cover(0, half + d / 2) }];
  if (endMat && !skin) lower.push(cube([x - w / 2, top - h, -d / 2], [w, foot, d], endMat));
  return [
    { name, parent, pivot: [x, top - Math.min(d / 2, h / 8), 0], cubes: [{ ...cube([x - w / 2, j - d / 2, -d / 2], [w, half + d / 2, d], mat), ...cover(half - d / 2, h) }] },
    { name: joint, parent: name, pivot: [x, j, 0], cubes: lower },
  ];
}

/** Poses comuns a quem tem dois braços e duas pernas. */
const BIPED_POSES: Partial<Record<PoseId, Pose>> = {
  stand: {},
  kneel: { torso: { rot: [6, 0, 0] }, head: { rot: [10, 0, 0] }, shinR: { rot: [90, 0, 0] }, legL: { rot: [-90, 0, 0] }, shinL: { rot: [90, 0, 0] }, armR: { rot: [-20, 0, 6] }, armL: { rot: [-48, 0, 0] }, foreL: { rot: [-30, 0, 0] } },
  walk: { legR: { rot: [-28, 0, 0] }, legL: { rot: [22, 0, 0] }, shinL: { rot: [18, 0, 0] }, armR: { rot: [26, 0, 0] }, armL: { rot: [-26, 0, 0] }, foreL: { rot: [-15, 0, 0] } },
  run: { torso: { rot: [14, 0, 0] }, head: { rot: [-10, 0, 0] }, legR: { rot: [-62, 0, 0] }, shinR: { rot: [58, 0, 0] }, legL: { rot: [34, 0, 0] }, shinL: { rot: [42, 0, 0] }, armR: { rot: [44, 0, 0] }, foreR: { rot: [-70, 0, 0] }, armL: { rot: [-60, 0, 0] }, foreL: { rot: [-70, 0, 0] } },
  sit: { legR: { rot: [-90, 8, 0] }, legL: { rot: [-90, -8, 0] }, armR: { rot: [-35, 0, 0] }, armL: { rot: [-35, 0, 0] } },
  attack: { torso: { rot: [8, 0, 0] }, legR: { rot: [-24, 0, 0] }, legL: { rot: [20, 0, 0] }, armR: { rot: [-150, 0, 0] }, foreR: { rot: [-20, 0, 0] }, armL: { rot: [-70, 0, 0] } },
  celebrate: { head: { rot: [-14, 0, 0] }, armR: { rot: [0, 0, 152] }, foreR: { rot: [0, 0, 14] }, armL: { rot: [0, 0, -152] }, foreL: { rot: [0, 0, -14] }, legR: { rot: [0, 0, 13] }, legL: { rot: [0, 0, -13] } },
  wave: { head: { rot: [0, 0, -8] }, armR: { rot: [0, 0, 138] }, foreR: { rot: [0, 0, 34] }, armL: { rot: [0, 0, -8] } },
  dance: { torso: { rot: [0, 14, -8] }, head: { rot: [0, -10, 14] }, armR: { rot: [0, 0, 122] }, foreR: { rot: [0, 0, 50] }, armL: { rot: [-14, 0, -52] }, foreL: { rot: [-80, 0, 0] }, legR: { rot: [-12, 0, 16] }, legL: { rot: [-50, 0, -10] }, shinL: { rot: [70, 0, 0] } },
  jump: { torso: { rot: [-6, 0, 0] }, armR: { rot: [-20, 0, 118] }, armL: { rot: [-20, 0, -118] }, legR: { rot: [-46, 0, 8] }, shinR: { rot: [84, 0, 0] }, legL: { rot: [-20, 0, -8] }, shinL: { rot: [62, 0, 0] } },
};

function biped(o: Biped): Rig {
  const hip = o.leg[1], neck = hip + o.body[1], legX = o.legX ?? o.body[0] / 2 - o.leg[0] / 2, armX = o.body[0] / 2 + o.arm[0] / 2 + (o.armGap ?? 0);
  const [bw, bh, bd] = o.body, [hw, hh, hd] = o.head, k = o.skin;
  const part = (own?: UV, other?: UV, h?: number): SkinRef | undefined => (k && (own ?? other) ? sk(k.t, ...(own ?? other)!, { mirror: !own, ...(h ? { box: [0, h, 0] as Vec3 } : {}) }) : undefined);
  const at = (uv?: UV) => (k && uv ? { skin: sk(k.t, ...uv), avoid: o.avoid } : {});
  const bones: Bone[] = [
    { name: 'root', pivot: [0, 0, 0], cubes: [] },
    { name: 'torso', parent: 'root', pivot: [0, hip, 0], cubes: [{ ...mid(bw, hip, bh, -bd / 2, bd, o.mat.body, o.bodyDecals), ...(k?.body ? { skin: sk(k.t, ...k.body, { carve: k.carve }), avoid: o.avoid } : {}) }, ...lift(o.bodyExtra, hip)] },
    { name: 'head', parent: 'torso', pivot: [0, neck, 0], cubes: [{ ...mid(hw, neck, hh, -hd / 2 + (o.headZ ?? 0), hd, o.mat.head, o.headDecals), ...at(k?.head), paint: o.paintHead }, ...lift(o.headExtra, neck)] },
    ...limb('legR', 'root', legX, hip, o.leg, o.mat.leg, o.mat.foot, 'shinR', part(k?.legR, k?.legL), o.avoid),
    ...limb('legL', 'root', -legX, hip, o.leg, o.mat.leg, o.mat.foot, 'shinL', part(k?.legL), o.avoid),
    ...limb('armR', 'torso', armX, neck, o.arm, o.mat.arm, o.mat.hand, 'foreR', part(k?.armR, k?.armL, k?.armH), o.avoid),
    ...limb('armL', 'torso', -armX, neck, o.arm, o.mat.arm, o.mat.hand, 'foreL', part(k?.armL, undefined, k?.armH), o.avoid),
    ...(o.extraBones?.({ hip, neck, hand: neck - o.arm[1] }) ?? []),
  ];
  return { model: { bones }, poses: { ...BIPED_POSES, ...o.poses } };
}

// ---------------------------------------------------------------- quadrúpedes

interface Quad {
  leg: [number, number, number];
  body: [number, number, number];
  head: [number, number, number];
  /** Base da cabeça e quanto a parte de trás dela avança além do corpo (negativo = embutida). */
  headY: number;
  headZ: number;
  mat: { body: Mat; leg: Mat; foot?: Mat; head: Mat };
  headDecals?: Decal[];
  bodyDecals?: Decal[];
  /** Relativos à cabeça: x central, y da base, z a partir da face frontal. */
  headExtra?: Cube[];
  /** Relativos ao corpo: y da base, z do centro. */
  bodyExtra?: Cube[];
  neck?: Cube[];
  tail?: { size: Vec3; rot: number; mat: Mat; y?: number; tip?: Mat };
  legInset?: number;
  skin?: { t: string; head?: UV; body?: UV; leg?: UV; back?: UV; tail?: UV };
  paintHead?: boolean;
}

/** Poses de quatro patas. `lh`: altura da pata, `lz`: distância das patas ao centro, `ld`: espessura. */
function quadPoses(lh: number, lz: number, ld: number): Partial<Record<PoseId, Pose>> {
  // Sentado: o tronco inclina até as patas dianteiras alcançarem o chão junto com a garupa.
  const tilt = Math.asin(Math.min(0.72, Math.max(0.15, (lh - ld / 2) / (2 * lz)))) / (Math.PI / 180);
  const sit: Pose = { torso: { rot: [-tilt, 0, 0] }, legFR: { rot: [tilt, 0, 0] }, legFL: { rot: [tilt, 0, 0] }, head: { rot: [tilt * 0.85, 0, 0] }, legBR: { rot: [-88, 0, 0] }, legBL: { rot: [-88, 0, 0] } };
  return {
    stand: {}, sit,
    kneel: { torso: { rot: [tilt, 0, 0] }, legFR: { rot: [90 - tilt, 0, 0] }, legFL: { rot: [90 - tilt, 0, 0] }, head: { rot: [-tilt * 0.7, 0, 0] } },
    walk: { legFR: { rot: [-26, 0, 0] }, legBL: { rot: [-26, 0, 0] }, legFL: { rot: [26, 0, 0] }, legBR: { rot: [26, 0, 0] }, head: { rot: [5, 0, 0] } },
    run: { torso: { rot: [-5, 0, 0] }, legFR: { rot: [-58, 0, 0] }, legFL: { rot: [-44, 0, 0] }, legBR: { rot: [52, 0, 0] }, legBL: { rot: [40, 0, 0] }, head: { rot: [12, 0, 0] }, tail: { rot: [24, 0, 0] } },
    attack: { torso: { rot: [-24, 0, 0] }, legFR: { rot: [-46, 0, 0] }, legFL: { rot: [-20, 0, 0] }, head: { rot: [30, 0, 0] } },
    celebrate: { torso: { rot: [-54, 0, 0] }, legFR: { rot: [-62, 0, 14] }, legFL: { rot: [-88, 0, -14] }, head: { rot: [36, 0, 0] }, legBR: { rot: [-6, 0, 0] }, legBL: { rot: [10, 0, 0] } },
    wave: { ...sit, legFR: { rot: [-96, 0, 14] }, head: { rot: [tilt * 0.85, 0, -10] } },
    dance: { torso: { rot: [-20, 18, 0] }, head: { rot: [16, -26, 16] }, legFR: { rot: [-52, 0, 20] }, legFL: { rot: [18, 0, -6] }, legBR: { rot: [0, 0, 14] }, legBL: { rot: [-10, 0, -14] }, tail: { rot: [0, 30, 0] } },
    jump: { torso: { rot: [-30, 0, 0] }, legFR: { rot: [-30, 0, 0] }, legFL: { rot: [-44, 0, 0] }, legBR: { rot: [30, 0, 0] }, legBL: { rot: [44, 0, 0] }, head: { rot: [20, 0, 0] } },
  };
}

function quad(o: Quad): Rig {
  const [lw, lh, ld] = o.leg, [bw, bh, bl] = o.body, [hw, hh, hl] = o.head;
  const lx = bw / 2 - lw / 2 - (o.legInset ?? 0), lz = bl / 2 - ld / 2 - (o.legInset ?? 0);
  const headBack = bl / 2 + o.headZ, headFront = headBack + hl;
  const k = o.skin, front = k?.leg, back = k?.back ?? k?.leg, height = lh + Math.min(2, bh / 3);
  const legSkin = (x: number, z: number) => { const uv = z > 0 ? front : back; return k && uv ? { skin: sk(k.t, ...uv, { box: [lw, lh, ld], part: [0, height], mirror: x > 0 }) } : {}; };
  const leg = (name: string, parent: string, x: number, z: number): Bone => ({
    name, parent, pivot: [x, lh, z],
    cubes: [{ ...cube([x - lw / 2, 0, z - ld / 2], [lw, height, ld], o.mat.leg), ...legSkin(x, z) },
      ...(o.mat.foot && !front ? [cube([x - lw / 2, 0, z - ld / 2], [lw, Math.max(1, lh * 0.2), ld], o.mat.foot)] : [])],
  });
  const bones: Bone[] = [
    { name: 'root', pivot: [0, 0, 0], cubes: [] },
    { name: 'torso', parent: 'root', pivot: [0, lh, -lz], cubes: [{ ...mid(bw, lh, bh, -bl / 2, bl, o.mat.body, o.bodyDecals), ...(k?.body ? { skin: sk(k.t, ...k.body, { lying: true, box: [bw, bl, bh] }) } : {}) }, ...lift(o.bodyExtra, lh)] },
    { name: 'head', parent: 'torso', pivot: [0, o.headY + hh / 2, headBack], cubes: [
      ...(o.neck ?? []),
      { ...mid(hw, o.headY, hh, headBack, hl, o.mat.head, o.headDecals), ...(k?.head ? { skin: sk(k.t, ...k.head) } : {}), paint: o.paintHead },
      ...lift(o.headExtra, o.headY).map((c) => ({ ...c, from: [c.from[0], c.from[1], c.from[2] + headFront] as Vec3 })),
    ] },
    leg('legFR', 'torso', lx, lz), leg('legFL', 'torso', -lx, lz),
    leg('legBR', 'root', lx, -lz), leg('legBL', 'root', -lx, -lz),
  ];
  if (o.tail) {
    const { size: [w, h, d], rot, mat, tip } = o.tail, y = o.tail.y ?? lh + bh - w / 2;
    bones.push({ name: 'tail', parent: 'torso', pivot: [0, y, -bl / 2 + 1], rot: [rot, 0, 0], cubes: [
      { ...mid(w, y - h / 2, h, -bl / 2 + 1 - d, d, mat), ...(k?.tail ? { skin: sk(k.t, ...k.tail, { lying: true, box: [w, d, h] }) } : {}) }, ...(tip && !k?.tail ? [mid(w, y - h / 2, h, -bl / 2 + 1 - d, d * 0.3, tip)] : []),
    ] });
  }
  return { model: { bones }, poses: quadPoses(lh, lz, ld) };
}

// ---------------------------------------------------------------- formas livres

/** Poses de quem não tem membros articulados: o corpo inteiro inclina, estica ou se achata. */
const FREE_POSES: Partial<Record<PoseId, Pose>> = {
  stand: {}, kneel: { root: { rot: [20, 0, 0] } }, sit: { root: { rot: [-16, 0, 0] } }, walk: { root: { rot: [6, 0, 0] } }, run: { root: { rot: [16, 0, 0] } }, attack: { root: { rot: [-22, 0, 0] } },
  celebrate: { root: { rot: [-18, 0, 12] } }, wave: { root: { rot: [0, 0, 18] } }, dance: { root: { rot: [0, 24, -16] } }, jump: { root: { rot: [-28, 0, 0] } },
};
const free = (bones: Bone[], poses: Partial<Record<PoseId, Pose>> = {}): Rig => ({ model: { bones }, poses: { ...FREE_POSES, ...poses } });
const bone = (name: string, pivot: Vec3, cubes: Cube[], parent?: string, rot?: Vec3): Bone => ({ name, pivot, cubes, parent, rot });

// ---------------------------------------------------------------- paletas

const COW: Mat = ['brown_concrete', 'brown_wool', 'dark_oak_planks'];
const WOOL: Mat = ['white_wool', 'white_wool', 'snow_block'];
const GOLEM: Mat = ['iron_block', 'iron_block', 'smooth_quartz', 'polished_diorite', 'light_gray_wool'];
const ZOMBIE: Mat = ['green_wool', 'green_concrete', 'lime_terracotta', 'green_wool'];
const SKIN: Mat = ['stripped_spruce_log', 'granite', 'jungle_planks'];
const BONE: Mat = ['light_gray_wool', 'polished_andesite', 'light_gray_wool', 'smooth_stone'];
const NIGHT: Mat = ['black_concrete', 'black_concrete', 'obsidian', 'black_wool'];

// ---------------------------------------------------------------- definições

// ---------------------------------------------------------------- feras com skin

interface End { size: Vec3; x: number; z: number; uv: UV; h?: number }
/** Quadrúpede montado peça a peça (medidas em pixels, frente em +Z). */
function beast(o: { t: string; front: End; back: End; torso: Cube[]; head: { pivot: Vec3; cubes: Cube[]; rot?: Vec3 }; extra?: Bone[]; mat: Mat; poses?: Partial<Record<PoseId, Pose>> }): Rig {
  const leg = (name: string, parent: string, e: End, s: number): Bone => {
    const [w, h, d] = e.size, x = s * e.x, tall = h + 1;
    return bone(name, [x, h, e.z], [skinned(cube([x - w / 2, 0, e.z - d / 2], [w, tall, d], o.mat), sk(o.t, ...e.uv, { box: [w, e.h ?? h, d], part: [0, (tall * (e.h ?? h)) / h], mirror: s > 0 }))], parent);
  };
  const f = o.front, b = o.back, span = f.z - b.z, deg = 180 / Math.PI;
  const lean = (h: number, d: number) => Math.asin(Math.min(0.72, Math.max(0.15, (h - d / 2) / span))) * deg;
  const sitting = quadPoses(b.size[1], span / 2, b.size[2]), kneeling = lean(f.size[1], f.size[2]);
  return {
    model: { bones: [
      bone('root', [0, 0, 0], []), bone('torso', [0, b.size[1], b.z], o.torso, 'root'), bone('head', o.head.pivot, o.head.cubes, 'torso', o.head.rot),
      leg('legFR', 'torso', f, 1), leg('legFL', 'torso', f, -1), leg('legBR', 'root', b, 1), leg('legBL', 'root', b, -1), ...(o.extra ?? []),
    ] },
    poses: { ...sitting, kneel: { torso: { rot: [kneeling, 0, 0] }, legFR: { rot: [90 - kneeling, 0, 0] }, legFL: { rot: [90 - kneeling, 0, 0] }, head: { rot: [-kneeling * 0.7, 0, 0] } }, ...o.poses },
  };
}
/** Tronco deitado: na skin a caixa está em pé, com o topo voltado para a cabeça. */
const trunk = (w: number, y: number, h: number, z: number, l: number, mat: Mat, t: string, u: number, v: number, box?: Vec3): Cube => skinned(mid(w, y, h, z, l, mat), sk(t, u, v, { lying: true, box: box ?? [w, l, h] }));
const box = (from: Vec3, size: Vec3, mat: Mat, t: string, u: number, v: number, o: Partial<SkinRef> = {}): Cube => skinned(cube(from, size, mat), sk(t, u, v, o));
const midbox = (w: number, y: number, h: number, z: number, d: number, mat: Mat, t: string, u: number, v: number, o: Partial<SkinRef> = {}): Cube => skinned(mid(w, y, h, z, d, mat), sk(t, u, v, o));
/** Par simétrico em X com a mesma skin, espelhada no lado +X. */
const twins = (from: Vec3, size: Vec3, mat: Mat, t: string, u: number, v: number, o: Partial<SkinRef> = {}): Cube[] => mirrored(pair(from, size, mat), sk(t, u, v, o));

function llama(trader: boolean): Rig {
  const L = 'llama', M: Mat = 'birch_planks', decor = (c: Cube, u: number, v: number, b: Vec3, o: Partial<SkinRef> = {}) => over(c, sk('llama_decor', u, v, o), b);
  return beast({
    t: L, mat: M, front: { size: [4, 14, 4], x: 3.5, z: 5, uv: [29, 29] }, back: { size: [4, 14, 4], x: 3.5, z: -6, uv: [29, 29] },
    torso: [trunk(12, 14, 10, -10, 18, M, L, 29, 0), ...(trader ? [decor(mid(13, 13.5, 11, -10.5, 19, M), 29, 0, [12, 18, 10], { lying: true })] : [])],
    head: { pivot: [0, 17, 6], cubes: [midbox(8, 15, 18, 6, 6, M, L, 0, 14), midbox(4, 27, 4, 7, 9, M, L, 0, 0), ...twins([1, 33, 8], [3, 3, 2], M, L, 17, 0), ...(trader ? [decor(mid(9, 14.5, 19, 5.5, 7, M), 0, 14, [8, 18, 6])] : [])] },
    extra: [bone('tail', [0, 22, -9], [mid(3, 20.5, 3, -14, 6, M)], 'torso', [-45, 0, 0])],
  });
}

function spider(): Rig {
  const hair: Mat = ['black_concrete', 'black_terracotta', 'gray_terracotta', 'black_concrete'], red = 'red_concrete', T = 'spider';
  const bones: Bone[] = [
    bone('root', [0, 8, 0], []),
    bone('body', [0, 8, 0], [midbox(6, 6, 6, -3, 6, hair, T, 0, 0), midbox(10, 5, 8, -14, 12, hair, T, 0, 12)], 'root'),
    bone('head', [0, 9, 3], [{ ...midbox(8, 5, 8, 3, 8, hair, T, 32, 4), decals: [['front', 1, 3, 2, 2, red], ['front', 5, 3, 2, 2, red]] }], 'root'),
  ];
  [40, 14, -14, -40].forEach((yaw, i) => {
    for (const s of [1, -1]) {
      const n = `leg${s > 0 ? 'R' : 'L'}${i}`, z = 2.5 - i * 1.6, o = { box: [16, 2, 2] as Vec3, mirror: s > 0 };
      // Coxa sobe, canela desce até o chão.
      bones.push(bone(n, [s * 2.5, 9, z], [box([s > 0 ? 2.5 : -11.5, 8, z - 1], [9, 2, 2], hair, T, 18, 0, o)], 'root', [0, -yaw * s, s * 28]));
      bones.push(bone(`${n}b`, [s * 11, 9, z], [box([s > 0 ? 10 : -24, 8, z - 1], [14, 2, 2], hair, T, 18, 0, o)], n, [0, 0, s * -88]));
    }
  });
  const legs = (f: (i: number, s: number) => Vec3): Pose => Object.fromEntries([0, 1, 2, 3].flatMap((i) => [1, -1].map((s) => [`leg${s > 0 ? 'R' : 'L'}${i}`, { rot: f(i, s) }])));
  return free(bones, {
    walk: { legR0: { rot: [0, 14, 8] }, legL1: { rot: [0, 14, -8] }, legR2: { rot: [0, -14, 8] }, legL3: { rot: [0, -14, -8] } },
    run: { ...legs((i, s) => [0, (i % 2 ? 20 : -20), s * (i % 2 ? 14 : 0)]), head: { rot: [6, 0, 0] } },
    attack: { body: { rot: [-22, 0, 0] }, head: { rot: [-22, 0, 0], move: [0, 3, 0] }, legR0: { rot: [0, 10, 42] }, legL0: { rot: [0, -10, -42] } },
    sit: { ...legs((_, s) => [0, 0, s * 22]), head: { rot: [-6, 0, 0] } },
    kneel: { root: { rot: [14, 0, 0] }, ...legs((i, s) => [0, 0, i < 2 ? s * 18 : 0]) },
    celebrate: { root: { rot: [-20, 0, 0] }, ...legs((i, s) => [0, 0, i < 2 ? s * 48 : 0]) },
    wave: { legR0: { rot: [0, -10, 56] }, head: { rot: [-6, -14, 0] } },
    dance: { root: { rot: [0, 0, 8] }, ...legs((i, s) => [0, i % 2 ? 16 : -16, (i + (s > 0 ? 0 : 1)) % 2 ? s * 30 : 0]) },
    jump: { root: { rot: [-16, 0, 0] }, ...legs((i, s) => [0, 0, i > 1 ? s * -14 : s * 20]) },
  });
}

function dragon(): Rig {
  const B: Mat = 'black_concrete', G: Mat = 'gray_concrete', T = 'dragon', spike = (z: number, y: number, h = 6, l = 12) => midbox(2, y, h, z, l, G, T, 220, 53, { box: [2, 6, 12] });
  const bones: Bone[] = [
    bone('root', [0, 0, 0], []),
    bone('body', [0, 36, 0], [midbox(24, 24, 24, -32, 64, B, T, 0, 0), ...[-26, -6, 14].map((z) => spike(z, 47))], 'root'),
  ];
  let parent = 'body';
  for (let i = 0; i < 5; i++) {
    const z = 30 + i * 10;
    bones.push(bone(`neck${i}`, [0, 38, z], [midbox(10, 33, 10, z - 1, 12, B, T, 192, 104, { box: [10, 10, 10] }), midbox(2, 42, 5, z + 2, 6, G, T, 48, 0, { box: [2, 4, 6] })], parent, [i < 3 ? -16 : 14, 0, 0]));
    parent = `neck${i}`;
  }
  const eye = 'magenta_concrete';
  bones.push(bone('head', [0, 38, 80], [
    { ...midbox(16, 30, 16, 78, 16, B, T, 112, 30), paint: true, decals: [['front', 1, 4, 4, 2, eye], ['front', 11, 4, 4, 2, eye], ['left', 10, 4, 5, 2, eye], ['right', 1, 4, 5, 2, eye], ['front', 2, 4, 1, 2, 'pink_wool'], ['front', 13, 4, 1, 2, 'pink_wool']] },
    midbox(12, 36, 5, 93, 16, B, T, 176, 44), ...twins([3, 45, 82], [2, 5, 6], G, T, 0, 0, { box: [2, 4, 6] }), ...twins([3, 40, 104], [2, 2, 4], G, T, 112, 0),
  ], parent, [16, 0, 0]));
  bones.push(bone('jaw', [0, 34, 92], [{ ...midbox(12, 31, 4, 92, 16, B, T, 176, 65), paint: true, decals: [['top', 1, 1, 10, 14, 'magenta_terracotta']] }], 'head', [12, 0, 0]));
  parent = 'body';
  for (let i = 0; i < 9; i++) {
    const z = -30 - i * 10, w = 10 - i * 0.5;
    bones.push(bone(`tail${i}`, [0, 38, z], [midbox(w, 38 - w / 2, w, z - 11, 12, B, T, 192, 104, { box: [10, 10, 10] }), midbox(2, 42 - i * 0.3, 4, z - 8, 6, G, T, 48, 0, { box: [2, 4, 6] })], parent, [i < 4 ? 9 : -10, i > 2 ? 9 : 0, 0]));
    parent = `tail${i}`;
  }
  for (const s of [1, -1]) {
    const R = s > 0 ? 'R' : 'L', at = (x: number, w: number) => (s > 0 ? x : -x - w), o = { mirror: s > 0 };
    const skinWing = (from: Vec3, size: Vec3, v: number): Cube => box(from, size, B, T, -56, v, { ...o, box: [56, 0, 56], cut: true });
    bones.push(bone(`wing${R}`, [s * 12, 46, 18], [box([at(10, 50), 42, 14], [50, 7, 7], B, T, 112, 88, { ...o, box: [56, 8, 8] }), skinWing([at(12, 50), 45, -38], [50, 1, 53], 88)], 'body', [0, 0, s * 42]));
    bones.push(bone(`wingTip${R}`, [s * 60, 46, 18], [box([at(58, 50), 43, 15], [50, 4, 4], B, T, 112, 136, { ...o, box: [56, 4, 4] }), skinWing([at(58, 50), 45, -38], [50, 1, 54], 144)], `wing${R}`, [0, 0, s * -58]));
    bones.push(bone(`arm${R}`, [s * 12, 28, 20], [box([at(9, 8), 8, 16], [8, 22, 8], B, T, 112, 104, { ...o, box: [8, 24, 8] }), box([at(9, 8), 0, 14], [8, 9, 18], B, T, 144, 104, { ...o, box: [8, 4, 16] }), cube([at(9, 8), 0, 30], [8, 4, 5], G)], 'root'));
    bones.push(bone(`leg${R}`, [s * 12, 30, -20], [box([at(8, 14), 9, -28], [14, 24, 16], B, T, 0, 0, { ...o, box: [16, 32, 16] }), box([at(8, 14), 0, -28], [14, 10, 26], B, T, 112, 0, { ...o, box: [18, 6, 24] }), cube([at(8, 14), 0, -4], [14, 5, 6], G)], 'root'));
  }
  const flap = (a: number, tip = 0): Pose => ({ wingR: { rot: [0, 0, a] }, wingL: { rot: [0, 0, -a] }, wingTipR: { rot: [0, 0, tip] }, wingTipL: { rot: [0, 0, -tip] } });
  return free(bones, {
    walk: merge(flap(-10), { armR: { rot: [-18, 0, 0] }, armL: { rot: [14, 0, 0] }, legR: { rot: [10, 0, 0] }, legL: { rot: [-10, 0, 0] } }),
    run: merge(flap(-34, 40), { root: { rot: [6, 0, 0] }, armR: { rot: [34, 0, 0] }, armL: { rot: [34, 0, 0] }, legR: { rot: [40, 0, 0] }, legL: { rot: [40, 0, 0] } }),
    attack: merge(flap(12), { jaw: { rot: [22, 0, 0] }, neck0: { rot: [-8, 0, 0] }, head: { rot: [6, 0, 0] } }),
    sit: merge(flap(20, -40), { body: { rot: [-20, 0, 0] }, neck0: { rot: [12, 0, 0] }, armR: { move: [0, 6, 0] }, armL: { move: [0, 6, 0] }, tail0: { rot: [22, 0, 0] } }),
    kneel: merge(flap(-16, 20), { body: { rot: [14, 0, 0] }, armR: { rot: [40, 0, 0] }, armL: { rot: [40, 0, 0] }, neck0: { rot: [10, 0, 0] }, neck3: { rot: [-20, 0, 0] } }),
    celebrate: merge(flap(28, 30), { body: { rot: [-26, 0, 0] }, jaw: { rot: [20, 0, 0] }, armR: { rot: [-50, 0, 0], move: [0, 12, 4] }, armL: { rot: [-50, 0, 0], move: [0, 12, 4] }, tail0: { rot: [22, 0, 0] } }),
    wave: { wingR: { rot: [0, 0, 26] }, wingTipR: { rot: [0, 0, 50] }, neck2: { rot: [0, -16, 0] }, head: { rot: [0, -14, 0] } },
    dance: { body: { rot: [0, 0, 8] }, wingR: { rot: [0, 0, 24] }, wingL: { rot: [0, 0, 26] }, neck1: { rot: [0, 20, 0] }, neck3: { rot: [0, -26, 0] }, tail2: { rot: [0, 26, 0] }, tail5: { rot: [0, -40, 0] } },
    jump: merge(flap(22, 34), { root: { rot: [-22, 0, 0] }, legR: { rot: [30, 0, 0] }, legL: { rot: [30, 0, 0] }, armR: { rot: [20, 0, 0] }, armL: { rot: [20, 0, 0] } }),
  });
}

const poppy = ({ hand }: { hand: number }): Bone[] => {
  // Âncora no centro da mão direita; a rotação cancela a do braço para a flor ficar na vertical.
  const x = 11, y = hand + 2.5;
  return [bone('flower', [x, y, 0], [
    cube([x - 0.75, y - 2, -0.75], [1.5, 13, 1.5], 'green_concrete'), cube([x + 0.5, y + 5, -0.75], [3, 1.5, 1.5], 'green_wool'),
    cube([x - 2.5, y + 9.5, -2.5], [5, 3.5, 5], ['red_concrete', 'red_wool', 'redstone_block'], [['top', 1.5, 1.5, 2, 2, BLACK]]),
    cube([x - 3.5, y + 10.5, -1.5], [7, 2.5, 3], 'red_concrete'), cube([x - 1.5, y + 10.5, -3.5], [3, 2.5, 7], 'red_concrete'),
  ], 'foreR')];
};
const grassBlock = ({ hand }: { hand: number }): Bone[] => [bone('block', [0, hand + 1, 0], [
  mid(10, hand - 4, 10, -5, 10, ['dirt', 'dirt', 'coarse_dirt']), mid(10, hand + 4, 2, -5, 10, ['moss_block', 'lime_terracotta', 'green_wool']),
], 'foreR')];

const D: MobDef[] = [];
const def = (group: MobGroup, id: string, name: string, build: (pose: PoseId) => Rig) => D.push({ id, name, group, build });

// Passivos
def('passive', 'pig', 'Porco', () => {
  const M: Mat = 'pink_wool', T = 'pig';
  return beast({
    t: T, mat: M, front: { size: [4, 6, 4], x: 3, z: 5, uv: [0, 16] }, back: { size: [4, 6, 4], x: 3, z: -7, uv: [0, 16] }, torso: [trunk(10, 6, 8, -9, 16, M, T, 28, 8)],
    head: { pivot: [0, 12, 6], cubes: [{ ...midbox(8, 8, 8, 6, 8, M, T, 0, 0), decals: eyes(8, 0, 3, BLACK, WHITE) }, midbox(4, 9, 3, 14, 1, M, T, 16, 16)] },
    extra: [bone('tail', [0, 12, -9], [mid(1.5, 11.5, 1.5, -11.5, 3, 'pink_concrete')], 'torso', [30, 0, 0])],
  });
});
def('passive', 'cow', 'Vaca', () => {
  const T = 'cow';
  return beast({
    t: T, mat: COW, front: { size: [4, 12, 4], x: 4, z: 5, uv: [0, 16] }, back: { size: [4, 12, 4], x: 4, z: -7, uv: [0, 16] }, torso: [trunk(12, 12, 10, -10, 18, COW, T, 18, 4), mid(4, 11, 1, -9, 6, 'pink_wool')],
    head: { pivot: [0, 20, 8], cubes: [{ ...midbox(8, 16, 8, 8, 6, COW, T, 0, 0), decals: eyes(8, 0, 3, BLACK, WHITE) }, ...twins([4, 22, 10], [1, 3, 1], 'light_gray_wool', T, 22, 0)] },
    extra: [bone('tail', [0, 21, -9.5], [mid(1.5, 20, 1.5, -19, 9, COW), mid(1.5, 20, 1.5, -20, 3, 'white_wool')], 'torso', [-76, 0, 0])],
  });
});
def('passive', 'sheep', 'Ovelha', () => {
  const T = 'sheep', F = 'sheep_fur', r = beast({
    t: T, mat: 'white_terracotta', front: { size: [4, 12, 4], x: 3, z: 5, uv: [0, 16] }, back: { size: [4, 12, 4], x: 3, z: -7, uv: [0, 16] },
    torso: [trunk(8, 12, 6, -9, 16, WOOL, T, 28, 8), trunk(11.5, 10.5, 9.5, -10.5, 19, WOOL, F, 28, 8, [8, 16, 6])],
    head: { pivot: [0, 18, 6], cubes: [{ ...midbox(6, 16, 6, 6, 8, 'white_terracotta', T, 0, 0), decals: eyes(6, 0, 2, BLACK, WHITE) }, midbox(7.2, 15.6, 7.2, 5.4, 7, WOOL, F, 0, 0, { box: [6, 6, 6] })] },
  });
  for (const b of r.model.bones) if (/^leg/.test(b.name)) { const s = Math.sign(b.pivot[0]); b.cubes.push(box([s * 3 - 2.5, 6, b.pivot[2] - 2.5], [5, 6.5, 5], WOOL, F, 0, 16, { box: [4, 6, 4], mirror: s > 0 })); }
  return r;
});
def('passive', 'chicken', 'Galinha', () => {
  const T = 'chicken', r = biped({
    leg: [1.4, 5, 1.4], legX: 1.7, body: [6, 6, 8], arm: [1, 4, 6], head: [4, 6, 3], headZ: 5, mat: { leg: 'orange_concrete', body: WOOL, arm: 'white_wool', head: 'white_wool' },
    skin: { t: T, head: [0, 0], armL: [24, 13] }, headDecals: [['front', 0, 1, 1, 1, BLACK], ['front', 3, 1, 1, 1, BLACK]],
    headExtra: [midbox(4, 2, 2, 6.5, 2, 'orange_concrete', T, 14, 0), midbox(2, 0, 2, 6.5, 1, 'red_concrete', T, 14, 4, { box: [2, 2, 2] })], bodyExtra: [mid(4, 3, 4, -6, 3, WOOL)],
  });
  for (const b of r.model.bones) {
    if (b.name === 'head') for (const c of b.cubes) c.from = [c.from[0], c.from[1] - 2, c.from[2]];
    if (b.name === 'torso') b.cubes[0].skin = sk(T, 0, 9, { lying: true, box: [6, 8, 6] });
  }
  for (const s of [1, -1]) r.model.bones.push(bone(`foot${s}`, [s * 1.7, 0, 0], [cube([s * 1.7 - 1.5, 0, -1], [3, 0.7, 4], 'orange_concrete')], s > 0 ? 'shinR' : 'shinL'));
  return { ...r, poses: { ...r.poses, sit: { legR: { rot: [-90, 0, 0] }, legL: { rot: [-90, 0, 0] } }, attack: { armR: { rot: [0, 0, 70] }, armL: { rot: [0, 0, -70] }, torso: { rot: [10, 0, 0] } } } };
});

/** Poses em que o aldeão descruza os braços. */
const OPEN_ARMS: PoseId[] = ['attack', 'celebrate', 'wave', 'dance', 'jump', 'run'];
function villager(t: string, robe: Mat, pose: PoseId, extra: Partial<Biped> = {}, arms?: UV): Rig {
  const open = !!arms || OPEN_ARMS.includes(pose), extraBones = extra.extraBones;
  const r = biped({
    leg: [4, 12, 4], legX: 2, body: [8, 12, 6], arm: [4, 12, 4], head: [8, 10, 8], mat: { leg: robe, body: robe, arm: robe, head: SKIN },
    skin: { t, head: [0, 0], body: [16, 20], legL: [0, 22], armL: arms ?? [44, 22], ...(arms ? {} : { armH: 8 }) }, headDecals: [['front', 1, 3, 6, 1, 'dark_oak_planks'], ...eyes(8, 1, 4, WHITE, 'green_concrete')],
    ...extra,
    headExtra: [midbox(2, -1, 4, 4, 2, 'granite', t, 24, 0), ...(extra.headExtra ?? [])], bodyExtra: [over(mid(9, -6, 18.4, -3.5, 7, robe), sk(t, 0, 38), [8, 18, 6]), ...(extra.bodyExtra ?? [])],
    extraBones: (y) => [
      ...(open ? [] : [bone('arms', [0, 21, 1], [...twins([4, 15, -1], [4, 8, 4], robe, t, 44, 22), midbox(8, 15, 4, -1, 4, robe, t, 40, 38)], 'torso', [-43, 0, 0])]), ...(extraBones?.(y) ?? []),
    ],
  });
  if (!open) r.model.bones = r.model.bones.filter((b) => !/^(arm|fore)[LR]$/.test(b.name));
  return r;
}
def('passive', 'villager', 'Aldeão', (pose) => villager('villager', ['brown_wool', 'brown_concrete', 'spruce_planks'], pose));
def('passive', 'cat', 'Gato', () => {
  const T = 'cat', M: Mat = 'orange_wool';
  return beast({
    t: T, mat: M, front: { size: [2, 7, 2], x: 1.2, z: 4, uv: [40, 0], h: 10 }, back: { size: [2, 6, 2], x: 1.2, z: -7, uv: [8, 13] }, torso: [trunk(4, 4, 6, -9, 16, M, T, 20, 0)],
    head: { pivot: [0, 9, 7], cubes: [{ ...midbox(5, 7, 4, 7, 5, M, T, 0, 0), decals: [['front', 0.5, 1, 1, 1, 'lime_concrete'], ['front', 3.5, 1, 1, 1, 'lime_concrete']] }, midbox(3, 7, 2, 11, 2, 'white_wool', T, 0, 24), box([-2, 11, 7], [1, 1, 2], M, T, 0, 10), box([1, 11, 7], [1, 1, 2], M, T, 6, 10)] },
    extra: [bone('tail', [0, 9, -8.5], [trunk(1.2, 8.4, 1.2, -16, 8, M, T, 0, 15, [1, 8, 1])], 'torso', [30, 0, 0]), bone('tail1', [0, 9, -16], [trunk(1.2, 8.4, 1.2, -23, 8, M, T, 4, 15, [1, 8, 1])], 'tail', [28, 0, 0])],
  });
});
def('passive', 'horse', 'Cavalo', () => {
  const T = 'horse';
  return beast({
    t: T, mat: COW, front: { size: [4, 11, 4], x: 3, z: 9, uv: [48, 21] }, back: { size: [4, 11, 4], x: 3, z: -8, uv: [48, 21] }, torso: [midbox(10, 11, 10, -11, 22, COW, T, 0, 32)],
    head: { pivot: [0, 18, 9], rot: [30, 0, 0], cubes: [midbox(4, 13, 13, 5, 7, COW, T, 0, 35, { box: [4, 12, 7] }), { ...midbox(6, 26, 5, 5, 7, COW, T, 0, 13), decals: [['left', 4, 1, 1, 1, BLACK], ['right', 2, 1, 1, 1, BLACK]] }, midbox(4, 26, 5, 12, 5, COW, T, 0, 25), midbox(2, 15, 16, 3, 2, 'black_wool', T, 56, 36), ...twins([0.6, 30, 5], [2, 3, 1], COW, T, 19, 16)] },
    extra: [bone('tail', [0, 20, -10], [midbox(3, 7, 14, -13, 4, 'black_wool', T, 42, 36)], 'torso', [22, 0, 0])],
  });
});
def('passive', 'axolotl', 'Axolote', () => {
  const P: Mat = { ramp: ['pink_terracotta', 'pink_concrete', 'pink_wool', 'pink_wool', 'cherry_planks'] }, G: Mat = { ramp: ['magenta_terracotta', 'magenta_concrete', 'magenta_concrete', 'pink_concrete'] };
  return quad({
    leg: [2, 3, 2], body: [8, 4, 10], head: [8, 5, 5], headY: 2.5, headZ: 0, mat: { body: P, leg: P, foot: 'magenta_terracotta', head: P },
    headDecals: [['left', 3, 2, 1, 1, BLACK], ['right', 1, 2, 1, 1, BLACK], ['front', 0, 2, 1, 1, BLACK], ['front', 7, 2, 1, 1, BLACK], ['front', 2, 3.6, 4, 0.6, 'pink_terracotta'], ['front', 0, 4, 1, 0.8, 'magenta_terracotta'], ['front', 7, 4, 1, 0.8, 'magenta_terracotta']],
    bodyDecals: [['left', 1, 1, 1, 1, 'magenta_concrete'], ['left', 5, 2, 1, 1, 'magenta_concrete'], ['right', 3, 1, 1, 1, 'magenta_concrete'], ['right', 7, 2, 1, 1, 'magenta_concrete']], bodyExtra: [mid(1, 4, 1.5, -5, 9, G)],
    headExtra: [...[-3.5, -0.5, 2.5].map((x) => cube([x, 5, -4], [1, 3, 1], G)), ...[0, 2, 4].flatMap((y) => pair([4, y, -4], [y === 2 ? 4 : 3, 1, 1], G))], tail: { size: [1, 5, 11], rot: 0, mat: G, y: 5 },
  });
});
def('passive', 'fox', 'Raposa', () => {
  const T = 'fox', M: Mat = 'orange_concrete';
  return beast({
    t: T, mat: M, front: { size: [2, 6, 2], x: 2, z: 0, uv: [13, 24] }, back: { size: [2, 6, 2], x: 2, z: -7, uv: [4, 24] }, torso: [trunk(6, 4.5, 6, -9, 11, M, T, 24, 15)],
    head: { pivot: [0, 7.5, 2], cubes: [{ ...midbox(8, 3.5, 6, 2, 6, M, T, 1, 5), decals: eyes(8, 0, 2, WHITE, BLACK) }, box([-4, 9.5, 6], [2, 2, 1], 'black_terracotta', T, 8, 1), box([2, 9.5, 6], [2, 2, 1], 'black_terracotta', T, 15, 1), midbox(4, 3.5, 2, 8, 3, 'white_wool', T, 6, 18)] },
    extra: [bone('tail', [0, 8, -8.5], [trunk(4, 5.5, 5, -17, 9, M, T, 30, 0)], 'torso', [-10, 0, 0])],
  });
});
def('passive', 'turtle', 'Tartaruga', () => {
  const T = 'turtle', K: Mat = 'green_terracotta';
  return free([
    bone('root', [0, 3, 0], []), bone('body', [0, 3, -3], [trunk(11, 0, 3, -11, 18, 'sandstone', T, 31, 1), trunk(19, 3, 6, -13, 20, 'green_concrete', T, 7, 37)], 'root'),
    bone('head', [0, 4, 7], [{ ...midbox(6, 1, 5, 6.4, 6.6, K, T, 3, 0, { box: [6, 5, 6] }), decals: [['left', 4, 1, 1.4, 1.6, BLACK], ['right', 0.6, 1, 1.4, 1.6, BLACK]] }], 'root'),
    bone('legFR', [6, 3, 4], [box([5, 2, 1], [13, 1, 5], K, T, 27, 24)], 'root', [0, 10, -4]), bone('legFL', [-6, 3, 4], [box([-18, 2, 1], [13, 1, 5], K, T, 27, 30)], 'root', [0, -10, 4]),
    bone('legBR', [4, 2, -11], [box([1.5, 1, -20], [4, 1, 10], K, T, 1, 12)], 'root'), bone('legBL', [-4, 2, -11], [box([-5.5, 1, -20], [4, 1, 10], K, T, 1, 23)], 'root'),
  ], {
    walk: { legFR: { rot: [0, 35, 0] }, legFL: { rot: [0, 25, 0] }, head: { rot: [-14, 0, 0] } }, run: { legFR: { rot: [0, 40, 12] }, legFL: { rot: [0, -40, -12] }, legBR: { rot: [0, 14, 0] }, legBL: { rot: [0, -14, 0] }, head: { rot: [-20, 0, 0] } },
    sit: { root: { rot: [-20, 0, 0] }, head: { rot: [16, 0, 0] } }, celebrate: { root: { rot: [-28, 0, 0] }, legFR: { rot: [0, 0, 38] }, legFL: { rot: [0, 0, -38] } }, wave: { legFR: { rot: [0, 0, 46] }, head: { rot: [-12, -14, 0] } },
    dance: { root: { rot: [0, 0, 12] }, legFR: { rot: [0, 0, 30] }, legFL: { rot: [0, 0, 16] }, head: { rot: [-10, 20, 0] } },
  });
});
def('passive', 'bee', 'Abelha', () => {
  const T = 'bee', glass = 'white_stained_glass';
  const wing = (s: number): Bone => bone(s > 0 ? 'wingR' : 'wingL', [s * 1.5, 9, 0], [box([s > 0 ? 1 : -10, 8.6, -3], [9, 0.8, 6], glass, T, s > 0 ? 9 : 0, s > 0 ? 24 : 18, { box: [9, 0, 6] })], 'root', [0, 0, s * 18]);
  return free([
    bone('root', [0, 6, 0], []),
    bone('body', [0, 6, 0], [{ ...midbox(7, 2, 7, -5, 10, ['yellow_concrete', 'yellow_wool'], T, 0, 0), decals: [['front', 0, 2, 2, 3, BLACK], ['front', 5, 2, 2, 3, BLACK]] },
      mid(1, 5, 1, -7, 2.4, BLACK), ...pair([1.5, 8, 4.6], [1, 1, 3], BLACK), ...[-2, 0, 2].map((z) => mid(5, 0, 2.4, z, 0.8, BLACK))], 'root'), wing(1), wing(-1),
  ], { walk: { wingR: { rot: [0, 0, 22] }, wingL: { rot: [0, 0, -22] } }, run: { root: { rot: [18, 0, 0] }, wingR: { rot: [0, 30, 30] }, wingL: { rot: [0, -30, -30] } }, attack: { root: { rot: [-32, 0, 0] } }, celebrate: { root: { rot: [-14, 0, 0] }, wingR: { rot: [0, 0, 52] }, wingL: { rot: [0, 0, -52] } }, wave: { wingR: { rot: [0, 0, 60] }, root: { rot: [0, 0, 6] } }, sit: { wingR: { rot: [0, 50, -30] }, wingL: { rot: [0, -50, 30] }, root: { rot: [-12, 0, 0] } } });
});
def('passive', 'panda', 'Panda', () => {
  const T = 'panda', M: Mat = 'white_wool';
  return beast({
    t: T, mat: M, front: { size: [6, 9, 6], x: 5.5, z: 9, uv: [40, 0] }, back: { size: [6, 9, 6], x: 5.5, z: -9, uv: [40, 0] }, torso: [trunk(19, 7.5, 13, -13, 26, M, T, 0, 25), mid(4, 15, 4, -15, 3, WOOL)],
    head: { pivot: [0, 13, 12], cubes: [{ ...midbox(13, 7.5, 10, 12, 9, M, T, 0, 6), decals: [['front', 1, 4, 3, 3, 'black_wool'], ['front', 9, 4, 3, 3, 'black_wool']] }, midbox(7, 7.5, 5, 21, 2, M, T, 45, 16), ...twins([3.5, 16.5, 16.5], [5, 4, 1], 'black_wool', T, 52, 25)] },
  });
});
def('passive', 'rabbit', 'Coelho', () => {
  const T = 'rabbit', F: Mat = 'brown_terracotta';
  return free([
    bone('root', [0, 0, 0], []), bone('body', [0, 5, -7], [midbox(6, 2, 5, -8, 10, F, T, 0, 0), midbox(3, 4, 3, -9.5, 2, F, T, 52, 6)], 'root', [-20, 0, 0]),
    bone('head', [0, 8, 1], [{ ...midbox(5, 8, 4, 1, 5, F, T, 32, 0), decals: [['front', 0, 1, 1, 1.4, BLACK], ['front', 4, 1, 1, 1.4, BLACK]] }, midbox(1, 9.5, 1, 5.5, 1, 'pink_concrete', T, 32, 9), box([0.5, 11.5, 1], [2, 5.5, 1], F, T, 52, 0, { box: [2, 5, 1] }), box([-2.5, 11.5, 1], [2, 5.5, 1], F, T, 58, 0, { box: [2, 5, 1] })], 'root'),
    bone('legFR', [2.5, 7, 1], [box([1.6, 0, 0], [2, 7, 2], F, T, 8, 15)], 'root'), bone('legFL', [-2.5, 7, 1], [box([-3.6, 0, 0], [2, 7, 2], F, T, 0, 15)], 'root'),
    bone('legBR', [3, 5, -5], [box([1.8, 0, -7], [2, 1, 7], F, T, 8, 24), box([1.8, 0.8, -8], [2, 5, 5], F, T, 16, 15, { box: [2, 4, 5] })], 'root'), bone('legBL', [-3, 5, -5], [box([-3.8, 0, -7], [2, 1, 7], F, T, 26, 24), box([-3.8, 0.8, -8], [2, 5, 5], F, T, 30, 15, { box: [2, 4, 5] })], 'root'),
  ], {
    walk: { body: { rot: [12, 0, 0] }, legFR: { rot: [-55, 0, 0] }, legFL: { rot: [-55, 0, 0] }, legBR: { rot: [40, 0, 0] }, legBL: { rot: [40, 0, 0] } }, run: { body: { rot: [16, 0, 0] }, legFR: { rot: [-75, 0, 0] }, legFL: { rot: [-62, 0, 0] }, legBR: { rot: [66, 0, 0] }, legBL: { rot: [58, 0, 0] }, head: { rot: [6, 0, 0] } },
    sit: { body: { rot: [-8, 0, 0] }, head: { rot: [-8, 0, 0] } }, wave: { legFR: { rot: [-110, 0, 0] }, head: { rot: [0, 0, -10] } }, celebrate: { root: { rot: [-24, 0, 0] }, legFR: { rot: [-90, 0, 0] }, legFL: { rot: [-112, 0, 0] } },
  });
});
def('passive', 'llama', 'Lhama', () => llama(false));
def('passive', 'frog', 'Sapo', () => {
  const F: Mat = { ramp: ['brown_terracotta', 'orange_terracotta', 'orange_terracotta', 'copper_block', 'orange_terracotta'] }, W: Mat = { ramp: ['light_gray_terracotta', 'white_terracotta', 'smooth_sandstone'] };
  const leg = (s: number, back: boolean): Bone => { const n = `leg${back ? 'B' : 'F'}${s > 0 ? 'R' : 'L'}`, at = (x: number, w: number) => (s > 0 ? x : -x - w), z = back ? -5 : 1; return bone(n, [s * 4, 3, back ? -3 : 2], [cube([at(3.4, back ? 3 : 2), 0, z], [back ? 3 : 2, 4, back ? 4.6 : 2], F), cube([at(3, 5), 0, z], [5, 0.9, 5], F), ...[0, 2, 4].map((k) => cube([at(3 + k, 1), 0, z + 5], [1, 0.9, 1.4], 'brown_terracotta'))], 'root'); };
  return free([
    bone('root', [0, 0, 0], []), bone('body', [0, 2, -4], [mid(8, 1.4, 3, -5, 9, W, [['front', 0, 0, 8, 0.8, 'brown_terracotta']]), mid(8, 4, 3, -5, 9, F, [['front', 2, 1, 1, 1, 'brown_terracotta'], ['front', 5, 1, 1, 1, 'brown_terracotta']])], 'root'),
    ...[1, -1].map((s) => bone(s > 0 ? 'eyesR' : 'eyesL', [s * 3, 7, 1], [cube([s > 0 ? 1.4 : -4.4, 6.6, 0], [3, 2.4, 3], F, [['front', 0.8, 0.7, 1.4, 1.2, BLACK], [s > 0 ? 'right' : 'left', 0.8, 0.7, 1.4, 1.2, BLACK]])], 'body')),
    leg(1, false), leg(-1, false), leg(1, true), leg(-1, true),
  ], { attack: { body: { rot: [-20, 0, 0] } }, walk: { body: { rot: [-12, 0, 0] }, legFR: { rot: [-20, 0, 0] }, legBL: { rot: [14, 0, 0] } }, jump: { root: { rot: [-26, 0, 0] }, legBR: { rot: [70, 0, 0] }, legBL: { rot: [70, 0, 0] }, legFR: { rot: [-30, 0, 0] }, legFL: { rot: [-30, 0, 0] } }, wave: { legFR: { rot: [0, 0, 96] }, body: { rot: [-8, 0, 0] } }, celebrate: { root: { rot: [-30, 0, 0] }, legFR: { rot: [0, 0, 84] }, legFL: { rot: [0, 0, -84] } } });
});
def('passive', 'sniffer', 'Sniffer', () => {
  const R: Mat = { ramp: ['nether_wart_block', 'red_terracotta', 'mangrove_planks', 'red_terracotta', 'terracotta'] }, T: Mat = { ramp: ['green_terracotta', 'green_concrete', 'moss_block', 'green_wool', 'lime_terracotta'] }, Y: Mat = { ramp: ['orange_terracotta', 'yellow_terracotta', 'honeycomb_block'] };
  const r = quad({
    leg: [7, 10, 8], body: [25, 24, 40], head: [13, 18, 11], headY: 11, headZ: -1, mat: { body: R, leg: R, foot: Y, head: R }, bodyExtra: [mid(26, 12, 13, -20.5, 41, T), ...pair([10, 8, -16], [3.4, 5, 8], T), ...pair([10, 7, 4], [3.4, 6, 9], T)],
    headDecals: [['left', 6, 5, 2, 2, BLACK], ['right', 3, 5, 2, 2, BLACK], ['left', 6, 5, 1, 1, WHITE], ['right', 4, 5, 1, 1, WHITE], ['front', 1, 6, 1.4, 1.4, BLACK], ['front', 10.6, 6, 1.4, 1.4, BLACK]],
    headExtra: [mid(13, 0, 12, 0, 9, Y, [['front', 2, 2, 3, 3, 'pink_terracotta'], ['front', 8, 2, 3, 3, 'pink_terracotta'], ['front', 0, 9, 13, 1, 'orange_terracotta']]), mid(13.2, 12, 2, 0, 9, { ramp: ['pink_terracotta', 'pink_concrete', 'pink_wool'] }), ...pair([6.5, -1, -10], [1.4, 17, 7], R)],
  });
  // Seis patas: o par do meio acompanha o tronco.
  for (const s of [1, -1]) r.model.bones.push(bone(s > 0 ? 'legMR' : 'legML', [s * 9, 10, 0], [cube([s * 9 - 3.5, 0, -4], [7, 12, 8], R), cube([s * 9 - 3.5, 0, -4], [7, 2, 8], Y)], 'torso'));
  const mids = (a: number): Pose => ({ legMR: { rot: [a, 0, 0] }, legML: { rot: [-a, 0, 0] } });
  return { ...r, poses: { ...r.poses, walk: { ...r.poses.walk, ...mids(18) }, run: { ...r.poses.run, ...mids(30) }, sit: { ...r.poses.sit, legMR: { rot: [-88, 0, 0] }, legML: { rot: [-88, 0, 0] } }, wave: { ...r.poses.wave, legMR: { rot: [-88, 0, 0] }, legML: { rot: [-88, 0, 0] } } } };
});
def('passive', 'armadillo', 'Tatu', () => {
  const S: Mat = { ramp: ['brown_terracotta', 'red_terracotta', 'terracotta', 'granite', 'pink_terracotta'] }, F: Mat = { ramp: ['light_gray_terracotta', 'white_terracotta', 'white_terracotta', 'cherry_planks'] };
  return quad({
    leg: [2, 3.4, 2], body: [8, 8, 12], head: [3, 4, 5], headY: 5, headZ: 0, mat: { body: S, leg: F, head: F }, bodyDecals: [0, 1, 2].flatMap((i): Decal[] => [['left', 2 + i * 4, 0, 0.9, 8, 'brown_terracotta'], ['right', 1 + i * 4, 0, 0.9, 8, 'brown_terracotta'], ['top', 0, 2 + i * 4, 8, 0.9, 'brown_terracotta']]),
    headDecals: [['left', 1.5, 1, 1, 1, BLACK], ['right', 2.5, 1, 1, 1, BLACK], ['front', 1, 1, 1, 1, 'pink_concrete']], headExtra: pair([1.2, 3, -4.6], [1, 3.4, 1.8], S), tail: { size: [1.4, 1.4, 6], rot: -30, mat: S, y: 6 },
  });
});

// Neutros
const FLOWER_COLORS = /green_(concrete|wool)|red_(concrete|wool)|redstone/;
def('neutral', 'iron_golem', 'Golem de Ferro', (pose) => { const r = biped({
  leg: [6, 16, 5], legX: 4.5, body: [18, 17, 11], arm: [4, 30, 6], head: [8, 10, 8], headZ: 2, mat: { leg: GOLEM, body: GOLEM, arm: GOLEM, head: GOLEM }, avoid: FLOWER_COLORS,
  skin: { t: 'iron_golem', head: [0, 0], armL: [60, 21], armR: [60, 58], legL: [37, 0], legR: [60, 0] },
  headDecals: [['front', 1, 3, 6, 1, 'brown_terracotta'], ['front', 1, 4, 2, 1.2, 'red_terracotta'], ['front', 5, 4, 2, 1.2, 'red_terracotta']], headExtra: [midbox(2, -1, 4, 6, 2, 'pink_terracotta', 'iron_golem', 24, 0)],
  extraBones: pose === 'kneel_flower' ? poppy : undefined,
  poses: {
    kneel_flower: {
      torso: { rot: [8, 0, 0] }, head: { rot: [8, 14, 0] }, shinR: { rot: [90, 0, 0] }, legL: { rot: [-90, 0, 0] }, shinL: { rot: [90, 0, 0] },
      armR: { rot: [-38, 0, 10] }, foreR: { rot: [-60, 0, 0] }, flower: { rot: [90, 0, 0] }, armL: { rot: [-22, 0, 0] }, foreL: { rot: [-30, 0, 0] },
    },
    kneel: { torso: { rot: [6, 0, 0] }, head: { rot: [6, 0, 0] }, shinR: { rot: [90, 0, 0] }, legL: { rot: [-90, 0, 0] }, shinL: { rot: [90, 0, 0] }, armR: { rot: [4, 0, 6] }, armL: { rot: [-34, 0, 0] }, foreL: { rot: [-40, 0, 0] } },
    attack: { legR: { rot: [-18, 0, 0] }, legL: { rot: [16, 0, 0] }, armR: { rot: [-125, 0, 0] }, armL: { rot: [-125, 0, 0] }, foreR: { rot: [-20, 0, 0] }, foreL: { rot: [-20, 0, 0] } },
  },
  });
  // Peito largo sobre cintura fina, como no jogo.
  const torso = r.model.bones.find((b) => b.name === 'torso')!, o = { avoid: FLOWER_COLORS };
  torso.cubes.splice(0, 1, { ...midbox(18, 21, 12, -5, 11, GOLEM, 'iron_golem', 0, 40), ...o }, { ...midbox(10, 16, 6, -3, 6, GOLEM, 'iron_golem', 0, 70, { box: [9, 5, 6] }), ...o });
  return r;
});
def('neutral', 'wolf', 'Lobo', () => {
  const T = 'wolf', M: Mat = 'light_gray_wool';
  return beast({
    t: T, mat: M, front: { size: [2, 8, 2], x: 1.5, z: 4, uv: [0, 18] }, back: { size: [2, 8, 2], x: 1.5, z: -7, uv: [0, 18] }, torso: [trunk(6, 7, 6, -9, 9.5, M, T, 18, 14, [6, 9, 6]), trunk(8, 7, 7, 0, 6, M, T, 21, 0)],
    head: { pivot: [0, 10.5, 6], cubes: [{ ...midbox(6, 7.5, 6, 5, 4, M, T, 0, 0), decals: eyes(6, 0, 2, WHITE, BLACK) }, ...twins([1, 13.5, 6], [2, 2, 1], 'gray_wool', T, 16, 14), midbox(3, 7.5, 3, 8, 4, M, T, 0, 10)] },
    extra: [bone('tail', [0, 12, -8.5], [trunk(2, 11, 2, -16, 8, M, T, 9, 18)], 'torso', [-38, 0, 0])],
  });
});
def('neutral', 'enderman', 'Enderman', (pose) => biped({
  leg: [2, 28, 2], legX: 2, body: [8, 12, 4], arm: [2, 30, 2], head: [8, 8, 8], mat: { leg: NIGHT, body: NIGHT, arm: NIGHT, head: NIGHT }, skin: { t: 'enderman', head: [0, 0], body: [32, 16], armL: [56, 0], legL: [56, 0] }, paintHead: true,
  headDecals: [['front', 0, 3.6, 3, 1, 'magenta_concrete'], ['front', 5, 3.6, 3, 1, 'magenta_concrete'], ['front', 1, 3.6, 1, 1, 'pink_wool'], ['front', 6, 3.6, 1, 1, 'pink_wool']],
  extraBones: pose === 'hold_block' ? grassBlock : undefined,
  poses: {
    hold_block: { armR: { rot: [-24, 0, 0] }, armL: { rot: [-24, 0, 0] }, foreR: { rot: [-46, 0, 0] }, foreL: { rot: [-46, 0, 0] }, block: { rot: [70, 0, 0] } },
    attack: { head: { move: [0, 3, 0] }, armR: { rot: [-85, 0, 0] }, armL: { rot: [-60, 0, 0] }, legR: { rot: [-15, 0, 0] }, legL: { rot: [15, 0, 0] } },
  },
  bodyExtra: [mid(6, 0, 15, -1.5, 3, BLACK)],
}));
function piglin(brute: boolean): Rig {
  const T = brute ? 'piglin_brute' : 'piglin', M: Mat = brute ? 'black_concrete' : 'pink_wool', gold = 'gold_block';
  const ear = (s: number): Bone => bone(s > 0 ? 'earR' : 'earL', [s * 5, 30, 0], [box([s > 0 ? 4.6 : -5.8, 25, -2], [1.2, 5.4, 4], M, T, s > 0 ? 51 : 39, 6, { box: [1, 5, 4] })], 'head', [0, 0, s * 30]);
  return biped({
    leg: [4, 12, 4], legX: 2, body: [8, 12, 4], arm: [4, 12, 4], head: [10, 8, 8], mat: { leg: M, body: M, arm: M, head: M }, skin: { t: T, head: [0, 0], body: [16, 16], armL: [40, 16], armR: [32, 48], legL: [0, 16], legR: [16, 48] },
    headDecals: eyes(10, 1, 3, WHITE, BLACK), headExtra: [midbox(4, 0, 4, 4, 1, M, T, 31, 1), box([2, 0, 4], [1, 2, 1], 'bone_block', T, 2, 4), box([-3, 0, 4], [1, 2, 1], 'bone_block', T, 2, 0)],
    extraBones: ({ hand }) => [ear(1), ear(-1), brute
      ? bone('axe', [6, hand + 1, 0], [cube([5.3, hand + 0.5, -4], [1.4, 1.4, 15], 'spruce_planks'), cube([5.3, hand - 1, 7], [1.4, 6, 4], gold)], 'foreR')
      : bone('sword', [6, hand + 1, 0], [cube([5.3, hand + 0.5, 0], [1.4, 1.4, 14], gold), cube([5.3, hand - 1, 3], [1.4, 4.4, 1.2], gold)], 'foreR')],
  });
}
def('neutral', 'piglin', 'Piglin', () => piglin(false));
def('neutral', 'polar_bear', 'Urso Polar', () => {
  const T = 'polar_bear', M: Mat = 'white_wool';
  return beast({
    t: T, mat: M, front: { size: [4, 10, 6], x: 3.5, z: 7, uv: [50, 40] }, back: { size: [4, 10, 8], x: 4.5, z: -8, uv: [50, 22] }, torso: [trunk(14, 8, 11, -13, 14, M, T, 0, 19), trunk(12, 8, 10, 1, 12, M, T, 39, 0), mid(3, 14, 3, -15, 3, M)],
    head: { pivot: [0, 14, 12], cubes: [{ ...midbox(7, 10, 7, 12, 7, M, T, 0, 0), decals: [['front', 1, 2, 1, 1, BLACK], ['front', 5, 2, 1, 1, BLACK]] }, midbox(5, 10, 3, 19, 3, M, T, 0, 44), ...twins([2.5, 16, 16], [2, 2, 1], M, T, 26, 0)] },
  });
});
def('neutral', 'dolphin', 'Golfinho', () => {
  const T = 'dolphin', B: Mat = 'light_gray_wool';
  return free([
    bone('root', [0, 6, 0], []),
    bone('body', [0, 6, 0], [midbox(8, 2, 7, -10, 13, B, T, 22, 0), box([-0.5, 8.4, -5], [1, 5, 4], B, T, 51, 0, { box: [1, 4, 5] })], 'root', [-10, 0, 0]),
    bone('head', [0, 6, 3], [{ ...midbox(8, 2, 7, 3, 6, B, T, 0, 0), decals: [['left', 4, 3, 1, 1, BLACK], ['right', 1, 3, 1, 1, BLACK]] }, midbox(2, 2, 2, 9, 4, B, T, 0, 13)], 'body', [8, 0, 0]),
    bone('finR', [4, 4, 0], [cube([3.4, 3, -2], [7, 1, 4], B)], 'body', [0, 25, -30]), bone('finL', [-4, 4, 0], [cube([-10.4, 3, -2], [7, 1, 4], B)], 'body', [0, -25, 30]),
    bone('tail', [0, 5, -10], [midbox(4, 2, 5, -20, 11, B, T, 0, 19), midbox(10, 4, 1, -25, 6, B, T, 19, 20)], 'body', [-10, 0, 0]),
  ], { attack: { root: { rot: [-48, 0, 0] } }, walk: { body: { rot: [14, 0, 0] }, tail: { rot: [-22, 0, 0] } }, jump: { root: { rot: [-40, 0, 0] }, tail: { rot: [34, 0, 0] }, head: { rot: [16, 0, 0] } }, celebrate: { root: { rot: [-70, 0, 0] }, tail: { rot: [40, 0, 0] }, finR: { rot: [0, 0, 60] }, finL: { rot: [0, 0, -60] } }, wave: { finR: { rot: [0, 0, 88] }, root: { rot: [-14, 0, 0] } }, sit: { root: { rot: [-24, 0, 0] }, tail: { rot: [26, 0, 0] } } });
});
def('neutral', 'spider', 'Aranha', spider);
def('neutral', 'snow_golem', 'Golem de Neve', () => {
  const T = 'snow_golem', W: Mat = 'snow_block', P: Mat = { ramp: ['orange_terracotta', 'orange_concrete', 'orange_concrete', 'orange_wool'] };
  const arm = (s: number): Bone => bone(s > 0 ? 'armR' : 'armL', [s * 4, 20, 0], [cube([s > 0 ? 3 : -15, 19, -1], [12, 2, 2], 'spruce_planks'), cube([s > 0 ? 11 : -13, 20, -1], [2, 4, 2], 'dark_oak_planks')], 'torso', [0, 0, s * 24]);
  return free([
    bone('root', [0, 0, 0], [midbox(12, 0, 12, -6, 12, W, T, 0, 36)]), bone('torso', [0, 11, 0], [{ ...midbox(10, 11, 11, -5, 10, W, T, 0, 16, { box: [10, 10, 10] }), paint: true, decals: [['front', 4.5, 2, 1, 1, BLACK], ['front', 4.5, 5, 1, 1, BLACK], ['front', 4.5, 8, 1, 1, BLACK]] }], 'root'),
    bone('head', [0, 21, 0], [mid(9, 21, 9, -4.5, 9, P, [['front', 1, 2, 2, 2, BLACK], ['front', 6, 2, 2, 2, BLACK], ['front', 1, 5, 7, 1, BLACK], ['front', 2, 6, 2, 1, BLACK], ['front', 5, 6, 2, 1, BLACK], ...(['front', 'left', 'right', 'back'] as const).flatMap((f): Decal[] => [[f, 0, 0, 0.9, 9, 'orange_terracotta'], [f, 4, 0, 0.9, 1.6, 'orange_terracotta'], [f, 8.1, 0, 0.9, 9, 'orange_terracotta']])]), mid(2, 29.4, 2, -1, 2, 'moss_block')], 'torso'),
    arm(1), arm(-1),
  ], { attack: { armR: { rot: [0, -60, 20] }, torso: { rot: [6, 0, 0] } }, walk: { torso: { rot: [4, 14, 0] }, head: { rot: [0, -14, 0] } }, celebrate: { armR: { rot: [0, 0, 44] }, armL: { rot: [0, 0, -44] }, head: { rot: [-10, 0, 0] } }, wave: { armR: { rot: [0, 0, 46] }, head: { rot: [0, 0, -8] } }, dance: { torso: { rot: [0, 16, -10] }, head: { rot: [0, -10, 14] }, armR: { rot: [0, 0, 40] }, armL: { rot: [0, 0, 24] } }, kneel: { torso: { rot: [18, 0, 0] }, head: { rot: [10, 0, 0] }, armR: { rot: [0, -30, -40] }, armL: { rot: [0, 30, 40] } }, sit: { root: { scale: [1.1, 0.7, 1.1] }, torso: { move: [0, -3.4, 0] }, armR: { rot: [0, 0, -30] }, armL: { rot: [0, 0, 30] } }, jump: { root: { scale: [0.92, 1.12, 0.92], rot: [-8, 0, 0] }, armR: { rot: [0, 0, 20] }, armL: { rot: [0, 0, -20] }, torso: { move: [0, 1.4, 0] } }, run: { torso: { rot: [16, 0, 0] }, armR: { rot: [0, 30, 0] }, armL: { rot: [0, -30, 0] } } });
});
def('neutral', 'trader_llama', 'Lhama Comerciante', () => llama(true));

// Hostis
def('hostile', 'creeper', 'Creeper', () => {
  const T = 'creeper', G: Mat = ['lime_terracotta', 'green_wool'];
  const leg = (n: string, x: number, z: number): Bone => bone(n, [x, 5, Math.sign(z) * 2], [box([x - 2, 0, z - 2], [4, 6.6, 4], G, T, 0, 16, { box: [4, 6, 4], mirror: x > 0 })], 'root');
  const r = free([
    bone('root', [0, 0, 0], []), bone('torso', [0, 6, 0], [midbox(8, 6, 12, -2, 4, G, T, 16, 16)], 'root'),
    bone('head', [0, 18, 0], [{ ...midbox(8, 18, 8, -4, 8, G, T, 0, 0), paint: true, decals: [['front', 1, 2, 2, 2, BLACK], ['front', 5, 2, 2, 2, BLACK], ['front', 3, 4, 2, 3, BLACK], ['front', 2, 5, 1, 3, BLACK], ['front', 5, 5, 1, 3, BLACK]] }], 'torso'),
    leg('legFR', 2, 3.6), leg('legFL', -2, 3.6), leg('legBR', 2, -3.6), leg('legBL', -2, -3.6),
  ], {
    walk: { legFR: { rot: [-24, 0, 0] }, legBL: { rot: [-24, 0, 0] }, legFL: { rot: [20, 0, 0] }, legBR: { rot: [20, 0, 0] } }, run: { torso: { rot: [14, 0, 0] }, legFR: { rot: [-44, 0, 0] }, legBL: { rot: [-20, 0, 0] }, legFL: { rot: [20, 0, 0] }, legBR: { rot: [44, 0, 0] } },
    sit: { legFR: { rot: [-80, 0, 0] }, legFL: { rot: [-80, 0, 0] }, legBR: { rot: [80, 0, 0] }, legBL: { rot: [80, 0, 0] } }, kneel: { torso: { rot: [20, 0, 0] }, head: { rot: [10, 0, 0] }, legBR: { rot: [70, 0, 0] }, legBL: { rot: [70, 0, 0] } },
    attack: { torso: { rot: [14, 0, 0] }, head: { rot: [-20, 0, 0] }, legFR: { rot: [-22, 0, 0] }, legBR: { rot: [18, 0, 0] } }, celebrate: { torso: { rot: [-12, 0, 8] }, head: { rot: [-18, 0, 8] }, legFR: { rot: [-60, 0, 0] } }, wave: { legFR: { rot: [-88, 0, 0] }, head: { rot: [0, 0, -14] } },
    dance: { torso: { rot: [0, 20, -14] }, head: { rot: [0, -16, 24] }, legFR: { rot: [-40, 0, 0] }, legBL: { rot: [40, 0, 0] } }, jump: { torso: { rot: [-8, 0, 0] }, legFR: { rot: [-34, 0, 0] }, legFL: { rot: [-34, 0, 0] }, legBR: { rot: [34, 0, 0] }, legBL: { rot: [34, 0, 0] } },
  });
  return r;
});
def('hostile', 'zombie', 'Zumbi', () => biped({
  leg: [4, 12, 4], body: [8, 12, 4], arm: [4, 12, 4], head: [8, 8, 8], mat: { leg: 'blue_terracotta', body: 'cyan_wool', arm: ZOMBIE, head: ZOMBIE }, skin: { t: 'zombie', head: [0, 0], body: [16, 16], armL: [40, 16], legL: [0, 16] },
  headDecals: [['front', 1, 4, 2, 1, BLACK], ['front', 5, 4, 2, 1, BLACK]], poses: { stand: { armR: { rot: [-88, 0, 0] }, armL: { rot: [-88, 0, 0] } }, walk: { armR: { rot: [-88, 0, 0] }, armL: { rot: [-82, 0, 0] }, legR: { rot: [-28, 0, 0] }, legL: { rot: [24, 0, 0] } } },
}));
def('hostile', 'skeleton', 'Esqueleto', () => biped({
  leg: [2, 12, 2], legX: 2, body: [8, 12, 4], arm: [2, 12, 2], head: [8, 8, 8], mat: { leg: BONE, body: ['black_terracotta', 'gray_terracotta'], arm: BONE, head: BONE }, skin: { t: 'skeleton', head: [0, 0], body: [16, 16], armL: [40, 16], legL: [0, 16], carve: true },
  headDecals: [['front', 1, 4, 2, 1.4, BLACK], ['front', 5, 4, 2, 1.4, BLACK], ['front', 1, 6.6, 6, 0.8, 'gray_concrete']],
  extraBones: ({ hand }) => [bone('bow', [-5, hand + 1, 0], [
    ...[[-3, 6, 0], [2, 3.4, 1], [-5.4, 3.4, 1], [4.6, 2.6, 2.4], [-7.2, 2.6, 2.4]].map(([z, l, y]) => cube([-5.6, hand + 0.4 + y, z], [1.2, 1.4, l], y ? 'spruce_planks' : 'dark_oak_planks')), cube([-5.3, hand + 3.6, -7], [0.6, 0.6, 14], 'white_wool'),
  ], 'foreL')],
  poses: { attack: { armR: { rot: [-88, 28, 0] }, armL: { rot: [-88, 0, 0] }, legR: { rot: [-14, 0, 0] }, legL: { rot: [14, 0, 0] } } },
}));
def('hostile', 'witch', 'Bruxa', (pose) => villager('witch', ['purple_terracotta', 'purple_concrete'], pose, {
  headExtra: [cube([0.4, -0.4, 5.6], [1, 1, 1], 'moss_block'), midbox(10, 10, 2, -5, 10, 'black_wool', 'witch', 0, 64), midbox(7, 12, 4, -4, 7, 'black_wool', 'witch', 0, 76), mid(7.4, 12, 1, -4.2, 7.4, 'green_concrete', [['front', 2.8, 0, 1.8, 1, 'gold_block']]), midbox(4, 15.5, 4, -3.5, 4, 'black_wool', 'witch', 0, 87), midbox(2, 19, 2.6, -4, 2, 'black_wool', 'witch', 0, 95, { box: [1, 2, 1] })],
  headDecals: [['front', 1, 3, 6, 1, 'dark_oak_planks'], ...eyes(8, 1, 4, WHITE, 'purple_concrete')], paintHead: true,
}));
def('hostile', 'blaze', 'Blaze', () => {
  const T = 'blaze', Y: Mat = ['yellow_concrete', 'gold_block', 'orange_concrete'], bones: Bone[] = [
    bone('root', [0, 0, 0], []), bone('head', [0, 24, 0], [{ ...midbox(8, 22, 8, -4, 8, Y, T, 0, 0), paint: true, decals: [['front', 1, 4, 2, 1, BLACK], ['front', 5, 4, 2, 1, BLACK], ['front', 2, 6, 4, 1, 'orange_terracotta']] }], 'root')];
  // Três anéis de varas ligados por um núcleo de "fumaça" para a escultura ficar de pé.
  bones.push(bone('core', [0, 0, 0], [mid(3, 0, 22, -1.5, 3, ['orange_stained_glass', 'gray_stained_glass'])], 'root'));
  const rods: [string, number][] = [];
  [[9, 13, 0], [7, 7, 45], [5, 0, 20]].forEach(([r, y, a], k) => {
    for (let i = 0; i < 4; i++) {
      const t = ((a + i * 90) * Math.PI) / 180, x = Math.cos(t) * r, z = Math.sin(t) * r;
      bones.push(bone(`rod${k}${i}`, [x, y, z], [box([x - 1, y, z - 1], [2, 8, 2], Y, T, 0, 16)], 'root'));
      rods.push([`rod${k}${i}`, k]);
    }
  });
  const spread = (f: (k: number, i: number) => Pose[string]): Pose => Object.fromEntries(rods.map(([n, k], i) => [n, f(k, i)]));
  return free(bones, { attack: { root: { rot: [14, 0, 0] } }, celebrate: { head: { rot: [-14, 0, 0], move: [0, 1, 0] }, ...spread((k) => ({ move: [0, k * 3, 0] })) }, dance: { head: { rot: [0, 20, 12] }, ...spread((_, i) => ({ move: [0, i % 2 ? 3 : 0, 0] })) }, sit: { head: { move: [0, -4, 0] }, ...spread((k) => ({ move: [0, -k, 0] })), core: { scale: [1, 0.8, 1] } } });
});
def('hostile', 'ghast', 'Ghast', () => {
  const T = 'ghast', W: Mat = 'white_wool', lens = [9, 12, 10, 13, 8, 12, 9, 13, 11];
  const arms = (f: (i: number) => Vec3): Pose => Object.fromEntries(lens.map((_, i) => [`t${i}`, { rot: f(i) }]));
  return free([
    bone('root', [0, 0, 0], []), bone('body', [0, 12, 0], [{ ...midbox(16, 12, 16, -8, 16, W, T, 0, 0), decals: [['front', 2, 6, 4, 1, 'gray_concrete'], ['front', 10, 6, 4, 1, 'gray_concrete'], ['front', 6, 11, 4, 1, 'gray_concrete']] }], 'root'),
    ...lens.map((l, i) => { const x = (i % 3 - 1) * 5.4, z = (Math.floor(i / 3) - 1) * 5.4; return bone(`t${i}`, [x, 13, z], [box([x - 1, 13 - l, z - 1], [2, l, 2], W, T, 0, 0, { box: [2, 13, 2] })], 'body'); }),
  ], { attack: arms(() => [22, 0, 0]), walk: arms((i) => [i % 2 ? 14 : -10, 0, 0]), run: { root: { rot: [10, 0, 0] }, ...arms(() => [38, 0, 0]) }, celebrate: { root: { rot: [-10, 0, 6] }, ...arms((i) => [(1 - Math.floor(i / 3)) * -46, 0, (i % 3 - 1) * 46]) }, wave: arms((i) => (i === 8 ? [-60, 0, 60] : [0, 0, 0])), dance: { root: { rot: [0, 20, 10] }, ...arms((i) => [0, 0, i % 2 ? 24 : -18]) }, sit: arms((i) => [(1 - Math.floor(i / 3)) * -70, 0, (i % 3 - 1) * 70]) });
});
def('hostile', 'warden', 'Warden', () => {
  const W: Mat = { ramp: ['black_concrete', 'cyan_terracotta', 'dark_prismarine', 'warped_planks', 'dark_prismarine', 'cyan_concrete'] }, H: Mat = { ramp: ['cyan_terracotta', 'warped_planks', 'warped_wart_block', 'cyan_concrete', 'light_blue_concrete'] }, bones = 'bone_block';
  return biped({
    leg: [6, 13, 6], legX: 5, body: [18, 21, 11], arm: [8, 28, 8], head: [16, 16, 10], mat: { leg: W, foot: 'sculk', body: W, arm: W, hand: 'sculk', head: W },
    bodyDecals: [['front', 4, 4, 10, 13, 'black_concrete'], ...[0, 1, 2].flatMap((i): Decal[] => [['front', 4, 5 + i * 4, 3, 1.4, bones], ['front', 11, 5 + i * 4, 3, 1.4, bones], ['front', 4, 6 + i * 4, 1, 2, bones], ['front', 13, 6 + i * 4, 1, 2, bones]]), ['front', 7, 8, 4, 5, 'cyan_concrete'], ['front', 8, 9, 2, 3, 'light_blue_wool']],
    headDecals: [['front', 3, 10, 10, 4, 'black_concrete'], ['front', 4, 10, 1.2, 1.4, bones], ['front', 7.4, 10, 1.2, 1.4, bones], ['front', 10.8, 10, 1.2, 1.4, bones], ['front', 5.6, 12.6, 1.2, 1.4, bones], ['front', 9.2, 12.6, 1.2, 1.4, bones], ['front', 2, 5, 3, 1, 'sculk'], ['front', 11, 5, 3, 1, 'sculk']],
    headExtra: [...pair([7.4, 7, -1], [5, 8, 1.6], H), ...pair([11, 11, -1], [5, 9, 1.6], H), ...pair([11, 5, -1], [3, 5, 1.6], H)],
    poses: { attack: { torso: { rot: [14, 0, 0] }, head: { rot: [-10, 0, 0] }, armR: { rot: [-120, 0, 0] }, armL: { rot: [-60, 0, 0] }, legR: { rot: [-16, 0, 0] }, legL: { rot: [14, 0, 0] } } },
  });
});
/** Gelatinas: só esticam, achatam e inclinam. */
function jelly(bones: Bone[], extra: Partial<Record<PoseId, Pose>> = {}): Rig {
  const s = (w: number, h: number, rot: Vec3 = [0, 0, 0]): Pose => ({ root: { rot }, ...Object.fromEntries(bones.filter((b) => b.name !== 'root').map((b) => [b.name, { scale: [w, h, w] as Vec3 }])) });
  return free(bones, { attack: s(0.9, 1.15, [-22, 0, 0]), kneel: s(1.14, 0.72, [10, 0, 0]), sit: s(1.25, 0.6), walk: s(1.06, 0.88), run: s(0.95, 1.05, [18, 0, 0]), celebrate: s(0.84, 1.36), wave: s(1, 1, [0, 0, 20]), dance: s(0.96, 1.08, [0, 24, -18]), jump: s(0.8, 1.45, [-10, 0, 0]), ...extra });
}
def('hostile', 'slime', 'Slime', () => {
  const G: Mat = 'lime_concrete', dark = 'green_terracotta';
  return jelly([bone('root', [0, 0, 0], []), bone('body', [0, 0, 0], [{ ...midbox(8, 0, 8, -4, 8, G, 'slime', 0, 0), paint: true, avoid: /^(?!lime|green|moss)/, decals: [['front', 1, 2, 2, 2, dark], ['front', 5, 2, 2, 2, dark], ['front', 1, 2, 1, 1, 'black_concrete'], ['front', 5, 2, 1, 1, 'black_concrete'], ['front', 4, 5, 1, 1, dark]] }], 'root')]);
});
def('hostile', 'magma_cube', 'Cubo de Magma', () => {
  const T = 'magma_cube', K: Mat = ['nether_bricks', 'black_terracotta'], uv: UV[] = [[0, 7], [0, 6], [0, 5], [0, 4], [24, 19], [24, 10], [0, 1], [0, 0]];
  const rows = (g: number): Pose => ({ ...Object.fromEntries(uv.map((_, i) => [`s${i}`, { move: [0, i * g, 0] as Vec3 }])), core: { scale: [1, 1 + g * 0.95, 1] } });
  const eye: Decal[] = [['front', 1, 0, 2, 1, 'orange_concrete'], ['front', 5, 0, 2, 1, 'orange_concrete']];
  return free([bone('root', [0, 0, 0], []), bone('core', [0, 0, 0], [mid(6.4, 0, 8, -3.2, 6.4, ['magma_block', 'orange_concrete', 'magma_block'])], 'root'),
    ...uv.map(([u, v], i) => bone(`s${i}`, [0, i, 0], [{ ...midbox(8, i, 1, -4, 8, K, T, u, v), paint: true, decals: i === 4 || i === 5 ? (i === 5 ? eye : eye.map((d) => [...d.slice(0, 5), 'yellow_concrete'] as unknown as Decal)) : [] }], 'root')),
  ], { attack: rows(0.6), walk: rows(0.25), run: { ...rows(0.35), root: { rot: [16, 0, 0] } }, jump: rows(1), celebrate: { ...rows(0.8), root: { rot: [0, 0, 8] } }, kneel: { root: { rot: [22, 0, 0] } }, dance: Object.fromEntries(uv.map((_, i) => [`s${i}`, { rot: [0, i * 6, 0] as Vec3 }])) });
});
def('hostile', 'phantom', 'Phantom', () => {
  const T = 'phantom', B: Mat = 'blue_terracotta';
  const w = (s: number): Bone[] => { const at = (x: number, l: number) => (s > 0 ? x : -x - l), R = s > 0 ? 'R' : 'L', o = { mirror: s > 0 }; return [
    bone(`wing${R}`, [s * 2.5, 9, 3], [box([at(2, 7), 8, -1], [7, 2, 9], B, T, 23, 12, { ...o, box: [6, 2, 9] })], 'root', [0, 0, s * 34]), bone(`tip${R}`, [s * 8.5, 9, 3], [box([at(8, 13), 8.4, -1], [13, 1, 9], B, T, 16, 24, o)], `wing${R}`, [0, 0, s * -8])]; };
  const flap = (a: number, b = 0): Pose => ({ wingR: { rot: [0, 0, a] }, wingL: { rot: [0, 0, -a] }, tipR: { rot: [0, 0, b] }, tipL: { rot: [0, 0, -b] } });
  return free([bone('root', [0, 8, 0], []), bone('body', [0, 8, 0], [midbox(5, 7, 3, -1, 9, B, T, 0, 8)], 'root'), bone('tail', [0, 9, -1], [midbox(3, 8, 2, -7, 6.4, B, T, 3, 20, { box: [3, 2, 6] }), midbox(1, 8.5, 1, -13, 6.4, B, T, 4, 29, { box: [1, 1, 6] })], 'body'),
    bone('head', [0, 8, 7], [{ ...midbox(7, 6, 3, 7, 5, B, T, 0, 0), paint: true, decals: [['front', 0, 1, 2, 1, 'lime_concrete'], ['front', 5, 1, 2, 1, 'lime_concrete']] }], 'root', [12, 0, 0]), ...w(1), ...w(-1)],
  { walk: flap(-66, -24), run: { ...flap(-60, 60), root: { rot: [14, 0, 0] } }, attack: { root: { rot: [38, 0, 0] } }, celebrate: { ...flap(34, 40), root: { rot: [-26, 0, 0] } }, wave: { wingR: { rot: [0, 0, 40] }, tipR: { rot: [0, 0, 40] } }, sit: { ...flap(-60, 60), root: { rot: [-40, 0, 0] } }, dance: { root: { rot: [0, 0, 24] }, tail: { rot: [0, 24, 0] } }, jump: { ...flap(20, 20), root: { rot: [-44, 0, 0] } } });
});
def('hostile', 'pillager', 'Pillager', (pose) => villager('pillager', ['gray_terracotta', 'brown_terracotta'], pose, {
  headDecals: [['front', 1, 3, 6, 1, BLACK], ...eyes(8, 1, 4, WHITE, 'green_terracotta')],
  extraBones: ({ hand }) => [bone('crossbow', [6, hand + 1, 0], [cube([5.2, hand - 6, -0.8], [1.6, 10, 1.6], 'spruce_planks'), cube([0, hand - 5, -0.8], [12, 1.6, 1.6], 'dark_oak_planks'), cube([0, hand - 2.6, -0.4], [12, 0.8, 0.8], 'white_wool')], 'foreR')],
  poses: { stand: { armR: { rot: [-60, 0, 0] }, armL: { rot: [-52, 28, 0] } }, attack: { armR: { rot: [-90, 0, 0] }, armL: { rot: [-86, 32, 0] }, legR: { rot: [-14, 0, 0] }, legL: { rot: [14, 0, 0] } } },
}, [40, 46]));
def('hostile', 'ravager', 'Ravager', () => {
  const T = 'ravager', G: Mat = 'gray_wool';
  return beast({
    t: T, mat: G, front: { size: [8, 30, 8], x: 8, z: 5, uv: [64, 0], h: 37 }, back: { size: [8, 30, 8], x: 8, z: -18, uv: [96, 0], h: 37 }, torso: [trunk(14, 16, 20, -8, 16, G, T, 0, 55), trunk(12, 16, 18, -21, 13.5, G, T, 0, 91, [12, 13, 18])],
    head: { pivot: [0, 27, 6], cubes: [midbox(10, 22, 10, -5, 18, G, T, 68, 73), { ...midbox(16, 15, 20, 9.5, 16, G, T, 0, 0), decals: [['front', 1, 8, 3, 2, WHITE], ['front', 12, 8, 3, 2, WHITE]] }, midbox(4, 13, 8, 25.5, 4, G, T, 0, 0), midbox(16, 13, 3, 9.5, 16, 'light_gray_concrete', T, 0, 36)] },
    extra: [bone('horns', [0, 28, 18], twins([8, 27, 16], [2, 14, 4], 'light_gray_concrete', T, 74, 55), 'head', [63, 0, 0])],
  });
});
def('hostile', 'piglin_brute', 'Piglin Bárbaro', () => piglin(true));
def('hostile', 'breeze', 'Breeze', () => {
  const B: Mat = { ramp: ['purple_terracotta', 'light_blue_terracotta', 'light_blue_terracotta', 'light_gray_wool', 'light_blue_wool'] }, W: Mat = ['light_blue_stained_glass', 'white_stained_glass', 'white_stained_glass'], rings: [number, number][] = [[4, 0], [6, 4], [9, 8], [12, 12], [8, 16]];
  const bones: Bone[] = [
    bone('root', [0, 0, 0], []), bone('head', [0, 24, 0], [mid(8, 22, 8, -4, 8, B, [['front', 1, 3, 2, 1, WHITE], ['front', 5, 3, 2, 1, WHITE], ['front', 2, 3, 1, 1, BLACK], ['front', 5, 3, 1, 1, BLACK], ['front', 0, 2, 8, 1, 'purple_concrete'], ['front', 3, 6, 2, 1, 'gray_concrete']]), mid(10, 24, 3, 3, 1.4, 'light_blue_concrete'), ...pair([1.4, 29.6, -3], [2, 2, 6], 'light_blue_wool')], 'root')];
  rings.forEach(([w, y], i) => bones.push(bone(`wind${i}`, [0, y, 0], [mid(w, y, 4.2, -w / 2, w, W)], 'root', [0, i * 22, 0])));
  bones.push(bone('core', [0, 10, 0], [mid(3, 6, 17, -1.5, 3, 'light_blue_concrete')], 'root'));
  const sway = (x: number, z: number): Pose => Object.fromEntries(rings.map((_, i) => [`wind${i}`, { move: [x * (i - 2), 0, z * (i - 2)] as Vec3 }]));
  return free(bones, { attack: { root: { rot: [16, 0, 0] } }, walk: { root: { rot: [7, 0, 0] }, ...sway(0, 0.5) }, dance: { ...sway(1, 0.6), head: { rot: [0, 20, -14], move: [2, 0, 0] } }, celebrate: { root: { rot: [-8, 0, 0] }, head: { rot: [-16, 0, 0], move: [0, 1, 0] }, ...sway(0.7, 0) }, sit: { ...Object.fromEntries(rings.map((_, i) => [`wind${i}`, { move: [0, -i * 1.4, 0] as Vec3 }])), head: { move: [0, -6, 0] }, core: { move: [0, -5, 0] } } });
});
def('hostile', 'creaking', 'Creaking', () => {
  const P: Mat = { ramp: ['gray_concrete', 'netherite_block', 'tuff', 'light_gray_concrete', 'light_gray_wool', 'tuff'] }, eye = 'orange_concrete';
  return biped({
    leg: [3, 18, 3], legX: 2.4, body: [8, 14, 5], arm: [3, 26, 3], head: [6, 10, 6], mat: { leg: P, foot: 'netherite_block', body: P, arm: P, hand: 'pale_oak_planks', head: P },
    bodyDecals: [['front', 2.6, 4, 2.8, 4, eye], ['front', 3.4, 5, 1.2, 2, 'yellow_concrete'], ['front', 0, 10, 3, 1, 'gray_concrete'], ['back', 2, 3, 1, 8, 'gray_concrete']], headDecals: [['front', 1, 3, 1, 1.4, eye], ['front', 4, 4, 1, 1.4, eye], ['front', 2, 7, 2, 1, BLACK]],
    headExtra: [cube([-4, 8, -1], [1.6, 7, 1.6], P), cube([1.6, 9, -2], [1.6, 6, 1.6], P), cube([-6, 12, -1], [3, 1.6, 1.6], P), cube([2.6, 13, -2], [3, 1.4, 1.4], P)], bodyExtra: [cube([3, 10, -3.6], [5, 5, 4], { ramp: ['tuff', 'light_gray_concrete', 'light_gray_wool'] })],
  });
});

// Chefes
def('boss', 'ender_dragon', 'Ender Dragon', dragon);
def('boss', 'wither', 'Wither', () => {
  const T = 'wither', B: Mat = 'black_concrete', face = (w: number): Decal[] => { const k = w / 8; return [['front', k, 3 * k, 2 * k, k, WHITE], ['front', 5 * k, 3 * k, 2 * k, k, WHITE], ['front', 2 * k, 5.4 * k, 4 * k, 1.2 * k, WHITE]]; };
  return free([
    bone('root', [0, 0, 0], []), bone('body', [0, 24, 0], [midbox(20, 24, 3, -1.5, 3, B, T, 0, 16), midbox(3, 12, 13, -1.5, 3, B, T, 0, 22, { box: [3, 10, 3] }), ...[20, 17, 14].map((y) => midbox(11, y - 0.5, 2, -1, 2, B, T, 24, 22))], 'root'),
    bone('tail', [0, 13, 0], [midbox(3, 4, 10, -1.5, 3, B, T, 12, 22, { box: [3, 6, 3] })], 'body', [35, 0, 0]), bone('head', [0, 27, 0], [{ ...midbox(8, 27, 8, -4, 8, B, T, 0, 0), decals: face(8) }], 'body'),
    bone('headR', [10, 26, 0], [{ ...box([7, 25, -2], [6, 6, 6], B, T, 32, 0), decals: face(6) }], 'body'), bone('headL', [-10, 26, 0], [{ ...box([-13, 25, -2], [6, 6, 6], B, T, 32, 0), decals: face(6) }], 'body'),
  ], {
    attack: { body: { rot: [16, 0, 0] }, head: { rot: [-22, 0, 0] }, headR: { rot: [-10, 24, 0] }, headL: { rot: [-10, -24, 0] } }, walk: { body: { rot: [8, 0, 0] }, tail: { rot: [18, 0, 0] } }, run: { body: { rot: [30, 0, 0] }, head: { rot: [-24, 0, 0] }, headR: { rot: [-24, 0, 0] }, headL: { rot: [-24, 0, 0] }, tail: { rot: [26, 0, 0] } },
    celebrate: { body: { rot: [-14, 0, 0] }, head: { rot: [-20, 0, 0] }, headR: { rot: [-14, 0, 22] }, headL: { rot: [-14, 0, -22] } }, dance: { body: { rot: [0, 16, 12] }, head: { rot: [0, -10, -20] }, headR: { rot: [0, 20, 0] }, tail: { rot: [0, 0, 24] } }, sit: { tail: { rot: [-110, 0, 0] } }, kneel: { body: { rot: [22, 0, 0] }, head: { rot: [16, 0, 0] }, tail: { rot: [30, 0, 0] } }, wave: { headR: { rot: [0, 0, 28] }, body: { rot: [0, 0, -8] } },
  });
});

const ORDER = Object.keys(POSE_NAMES) as PoseId[];
export const MOBS: MobInfo[] = D.map(({ id, name, group, build }) => {
  const poses = build('stand').poses;
  return { id, name, group, poses: ORDER.filter((p) => poses[p]) };
});

// ---------------------------------------------------------------- ajuste manual

export interface MobPart { id: string; name: string }
/** Partes que o editor de pose expõe. Lados como se vê o mob de frente, na tela. */
const PARTS: [string, string, RegExp][] = [
  ['root', 'Corpo inteiro', /^root$/], ['torso', 'Tronco', /^(torso|body)$/], ['neck', 'Pescoço', /^neck\d$/], ['head', 'Cabeça', /^head$/], ['jaw', 'Mandíbula', /^jaw$/],
  ['headR', 'Cabeça direita', /^headR$/], ['headL', 'Cabeça esquerda', /^headL$/],
  ['armR', 'Braço direito', /^armR$/], ['foreR', 'Antebraço direito', /^foreR$/], ['armL', 'Braço esquerdo', /^armL$/], ['foreL', 'Antebraço esquerdo', /^foreL$/],
  ['wingR', 'Asa direita', /^(wing|fin)R$/], ['wingL', 'Asa esquerda', /^(wing|fin)L$/], ['tipR', 'Ponta da asa direita', /^(wingTip|tip)R$/], ['tipL', 'Ponta da asa esquerda', /^(wingTip|tip)L$/],
  ['legR', 'Perna direita', /^legR$/], ['shinR', 'Canela direita', /^shinR$/], ['legL', 'Perna esquerda', /^legL$/], ['shinL', 'Canela esquerda', /^shinL$/],
  ['legFR', 'Pata dianteira direita', /^legFR$/], ['legFL', 'Pata dianteira esquerda', /^legFL$/], ['legBR', 'Pata traseira direita', /^legBR$/], ['legBL', 'Pata traseira esquerda', /^legBL$/],
  ['legsR', 'Pernas direitas', /^legR\d$/], ['legsL', 'Pernas esquerdas', /^legL\d$/], ['tentacles', 'Tentáculos', /^t\d$/], ['tail', 'Cauda', /^tail\d*$/],
];
/** Rotação extra, em graus, por parte do corpo. */
export type PoseTweaks = Record<string, Vec3>;

function rigFor(mob: string, pose: PoseId): { name: string; rig: Rig; pose: Pose } {
  const d = D.find((m) => m.id === mob);
  if (!d) throw new Error(`Mob desconhecido: ${mob}.`);
  const rig = d.build(pose), p = rig.poses[pose];
  if (!p) throw new Error(`${d.name} não possui a pose "${POSE_NAMES[pose] ?? pose}".`);
  return { name: d.name, rig, pose: p };
}
export function mobParts(mob: string, pose: PoseId = 'stand'): MobPart[] {
  const { rig } = rigFor(mob, pose);
  return PARTS.filter(([, , re]) => rig.model.bones.some((b) => re.test(b.name))).map(([id, name]) => ({ id, name }));
}
function tweak(rig: Rig, pose: Pose, tweaks: PoseTweaks = {}): Pose {
  const out = { ...pose };
  for (const [id, , re] of PARTS) {
    const t = tweaks[id];
    if (!t || !t.some(Boolean)) continue;
    const bones = rig.model.bones.filter((b) => re.test(b.name));
    // Pescoço e cauda têm vários ossos em sequência: a rotação se divide entre eles.
    const share = id === 'neck' || id === 'tail' ? bones.length : 1;
    for (const b of bones) { const r = out[b.name]?.rot ?? [0, 0, 0]; out[b.name] = { ...out[b.name], rot: [r[0] + t[0] / share, r[1] + t[1] / share, r[2] + t[2] / share] }; }
  }
  return out;
}

/** Mobs que flutuam em pedaços também no jogo. */
const FLOATING = new Set(['blaze', 'breeze']);

/** Liga pedacinhos soltos (membranas finas, poses extremas) ao corpo por uma linha de blocos. */
function bridge(g: VoxelGrid): VoxelGrid {
  const [sx, sy, sz] = g.size, d = g.data, label = new Int32Array(d.length), parts: number[][] = [];
  for (let s = 0; s < d.length; s++) {
    if (!d[s] || label[s]) continue;
    const list = [s]; label[s] = parts.length + 1;
    for (let k = 0; k < list.length; k++) {
      const i = list[k], x = i % sx, z = Math.floor(i / sx) % sz, y = Math.floor(i / (sx * sz));
      for (let Y = Math.max(0, y - 1); Y <= Math.min(sy - 1, y + 1); Y++) for (let Z = Math.max(0, z - 1); Z <= Math.min(sz - 1, z + 1); Z++) for (let X = Math.max(0, x - 1); X <= Math.min(sx - 1, x + 1); X++) {
        const j = g.index(X, Y, Z);
        if (d[j] && !label[j]) { label[j] = parts.length + 1; list.push(j); }
      }
    }
    parts.push(list);
  }
  if (parts.length < 2) return g;
  const at = (i: number): Vec3 => [i % sx, Math.floor(i / (sx * sz)), Math.floor(i / sx) % sz];
  parts.sort((a, b) => b.length - a.length);
  const body = parts[0].map(at);
  for (const part of parts.slice(1)) {
    let best = Infinity, from: Vec3 = [0, 0, 0], to: Vec3 = [0, 0, 0];
    for (const i of part) { const p = at(i); for (const q of body) { const n = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (n < best) { best = n; from = p; to = q; } } }
    const block = d[g.index(...from)], steps = Math.max(...from.map((v, a) => Math.abs(v - to[a])));
    for (let k = 1; k < steps; k++) { const [x, y, z] = from.map((v, a) => Math.round(v + ((to[a] - v) * k) / steps)); d[g.index(x, y, z)] = block; }
    body.push(...part.map(at));
  }
  return g;
}

export interface MobOptions { mob: string; height: number; pose?: PoseId; hollow?: boolean; tweaks?: PoseTweaks }

export function buildMob({ mob, height, pose = 'stand', hollow = true, tweaks }: MobOptions): VoxelGrid {
  const { rig, pose: p } = rigFor(mob, pose);
  const g = voxelizeModel(rig.model, { height, pose: tweak(rig, p, tweaks), hollow });
  return FLOATING.has(mob) ? g : bridge(g);
}

/** Altura em que cada pixel da skin vira um bloco, entre 8 e 120. */
export function mobNaturalHeight(mob: string, pose: PoseId = 'stand', tweaks?: PoseTweaks): number {
  const { rig, pose: p } = rigFor(mob, pose);
  return Math.min(120, Math.max(8, Math.round(modelHeight(rig.model, tweak(rig, p, tweaks)))));
}
