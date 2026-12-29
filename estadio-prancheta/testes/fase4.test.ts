import { describe, expect, it } from 'vitest';
import { lancar } from '../src/engine/economy/lancar';
import { agendar, fiscalizar, folhaMensal, pagarParcelas, statusFinanceiro } from '../src/engine/economy/financas';
import { capacidadeEfetiva, demanda, publicoDaPartida } from '../src/engine/clubs/publico';
import { orcarObra } from '../src/engine/clubs/obras';
import { receitasFixasAnuais } from '../src/engine/economy/financas';
import { ganhoEsperado } from '../src/engine/progression/treino';
import { gerarNewgen } from '../src/engine/players/gerador';
import { criarRng } from '../src/engine/core/rng';
import { copiar } from '../src/engine/core/util';
import { Jogo } from './auxiliar';

describe('Finanças', () => {
  it('saldo é sempre a soma dos lançamentos, em todos os clubes', () => {
    const g = new Jogo().ate(9);
    for (const c of Object.values(g.e.clubes)) {
      const s = Object.values(c.fin.categorias).reduce((a, b) => a + b!, 0);
      expect(c.fin.saldo).toBe(c.fin.saldoInicial + s);
    }
    const f = g.clube.fin;
    expect(f.livro.reduce((a, l) => a + l.valor, 0)).toBe(f.saldo - f.saldoInicial);
    for (const cat of ['bilheteria', 'patrocinio', 'tv', 'comercial', 'salarios', 'comissao', 'manutencao', 'medico'] as const) expect(f.categorias[cat], cat).toBeTruthy();
  });
  it('lancar rejeita valores inválidos', () => { const g = new Jogo(); expect(() => lancar(g.e, NaN, 'tv', { clube: 5, desc: '' })).toThrow(); });
  it('crédito gera dívida e juros; amortização reduz', () => {
    const g = new Jogo().cenario((e) => { e.clubes[5]!.fin.divida = 0; });
    g.f({ tipo: 'pedirEmprestimoBancario', valor: 1e12 }); expect(g.erro).toMatch(/limite/);
    g.f({ tipo: 'pedirEmprestimoBancario', valor: 1_000_000 }); expect(g.clube.fin.divida).toBe(1_000_000);
    g.rodada(); expect(g.clube.fin.categorias.juros).toBeLessThan(0);
    g.f({ tipo: 'amortizarDivida', valor: 400_000 }); expect(g.clube.fin.divida).toBe(600_000);
  });
  it('status acompanha a saúde do caixa', () => {
    const f = copiar(new Jogo().clube.fin); f.divida = 0;
    const st = [1, 0.4, 0.1, 0, -0.5].map((k) => statusFinanceiro({ ...f, saldo: f.receitaBase * k }));
    expect(st).toEqual(['rico', 'saudavel', 'estavel', 'apertado', 'crise']);
  });
  it('fiscaliza só a cada 4 rodadas; 3 infrações bloqueiam; regularizar libera', () => {
    const e = copiar(new Jogo().e), f = e.clubes[5]!.fin;
    f.saldo = -f.receitaBase;
    e.rodada = 3; fiscalizar(e); expect(f.infracoes).toBe(0);
    for (const r of [4, 8]) { e.rodada = r; fiscalizar(e); }
    expect(f.infracoes).toBe(2); expect(f.bloqueado).toBe(false);
    e.rodada = 12; fiscalizar(e); expect(f.bloqueado).toBe(true);
    const g = new Jogo(); g.e = { ...e, rodada: 20 };
    g.f({ tipo: 'contratarLivre', jogador: 'x', salario: 1, anos: 1 }); expect(g.erro).toMatch(/bloqueou/);
    f.saldo = f.receitaBase; e.rodada = 16;
    for (const id of e.elencos[5]!) e.jogadores[id]!.salario = 1000;
    fiscalizar(e); expect(f.bloqueado).toBe(false); expect(f.infracoes).toBe(0);
  });
  it('parcelas atravessam a temporada e são cobradas dos dois lados', () => {
    expect(agendar(2027, 30, 19)).toEqual({ t: 2028, r: 11 });
    const e = copiar(new Jogo().e);
    e.parcelas = [{ id: 1, devedor: 5, credor: 6, valor: 777, t: 2028, r: 2, desc: 'x' }];
    e.temporada = 2028; e.rodada = 1; pagarParcelas(e); expect(e.parcelas).toHaveLength(1);
    const a = e.clubes[5]!.fin.saldo, b = e.clubes[6]!.fin.saldo;
    e.rodada = 2; pagarParcelas(e);
    expect(e.parcelas).toHaveLength(0); expect(e.clubes[5]!.fin.saldo).toBe(a - 777); expect(e.clubes[6]!.fin.saldo).toBe(b + 777);
  });
  it('folha divide o salário do emprestado entre os clubes', () => {
    const e = copiar(new Jogo().e), a = folhaMensal(e, 5), b = folhaMensal(e, 6), j = e.jogadores[e.elencos[6]![0]!]!;
    e.elencos[6] = e.elencos[6]!.filter((x) => x !== j.id); e.elencos[5]!.push(j.id); j.clube = 5;
    j.emprestimo = { dono: 6, salarioPct: 40, ateTemporada: 2027, ateRodada: 38, opcaoCompra: 0, veto: true };
    expect(folhaMensal(e, 5)).toBeCloseTo(a + j.salario * 0.4, -1);
    expect(folhaMensal(e, 6)).toBeCloseTo(b - j.salario * 0.4, -1);
  });
});

describe('Estádio', () => {
  it('público reage a preço, humor, adversário e capacidade', () => {
    const e = copiar(new Jogo().e), c = e.clubes[5]!, base = demanda(e, 5, 6);
    expect(demanda(e, 5, 6, c.estadio.preco * 2)).toBeLessThan(base * 0.6);
    e.reputacao[6] = e.reputacao[6]! + 15; expect(demanda(e, 5, 6)).toBeGreaterThan(base);
    c.torcida.humor = 10; expect(demanda(e, 5, 6)).toBeLessThan(base);
    expect(publicoDaPartida(e, 5, 6)).toBeLessThanOrEqual(capacidadeEfetiva(c));
  });
  it('uma obra por vez, expansão reduz capacidade e entrega lugares', () => {
    const g = new Jogo().cenario((e) => { const c = e.clubes[5]!; c.fin.saldo += 1e10; c.fin.saldoInicial += 1e10; c.estadio.propriedade = 'proprio'; });
    const cap = g.clube.estadio.capacidade;
    g.f({ tipo: 'iniciarObra', obra: 'expansao', lugares: 1000 }); expect(g.erro).toBe('');
    expect(capacidadeEfetiva(g.clube)).toBe(Math.round(cap * 0.75));
    g.f({ tipo: 'iniciarObra', obra: 'cobertura' }); expect(g.erro).toMatch(/Já há uma obra/);
    const n = g.clube.obra!.restante; for (let i = 0; i < n; i++) g.rodada();
    expect(g.clube.obra).toBeNull(); expect(g.clube.estadio.capacidade).toBe(cap + 1000);
  });
  it('estádio alugado não expande', () => {
    const g = new Jogo().cenario((e) => { e.clubes[5]!.estadio.propriedade = 'alugado'; });
    g.f({ tipo: 'iniciarObra', obra: 'expansao', lugares: 1000 }); expect(g.erro).toMatch(/alugado/);
  });
  it('todas as obras têm custo e prazo ou motivo de bloqueio', () => {
    const { e, clube } = new Jogo();
    for (const t of ['expansao', 'reforma', 'modernizacao', 'iluminacao', 'gramado', 'aquecimento', 'cobertura', 'instalacao'] as const) {
      const o = orcarObra(e, clube, t, 'ct', 1000);
      if ('erro' in o) expect(o.erro.length).toBeGreaterThan(5); else { expect(o.custo).toBeGreaterThan(0); expect(o.total).toBeGreaterThan(0); }
    }
  });
});

describe('Instalações e comissão têm efeito mensurável', () => {
  it('CT, treino de base, corporativo e base', () => {
    const { e, clube } = new Jogo(), l = e.elencos[5]!.map((i) => e.jogadores[i]!);
    const prof = l.find((j) => !j.base && j.pot - j.ovr > 3)!, jovem = l.find((j) => j.base)!;
    const com = (k: 'ct' | 'treinoBase' | 'corporativo', n: number) => ({ ...clube, instalacoes: { ...clube.instalacoes, [k]: n } });
    expect(ganhoEsperado(com('ct', 20), prof)).toBeGreaterThan(ganhoEsperado(com('ct', 1), prof) * 1.2);
    expect(ganhoEsperado(com('treinoBase', 20), jovem)).toBeGreaterThan(ganhoEsperado(com('treinoBase', 1), jovem) * 1.1);
    expect(receitasFixasAnuais(e, com('corporativo', 20)).patrocinio).toBeGreaterThan(receitasFixasAnuais(e, com('corporativo', 1)).patrocinio);
    const m = (n: number) => { const r = criarRng(1); let s = 0; for (let i = 0; i < 400; i++) s += gerarNewgen(r, `${i}`, 5, 0, 70, n, 2027, new Set()).pot; return s / 400; };
    expect(m(20)).toBeGreaterThan(m(2) + 3);
  });
  it('demitir custa três salários e abre a vaga', () => {
    const g = new Jogo(), x = g.clube.comissao.medico!, s = g.clube.fin.saldo;
    g.f({ tipo: 'contratarProfissional', cargo: 'medico', indice: 0 }); expect(g.erro).toMatch(/Demita/);
    g.f({ tipo: 'demitirProfissional', cargo: 'medico' });
    expect(g.clube.fin.saldo).toBe(s - x.salario * 3); expect(g.clube.comissao.medico).toBeNull();
    g.f({ tipo: 'contratarProfissional', cargo: 'medico', indice: 2 }); expect(g.clube.comissao.medico).not.toBeNull();
  });
});
