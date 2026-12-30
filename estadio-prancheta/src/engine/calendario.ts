import { rngDe } from './rng';
import { CLUBES_POR_LIGA as N, RODADAS, type Divisao, type EstadoJogo, type Momento } from './tipos';

/**
 * Turno e returno pelo método do círculo. Nada é guardado: a rodada é recalculada
 * a partir da ordem sorteada (seed + temporada + liga).
 */
export function confrontos(ordem: readonly string[], rodada: number): [string, string][] {
  const m = N - 1;
  const returno = rodada > m;
  const r = (rodada - 1) % m;
  const jogos: [string, string][] = [];
  for (let i = 0; i < N / 2; i++) {
    const a = ordem[(r + i) % m];
    const b = i === 0 ? ordem[m] : ordem[(r - i + m) % m];
    const casaA = i === 0 ? r % 2 === 0 : i % 2 === 1;
    jogos.push(casaA !== returno ? [a, b] : [b, a]);
  }
  return jogos;
}
export const ordemDaLiga = (s: EstadoJogo, liga: string): string[] =>
  rngDe(s.seed, 'calendario', s.temporada, liga).embaralhar([...s.ligas[liga]].sort());
export const jogosDaRodada = (s: EstadoJogo, liga: string, rodada: number) => confrontos(ordemDaLiga(s, liga), rodada);
export const jogoDoClube = (s: EstadoJogo, clubeId: string, rodada: number): [string, string] =>
  jogosDaRodada(s, ligaDe(s, clubeId), rodada).find((j) => j.includes(clubeId))!;

export function ligaDe(s: EstadoJogo, clubeId: string): string {
  const cod = s.clubes[clubeId].pais;
  for (const d of [1, 2, 3]) if (s.ligas[`${cod}-${d}`].includes(clubeId)) return `${cod}-${d}`;
  throw new Error(`Clube sem liga: ${clubeId}`);
}
export const divisaoDe = (s: EstadoJogo, clubeId: string) => Number(ligaDe(s, clubeId).at(-1)) as Divisao;

/** Desempate: pontos, vitórias, saldo, gols pró, id. */
export function classificacao(s: EstadoJogo, liga: string): string[] {
  return [...s.ligas[liga]].sort((x, y) => {
    const a = s.clubes[x].tab;
    const b = s.clubes[y].tab;
    return b.pts - a.pts || b.v - a.v || b.gp - b.gc - (a.gp - a.gc) || b.gp - a.gp || (x < y ? -1 : 1);
  });
}
export const posicaoDe = (s: EstadoJogo, clubeId: string) => classificacao(s, ligaDe(s, clubeId)).indexOf(clubeId) + 1;

export const janelaAberta = (rodada: number) => rodada <= 6 || (rodada >= 19 && rodada <= 23);

export const abs = (m: Momento) => m.temporada * RODADAS + m.rodada;
export const agora = (s: EstadoJogo): Momento => ({ temporada: s.temporada, rodada: s.rodada });
export function daquiA(s: EstadoJogo, rodadas: number): Momento {
  const t = s.rodada - 1 + rodadas;
  return { temporada: s.temporada + Math.floor(t / RODADAS), rodada: (t % RODADAS) + 1 };
}
export const venceu = (s: EstadoJogo, m: Momento) => abs(agora(s)) >= abs(m);
