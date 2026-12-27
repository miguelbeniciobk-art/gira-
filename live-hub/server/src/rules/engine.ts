/** Motor Gatilho -> Ação. Não toca som nem fala: só decide, e devolve as ações já resolvidas. */
import type { Action, LiveEvent, Rule, Trigger } from '../types.js';

export interface FiredAction { action: Action; event: LiveEvent; units: number }

export class RuleEngine {
  private lastFired = new Map<string, number>();
  private pendingLikes = new Map<string, number>();

  evaluate(event: LiveEvent, rules: Rule[], now = Date.now()): FiredAction[] {
    // Combo ainda aberto: a regra roda uma vez só, no fechamento.
    if (event.type === 'gift' && event.streaking) return [];

    return rules.flatMap((rule) => {
      if (!rule.enabled) return [];
      const times = this.timesMatched(rule, event);
      if (times === 0) return [];

      const coolingDown = now - (this.lastFired.get(rule.id) ?? -Infinity) < rule.cooldownMs;
      if (!coolingDown) this.lastFired.set(rule.id, now);
      return rule.actions
        // O intervalo limita som/alerta/voz; a meta é contagem e não pode perder eventos.
        .filter((action) => !coolingDown || action.type === 'goal')
        .map((action) => ({ action, event, units: unitsFor(rule.trigger, event, times) }));
    });
  }

  reset(): void {
    this.lastFired.clear();
    this.pendingLikes.clear();
  }

  private timesMatched(rule: Rule, event: LiveEvent): number {
    const { trigger } = rule;
    if (trigger.type !== event.type) return 0;
    if (trigger.type === 'gift' && event.type === 'gift') {
      const wanted = trigger.gift.toLowerCase();
      const matches = !wanted || wanted === event.giftName.toLowerCase() || wanted === event.giftId;
      return matches && event.diamonds >= trigger.minDiamonds ? 1 : 0;
    }
    if (trigger.type === 'chat' && event.type === 'chat') {
      return event.comment.toLowerCase().includes(trigger.keyword.toLowerCase()) ? 1 : 0;
    }
    if (trigger.type === 'like' && event.type === 'like') {
      if (event.test) return 1;
      const total = (this.pendingLikes.get(rule.id) ?? 0) + event.count;
      this.pendingLikes.set(rule.id, total % trigger.every);
      return Math.floor(total / trigger.every);
    }
    return 1;
  }
}

function unitsFor(trigger: Trigger, event: LiveEvent, times: number): number {
  if (trigger.type === 'like') return times * trigger.every;
  return event.type === 'gift' ? event.diamonds : 1;
}

export function renderTemplate(template: string, event: LiveEvent): string {
  const values: Record<string, string> = {
    user: event.user.nickname,
    comment: event.type === 'chat' ? event.comment : '',
    gift: event.type === 'gift' ? event.giftName : '',
    count: 'count' in event ? String(event.count) : '1',
    diamonds: event.type === 'gift' ? String(event.diamonds) : '0',
  };
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => values[name] ?? whole);
}
