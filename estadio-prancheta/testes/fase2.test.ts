import { describe, expect, it } from 'vitest';
import { aplicarAcessos } from '../src/engine/competitions/acessos';
import { jogosDaRodada, rodadaDaLiga } from '../src/engine/competitions/calendario';
import { classificar, registrarPlacar, tabela } from '../src/engine/competitions/classificacao';
import { copiar } from '../src/engine/core/util';
import { simularLod2 } from '../src/engine/matches/lod2';
import { aplicarLod3, simularLod3 } from '../src/engine/matches/lod3';
import { campanhaVazia, criarMundo } from '../src/engine/world/gerador';

const mundo = criarMundo({ seed: 11, clube: 5, treinador: 'T' });

describe('Calendário', () => {
  it('todas as 108 ligas: 38 rodadas, 19 em casa, 19 fora, turno e returno', () => {
    for (let l = 0; l < 108; l++) {
      const casa = new Map<number, number>(), pares = new Set<string>();
      for (let r = 1; r <= 38; r++) {
        const jogos = rodadaDaLiga(mundo, l, r);
        expect(jogos).toHaveLength(10);
        expect(new Set(jogos.flat()).size).toBe(20);
        for (const [c, f] of jogos) { casa.set(c, (casa.get(c) ?? 0) + 1); pares.add(`${c}-${f}`); }
      }
      expect(pares.size).toBe(380);
      expect([...casa.values()].every((n) => n === 19)).toBe(true);
    }
  });
  it('não depende da ordem interna da liga e alterna mandos', () => {
    const l = mundo.ligas[4]!;
    expect(jogosDaRodada(1, 2027, 4, l.slice().reverse(), 7)).toEqual(jogosDaRodada(1, 2027, 4, l, 7));
    for (const c of l) {
      let seq = 0, ant: boolean | null = null, max = 0;
      for (let r = 1; r <= 38; r++) { const h = rodadaDaLiga(mundo, 4, r).some((j) => j[0] === c); seq = h === ant ? seq + 1 : 1; ant = h; max = Math.max(max, seq); }
      expect(max).toBeLessThanOrEqual(3);
    }
  });
});

describe('Classificação', () => {
  it('aplica os critérios de desempate na ordem', () => {
    const c = [0, 1, 2, 3, 4, 5].map(campanhaVazia);
    Object.assign(c[0]!, { v: 1, e: 0 });                       // 3 pts
    Object.assign(c[1]!, { v: 0, e: 3 });                       // 3 pts, menos vitórias
    Object.assign(c[2]!, { v: 1, gp: 3, gc: 1 });               // saldo +2
    Object.assign(c[3]!, { v: 1, gp: 4, gc: 2 });               // saldo +2, mais gols
    Object.assign(c[4]!, { v: 2 });                             // 6 pts
    Object.assign(c[5]!, { v: 1, e: 0 });                       // igual ao 0 → id
    expect(classificar([5, 3, 1, 0, 2, 4], c)).toEqual([4, 3, 2, 0, 5, 1]);
  });
});

describe('Acessos', () => {
  it('quatro sobem, quatro caem, sempre 20 por divisão', () => {
    const e = copiar(mundo);
    for (let r = 1; r <= 38; r++) { e.rodada = r; for (let l = 0; l < 108; l++) for (const [a, b] of rodadaDaLiga(e, l)) { const x = aplicarLod3(e, a, b); registrarPlacar(e, a, b, x.gc, x.gf); } }
    const t = [0, 1, 2].map((d) => tabela(e, d));
    const { ligas, movimentos } = aplicarAcessos(e.ligas, e.campanhas);
    expect(ligas.every((l) => l.length === 20)).toBe(true);
    expect(new Set(ligas.flat()).size).toBe(2160);
    expect(movimentos).toHaveLength(36 * 16);
    for (const c of t[0]!.slice(-4)) expect(ligas[1]).toContain(c);
    for (const c of t[1]!.slice(0, 4)) expect(ligas[0]).toContain(c);
    for (const c of t[1]!.slice(-4)) expect(ligas[2]).toContain(c);
    for (const c of t[2]!.slice(0, 4)) expect(ligas[1]).toContain(c);
    for (const c of t[2]!.slice(4)) expect(ligas[2]).toContain(c);
  });
});

describe('LOD 2 e LOD 3', () => {
  it('são determinísticos e independentes da ordem', () => {
    const a = simularLod2(mundo, 0, 1); simularLod2(mundo, 2, 3);
    expect(simularLod2(mundo, 0, 1)).toEqual(a);
    expect(simularLod3(1, 2, 3, 100, 101, 70, 70)).toEqual(simularLod3(1, 2, 3, 100, 101, 70, 70));
  });
  it('produzem médias realistas e coerentes entre si', () => {
    const e = copiar(mundo);
    const m = { g2: 0, n2: 0, v2: 0, d2: 0, g3: 0, n3: 0, v3: 0, d3: 0, ca: 0, cv: 0, les: 0 };
    for (let r = 1; r <= 38; r++) {
      e.rodada = r;
      for (let l = 0; l < 3; l++) for (const [a, b] of rodadaDaLiga(e, l)) {
        const x = simularLod2(e, a, b); m.n2++; m.g2 += x.gc + x.gf; if (x.gc > x.gf) m.v2++; if (x.gc < x.gf) m.d2++;
        for (const k of x.atuacoes) { m.ca += k.ca; m.cv += k.cv; if (k.lesao) m.les++; }
        expect(x.gols.length).toBe(x.gc + x.gf);
        const y = simularLod3(5, 1, r, a, b, e.forca[a]!, e.forca[b]!); m.n3++; m.g3 += y.gc + y.gf; if (y.gc > y.gf) m.v3++; if (y.gc < y.gf) m.d3++;
      }
    }
    console.log('LOD2/3', Object.fromEntries(Object.entries(m).map(([k, v]) => [k, +(v / m.n2).toFixed(3)])));
    for (const g of [m.g2 / m.n2, m.g3 / m.n3]) { expect(g).toBeGreaterThan(2.3); expect(g).toBeLessThan(3.1); }
    expect(Math.abs(m.g2 / m.n2 - m.g3 / m.n3)).toBeLessThan(0.35);
    expect(m.v2).toBeGreaterThan(m.d2); expect(m.v3).toBeGreaterThan(m.d3);
    expect(m.ca / m.n2).toBeGreaterThan(2.5); expect(m.ca / m.n2).toBeLessThan(6);
  });
  it('time mais forte vence mais', () => {
    let v = 0, d = 0;
    for (let r = 0; r < 400; r++) { const x = simularLod3(5, 1, r, 1, 2, 76, 68); if (x.gc > x.gf) v++; if (x.gc < x.gf) d++; }
    expect(v).toBeGreaterThan(d * 3);
  });
});
