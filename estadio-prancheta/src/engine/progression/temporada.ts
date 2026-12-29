import { fluxo } from '../core/rng';
import type { Estado, Jogador } from '../core/tipos';
import { dinheiro, limitar, media, redondo } from '../core/util';
import { mensagem, nomeClube, nomeJogador, noticia } from '../core/mensagens';
import { garantirElenco } from '../ai/mercado';
import { ESTRATEGIAS } from '../ai/perfis';
import { capacidadeRef } from '../clubs/estadio';
import { nivelCargo } from '../clubs/comissao';
import { trocarTreinador } from '../clubs/diretoria';
import { aplicarAcessos } from '../competitions/acessos';
import { divisaoDoClube } from '../competitions/calendario';
import { pontos, tabela } from '../competitions/classificacao';
import { fecharBalanco, orcamentoAnual, PARTES, statusFinanceiro } from '../economy/financas';
import { lancar } from '../economy/lancar';
import { receitaEstrutural } from '../economy/receita';
import { gerarNewgen } from '../players/gerador';
import { especialidadesDe } from '../players/atributos';
import { principais, salarioExigido } from '../transfers/base';
import { arquivarTemporada, devolver, liberar, revalorizar } from '../transfers/transferir';
import { campanhaVazia } from '../world/gerador';
import { CLUBES_POR_PAIS, paisDoClube, PAISES } from '../world/paises';
import { nomesUsados } from './nomes';

export const forcaDoElenco = (e: Estado, clube: number): number => {
  const l = principais(e, clube).map((j) => j.ovr).sort((a, b) => b - a).slice(0, 16);
  return l.length ? Math.round((media(l.slice(0, 11)) * 0.7 + media(l.slice(11)) * 0.3) * 10) / 10 : 40;
};
export const PREMIO = (pos: number): number => (2.1 - (pos - 1) * 0.116);

function premiarEArquivar(e: Estado): void {
  e.campeoes.push({ t: e.temporada, ligas: e.ligas.map((_, l) => tabela(e, l)[0]!) });
  for (let d = 0; d < 3; d++) {
    const t = tabela(e, e.pais * 3 + d);
    t.forEach((id, i) => {
      const c = e.clubes[id]!, pos = i + 1;
      lancar(e, redondo(c.fin.receitaBase * PARTES.premiacao * PREMIO(pos)), 'premiacao', { clube: id, desc: `Premiação: ${pos}º lugar na D${d + 1}` });
      c.historico.push({ t: e.temporada, divisao: d + 1, pos, pts: pontos(e.campanhas[id]!) });
      // Cumprir ou não a meta pesa na avaliação anual.
      c.diretoria.confianca = limitar(c.diretoria.confianca + limitar((c.diretoria.meta - pos) * 1.6, -18, 18) + (c.fin.saldo >= c.diretoria.metaFinanceira ? 3 : -4), 0, 100);
    });
    const jog = t.flatMap((id) => principais(e, id));
    const art = jog.slice().sort((a, b) => b.est.g - a.est.g || a.est.j - b.est.j || (a.id < b.id ? -1 : 1))[0];
    const craque = jog.filter((j) => j.est.j >= 20).sort((a, b) => b.est.somaNota / b.est.j - a.est.somaNota / a.est.j || (a.id < b.id ? -1 : 1))[0];
    const joia = jog.filter((j) => j.est.j >= 12 && j.idade <= 21).sort((a, b) => b.est.somaNota / b.est.j - a.est.somaNota / a.est.j || (a.id < b.id ? -1 : 1))[0];
    if (art && art.est.g > 0) { art.premios.push(`${e.temporada}: artilheiro da D${d + 1} (${art.est.g} gols)`); e.artilharia.push({ t: e.temporada, divisao: d + 1, jogador: art.id, nome: nomeJogador(art), clube: art.clube, gols: art.est.g }); }
    if (craque) craque.premios.push(`${e.temporada}: craque da D${d + 1}`);
    if (joia) joia.premios.push(`${e.temporada}: revelação da D${d + 1}`);
    noticia(e, `${nomeClube(e, t[0]!)} é campeão da D${d + 1}.${art ? ` Artilheiro: ${nomeJogador(art)}, ${art.est.g} gols.` : ''}`);
  }
  const id = e.usuario.clube, h = e.clubes[id]!.historico, u = h[h.length - 1]!;
  const meta = e.clubes[id]!.diretoria.meta;
  e.usuario.reputacao = limitar(e.usuario.reputacao + limitar((meta - u.pos) * 0.7, -6, 8) + (u.pos === 1 ? 5 : 0), 1, 100);
  e.usuario.historico.push({ t: e.temporada, clube: id, divisao: u.divisao, pos: u.pos, evento: u.pos === 1 ? 'Campeão' : u.divisao > 1 && u.pos <= 4 ? 'Acesso' : u.divisao < 3 && u.pos > 16 ? 'Rebaixado' : u.pos <= meta ? 'Meta cumprida' : 'Meta não cumprida' });
}

function envelhecerEAposentar(e: Estado): void {
  const aposentar: Jogador[] = [];
  for (const id in e.jogadores) {
    const j = e.jogadores[id]!, rng = fluxo(e.seed, e.temporada, 39, 'virada', id);
    arquivarTemporada(e, j);
    if (j.carreira.length > 25) j.carreira.shift();
    const jogou = j.carreira[j.carreira.length - 1]?.t === e.temporada ? j.carreira[j.carreira.length - 1]! : null;
    j.idade++;
    j.amarelos = 0; j.suspensao = 0; j.fadiga = Math.round(j.fadiga * 0.2); j.condicao = 100; j.recentes = [];
    if (j.lesao) { j.lesao.rodadas -= 6; if (j.lesao.rodadas <= 0) j.lesao = null; }
    // Potencial não é destino: boas temporadas elevam, estagnação reduz.
    if (j.idade <= 25) {
      if (jogou && jogou.j >= 20 && jogou.nota >= 7 && rng.chance(0.25)) j.pot = Math.min(96, j.pot + rng.int(1, 2));
      else if (!j.base && (!jogou || jogou.j < 6) && j.idade >= 21 && rng.chance(0.4)) j.pot = Math.max(Math.ceil(j.ovr), j.pot - rng.int(1, 2));
    } else if (j.idade >= 30) j.pot = Math.ceil(j.ovr);
    // Persistentes no exterior evoluem de forma resumida, uma vez por ano.
    if (j.clube >= 0 && !e.clubes[j.clube]) {
      const d = j.idade <= 26 ? Math.round((j.pot - j.ovr) * 0.25) : j.idade >= 31 ? -Math.round((j.idade - 29) ** 1.15 * 0.55) : 0;
      if (d) { j.atr = j.atr.map((x) => limitar(x + d, 1, 99)); j.ovr = Math.round((j.ovr + d) * 10) / 10; }
      if (j.contratoAte <= e.temporada) j.contratoAte = e.temporada + rng.int(1, 3);
    }
    j.especialidades = especialidadesDe(j.atr, j.ovr, j.pos);
    const gol = j.pos === 'GOL' ? 2 : 0;
    const p = j.idade - gol >= 33 ? (j.idade - gol - 32) * 0.14 + (j.clube < 0 ? 0.35 : 0) : j.clube < 0 ? (j.idade >= 28 ? 0.5 : 0.3) : 0;
    if (j.idade >= 42 || rng.chance(p)) aposentar.push(j);
  }
  for (const j of aposentar) {
    if (j.clube === e.usuario.clube) mensagem(e, 'aposentadoria', `${j.sobrenome} se aposenta`, `${nomeJogador(j)} encerra a carreira aos ${j.idade} anos, com ${j.carreira.reduce((s, c) => s + c.j, 0)} jogos e ${j.carreira.reduce((s, c) => s + c.g, 0)} gols registrados.`);
    if (j.clube >= 0) e.elencos[j.clube] = e.elencos[j.clube]!.filter((x) => x !== j.id); else e.livres = e.livres.filter((x) => x !== j.id);
    delete e.jogadores[j.id];
  }
  // Referências a aposentados são removidas de escalações e funções.
  for (const k in e.clubes) { const t = e.clubes[k]!.tatica; t.titulares = t.titulares.map((x) => (x && e.jogadores[x] ? x : null)); t.banco = t.banco.filter((x) => e.jogadores[x]); for (const f of ['capitao', 'faltas', 'penaltis', 'escanteios'] as const) if (t[f] && !e.jogadores[t[f]!]) t[f] = null; for (const id of Object.keys(t.individuais)) if (!e.jogadores[id]) delete t.individuais[id]; }
}

function encerrarContratos(e: Estado): void {
  for (const id of Object.keys(e.jogadores)) {
    const j = e.jogadores[id]!;
    if (j.clube < 0 || !e.clubes[j.clube]) continue;
    const meu = j.clube === e.usuario.clube;
    if (j.base) {
      if (j.idade >= 20) { if (meu) mensagem(e, 'base', `${j.sobrenome} deixa a base`, `${nomeJogador(j)} completou ${j.idade} anos sem ser promovido e está livre no mercado.`); liberar(e, j); }
      continue;
    }
    if (j.contratoAte > e.temporada) continue;
    const s = ESTRATEGIAS[e.identidades[j.clube]!.perfil], f = e.forca[j.clube]!;
    // Última chance da IA para segurar quem é importante.
    if (!meu && j.idade <= s.renovaAte && j.ovr >= f - 3 && fluxo(e.seed, e.temporada, 39, 'renova', id).chance(0.7)) { j.salario = salarioExigido(e, j, j.clube, true); j.contratoAte = e.temporada + (j.idade >= 31 ? 1 : 2); continue; }
    if (meu) mensagem(e, 'contrato', `${j.sobrenome} sai de graça`, `O contrato de ${nomeJogador(j)} terminou e não foi renovado.`, { jogador: j.id });
    liberar(e, j);
  }
}

function novaSafra(e: Estado): void {
  const usados = nomesUsados(e);
  // Âncora: se o nível médio do país sobe acima do histórico, a safra vem mais fraca (e vice-versa).
  // Sem isso, reputação → safra → força → reputação se realimenta e inflaciona o futebol ao longo das décadas.
  const lista = Object.keys(e.clubes).map(Number), ajuste = limitar((media(lista.map((id) => forcaDoElenco(e, id))) - media(lista.map((id) => e.identidades[id]!.forcaBase)) + 0.4) * 3, -6, 12);
  for (const k in e.clubes) {
    const c = e.clubes[k]!, rng = fluxo(e.seed, e.temporada, 39, 'newgens', c.id);
    const nivel = (c.instalacoes.base * 2 + c.instalacoes.recrutamento + nivelCargo(c, 'coordenador')) / 4;
    const n = 2 + (rng.chance(c.instalacoes.recrutamento / 20) ? 1 : 0) + (rng.chance(0.2) ? 1 : 0), nomes: string[] = [];
    for (let i = 0; i < n; i++) {
      const id = `n${c.id}-${e.temporada}-${i}`, j = gerarNewgen(rng, id, c.id, e.pais, e.reputacao[c.id]! - ajuste, nivel, e.temporada, usados);
      e.jogadores[id] = j;
      (e.elencos[c.id] ??= []).push(id);
      nomes.push(`${nomeJogador(j)} (${j.pos}, ${j.idade})`);
    }
    if (c.id === e.usuario.clube) mensagem(e, 'safra', 'Nova safra da base', `Chegaram: ${nomes.join(', ')}.`);
  }
}

function atualizarReputacoes(e: Estado, posicoes: Map<number, number>): void {
  for (let id = 0; id < e.identidades.length; id++) {
    const pos = posicoes.get(id)!, rng = fluxo(e.seed, e.temporada, 39, 'reputacao', id);
    if (e.clubes[id]) {
      e.forca[id] = forcaDoElenco(e, id);
      e.reputacao[id] = Math.round((e.reputacao[id]! * 0.72 + e.forca[id]! * 0.28 + (10.5 - pos) * 0.07) * 10) / 10;
    } else {
      const pais = PAISES[paisDoClube(id)]!, div = Math.floor((e.ligas.findIndex((l) => l.includes(id))) % 3);
      const alvo = e.identidades[id]!.forcaBase * 0.6 + (pais.forcaMedia - div * 7.5) * 0.4;
      e.forca[id] = Math.round((e.forca[id]! + (alvo - e.forca[id]!) * 0.25 + (10.5 - pos) * 0.05 + rng.gauss(0, 0.9)) * 10) / 10;
      e.reputacao[id] = Math.round((e.reputacao[id]! * 0.75 + e.forca[id]! * 0.25) * 10) / 10;
    }
  }
}

function atualizarReceitas(e: Estado): void {
  const pais = PAISES[e.pais]!;
  for (let d = 0; d < 3; d++) {
    const liga = e.ligas[e.pais * 3 + d]!, ordem = liga.slice().sort((a, b) => e.forca[b]! - e.forca[a]! || a - b), nivel = pais.forcaMedia - d * 7.5;
    for (const id of liga) {
      const c = e.clubes[id]!, f = c.fin, s = c.estadio, meu = id === e.usuario.clube;
      // Insolvência: os donos cobrem a maior parte do rombo, mas cobram a conta em confiança.
      if (f.saldo < -0.08 * f.receitaBase) {
        const v = redondo(-f.saldo * 0.85);
        lancar(e, v, 'aporte', { clube: id, desc: 'Aporte emergencial dos proprietários' });
        f.divida = Math.round(f.divida * 0.8);
        c.diretoria.confianca = limitar(c.diretoria.confianca - 15, 0, 100);
        if (meu) mensagem(e, 'crise', 'Aporte emergencial', `Os proprietários injetaram ${dinheiro(v)} para evitar a insolvência. A confiança no seu trabalho caiu.`);
      }
      fecharBalanco(e, c);
      f.receitaBase = redondo(receitaEstrutural(e.reputacao[id]! * 0.65 + nivel * 0.35, pais.multFinanceiro));
      f.orcamento = orcamentoAnual(f, meu ? 0.7 : ESTRATEGIAS[e.identidades[id]!.perfil].ousadia);
      const ref = capacidadeRef(e.reputacao[id]!), antigo = s.precoRef;
      s.capacidadeRef = Math.round(s.capacidadeRef * 0.5 + ref * 0.5);
      s.precoRef = limitar(Math.round((f.receitaBase * 0.25) / 19 / (s.capacidadeRef * 0.62)), 8, 400);
      if (!meu) s.preco = s.ultimoPublico >= s.capacidade * 0.97 ? Math.round(s.precoRef * 1.12) : s.precoRef;
      else if (s.preco === antigo) s.preco = s.precoRef;
      c.diretoria.meta = limitar(ordem.indexOf(id) + 1 - Math.round(c.diretoria.ambicao / 45), 1, d === 2 ? 14 : 16);
      c.diretoria.metaFinanceira = statusFinanceiro(f) === 'crise' ? Math.round(f.saldo * 0.5) : 0;
      c.diretoria.confianca = limitar(c.diretoria.confianca * 0.6 + 60 * 0.4, 25, 90);
      c.torcida.humor = limitar(c.torcida.humor * 0.6 + 60 * 0.4, 20, 90);
      if (!meu && c.diretoria.confianca < 36) trocarTreinador(e, id);
    }
  }
}

/** Virada da temporada, na ordem do projeto. Parcelas, dívidas e cláusulas permanecem intactas. */
export function virarTemporada(e: Estado): void {
  const divisaoAntes = divisaoDoClube(e, e.usuario.clube);
  premiarEArquivar(e);
  const posicoes = new Map<number, number>();
  e.ligas.forEach((_, l) => tabela(e, l).forEach((c, i) => posicoes.set(c, i + 1)));
  const { ligas, movimentos } = aplicarAcessos(e.ligas, e.campanhas);
  for (const id in e.jogadores) if (e.jogadores[id]!.emprestimo) devolver(e, e.jogadores[id]!);
  envelhecerEAposentar(e);
  encerrarContratos(e);
  novaSafra(e);
  for (const k in e.clubes) { const c = Number(k), novos = garantirElenco(e, c, c === e.usuario.clube ? 16 : 21); if (c === e.usuario.clube && novos.length) mensagem(e, 'elenco', 'Elenco completado', `Para cumprir o mínimo de 16 atletas, subiram: ${novos.map(nomeJogador).join(', ')}.`); }
  e.ligas = ligas;
  atualizarReputacoes(e, posicoes);
  atualizarReceitas(e);
  e.campanhas = e.campanhas.map(campanhaVazia);
  e.resultados = [];
  e.negociacoes = {};
  e.propostas = [];
  for (const p of e.promessas) if (p.status === 'ativa') p.status = 'quebrada';
  e.coletiva = null;
  e.temporada++;
  e.rodada = 1;
  e.fase = 'rodada';
  for (const id in e.jogadores) revalorizar(e, e.jogadores[id]!);
  const depois = divisaoDoClube(e, e.usuario.clube);
  for (const m of movimentos) if (Math.floor(m.clube / CLUBES_POR_PAIS) === e.pais && m.para < m.de) noticia(e, `${nomeClube(e, m.clube)} sobe para a D${m.para}.`);
  const c = e.clubes[e.usuario.clube]!;
  mensagem(e, 'temporada', `Temporada ${e.temporada}`, `${depois < divisaoAntes ? `Acesso conquistado: o clube joga a D${depois}. ` : depois > divisaoAntes ? `Rebaixamento confirmado: o clube joga a D${depois}. ` : ''}A diretoria espera o ${c.diretoria.meta}º lugar ou melhor.`);
}
