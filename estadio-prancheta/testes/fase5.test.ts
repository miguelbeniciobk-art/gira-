import { describe, expect, it } from 'vitest';
import { ESTRATEGIAS } from '../src/engine/ai/perfis';
import { avaliarAlvo, carencias } from '../src/engine/ai/mercado';
import { cobrarPromessas, prometer } from '../src/engine/clubs/promessas';
import { gerarColetiva } from '../src/engine/clubs/coletivas';
import { jogoDoClube } from '../src/engine/competitions/calendario';
import { copiar } from '../src/engine/core/util';
import type { Estado, Jogador } from '../src/engine/core/tipos';
import { disponiveis } from '../src/engine/matches/elegibilidade';
import { montarTime, simularLod2 } from '../src/engine/matches/lod2';
import { prepararPartida } from '../src/engine/matches/preparar';
import { elencoDe } from '../src/engine/players/externos';
import { precoPedido, principais, salarioExigido } from '../src/engine/transfers/base';
import { devolver, emprestar, transferir } from '../src/engine/transfers/transferir';
import { Jogo } from './auxiliar';

const rico = (g: Jogo): Jogo => g.cenario((e) => { const f = e.clubes[5]!.fin; f.saldo += 5e9; f.saldoInicial += 5e9; f.orcamento = 5e9; f.receitaBase *= 20; });
const alvoDe = (e: Estado, clube: number): Jogador => elencoDe(e, clube).filter((j) => !j.base && j.ovr < e.reputacao[5]! + 5).sort((a, b) => a.ovr - b.ovr)[6]!;
const compra = (e: Estado, j: Jogador, k = 1.1) => ({ tipo: 'proporCompra' as const, jogador: j.id, valor: Math.round(precoPedido(e, j) * k), parcelas: 1, revendaPct: 0, salario: Math.round(salarioExigido(e, j, 5) * 1.05), anos: 3 });

describe('Transferências do usuário', () => {
  it('compra parcelada paga a entrada e agenda o resto', () => {
    const g = rico(new Jogo()), j = alvoDe(g.e, 8), s = g.clube.fin.saldo, v = Math.round(precoPedido(g.e, j) * 1.2);
    g.f({ ...compra(g.e, j), valor: v, parcelas: 4 });
    expect(g.erro).toBe(''); expect(g.e.jogadores[j.id]!.clube).toBe(5);
    expect(g.e.parcelas).toHaveLength(3);
    expect(s - g.clube.fin.saldo + g.e.parcelas.reduce((a, p) => a + p.valor, 0)).toBe(v);
    expect(g.e.elencos[8]).not.toContain(j.id);
  });
  it('contraproposta, aceite da contra e encerramento após três recusas', () => {
    const g = rico(new Jogo()), j = alvoDe(g.e, 8);
    g.f(compra(g.e, j, 0.85));
    const k = g.e.negociacoes[j.id]!.contra!; expect(k.valor).toBeGreaterThan(0);
    const h = new Jogo(); h.e = g.e;
    h.f({ tipo: 'proporCompra', jogador: j.id, ...k }); expect(h.e.jogadores[j.id]!.clube).toBe(5);
    for (let i = 0; i < 3; i++) g.f(compra(g.e, j, 0.3));
    expect(g.e.negociacoes[j.id]!.encerrada).toBe(true);
    g.f(compra(g.e, j, 3)); expect(g.erro).toMatch(/encerrada/);
  });
  it('fora da janela não compra', () => { const g = rico(new Jogo()); g.e = { ...g.e, rodada: 10 }; g.f(compra(g.e, alvoDe(g.e, 8))); expect(g.erro).toMatch(/janela/); });
  it('estrangeiro comprado vira persistente com os mesmos atributos e some do elenco gerado', () => {
    const g = rico(new Jogo());
    const x = g.e.identidades.find((i) => i.pais !== 0 && Math.abs(i.forcaBase - g.e.forca[5]!) < 1)!.id, j = alvoDe(g.e, x);
    g.f(compra(g.e, j, 1.3)); expect(g.erro).toBe('');
    const m = g.e.jogadores[j.id]!;
    expect({ atr: m.atr, nome: m.nome, pot: m.pot, idade: m.idade }).toEqual({ atr: j.atr, nome: j.nome, pot: j.pot, idade: j.idade });
    expect(elencoDe(g.e, x).some((p) => p.id === j.id)).toBe(false);
  });
  it('renovação, rescisão, atleta livre e mínimo de 16', () => {
    const g = rico(new Jogo()), j = principais(g.e, 5)[4]!;
    g.f({ tipo: 'renovar', jogador: j.id, salario: 1, anos: 3 }); expect(g.erro).toMatch(/pede ao menos/);
    g.f({ tipo: 'renovar', jogador: j.id, salario: salarioExigido(g.e, j, 5, true), anos: 2 }); expect(g.e.jogadores[j.id]!.contratoAte).toBe(2028);
    g.f({ tipo: 'rescindir', jogador: j.id }); expect(g.e.livres).toContain(j.id);
    g.f({ tipo: 'contratarLivre', jogador: j.id, salario: j.salario * 3, anos: 1 }); expect(g.e.jogadores[j.id]!.clube).toBe(5);
    while (principais(g.e, 5).length > 16) g.f({ tipo: 'rescindir', jogador: principais(g.e, 5)[0]!.id });
    g.f({ tipo: 'rescindir', jogador: principais(g.e, 5)[0]!.id }); expect(g.erro).toMatch(/16/);
  });
});

describe('Revenda', () => {
  it('repassa automaticamente em venda entre clubes da IA, inclusive nas parcelas', () => {
    const e = copiar(new Jogo().e), j = principais(e, 7)[3]!;
    transferir(e, j, 8, { valor: 1000, parcelas: 1, revendaPct: 20, salario: 1000, anos: 3 });
    expect(j.revenda).toEqual([{ clube: 7, pct: 20 }]);
    const [a, b, c] = [7, 8, 9].map((x) => e.clubes[x]!.fin.saldo) as [number, number, number];
    transferir(e, j, 9, { valor: 10000, parcelas: 2, revendaPct: 0, salario: 1000, anos: 3 });
    expect(e.clubes[7]!.fin.saldo - a).toBe(1000); expect(e.clubes[8]!.fin.saldo - b).toBe(4000); expect(e.clubes[9]!.fin.saldo - c).toBe(-5000);
    expect(e.parcelas.map((p) => [p.devedor, p.credor, p.valor])).toEqual([[9, 8, 5000], [8, 7, 1000]]);
    expect(j.revenda).toEqual([]);
  });
});

describe('Empréstimos e veto', () => {
  it('veto vale em escalação, banco, LOD 1, LOD 2 e substituição', () => {
    const g = new Jogo(), e = copiar(g.e), adv = jogoDoClube(e, 5)!.adversario;
    const j = principais(e, adv).sort((a, b) => b.ovr - a.ovr)[0]!;
    emprestar(e, j, 5, { salarioPct: 50, ateTemporada: 2027, ateRodada: 38, opcaoCompra: 0, veto: true });
    expect(disponiveis(e, 5, adv).some((x) => x.id === j.id)).toBe(false);
    expect(disponiveis(e, 5, adv + 1).some((x) => x.id === j.id)).toBe(true);
    const t = montarTime(e, 5, adv); expect([...t.jogadores.map((x) => x.j.id), ...t.reservas.map((x) => x.id)]).not.toContain(j.id);
    expect(simularLod2(e, 5, adv).atuacoes.some((a) => a.id === j.id)).toBe(false);
    g.e = e;
    g.f({ tipo: 'escalar', vaga: 3, jogador: j.id }); expect(g.erro).toMatch(/vetado/);
    g.f({ tipo: 'definirBanco', jogador: j.id, dentro: true }); expect(g.erro).toMatch(/vetado/);
    g.f({ tipo: 'escalarAuto' }); expect([...g.clube.tatica.titulares, ...g.clube.tatica.banco]).not.toContain(j.id);
    // Forçar na escalação impede o início; forçar no banco da partida é barrado na troca.
    const h = new Jogo(); h.e = copiar(g.e); h.clube.tatica.titulares[3] = j.id; h.f({ tipo: 'iniciarPartida' }); expect(h.erro).toMatch(/vetado/);
    g.f({ tipo: 'iniciarPartida' }); const p = g.e.partida!;
    g.e = { ...g.e, partida: { ...p, banco: p.meuTime === 0 ? [[{ ...p.banco[0][0]!, id: j.id }], p.banco[1]] : [p.banco[0], [{ ...p.banco[1][0]!, id: j.id }]] } };
    g.f({ tipo: 'substituir', sai: p.campo.find((a) => a.time === p.meuTime && a.pos !== 'GOL')!.id, entra: j.id }); expect(g.erro).toMatch(/vetado/);
    // Na IA do dono contra o clube: ninguém emprestado com veto aparece na partida interativa.
    expect(prepararPartida(e, adv, 5, 100).campo.some((a) => a.id === j.id)).toBe(false);
  });
  it('emprestado volta no prazo e no fim da temporada', () => {
    const e = copiar(new Jogo().e), j = principais(e, 7)[2]!;
    emprestar(e, j, 5, { salarioPct: 50, ateTemporada: 2027, ateRodada: 38, opcaoCompra: 0, veto: false });
    devolver(e, j); expect(j.clube).toBe(7); expect(j.emprestimo).toBeNull(); expect(e.elencos[7]).toContain(j.id);
  });
});

describe('IA dos clubes', () => {
  it('perfis avaliam o mesmo atleta de formas diferentes', () => {
    const e = new Jogo().e, c = e.clubes[8]!, l = Object.values(e.jogadores).filter((j) => !j.base && j.clube !== 8).slice(0, 200);
    const tops = Object.values(ESTRATEGIAS).map((s) => l.slice().sort((a, b) => avaliarAlvo(e, c, s, b, b.valor, 0) - avaliarAlvo(e, c, s, a, a.valor, 0))[0]!.id);
    expect(new Set(tops).size).toBeGreaterThanOrEqual(3);
    expect(carencias(e, 8)[0]!.falta).toBeGreaterThanOrEqual(carencias(e, 8)[8]!.falta);
  });
  it('em uma temporada: compra, vende, empresta, renova, promove e troca treinador', () => {
    const g = new Jogo(33); let base = 0, emp = 0; const contratos = new Map(Object.values(g.e.jogadores).map((j) => [j.id, j.contratoAte])); let renov = 0;
    const tec = new Set<string>();
    while (g.e.rodada <= 38) {
      g.rodada();
      for (const j of Object.values(g.e.jogadores)) { if (j.emprestimo) emp++; const c = contratos.get(j.id); if (c !== undefined && j.contratoAte > c) renov++; }
      g.e.noticias.filter((n) => n.texto.includes('demite')).forEach((n) => tec.add(n.texto));
      if (g.e.fase === 'demitido') g.f({ tipo: 'assumirClube', clube: g.e.usuario.ofertas[0]! });
    }
    base = Object.values(g.e.jogadores).filter((j) => /^n\d+-0-/.test(j.id) && !j.base).length;
    expect(Object.values(g.e.clubes).filter((c) => c.id !== 5 && (c.fin.categorias.transferencia ?? 0) < 0).length).toBeGreaterThan(8);
    expect(Object.values(g.e.clubes).filter((c) => (c.fin.categorias.venda ?? 0) > 0).length).toBeGreaterThan(8);
    expect(emp).toBeGreaterThan(0); expect(renov).toBeGreaterThan(0); expect(base).toBeGreaterThan(0); expect(tec.size).toBeGreaterThan(0);
  });
});

describe('Promessas, coletivas e diretoria', () => {
  it('promessa é cobrada: cumprida recompensa, quebrada pune', () => {
    const e = copiar(new Jogo().e);
    expect(prometer(e, 'reforco', { tipo: 'diretoria', id: 'diretoria' }, 1, 3)).toBeNull();
    expect(prometer(e, 'posicao', { tipo: 'torcida', id: 'torcida' }, 1, 2)).toBeNull();
    const c = e.clubes[5]!.diretoria.confianca, h = e.clubes[5]!.torcida.humor;
    const j = principais(e, 9)[1]!; transferir(e, j, 5, { valor: 0, parcelas: 1, revendaPct: 0, salario: 1, anos: 1 });
    e.campanhas[5]!.d = 5; e.campanhas[6]!.v = 5; e.rodada = 2;
    cobrarPromessas(e);
    expect(e.promessas.map((p) => p.status)).toEqual(['cumprida', 'quebrada']);
    expect(e.clubes[5]!.diretoria.confianca).toBeGreaterThan(c); expect(e.clubes[5]!.torcida.humor).toBeLessThan(h);
    expect(e.mensagens.filter((m) => m.tipo === 'promessa')).toHaveLength(2);
  });
  it('titularidade conta jogos como titular de verdade', () => {
    const g = new Jogo(), id = g.clube.tatica.titulares[4]!;
    g.f({ tipo: 'prometer', promessa: 'titularidade', destinatario: { tipo: 'jogador', id }, alvo: 1, prazo: 2, ref: id }); expect(g.erro).toBe('');
    g.rodada(); expect(g.e.promessas[0]!.status).toBe('cumprida');
  });
  it('coletiva traz três respostas distintas e mostra a consequência', () => {
    const g = new Jogo().rodada(), c = g.e.coletiva!;
    expect(new Set(c.respostas.map((r) => JSON.stringify(r.efeito))).size).toBe(3);
    g.f({ tipo: 'responderColetiva', indice: 1 }); expect(g.e.coletiva!.consequencia.length).toBeGreaterThan(3);
    g.f({ tipo: 'responderColetiva', indice: 0 }); expect(g.erro).toMatch(/já respondeu/);
    const e = copiar(g.e); e.campanhas[5]!.forma = 'DDD'; gerarColetiva(e); expect(e.coletiva).not.toBeNull();
  });
  it('confiança crítica demite e o treinador pode assumir outro clube', () => {
    const g = new Jogo().ate(9).cenario((e) => { e.clubes[5]!.diretoria.confianca = 0; }).rodada();
    expect(g.e.fase).toBe('demitido');
    g.f({ tipo: 'escalarAuto' }); expect(g.erro).toMatch(/sem clube/);
    const novo = g.e.usuario.ofertas[0]!; g.f({ tipo: 'assumirClube', clube: novo });
    expect(g.e.usuario.clube).toBe(novo); g.rodada(); expect(g.e.fase).toBe('rodada');
  });
});
