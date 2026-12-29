import { describe, expect, it } from 'vitest';
import { copiar } from '../src/engine/core/util';
import type { Estado, Partida } from '../src/engine/core/tipos';
import { disponiveis } from '../src/engine/matches/elegibilidade';
import { gritar, iniciarSegundoTempo, jogarAteFim, passo, podeSubstituir, resolverLesao, resultadoLod1, substituir, xgDe } from '../src/engine/matches/lod1';
import { prepararPartida } from '../src/engine/matches/preparar';
import { escalar, funcoes } from '../src/engine/tactics/escalacao';
import { FORMACOES, LISTA_FORMACOES, posicaoDaVaga, taticaPadrao } from '../src/engine/tactics/formacoes';
import { criarMundo } from '../src/engine/world/gerador';
import { rodar } from './calibrar';

const mundo = criarMundo({ seed: 5, clube: 3, treinador: 'T' });
function pronta(seed = 5): { e: Estado; p: Partida } {
  const e = copiar(mundo); e.seed = seed;
  const c = e.clubes[3]!, x = escalar(c.tatica, disponiveis(e, 3, 9));
  c.tatica.titulares = x.titulares; c.tatica.banco = x.banco;
  Object.assign(c.tatica, funcoes(x.titulares.map((i) => e.jogadores[i!]!)));
  return { e, p: prepararPartida(e, 3, 9, 15000) };
}

describe('Formações', () => {
  it('as 8 formações têm 11 vagas, um goleiro e posições coerentes', () => {
    expect(LISTA_FORMACOES).toHaveLength(8);
    for (const f of LISTA_FORMACOES) {
      expect(FORMACOES[f]).toHaveLength(11);
      expect(FORMACOES[f].filter((v) => v[0] === 'GOL')).toHaveLength(1);
      const t = taticaPadrao(f);
      expect(FORMACOES[f].every((v, i) => posicaoDaVaga(t, i) === v[0])).toBe(true);
    }
  });
  it('arrastar uma vaga muda a posição exercida', () => {
    const t = taticaPadrao('4-4-2');
    t.pontos[9] = { x: 0.2, y: 0.5 };
    expect(posicaoDaVaga(t, 9)).toBe('ZAG');
  });
});

describe('LOD 1', () => {
  it('é determinístico e continua igual após serializar no meio', () => {
    const a = pronta().p, b0 = pronta().p;
    for (let i = 0; i < 3000; i++) passo(b0);
    const b = JSON.parse(JSON.stringify(b0)) as Partida;
    jogarAteFim(a); jogarAteFim(b);
    expect(b).toEqual(a);
    expect(resultadoLod1(a).gc).toBe(a.placar[0]);
    expect(a.gols).toHaveLength(a.placar[0] + a.placar[1]);
  });
  it('mantém 22 atletas, bola em campo e movimento contínuo', () => {
    const { p } = pronta(8);
    expect(p.campo).toHaveLength(22);
    let max = 0;
    for (let i = 0; i < 5000 && p.fase !== 'intervalo'; i++) {
      const antes = p.campo.map((a) => [a.x, a.y] as const), fase = p.fase, dono = p.bola.dono;
      passo(p);
      if (p.fase === 'decisao') resolverLesao(p, p.decisaoDe, null);
      p.campo.forEach((a, k) => { if (k !== dono && k !== p.bola.dono && fase === 'jogo') max = Math.max(max, Math.hypot(a.x - antes[k]![0], a.y - antes[k]![1])); expect(Number.isFinite(a.x + a.y + a.energia)).toBe(true); });
    }
    expect(max).toBeLessThan(6);
  });
  it('tem intervalo, acréscimos e fim', () => {
    const { p } = pronta(2);
    let g = 0;
    while (p.fase !== 'intervalo' && g++ < 9000) { passo(p); if (p.fase === 'decisao') resolverLesao(p, p.decisaoDe, null); }
    expect(p.fase).toBe('intervalo');
    expect(p.relogio).toBeGreaterThanOrEqual(46 * 60);
    iniciarSegundoTempo(p);
    jogarAteFim(p);
    expect(p.fase).toBe('fim');
    expect(p.relogio).toBeGreaterThanOrEqual(91 * 60);
  });
  it('respeita 5 trocas, 3 paradas e proíbe retorno', () => {
    const { p } = pronta(3), linha = () => p.campo.find((a) => a.time === 0 && a.pos !== 'GOL' && a.entrou === 0 && a.titular)!;
    const banco = () => p.banco[0].find((b) => b.pos !== 'GOL')!;
    const s = linha();
    expect(substituir(p, 0, s.id, banco().id)).toBeNull();
    expect(substituir(p, 0, linha().id, s.id)).toMatch(/não pode retornar/);
    expect(substituir(p, 0, linha().id, banco().id)).toBeNull();        // mesma parada
    expect(p.times[0].paradas).toBe(1);
    passo(p); expect(substituir(p, 0, linha().id, banco().id)).toBeNull();
    passo(p); expect(substituir(p, 0, linha().id, banco().id)).toBeNull();
    passo(p); expect(podeSubstituir(p, 0)).toMatch(/3 paradas/);
    p.fase = 'intervalo';
    expect(substituir(p, 0, linha().id, banco().id)).toBeNull();        // intervalo não conta parada
    expect(podeSubstituir(p, 0)).toMatch(/5 substituições/);
    expect(p.campo.filter((a) => a.time === 0 && !a.fora)).toHaveLength(11);
  });
  it('gritos têm intervalo mínimo e efeito contextual', () => {
    const { p } = pronta(3);
    p.placar = [0, 1];
    expect(gritar(p, 0, 'incentivar')).toBeNull();
    const perdendo = p.times[0].animo;
    expect(gritar(p, 0, 'cobrar')).toMatch(/aguarde/);
    p.tick += 5000; p.placar = [3, 0];
    gritar(p, 0, 'incentivar');
    expect(p.times[0].animo).toBeLessThan(perdendo);
  });
  it('xG cai com distância e ângulo', () => {
    expect(xgDe(6, 0, 6)).toBeGreaterThan(xgDe(16, 0, 16));
    expect(xgDe(16, 0, 16)).toBeGreaterThan(xgDe(28, 0, 28));
    expect(xgDe(12, 0, 12)).toBeGreaterThan(xgDe(12, 11, 4.8));
  });
});

describe('Calibração', () => {
  it('60 partidas dentro das faixas do futebol real', () => {
    const m = rodar(60) as Record<string, number>;
    const faixa = (k: string, a: number, b: number): void => { expect(m[k], k).toBeGreaterThanOrEqual(a); expect(m[k], k).toBeLessThanOrEqual(b); };
    faixa('gols', 2, 3.4); faixa('xg', 2, 3.5); faixa('fin', 20, 34); faixa('gol', 7, 13); faixa('pctPasse', 0.7, 0.88); faixa('faltas', 16, 32);
    faixa('ca', 2, 6); faixa('cv', 0, 0.7); faixa('esc', 5, 13); faixa('imp', 1, 5); faixa('les', 0, 1.5); faixa('nota', 6, 7.4);
    expect(m.V!).toBeGreaterThan(m.D!);
    expect(Math.abs(m.gols! - m.lod2gols!)).toBeLessThan(0.9);
  });
  it('a tática muda a partida', () => {
    const base = rodar(40, (t) => { t.bloco = 'baixo'; t.estilo = 'direto'; }) as Record<string, number>;
    const alta = rodar(40, (t) => { t.bloco = 'alta'; t.estilo = 'posse'; }) as Record<string, number>;
    expect(alta.posseCasa!).toBeGreaterThan(base.posseCasa! + 3);
    expect(alta.faltas!).toBeGreaterThan(base.faltas!);
  });
});
