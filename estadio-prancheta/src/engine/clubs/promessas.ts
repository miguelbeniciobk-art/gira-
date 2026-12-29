import { GRUPOS, type Estado, type Grupo, type Jogador, type Obra, type Promessa, type TipoPromessa } from '../core/tipos';
import { limitar } from '../core/util';
import { mensagem } from '../core/mensagens';
import { posicaoDoClube } from '../competitions/classificacao';
import { membros } from './vestiario';

const ROTULO_GRUPO: Record<Grupo, string> = { lideres: 'os líderes', veteranos: 'os veteranos', estrangeiros: 'os estrangeiros', jovens: 'os jovens' };
export function rotuloDestinatario(e: Estado, d: Promessa['destinatario']): string {
  if (d.tipo === 'jogador') { const j = e.jogadores[d.id]; return j ? `${j.nome} ${j.sobrenome}` : 'atleta'; }
  return d.tipo === 'grupo' ? ROTULO_GRUPO[d.id as Grupo] : d.tipo === 'diretoria' ? 'a diretoria' : 'a torcida';
}
export function prometer(e: Estado, tipo: TipoPromessa, destinatario: Promessa['destinatario'], alvo: number, prazo: number, ref = ''): string | null {
  const ativas = e.promessas.filter((p) => p.status === 'ativa');
  if (ativas.length >= 5) return 'Você já tem 5 promessas ativas. Cumpra alguma antes de prometer mais';
  if (ativas.some((p) => p.tipo === tipo && p.ref === ref && p.destinatario.id === destinatario.id && p.destinatario.tipo === destinatario.tipo)) return 'Essa promessa já foi feita';
  if (e.rodada >= 38) return 'A temporada está no fim: não há prazo para uma nova promessa';
  if (!Number.isInteger(alvo) || !Number.isInteger(prazo) || prazo < 1 || alvo < 1) return 'Defina meta e prazo válidos';
  const prazoR = Math.min(38, e.rodada + prazo - 1), rodadas = prazoR - e.rodada + 1;
  if (destinatario.tipo === 'jogador' && (e.jogadores[destinatario.id]?.clube !== e.usuario.clube)) return 'O atleta não está no elenco';
  if (destinatario.tipo === 'grupo' && !GRUPOS.includes(destinatario.id as Grupo)) return 'Grupo inválido';
  if ((tipo === 'titularidade' || tipo === 'vitorias') && alvo > rodadas) return `Só há ${rodadas} rodada(s) até o prazo`;
  if (tipo === 'titularidade' && e.jogadores[ref]?.clube !== e.usuario.clube) return 'Escolha um atleta do elenco';
  if (tipo === 'posicao' && alvo > 20) return 'Posição inválida';
  const d: Record<TipoPromessa, string> = {
    titularidade: `Escalar ${e.jogadores[ref]?.sobrenome ?? 'o atleta'} como titular em ${alvo} jogo(s)`, reforco: `Contratar ${alvo} reforço(s)${ref ? ` para a posição ${ref}` : ''}`,
    posicao: `Estar entre os ${alvo} primeiros`, obra: 'Entregar uma obra no clube', vitorias: `Vencer ${alvo} jogo(s)`,
  };
  e.promessas.push({ id: e.proximoId++, tipo, destinatario, descricao: `${d[tipo]} até a rodada ${prazoR}`, criadaT: e.temporada, criadaR: e.rodada, prazoT: e.temporada, prazoR, alvo, progresso: 0, ref, status: 'ativa' });
  // Prometer rende crédito imediato — que será cobrado em dobro se quebrado.
  impacto(e, destinatario, 4);
  return null;
}
function impacto(e: Estado, d: Promessa['destinatario'], v: number): void {
  const c = e.clubes[e.usuario.clube]!;
  if (d.tipo === 'jogador') { const j = e.jogadores[d.id]; if (j) j.moral = limitar(j.moral + v * 1.6, 1, 100); }
  if (d.tipo === 'grupo') { const g = d.id as Grupo; c.grupos[g] = limitar(c.grupos[g] + v, 0, 100); for (const j of membros(e, c.id, g)) j.moral = limitar(j.moral + v * 0.7, 1, 100); }
  if (d.tipo === 'diretoria') c.diretoria.confianca = limitar(c.diretoria.confianca + v * 0.8, 0, 100);
  if (d.tipo === 'torcida') { c.torcida.humor = limitar(c.torcida.humor + v, 0, 100); e.usuario.pressao = limitar(e.usuario.pressao - v, 0, 100); }
}
export const registrarReforco = (e: Estado, j: Jogador): void => { for (const p of e.promessas) if (p.status === 'ativa' && p.tipo === 'reforco' && (!p.ref || p.ref === j.pos || j.pos2.includes(p.ref as Jogador['pos']))) p.progresso++; };
export const registrarObra = (e: Estado, clube: number, _o: Obra): void => { if (clube === e.usuario.clube) for (const p of e.promessas) if (p.status === 'ativa' && p.tipo === 'obra') p.progresso++; };

/** Etapa "Promessas": condição objetiva cobrada ao fim de cada rodada. */
export function cobrarPromessas(e: Estado): void {
  const clube = e.usuario.clube, u = e.ultimaPartida;
  const jogou = u && (u.casa === clube || u.fora === clube);
  for (const p of e.promessas) {
    if (p.status !== 'ativa') continue;
    if (p.destinatario.tipo === 'jogador' && e.jogadores[p.destinatario.id]?.clube !== clube) { p.status = 'quebrada'; continue; }
    if (jogou && p.tipo === 'titularidade' && u.atuacoes.some((a) => a.id === p.ref && a.titular)) p.progresso++;
    if (jogou && p.tipo === 'vitorias' && (u.casa === clube ? u.gc > u.gf : u.gf > u.gc)) p.progresso++;
    const venceu = e.temporada > p.prazoT || e.rodada >= p.prazoR;
    let ok: boolean | null = null;
    if (p.tipo === 'posicao') { const pos = posicaoDoClube(e, clube); p.progresso = pos; if (venceu) ok = pos <= p.alvo; }
    else if (p.progresso >= p.alvo) ok = true;
    else if (venceu) ok = false;
    if (ok === null) continue;
    p.status = ok ? 'cumprida' : 'quebrada';
    impacto(e, p.destinatario, ok ? 10 : -20);
    if (!ok) e.usuario.reputacao = limitar(e.usuario.reputacao - 0.6, 1, 100);
    mensagem(e, 'promessa', ok ? 'Promessa cumprida' : 'Promessa quebrada', `${p.descricao}. ${ok ? `Você ganhou crédito com ${rotuloDestinatario(e, p.destinatario)}.` : `A confiança de ${rotuloDestinatario(e, p.destinatario)} foi abalada.`}`, p.destinatario.tipo === 'jogador' ? { jogador: p.destinatario.id } : {});
  }
  const antigas = e.promessas.filter((p) => p.status !== 'ativa');
  if (antigas.length > 40) e.promessas = e.promessas.filter((p) => p.status === 'ativa' || antigas.indexOf(p) >= antigas.length - 40);
}
