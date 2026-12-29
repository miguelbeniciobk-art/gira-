import { candidatos, ROTULO_CARGO } from '../clubs/comissao';
import { responderColetiva } from '../clubs/coletivas';
import { iniciarObra } from '../clubs/obras';
import { prometer } from '../clubs/promessas';
import { publicoDaPartida } from '../clubs/publico';
import { trocarTreinador } from '../clubs/diretoria';
import { jogoDoClube } from '../competitions/calendario';
import { amortizar, limiteCredito, orcamentoAnual } from '../economy/financas';
import { lancar } from '../economy/lancar';
import { promover } from '../ai/mercado';
import { disponiveis, impedimento } from '../matches/elegibilidade';
import { gritar, iniciarSegundoTempo, jogarAteFim, passo, resolverLesao, substituir } from '../matches/lod1';
import { INSTRUCAO_NEUTRA, prepararPartida } from '../matches/preparar';
import { fecharRodada } from '../progression/rodada';
import { virarTemporada } from '../progression/temporada';
import { escalar, funcoes, montarBanco, TAM_BANCO } from '../tactics/escalacao';
import { pontosDe } from '../tactics/formacoes';
import { MAX_ELENCO, principais } from '../transfers/base';
import * as neg from '../transfers/negociacao';
import { liberar } from '../transfers/transferir';
import { criarMundo, type OpcoesNovoJogo } from '../world/gerador';
import { mensagem, nomeClube, nomeJogador } from './mensagens';
import type { Aviso, Comando, Estado, Resultado } from './tipos';
import { copiar, dinheiro, limitar } from './util';

const DURANTE_PARTIDA: ReadonlySet<Comando['tipo']> = new Set<Comando['tipo']>(['avancarPartida', 'retomarIntervalo', 'simularAteFim', 'substituir', 'decidirLesao', 'gritar', 'ajustarAoVivo', 'fecharRodada', 'lerMensagem', 'lerTodas']);

/** Cópia do estado em que as partes que nunca mudam (identidades) ou só crescem por substituição são compartilhadas. */
function rascunho(e: Estado): Estado {
  const { identidades, ...resto } = e;
  return { ...copiar(resto), identidades };
}
/** Comandos de partida ao vivo só tocam em `partida`; copiar apenas ela mantém 4× fluido no celular. */
const rascunhoPartida = (e: Estado): Estado => ({ ...e, partida: copiar(e.partida) });

class Recusa extends Error {}
const exigir = (motivo: string | null): void => { if (motivo) throw new Recusa(motivo); };
const falhar = (motivo: string): never => { throw new Recusa(motivo); };

export function novoJogo(o: OpcoesNovoJogo): Estado {
  const e = criarMundo(o), c = e.clubes[o.clube]!;
  c.fin.orcamento = orcamentoAnual(c.fin, 0.7);
  escalarAuto(e);
  mensagem(e, 'boasvindas', `Bem-vindo a ${nomeClube(e, o.clube)}`, `A diretoria espera o ${c.diretoria.meta}º lugar ou melhor. O orçamento de transferências é de ${dinheiro(c.fin.orcamento)} e a janela fica aberta até a rodada 6.`);
  return e;
}
export function escalarAuto(e: Estado): void {
  const id = e.usuario.clube, t = e.clubes[id]!.tatica, adv = jogoDoClube(e, id)?.adversario ?? null;
  const x = escalar(t, disponiveis(e, id, adv));
  t.titulares = x.titulares;
  t.banco = x.banco;
  Object.assign(t, funcoes(x.titulares.flatMap((i) => (i ? [e.jogadores[i]!] : []))));
}
/** Problemas que impedem a bola de rolar; lista vazia = pronto. */
export function problemasEscalacao(e: Estado): string[] {
  const id = e.usuario.clube, t = e.clubes[id]!.tatica, adv = jogoDoClube(e, id)?.adversario ?? null, p: string[] = [];
  const vazias = t.titulares.filter((x) => !x).length;
  if (vazias) p.push(`${vazias} vaga(s) sem jogador`);
  for (const x of [...t.titulares, ...t.banco]) if (x) { const j = e.jogadores[x], m = j ? impedimento(j, id, adv) : 'não existe mais'; if (m) p.push(`${j?.sobrenome ?? 'Atleta'}: ${m}`); }
  if (new Set([...t.titulares.filter(Boolean), ...t.banco]).size !== t.titulares.filter(Boolean).length + t.banco.length) p.push('Há jogador repetido');
  return p;
}

/**
 * Porta única de mudança de estado. Nunca altera `estado`: devolve um novo, ou o mesmo objeto
 * acompanhado de um aviso de erro quando a ação não é permitida.
 */
export function aplicar(estado: Estado, comando: Comando): Resultado {
  const avisos: Aviso[] = [];
  try {
    if (estado.fase === 'partida' && !DURANTE_PARTIDA.has(comando.tipo)) falhar('Termine a partida antes de fazer isso');
    if (estado.fase === 'demitido' && !['assumirClube', 'lerMensagem', 'lerTodas'].includes(comando.tipo)) falhar('Você está sem clube: escolha uma nova proposta de trabalho');
    const vivo = estado.fase === 'partida' && comando.tipo !== 'fecharRodada' && comando.tipo !== 'lerMensagem' && comando.tipo !== 'lerTodas';
    const e = vivo ? rascunhoPartida(estado) : rascunho(estado);
    executar(e, comando, avisos);
    return { estado: e, avisos };
  } catch (x) {
    if (x instanceof Recusa) return { estado, avisos: [{ tipo: 'erro', texto: x.message }] };
    throw x;
  }
}
/** Negociações recusadas também mudam o estado (contagem de recusas), por isso o erro vira aviso, não exceção. */
function resolver(r: neg.Retorno, avisos: Aviso[]): void {
  avisos.push(r.ok ? { tipo: 'contra' in r ? 'info' : 'sucesso', texto: r.texto } : { tipo: 'erro', texto: r.erro });
}

function executar(e: Estado, c: Comando, avisos: Aviso[]): void {
  const id = e.usuario.clube, meu = e.clubes[id]!, t = meu.tatica, p = e.partida;
  const certo = (texto: string): void => { avisos.push({ tipo: 'sucesso', texto }); };
  const doElenco = (j: string): Estado['jogadores'][string] => { const x = e.jogadores[j]; return x && x.clube === id ? x : falhar('O atleta não está no elenco'); };
  switch (c.tipo) {
    /* ---- Partida ---- */
    case 'iniciarPartida': {
      if (e.fase !== 'rodada') falhar('Não há partida para iniciar agora');
      const pr = problemasEscalacao(e);
      if (pr.length) falhar(`Escalação irregular — ${pr.slice(0, 3).join('; ')}`);
      const j = jogoDoClube(e, id)!;
      e.partida = prepararPartida(e, j.casa, j.fora, publicoDaPartida(e, j.casa, j.fora));
      e.fase = 'partida';
      return;
    }
    case 'avancarPartida': {
      if (!p) return falhar('Não há partida em andamento');
      for (let i = 0; i < Math.min(2400, Math.max(1, Math.floor(c.ticks))) && (p.fase === 'jogo' || p.fase === 'parado'); i++) passo(p);
      return;
    }
    case 'retomarIntervalo': if (!p || p.fase !== 'intervalo') return falhar('A partida não está no intervalo'); return iniciarSegundoTempo(p);
    case 'simularAteFim': if (!p) return falhar('Não há partida em andamento'); return jogarAteFim(p);
    case 'substituir': if (!p) return falhar('Não há partida em andamento'); exigir(vetoAoVivo(e, c.entra)); return exigir(substituir(p, p.meuTime, c.sai, c.entra));
    case 'decidirLesao': if (!p || p.fase !== 'decisao') return falhar('Não há decisão pendente'); if (c.entra) exigir(vetoAoVivo(e, c.entra)); return exigir(resolverLesao(p, p.decisaoDe, c.entra));
    case 'gritar': if (!p) return falhar('Não há partida em andamento'); return exigir(gritar(p, p.meuTime, c.grito));
    case 'ajustarAoVivo': if (!p) return falhar('Não há partida em andamento'); Object.assign(p.times[p.meuTime].tatica, c.mudanca); return;
    case 'fecharRodada': {
      if (!p) return falhar('Jogue a partida da rodada primeiro');
      if (p.fase !== 'fim') return falhar('A partida ainda não terminou');
      fecharRodada(e);
      avisos.push({ tipo: 'autosave', texto: 'Rodada concluída' });
      return;
    }
    case 'virarTemporada': if (e.fase !== 'entressafra') return falhar('A temporada só vira depois da 38ª rodada'); virarTemporada(e); escalarAuto(e); avisos.push({ tipo: 'autosave', texto: `Temporada ${e.temporada} iniciada` }); return;

    /* ---- Tática ---- */
    case 'definirFormacao': {
      t.formacao = c.formacao; t.pontos = pontosDe(c.formacao);
      // Mantém os mesmos onze, redistribuídos nas novas vagas.
      const onze = t.titulares.flatMap((x) => (x && e.jogadores[x] ? [e.jogadores[x]!] : [])), x = escalar(t, onze);
      t.titulares = x.titulares;
      return certo(`Formação alterada para ${c.formacao}`);
    }
    case 'definirTatica': Object.assign(t, c.mudanca); return;
    case 'escalarAuto': escalarAuto(e); return certo('Melhor time disponível escalado');
    case 'escalar': {
      if (!(c.vaga >= 0 && c.vaga < 11)) return falhar('Vaga inválida');
      const atual = t.titulares[c.vaga] ?? null;
      if (c.jogador === null) { t.titulares[c.vaga] = null; return; }
      const j = doElenco(c.jogador);
      exigir(motivo(j.sobrenome, impedimento(j, id, jogoDoClube(e, id)?.adversario ?? null)));
      const de = t.titulares.indexOf(c.jogador);
      if (de >= 0) t.titulares[de] = atual;
      else if (t.banco.includes(c.jogador)) t.banco = atual ? t.banco.map((x) => (x === c.jogador ? atual : x)) : t.banco.filter((x) => x !== c.jogador);
      else if (atual && t.banco.length < TAM_BANCO) t.banco.push(atual);
      t.titulares[c.vaga] = c.jogador;
      return;
    }
    case 'definirBanco': {
      if (!c.dentro) { t.banco = t.banco.filter((x) => x !== c.jogador); return; }
      const j = doElenco(c.jogador);
      exigir(motivo(j.sobrenome, impedimento(j, id, jogoDoClube(e, id)?.adversario ?? null)));
      if (t.titulares.includes(c.jogador)) return falhar('O atleta já é titular');
      if (t.banco.includes(c.jogador)) return;
      if (t.banco.length >= TAM_BANCO) return falhar(`O banco comporta ${TAM_BANCO} atletas`);
      t.banco.push(c.jogador);
      return;
    }
    case 'moverVaga': {
      if (!(c.vaga >= 0 && c.vaga < 11) || !Number.isFinite(c.ponto.x + c.ponto.y)) return falhar('Vaga inválida');
      if (c.vaga === 0) return falhar('O goleiro não pode sair do gol');
      t.pontos[c.vaga] = { x: Math.round(limitar(c.ponto.x, 0.12, 0.86) * 1000) / 1000, y: Math.round(limitar(c.ponto.y, 0.06, 0.94) * 1000) / 1000 };
      return;
    }
    case 'definirFuncao': if (c.jogador) doElenco(c.jogador); t[c.funcao] = c.jogador; return;
    case 'instruir': doElenco(c.jogador); t.individuais[c.jogador] = { ...INSTRUCAO_NEUTRA, ...t.individuais[c.jogador], ...c.instrucao }; return;
    case 'definirTreino': meu.foco = c.foco; return certo('Foco de treino atualizado');

    /* ---- Clube ---- */
    case 'promoverBase': { const j = doElenco(c.jogador); if (!j.base) return falhar('O atleta já está no elenco principal'); if (principais(e, id).length >= MAX_ELENCO) return falhar('Elenco cheio'); promover(e, j); return certo(`${nomeJogador(j)} sobe para o elenco principal`); }
    case 'dispensarBase': { const j = doElenco(c.jogador); if (!j.base) return falhar('Só atletas da base podem ser dispensados sem custo'); liberar(e, j); return certo(`${nomeJogador(j)} foi dispensado`); }
    case 'listar': { const j = doElenco(c.jogador); if (j.emprestimo) return falhar('Atleta emprestado não pode ser listado'); j.listado = c.listado; if (c.listado) j.moral = limitar(j.moral - 3, 1, 100); return certo(c.listado ? `${j.sobrenome} está à venda` : `${j.sobrenome} saiu da lista de vendas`); }
    case 'definirPreco': if (!(Number.isFinite(c.preco) && c.preco >= 1 && c.preco <= 2000)) return falhar('O ingresso deve custar entre R$ 1 e R$ 2.000'); meu.estadio.preco = Math.round(c.preco); return certo('Preço do ingresso atualizado');
    case 'iniciarObra': exigir(iniciarObra(e, id, c.obra, c.instalacao, c.lugares)); return certo('Obra iniciada');
    case 'contratarProfissional': {
      if (meu.comissao[c.cargo]) return falhar('Demita o profissional atual antes de contratar outro');
      const n = candidatos(e, c.cargo)[c.indice];
      if (!n) return falhar('Candidato indisponível');
      meu.comissao[c.cargo] = n;
      return certo(`${n.nome} assume como ${ROTULO_CARGO[c.cargo].toLowerCase()}`);
    }
    case 'demitirProfissional': {
      const x = meu.comissao[c.cargo];
      if (!x) return falhar('O cargo já está vago');
      if (meu.fin.saldo < x.salario * 3) return falhar(`Saldo insuficiente para a multa de ${dinheiro(x.salario * 3)}`);
      lancar(e, -x.salario * 3, 'rescisao', { clube: id, desc: `Demissão de ${x.nome} (3 salários)` });
      meu.comissao[c.cargo] = null;
      return certo(`${x.nome} foi demitido. Custo: ${dinheiro(x.salario * 3)}`);
    }
    case 'pedirEmprestimoBancario': {
      const max = limiteCredito(meu.fin);
      if (!(Number.isFinite(c.valor) && c.valor > 0)) return falhar('Informe um valor');
      if (c.valor > max) return falhar(`O limite de crédito disponível é de ${dinheiro(max)}`);
      meu.fin.divida += Math.round(c.valor);
      lancar(e, c.valor, 'emprestimoBancario', { clube: id, desc: 'Empréstimo bancário (juros de 14% ao ano)' });
      return certo(`${dinheiro(c.valor)} creditados`);
    }
    case 'amortizarDivida': {
      const v = Math.min(c.valor, meu.fin.divida);
      if (!(v > 0)) return falhar('Não há dívida a pagar');
      if (v > meu.fin.saldo) return falhar('Saldo insuficiente');
      amortizar(e, id, v);
      return certo(`${dinheiro(v)} da dívida quitados`);
    }

    /* ---- Mercado ---- */
    case 'proporCompra': return resolver(neg.proporCompra(e, c), avisos);
    case 'proporEmprestimo': return resolver(neg.proporEmprestimo(e, c), avisos);
    case 'exercerOpcao': return resolver(neg.exercerOpcao(e, c.jogador), avisos);
    case 'contratarLivre': return resolver(neg.contratarLivre(e, c.jogador, c.salario, c.anos), avisos);
    case 'renovar': return resolver(neg.renovar(e, c.jogador, c.salario, c.anos), avisos);
    case 'rescindir': return resolver(neg.rescindir(e, c.jogador), avisos);
    case 'oferecerEmprestimo': return resolver(neg.oferecerEmprestimo(e, c.jogador, c.salarioPct, c.veto), avisos);
    case 'responderProposta': return resolver(neg.responderProposta(e, c.id, c.resposta, c.valor), avisos);

    /* ---- Bastidores ---- */
    case 'prometer': exigir(prometer(e, c.promessa, c.destinatario, c.alvo, c.prazo, c.ref)); return certo('Promessa registrada. Ela será cobrada no prazo');
    case 'responderColetiva': exigir(responderColetiva(e, c.indice)); avisos.push({ tipo: 'info', texto: e.coletiva!.consequencia }); return;
    case 'lerMensagem': { const m = e.mensagens.find((x) => x.id === c.id); if (m) m.lida = true; return; }
    case 'lerTodas': for (const m of e.mensagens) m.lida = true; return;
    case 'acaoMensagem': {
      const m = e.mensagens.find((x) => x.id === c.id), a = m?.acoes?.[c.indice];
      if (!m || !a) return falhar('Ação indisponível');
      if (m.resolvida) return falhar('Você já resolveu este assunto');
      executar(e, a.comando, avisos);
      m.lida = true;
      if (!avisos.some((x) => x.tipo === 'erro')) m.resolvida = a.rotulo;
      return;
    }
    case 'assumirClube': {
      if (e.fase !== 'demitido') return falhar('Você já tem um clube');
      if (!e.usuario.ofertas.includes(c.clube)) return falhar('Este clube não fez proposta');
      trocarTreinador(e, id);
      meu.fin.livro = [];
      e.usuario.clube = c.clube;
      e.usuario.ofertas = [];
      e.usuario.pressao = 20;
      e.promessas = []; e.propostas = []; e.negociacoes = {}; e.coletiva = null;
      const novo = e.clubes[c.clube]!;
      novo.diretoria.confianca = 60;
      e.usuario.historico.push({ t: e.temporada, clube: c.clube, divisao: Math.floor(e.ligas.findIndex((l) => l.includes(c.clube)) % 3) + 1, pos: 0, evento: 'Contratado' });
      e.fase = e.rodada > 38 ? 'entressafra' : 'rodada';
      escalarAuto(e);
      mensagem(e, 'boasvindas', `Bem-vindo a ${nomeClube(e, c.clube)}`, `A diretoria espera o ${novo.diretoria.meta}º lugar ou melhor.`);
      return certo(`Você é o novo treinador de ${nomeClube(e, c.clube)}`);
    }
  }
}
const motivo = (nome: string, m: string | null): string | null => (m ? `${nome} ${m}` : null);
/** O banco já nasce filtrado, mas o veto é conferido de novo no momento da troca. */
function vetoAoVivo(e: Estado, entra: string): string | null {
  const p = e.partida!, j = e.jogadores[entra];
  return j ? motivo(j.sobrenome, impedimento(j, e.usuario.clube, p.meuTime === 0 ? p.fora : p.casa)) : 'Atleta não encontrado';
}
export { montarBanco };
