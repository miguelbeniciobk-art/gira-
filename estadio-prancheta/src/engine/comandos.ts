import { avancar, gritar, iniciar2T, mudarTatica, seguirComUmAMenos, simularAteOFim, substituir } from './partida/aovivo';
import { cancelarObra, contratarMembro, iniciarObra, precoCompraEstadio } from './clube';
import { pedirVerba, responder } from './bastidores';
import { aceitarOferta, avaliarProposta, emprestimoDe, exercerOpcao, fecharProposta, rebaterOferta, renovar } from './mercado';
import { abrirPartida, assumir, fecharRodada, novaTemporada, vagas } from './temporada';
import { autoPlano, impedimento, NUM_RESERVAS } from './escalacao';
import { jogoDoClube } from './calendario';
import { euros, lancar } from './financas';
import { limitar } from './rng';
import type { Aviso, Cargo, EstadoJogo, FocoTreino, Grito, Jogador, Partida, Proposta, Tatica, TipoObra } from './tipos';

export type Comando =
  | { t: 'tatica'; valor: Partial<Tatica> } | { t: 'treino'; foco: FocoTreino } | { t: 'autoEscalar' }
  | { t: 'escalar'; slot: number; jogadorId: string } | { t: 'reserva'; jogadorId: string }
  | { t: 'listar'; jogadorId: string; valor: Jogador['listado'] } | { t: 'renovar'; jogadorId: string; salario: number; anos: number }
  | { t: 'proposta'; valor: Proposta } | { t: 'aceitarOferta'; id: number } | { t: 'recusarOferta'; id: number }
  | { t: 'rebaterOferta'; id: number; taxa: number; revendaPct: number } | { t: 'opcaoCompra'; id: number }
  | { t: 'obra'; tipo: TipoObra; delta: number } | { t: 'cancelarObra'; id: number } | { t: 'comprarEstadio' } | { t: 'ingresso'; valor: number }
  | { t: 'contratar'; cargo: Cargo; indice: number } | { t: 'abaterDivida'; valor: number }
  | { t: 'responder'; id: number; opcao: number } | { t: 'pedirVerba' } | { t: 'lerMensagens' }
  | { t: 'iniciarPartida' } | { t: 'avancar'; ticks: number } | { t: 'segundoTempo' } | { t: 'substituir'; sai: string; entra: string }
  | { t: 'umAMenos' } | { t: 'grito'; tipo: Grito } | { t: 'taticaAoVivo'; valor: Partial<Tatica> } | { t: 'simularPartida' }
  | { t: 'fecharRodada' } | { t: 'novaTemporada' } | { t: 'assumir'; clubeId: string };

export interface Saida { estado: EstadoJogo; avisos: Aviso[] }
const erro = (texto: string): Aviso[] => [{ tipo: 'erro', texto }];
const okOu = (e: string, ok: string): Aviso[] => (e ? erro(e) : [{ tipo: 'ok', texto: ok }]);

/**
 * Única porta de entrada do motor. Pura: nunca altera `estado`.
 * Comandos de partida copiam só a partida, pois rodam várias vezes por segundo.
 */
export function aplicar(estado: EstadoJogo, c: Comando): Saida {
  if (c.t === 'avancar' || c.t === 'segundoTempo' || c.t === 'substituir' || c.t === 'umAMenos' || c.t === 'grito' || c.t === 'taticaAoVivo' || c.t === 'simularPartida') {
    if (!estado.partida) return { estado, avisos: erro('Não há partida em andamento.') };
    const r = naPartida(estado.partida, c);
    return { estado: r.partida === estado.partida ? estado : { ...estado, partida: r.partida }, avisos: r.erro ? erro(r.erro) : [] };
  }
  const s = structuredClone(estado);
  const avisos = noClube(s, c);
  // Um comando recusado não deixa rastro (exceto negociações, que contam recusas).
  const recusado = avisos.some((a) => a.tipo === 'erro') && c.t !== 'proposta' && c.t !== 'rebaterOferta';
  return { estado: recusado ? estado : s, avisos };
}

type DePartida = Extract<Comando, { t: 'avancar' | 'segundoTempo' | 'substituir' | 'umAMenos' | 'grito' | 'taticaAoVivo' | 'simularPartida' }>;
function naPartida(p: Partida, c: DePartida): { partida: Partida; erro: string } {
  switch (c.t) {
    case 'avancar': return { partida: avancar(p, limitar(Math.floor(c.ticks), 1, 200)), erro: '' };
    case 'segundoTempo': return { partida: iniciar2T(p), erro: '' };
    case 'substituir': return substituir(p, c.sai, c.entra);
    case 'umAMenos': return { partida: seguirComUmAMenos(p), erro: '' };
    case 'grito': return gritar(p, c.tipo);
    case 'taticaAoVivo': return { partida: mudarTatica(p, sanearTatica(c.valor)), erro: '' };
    case 'simularPartida': return { partida: simularAteOFim(p), erro: '' };
  }
}
const sanearTatica = (t: Partial<Tatica>): Partial<Tatica> => ({
  ...t,
  ...(t.mentalidade !== undefined && { mentalidade: limitar(Math.round(t.mentalidade), -2, 2) }),
  ...(t.pressao !== undefined && { pressao: limitar(Math.round(t.pressao), 1, 3) }),
  ...(t.ritmo !== undefined && { ritmo: limitar(Math.round(t.ritmo), 1, 3) }),
});

function noClube(s: EstadoJogo, c: Exclude<Comando, DePartida>): Aviso[] {
  const eu = s.clubes[s.usuario];
  const parado = s.fase === 'fim' || s.fase === 'demitido' || s.fase === 'partida';
  const livre: Comando['t'][] = ['lerMensagens', 'fecharRodada', 'novaTemporada', 'assumir'];
  if (parado && !livre.includes(c.t)) return erro(s.fase === 'partida' ? 'Termine a partida primeiro.' : 'Indisponível nesta fase da temporada.');
  switch (c.t) {
    case 'tatica': {
      const antes = s.plano.formacao;
      Object.assign(s.plano, sanearTatica(c.valor));
      if (s.plano.formacao !== antes) autoPlano(s, rivalDaRodada(s));
      return [];
    }
    case 'treino': s.plano.treino = c.foco; return [];
    case 'autoEscalar': autoPlano(s, rivalDaRodada(s)); return [{ tipo: 'ok', texto: 'Melhor escalação disponível montada.' }];
    case 'escalar': {
      const j = s.jogadores[c.jogadorId];
      if (!j || c.slot < 0 || c.slot > 10) return erro('Escolha um jogador e uma posição.');
      const motivo = impedimento(s, j, s.usuario, rivalDaRodada(s));
      if (motivo) return erro(`${j.nome}: ${motivo}.`);
      const { titulares, reservas } = s.plano;
      const sai = titulares[c.slot];
      const antes = titulares.indexOf(j.id);
      titulares[c.slot] = j.id;
      if (antes >= 0 && antes !== c.slot) titulares[antes] = sai;
      else if (antes < 0) {
        const i = reservas.indexOf(j.id);
        if (i >= 0) sai ? (reservas[i] = sai) : reservas.splice(i, 1);
        else if (sai && reservas.length < NUM_RESERVAS) reservas.push(sai);
      }
      return [];
    }
    case 'reserva': {
      const { reservas, titulares } = s.plano;
      const j = s.jogadores[c.jogadorId];
      if (reservas.includes(c.jogadorId)) { s.plano.reservas = reservas.filter((x) => x !== c.jogadorId); return []; }
      if (!j || titulares.includes(c.jogadorId)) return erro('Esse jogador já é titular.');
      const motivo = impedimento(s, j, s.usuario, rivalDaRodada(s));
      if (motivo) return erro(`${j.nome}: ${motivo}.`);
      if (reservas.length >= NUM_RESERVAS) return erro(`O banco comporta ${NUM_RESERVAS} jogadores.`);
      reservas.push(c.jogadorId);
      return [];
    }
    case 'listar': {
      const j = s.jogadores[c.jogadorId];
      if (!j || j.clubeId !== s.usuario) return erro('Jogador de outro clube.');
      if (emprestimoDe(s, j.id)) return erro('Jogador emprestado não pode ser negociado.');
      j.listado = c.valor;
      return [{ tipo: 'ok', texto: c.valor === 'nao' ? `${j.nome} saiu da lista.` : `${j.nome} listado para ${c.valor === 'venda' ? 'venda' : 'empréstimo'}.` }];
    }
    case 'renovar': return okOu(renovar(s, c.jogadorId, c.salario, c.anos), 'Contrato renovado.');
    case 'proposta': {
      const r = fecharProposta(s, c.valor);
      return r.ok ? [{ tipo: 'ok', texto: 'Negócio fechado.' }] : erro(r.motivo);
    }
    case 'aceitarOferta': return okOu(aceitarOferta(s, c.id), 'Negócio fechado.');
    case 'recusarOferta': s.ofertas = s.ofertas.filter((o) => o.id !== c.id); return [{ tipo: 'info', texto: 'Oferta recusada.' }];
    case 'rebaterOferta': { const r = rebaterOferta(s, c.id, c.taxa, c.revendaPct); return [{ tipo: r.ok ? 'ok' : 'info', texto: r.texto }]; }
    case 'opcaoCompra': return okOu(exercerOpcao(s, c.id), 'Opção de compra exercida.');
    case 'obra': return okOu(iniciarObra(s, c.tipo, c.delta), 'Obra contratada e na fila.');
    case 'cancelarObra': return okOu(cancelarObra(s, c.id), 'Obra cancelada, com 90% do valor devolvido.');
    case 'comprarEstadio': {
      const preco = precoCompraEstadio(eu);
      if (eu.estadio.posse === 'proprio') return erro('O estádio já é do clube.');
      if (eu.fin.saldo < preco) return erro(`Faltam ${euros(preco - eu.fin.saldo)} para comprar o estádio.`);
      lancar(s, eu.id, 'obras', -preco);
      eu.estadio.posse = 'proprio';
      return [{ tipo: 'ok', texto: 'O estádio agora é do clube.' }];
    }
    case 'ingresso': if (Number.isFinite(c.valor)) eu.estadio.ingresso = limitar(Math.round(c.valor), 1, 300); return [];
    case 'contratar': return okOu(contratarMembro(s, c.cargo, c.indice), 'Contratação feita. A rescisão do antecessor foi paga.');
    case 'abaterDivida': {
      const v = Math.min(Math.round(c.valor), eu.fin.divida);
      if (!(v > 0) || v > eu.fin.saldo) return erro('Saldo insuficiente para abater esse valor.');
      lancar(s, eu.id, 'juros', -v);
      eu.fin.divida -= v;
      return [{ tipo: 'ok', texto: `Dívida reduzida em ${euros(v)}.` }];
    }
    case 'responder': { const r = responder(s, c.id, c.opcao); return r ? [{ tipo: 'info', texto: r }] : erro('Essa conversa já terminou.'); }
    case 'pedirVerba': return okOu(pedirVerba(s), 'Verba liberada. A diretoria vai cobrar a classificação prometida.');
    case 'lerMensagens': for (const m of s.mensagens) m.lida = true; return [];
    case 'iniciarPartida': abrirPartida(s); return [];
    case 'fecharRodada':
      if (s.partida?.fase !== 'FIM') return erro('A partida ainda não terminou.');
      fecharRodada(s);
      return [];
    case 'novaTemporada':
      if (s.fase !== 'fim') return erro('A temporada ainda não acabou.');
      novaTemporada(s);
      return [];
    case 'assumir':
      if (s.fase !== 'demitido' || !vagas(s).includes(c.clubeId)) return erro('Essa vaga não está disponível.');
      assumir(s, c.clubeId);
      return [];
  }
}
export function rivalDaRodada(s: EstadoJogo): string {
  const [casa, fora] = jogoDoClube(s, s.usuario, s.rodada);
  return casa === s.usuario ? fora : casa;
}
export { avaliarProposta };
