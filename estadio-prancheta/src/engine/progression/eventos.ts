/** Etapa "Mensagens": acontecimentos que nascem de condições reais do clube. */
import { impedimento } from '../matches/elegibilidade';
import type { Estado, Jogador } from '../core/tipos';
import { dinheiro, limitar } from '../core/util';
import { mensagem, nomeClube, nomeJogador, recente } from '../core/mensagens';
import { jogoDoClube } from '../competitions/calendario';
import { posicaoDoClube } from '../competitions/classificacao';
import { statusFinanceiro } from '../economy/financas';
import { principais, salarioExigido } from '../transfers/base';
import { gerarColetiva } from '../clubs/coletivas';

export function gerarMensagens(e: Estado): void {
  if (e.fase === 'demitido') return;
  const id = e.usuario.clube, c = e.clubes[id]!, l = principais(e, id), abs = e.temporada * 38 + e.rodada;
  for (const j of l) {
    if (j.moral < 34) {
      if (!j.insatisfeitoDesde) j.insatisfeitoDesde = abs;
      if (!recente(e, 'insatisfeito', 7, j.id)) {
        const pouco = j.recentes.length >= 4 && j.recentes.filter(Boolean).length <= 1;
        mensagem(e, 'insatisfeito', `${j.sobrenome} está insatisfeito`, `${nomeJogador(j)} ${pouco ? 'reclama de falta de oportunidades: atuou em só ' + j.recentes.filter(Boolean).length + ' dos últimos ' + j.recentes.length + ' jogos' : 'está abatido com a fase do time'}. Moral em ${Math.round(j.moral)}%.`, {
          jogador: j.id, acoes: [{ rotulo: 'Prometer 3 jogos como titular', comando: { tipo: 'prometer', promessa: 'titularidade', destinatario: { tipo: 'jogador', id: j.id }, alvo: 3, prazo: 6, ref: j.id } }, { rotulo: 'Colocar à venda', comando: { tipo: 'listar', jogador: j.id, listado: true } }],
        });
      }
    } else j.insatisfeitoDesde = 0;
    if (e.rodada >= 20 && e.rodada % 6 === 2 && j.contratoAte === e.temporada && !j.emprestimo && j.ovr >= e.forca[id]! - 5 && !recente(e, 'renovacao', 12, j.id)) {
      const s = salarioExigido(e, j, id, true), anos = j.idade >= 33 ? 1 : 3;
      mensagem(e, 'renovacao', `Contrato de ${j.sobrenome} no fim`, `O vínculo de ${nomeJogador(j)} termina nesta temporada. O agente propõe ${anos} temporada(s) por ${dinheiro(s)}/mês. Sem acordo, ele sai de graça.`, { jogador: j.id, acoes: [{ rotulo: `Renovar por ${anos}`, comando: { tipo: 'renovar', jogador: j.id, salario: s, anos } }] });
    }
  }
  disputaPorVaga(e, l);
  const joia = (e.elencos[id] ?? []).map((x) => e.jogadores[x]!).filter((j) => j.base && (j.ovr >= e.forca[id]! - 8 || j.pot >= e.forca[id]! + 6)).sort((a, b) => b.pot - a.pot)[0];
  if (joia && !recente(e, 'revelacao', 38, joia.id) && !recente(e, 'revelacao', 4)) mensagem(e, 'revelacao', `Jovem revelação: ${joia.sobrenome}`, `${nomeJogador(joia)}, ${joia.idade} anos (${joia.pos}), chama a atenção na base. O coordenador recomenda dar uma chance no elenco principal.`, { jogador: joia.id, acoes: [{ rotulo: 'Promover ao principal', comando: { tipo: 'promoverBase', jogador: joia.id } }] });
  const s = statusFinanceiro(c.fin);
  if (s === 'crise' && !recente(e, 'crise', 8)) mensagem(e, 'crise', 'Crise financeira', `O saldo é de ${dinheiro(c.fin.saldo)} com dívida de ${dinheiro(c.fin.divida)}. Venda atletas, reduza a folha ou renegocie antes da próxima fiscalização.`);
  if (c.torcida.humor < 28 && !recente(e, 'torcida', 7)) { c.diretoria.confianca = limitar(c.diretoria.confianca - 2, 0, 100); mensagem(e, 'torcida', 'Protesto da torcida', `Torcedores cobram reação na porta do estádio. O humor da arquibancada caiu para ${Math.round(c.torcida.humor)}% e já afeta a bilheteria.`); }
  if (c.torcida.humor > 82 && !recente(e, 'torcida', 12)) mensagem(e, 'torcida', 'Torcida em festa', `Humor da arquibancada em ${Math.round(c.torcida.humor)}%: a procura por ingressos cresceu.`);
  const forma = e.campanhas[id]!.forma, pos = posicaoDoClube(e, id);
  if (/VVVV$/.test(forma) && !recente(e, 'imprensa', 6)) mensagem(e, 'imprensa', 'Imprensa se rende à fase', `Quatro vitórias seguidas colocam ${nomeClube(e, id)} em ${pos}º e nas capas dos jornais.`);
  if (/DDDD$/.test(forma) && !recente(e, 'imprensa', 6)) mensagem(e, 'imprensa', 'Imprensa questiona o trabalho', `Quatro derrotas seguidas: comentaristas já discutem sua permanência em ${nomeClube(e, id)}.`);
  const prox = jogoDoClube(e, id, e.rodada + 1);
  if (prox) {
    const vetados = l.filter((j) => { const m = impedimento(j, id, prox.adversario); return m !== null && m.startsWith('vetado'); });
    if (vetados.length) mensagem(e, 'veto', 'Veto na próxima rodada', `${vetados.map((j) => j.sobrenome).join(', ')} não pode(m) enfrentar ${nomeClube(e, prox.adversario)}, dono do passe.`);
  }
  if (e.rodada === 33) {
    const saem = (e.elencos[id] ?? []).map((x) => e.jogadores[x]!).filter((j) => j.base && j.idade >= 19);
    if (saem.length) mensagem(e, 'base', 'Decisão sobre a base', `${saem.map((j) => j.sobrenome).join(', ')} completa(m) 20 anos na virada e deixa(m) o clube se não for(em) promovido(s).`);
  }
  gerarColetiva(e);
}
function disputaPorVaga(e: Estado, l: Jogador[]): void {
  if (recente(e, 'disputa', 9)) return;
  for (const a of l) {
    if (a.lesao || a.recentes.length < 5 || a.recentes.filter(Boolean).length > 1) continue;
    const b = l.find((x) => x !== a && x.pos === a.pos && x.recentes.filter(Boolean).length >= 4 && a.ovr > x.ovr + 0.4);
    if (!b) continue;
    mensagem(e, 'disputa', `Disputa por vaga: ${a.sobrenome} x ${b.sobrenome}`, `${nomeJogador(a)} (${Math.round(a.ovr)}) está no banco enquanto ${nomeJogador(b)} (${Math.round(b.ovr)}) joga como ${b.pos}. O vestiário percebe.`, { jogador: a.id });
    return;
  }
}
