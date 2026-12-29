import type { Estado, Mensagem } from './tipos';

const MAX_MENSAGENS = 400;
export function mensagem(e: Estado, tipo: string, titulo: string, texto: string, extra: Partial<Pick<Mensagem, 'jogador' | 'clube' | 'acoes'>> = {}): void {
  e.mensagens.push({ id: e.proximoId++, t: e.temporada, r: e.rodada, tipo, titulo, texto, lida: false, ...extra });
  if (e.mensagens.length > MAX_MENSAGENS) e.mensagens.splice(0, e.mensagens.length - MAX_MENSAGENS);
}
export function noticia(e: Estado, texto: string): void {
  e.noticias.push({ t: e.temporada, r: e.rodada, texto });
  if (e.noticias.length > 120) e.noticias.splice(0, e.noticias.length - 120);
}
/** Evita repetir o mesmo assunto em sequência. */
export const recente = (e: Estado, tipo: string, rodadas: number, jogador?: string): boolean =>
  e.mensagens.some((m) => m.tipo === tipo && (jogador === undefined || m.jogador === jogador) && (e.temporada - m.t) * 38 + e.rodada - m.r < rodadas);
export const nomeClube = (e: Estado, id: number): string => e.identidades[id]?.curto ?? 'sem clube';
export const nomeJogador = (j: { nome: string; sobrenome: string }): string => `${j.nome} ${j.sobrenome}`;
