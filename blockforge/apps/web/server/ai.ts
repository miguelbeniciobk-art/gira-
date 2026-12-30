import Anthropic from '@anthropic-ai/sdk';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { BLOCKS, CATEGORIES, compilePlan, PLAN_OPS, type BuildPlan } from '@blockforge/voxel-core';

export function aiAvailable(): boolean {
  return !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN) || existsSync(join(homedir(), '.config', 'anthropic'));
}

const ints = { type: 'array', items: { type: 'integer' } } as const;
const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['name', 'category', 'size', 'steps'],
  properties: {
    name: { type: 'string' }, category: { type: 'string', enum: CATEGORIES.filter((c) => c !== 'mob') }, size: ints,
    steps: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false, required: ['op', 'from', 'to', 'block', 'axis', 'hollow'],
        properties: { op: { type: 'string', enum: [...PLAN_OPS] }, from: ints, to: ints, block: { type: 'string' }, axis: { type: 'string', enum: ['x', 'z'] }, hollow: { type: 'boolean' } },
      },
    },
  },
};

const SYSTEM = `Você projeta construções de Minecraft para o BlockForge Studio. Responda com um plano em JSON que será compilado em blocos.

Coordenadas: x = largura, y = altura (0 = chão), z = profundidade; a fachada principal fica no z máximo. "size" é [x, y, z], cada valor de 1 a 192; prefira de 12 a 60. "from" e "to" são cantos inclusivos [x, y, z] dentro de size. Os passos são aplicados em ordem e os seguintes sobrescrevem os anteriores.

Operações:
- box: caixa maciça. walls: só as quatro paredes. clear: remove blocos.
- gable_roof: telhado de duas águas a partir de from.y; "axis" é o eixo da cumeeira. A altura é metade do vão mais 1, então reserve espaço em size. Use um bloco que tenha escada e laje (tábuas, bricks, stone_bricks, deepslate_tiles...). As empenas ficam abertas: feche-as com box antes do telhado, linha a linha.
- pyramid_roof, sphere, dome, cylinder, cone: ocupam a caixa from-to; "hollow" deixa só a casca.
- battlements: ameias alternadas no contorno, na altura to.y. door: porta de 2 blocos em from.

Faça algo habitável e rico em detalhes: fundação, piso, cantos com troncos, janelas em glass_pane com 2 de altura, porta, telhado com beiral de 1 bloco, iluminação e um pouco de paisagismo. Use de 25 a 150 passos. "axis" e "hollow" são obrigatórios; quando não se aplicam, use "z" e false.

Blocos permitidos (sem o prefixo minecraft:): ${[...BLOCKS.keys()].map((k) => k.slice(10)).join(', ')}`;

export async function generatePlan(prompt: string, client = new Anthropic()): Promise<BuildPlan> {
  const message = await client.beta.messages.stream({
    model: process.env.BLOCKFORGE_AI_MODEL || 'claude-opus-5-6',
    max_tokens: 64000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
    system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: prompt }],
  }).finalMessage();
  if (message.stop_reason === 'refusal') throw new Error('A IA recusou este pedido.');
  if (message.stop_reason !== 'end_turn') throw new Error(`Resposta incompleta da IA (${message.stop_reason}). Tente novamente.`);
  const plan = JSON.parse(message.content.map((b) => (b.type === 'text' ? b.text : '')).join('')) as BuildPlan;
  compilePlan(plan); // Lança erro se o plano não puder ser construído.
  return plan;
}

export function describeAiError(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return 'Credencial da API inválida.';
  if (e instanceof Anthropic.RateLimitError) return 'Limite de uso da API atingido.';
  if (e instanceof Anthropic.APIConnectionError) return 'Sem conexão com a API.';
  if (e instanceof Anthropic.APIError) return `A API respondeu com erro ${e.status ?? ''}.`.replace(' .', '.');
  return e instanceof Error ? e.message : 'Falha desconhecida na IA.';
}
