/** Configurações persistidas. O zod valida tanto o arquivo em disco quanto o que chega do painel. */
import { z } from 'zod';

const volume = z.number().min(0).max(1);
/** Só nome simples de arquivo: impede que uma regra aponte para fora de sounds/. */
export const soundFile = z.string().max(120).regex(/^[^/\\]+\.(mp3|wav|ogg)$/i, 'arquivo de som inválido');

export const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('sound'), file: soundFile, volume }),
  z.object({ type: z.literal('alert'), text: z.string().min(1).max(200), durationMs: z.number().int().min(1000).max(30_000) }),
  z.object({ type: z.literal('tts'), text: z.string().min(1).max(200) }),
  /** `event` soma `amount` por evento; `unit` multiplica pela quantidade (curtidas, moedas do presente). */
  z.object({ type: z.literal('goal'), amount: z.number().min(-1e6).max(1e6), per: z.enum(['event', 'unit']) }),
]);

export const triggerSchema = z.discriminatedUnion('type', [
  /** `gift` casa por nome ou ID; vazio = qualquer presente. */
  z.object({ type: z.literal('gift'), gift: z.string().trim().max(80), minDiamonds: z.number().int().min(0) }),
  /** Dispara a cada N curtidas somadas na live. */
  z.object({ type: z.literal('like'), every: z.number().int().min(1) }),
  /** `keyword` vazio = qualquer mensagem. */
  z.object({ type: z.literal('chat'), keyword: z.string().trim().max(80) }),
  z.object({ type: z.literal('follow') }),
  z.object({ type: z.literal('share') }),
  z.object({ type: z.literal('join') }),
]);

export const ruleSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(80),
  enabled: z.boolean(),
  trigger: triggerSchema,
  actions: z.array(actionSchema).min(1).max(8),
  cooldownMs: z.number().int().min(0).max(3_600_000),
});

export const settingsSchema = z.object({
  username: z.string().max(40),
  provider: z.enum(['tiktok', 'simulator']),
  audio: z.object({
    /** Onde os sons tocam. O TTS sempre sai pelo painel (o navegador do OBS não tem vozes confiáveis). */
    output: z.enum(['panel', 'overlay']),
    volume,
  }),
  tts: z.object({
    enabled: z.boolean(),
    readChat: z.boolean(),
    chatTemplate: z.string().min(1).max(120),
    voice: z.string().max(200),
    volume,
    rate: z.number().min(0.5).max(2),
    maxLength: z.number().int().min(20).max(300),
    maxQueue: z.number().int().min(1).max(100),
    userCooldownMs: z.number().int().min(0).max(600_000),
    profanity: z.enum(['off', 'censor', 'skip']),
    blockedWords: z.array(z.string().trim().min(1).max(40)).max(500),
  }),
  soundboard: z.array(z.object({
    key: z.string().max(20),
    file: z.union([soundFile, z.literal('')]),
    label: z.string().max(40),
    volume,
  })).max(24),
  goal: z.object({ title: z.string().max(80), target: z.number().min(1).max(1e9) }),
  rules: z.array(ruleSchema).max(100),
});

export type Action = z.infer<typeof actionSchema>;
export type Trigger = z.infer<typeof triggerSchema>;
export type Rule = z.infer<typeof ruleSchema>;
export type Settings = z.infer<typeof settingsSchema>;
export type ProviderName = Settings['provider'];

export const defaultSettings: Settings = {
  username: '',
  provider: 'tiktok',
  audio: { output: 'panel', volume: 0.8 },
  tts: {
    enabled: true,
    readChat: true,
    chatTemplate: '{user} disse: {comment}',
    voice: '',
    volume: 1,
    rate: 1.1,
    maxLength: 140,
    maxQueue: 20,
    userCooldownMs: 5000,
    profanity: 'skip',
    blockedWords: [
      'porra', 'caralho', 'puta', 'puto', 'merda', 'foder', 'foda-se', 'fodase', 'buceta', 'cu', 'cuzao',
      'viado', 'arrombado', 'pqp', 'vsf', 'vtnc', 'fdp', 'fuck', 'shit', 'bitch', 'nigger', 'nigga',
    ],
  },
  soundboard: ['F1', 'F2', 'F3', 'F4', 'F5', 'F6'].map((key, i) => ({
    key,
    file: ['sino.wav', 'moeda.wav', 'fanfarra.wav', 'erro.wav', 'laser.wav', 'suspense.wav'][i]!,
    label: ['Sino', 'Moeda', 'Fanfarra', 'Erro', 'Laser', 'Suspense'][i]!,
    volume: 1,
  })),
  goal: { title: 'Meta de seguidores', target: 50 },
  rules: [
    {
      id: 'rosa', name: 'Rosa', enabled: true, cooldownMs: 0,
      trigger: { type: 'gift', gift: 'Rose', minDiamonds: 0 },
      actions: [
        { type: 'sound', file: 'moeda.wav', volume: 1 },
        { type: 'alert', text: '{user} enviou {count}x {gift}!', durationMs: 5000 },
      ],
    },
    {
      id: 'presente-grande', name: 'Presente de 100+ moedas', enabled: true, cooldownMs: 0,
      trigger: { type: 'gift', gift: '', minDiamonds: 100 },
      actions: [
        { type: 'sound', file: 'fanfarra.wav', volume: 1 },
        { type: 'alert', text: '{user} enviou {count}x {gift}!', durationMs: 8000 },
        { type: 'tts', text: 'Muito obrigado pelo presente, {user}!' },
      ],
    },
    {
      id: 'seguidor', name: 'Novo seguidor', enabled: true, cooldownMs: 3000,
      trigger: { type: 'follow' },
      actions: [
        { type: 'tts', text: '{user} começou a seguir!' },
        { type: 'goal', amount: 1, per: 'event' },
      ],
    },
    {
      id: 'curtidas', name: 'A cada 500 curtidas', enabled: true, cooldownMs: 0,
      trigger: { type: 'like', every: 500 },
      actions: [
        { type: 'sound', file: 'sino.wav', volume: 0.7 },
        { type: 'alert', text: 'Mais 500 curtidas! Valeu, pessoal!', durationMs: 4000 },
      ],
    },
  ],
};
