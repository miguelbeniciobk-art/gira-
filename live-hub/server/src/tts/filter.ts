/** Limpa o que vai ser lido em voz alta: palavrões, links, repetição e excesso de mensagens. */
import type { Settings } from '../types.js';

type TtsSettings = Settings['tts'];
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's' };

/** "PÚT4!!" -> "puta": sem acento, sem símbolos, números viram letras. */
export function normalizeWord(word: string): string {
  return word.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[013457@$]/g, (c) => LEET[c]!)
    .replace(/[^\p{L}]/gu, '');
}

/** Aceita letras esticadas ("puuuta"), mas exige as duplas da palavra original: "Níger" não casa com insulto. */
function buildMatcher(blockedWords: string[]): (word: string) => boolean {
  const patterns = blockedWords.map(normalizeWord).filter(Boolean)
    .map((word) => word.replace(/(.)\1*/gu, (run, letter: string) => `${letter}{${[...run].length},}`));
  if (patterns.length === 0) return () => false;
  const regex = new RegExp(`^(?:${patterns.join('|')})$`, 'u');
  return (word) => regex.test(normalizeWord(word));
}

/** Troca palavras bloqueadas por `***`. Compara palavras inteiras, para não censurar "computador". */
export function censor(text: string, blockedWords: string[]): { text: string; found: boolean } {
  const isBlocked = buildMatcher(blockedWords);
  let found = false;
  const mask = () => { found = true; return '***'; };
  const result = text
    // Letras soltas: "p u t a", "p.u.t.a"
    .replace(/(?<![\p{L}\p{N}])(?:[\p{L}\p{N}@$][\s._*-]+){2,}[\p{L}\p{N}@$](?![\p{L}\p{N}])/gu,
      (run) => (isBlocked(run) ? mask() : run))
    .replace(/\S+/g, (token) => (isBlocked(token) ? mask() : token));
  return { text: result, found };
}

/** Prepara qualquer texto para fala; `null` = não falar. */
export function prepareSpeech(text: string, settings: TtsSettings): string | null {
  let result = text;
  if (settings.profanity !== 'off') {
    const checked = censor(result, settings.blockedWords);
    if (checked.found && settings.profanity === 'skip') return null;
    result = checked.text.replaceAll('***', ' piii ');
  }
  result = result
    .replace(/(?:https?:\/\/|www\.)\S+/gi, ' link ')
    .replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, ' ')
    .replace(/(.)\1{3,}/gu, '$1$1$1') // "kkkkkkkkkk" -> "kkk"
    .replace(/\s+/g, ' ')
    .trim();
  if (!/[\p{L}\p{N}]/u.test(result)) return null;
  return [...result].slice(0, settings.maxLength).join('');
}

/** Bloqueia quem escreve rápido demais e a mesma mensagem repetida por qualquer pessoa. */
export class SpamGuard {
  private lastByUser = new Map<string, number>();
  private recentTexts = new Map<string, number>();
  private static readonly REPEAT_WINDOW = 30_000;

  allow(userId: string, comment: string, userCooldownMs: number, now = Date.now()): boolean {
    this.prune(now, userCooldownMs);
    const fingerprint = comment.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').replace(/(.)\1+/gu, '$1');
    if (!fingerprint || this.recentTexts.has(fingerprint)) return false;
    if (now - (this.lastByUser.get(userId) ?? -Infinity) < userCooldownMs) return false;
    this.lastByUser.set(userId, now);
    this.recentTexts.set(fingerprint, now);
    return true;
  }

  private prune(now: number, userCooldownMs: number): void {
    for (const [k, at] of this.recentTexts) if (now - at >= SpamGuard.REPEAT_WINDOW) this.recentTexts.delete(k);
    for (const [k, at] of this.lastByUser) if (now - at >= userCooldownMs) this.lastByUser.delete(k);
  }
}
