/** Liga as peças: conexão -> combos -> fila -> totais e regras -> painel e overlay. */
import { randomUUID } from 'node:crypto';
import type { Server } from 'socket.io';
import { ConnectionManager } from './connection/manager.js';
import { createProvider, type ProviderFactory } from './connection/provider.js';
import { giftCombo, randomEvent, SIMULATED_GIFTS } from './connection/simulator.js';
import { GiftStreakTracker } from './events/giftStreaks.js';
import { EventQueue } from './events/queue.js';
import { renderTemplate, RuleEngine, type FiredAction } from './rules/engine.js';
import type { Store } from './store.js';
import { censor, prepareSpeech, SpamGuard } from './tts/filter.js';
import type {
  ClientToServer, GiftInfo, LiveEvent, LiveUser, ProviderEvent, ProviderName, ServerToClient, Session, Snapshot, TestKind,
} from './types.js';

const FEED_HISTORY = 100;
const SEEN_LIMIT = 5000;

export class Hub {
  readonly connection: ConnectionManager;
  private readonly rules = new RuleEngine();
  private readonly spam = new SpamGuard();
  private readonly queue = new EventQueue((batch) => this.process(batch));
  private readonly streaks = new GiftStreakTracker((gift) => this.queue.push(gift));

  private feed: LiveEvent[] = [];
  private gifts = new Map<string, GiftInfo>();
  private seenMessages = new Set<string>();
  private followed = new Set<string>();
  private supporters = new Map<string, { user: LiveUser; diamonds: number }>();
  private counters = { viewers: 0, likes: 0, followers: 0, shares: 0, diamonds: 0 };
  private liveKey = '';

  constructor(
    private readonly io: Server<ClientToServer, ServerToClient>,
    private readonly store: Store,
    private readonly sounds: () => string[],
    providerFactory: ProviderFactory = createProvider,
  ) {
    this.connection = new ConnectionManager(providerFactory, {
      onStatus: (status) => this.io.emit('status', status),
      onEvent: (event) => this.ingest(event),
      onViewers: (count) => { this.counters.viewers = count; this.emitSession(); },
      onGiftCatalog: (gifts) => this.learnGifts(gifts),
    });
  }

  connect(username: string, provider: ProviderName): void {
    this.store.update({ username, provider });
    this.io.emit('settings', this.store.settings);
    // Reconectar à mesma live mantém os totais.
    const key = `${provider}:${username}`;
    if (key !== this.liveKey) {
      this.liveKey = key;
      this.gifts.clear();
      this.resetSession();
    }
    this.connection.connect(username, provider);
  }

  /** Entrada única de eventos, reais ou de teste. */
  ingest(event: ProviderEvent): void {
    if (!event.test) {
      if (this.seenMessages.has(event.id)) return;
      this.seenMessages.add(event.id);
      if (this.seenMessages.size > SEEN_LIMIT) this.seenMessages.delete(this.seenMessages.values().next().value!);
      // Seguir e deixar de seguir em sequência só vale uma vez por live.
      if (event.type === 'follow') {
        if (this.followed.has(event.user.id)) return;
        this.followed.add(event.user.id);
      }
    }
    if (event.type === 'rawGift') this.streaks.push(event);
    else this.queue.push(event);
  }

  test(kind: TestKind): void {
    const events = kind === 'gift' ? giftCombo(SIMULATED_GIFTS[0]!, 1).slice(-1)
      : kind === 'combo' ? giftCombo(SIMULATED_GIFTS[3]!, 5)
      : [randomEvent(kind)];
    for (const event of events) this.ingest({ ...event, test: true });
  }

  resetSession(): void {
    this.streaks.reset();
    this.queue.clear();
    this.rules.reset();
    this.followed.clear();
    this.supporters.clear();
    this.feed = [];
    this.counters = { viewers: 0, likes: 0, followers: 0, shares: 0, diamonds: 0 };
    this.io.emit('snapshot', this.snapshot());
  }

  setGoal(value: number): void {
    this.store.setGoal(value);
    this.emitSession();
  }

  snapshot(): Snapshot {
    return {
      status: this.connection.status,
      settings: this.store.settings,
      session: this.session(),
      sounds: this.sounds(),
      gifts: [...this.gifts.values()],
      feed: this.feed,
    };
  }

  private process(batch: LiveEvent[]): void {
    for (const event of batch) {
      if (event.type === 'gift' && !this.gifts.has(event.giftId) && !event.test) {
        this.learnGifts([{
          id: event.giftId, name: event.giftName, image: event.image,
          diamonds: event.count ? event.diamonds / event.count : 0,
        }]);
      }
      if (!event.test) this.count(event);
      for (const fired of this.rules.evaluate(event, this.store.settings.rules)) this.run(fired);
      if (event.type === 'chat') this.readChat(event);
      this.remember(event);
    }
    this.io.emit('feed', batch);
    this.emitSession();
  }

  private count(event: LiveEvent): void {
    if (event.type === 'like') this.counters.likes += event.count;
    else if (event.type === 'follow') this.counters.followers++;
    else if (event.type === 'share') this.counters.shares++;
    else if (event.type === 'gift' && !event.streaking) {
      this.counters.diamonds += event.diamonds;
      const total = (this.supporters.get(event.user.id)?.diamonds ?? 0) + event.diamonds;
      this.supporters.set(event.user.id, { user: event.user, diamonds: total });
    }
  }

  private run({ action, event, units }: FiredAction): void {
    const { tts } = this.store.settings;
    switch (action.type) {
      case 'sound': {
        // Se o arquivo falhar, o painel fala este texto no lugar.
        const fallback = event.type === 'gift' ? '{user} enviou {gift}' : '{user}';
        this.io.emit('sound', {
          file: action.file, volume: action.volume,
          fallbackText: prepareSpeech(renderTemplate(fallback, event), tts) ?? undefined,
        });
        break;
      }
      case 'alert': {
        const text = renderTemplate(action.text, event);
        this.io.emit('alert', {
          id: randomUUID(),
          text: tts.profanity === 'off' ? text : censor(text, tts.blockedWords).text,
          image: event.type === 'gift' ? event.image : event.user.avatar,
          durationMs: action.durationMs,
        });
        break;
      }
      case 'tts': this.speak(renderTemplate(action.text, event), 'rule'); break;
      case 'goal':
        if (!event.test) this.store.setGoal(this.store.goalCurrent + action.amount * (action.per === 'unit' ? units : 1));
    }
  }

  private readChat(event: LiveEvent & { type: 'chat' }): void {
    const { tts } = this.store.settings;
    if (!tts.enabled || !tts.readChat) return;
    if (!event.test && !this.spam.allow(event.user.id, event.comment, tts.userCooldownMs)) return;
    // Comentário só com emojis: não anunciar "Fulano disse:" sem nada depois.
    if (!prepareSpeech(event.comment, tts)) return;
    this.speak(renderTemplate(tts.chatTemplate, event), 'chat');
  }

  private speak(raw: string, priority: 'chat' | 'rule'): void {
    if (!this.store.settings.tts.enabled) return;
    const text = prepareSpeech(raw, this.store.settings.tts);
    if (text) this.io.emit('tts', { id: randomUUID(), text, priority });
  }

  private remember(event: LiveEvent): void {
    const index = event.type === 'gift' ? this.feed.findIndex((e) => e.id === event.id) : -1;
    if (index >= 0) this.feed[index] = event;
    else this.feed.push(event);
    if (this.feed.length > FEED_HISTORY) this.feed.shift();
  }

  private learnGifts(gifts: GiftInfo[]): void {
    if (gifts.length === 0) return;
    for (const gift of gifts) this.gifts.set(gift.id, gift);
    this.io.emit('gifts', [...this.gifts.values()]);
  }

  private session(): Session {
    const top = [...this.supporters.values()].sort((a, b) => b.diamonds - a.diamonds).slice(0, 5);
    return { ...this.counters, goalCurrent: this.store.goalCurrent, top };
  }

  private emitSession(): void {
    this.io.emit('session', this.session());
  }
}
