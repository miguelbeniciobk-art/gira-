import { randomUUID } from 'node:crypto';
import {
  ControlEvent, InvalidUniqueIdError, PremiumFeatureError, SignatureRateLimitError,
  TikTokLiveConnection, UserOfflineError, WebcastEvent,
} from 'tiktok-live-connector';
import type { GiftInfo, LiveUser } from '../types.js';
import { ProviderError, type LiveProvider, type ProviderHandlers } from './provider.js';

type RawUser = {
  id?: string; displayId?: string; nickname?: string; avatarThumb?: { urlList?: string[] };
} | undefined;

function toUser(user: RawUser): LiveUser {
  const username = user?.displayId || user?.id || 'desconhecido';
  return {
    id: user?.id || username,
    username,
    nickname: user?.nickname || username,
    avatar: user?.avatarThumb?.urlList?.[0],
  };
}

export function classifyError(error: unknown): ProviderError {
  if (error instanceof ProviderError) return error;
  const message = error instanceof Error ? error.message : String(error);
  if (error instanceof UserOfflineError) return new ProviderError('offline', 'O usuário não está ao vivo agora.');
  if (error instanceof InvalidUniqueIdError) return new ProviderError('invalid_user', 'Nome de usuário inválido.');
  if (error instanceof SignatureRateLimitError) {
    return new ProviderError('rate_limited', 'Limite de conexões do serviço de assinatura atingido.', error.retryAfter);
  }
  if (error instanceof PremiumFeatureError) {
    return new ProviderError('blocked', 'O serviço de assinatura recusou a conexão. Configure EULER_API_KEY no .env.');
  }
  if (/captcha|forbidden|\b403\b|blocked/i.test(message)) {
    return new ProviderError('blocked', 'Conexão recusada: captcha, bloqueio de IP ou limite da Euler Stream. Confira também se o @ existe.');
  }
  return new ProviderError('network', message.split('\n')[0]!.slice(0, 200) || 'Falha de conexão.');
}

export class TikTokConnectorProvider implements LiveProvider {
  private connection: TikTokLiveConnection | null = null;

  constructor(private readonly apiKey?: string) {}

  async connect(username: string, handlers: ProviderHandlers): Promise<void> {
    const connection = new TikTokLiveConnection(username, {
      // O lote inicial traz mensagens antigas: a cada reconexão elas disparariam as regras de novo.
      processInitialData: false,
      // Necessário para distinguir "offline" de uma falha de rede.
      fetchRoomInfoOnConnect: true,
      enableExtendedGiftInfo: true,
      ...(this.apiKey ? { apiKey: this.apiKey } : {}),
    });
    this.connection = connection;

    const base = (data: { common?: { msgId?: string }; user?: RawUser }) => ({
      id: data.common?.msgId || randomUUID(),
      ts: Date.now(),
      user: toUser(data.user),
    });

    connection.on(WebcastEvent.CHAT, (d) => handlers.onEvent({ ...base(d), type: 'chat', comment: d.content }));
    connection.on(WebcastEvent.LIKE, (d) => handlers.onEvent({ ...base(d), type: 'like', count: d.count || 1 }));
    connection.on(WebcastEvent.FOLLOW, (d) => handlers.onEvent({ ...base(d), type: 'follow' }));
    connection.on(WebcastEvent.SHARE, (d) => handlers.onEvent({ ...base(d), type: 'share' }));
    connection.on(WebcastEvent.MEMBER, (d) => handlers.onEvent({ ...base(d), type: 'join' }));
    connection.on(WebcastEvent.ROOM_USER, (d) => handlers.onViewers(Number(d.total) || 0));
    connection.on(WebcastEvent.GIFT, (d) => handlers.onEvent({
      ...base(d),
      type: 'rawGift',
      giftId: d.giftId,
      giftName: d.gift?.name || `Presente ${d.giftId}`,
      image: d.gift?.image?.urlList?.[0] ?? d.gift?.icon?.urlList?.[0],
      unitDiamonds: d.gift?.diamondCount ?? 0,
      repeatCount: d.repeatCount || 1,
      repeatEnd: Boolean(d.repeatEnd),
      streakable: d.gift?.type === 1,
      groupId: d.groupId && d.groupId !== '0' ? d.groupId : '',
    }));

    let ended: ProviderError | null = null;
    let established = false;
    connection.on(ControlEvent.WEBSOCKET_DATA, () => handlers.onActivity());
    connection.on(WebcastEvent.STREAM_END, () => { ended = new ProviderError('offline', 'A live foi encerrada.'); });
    connection.on(ControlEvent.DISCONNECTED, () => {
      if (established) handlers.onClosed(ended ?? new ProviderError('network', 'A conexão com a live caiu.'));
    });
    // Falhas de decodificação de uma mensagem isolada não derrubam a conexão.
    connection.on(ControlEvent.ERROR, (e) => {
      if (established) console.warn('[tiktok]', e?.info, e?.exception?.message ?? '');
    });

    try {
      await connection.connect();
    } catch (error) {
      throw classifyError(error);
    }
    established = true;
    handlers.onGiftCatalog(parseCatalog(connection.availableGifts));
  }

  async disconnect(): Promise<void> {
    const connection = this.connection;
    this.connection = null;
    await connection?.disconnect();
  }
}

/** O catálogo vem direto da API do TikTok, sem tipo garantido: aproveita só o que tiver o formato esperado. */
function parseCatalog(raw: unknown): GiftInfo[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((g) => g?.id && g?.name ? [{
    id: String(g.id),
    name: String(g.name),
    diamonds: Number(g.diamond_count ?? g.diamondCount) || 0,
    image: g.image?.url_list?.[0] ?? g.image?.urlList?.[0],
  }] : []);
}
