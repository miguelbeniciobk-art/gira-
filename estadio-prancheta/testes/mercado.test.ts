import { describe, expect, it } from 'vitest';
import { aplicar } from '../src/engine/comandos';
import { avaliarProposta, buscar, cobrarParcelas, devolverEmprestados, transferir } from '../src/engine/mercado';
import { autoEscalar, disponiveis, impedimento } from '../src/engine/escalacao';
import { prepararPartida } from '../src/engine/partida/aovivo';
import { overall, valorDeMercado } from '../src/engine/jogador';
import type { EstadoJogo, Proposta } from '../src/engine/tipos';
import { fazer, novo } from './apoio';

const EU = 'BRA-008';
const rico = (): EstadoJogo => {
  const s = novo();
  Object.assign(s.clubes[EU].fin, { saldo: 5e8, orcamento: 5e8 });
  return s;
};
const base: Proposta = { jogadorId: '', tipo: 'compra', taxa: 0, parcelas: 1, revendaPct: 0, salario: 0, anos: 3, pctSalario: 100, opcaoCompra: 0, veto: true };
/** Segue as contrapropostas até o acordo. */
function negociar(s: EstadoJogo, p: Proposta): EstadoJogo {
  for (let i = 0; i < 6; i++) {
    const av = avaliarProposta(s, p);
    if (av.ok) return fazer(s, { t: 'proposta', valor: p });
    if (!av.contra) throw new Error(av.motivo);
    p = av.contra;
  }
  throw new Error('sem acordo');
}
const reservaDe = (s: EstadoJogo, clube: string) => s.clubes[clube].elenco.map((id) => s.jogadores[id]).sort((a, b) => overall(b) - overall(a))[14];

describe('cláusulas', () => {
  it('veto do empréstimo barra o atleta contra o clube dono, para usuário e IA', () => {
    let s = rico();
    const dono = 'BRA-012';
    const j = reservaDe(s, dono);
    s = negociar(s, { ...base, jogadorId: j.id, tipo: 'emprestimo', veto: false });
    expect(s.emprestimos[0]).toMatchObject({ dono, tomador: EU, veto: true });
    expect(impedimento(s, s.jogadores[j.id], EU, dono)).toMatch(/Cláusula/);
    expect(impedimento(s, s.jogadores[j.id], EU, 'BRA-013')).toBe('');
    s.plano.titulares[4] = j.id;
    s.plano.reservas[0] = j.id;
    const p = prepararPartida(s, EU, dono);
    expect(p.times[0].campo.concat(p.times[0].banco).some((x) => x.id === j.id)).toBe(false);
    // Mesmo caminho usado pelos clubes da IA.
    s.emprestimos[0] = { ...s.emprestimos[0], tomador: 'BRA-020' };
    s.jogadores[j.id].clubeId = 'BRA-020';
    s.clubes['BRA-020'].elenco.push(j.id);
    const ia = autoEscalar(disponiveis(s, 'BRA-020', dono), '4-4-2');
    expect([...ia.titulares, ...ia.reservas]).not.toContain(j.id);
  });
  it('parcelas vencem no futuro, inclusive em outra temporada', () => {
    let s = rico();
    s.rodada = 20;
    const j = reservaDe(s, 'BRA-012');
    s = negociar(s, { ...base, jogadorId: j.id, taxa: valorDeMercado(j, s.temporada), parcelas: 3 });
    expect(s.parcelas.map((p) => p.vence)).toEqual([{ temporada: 2026, rodada: 32 }, { temporada: 2027, rodada: 6 }]);
    const saldo = s.clubes[EU].fin.saldo;
    const valor = s.parcelas[1].valor;
    s.temporada = 2027;
    s.rodada = 5;
    cobrarParcelas(s);
    expect(s.parcelas).toHaveLength(1);
    s.rodada = 6;
    cobrarParcelas(s);
    expect(s.parcelas).toHaveLength(0);
    expect(saldo - s.clubes[EU].fin.saldo).toBeGreaterThanOrEqual(valor * 2 - 2);
  });
  it('% de revenda dispara numa venda futura entre clubes da IA, uma única vez', () => {
    const s = rico();
    const id = s.clubes[EU].elenco[5];
    transferir(s, { jogadorId: id, para: 'BRA-012', taxa: 1e6, parcelas: 1, revendaPct: 20, salario: 1e4, anos: 3 });
    const antes = s.clubes[EU].fin.saldo;
    transferir(s, { jogadorId: id, para: 'BRA-013', taxa: 2e6, parcelas: 2, revendaPct: 0, salario: 1e4, anos: 3 });
    expect(s.clubes[EU].fin.saldo - antes).toBe(200_000);
    expect(s.parcelas.filter((p) => p.para === EU).map((p) => p.valor)).toEqual([200_000]);
    transferir(s, { jogadorId: id, para: 'BRA-014', taxa: 2e6, parcelas: 1, revendaPct: 0, salario: 1e4, anos: 3 });
    expect(s.clubes[EU].fin.saldo - antes).toBe(200_000);
  });
});

describe('negociação', () => {
  it('contrata do exterior um jogador virtual, que passa a existir no save', () => {
    let s = rico();
    const alvo = buscar(s, { pais: 'POR', divisao: 2, pos: '', idadeMax: 30, valorMax: 1e9, soListados: false })[30];
    const de = alvo.clubeId;
    s = negociar(s, { ...base, jogadorId: alvo.id, taxa: 1e7 });
    expect(s.jogadores[alvo.id].clubeId).toBe(EU);
    expect(buscar(s, { pais: 'POR', divisao: 2, pos: '', idadeMax: 99, valorMax: 1e12, soListados: false }).some((j) => j.id === alvo.id)).toBe(false);
    expect(s.clubes[de].saidas).toContain(alvo.id);
  });
  it('três propostas irrisórias encerram a conversa', () => {
    let s = rico();
    const j = reservaDe(s, 'BRA-012');
    for (let i = 0; i < 3; i++) s = aplicar(s, { t: 'proposta', valor: { ...base, jogadorId: j.id, taxa: 1 } }).estado;
    expect(avaliarProposta(s, { ...base, jogadorId: j.id, taxa: 1e9 }).motivo).toMatch(/encerrou/);
  });
  it('recusa fora da janela, sem verba, com embargo ou com valores inválidos', () => {
    const s = rico();
    const id = reservaDe(s, 'BRA-012').id;
    const p = { ...base, jogadorId: id, taxa: 1e6 };
    expect(avaliarProposta({ ...s, rodada: 10 }, p).motivo).toMatch(/fechada/);
    expect(avaliarProposta(s, { ...p, taxa: 9e9 }).motivo).toMatch(/orçamento/);
    expect(avaliarProposta(s, { ...p, taxa: NaN }).motivo).toMatch(/inválidos/);
    s.clubes[EU].fin.embargo = true;
    expect(avaliarProposta(s, p).motivo).toMatch(/Fair Play/);
  });
  it('emprestado volta ao dono', () => {
    let s = rico();
    const j = reservaDe(s, 'BRA-012');
    s = negociar(s, { ...base, jogadorId: j.id, tipo: 'emprestimo' });
    devolverEmprestados(s);
    expect(s.jogadores[j.id].clubeId).toBe('BRA-012');
    expect(s.clubes[EU].elenco).not.toContain(j.id);
  });
});
