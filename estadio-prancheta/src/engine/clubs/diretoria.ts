import { fluxo } from '../core/rng';
import { LISTA_FORMACOES, pontosDe } from '../tactics/formacoes';
import type { Estado, ResultadoPartida } from '../core/tipos';
import { limitar } from '../core/util';
import { mensagem, noticia, nomeClube, recente } from '../core/mensagens';
import { posicaoDoClube } from '../competitions/classificacao';
import { ligaDoClube } from '../competitions/calendario';
import { statusFinanceiro } from '../economy/financas';
import { gerarNomePessoa } from '../world/nomes';
import { PAISES } from '../world/paises';
import { nivelPorForca } from './comissao';

/** Pontos esperados numa partida, dada a diferença de força. */
export const pontosEsperados = (minha: number, outra: number, casa: boolean): number => 3 / (1 + Math.exp(-((minha - outra + (casa ? 2.2 : -2.2)) * 0.13 - 0.1)));

/** Torcida e confiança reagem ao placar. */
export function reagirAoResultado(e: Estado, r: ResultadoPartida): void {
  for (const id of [r.casa, r.fora]) {
    const c = e.clubes[id]!, adv = id === r.casa ? r.fora : r.casa, saldo = id === r.casa ? r.gc - r.gf : r.gf - r.gc;
    const dif = (saldo > 0 ? 3 : saldo === 0 ? 1 : 0) - pontosEsperados(e.forca[id]!, e.forca[adv]!, id === r.casa);
    const meu = id === e.usuario.clube;
    c.torcida.humor = limitar(c.torcida.humor + dif * 2.6 + (58 - c.torcida.humor) * 0.03, 0, 100);
    const pressao = meu && dif < 0 ? 1 + e.usuario.pressao / 250 : 1;
    c.diretoria.confianca = limitar(c.diretoria.confianca + dif * (dif < 0 ? 1.7 - c.diretoria.paciencia * 0.009 : 1.5) * pressao, 0, 100);
    if (meu) e.usuario.pressao = limitar(e.usuario.pressao - dif * 3 + (30 - e.usuario.pressao) * 0.05, 0, 100);
  }
}

/** Etapa "Diretoria": meta, contas, avisos, demissões e troca de treinadores rivais. */
export function avaliarDiretorias(e: Estado): void {
  for (const k in e.clubes) {
    const c = e.clubes[k]!, d = c.diretoria, meu = c.id === e.usuario.clube;
    if (e.rodada >= 6) d.confianca = limitar(d.confianca + limitar((d.meta - posicaoDoClube(e, c.id)) * 0.07, -0.8, 0.5) * (0.6 + d.ambicao / 125), 0, 100);
    const s = statusFinanceiro(c.fin);
    if (s === 'crise') d.confianca = limitar(d.confianca - 0.7, 0, 100);
    else if (s === 'apertado') d.confianca = limitar(d.confianca - 0.15, 0, 100);
    const limite = 20 - d.paciencia * 0.14;
    if (meu) {
      if (d.confianca < limite && e.rodada >= 8) { demitirUsuario(e); continue; }
      if (d.confianca < 30 && !recente(e, 'diretoria', 5)) mensagem(e, 'diretoria', 'Reunião com a diretoria', `A confiança caiu para ${Math.round(d.confianca)}%. A meta é terminar em ${d.meta}º e o time está em ${posicaoDoClube(e, c.id)}º. Se cair abaixo de ${Math.round(limite)}%, você será demitido.`);
    } else if (d.confianca < limite + 6 && e.rodada >= 6 && e.temporada * 38 + e.rodada - c.treinador.desde > 8) trocarTreinador(e, c.id);
  }
}
export function trocarTreinador(e: Estado, clube: number): void {
  const c = e.clubes[clube]!, rng = fluxo(e.seed, e.temporada, e.rodada, 'treinador', clube), antigo = c.treinador.nome;
  const n = gerarNomePessoa(rng, PAISES[e.pais]!.cultura);
  c.treinador = { nome: `${n.nome} ${n.sobrenome}`, nivel: Math.round(limitar(nivelPorForca(e.reputacao[clube]!) + rng.gauss(0.5, 2.5), 1, 20)), desde: e.temporada * 38 + e.rodada };
  const f = rng.pick(LISTA_FORMACOES);
  c.tatica = { ...c.tatica, formacao: f, pontos: pontosDe(f), estilo: rng.pick(['equilibrado', 'posse', 'contra', 'direto'] as const), bloco: rng.pick(['alta', 'medio', 'medio', 'baixo'] as const) };
  c.diretoria.confianca = 55;
  for (const id of e.elencos[clube] ?? []) { const j = e.jogadores[id]!; j.moral = limitar(j.moral + 6, 1, 100); }
  noticia(e, `${nomeClube(e, clube)} demite ${antigo} e anuncia ${c.treinador.nome}.`);
  if (ligaDoClube(e, clube) === ligaDoClube(e, e.usuario.clube)) mensagem(e, 'treinador', 'Rival troca de treinador', `${nomeClube(e, clube)} demitiu ${antigo}. ${c.treinador.nome} chega com o ${f} e estilo ${c.tatica.estilo}.`, { clube });
}
function demitirUsuario(e: Estado): void {
  const id = e.usuario.clube, liga = ligaDoClube(e, id);
  e.usuario.historico.push({ t: e.temporada, clube: id, divisao: (liga % 3) + 1, pos: posicaoDoClube(e, id), evento: 'Demitido' });
  e.usuario.reputacao = limitar(e.usuario.reputacao - 8, 5, 100);
  e.fase = 'demitido';
  mensagem(e, 'demissao', 'Você foi demitido', `A diretoria de ${nomeClube(e, id)} perdeu a confiança no seu trabalho.`);
  // Ofertas: clubes de reputação igual ou menor, os que mais precisam de um novo comando.
  e.usuario.ofertas = Object.values(e.clubes).filter((c) => c.id !== id && e.reputacao[c.id]! <= e.reputacao[id]! + 1).sort((a, b) => a.diretoria.confianca - b.diretoria.confianca || a.id - b.id).slice(0, 4).map((c) => c.id);
  if (!e.usuario.ofertas.length) e.usuario.ofertas = Object.values(e.clubes).filter((c) => c.id !== id).sort((a, b) => e.reputacao[a.id]! - e.reputacao[b.id]!).slice(0, 3).map((c) => c.id);
}
