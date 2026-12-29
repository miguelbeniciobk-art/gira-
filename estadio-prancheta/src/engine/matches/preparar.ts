import { hash } from '../core/rng';
import { A, type Atleta, type ConfigTime, type Especialidade, type Estado, type Jogador, type Partida, type Posicao, type Tatica } from '../core/tipos';
import { copiar, limitar } from '../core/util';
import { nivelCargo } from '../clubs/comissao';
import { familiaridade } from '../players/atributos';
import { funcoes } from '../tactics/escalacao';
import { posicaoDaVaga } from '../tactics/formacoes';
import { comecar } from './lod1';
import { estTimeVazia } from './comum';
import { MANDO, montarTime } from './lod2';

const BONUS: Record<Especialidade, number[]> = {
  cobrador: [A.tecnica], velocista: [A.velocidade, A.aceleracao], cabeceador: [A.cabeceio], finalizador: [A.finalizacao], maestro: [A.passe, A.visao],
  muralha: [A.marcacao, A.desarme], driblador: [A.drible], motor: [A.resistencia], paredao: [A.goleiro],
};
export const INSTRUCAO_NEUTRA = { avanco: 0, chute: 0, drible: 0, entrada: 0 } as const;

function atleta(j: Jogador, time: 0 | 1, pos: Posicao, bx: number, by: number, extra: number, titular: boolean, t: Tatica): Atleta {
  const atr = j.atr.slice();
  for (const e of j.especialidades) for (const k of BONUS[e]) atr[k] = Math.min(99, atr[k]! + 4);
  return {
    id: j.id, nome: j.sobrenome, time, pos, atr, fator: (titular ? familiaridade(j.pos, j.pos2, pos) : 1) * (0.96 + j.moral / 1750) * (1 - Math.max(0, j.fadiga - 55) / 450) * extra,
    x: 0, y: 0, bx, by, energia: j.condicao, amarelo: false, fora: false, expulso: false, mancando: false, ind: { ...INSTRUCAO_NEUTRA, ...(t.individuais[j.id] ?? {}) }, esp: j.especialidades,
    est: { pas: 0, cer: 0, fin: 0, g: 0, a: 0, des: 0, fal: 0, def: 0, dri: 0, per: 0 }, entrou: 0, saiu: 0, nota: 6, lesao: null, titular, moral: j.moral,
  };
}
/** Monta a partida interativa. Titulares e banco chegam já filtrados por `impedimento`. */
export function prepararPartida(e: Estado, casa: number, fora: number, publico: number): Partida {
  const meu = e.usuario.clube, meuTime: 0 | 1 = casa === meu ? 0 : 1;
  const ids = [casa, fora] as const;
  const campo: Atleta[] = [];
  const banco: [Atleta[], Atleta[]] = [[], []];
  const lotacao = publico / Math.max(1, e.clubes[casa]!.estadio.capacidade);
  const times = ([0, 1] as const).map((t): ConfigTime => {
    const c = e.clubes[ids[t]]!, adv = e.clubes[ids[t === 0 ? 1 : 0]]!, minha = t === meuTime;
    const tat = copiar(c.tatica);
    let titulares: { j: Jogador; pos: Posicao; i: number }[], reservas: Jogador[];
    if (minha) {
      titulares = tat.titulares.flatMap((id, i) => (id ? [{ j: e.jogadores[id]!, pos: posicaoDaVaga(tat, i), i }] : []));
      reservas = tat.banco.map((id) => e.jogadores[id]!);
    } else {
      const m = montarTime(e, ids[t], ids[t === 0 ? 1 : 0]);
      titulares = m.jogadores.map(({ j, pos }, i) => ({ j, pos, i }));
      reservas = m.reservas;
      Object.assign(tat, funcoes(m.jogadores.map((x) => x.j)));
    }
    const cap = titulares.find((x) => x.j.id === tat.capitao)?.j;
    const nivelT = minha ? e.usuario.reputacao / 5 : c.treinador.nivel;
    // Mando, comando técnico, analista e liderança do capitão.
    const extra = 1 + (t === 0 ? 1 : -1) * MANDO * 0.12 * (0.7 + limitar(lotacao, 0, 1) * 0.5) + (nivelCargo(c, 'analista') - nivelCargo(adv, 'analista')) * 0.0008 + (nivelT - 10) * 0.0008 + ((cap?.atr[A.lideranca] ?? 50) - 60) * 0.0003;
    for (const { j, pos, i } of titulares) campo.push(atleta(j, t, pos, tat.pontos[i]!.x, tat.pontos[i]!.y, extra, true, tat));
    banco[t] = reservas.map((j) => atleta(j, t, j.pos, 0.5, 0.5, extra, false, tat));
    const { titulares: _t, banco: _b, ...resto } = tat;
    return { clube: ids[t], tatica: resto, animo: 0, animoAte: 0, calma: 0, foco: 0, ultimoGrito: -99999, subs: 0, paradas: 0, ultimaParada: -1, ia: !minha };
  }) as [ConfigTime, ConfigTime];
  const p: Partida = {
    seed: hash(e.seed, e.temporada, e.rodada, 'partida', casa), t: e.temporada, r: e.rodada, casa, fora, meuTime, tick: 0, relogio: 0, etapa: 1, acrescimo: -1, fase: 'jogo', decisaoDe: -1,
    placar: [0, 0], campo, banco, sairam: [], bola: { x: 52.5, y: 34, dono: -1, voo: null, espera: 0 }, reinicio: null, ultimoPasse: null, times, est: [estTimeVazia(), estTimeVazia()], posseTicks: [0, 0],
    eventos: [], gols: [], gramado: e.clubes[casa]!.estadio.gramado, mando: MANDO, publico, perdido: 0,
  };
  comecar(p);
  return p;
}
