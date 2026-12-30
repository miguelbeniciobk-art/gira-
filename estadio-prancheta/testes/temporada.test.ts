import { describe, expect, it } from 'vitest';
import { aplicar } from '../src/engine/comandos';
import { carregar, exportar, importar, migrar } from '../src/engine/save';
import { CLUBES_POR_LIGA } from '../src/engine/tipos';
import { fazer, novo, rodada, temporada } from './apoio';

const congelar = <T,>(o: T): T => {
  if (o && typeof o === 'object') { Object.freeze(o); Object.values(o).forEach(congelar); }
  return o;
};

describe('temporada completa', () => {
  const inicio = novo();
  const fim = temporada(inicio);
  it('fecha 38 jogos por clube, com saldo de gols zerado por liga', () => {
    expect(fim.fase).toBe('fim');
    for (const l of Object.values(fim.ligas)) expect(l).toHaveLength(CLUBES_POR_LIGA);
    for (const c of Object.values(fim.clubes)) expect(c.tab.j).toBe(38);
    const total = Object.values(fim.clubes).reduce((t, c) => t + c.tab.gp - c.tab.gc, 0);
    expect(total).toBe(0);
  });
  it('4 sobem e 4 caem em cada fronteira, nos 36 países', () => {
    for (const cod of new Set(Object.keys(inicio.ligas).map((l) => l.slice(0, 3)))) {
      const trocou = (de: number, para: number) => inicio.ligas[`${cod}-${de}`].filter((id) => fim.ligas[`${cod}-${para}`].includes(id)).length;
      expect([trocou(1, 2), trocou(2, 1), trocou(2, 3), trocou(3, 2), trocou(1, 3), trocou(3, 1)]).toEqual([4, 4, 4, 4, 0, 0]);
    }
    expect(new Set(Object.values(fim.ligas).flat()).size).toBe(2160);
  });
  it('gera o relatório', () => {
    const r = fim.relatorios[0];
    expect(Object.keys(r.campeoes)).toHaveLength(108);
    expect(r.movimentos).toHaveLength(16);
    expect(r.artilheiros[0].gols).toBeGreaterThan(9);
    expect(r.artilheiros[0].gols).toBeLessThan(45);
  });
  it('salva e carrega sem perdas', () => {
    expect(importar(exportar(fim))).toEqual(fim);
  });
});

it('mesma seed e mesmos comandos dão o mesmo JSON, sem mutar a entrada', () => {
  const jogar = () => { let s = novo(11, 'ING-030'); for (let i = 0; i < 5; i++) s = rodada(s); return exportar(s); };
  expect(jogar()).toBe(jogar());
  const s = congelar(novo(11));
  expect(() => rodada(s)).not.toThrow();
  expect(() => aplicar(s, { t: 'treino', foco: 'fisico' })).not.toThrow();
});

it('5 temporadas seguidas sem NaN nem elenco curto, e com save sempre válido', () => {
  let s = novo(3, 'POR-025');
  for (let t = 0; t < 5; t++) {
    s = temporada(s);
    expect(() => carregar(JSON.parse(exportar(s)))).not.toThrow();
    s = structuredClone(s);
    s.clubes[s.usuario].dir.confianca = 70;
    s = fazer(s, { t: 'novaTemporada' });
    if (s.fase === 'demitido') s.fase = 'semana';
    expect(exportar(s)).not.toMatch(/null,"(saldo|rep)|NaN/);
    for (const c of Object.values(s.clubes)) if (c.pais === 'POR') {
      expect(c.elenco.length).toBeGreaterThanOrEqual(18);
      expect(c.elenco.length).toBeLessThanOrEqual(34);
      expect(c.elenco.some((id) => s.jogadores[id].pos === 'GOL')).toBe(true);
    }
  }
  expect(s.temporada).toBe(2031);
  expect(exportar(s).length).toBeLessThan(8e6);
});

describe('validação de saves', () => {
  const s = novo();
  const estragar = (f: (x: any) => void) => { const c = JSON.parse(exportar(s)); f(c); return JSON.stringify(c); };
  it('recusa arquivos quebrados com o motivo', () => {
    expect(() => importar('{oi')).toThrow(/JSON/);
    expect(() => importar('[]')).toThrow(/não é um save/);
    expect(() => importar(estragar((c) => { c.versao = 99; }))).toThrow(/mais nova/);
    expect(() => importar(estragar((c) => { c.ligas['BRA-1'].pop(); }))).toThrow(/BRA-1/);
    expect(() => importar(estragar((c) => { c.clubes['BRA-008'].fin.saldo = 'x'; }))).toThrow(/saldo/);
    expect(() => importar(estragar((c) => { c.clubes['BRA-008'].cores[0] = 'url(x)'; }))).toThrow(/cor/);
    expect(() => importar(estragar((c) => { delete c.jogadores['BRA-008:1']; }))).toThrow(/elenco/);
    expect(() => importar(estragar((c) => { c.fase = 'partida'; }))).toThrow(/partida/);
  });
  it('migra versões antigas em cadeia', () => {
    const passos = { 1: (x: any) => ({ ...x, versao: 2, a: 1 }), 2: (x: any) => ({ ...x, versao: 3, b: x.a + 1 }) };
    expect(migrar({ versao: 1 }, passos, 3)).toEqual({ versao: 3, a: 1, b: 2 });
    expect(() => migrar({ versao: 0 }, passos, 3)).toThrow(/migração/);
  });
});

it('fecha uma rodada em menos de 500 ms', () => {
  let s = fazer(fazer(novo(), { t: 'iniciarPartida' }), { t: 'simularPartida' });
  const t0 = performance.now();
  s = fazer(s, { t: 'fecharRodada' });
  expect(performance.now() - t0).toBeLessThan(500);
});
