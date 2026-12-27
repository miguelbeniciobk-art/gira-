/** Live falsa, para testar regras, áudio e overlay sem depender do TikTok. */
import { randomUUID } from 'node:crypto';
import type { GiftInfo, LiveUser, ProviderEvent, RawGift } from '../types.js';
import type { LiveProvider, ProviderHandlers } from './provider.js';

export const SIMULATED_GIFTS: GiftInfo[] = [
  { id: '5655', name: 'Rose', diamonds: 1 },
  { id: '5487', name: 'Finger Heart', diamonds: 5 },
  { id: '5879', name: 'Doughnut', diamonds: 30 },
  { id: '5585', name: 'Confetti', diamonds: 100 },
];
const NAMES = ['Ana', 'Bruno', 'Carla', 'Davi', 'Elisa', 'Felipe', 'Gabi', 'Heitor', 'Iris', 'João'];
const COMMENTS = ['boa noite!', 'que jogada!', 'manda salve', 'cheguei agora', 'kkkkkkk', 'toca aquela música', 'de onde você é?'];

const pick = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)]!;
const base = () => {
  const nickname = pick(NAMES);
  const user: LiveUser = { id: `sim-${nickname}`, username: nickname.toLowerCase(), nickname };
  return { id: randomUUID(), ts: Date.now(), user };
};

/** Mensagens de um combo: uma por toque e uma final com `repeatEnd`, como o TikTok envia. */
export function giftCombo(gift: GiftInfo, count: number): RawGift[] {
  const { user } = base();
  const groupId = randomUUID();
  const at = (repeatCount: number, repeatEnd: boolean): RawGift => ({
    id: randomUUID(), ts: Date.now(), user, type: 'rawGift', giftId: gift.id, giftName: gift.name,
    unitDiamonds: gift.diamonds, repeatCount, repeatEnd, streakable: true, groupId,
  });
  return [...Array.from({ length: count }, (_, i) => at(i + 1, false)), at(count, true)];
}

export function randomEvent(type: 'chat' | 'like' | 'follow' | 'share' | 'join'): ProviderEvent {
  if (type === 'chat') return { ...base(), type, comment: pick(COMMENTS) };
  if (type === 'like') return { ...base(), type, count: 1 + Math.floor(Math.random() * 15) };
  return { ...base(), type };
}

export class SimulatorProvider implements LiveProvider {
  private timers = new Set<NodeJS.Timeout>();

  async connect(_username: string, handlers: ProviderHandlers): Promise<void> {
    handlers.onGiftCatalog(SIMULATED_GIFTS);
    let viewers = 120;
    this.every(700, () => {
      handlers.onActivity();
      const roll = Math.random();
      if (roll < 0.35) handlers.onEvent(randomEvent('like'));
      else if (roll < 0.65) handlers.onEvent(randomEvent('chat'));
      else if (roll < 0.85) handlers.onEvent(randomEvent('join'));
      else if (roll < 0.9) handlers.onEvent(randomEvent('follow'));
      else if (roll < 0.93) handlers.onEvent(randomEvent('share'));
      else giftCombo(pick(SIMULATED_GIFTS), 1 + Math.floor(Math.random() * 8)).forEach((message, i) => {
        const timer = setTimeout(() => { this.timers.delete(timer); handlers.onEvent(message); }, i * 250);
        this.timers.add(timer);
      });
    });
    this.every(3000, () => {
      viewers = Math.max(1, viewers + Math.floor(Math.random() * 21) - 10);
      handlers.onViewers(viewers);
    });
  }

  async disconnect(): Promise<void> {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
  }

  private every(ms: number, run: () => void) {
    this.timers.add(setInterval(run, ms));
  }
}
