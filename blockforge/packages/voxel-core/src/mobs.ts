import { voxelizeModel, type Bone, type Cube, type Decal, type Mat, type Model, type Pose } from './model.ts';
import type { VoxelGrid } from './grid.ts';
import type { Vec3 } from './types.ts';

export type PoseId = 'stand' | 'kneel_flower' | 'hold_block' | 'sit' | 'walk' | 'attack';
export type MobGroup = 'passive' | 'neutral' | 'hostile' | 'boss';
export const POSE_NAMES: Record<PoseId, string> = {
  stand: 'Em pé', kneel_flower: 'Ajoelhado com papoula', hold_block: 'Segurando bloco de grama',
  sit: 'Sentado', walk: 'Andando', attack: 'Atacando',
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
}
const lift = (cs: Cube[] | undefined, dy: number): Cube[] =>
  (cs ?? []).map((c) => ({ ...c, from: [c.from[0], c.from[1] + dy, c.from[2]] as Vec3 }));

/** Membro em dois segmentos que se sobrepõem na junta, para dobrar sem abrir fresta. */
function limb(name: string, parent: string, x: number, top: number, [w, h, d]: Vec3, mat: Mat, endMat: Mat | undefined, joint: string): Bone[] {
  const half = h / 2, j = top - half, foot = Math.min(half, h * 0.22);
  const lower = [cube([x - w / 2, top - h, -d / 2], [w, half + d / 2, d], mat)];
  if (endMat) lower.push(cube([x - w / 2, top - h, -d / 2], [w, foot, d], endMat));
  return [
    { name, parent, pivot: [x, top - Math.min(d / 2, h / 8), 0], cubes: [cube([x - w / 2, j - d / 2, -d / 2], [w, half + d / 2, d], mat)] },
    { name: joint, parent: name, pivot: [x, j, 0], cubes: lower },
  ];
}

function biped(o: Biped): Rig {
  const hip = o.leg[1], neck = hip + o.body[1], legX = o.legX ?? o.body[0] / 2 - o.leg[0] / 2, armX = o.body[0] / 2 + o.arm[0] / 2 + (o.armGap ?? 0);
  const [bw, bh, bd] = o.body, [hw, hh, hd] = o.head;
  const bones: Bone[] = [
    { name: 'root', pivot: [0, 0, 0], cubes: [] },
    { name: 'torso', parent: 'root', pivot: [0, hip, 0], cubes: [mid(bw, hip, bh, -bd / 2, bd, o.mat.body, o.bodyDecals), ...lift(o.bodyExtra, hip)] },
    { name: 'head', parent: 'torso', pivot: [0, neck, 0], cubes: [mid(hw, neck, hh, -hd / 2 + (o.headZ ?? 0), hd, o.mat.head, o.headDecals), ...lift(o.headExtra, neck)] },
    ...limb('legR', 'root', legX, hip, o.leg, o.mat.leg, o.mat.foot, 'shinR'),
    ...limb('legL', 'root', -legX, hip, o.leg, o.mat.leg, o.mat.foot, 'shinL'),
    ...limb('armR', 'torso', armX, neck, o.arm, o.mat.arm, o.mat.hand, 'foreR'),
    ...limb('armL', 'torso', -armX, neck, o.arm, o.mat.arm, o.mat.hand, 'foreL'),
    ...(o.extraBones?.({ hip, neck, hand: neck - o.arm[1] }) ?? []),
  ];
  return {
    model: { bones },
    poses: {
      stand: {},
      walk: { legR: { rot: [-28, 0, 0] }, legL: { rot: [22, 0, 0] }, shinL: { rot: [18, 0, 0] }, armR: { rot: [26, 0, 0] }, armL: { rot: [-26, 0, 0] }, foreL: { rot: [-15, 0, 0] } },
      sit: { legR: { rot: [-90, 8, 0] }, legL: { rot: [-90, -8, 0] }, armR: { rot: [-35, 0, 0] }, armL: { rot: [-35, 0, 0] } },
      attack: { torso: { rot: [6, 0, 0] }, legR: { rot: [-18, 0, 0] }, legL: { rot: [16, 0, 0] }, armR: { rot: [-105, 0, 0] }, armL: { rot: [-80, 0, 0] } },
      ...o.poses,
    },
  };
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
}

function quad(o: Quad): Rig {
  const [lw, lh, ld] = o.leg, [bw, bh, bl] = o.body, [hw, hh, hl] = o.head;
  const lx = bw / 2 - lw / 2 - (o.legInset ?? 0), lz = bl / 2 - ld / 2 - (o.legInset ?? 0);
  const headBack = bl / 2 + o.headZ, headFront = headBack + hl;
  const leg = (name: string, parent: string, x: number, z: number): Bone => ({
    name, parent, pivot: [x, lh, z],
    cubes: [cube([x - lw / 2, 0, z - ld / 2], [lw, lh + Math.min(2, bh / 3), ld], o.mat.leg),
      ...(o.mat.foot ? [cube([x - lw / 2, 0, z - ld / 2], [lw, Math.max(1, lh * 0.2), ld], o.mat.foot)] : [])],
  });
  const bones: Bone[] = [
    { name: 'root', pivot: [0, 0, 0], cubes: [] },
    { name: 'torso', parent: 'root', pivot: [0, lh, -lz], cubes: [mid(bw, lh, bh, -bl / 2, bl, o.mat.body, o.bodyDecals), ...lift(o.bodyExtra, lh)] },
    { name: 'head', parent: 'torso', pivot: [0, o.headY + hh / 2, headBack], cubes: [
      ...(o.neck ?? []),
      mid(hw, o.headY, hh, headBack, hl, o.mat.head, o.headDecals),
      ...lift(o.headExtra, o.headY).map((c) => ({ ...c, from: [c.from[0], c.from[1], c.from[2] + headFront] as Vec3 })),
    ] },
    leg('legFR', 'torso', lx, lz), leg('legFL', 'torso', -lx, lz),
    leg('legBR', 'root', lx, -lz), leg('legBL', 'root', -lx, -lz),
  ];
  if (o.tail) {
    const { size: [w, h, d], rot, mat, tip } = o.tail, y = o.tail.y ?? lh + bh - w / 2;
    bones.push({ name: 'tail', parent: 'torso', pivot: [0, y, -bl / 2 + 1], rot: [rot, 0, 0], cubes: [
      mid(w, y - h / 2, h, -bl / 2 + 1 - d, d, mat), ...(tip ? [mid(w, y - h / 2, h, -bl / 2 + 1 - d, d * 0.3, tip)] : []),
    ] });
  }
  // Sentado: o tronco inclina até as patas dianteiras alcançarem o chão junto com a garupa.
  const tilt = Math.asin(Math.min(0.72, Math.max(0.15, (lh - ld / 2) / (2 * lz)))) / (Math.PI / 180);
  return {
    model: { bones },
    poses: {
      stand: {},
      walk: { legFR: { rot: [-26, 0, 0] }, legBL: { rot: [-26, 0, 0] }, legFL: { rot: [26, 0, 0] }, legBR: { rot: [26, 0, 0] }, head: { rot: [5, 0, 0] } },
      sit: { torso: { rot: [-tilt, 0, 0] }, legFR: { rot: [tilt, 0, 0] }, legFL: { rot: [tilt, 0, 0] }, head: { rot: [tilt * 0.85, 0, 0] }, legBR: { rot: [-88, 0, 0] }, legBL: { rot: [-88, 0, 0] } },
      attack: { torso: { rot: [-24, 0, 0] }, legFR: { rot: [-42, 0, 0] }, legFL: { rot: [-20, 0, 0] }, head: { rot: [16, 0, 0] } },
    },
  };
}

// ---------------------------------------------------------------- formas livres

const free = (bones: Bone[], poses: Partial<Record<PoseId, Pose>> = {}): Rig => ({ model: { bones }, poses: { stand: {}, ...poses } });
const bone = (name: string, pivot: Vec3, cubes: Cube[], parent?: string, rot?: Vec3): Bone => ({ name, pivot, cubes, parent, rot });

// ---------------------------------------------------------------- paletas

const PIG: Mat = ['pink_concrete', 'pink_wool', 'pink_wool'];
const COW: Mat = ['brown_concrete', 'brown_wool', 'dark_oak_planks'];
const WOOL: Mat = ['white_wool', 'white_wool', 'snow_block'];
const GOLEM: Mat = ['iron_block', 'iron_block', 'smooth_quartz', 'polished_diorite', 'light_gray_wool'];
const CREEPER: Mat = ['lime_concrete', 'lime_wool', 'lime_terracotta', 'green_concrete', 'lime_wool', 'mossy_cobblestone'];
const ZOMBIE: Mat = ['green_wool', 'green_concrete', 'lime_terracotta', 'green_wool'];
const SKIN: Mat = ['stripped_spruce_log', 'granite', 'jungle_planks'];
const BONE: Mat = ['light_gray_wool', 'polished_andesite', 'light_gray_wool', 'smooth_stone'];
const FOX: Mat = ['orange_concrete', 'orange_wool', 'orange_wool'];
const LLAMA: Mat = ['white_terracotta', 'birch_planks', 'bone_block'];
const SCULK: Mat = ['cyan_terracotta', 'dark_prismarine', 'warped_planks', 'cyan_terracotta'];
const NIGHT: Mat = ['black_concrete', 'black_concrete', 'obsidian', 'black_wool'];
const PALE: Mat = ['pale_oak_log', 'tuff', 'pale_oak_log', 'light_gray_terracotta'];

// ---------------------------------------------------------------- definições

const folded = (w: number, y: number, z: number, mat: Mat, hand: Mat): Cube[] => [
  mid(w, y, 4, z, 4, mat), ...pair([w / 2 - 4, y, z - 5], [4, 8, 5], mat), mid(w - 8, y, 4, z + 0.5, 4, hand),
];

function llama(trader: boolean): Rig {
  const body: Cube[] = trader
    ? [mid(12.6, 3, 8.6, -5, 10, ['blue_wool', 'light_blue_wool', 'blue_concrete'], [['left', 0, 4, 10, 1, 'yellow_wool'], ['right', 0, 4, 10, 1, 'yellow_wool'], ['top', 0, 4, 12.6, 2, 'red_wool']])]
    : [];
  return quad({
    leg: [4, 14, 4], body: [12, 10, 18], head: [8, 8, 6], headY: 32, headZ: -3, mat: { body: LLAMA, leg: LLAMA, foot: 'brown_terracotta', head: LLAMA },
    neck: [mid(8, 14, 20, 5, 6, LLAMA)], headDecals: eyes(8, 1, 3, BLACK, WHITE), bodyExtra: body,
    headExtra: [mid(4, 1, 4, -1, 4, 'white_wool', [['front', 1, 0, 2, 1, BLACK], ['front', 1.5, 2, 1, 1, 'brown_wool']]), ...pair([1, 8, -5], [3, 4, 2], LLAMA)],
    tail: { size: [3, 3, 6], rot: -45, mat: LLAMA },
  });
}

function spider(): Rig {
  const hair: Mat = ['black_concrete', 'black_terracotta', 'gray_terracotta', 'black_concrete'];
  const red = 'red_concrete';
  const bones: Bone[] = [
    bone('root', [0, 8, 0], []),
    bone('body', [0, 8, 0], [mid(6, 6, 6, -3, 6, hair), mid(10, 5, 8, -14, 12, hair)], 'root'),
    bone('head', [0, 9, 3], [mid(8, 5, 8, 3, 8, hair, [
      ['front', 1, 3, 2, 2, red], ['front', 5, 3, 2, 2, red], ['front', 0, 2, 1, 1, red], ['front', 7, 2, 1, 1, red], ['front', 3, 1, 0.8, 1, red], ['front', 4.2, 1, 0.8, 1, red],
      ['front', 2, 6, 1, 2, 'gray_concrete'], ['front', 5, 6, 1, 2, 'gray_concrete'],
    ])], 'root'),
  ];
  [40, 14, -14, -40].forEach((yaw, i) => {
    for (const s of [1, -1]) {
      const n = `leg${s > 0 ? 'R' : 'L'}${i}`, z = 2.5 - i * 1.6;
      // Coxa sobe, canela desce até o chão.
      bones.push(bone(n, [s * 2.5, 9, z], [cube([s > 0 ? 2.5 : -11.5, 8, z - 1], [9, 2, 2], hair)], 'root', [0, -yaw * s, s * 28]));
      bones.push(bone(`${n}b`, [s * 11, 9, z], [cube([s > 0 ? 10 : -24, 8, z - 1], [14, 2, 2], hair)], n, [0, 0, s * -88]));
    }
  });
  return free(bones, {
    walk: { legR0: { rot: [0, 14, 8] }, legL1: { rot: [0, 14, -8] }, legR2: { rot: [0, -14, 8] }, legL3: { rot: [0, -14, -8] } },
    attack: { body: { rot: [-22, 0, 0] }, head: { rot: [-22, 0, 0], move: [0, 3, 0] }, legR0: { rot: [0, 10, 42] }, legL0: { rot: [0, -10, -42] } },
  });
}

function dragon(): Rig {
  const S: Mat = ['black_concrete', 'obsidian', 'black_wool', 'black_concrete', 'gray_concrete'], G: Mat = ['gray_concrete', 'gray_wool'], M: Mat = ['black_wool', 'gray_terracotta', 'black_terracotta'];
  const bones: Bone[] = [
    bone('root', [0, 0, 0], []),
    bone('body', [0, 36, 0], [mid(24, 24, 24, -32, 64, S), ...[-26, -6, 14].map((z) => mid(2, 47, 7, z, 12, G))], 'root'),
  ];
  let parent = 'body';
  for (let i = 0; i < 5; i++) {
    const z = 30 + i * 10;
    bones.push(bone(`neck${i}`, [0, 38, z], [mid(10, 33, 10, z - 1, 12, S), mid(2, 42, 5, z + 2, 6, G)], parent, [i < 3 ? -16 : 14, 0, 0]));
    parent = `neck${i}`;
  }
  bones.push(bone('head', [0, 38, 80], [
    mid(16, 30, 16, 78, 16, S, [['front', 1, 4, 4, 3, 'magenta_concrete'], ['front', 11, 4, 4, 3, 'magenta_concrete'], ['left', 9, 4, 5, 3, 'magenta_concrete'], ['right', 2, 4, 5, 3, 'magenta_concrete']]),
    mid(12, 36, 5, 93, 16, S), ...pair([3, 45, 82], [2, 5, 6], G), ...pair([3, 40, 104], [2, 2, 4], G),
  ], parent, [16, 0, 0]));
  bones.push(bone('jaw', [0, 34, 92], [mid(12, 31, 4, 92, 16, S, [['top', 1, 1, 10, 14, 'magenta_terracotta']])], 'head', [12, 0, 0]));
  parent = 'body';
  for (let i = 0; i < 9; i++) {
    const z = -30 - i * 10, w = 10 - i * 0.5;
    bones.push(bone(`tail${i}`, [0, 38, z], [mid(w, 38 - w / 2, w, z - 11, 12, S), mid(2, 42 - i * 0.3, 4, z - 8, 6, G)], parent, [i < 4 ? 9 : -10, i > 2 ? 9 : 0, 0]));
    parent = `tail${i}`;
  }
  for (const s of [1, -1]) {
    const R = s > 0 ? 'R' : 'L', at = (x: number, w: number) => (s > 0 ? x : -x - w);
    bones.push(bone(`wing${R}`, [s * 12, 46, 18], [cube([at(10, 50), 42, 14], [50, 7, 7], S), cube([at(12, 48), 45, -38], [48, 1, 53], M)], 'body', [0, 0, s * 42]));
    bones.push(bone(`wingTip${R}`, [s * 60, 46, 18], [cube([at(58, 50), 43, 15], [50, 4, 4], S), cube([at(58, 48), 45, -38], [48, 1, 54], M)], `wing${R}`, [0, 0, s * -58]));
    bones.push(bone(`arm${R}`, [s * 12, 28, 20], [cube([at(9, 8), 8, 16], [8, 22, 8], S), cube([at(9, 8), 0, 14], [8, 9, 18], S), cube([at(9, 8), 0, 30], [8, 4, 5], G)], 'root'));
    bones.push(bone(`leg${R}`, [s * 12, 30, -20], [cube([at(8, 14), 9, -28], [14, 24, 16], S), cube([at(8, 14), 0, -28], [14, 10, 26], S), cube([at(8, 14), 0, -4], [14, 5, 6], G)], 'root'));
  }
  const flap = (a: number): Pose => ({ wingR: { rot: [0, 0, a] }, wingL: { rot: [0, 0, -a] } });
  return free(bones, {
    walk: merge(flap(-10), { armR: { rot: [-18, 0, 0] }, armL: { rot: [14, 0, 0] }, legR: { rot: [10, 0, 0] }, legL: { rot: [-10, 0, 0] } }),
    attack: merge(flap(12), { jaw: { rot: [22, 0, 0] }, neck0: { rot: [-8, 0, 0] }, head: { rot: [6, 0, 0] } }),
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
def('passive', 'pig', 'Porco', () => quad({
  leg: [4, 6, 4], body: [10, 8, 16], head: [8, 8, 8], headY: 8, headZ: -2, mat: { body: PIG, leg: PIG, foot: 'pink_terracotta', head: PIG },
  headDecals: eyes(8, 0, 3, BLACK, WHITE), headExtra: [mid(4, 1, 3, 0, 1, 'pink_concrete', [['front', 0, 1, 1, 1, 'pink_terracotta'], ['front', 3, 1, 1, 1, 'pink_terracotta']])],
  tail: { size: [1.5, 1.5, 3], rot: 30, mat: 'pink_concrete' },
}));
def('passive', 'cow', 'Vaca', () => quad({
  leg: [4, 12, 4], body: [12, 10, 18], head: [8, 8, 6], headY: 16, headZ: -1, mat: { body: COW, leg: COW, foot: 'black_terracotta', head: COW },
  bodyDecals: [['left', 3, 1, 6, 5, WOOL], ['right', 8, 3, 7, 5, WOOL], ['top', 2, 6, 6, 5, WOOL], ['left', 12, 5, 4, 4, WOOL], ['back', 3, 2, 5, 4, WOOL]],
  headDecals: [['front', 2, 0, 4, 3, WOOL], ...eyes(8, 0, 3, BLACK, WHITE), ['front', 1, 6, 6, 2, 'light_gray_concrete'], ['front', 2, 6, 1, 1, BLACK], ['front', 5, 6, 1, 1, BLACK]],
  headExtra: pair([4, 5, -5], [1, 3, 1], 'light_gray_wool'), bodyExtra: [mid(4, -1, 1, -8, 6, 'pink_wool')],
  tail: { size: [1.5, 1.5, 9], rot: -75, mat: COW, tip: 'white_wool' },
}));
def('passive', 'sheep', 'Ovelha', () => quad({
  leg: [4, 12, 4], body: [12, 10, 18], head: [6, 6, 8], headY: 17, headZ: -2, mat: { body: WOOL, leg: ['pink_terracotta', 'white_terracotta'], head: 'white_terracotta' }, legInset: 0.5,
  bodyExtra: [mid(13, -1, 11.5, -9.5, 19, WOOL)], headDecals: [...eyes(6, 0, 2, BLACK, WHITE), ['front', 2, 4, 2, 1, 'pink_concrete']], headExtra: [mid(7.4, 0, 7, -8.5, 6.5, WOOL)],
}));
def('passive', 'chicken', 'Galinha', () => {
  const r = biped({
    leg: [1.4, 5, 1.4], legX: 1.7, body: [6, 6, 8], arm: [1, 4, 6], head: [4, 6, 3], headZ: 5, mat: { leg: 'orange_concrete', body: WOOL, arm: ['white_wool', 'light_gray_wool'], head: 'white_wool' },
    headDecals: [['front', 0, 1, 1, 1, BLACK], ['front', 3, 1, 1, 1, BLACK]],
    headExtra: [mid(4, 2, 2, 6.5, 2, 'orange_concrete'), mid(2, 0, 2, 6.5, 1, 'red_concrete')], bodyExtra: [mid(4, 3, 4, -6, 3, WOOL)],
  });
  for (const b of r.model.bones) if (b.name === 'head') for (const c of b.cubes) c.from = [c.from[0], c.from[1] - 2, c.from[2]];
  for (const s of [1, -1]) r.model.bones.push(bone(`foot${s}`, [s * 1.7, 0, 0], [cube([s * 1.7 - 1.5, 0, -1], [3, 0.7, 4], 'orange_concrete')], s > 0 ? 'shinR' : 'shinL'));
  return { ...r, poses: { ...r.poses, sit: { legR: { rot: [-90, 0, 0] }, legL: { rot: [-90, 0, 0] } }, attack: { armR: { rot: [0, 0, 70] }, armL: { rot: [0, 0, -70] }, torso: { rot: [10, 0, 0] } } } };
});
function villager(robe: Mat, extra: Partial<Biped> = {}, arms = true): Rig {
  const r = biped({
    leg: [4, 12, 4], legX: 2, body: [8, 12, 6], arm: [arms ? 0.5 : 4, 12, 4], head: [8, 10, 8], mat: { leg: robe, foot: 'gray_terracotta', body: robe, arm: robe, head: SKIN },
    headDecals: [['front', 1, 3, 6, 1, 'dark_oak_planks'], ...eyes(8, 1, 4, WHITE, 'green_concrete')], headExtra: [mid(2, -1, 4, 4, 2, 'granite')],
    bodyExtra: [mid(8.6, -6, 18, -3.3, 6.6, robe, [['front', 3.6, 0, 1.4, 18, 'brown_terracotta']]), ...(arms ? folded(16, 6, 1, robe, SKIN) : [])], ...extra,
  });
  if (arms) {
    // Braços cruzados fazem parte do tronco; os membros soltos são removidos.
    r.model.bones = r.model.bones.filter((b) => !/^(arm|fore)[LR]$/.test(b.name));
  }
  return r;
}
def('passive', 'villager', 'Aldeão', () => villager(['brown_wool', 'brown_concrete', 'spruce_planks']));
def('passive', 'cat', 'Gato', () => quad({
  leg: [2, 6, 2], body: [5, 6, 14], head: [5, 4, 5], headY: 9, headZ: -1, mat: { body: FOX, leg: FOX, foot: 'white_wool', head: FOX }, legInset: 0.2,
  bodyDecals: [['top', 0, 2, 5, 1, 'orange_terracotta'], ['top', 0, 5, 5, 1, 'orange_terracotta'], ['top', 0, 8, 5, 1, 'orange_terracotta'], ['left', 3, 0, 1, 4, 'orange_terracotta'], ['right', 6, 0, 1, 4, 'orange_terracotta']],
  headDecals: [['front', 0.5, 1, 1, 1, 'lime_concrete'], ['front', 3.5, 1, 1, 1, 'lime_concrete']],
  headExtra: [mid(3, 0, 2, -0.5, 1.5, 'white_wool', [['front', 1, 0, 1, 1, 'pink_concrete']]), ...pair([0.8, 4, -4], [1.4, 1.4, 1.4], 'orange_terracotta')],
  tail: { size: [1.5, 1.5, 13], rot: 38, mat: FOX, tip: 'white_wool' },
}));
def('passive', 'horse', 'Cavalo', () => quad({
  leg: [4, 13, 4], body: [10, 10, 22], head: [6, 6, 12], headY: 30, headZ: -4, mat: { body: COW, leg: COW, foot: 'black_terracotta', head: COW },
  neck: [mid(5, 17, 17, 5, 7, COW), mid(2, 18, 20, 3, 3, 'black_wool')], headDecals: [['left', 4, 1, 2, 1.4, BLACK], ['right', 6, 1, 2, 1.4, BLACK], ['front', 1, 3, 1, 1, BLACK], ['front', 4, 3, 1, 1, BLACK], ['top', 2, 3, 2, 8, 'white_wool']],
  headExtra: [mid(5, 0, 5, 0, 1, 'brown_terracotta'), ...pair([0.7, 6, -11], [2, 3, 1.4], COW)], tail: { size: [3, 3, 14], rot: -68, mat: 'black_wool' },
}));
def('passive', 'axolotl', 'Axolote', () => quad({
  leg: [2, 3, 2], body: [8, 4, 10], head: [8, 5, 5], headY: 2.5, headZ: 0, mat: { body: PIG, leg: 'pink_wool', head: PIG },
  headDecals: [['front', 0.5, 2, 1, 1, BLACK], ['front', 6.5, 2, 1, 1, BLACK], ['front', 2, 4, 4, 0.6, 'pink_terracotta']], bodyExtra: [mid(1, 4, 1.5, -5, 9, 'magenta_concrete')],
  headExtra: [mid(8, 5, 3, -4, 1, 'magenta_concrete'), ...pair([4, 0, -4], [3, 6, 1], 'magenta_concrete')], tail: { size: [1.4, 5, 10], rot: 0, mat: ['pink_concrete', 'magenta_concrete'], y: 5 },
}));
def('passive', 'fox', 'Raposa', () => quad({
  leg: [2, 6, 2], body: [6, 6, 11], head: [8, 6, 6], headY: 7, headZ: -1, mat: { body: FOX, leg: 'black_terracotta', head: FOX },
  bodyDecals: [['bottom', 1, 0, 4, 11, 'white_wool']], headDecals: [...eyes(8, 0, 2, WHITE, BLACK), ['front', 0, 4, 8, 2, 'white_wool']],
  headExtra: [mid(4, 0, 2, 0, 3, 'white_wool', [['front', 1.5, 0, 1, 1, BLACK]]), ...pair([2, 6, -5], [2, 2, 1], 'black_terracotta')], tail: { size: [4, 5, 9], rot: -12, mat: FOX, tip: 'white_wool', y: 9 },
}));
def('passive', 'turtle', 'Tartaruga', () => {
  const skin: Mat = ['lime_terracotta', 'green_concrete', 'lime_concrete'], shell: Mat = ['green_concrete', 'green_terracotta', 'moss_block'];
  return free([
    bone('root', [0, 3, 0], []),
    bone('body', [0, 3, -8], [mid(17, 2.5, 3, -10, 20, 'sandstone'), mid(19, 4, 5, -10, 20, shell, [['top', 9, 1, 1, 18, 'lime_terracotta'], ['top', 1, 6, 17, 1, 'lime_terracotta'], ['top', 1, 13, 17, 1, 'lime_terracotta']]), mid(13, 8, 2, -7, 14, shell)], 'root'),
    bone('head', [0, 5, 9], [mid(6, 3, 5, 9, 7, skin, [['front', 0, 1, 1, 2, WHITE], ['front', 5, 1, 1, 2, WHITE], ['left', 5, 1, 1.4, 1.6, BLACK], ['right', 0.6, 1, 1.4, 1.6, BLACK]])], 'root'),
    bone('legFR', [7, 3.5, 6], [cube([7, 2.4, 4], [13, 1.2, 5], skin)], 'root', [0, 20, -9]), bone('legFL', [-7, 3.5, 6], [cube([-20, 2.4, 4], [13, 1.2, 5], skin)], 'root', [0, -20, 9]),
    bone('legBR', [5, 3, -9], [cube([3, 2.2, -17], [4, 1.2, 9], skin)], 'root', [-10, 0, 0]), bone('legBL', [-5, 3, -9], [cube([-7, 2.2, -17], [4, 1.2, 9], skin)], 'root', [-10, 0, 0]),
  ], { walk: { legFR: { rot: [0, 35, 0] }, legFL: { rot: [0, 25, 0] }, head: { rot: [-14, 0, 0] } } });
});
def('passive', 'bee', 'Abelha', () => {
  const Y: Mat = ['yellow_concrete', 'yellow_wool'], K = 'brown_terracotta';
  return free([
    bone('root', [0, 6, 0], []),
    bone('body', [0, 6, 0], [mid(7, 2, 7, -5, 10, Y, [...(['left', 'right', 'top'] as const).flatMap((f): Decal[] => (f === 'top' ? [['top', 0, 1, 7, 2, K], ['top', 0, 4.5, 7, 2, K]] : f === 'left' ? [['left', 1, 0, 2, 7, K], ['left', 4.5, 0, 2, 7, K]] : [['right', 7, 0, 2, 7, K], ['right', 3.5, 0, 2, 7, K]])),
      ['front', 0, 2, 2, 3, BLACK], ['front', 5, 2, 2, 3, BLACK], ['front', 0, 2, 1, 1, 'light_blue_concrete'], ['front', 6, 2, 1, 1, 'light_blue_concrete']]),
      mid(1, 5, 1, -7, 2.4, BLACK), ...pair([1, 8, 4.6], [1, 2, 3], BLACK), ...[-2, 0, 2].map((z) => mid(5, 0, 2.4, z, 0.8, BLACK))], 'root'),
    bone('wingR', [1.5, 9, -1], [cube([1, 8.6, -4], [9, 0.8, 6], 'light_blue_stained_glass')], 'root', [0, 0, 18]), bone('wingL', [-1.5, 9, -1], [cube([-10, 8.6, -4], [9, 0.8, 6], 'light_blue_stained_glass')], 'root', [0, 0, -18]),
  ], { walk: { wingR: { rot: [0, 0, 22] }, wingL: { rot: [0, 0, -22] } }, attack: { root: { rot: [-32, 0, 0] } } });
});
def('passive', 'panda', 'Panda', () => quad({
  leg: [6, 9, 6], body: [19, 13, 26], head: [13, 10, 9], headY: 9, headZ: -1, mat: { body: WOOL, leg: ['black_wool', 'black_concrete'], head: WOOL },
  bodyDecals: [['left', 16, 0, 7, 13, 'black_wool'], ['right', 3, 0, 7, 13, 'black_wool'], ['top', 0, 16, 19, 7, 'black_wool']],
  headDecals: [['front', 1, 4, 3, 3, 'black_wool'], ['front', 9, 4, 3, 3, 'black_wool'], ['front', 2, 5, 1, 1, WHITE], ['front', 10, 5, 1, 1, WHITE]],
  headExtra: [mid(7, 0, 5, 0, 2, 'white_wool', [['front', 2, 1, 3, 1, BLACK]]), ...pair([3.5, 8, -6], [5, 4, 1.4], 'black_wool')], tail: { size: [4, 4, 3], rot: 0, mat: WOOL, y: 18 },
}));
def('passive', 'rabbit', 'Coelho', () => {
  const F: Mat = ['light_gray_terracotta', 'brown_terracotta', 'granite'];
  return free([
    bone('root', [0, 0, 0], []),
    bone('body', [0, 4, -3], [mid(6, 3, 5, -5, 10, F), mid(3, 6, 3, -7, 3, 'white_wool')], 'root', [-20, 0, 0]),
    bone('head', [0, 9, 4], [mid(5, 8, 4.5, 3, 5, F, [['front', 0, 1, 1, 1.4, BLACK], ['front', 4, 1, 1, 1.4, BLACK], ['front', 2, 2.4, 1, 1, 'pink_concrete']]), ...pair([0.4, 12, 4], [2, 5, 1.2], F)], 'root'),
    bone('legFR', [2, 6, 3], [cube([1, 0, 3], [2, 6.5, 2], F)], 'root'), bone('legFL', [-2, 6, 3], [cube([-3, 0, 3], [2, 6.5, 2], F)], 'root'),
    bone('legBR', [2.6, 4, -4], [cube([1.6, 0, -4], [2, 1.4, 7], F), cube([1.6, 1, -5], [2, 4, 5], F)], 'root'), bone('legBL', [-2.6, 4, -4], [cube([-3.6, 0, -4], [2, 1.4, 7], F), cube([-3.6, 1, -5], [2, 4, 5], F)], 'root'),
  ], { walk: { body: { rot: [12, 0, 0] }, legFR: { rot: [-55, 0, 0] }, legFL: { rot: [-55, 0, 0] }, legBR: { rot: [40, 0, 0] }, legBL: { rot: [40, 0, 0] } } });
});
def('passive', 'llama', 'Lhama', () => llama(false));
def('passive', 'frog', 'Sapo', () => {
  const F: Mat = ['orange_terracotta', 'granite', 'orange_terracotta'];
  return free([
    bone('root', [0, 0, 0], []),
    bone('body', [0, 2, -4], [mid(8, 1.4, 3, -5, 9, 'white_terracotta'), mid(8, 4, 3, -5, 9, F), mid(8.2, 3.6, 0.9, -1, 5.2, 'brown_terracotta')], 'root'),
    bone('eyesR', [3, 7, 1], [cube([1.4, 6.6, 0], [3, 2.4, 3], F, [['front', 1, 0.7, 1.4, 1.2, BLACK], ['right', 0.8, 0.7, 1.4, 1.2, BLACK]])], 'body'), bone('eyesL', [-3, 7, 1], [cube([-4.4, 6.6, 0], [3, 2.4, 3], F, [['front', 0.6, 0.7, 1.4, 1.2, BLACK], ['left', 0.8, 0.7, 1.4, 1.2, BLACK]])], 'body'),
    bone('legFR', [4, 3, 2], [cube([3.4, 0, 1], [2, 4, 2], F), cube([3, 0, 1], [4, 0.8, 4], F)], 'root'), bone('legFL', [-4, 3, 2], [cube([-5.4, 0, 1], [2, 4, 2], F), cube([-7, 0, 1], [4, 0.8, 4], F)], 'root'),
    bone('legBR', [4, 3, -3], [cube([3.4, 0, -5], [3, 3.6, 4.6], F), cube([3, 0, -4], [5, 0.8, 5], F)], 'root'), bone('legBL', [-4, 3, -3], [cube([-6.4, 0, -5], [3, 3.6, 4.6], F), cube([-8, 0, -4], [5, 0.8, 5], F)], 'root'),
  ], { attack: { body: { rot: [-20, 0, 0] } }, walk: { body: { rot: [-12, 0, 0] }, legFR: { rot: [-20, 0, 0] }, legBL: { rot: [14, 0, 0] } } });
});
def('passive', 'sniffer', 'Sniffer', () => {
  const R: Mat = ['red_terracotta', 'mangrove_planks', 'red_wool'], T: Mat = ['green_terracotta', 'moss_block', 'green_wool'];
  return quad({
    leg: [7, 10, 8], body: [25, 24, 40], head: [13, 18, 11], headY: 11, headZ: -1, mat: { body: R, leg: R, foot: 'yellow_terracotta', head: R }, bodyExtra: [mid(26, 12, 13, -20.5, 41, T)],
    headDecals: [['left', 6, 5, 2, 2, BLACK], ['right', 3, 5, 2, 2, BLACK], ['front', 1, 6, 1.4, 1.4, BLACK], ['front', 10.6, 6, 1.4, 1.4, BLACK]],
    headExtra: [mid(13, 0, 12, 0, 9, 'yellow_terracotta', [['front', 2, 2, 3, 3, 'pink_terracotta'], ['front', 8, 2, 3, 3, 'pink_terracotta']]), mid(13.2, 12, 2, 0, 9, 'pink_concrete'), ...pair([6.5, -1, -10], [1.4, 17, 7], R)],
  });
});
def('passive', 'armadillo', 'Tatu', () => {
  const S: Mat = ['pink_terracotta', 'granite', 'terracotta'], F: Mat = ['white_terracotta', 'light_gray_terracotta'];
  return quad({
    leg: [2, 3.4, 2], body: [8, 8, 12], head: [3, 4, 5], headY: 5, headZ: 0, mat: { body: S, leg: F, head: F }, bodyDecals: [0, 1, 2].flatMap((i): Decal[] => [['left', 2 + i * 4, 0, 0.9, 8, 'brown_terracotta'], ['right', 1 + i * 4, 0, 0.9, 8, 'brown_terracotta'], ['top', 0, 2 + i * 4, 8, 0.9, 'brown_terracotta']]),
    headDecals: [['left', 1.5, 1, 1, 1, BLACK], ['right', 2.5, 1, 1, 1, BLACK], ['front', 1, 1, 1, 1, 'pink_concrete']], headExtra: pair([1.2, 3, -4.6], [1, 3.4, 1.8], S), tail: { size: [1.4, 1.4, 6], rot: -30, mat: S, y: 6 },
  });
});

// Neutros
def('neutral', 'iron_golem', 'Golem de Ferro', (pose) => biped({
  leg: [6, 16, 5], legX: 4.5, body: [18, 17, 11], arm: [4, 30, 6], head: [8, 10, 8], headZ: 2, mat: { leg: GOLEM, body: GOLEM, arm: GOLEM, head: GOLEM },
  bodyDecals: [['front', 0, 12, 4.5, 5, 'light_gray_concrete'], ['front', 13.5, 12, 4.5, 5, 'light_gray_concrete'], ['front', 3, 1, 1, 7, 'moss_block'], ['front', 4, 6, 3, 1, 'moss_block'], ['front', 6, 7, 1, 5, 'moss_block'], ['back', 11, 0, 1, 9, 'moss_block'], ['back', 8, 5, 3, 1, 'moss_block'], ['front', 12, 3, 4, 0.8, 'light_gray_concrete'], ['front', 9, 9, 5, 0.8, 'light_gray_concrete']],
  headDecals: [['front', 1, 3, 6, 1, 'brown_terracotta'], ['front', 1, 4, 2, 1.2, 'red_concrete'], ['front', 5, 4, 2, 1.2, 'red_concrete']], headExtra: [mid(2, -1, 4, 6, 2, 'pink_terracotta')],
  extraBones: pose === 'kneel_flower' ? poppy : undefined,
  poses: {
    kneel_flower: {
      torso: { rot: [8, 0, 0] }, head: { rot: [8, 14, 0] }, shinR: { rot: [90, 0, 0] }, legL: { rot: [-90, 0, 0] }, shinL: { rot: [90, 0, 0] },
      armR: { rot: [-38, 0, 10] }, foreR: { rot: [-60, 0, 0] }, flower: { rot: [90, 0, 0] }, armL: { rot: [-22, 0, 0] }, foreL: { rot: [-30, 0, 0] },
    },
    attack: { legR: { rot: [-18, 0, 0] }, legL: { rot: [16, 0, 0] }, armR: { rot: [-125, 0, 0] }, armL: { rot: [-125, 0, 0] }, foreR: { rot: [-20, 0, 0] }, foreL: { rot: [-20, 0, 0] } },
  },
}));
const WOLF: Mat = ['light_gray_wool', 'white_wool', 'light_gray_concrete'];
def('neutral', 'wolf', 'Lobo', () => quad({
  leg: [2, 8, 2], body: [6, 6, 15], head: [6, 6, 4], headY: 8.5, headZ: -0.5, mat: { body: WOLF, leg: WOLF, head: WOLF }, bodyExtra: [mid(8, -0.5, 7, 0.5, 6.5, WOLF)],
  headDecals: eyes(6, 0, 2, WHITE, BLACK), headExtra: [mid(3, 0, 3, 0, 4, 'white_terracotta', [['front', 1, 0, 1, 1, BLACK]]), ...pair([1, 6, -3], [2, 2, 1], 'gray_wool')], tail: { size: [2, 2, 8], rot: -40, mat: WOLF }, legInset: 0.4,
}));
def('neutral', 'enderman', 'Enderman', (pose) => biped({
  leg: [2, 28, 2], legX: 2, body: [8, 12, 4], arm: [2, 30, 2], head: [8, 8, 8], mat: { leg: NIGHT, body: NIGHT, arm: NIGHT, head: NIGHT },
  headDecals: [['front', 0, 3.6, 3, 1, 'magenta_concrete'], ['front', 5, 3.6, 3, 1, 'magenta_concrete'], ['front', 1, 3.6, 1, 1, 'pink_wool'], ['front', 6, 3.6, 1, 1, 'pink_wool']],
  extraBones: pose === 'hold_block' ? grassBlock : undefined,
  poses: {
    hold_block: { armR: { rot: [-24, 0, 0] }, armL: { rot: [-24, 0, 0] }, foreR: { rot: [-46, 0, 0] }, foreL: { rot: [-46, 0, 0] }, block: { rot: [70, 0, 0] } },
    attack: { head: { move: [0, 3, 0] }, armR: { rot: [-85, 0, 0] }, armL: { rot: [-60, 0, 0] }, legR: { rot: [-15, 0, 0] }, legL: { rot: [15, 0, 0] } },
  },
  bodyExtra: [mid(6, 0, 15, -1.5, 3, NIGHT)],
}));
function piglin(brute: boolean): Rig {
  const top: Mat = brute ? ['black_terracotta', 'gray_terracotta'] : ['brown_terracotta', 'brown_wool'];
  return biped({
    leg: [4, 12, 4], legX: 2, body: [8, 12, 4], arm: [4, 12, 4], head: [10, 8, 8], mat: { leg: top, foot: PIG, body: top, arm: brute ? ['pink_terracotta', 'pink_concrete'] : ['pink_wool', 'pink_concrete'], head: PIG },
    bodyDecals: [['front', 0, 9, 8, 1.4, 'gold_block'], ['back', 0, 9, 8, 1.4, 'gold_block'], ...(brute ? [['front', 1, 1, 2, 7, 'gold_block'] as Decal] : [])],
    headDecals: eyes(10, 1, 3, WHITE, BLACK), headExtra: [mid(4, 0, 4, 4, 1, 'pink_concrete', [['front', 0.6, 2, 0.8, 1, BLACK], ['front', 2.6, 2, 0.8, 1, BLACK]]), ...pair([2, 0, 4], [1, 2, 1], 'bone_block'), ...pair([5, 1.5, -2], [1.4, 5, 4], 'pink_terracotta')],
    extraBones: ({ hand }) => brute
      ? [bone('axe', [6, hand + 1, 0], [cube([5.3, hand + 0.5, -4], [1.4, 1.4, 15], 'spruce_planks'), cube([5.3, hand - 1, 7], [1.4, 6, 4], 'gold_block')], 'foreR')]
      : [bone('sword', [6, hand + 1, 0], [cube([5.3, hand + 0.5, 0], [1.4, 1.4, 14], 'gold_block'), cube([5.3, hand - 1, 3], [1.4, 4.4, 1.2], 'gold_block')], 'foreR')],
  });
}
def('neutral', 'piglin', 'Piglin', () => piglin(false));
def('neutral', 'polar_bear', 'Urso Polar', () => quad({
  leg: [5, 10, 7], body: [14, 13, 25], head: [7, 7, 7], headY: 12, headZ: 0, mat: { body: WOOL, leg: WOOL, head: WOOL }, headDecals: [['front', 1, 2, 1, 1, BLACK], ['front', 5, 2, 1, 1, BLACK]],
  headExtra: [mid(5, 0, 3, 0, 3, 'white_wool', [['front', 1.5, 0, 2, 1, BLACK]]), ...pair([2.5, 6, -5], [2, 2, 1], 'white_wool')], tail: { size: [3, 3, 2], rot: 0, mat: WOOL, y: 19 },
}));
def('neutral', 'dolphin', 'Golfinho', () => {
  const B: Mat = ['light_gray_wool', 'cyan_terracotta', 'light_gray_concrete'];
  return free([
    bone('root', [0, 6, 0], []),
    bone('body', [0, 6, 0], [mid(8, 2, 7, -7, 13, B, [['bottom', 1, 0, 6, 13, 'white_wool']]), cube([-0.6, 8.5, -4], [1.2, 5, 4], B)], 'root', [-10, 0, 0]),
    bone('head', [0, 6, 6], [mid(8, 2, 7, 5, 6, B, [['left', 4, 3, 1, 1, BLACK], ['right', 1, 3, 1, 1, BLACK], ['front', 0.4, 3, 1, 1, BLACK], ['front', 6.6, 3, 1, 1, BLACK]]), mid(2, 2, 2, 10, 5, 'white_wool')], 'body', [10, 0, 0]),
    bone('finR', [4, 4, 2], [cube([3.4, 3, 0], [6, 1.2, 4], B)], 'body', [0, 25, -30]), bone('finL', [-4, 4, 2], [cube([-9.4, 3, 0], [6, 1.2, 4], B)], 'body', [0, -25, 30]),
    bone('tail', [0, 5.5, -7], [mid(4, 3, 5, -17, 11, B), mid(10, 5, 1.2, -21, 5, B)], 'body', [-12, 0, 0]),
  ], { attack: { root: { rot: [-48, 0, 0] } }, walk: { body: { rot: [14, 0, 0] }, tail: { rot: [-22, 0, 0] } } });
});
def('neutral', 'spider', 'Aranha', spider);
def('neutral', 'snow_golem', 'Golem de Neve', () => {
  const S: Mat = ['snow_block', 'snow_block', 'white_wool'], arm = (s: number): Bone => bone(s > 0 ? 'armR' : 'armL', [s * 4, 20, 0], [cube([s > 0 ? 3 : -15, 19, -1], [12, 2, 2], 'spruce_planks'), cube([s > 0 ? 11 : -13, 20, -1], [2, 4, 2], 'spruce_planks')], 'torso', [0, 0, s * 24]);
  return free([
    bone('root', [0, 0, 0], [mid(12, 0, 12, -6, 12, S)]), bone('torso', [0, 11, 0], [mid(10, 11, 11, -5, 10, S, [['front', 4.5, 2, 1, 1, BLACK], ['front', 4.5, 5, 1, 1, BLACK], ['front', 4.5, 8, 1, 1, BLACK]])], 'root'),
    bone('head', [0, 21, 0], [mid(8.6, 21, 8.6, -4.3, 8.6, ['orange_concrete', 'orange_terracotta', 'orange_wool'], [['front', 1, 2, 2, 2, BLACK], ['front', 5.6, 2, 2, 2, BLACK], ['front', 1.6, 5.5, 5.4, 1, BLACK], ['front', 3, 6.3, 1, 1, BLACK], ['front', 5, 6.3, 1, 1, BLACK]]), mid(2, 29, 2, -1, 2, 'moss_block')], 'torso'),
    arm(1), arm(-1),
  ], { attack: { armR: { rot: [0, -60, 20] }, torso: { rot: [6, 0, 0] } }, walk: { torso: { rot: [4, 14, 0] }, head: { rot: [0, -14, 0] } } });
});
def('neutral', 'trader_llama', 'Lhama Comerciante', () => llama(true));

// Hostis
def('hostile', 'creeper', 'Creeper', () => quadCreeper());
function quadCreeper(): Rig {
  const leg = (n: string, x: number, z: number): Bone => bone(n, [x, 5, Math.sign(z) * 2], [cube([x - 2, 0, z - 2], [4, 6.6, 4], CREEPER), cube([x - 2, 0, z - 2], [4, 1.2, 4], ['green_concrete', 'gray_concrete'])], 'root');
  return free([
    bone('root', [0, 0, 0], []), bone('torso', [0, 6, 0], [mid(8, 6, 12, -2, 4, CREEPER)], 'root'),
    bone('head', [0, 18, 0], [mid(8, 18, 8, -4, 8, CREEPER, [['front', 1, 2, 2, 2, BLACK], ['front', 5, 2, 2, 2, BLACK], ['front', 3, 4, 2, 3, BLACK], ['front', 2, 5, 1, 3, BLACK], ['front', 5, 5, 1, 3, BLACK]])], 'torso'),
    leg('legFR', 2, 3.6), leg('legFL', -2, 3.6), leg('legBR', 2, -3.6), leg('legBL', -2, -3.6),
  ], {
    walk: { legFR: { rot: [-24, 0, 0] }, legBL: { rot: [-24, 0, 0] }, legFL: { rot: [20, 0, 0] }, legBR: { rot: [20, 0, 0] } },
    sit: { legFR: { rot: [-80, 0, 0] }, legFL: { rot: [-80, 0, 0] }, legBR: { rot: [80, 0, 0] }, legBL: { rot: [80, 0, 0] } },
    attack: { torso: { rot: [14, 0, 0] }, head: { rot: [-20, 0, 0] }, legFR: { rot: [-22, 0, 0] }, legBR: { rot: [18, 0, 0] } },
  });
}
def('hostile', 'zombie', 'Zumbi', () => biped({
  leg: [4, 12, 4], body: [8, 12, 4], arm: [4, 12, 4], head: [8, 8, 8], mat: { leg: ['blue_terracotta', 'blue_wool', 'purple_terracotta'], foot: 'gray_concrete', body: ['cyan_wool', 'cyan_concrete'], arm: ZOMBIE, head: ZOMBIE },
  headDecals: [['front', 1, 4, 2, 1, BLACK], ['front', 5, 4, 2, 1, BLACK], ['front', 3, 5, 2, 1, 'green_terracotta'], ['front', 2, 6.4, 4, 0.9, 'green_terracotta']],
  poses: { stand: { armR: { rot: [-88, 0, 0] }, armL: { rot: [-88, 0, 0] } }, walk: { armR: { rot: [-88, 0, 0] }, armL: { rot: [-82, 0, 0] }, legR: { rot: [-28, 0, 0] }, legL: { rot: [24, 0, 0] } } },
}));
def('hostile', 'skeleton', 'Esqueleto', () => biped({
  leg: [2, 12, 2], legX: 2, body: [8, 12, 4], arm: [2, 12, 2], head: [8, 8, 8], mat: { leg: BONE, body: BONE, arm: BONE, head: BONE },
  bodyDecals: [2, 5, 8].flatMap((y): Decal[] => [['front', 0.5, y, 3, 1.2, 'gray_concrete'], ['front', 4.5, y, 3, 1.2, 'gray_concrete'], ['back', 0.5, y, 3, 1.2, 'gray_concrete'], ['back', 4.5, y, 3, 1.2, 'gray_concrete']]),
  headDecals: [['front', 1, 4, 2, 1.4, BLACK], ['front', 5, 4, 2, 1.4, BLACK], ['front', 3.5, 5.2, 1, 1, 'gray_concrete'], ['front', 1, 6.6, 6, 0.8, 'gray_concrete']],
  extraBones: ({ hand }) => [bone('bow', [-5, hand + 1, 0], [-1, 0, 1].map((k) => cube([-5.6, hand + 0.4, k === 0 ? -3 : k > 0 ? 2 : -7], [1.2, 1.4, k === 0 ? 6 : 5], 'spruce_planks')).concat([cube([-5.6, hand + 1.2, -7], [1.2, 3, 1.2], 'spruce_planks'), cube([-5.6, hand + 1.2, 5.8], [1.2, 3, 1.2], 'spruce_planks')]), 'foreL')],
  poses: { attack: { armR: { rot: [-88, 28, 0] }, armL: { rot: [-88, 0, 0] } } },
}));
def('hostile', 'witch', 'Bruxa', () => villager(['purple_terracotta', 'purple_concrete', 'blue_terracotta'], {
  headDecals: [['front', 1, 3, 6, 1, 'dark_oak_planks'], ...eyes(8, 1, 4, WHITE, 'purple_concrete')],
  headExtra: [mid(2, -1, 4, 4, 2, 'granite'), cube([0.4, -0.4, 5.6], [1, 1, 1], 'moss_block'), mid(12, 9, 2, -6, 12, 'black_wool'), mid(8, 11, 4, -4, 8, 'black_wool', [['front', 0, 2.6, 8, 1.4, 'green_concrete'], ['front', 3, 2.4, 2, 1.8, 'gold_block']]), mid(5, 15, 4, -3.5, 5, 'black_wool'), mid(2.4, 19, 3, -3.6, 2.4, 'black_wool')],
}));
def('hostile', 'blaze', 'Blaze', () => {
  const Y: Mat = ['yellow_concrete', 'gold_block', 'orange_concrete', 'honeycomb_block'], bones: Bone[] = [
    bone('root', [0, 0, 0], []), bone('head', [0, 24, 0], [mid(8, 22, 8, -4, 8, Y, [['front', 1, 4, 2, 1, BLACK], ['front', 5, 4, 2, 1, BLACK], ['front', 2, 6, 4, 1, 'orange_terracotta']])], 'root')];
  // Três anéis de varas ligados por um núcleo de "fumaça" para a escultura ficar de pé.
  bones.push(bone('core', [0, 0, 0], [mid(3, 0, 22, -1.5, 3, ['orange_stained_glass', 'gray_stained_glass'])], 'root'));
  [[9, 13, 0], [7, 7, 45], [5, 0, 20]].forEach(([r, y, a], k) => {
    for (let i = 0; i < 4; i++) {
      const t = (a + i * 90) * Math.PI / 180, x = Math.cos(t) * r, z = Math.sin(t) * r;
      bones.push(bone(`rod${k}${i}`, [x, y, z], [cube([x - 1, y, z - 1], [2, 8, 2], Y)], 'root'));
    }
  });
  return free(bones, { attack: { root: { rot: [14, 0, 0] } } });
});
def('hostile', 'ghast', 'Ghast', () => {
  const W: Mat = ['white_wool', 'white_wool', 'white_concrete', 'snow_block'], lens = [9, 12, 10, 13, 8, 12, 9, 13, 11];
  return free([
    bone('root', [0, 0, 0], []), bone('body', [0, 12, 0], [mid(16, 12, 16, -8, 16, W, [['front', 2, 6, 4, 1, 'gray_concrete'], ['front', 10, 6, 4, 1, 'gray_concrete'], ['front', 3, 7, 1, 3, 'light_gray_concrete'], ['front', 12, 7, 1, 3, 'light_gray_concrete'], ['front', 6, 11, 4, 1, 'gray_concrete']])], 'root'),
    ...lens.map((l, i) => { const x = (i % 3 - 1) * 5.4, z = (Math.floor(i / 3) - 1) * 5.4; return bone(`t${i}`, [x, 13, z], [cube([x - 1, 13 - l, z - 1], [2, l, 2], W)], 'body'); }),
  ], { attack: Object.fromEntries(lens.map((_, i) => [`t${i}`, { rot: [22, 0, 0] as Vec3 }])) });
});
def('hostile', 'warden', 'Warden', () => biped({
  leg: [6, 13, 6], legX: 5, body: [18, 21, 11], arm: [8, 28, 8], head: [16, 16, 10], mat: { leg: SCULK, body: SCULK, arm: SCULK, hand: ['sculk', 'cyan_terracotta'], head: SCULK },
  bodyDecals: [['front', 4, 5, 10, 11, 'sculk'], ['front', 5, 6, 2, 9, 'bone_block'], ['front', 11, 6, 2, 9, 'bone_block'], ['front', 7.6, 8, 2.8, 4, 'light_blue_concrete']],
  headDecals: [['front', 3, 10, 10, 3, 'sculk'], ['front', 5, 11, 1.4, 1.4, 'bone_block'], ['front', 9.6, 11, 1.4, 1.4, 'bone_block']], headExtra: pair([7, 6, -1], [10, 13, 1.6], ['cyan_concrete', 'warped_wart_block', 'light_blue_concrete']),
  poses: { attack: { torso: { rot: [14, 0, 0] }, head: { rot: [-10, 0, 0] }, armR: { rot: [-120, 0, 0] }, armL: { rot: [-60, 0, 0] }, legR: { rot: [-16, 0, 0] }, legL: { rot: [14, 0, 0] } } },
}));
const blob = (skin: Mat, core: Mat, decals: Decal[]): Rig => free([bone('root', [0, 0, 0], []), bone('body', [0, 0, 0], [mid(8, 0, 8, -4, 8, skin, decals), mid(5, 1.5, 5, -2.5, 5, core)], 'root')], { attack: { root: { rot: [-22, 0, 0] } } });
def('hostile', 'slime', 'Slime', () => blob(['lime_concrete', 'lime_wool', 'lime_concrete'], 'green_concrete', [['front', 1, 2, 2, 2, 'green_terracotta'], ['front', 5, 2, 2, 2, 'green_terracotta'], ['front', 4, 5, 1, 1, 'green_terracotta'], ['top', 0, 0, 8, 1, 'lime_wool']]));
def('hostile', 'magma_cube', 'Cubo de Magma', () => {
  const S: Mat = ['nether_bricks', 'black_terracotta', 'red_nether_bricks'];
  return free([bone('root', [0, 0, 0], []), bone('core', [0, 4, 0], [mid(6.4, 0, 8, -3.2, 6.4, ['magma_block', 'orange_concrete'])], 'root'),
    ...[0, 1, 2, 3].map((i) => bone(`s${i}`, [0, i * 2, 0], [mid(8, i * 2, i === 3 ? 2 : 1.5, -4, 8, S, i === 2 ? [['front', 1, 0, 2, 1.5, 'yellow_concrete'], ['front', 5, 0, 2, 1.5, 'yellow_concrete'], ['front', 1.6, 0.6, 1, 1, 'red_concrete'], ['front', 5.6, 0.6, 1, 1, 'red_concrete']] : [])], 'root')),
  ], { attack: { s1: { move: [0, 1, 0] }, s2: { move: [0, 2, 0] }, s3: { move: [0, 3, 0] }, core: { move: [0, 1, 0] } } });
});
def('hostile', 'phantom', 'Phantom', () => {
  const B: Mat = ['blue_terracotta', 'blue_wool', 'blue_concrete', 'gray_concrete'];
  const w = (s: number): Bone[] => { const at = (x: number, l: number) => (s > 0 ? x : -x - l), R = s > 0 ? 'R' : 'L'; return [
    bone(`wing${R}`, [s * 2.5, 9, 0], [cube([at(2, 7), 8, -5], [7, 1.6, 9], B)], 'root', [0, 0, s * 50]), bone(`tip${R}`, [s * 8.5, 9, 0], [cube([at(8, 13), 8.2, -5], [13, 1.2, 9], B)], `wing${R}`, [0, 0, s * -22])]; };
  return free([bone('root', [0, 8, 0], []), bone('body', [0, 8, 0], [mid(5, 7, 3, -7, 11, B), mid(3, 7.4, 2, -12, 6, B), mid(1.6, 7.6, 1.4, -17, 6, B), ...[-4, -1].map((z) => mid(1, 9.6, 1, z, 2, 'bone_block'))], 'root'),
    bone('head', [0, 8, 4], [mid(7, 6.5, 3.4, 3, 5, B, [['front', 0, 0.6, 2, 1.2, 'lime_concrete'], ['front', 5, 0.6, 2, 1.2, 'lime_concrete']])], 'root', [12, 0, 0]), ...w(1), ...w(-1)],
  { walk: { wingR: { rot: [0, 0, -92] }, wingL: { rot: [0, 0, 92] } }, attack: { root: { rot: [38, 0, 0] } } });
});
def('hostile', 'pillager', 'Pillager', () => villager(['gray_terracotta', 'brown_terracotta', 'gray_wool'], {
  mat: { leg: ['gray_concrete', 'gray_wool'], body: ['gray_terracotta', 'brown_terracotta'], arm: ['gray_terracotta', 'gray_wool'], hand: ['light_gray_concrete', 'light_gray_wool'], head: ['light_gray_concrete', 'light_gray_wool'] },
  headDecals: [['front', 1, 3, 6, 1, BLACK], ...eyes(8, 1, 4, WHITE, 'green_terracotta')], headExtra: [mid(2, -1, 4, 4, 2, 'light_gray_concrete')], bodyExtra: [mid(8.6, -4, 16, -3.3, 6.6, ['brown_terracotta', 'gray_terracotta'], [['front', 0, 9, 8.6, 1.4, 'dark_oak_planks']])],
  extraBones: ({ hand }) => [bone('crossbow', [6, hand + 1, 0], [cube([5.2, hand - 6, -0.8], [1.6, 10, 1.6], 'spruce_planks'), cube([0, hand - 5, -0.8], [12, 1.6, 1.6], 'dark_oak_planks')], 'foreR')],
  poses: { stand: { armR: { rot: [-60, 0, 0] }, armL: { rot: [-52, 28, 0] } }, attack: { armR: { rot: [-90, 0, 0] }, armL: { rot: [-86, 32, 0] }, legR: { rot: [-14, 0, 0] }, legL: { rot: [14, 0, 0] } } },
}, false));
def('hostile', 'ravager', 'Ravager', () => {
  const G: Mat = ['gray_wool', 'gray_concrete', 'light_gray_terracotta', 'andesite'];
  return quad({
    leg: [8, 24, 8], body: [14, 17, 32], head: [16, 18, 15], headY: 18, headZ: 5, mat: { body: G, leg: G, foot: 'gray_terracotta', head: G }, neck: [mid(10, 26, 10, 10, 13, G)],
    bodyExtra: [mid(15, 4, 14, -6, 12, ['spruce_planks', 'brown_wool'], [['top', 3, 2, 9, 8, 'red_wool']])], headDecals: [['front', 1, 6, 3, 2, WHITE], ['front', 12, 6, 3, 2, WHITE], ['front', 3, 6.4, 1, 1.4, BLACK], ['front', 12, 6.4, 1, 1.4, BLACK], ['front', 2, 12, 12, 1.2, BLACK]],
    headExtra: [mid(4, 4, 8, 0, 4, G), mid(16.4, -3, 4, -14, 14.4, 'light_gray_concrete'), ...pair([8, 9, -8], [2, 12, 4], 'gray_terracotta')],
  });
});
def('hostile', 'piglin_brute', 'Piglin Bárbaro', () => piglin(true));
def('hostile', 'breeze', 'Breeze', () => {
  const B: Mat = ['light_blue_terracotta', 'purple_terracotta', 'light_blue_wool'], W: Mat = ['light_blue_stained_glass', 'white_stained_glass'], bones: Bone[] = [
    bone('root', [0, 0, 0], []), bone('head', [0, 24, 0], [mid(8, 22, 8, -4, 8, B, [['front', 1, 3, 2, 1, WHITE], ['front', 5, 3, 2, 1, WHITE], ['front', 0, 2, 8, 1, 'purple_concrete'], ['front', 3, 6, 2, 1, 'gray_concrete']]), mid(10, 24, 3, 3, 1.4, 'light_blue_concrete')], 'root')];
  [[4, 0], [6, 4], [9, 8], [12, 12], [8, 16]].forEach(([w, y], i) => bones.push(bone(`wind${i}`, [0, y, 0], [mid(w, y, 4.2, -w / 2, w, W)], 'root', [0, i * 22, 0])));
  bones.push(bone('core', [0, 10, 0], [mid(3, 6, 17, -1.5, 3, 'light_blue_concrete')], 'root'));
  return free(bones, { attack: { root: { rot: [16, 0, 0] } }, walk: { root: { rot: [7, 0, 0] } } });
});
def('hostile', 'creaking', 'Creaking', () => biped({
  leg: [3, 18, 3], legX: 2.4, body: [8, 14, 5], arm: [3, 26, 3], head: [6, 10, 6], mat: { leg: PALE, body: PALE, arm: PALE, hand: ['pale_oak_planks', 'pale_oak_log'], head: PALE },
  bodyDecals: [['front', 2.6, 4, 2.8, 4, 'orange_concrete'], ['front', 3.4, 5, 1.2, 2, 'yellow_concrete']], headDecals: [['front', 1, 3, 1, 1.4, 'orange_concrete'], ['front', 4, 4, 1, 1.4, 'orange_concrete'], ['front', 2, 7, 2, 1, BLACK]],
  headExtra: [cube([-4, 8, -1], [1.6, 7, 1.6], PALE), cube([1.6, 9, -2], [1.6, 6, 1.6], PALE), cube([-6, 12, -1], [3, 1.6, 1.6], PALE)], bodyExtra: [cube([3, 10, -3.6], [5, 5, 4], 'pale_oak_leaves')],
}));

// Chefes
def('boss', 'ender_dragon', 'Ender Dragon', dragon);
def('boss', 'wither', 'Wither', () => {
  const B: Mat = ['black_concrete', 'gray_terracotta', 'black_terracotta', 'gray_concrete'], face = (w: number): Decal[] => { const k = w / 8; return [['front', k, 3 * k, 2 * k, k, WHITE], ['front', 5 * k, 3 * k, 2 * k, k, WHITE], ['front', 2 * k, 5.4 * k, 4 * k, 1.2 * k, WHITE], ['front', 3.6 * k, 5.4 * k, 0.8 * k, 1.2 * k, BLACK]]; };
  return free([
    bone('root', [0, 0, 0], []), bone('body', [0, 24, 0], [mid(20, 24, 3, -1.5, 3, B), mid(3, 12, 13, -1.5, 3, B), ...[20, 17, 14].map((y) => mid(11, y - 0.5, 2, -1, 2, B))], 'root'),
    bone('tail', [0, 13, 0], [mid(3, 4, 10, -1.5, 3, B)], 'body', [35, 0, 0]), bone('head', [0, 27, 0], [mid(8, 27, 8, -4, 8, B, face(8))], 'body'),
    bone('headR', [10, 26, 0], [cube([7, 25, -2], [6, 6, 6], B, face(6))], 'body'), bone('headL', [-10, 26, 0], [cube([-13, 25, -2], [6, 6, 6], B, face(6))], 'body'),
  ], { attack: { body: { rot: [16, 0, 0] }, head: { rot: [-22, 0, 0] }, headR: { rot: [-10, 24, 0] }, headL: { rot: [-10, -24, 0] } }, walk: { body: { rot: [8, 0, 0] }, tail: { rot: [18, 0, 0] } } });
});

const ORDER: PoseId[] = ['stand', 'kneel_flower', 'hold_block', 'sit', 'walk', 'attack'];
export const MOBS: MobInfo[] = D.map(({ id, name, group, build }) => {
  const poses = build('stand').poses;
  return { id, name, group, poses: ORDER.filter((p) => poses[p]) };
});

export interface MobOptions { mob: string; height: number; pose?: PoseId; hollow?: boolean }

export function buildMob({ mob, height, pose = 'stand', hollow = true }: MobOptions): VoxelGrid {
  const d = D.find((m) => m.id === mob);
  if (!d) throw new Error(`Mob desconhecido: ${mob}.`);
  const rig = d.build(pose), p = rig.poses[pose];
  if (!p) throw new Error(`${d.name} não possui a pose "${POSE_NAMES[pose] ?? pose}".`);
  return voxelizeModel(rig.model, { height, pose: p, hollow });
}
