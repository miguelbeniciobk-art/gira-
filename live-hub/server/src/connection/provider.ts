/**
 * Fronteira com o TikTok. Nada fora de `connection/` conhece a biblioteca usada: para trocar de
 * provedor, implemente `LiveProvider` e registre a classe em `createProvider`.
 */
import type { GiftInfo, ProviderEvent, ProviderName } from '../types.js';
import { SimulatorProvider } from './simulator.js';
import { TikTokConnectorProvider } from './tiktokConnector.js';

export type FailureKind =
  | 'offline'       // usuário existe, mas não está ao vivo
  | 'rate_limited'  // limite do serviço de assinatura
  | 'blocked'       // captcha, bloqueio de IP ou recurso negado
  | 'invalid_user'  // não adianta tentar de novo
  | 'network';      // qualquer outra falha, considerada temporária

export class ProviderError extends Error {
  constructor(readonly kind: FailureKind, message: string, readonly retryAfterMs = 0) {
    super(message);
  }
}

export interface ProviderHandlers {
  onEvent(event: ProviderEvent): void;
  onViewers(count: number): void;
  onGiftCatalog(gifts: GiftInfo[]): void;
  /** Qualquer tráfego recebido; alimenta a detecção de conexão morta. */
  onActivity(): void;
  /** Chamado quando uma conexão já estabelecida cai. */
  onClosed(reason: ProviderError): void;
}

export interface LiveProvider {
  /** Resolve quando conectado; rejeita com `ProviderError`. */
  connect(username: string, handlers: ProviderHandlers): Promise<void>;
  /** Deve ser seguro chamar em qualquer estado, inclusive durante `connect`. */
  disconnect(): Promise<void>;
}

export type ProviderFactory = (name: ProviderName) => LiveProvider;

export const createProvider: ProviderFactory = (name) =>
  name === 'simulator' ? new SimulatorProvider() : new TikTokConnectorProvider(process.env.EULER_API_KEY);
