import type { EstTime, Lesao } from '../core/tipos';
import type { Rng } from '../core/rng';

export const estTimeVazia = (): EstTime => ({ posse: 0, fin: 0, gol: 0, xg: 0, passes: 0, certos: 0, des: 0, faltas: 0, ca: 0, cv: 0, esc: 0, imp: 0 });
const LESOES: [string, number, number, number][] = [
  ['Pancada', 1, 1, 30], ['Contratura muscular', 1, 3, 26], ['Entorse de tornozelo', 2, 5, 18], ['Estiramento na coxa', 3, 6, 13],
  ['Lesão no joelho', 6, 12, 6], ['Fratura', 8, 16, 4], ['Ruptura de ligamento', 18, 32, 3],
];
/** Lesão com duração variável; `reducao` (0–0,4) vem do departamento médico e do fisioterapeuta. */
export function sortearLesao(rng: Rng, reducao: number): Lesao {
  let x = rng.next() * 100;
  for (const [nome, min, max, peso] of LESOES) {
    x -= peso;
    if (x < 0) return { nome, rodadas: Math.max(1, Math.round(rng.int(min, max) * (1 - reducao))) };
  }
  return { nome: 'Pancada', rodadas: 1 };
}
