import { buildBuilding, BUILDINGS } from './buildings.ts';
import { blockInfo } from './blocks.ts';
import { fullId, type VoxelGrid } from './grid.ts';
import { buildMob, MOBS, type MobOptions, type PoseId } from './mobs.ts';
import { buildShape, compilePlan, housePlan, SHAPES, type BuildPlan, type ShapeId, type ShapeOptions } from './plan.ts';
import { MAX_SIZE, MOB_MAX_HEIGHT, MOB_MIN_HEIGHT, type Category } from './types.ts';

export type GenerateSpec =
  | ({ kind: 'mob' } & MobOptions)
  | { kind: 'building'; id: string; scale?: number }
  | ({ kind: 'shape' } & ShapeOptions)
  | { kind: 'plan'; plan: BuildPlan };

export interface Generated { grid: VoxelGrid; name: string; category: Category }

export function generate(spec: GenerateSpec): Generated {
  switch (spec.kind) {
    case 'mob': {
      const m = MOBS.find((x) => x.id === spec.mob);
      return { grid: buildMob(spec), name: `${m?.name ?? spec.mob} ${spec.height}`, category: 'mob' };
    }
    case 'building': {
      const b = BUILDINGS.find((x) => x.id === spec.id);
      return { grid: buildBuilding(spec.id, spec.scale), name: `${b?.name}${(spec.scale ?? 1) > 1 ? ` ${spec.scale}×` : ''}`, category: b?.category ?? 'custom' };
    }
    case 'shape': return { grid: buildShape(spec), name: `${SHAPES[spec.shape]} de ${blockInfo(fullId(spec.block)).name}`, category: 'custom' };
    case 'plan': return { grid: compilePlan(spec.plan), name: spec.plan.name, category: spec.plan.category === 'mob' ? 'custom' : spec.plan.category };
  }
}

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const MOB_WORDS: Record<string, string> = {
  iron_golem: 'golem', cow: 'vaca|boi|cow', pig: 'porco|pig', sheep: 'ovelha|carneiro', chicken: 'galinha|frango', dolphin: 'golfinho', wolf: 'lobo|cachorro', cat: 'gato|gatinho',
  ender_dragon: 'dragao|dragon', skeleton: 'esqueleto|caveira', zombie: 'zumbi|zombie', witch: 'bruxa', spider: 'aranha', piglin_brute: 'piglin barbaro|brute', trader_llama: 'lhama comerciante|lhama do comerciante',
  polar_bear: 'urso', bee: 'abelha', frog: 'sapo', turtle: 'tartaruga', horse: 'cavalo', fox: 'raposa', rabbit: 'coelho', snow_golem: 'golem de neve|boneco de neve',
};
const BUILDING_WORDS: [string, RegExp][] = [
  ['ravenwick', /ravenwick|casa medieval/], ['cabin', /cabana|chale/], ['watchtower', /torre de vigia|vigia|\btorre\b(?!s)/], ['castle', /castelo|fortaleza/],
  ['mansion', /mansao|casa moderna|piscina/], ['l_house', /em l\b|minimalista/],
];
const SHAPE_WORDS: [ShapeId, RegExp][] = [['sphere', /esfera|\bbola\b/], ['dome', /cupula|domo|iglu/], ['cylinder', /cilindro/], ['cone', /\bcone\b/], ['pyramid', /piramide/], ['torus', /rosca|toro\b|anel/], ['arch', /\barco\b/], ['box', /\bcubo\b(?! de magma)|\bcaixa\b/]];
const MATERIAL_WORDS: [RegExp, string][] = [
  [/obsidiana/, 'obsidian'], [/ouro/, 'gold_block'], [/ferro/, 'iron_block'], [/diamante/, 'diamond_block'], [/esmeralda/, 'emerald_block'], [/cobre/, 'cut_copper'], [/quartzo/, 'smooth_quartz'], [/arenito|areia/, 'smooth_sandstone'],
  [/tijolos? de pedra/, 'stone_bricks'], [/tijolo/, 'bricks'], [/pedregulho/, 'cobblestone'], [/ardosia/, 'deepslate_bricks'], [/pedra/, 'stone_bricks'], [/neve|gelo/, 'snow_block'], [/vidro/, 'glass'], [/cerejeira/, 'cherry_planks'],
  [/pinheiro/, 'spruce_planks'], [/carvalho escuro/, 'dark_oak_planks'], [/madeira|carvalho/, 'oak_planks'], [/branc[oa]/, 'white_concrete'], [/pret[oa]/, 'black_concrete'], [/vermelh[oa]/, 'red_concrete'], [/azul/, 'blue_concrete'], [/verde/, 'green_concrete'], [/amarel[oa]/, 'yellow_concrete'], [/rosa/, 'pink_concrete'], [/rox[oa]/, 'purple_concrete'],
];
const STYLE_WORDS: [string, RegExp][] = [['sakura', /sakura|cerejeira/], ['neon', /neon/], ['ice', /\bgelo\b/], ['copper', /cobre/], ['moss', /musgo/], ['darkwood', /darkwood|sombri[oa]|madeira escura/], ['northern', /nordic[oa]|northern|viking/], ['classic', /classic[oa]?\b/]];

export interface PromptResult { spec: GenerateSpec; style?: string; explanation: string }

/** Interpreta um pedido em português sem usar rede. Sempre devolve algo construível. */
export function interpretPrompt(text: string): PromptResult {
  const t = norm(text), nums = [...t.matchAll(/\d+/g)].map((m) => Number(m[0]));
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, Math.round(v)));
  const dims = /(\d+)\s*(?:x|×|por)\s*(\d+)(?:\s*(?:x|×|por)\s*(\d+))?/.exec(t)?.slice(1).filter(Boolean).map(Number);
  const big = /gigante|enorme|colossal/.test(t) ? 2 : /grande/.test(t) ? 1.5 : /pequen|mini|compact/.test(t) ? 0.6 : 1;
  const style = STYLE_WORDS.find(([, r]) => r.test(t))?.[0];
  const material = MATERIAL_WORDS.find(([r]) => r.test(t))?.[1];

  // O nome mais longo encontrado vence ("golem de neve" antes de "golem").
  let mob: { id: string; len: number } | undefined;
  for (const m of MOBS) for (const w of [norm(m.name), m.id.replace(/_/g, ' '), ...(MOB_WORDS[m.id]?.split('|') ?? [])]) {
    if (new RegExp(`\\b${w}(s|es)?\\b`).test(t) && w.length > (mob?.len ?? 0)) mob = { id: m.id, len: w.length };
  }
  if (mob) {
    const info = MOBS.find((m) => m.id === mob.id)!;
    const want: PoseId = /flor|papoula/.test(t) || (mob.id === 'iron_golem' && /ajoelh/.test(t)) ? 'kneel_flower' : /ajoelh/.test(t) ? 'kneel' : /segurando|carregando|bloco de grama/.test(t) ? 'hold_block' : /sentad/.test(t) ? 'sit' : /corr(e|endo)/.test(t) ? 'run' : /andando|caminhando/.test(t) ? 'walk' : /comemor|festej|celebra/.test(t) ? 'celebrate' : /acen(a|o)/.test(t) ? 'wave' : /danc/.test(t) ? 'dance' : /pul(a|o)|salt/.test(t) ? 'jump' : /atac|furios|brav[oa]|lutando/.test(t) ? 'attack' : 'stand';
    const pose = info.poses.includes(want) ? want : 'stand', height = clamp(nums[0] ?? 32 * big, MOB_MIN_HEIGHT, MOB_MAX_HEIGHT);
    return { spec: { kind: 'mob', mob: mob.id, height, pose }, style, explanation: `${info.name} com ${height} blocos de altura.` };
  }
  const shape = SHAPE_WORDS.find(([, r]) => r.test(t))?.[0];
  if (shape) {
    const s = clamp(nums[0] ?? 21 * big, 3, MAX_SIZE), size = [0, 1, 2].map((i) => clamp(dims?.[i] ?? dims?.[0] ?? s, 1, MAX_SIZE)) as [number, number, number];
    if (!dims && (shape === 'dome' || shape === 'pyramid' || shape === 'arch')) size[1] = Math.ceil(s / 2);
    if (!dims && shape === 'torus') size[1] = Math.max(3, Math.round(s * 0.32));
    if (!dims && shape === 'arch') size[2] = Math.max(1, Math.round(s / 6));
    const block = material ?? 'stone_bricks';
    return { spec: { kind: 'shape', shape, size, block, hollow: /oc[oa]\b/.test(t) }, style: undefined, explanation: `${SHAPES[shape]} ${size.join('×')} em ${blockInfo(fullId(block)).name.toLowerCase()}.` };
  }
  const custom = !!dims || /andar|piso/.test(t) || (!!material && /\bcasa\b/.test(t));
  const known = BUILDING_WORDS.find(([, r]) => r.test(t))?.[0];
  if (known && !(custom && /\bcasa\b/.test(t))) {
    const scale = big === 2 ? 2 : 1;
    return { spec: { kind: 'building', id: known, scale }, style, explanation: `${BUILDINGS.find((b) => b.id === known)!.name}${scale > 1 ? ` ampliado ${scale}×` : ''}.` };
  }
  const flat = /modern|minimalis|plano/.test(t), fl = /(\d+)\s*(?:andar|piso)/.exec(t);
  const floors = fl ? Number(fl[1]) : /dois andar|duplex|sobrado/.test(t) ? 2 : /tres andar/.test(t) ? 3 : 1;
  const plan = housePlan({
    width: dims?.[0] ?? 11 * big, depth: dims?.[1] ?? 13 * big, floors, flat, wall: material ?? (flat ? 'white_concrete' : 'white_terracotta'),
    roof: flat ? 'gray_concrete' : 'dark_oak_planks', frame: flat ? 'gray_concrete' : 'spruce_log',
  });
  return { spec: { kind: 'plan', plan }, style, explanation: `${plan.name}, ${floors === 1 ? '1 andar' : `${floors} andares`}${/casa|sobrado|predio/.test(t) ? '' : ' (não reconheci o pedido; gerei uma casa como ponto de partida)'}.` };
}
