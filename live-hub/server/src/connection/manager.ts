/** Mantém uma única conexão viva: estados, reconexão com espera crescente e detecção de conexão morta. */
import type { ConnectionState, ConnectionStatus, GiftInfo, ProviderEvent, ProviderName } from '../types.js';
import { ProviderError, type FailureKind, type LiveProvider, type ProviderFactory } from './provider.js';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const STALE_AFTER = 3 * MINUTE;

const STATE_BY_FAILURE: Record<FailureKind, ConnectionState> = {
  offline: 'offline',
  rate_limited: 'rate_limited',
  blocked: 'blocked',
  invalid_user: 'error',
  network: 'reconnecting',
};

/** Espera até a próxima tentativa; `null` = não tentar de novo. */
export function retryDelay(error: ProviderError, attempt: number, random = Math.random): number | null {
  switch (error.kind) {
    case 'invalid_user': return null;
    case 'offline': return MINUTE;
    // Insistir durante um bloqueio só o prolonga.
    case 'rate_limited': return Math.max(error.retryAfterMs, 5 * MINUTE);
    case 'blocked': return 10 * MINUTE;
    case 'network': {
      const ceiling = Math.min(2 * SECOND * 2 ** (attempt - 1), 2 * MINUTE);
      return Math.round(ceiling / 2 + random() * (ceiling / 2));
    }
  }
}

export interface ManagerHandlers {
  onStatus(status: ConnectionStatus): void;
  onEvent(event: ProviderEvent): void;
  onViewers(count: number): void;
  onGiftCatalog(gifts: GiftInfo[]): void;
}

export class ConnectionManager {
  status: ConnectionStatus = { state: 'idle', username: '', message: 'Desconectado.', attempt: 0, nextRetryAt: null };

  /** Muda a cada conectar/desconectar; respostas de uma tentativa antiga são ignoradas. */
  private generation = 0;
  private provider: LiveProvider | null = null;
  private retryTimer?: NodeJS.Timeout;
  private staleTimer?: NodeJS.Timeout;

  constructor(private readonly create: ProviderFactory, private readonly handlers: ManagerHandlers) {}

  connect(username: string, providerName: ProviderName): void {
    this.teardown();
    this.setStatus({ state: 'connecting', username, message: `Conectando a @${username}…`, attempt: 0, nextRetryAt: null });
    void this.attempt(providerName, 1);
  }

  disconnect(): void {
    this.teardown();
    this.setStatus({ state: 'idle', message: 'Desconectado.', attempt: 0, nextRetryAt: null });
  }

  private async attempt(providerName: ProviderName, attempt: number): Promise<void> {
    const generation = this.generation;
    const isCurrent = () => generation === this.generation;
    const provider = this.create(providerName);
    this.provider = provider;

    const fail = (error: ProviderError) => {
      if (!isCurrent()) return;
      // `attempt` volta a 1 quando a conexão chegou a ser estabelecida.
      const failures = this.status.state === 'connected' ? 1 : attempt;
      this.teardown();
      const delay = retryDelay(error, failures);
      this.setStatus({
        state: STATE_BY_FAILURE[error.kind],
        message: error.message,
        attempt: failures,
        nextRetryAt: delay === null ? null : Date.now() + delay,
      });
      if (delay !== null) this.retryTimer = setTimeout(() => void this.attempt(providerName, failures + 1), delay);
    };
    const touch = () => {
      clearTimeout(this.staleTimer);
      this.staleTimer = setTimeout(() => fail(new ProviderError('network', 'A live parou de enviar dados.')), STALE_AFTER);
    };

    try {
      await provider.connect(this.status.username, {
        onEvent: (event) => { if (isCurrent()) this.handlers.onEvent(event); },
        onViewers: (count) => { if (isCurrent()) this.handlers.onViewers(count); },
        onGiftCatalog: (gifts) => { if (isCurrent()) this.handlers.onGiftCatalog(gifts); },
        onActivity: () => { if (isCurrent()) touch(); },
        onClosed: fail,
      });
      if (!isCurrent()) return void provider.disconnect().catch(() => {});
      touch();
      this.setStatus({ state: 'connected', message: 'Conectado à live.', attempt: 0, nextRetryAt: null });
    } catch (error) {
      fail(error instanceof ProviderError ? error : new ProviderError('network', String(error)));
    }
  }

  private teardown(): void {
    this.generation++;
    clearTimeout(this.retryTimer);
    clearTimeout(this.staleTimer);
    this.provider?.disconnect().catch(() => {});
    this.provider = null;
  }

  private setStatus(patch: Partial<ConnectionStatus>): void {
    this.status = { ...this.status, ...patch };
    this.handlers.onStatus(this.status);
  }
}
