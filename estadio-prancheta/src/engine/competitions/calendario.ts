import { fluxo } from '../core/rng';
import { RODADAS, type Estado } from '../core/tipos';

/** Confrontos [mandante, visitante] de uma rodada (1–38). Calculado sob demanda; nunca ocupa o save. */
export function jogosDaRodada(seed: number, temporada: number, liga: number, clubes: readonly number[], rodada: number): [number, number][] {
  const n = clubes.length;
  // Ordena antes de sortear: o calendário não depende da ordem interna da liga.
  const ordem = fluxo(seed, temporada, 0, 'calendario', liga).embaralhar(clubes.slice().sort((a, b) => a - b));
  const turno = rodada > RODADAS / 2 ? 1 : 0;
  const r = (rodada - 1) % (n - 1);
  const jogos: [number, number][] = [];
  const fixo = ordem[n - 1]!;
  const giro = (k: number): number => ordem[(((k % (n - 1)) + (n - 1)) % (n - 1))]!;
  // Tabela de Berger: o clube fixo alterna mando; os pares somam a rodada módulo n-1.
  const par = (a: number, b: number): void => { jogos.push(turno ? [b, a] : [a, b]); };
  if (r % 2 === 0) par(giro(r), fixo); else par(fixo, giro(r));
  for (let k = 1; k < n / 2; k++) {
    if (k % 2 === 1) par(giro(r + k), giro(r - k)); else par(giro(r - k), giro(r + k));
  }
  return jogos;
}
export const rodadaDaLiga = (e: Estado, liga: number, rodada = e.rodada): [number, number][] => jogosDaRodada(e.seed, e.temporada, liga, e.ligas[liga]!, rodada);

export const ligaDoClube = (e: Estado, clube: number): number => {
  const base = Math.floor(clube / 60) * 3;
  for (let d = 0; d < 3; d++) if (e.ligas[base + d]!.includes(clube)) return base + d;
  throw new Error(`Clube ${clube} sem liga`);
};
export const divisaoDoClube = (e: Estado, clube: number): number => (ligaDoClube(e, clube) % 3) + 1;
export function jogoDoClube(e: Estado, clube: number, rodada = e.rodada): { casa: number; fora: number; adversario: number; emCasa: boolean } | null {
  if (rodada < 1 || rodada > RODADAS) return null;
  const j = rodadaDaLiga(e, ligaDoClube(e, clube), rodada).find((x) => x[0] === clube || x[1] === clube)!;
  return { casa: j[0], fora: j[1], adversario: j[0] === clube ? j[1] : j[0], emCasa: j[0] === clube };
}
