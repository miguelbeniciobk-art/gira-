import { elencoMedio, encaixe, overall } from '../jogador';
import { limitar, type Rng } from '../rng';
import { autoEscalar, disponiveis, SLOTS } from '../escalacao';
import { FORMACOES, type Clube, type EstadoJogo, type Jogador, type Posicao } from '../tipos';

/** Média de gols de um time em jogo equilibrado em campo neutro. */
const BASE = 1.33;

/** LOD 3: placar por Poisson, ponderado por força, mando e moral. */
export function simularLod3(rng: Rng, casa: Clube, fora: Clube): [number, number] {
  const dif = elencoMedio(casa.rep) - elencoMedio(fora.rep) + (casa.moral - fora.moral) * 0.04;
  return [
    rng.poisson(BASE * Math.exp(limitar(dif * 0.05 + 0.12, -1.6, 1.3))),
    rng.poisson(BASE * Math.exp(limitar(-dif * 0.05 - 0.12, -1.6, 1.3))),
  ];
}

export interface Setores { ataque: number; meio: number; defesa: number; onze: Jogador[] }
const SETOR: Record<Posicao, [number, number, number]> = {
  // peso em [ataque, meio, defesa]
  GOL: [0, 0, 1.3], ZAG: [0, 0.1, 1], LAT: [0.25, 0.3, 0.7], VOL: [0.1, 0.8, 0.5],
  MEI: [0.5, 1, 0.1], PON: [0.9, 0.4, 0.05], CA: [1.2, 0.1, 0],
};
export function setoresDe(s: EstadoJogo, clubeId: string, adversario: string): Setores {
  const c = s.clubes[clubeId];
  const formacao = FORMACOES[Number(clubeId.slice(4)) % FORMACOES.length];
  const js = disponiveis(s, clubeId, adversario);
  const onze = autoEscalar(js, formacao).titulares.map((id) => s.jogadores[id]).filter(Boolean);
  const soma = [0, 0, 0];
  const peso = [0, 0, 0];
  onze.forEach((j, i) => {
    const pos = SLOTS[formacao][i].pos;
    const v = overall(j) * encaixe(j.pos, pos) * (0.8 + (0.2 * j.condicao) / 100);
    SETOR[pos].forEach((w, k) => { soma[k] += v * w; peso[k] += w; });
  });
  const m = (1 + (c.moral - 60) * 0.0012) * (onze.length / 11);
  return { ataque: (soma[0] / (peso[0] || 1)) * m, meio: (soma[1] / (peso[1] || 1)) * m, defesa: (soma[2] / (peso[2] || 1)) * m, onze };
}

/** LOD 2: setores com escalação real, autores dos gols, cartões e desgaste. */
export function simularLod2(s: EstadoJogo, rng: Rng, casaId: string, foraId: string): [number, number] {
  const A = setoresDe(s, casaId, foraId);
  const B = setoresDe(s, foraId, casaId);
  const meio = (A.meio - B.meio) * 0.018;
  const lambda = (at: Setores, df: Setores, extra: number) =>
    BASE * Math.exp(limitar((at.ataque - df.defesa) * 0.034 + extra, -1.6, 1.3));
  const placar: [number, number] = [rng.poisson(lambda(A, B, meio + 0.12)), rng.poisson(lambda(B, A, -meio - 0.12))];
  registrar(rng, A.onze, placar[0], placar[1]);
  registrar(rng, B.onze, placar[1], placar[0]);
  return placar;
}

const PESO_GOL: Record<Posicao, number> = { GOL: 0, ZAG: 0.5, LAT: 0.5, VOL: 0.7, MEI: 1.9, PON: 2.6, CA: 3.7 };
function registrar(rng: Rng, onze: Jogador[], pro: number, contra: number) {
  if (!onze.length) return;
  const notas = onze.map((j) => 6.5 + (pro - contra) * 0.18 + rng.normal(0, 0.45) - (j.pos === 'GOL' || j.pos === 'ZAG' ? contra * 0.12 : 0));
  for (let g = 0; g < pro; g++) {
    const autor = rng.ponderado(onze.map((j) => PESO_GOL[j.pos] * j.at.fin + 0.01));
    onze[autor].est.gols++;
    notas[autor] += 0.9;
    if (rng.chance(0.72)) {
      const passe = rng.ponderado(onze.map((j, i) => (i === autor ? 0 : j.at.pas * (j.pos === 'GOL' ? 0.05 : 1))));
      onze[passe].est.assist++;
      notas[passe] += 0.5;
    }
  }
  onze.forEach((j, i) => {
    j.est.jogos++;
    j.est.somaNotas += limitar(notas[i], 1, 10);
    j.condicao = Math.max(40, j.condicao - rng.int(16, 28));
    if (rng.chance(0.16)) amarelo(j);
    if (rng.chance(0.006)) { j.est.vermelhos++; j.suspensao = 2; }
    if (rng.chance(0.013)) j.lesao = rng.int(2, 8);
  });
}
/** A cada 3 amarelos, um jogo de suspensão (soma 1 porque a rodada atual desconta 1). */
export function amarelo(j: Jogador) {
  j.est.amarelos++;
  if (j.est.amarelos % 3 === 0) j.suspensao = 2;
}
