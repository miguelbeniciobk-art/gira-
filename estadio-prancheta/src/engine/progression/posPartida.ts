import { fluxo } from '../core/rng';
import type { Estado, ResultadoPartida } from '../core/tipos';
import { limitar } from '../core/util';
import { mensagem } from '../core/mensagens';
import { reagirAoResultado } from '../clubs/diretoria';
import { moralDaPartida } from '../clubs/vestiario';
import { registrarPlacar } from '../competitions/classificacao';

/** Consequências de qualquer partida nacional, jogada no LOD 1 ou no LOD 2. */
export function aplicarResultado(e: Estado, r: ResultadoPartida, publico: number): void {
  registrarPlacar(e, r.casa, r.fora, r.gc, r.gf);
  for (const [i, clube] of [r.casa, r.fora].entries()) {
    const c = e.campanhas[clube]!;
    c.ca += r.est[i as 0 | 1].ca; c.cv += r.est[i as 0 | 1].cv;
    // Suspensos cumprem o jogo que passou antes de novas punições entrarem.
    for (const id of e.elencos[clube] ?? []) { const j = e.jogadores[id]!; if (j.suspensao > 0) j.suspensao--; }
  }
  for (const a of r.atuacoes) {
    const j = e.jogadores[a.id];
    if (!j) continue;
    const s = j.est;
    s.j++; s.min += a.min; s.g += a.g; s.a += a.a; s.ca += a.ca; s.cv += a.cv; s.somaNota = Math.round((s.somaNota + a.nota) * 10) / 10;
    if (a.titular) s.tit++;
    j.condicao = Math.round(limitar(a.energia, 20, 100));
    j.fadiga = Math.round(limitar(j.fadiga + (a.min / 90) * 5, 0, 100) * 10) / 10;
    if (a.ca && !a.cv && ++j.amarelos >= 3) { j.amarelos = 0; j.suspensao = 1; }
    if (a.cv) j.suspensao = a.ca ? 1 : 2;
    if (a.lesao) {
      // +1 porque a etapa "Lesões" desta mesma rodada já desconta uma.
      j.lesao = { nome: a.lesao.nome, rodadas: a.lesao.rodadas + 1 };
      e.campanhas[a.clube]!.les++;
      if (a.lesao.rodadas > 14 && j.idade < 30 && fluxo(e.seed, e.temporada, e.rodada, 'sequela', j.id).chance(0.35)) j.pot = Math.max(Math.ceil(j.ovr), j.pot - 2);
      if (a.clube === e.usuario.clube) mensagem(e, 'lesao', `${j.sobrenome} lesionado`, `${j.nome} ${j.sobrenome}: ${a.lesao.nome.toLowerCase()}. Previsão de ${a.lesao.rodadas} rodada(s) fora.`, { jogador: j.id });
    }
  }
  const melhor = r.atuacoes.slice().sort((x, y) => y.nota - x.nota || (x.id < y.id ? -1 : 1))[0];
  if (melhor && e.jogadores[melhor.id]) e.jogadores[melhor.id]!.est.melhor++;
  const s = e.clubes[r.casa]!.estadio;
  s.ultimoPublico = publico;
  s.gramado = limitar(s.gramado - 1.6, 15, 100);
  s.conservacao = limitar(s.conservacao - 0.28, 5, 100);
  moralDaPartida(e, r);
  reagirAoResultado(e, r);
}
export function recuperarLesoes(e: Estado): void {
  for (const id in e.jogadores) {
    const j = e.jogadores[id]!;
    if (!j.lesao || --j.lesao.rodadas > 0) continue;
    j.lesao = null;
    j.condicao = Math.min(j.condicao, 82);
    if (j.clube === e.usuario.clube && !j.base) mensagem(e, 'retorno', `${j.sobrenome} recuperado`, `${j.nome} ${j.sobrenome} foi liberado pelo departamento médico, mas ainda sem ritmo.`, { jogador: j.id });
  }
}
