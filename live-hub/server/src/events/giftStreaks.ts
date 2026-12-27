/**
 * Durante um combo o TikTok manda uma mensagem por toque (x1, x2, x3…) e uma última com `repeatEnd`.
 * Aqui isso vira UM presente: atualizações com `streaking: true` e um único evento final.
 */
import type { GiftEvent, RawGift } from '../types.js';

/** Fecha o combo se o `repeatEnd` nunca chegar (ex.: queda de conexão). */
const STREAK_TIMEOUT = 10_000;
const REMEMBER_FINISHED = 5 * 60_000;
/** Sem groupId não dá para distinguir um combo novo de um `repeatEnd` repetido; lembra por pouco tempo. */
const REMEMBER_WITHOUT_GROUP = 3_000;

interface Streak { event: GiftEvent; unitDiamonds: number; alreadyCounted: number; timer: NodeJS.Timeout }

export class GiftStreakTracker {
  private active = new Map<string, Streak>();
  private finished = new Map<string, { count: number; expires: number }>();

  constructor(private readonly emit: (event: GiftEvent) => void) {}

  push(raw: RawGift): void {
    if (!raw.streakable) return this.emit(toEvent(raw, raw.repeatCount, raw.id, false));

    const key = `${raw.user.id}:${raw.giftId}:${raw.groupId}`;
    let streak = this.active.get(key);
    if (!streak) {
      const alreadyCounted = this.finishedCount(key);
      // `repeatEnd` duplicado, ou atrasado depois do fechamento por tempo.
      if (raw.repeatCount <= alreadyCounted) return;
      streak = { event: toEvent(raw, 0, raw.id, true), unitDiamonds: raw.unitDiamonds, alreadyCounted, timer: undefined! };
      this.active.set(key, streak);
    }

    const count = Math.max(streak.event.count, raw.repeatCount - streak.alreadyCounted);
    streak.event = { ...streak.event, count, diamonds: count * streak.unitDiamonds };
    clearTimeout(streak.timer);
    if (raw.repeatEnd) return this.finish(key, streak, raw.groupId);
    streak.timer = setTimeout(() => this.finish(key, streak, raw.groupId), STREAK_TIMEOUT);
    this.emit(streak.event);
  }

  /** Descarta combos abertos e a memória dos fechados (troca de live). */
  reset(): void {
    for (const streak of this.active.values()) clearTimeout(streak.timer);
    this.active.clear();
    this.finished.clear();
  }

  private finish(key: string, streak: Streak, groupId: string): void {
    clearTimeout(streak.timer);
    this.active.delete(key);
    this.finished.set(key, {
      count: streak.alreadyCounted + streak.event.count,
      expires: Date.now() + (groupId ? REMEMBER_FINISHED : REMEMBER_WITHOUT_GROUP),
    });
    this.emit({ ...streak.event, streaking: false });
  }

  private finishedCount(key: string): number {
    const now = Date.now();
    for (const [k, v] of this.finished) if (v.expires <= now) this.finished.delete(k);
    return this.finished.get(key)?.count ?? 0;
  }
}

function toEvent(raw: RawGift, count: number, id: string, streaking: boolean): GiftEvent {
  return {
    type: 'gift', id, ts: raw.ts, user: raw.user, test: raw.test, giftId: raw.giftId, giftName: raw.giftName,
    image: raw.image, count, diamonds: count * raw.unitDiamonds, streaking,
  };
}
