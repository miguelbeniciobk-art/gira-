import type { Estado, Placar } from '../core/tipos';
import { mensagem } from '../core/mensagens';
import { avaliarDiretorias } from '../clubs/diretoria';
import { processarObras } from '../clubs/obras';
import { cobrarPromessas, registrarObra } from '../clubs/promessas';
import { publicoDaPartida } from '../clubs/publico';
import { atualizarGrupos } from '../clubs/vestiario';
import { jogoDoClube, rodadaDaLiga } from '../competitions/calendario';
import { registrarPlacar, tabela } from '../competitions/classificacao';
import { fiscalizar, pagarParcelas, processarFinancas } from '../economy/financas';
import { garantirAptos, mercadoIA } from '../ai/mercado';
import { resultadoLod1 } from '../matches/lod1';
import { simularLod2 } from '../matches/lod2';
import { aplicarLod3 } from '../matches/lod3';
import { TOTAL_LIGAS } from '../world/paises';
import { gerarMensagens } from './eventos';
import { aplicarResultado, recuperarLesoes } from './posPartida';
import { treinar } from './treino';

const jogosDe = (e: Estado): Placar[] => {
  const u = e.resultados[e.resultados.length - 1];
  if (u && u.t === e.temporada && u.r === e.rodada) return u.jogos;
  const n = { t: e.temporada, r: e.rodada, jogos: [] as Placar[] };
  e.resultados.push(n);
  return n.jogos;
};
function partidaDoUsuario(e: Estado): void {
  const p = e.partida!, r = resultadoLod1(p);
  jogosDe(e).push({ casa: r.casa, fora: r.fora, gc: r.gc, gf: r.gf, publico: p.publico });
  aplicarResultado(e, r, p.publico);
  e.ultimaPartida = r;
  e.partida = null;
}
function simulacaoNacional(e: Estado): void {
  const u = e.ultimaPartida!, jogos = jogosDe(e);
  // Todos os confrontos são calculados com o estado de antes da rodada; só depois os efeitos são aplicados.
  const lista: [ReturnType<typeof simularLod2>, number][] = [];
  for (let d = 0; d < 3; d++) for (const [casa, fora] of rodadaDaLiga(e, e.pais * 3 + d)) if (casa !== u.casa) lista.push([simularLod2(e, casa, fora), publicoDaPartida(e, casa, fora)]);
  for (const [r, publico] of lista) { jogos.push({ casa: r.casa, fora: r.fora, gc: r.gc, gf: r.gf, publico }); aplicarResultado(e, r, publico); }
}
function simulacaoInternacional(e: Estado): void {
  for (let l = 0; l < TOTAL_LIGAS; l++) if (Math.floor(l / 3) !== e.pais) for (const [a, b] of rodadaDaLiga(e, l)) { const r = aplicarLod3(e, a, b); registrarPlacar(e, a, b, r.gc, r.gf); }
}
/** As tabelas são derivadas das campanhas; aqui se garante que toda a rodada foi contabilizada. */
function classificacoes(e: Estado): void {
  for (let l = 0; l < TOTAL_LIGAS; l++) for (const c of tabela(e, l)) { const x = e.campanhas[c]!; if (x.v + x.e + x.d !== e.rodada) throw new Error(`Clube ${c} com jogos faltando na rodada ${e.rodada}`); }
}

/** Ordem exigida pelo projeto. O autosave é pedido à interface por um aviso, pois o motor não acessa armazenamento. */
export const ETAPAS: readonly (readonly [string, (e: Estado) => void])[] = [
  ['Partida do usuário', partidaDoUsuario], ['Simulação nacional', simulacaoNacional], ['Simulação internacional', simulacaoInternacional], ['Classificações', classificacoes],
  ['Lesões', recuperarLesoes], ['Treinamento', treinar], ['Finanças', processarFinancas], ['Fiscalização financeira', fiscalizar], ['Obras', (e) => processarObras(e, (c, o) => registrarObra(e, c, o))],
  ['Parcelas', pagarParcelas], ['Mercado da IA', mercadoIA], ['Promessas', cobrarPromessas], ['Diretoria', (e) => { atualizarGrupos(e); avaliarDiretorias(e); }], ['Mensagens', gerarMensagens],
];
export function fecharRodada(e: Estado): void {
  e.fase = 'rodada';
  for (const [, f] of ETAPAS) f(e);
  e.rodada++;
  if (e.rodada <= 38) for (const k in e.clubes) {
    const c = Number(k), novos = garantirAptos(e, c, jogoDoClube(e, c)!.adversario);
    if (novos.length && c === e.usuario.clube) mensagem(e, 'elenco', 'Base chamada às pressas', `Faltavam atletas aptos para a próxima rodada. Subiram: ${novos.map((j) => j.sobrenome).join(', ')}.`);
  }
  if (e.rodada > 38 && (e.fase as string) !== 'demitido') {
    e.fase = 'entressafra';
    mensagem(e, 'temporada', 'Fim da temporada', 'As 38 rodadas terminaram. Confira o relatório, resolva os contratos e vire a temporada quando estiver pronto.');
  }
}
