import type { Campanha, Estado } from '../core/tipos';
import { ligaDoClube } from './calendario';

export const pontos = (c: Campanha): number => c.v * 3 + c.e;
/** Pontos, vitórias, saldo, gols marcados e, por fim, identificador do clube. */
export function classificar(clubes: readonly number[], campanhas: readonly Campanha[]): number[] {
  return clubes.slice().sort((a, b) => {
    const x = campanhas[a]!, y = campanhas[b]!;
    return pontos(y) - pontos(x) || y.v - x.v || (y.gp - y.gc) - (x.gp - x.gc) || y.gp - x.gp || a - b;
  });
}
export const tabela = (e: Estado, liga: number): number[] => classificar(e.ligas[liga]!, e.campanhas);
export const posicaoDoClube = (e: Estado, clube: number): number => tabela(e, ligaDoClube(e, clube)).indexOf(clube) + 1;

export function registrarPlacar(e: Estado, casa: number, fora: number, gc: number, gf: number): void {
  const a = e.campanhas[casa]!, b = e.campanhas[fora]!;
  a.gp += gc; a.gc += gf; b.gp += gf; b.gc += gc;
  const [ra, rb] = gc > gf ? ['V', 'D'] : gc < gf ? ['D', 'V'] : ['E', 'E'];
  if (gc > gf) { a.v++; b.d++; } else if (gc < gf) { b.v++; a.d++; } else { a.e++; b.e++; }
  a.forma = (a.forma + ra).slice(-5);
  b.forma = (b.forma + rb).slice(-5);
}
