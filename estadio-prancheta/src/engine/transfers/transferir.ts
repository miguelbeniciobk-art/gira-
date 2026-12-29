import type { Emprestimo, Estado, Jogador } from '../core/tipos';
import { dinheiro } from '../core/util';
import { mensagem, noticia, nomeClube, nomeJogador } from '../core/mensagens';
import { agendar } from '../economy/financas';
import { lancar } from '../economy/lancar';
import { estVazia } from '../players/gerador';
import { valorDe } from '../players/valor';
import { registrarReforco } from '../clubs/promessas';
import { multDe } from './base';

export function limparDaTatica(e: Estado, clube: number, id: string): void {
  const t = e.clubes[clube]?.tatica;
  if (!t) return;
  t.titulares = t.titulares.map((x) => (x === id ? null : x));
  t.banco = t.banco.filter((x) => x !== id);
  for (const k of ['capitao', 'faltas', 'penaltis', 'escanteios'] as const) if (t[k] === id) t[k] = null;
  delete t.individuais[id];
}
export function arquivarTemporada(e: Estado, j: Jogador): void {
  if (j.est.j > 0) j.carreira.push({ t: e.temporada, clube: j.clube, j: j.est.j, g: j.est.g, a: j.est.a, nota: Math.round((j.est.somaNota / j.est.j) * 100) / 100 });
  j.est = estVazia();
}
function mudarClube(e: Estado, j: Jogador, para: number): void {
  arquivarTemporada(e, j);
  if (j.clube >= 0) { limparDaTatica(e, j.clube, j.id); e.elencos[j.clube] = (e.elencos[j.clube] ?? []).filter((x) => x !== j.id); } else e.livres = e.livres.filter((x) => x !== j.id);
  j.clube = para;
  if (para >= 0) (e.elencos[para] ??= []).push(j.id); else e.livres.push(j.id);
  j.recentes = [];
  j.insatisfeitoDesde = 0;
  j.base = false;
  e.propostas = e.propostas.filter((p) => p.jogador !== j.id);
}
export const revalorizar = (e: Estado, j: Jogador): void => { j.valor = valorDe(j.ovr, j.pot, j.idade, Math.max(0, j.contratoAte - e.temporada + 1), multDe(j.clube >= 0 ? j.clube : e.usuario.clube)); };

export interface Termos { valor: number; parcelas: number; revendaPct: number; salario: number; anos: number }
export const INTERVALO_PARCELAS = 19;
/** Divide um valor em n partes inteiras que somam exatamente o total. */
export function dividir(valor: number, n: number): number[] {
  const p = Math.floor(valor / n);
  return Array.from({ length: n }, (_, i) => (i === 0 ? valor - p * (n - 1) : p));
}

/** Transferência definitiva: pagamentos, parcelas futuras, repasses de revenda e novo contrato. */
export function transferir(e: Estado, j: Jogador, para: number, t: Termos): void {
  const de = j.clube, nome = nomeJogador(j), valor = Math.round(t.valor);
  if (de >= 0 && valor > 0) {
    const pagar = (devedor: number, credor: number, total: number, desc: string): void => {
      dividir(total, t.parcelas).forEach((v, i) => {
        if (v <= 0) return;
        if (i === 0) { lancar(e, -v, 'transferencia', { clube: devedor, desc }); lancar(e, v, 'venda', { clube: credor, desc }); }
        else e.parcelas.push({ id: e.proximoId++, devedor, credor, valor: v, ...agendar(e.temporada, e.rodada, i * INTERVALO_PARCELAS), desc: `${desc} (parcela ${i + 1}/${t.parcelas})` });
      });
    };
    pagar(para, de, valor, `Transferência de ${nome}`);
    for (const c of j.revenda) if (c.clube !== de) {
      pagar(de, c.clube, Math.round((valor * c.pct) / 100), `Repasse de revenda (${c.pct}%) de ${nome}`);
      if (c.clube === e.usuario.clube) mensagem(e, 'revenda', 'Cláusula de revenda paga', `${nomeClube(e, de)} vendeu ${nome} por ${dinheiro(valor)}. O clube tem direito a ${c.pct}%.`, { jogador: j.id });
    }
    const v = e.clubes[de], c = e.clubes[para];
    if (v) v.fin.orcamento += Math.round(valor * 0.6);
    if (c) c.fin.orcamento = Math.max(0, c.fin.orcamento - valor);
  }
  j.revenda = de >= 0 && t.revendaPct > 0 ? [{ clube: de, pct: t.revendaPct }] : [];
  mudarClube(e, j, para);
  j.salario = Math.round(t.salario);
  j.contratoAte = e.temporada + t.anos - 1;
  j.emprestimo = null;
  j.listado = false;
  j.moral = Math.min(90, Math.max(65, j.moral + 8));
  revalorizar(e, j);
  // Clubes estrangeiros sentem ganhos e perdas na força estatística do LOD 3.
  if (de >= 0 && !e.clubes[de]) e.forca[de] = e.forca[de]! - Math.max(0, j.ovr - e.forca[de]! + 3) * 0.05;
  if (!e.clubes[para]) e.forca[para] = e.forca[para]! + Math.max(0, j.ovr - e.forca[para]! + 3) * 0.05;
  if (para === e.usuario.clube) registrarReforco(e, j);
  if (e.clubes[para] && (de === e.usuario.clube || para === e.usuario.clube || valor > 0 || j.ovr > e.forca[para]!)) noticia(e, `${nome} (${j.pos}, ${Math.round(j.ovr)}) ${de >= 0 ? `troca ${nomeClube(e, de)} por` : 'assina com'} ${nomeClube(e, para)}${valor > 0 ? ` por ${dinheiro(valor)}` : ' sem custos'}.`);
}

export function emprestar(e: Estado, j: Jogador, para: number, x: Omit<Emprestimo, 'dono'>): void {
  const dono = j.clube;
  mudarClube(e, j, para);
  j.emprestimo = { dono, ...x };
  j.listado = false;
  j.moral = Math.max(60, j.moral);
  if (para === e.usuario.clube) registrarReforco(e, j);
  noticia(e, `${nomeJogador(j)} (${j.pos}) é emprestado por ${nomeClube(e, dono)} a ${nomeClube(e, para)}${x.veto ? ', com veto para enfrentar o dono' : ''}.`);
}
export function devolver(e: Estado, j: Jogador): void {
  const x = j.emprestimo;
  if (!x) return;
  const de = j.clube;
  mudarClube(e, j, x.dono);
  j.emprestimo = null;
  if (x.dono === e.usuario.clube || de === e.usuario.clube) mensagem(e, 'emprestimo', 'Fim de empréstimo', `${nomeJogador(j)} volta a ${nomeClube(e, x.dono)} após período em ${nomeClube(e, de)}.`, { jogador: j.id });
}
export function devolverVencidos(e: Estado): void {
  for (const id in e.jogadores) { const j = e.jogadores[id]!, x = j.emprestimo; if (x && (x.ateTemporada < e.temporada || (x.ateTemporada === e.temporada && x.ateRodada <= e.rodada))) devolver(e, j); }
}
export function liberar(e: Estado, j: Jogador): void {
  mudarClube(e, j, -1);
  j.revenda = [];
  j.emprestimo = null;
  j.listado = false;
  j.salario = 0;
  revalorizar(e, j);
}
