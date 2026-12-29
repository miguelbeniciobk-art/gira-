import { fluxo } from '../core/rng';
import { A, N_ATR, type Clube, type Estado, type Jogador } from '../core/tipos';
import { limitar, soma } from '../core/util';
import { nivelCargo } from '../clubs/comissao';
import { calcularOvr, ehFisico, VETOR } from '../players/atributos';
import { revalorizar } from '../transfers/transferir';

const MENTAIS = new Set<number>([A.visao, A.decisao, A.posicionamento, A.concentracao, A.equipe, A.lideranca, A.compostura]);
const fatorIdade = (i: number): number => (i <= 20 ? 1.25 : i <= 23 ? 1.05 : i <= 26 ? 0.75 : i <= 28 ? 0.4 : 0);

/** Ganho esperado de overall em uma rodada — público para que a interface explique o efeito do CT. */
export function ganhoEsperado(c: Clube, j: Jogador): number {
  const dist = j.pot - j.ovr;
  if (dist <= 0.3 || c.foco === 'descanso') return 0;
  const inst = j.base ? (c.instalacoes.treinoBase + nivelCargo(c, 'coordenador')) / 2 : (c.instalacoes.ct * 2 + (j.pos === 'GOL' ? nivelCargo(c, 'goleiros') : nivelCargo(c, 'auxiliar'))) / 3;
  const jogo = j.base ? 0.95 : 0.72 + 0.12 * soma(j.recentes);
  const pers = j.personalidade === 'profissional' ? 1.15 : j.personalidade === 'ambicioso' ? 1.08 : j.personalidade === 'acomodado' ? 0.8 : 1;
  return dist * 0.0086 * fatorIdade(j.idade) * (0.75 + inst * 0.028) * jogo * pers * (0.85 + j.moral / 400) * (j.lesao ? 0.25 : 1);
}
function subir(j: Jogador, i: number, v: number): void { j.atr[i] = limitar(j.atr[i]! + v, 1, 99); }

/** Etapa "Treinamento": recuperação física, evolução por idade/potencial e declínio natural. */
export function treinar(e: Estado): void {
  for (const k in e.clubes) {
    const c = e.clubes[k]!, rng = fluxo(e.seed, e.temporada, e.rodada, 'treino', c.id);
    const prep = nivelCargo(c, 'preparador'), med = c.instalacoes.medico, desc = c.foco === 'descanso';
    for (const id of e.elencos[c.id] ?? []) {
      const j = e.jogadores[id]!;
      j.condicao = limitar(Math.round(j.condicao + (100 - j.condicao) * limitar(0.58 + prep * 0.009 + med * 0.004 + (desc ? 0.12 : 0) + j.atr[A.resistencia]! * 0.0012, 0, 0.97)), 20, 100);
      j.fadiga = Math.round(limitar(j.fadiga * (0.925 - prep * 0.0015 - (desc ? 0.07 : 0)), 0, 100) * 10) / 10;
      const w = VETOR[j.pos];
      let soma2 = 0;
      for (let i = 0; i < N_ATR; i++) soma2 += w[i]! * w[i]!;
      let mudou = false;
      const sortear = (): number => { let u = rng.next(); for (let i = 0; i < N_ATR; i++) if ((u -= w[i]!) < 0) return i; return A.decisao; };
      const p = ganhoEsperado(c, j) / soma2;
      const passos = Math.floor(p) + (rng.chance(p % 1) ? 1 : 0);
      for (let n = 0; n < passos; n++) {
        let i = sortear();
        // O foco de treino direciona a evolução para o grupo de atributos escolhido.
        const combina = (x: number): boolean => c.foco === 'fisico' ? ehFisico(x) : c.foco === 'mental' ? MENTAIS.has(x) : c.foco === 'tecnico' ? !ehFisico(x) && !MENTAIS.has(x) : true;
        if (!combina(i) && rng.chance(0.6)) { const t = sortear(); if (combina(t)) i = t; }
        subir(j, i, 1);
        mudou = true;
      }
      if (j.idade >= 30) {
        const q = ((j.idade - 29) ** 1.2 * 0.0155 * (1.12 - prep * 0.012)) / soma2;
        if (rng.chance(q)) {
          let i = sortear();
          for (let t = 0; t < 4 && !ehFisico(i); t++) i = sortear();
          subir(j, i, -1);
          mudou = true;
        }
        // Experiência compensa parte do declínio físico.
        if (j.idade <= 33 && rng.chance(0.02)) { subir(j, rng.pick([A.lideranca, A.compostura, A.posicionamento]), 1); mudou = true; }
      }
      if (mudou) { j.ovr = calcularOvr(j.atr, j.pos); if (j.ovr > j.pot) j.pot = Math.ceil(j.ovr); revalorizar(e, j); }
    }
  }
}
