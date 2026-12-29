import { limitar, redondo } from '../core/util';

/** Salário mensal de mercado (R$) para um overall, antes do multiplicador do país. Cresce ~3,7× a cada 10 pontos. */
export const salarioRef = (ovr: number): number => 8000 * Math.exp((ovr - 50) * 0.131);
export const salarioDe = (ovr: number, idade: number, mult: number): number => redondo(salarioRef(ovr) * mult * (idade < 20 ? 0.45 : idade < 22 ? 0.7 : idade > 32 ? 0.8 : 1));

const IDADE: [number, number][] = [[16, 1.1], [20, 1.35], [24, 1.25], [27, 1.05], [29, 0.8], [31, 0.5], [33, 0.25], [36, 0.08], [45, 0.02]];
function fatorIdade(i: number): number {
  let ant = IDADE[0]!;
  for (const p of IDADE) {
    if (i <= p[0]) return p[0] === ant[0] ? p[1] : ant[1] + ((i - ant[0]) / (p[0] - ant[0])) * (p[1] - ant[1]);
    ant = p;
  }
  return 0.02;
}
/** Valor de mercado: overall "projetado" pelo potencial, curva de idade e tempo de contrato. */
export function valorDe(ovr: number, pot: number, idade: number, anosContrato: number, mult: number): number {
  const projetado = ovr + Math.max(0, pot - ovr) * limitar((27 - idade) * 0.07, 0, 0.6);
  const contrato = [0.45, 0.75, 0.95, 1, 1.05][limitar(anosContrato, 0, 4)]!;
  return redondo(salarioRef(projetado) * 12 * 3.6 * fatorIdade(idade) * contrato * mult);
}
