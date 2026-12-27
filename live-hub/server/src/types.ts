/** Contrato entre provider, backend e frontend. O `web/` importa este arquivo só como tipo. */
import type { Settings } from './schema.js';
export type { Action, ProviderName, Rule, Settings, Trigger } from './schema.js';

export interface LiveUser {
  id: string;
  username: string;
  nickname: string;
  avatar?: string;
}

interface Base {
  id: string;
  ts: number;
  user: LiveUser;
  /** Veio dos botões de teste: executa as regras, mas não conta em meta nem em apoiadores. */
  test?: boolean;
}

export interface GiftEvent extends Base {
  type: 'gift';
  giftId: string;
  giftName: string;
  image?: string;
  count: number;
  /** Total em moedas (valor unitário × quantidade). */
  diamonds: number;
  /** `true` enquanto o combo está aberto. Regras e totais só usam o evento final. */
  streaking: boolean;
}

export type LiveEvent =
  | (Base & { type: 'chat'; comment: string })
  | (Base & { type: 'like'; count: number })
  | (Base & { type: 'follow' })
  | (Base & { type: 'share' })
  | (Base & { type: 'join' })
  | GiftEvent;

/** Presente como o provider entrega: uma mensagem por toque dentro do combo. */
export interface RawGift extends Base {
  type: 'rawGift';
  giftId: string;
  giftName: string;
  image?: string;
  unitDiamonds: number;
  repeatCount: number;
  repeatEnd: boolean;
  /** Presentes que não fazem combo chegam em uma única mensagem. */
  streakable: boolean;
  groupId: string;
}

export type ProviderEvent = Exclude<LiveEvent, GiftEvent> | RawGift;

export type ConnectionState =
  | 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'offline' | 'rate_limited' | 'blocked' | 'error';

export interface ConnectionStatus {
  state: ConnectionState;
  username: string;
  message: string;
  attempt: number;
  /** Horário (epoch ms) da próxima tentativa automática, se houver. */
  nextRetryAt: number | null;
}

export interface Supporter { user: LiveUser; diamonds: number }

export interface Session {
  viewers: number;
  likes: number;
  followers: number;
  shares: number;
  diamonds: number;
  goalCurrent: number;
  top: Supporter[];
}

export interface GiftInfo { id: string; name: string; diamonds: number; image?: string }

export interface SoundCommand { file: string; volume: number; fallbackText?: string }
export interface AlertCommand { id: string; text: string; image?: string; durationMs: number }
export interface TtsCommand { id: string; text: string; priority: 'chat' | 'rule' }

export interface Snapshot {
  status: ConnectionStatus;
  settings: Settings;
  session: Session;
  sounds: string[];
  gifts: GiftInfo[];
  feed: LiveEvent[];
}

export type Ack = (result: { ok: true } | { ok: false; error: string }) => void;
export type TestKind = 'gift' | 'combo' | 'follow' | 'like' | 'chat' | 'share';

export interface ServerToClient {
  snapshot: (data: Snapshot) => void;
  status: (status: ConnectionStatus) => void;
  settings: (settings: Settings) => void;
  session: (session: Session) => void;
  sounds: (files: string[]) => void;
  gifts: (gifts: GiftInfo[]) => void;
  feed: (events: LiveEvent[]) => void;
  sound: (command: SoundCommand) => void;
  stopSounds: () => void;
  alert: (command: AlertCommand) => void;
  tts: (command: TtsCommand) => void;
}

export interface ClientToServer {
  'live:connect': (data: { username: string; provider: Settings['provider'] }, ack: Ack) => void;
  'live:disconnect': () => void;
  'settings:update': (patch: Partial<Settings>, ack: Ack) => void;
  'goal:set': (value: number) => void;
  'session:reset': () => void;
  'sound:play': (command: { file: string; volume: number }) => void;
  'sound:stopAll': () => void;
  'test:event': (kind: TestKind) => void;
}
