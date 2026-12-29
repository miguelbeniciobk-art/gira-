import { expect } from 'vitest';
import { principais } from '../src/engine/transfers/base';
import { verificarEstado } from '../src/engine/world/integridade';
import { Jogo } from './auxiliar';

/** Cinco temporadas seguidas com verificação completa a cada virada. */
export function cincoTemporadas(seed: number, clube: number, rapido: boolean): void {
  const g = new Jogo(seed, clube, rapido);
  for (let t = 0; t < 5; t++) {
    g.ate(39);
    if (g.e.fase === 'demitido') g.f({ tipo: 'assumirClube', clube: g.e.usuario.ofertas[0]! });
    for (const c of g.e.campanhas) expect(c.v + c.e + c.d).toBe(38);
    const pend = g.e.parcelas.map((p) => p.id), estr = new Map(Object.values(g.e.jogadores).map((j) => [j.id, j.nome + j.sobrenome]));
    g.f({ tipo: 'virarTemporada' }); expect(g.erro).toBe('');
    expect(verificarEstado(g.e)).toEqual([]);
    for (const id of pend) expect(g.e.parcelas.some((p) => p.id === id)).toBe(true);
    expect(Object.values(g.e.jogadores).some((j) => j.emprestimo)).toBe(false);
    for (const j of Object.values(g.e.jogadores)) if (estr.has(j.id)) expect(j.nome + j.sobrenome).toBe(estr.get(j.id));
    for (const c of Object.values(g.e.clubes)) expect(principais(g.e, c.id).length).toBeGreaterThanOrEqual(16);
    expect(g.e.campeoes).toHaveLength(t + 1);
  }
  expect(g.e.temporada).toBe(2032);
}
