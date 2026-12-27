/**
 * Fila limitada entre a live e o resto do app. Absorve picos: junta o que é repetitivo, entrega em
 * lotes pequenos e, se encher, descarta primeiro o que menos importa.
 */
import type { LiveEvent } from '../types.js';

const DROP_ORDER: LiveEvent['type'][] = ['join', 'chat', 'share', 'follow', 'like', 'gift'];

export class EventQueue {
  private items: LiveEvent[] = [];
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly deliver: (batch: LiveEvent[]) => void,
    private readonly options = { intervalMs: 150, batchSize: 25, maxSize: 500 },
  ) {}

  push(event: LiveEvent): void {
    if (!this.merge(event)) this.items.push(event);
    if (this.items.length > this.options.maxSize) this.dropOne();
    this.timer ??= setTimeout(() => this.drain(), this.options.intervalMs);
  }

  drain(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    const batch = this.items.splice(0, this.options.batchSize);
    if (this.items.length > 0) this.timer = setTimeout(() => this.drain(), this.options.intervalMs);
    if (batch.length > 0) this.deliver(batch);
  }

  clear(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.items = [];
  }

  /** Curtidas do mesmo usuário somam; atualização de combo substitui a anterior ainda não entregue. */
  private merge(event: LiveEvent): boolean {
    if (event.type !== 'like' && event.type !== 'gift') return false;
    const index = this.items.findIndex((item) => event.type === 'gift'
      ? item.id === event.id
      : item.type === 'like' && item.user.id === event.user.id && item.test === event.test);
    const existing = this.items[index];
    if (!existing) return false;
    this.items[index] = event.type === 'like' && existing.type === 'like'
      ? { ...existing, count: existing.count + event.count }
      : event;
    return true;
  }

  private dropOne(): void {
    for (const type of DROP_ORDER) {
      const index = this.items.findIndex((item) => item.type === type);
      if (index >= 0) return void this.items.splice(index, 1);
    }
  }
}
