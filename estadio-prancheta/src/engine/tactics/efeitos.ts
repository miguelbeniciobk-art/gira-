import type { Tatica } from '../core/tipos';

type Coletiva = Pick<Tatica, 'bloco' | 'estilo' | 'construcaoCurta' | 'foco' | 'linha'>;
export interface Setores { ataque: number; meio: number; defesa: number }
/** Leitura estatística das instruções coletivas, usada no LOD 2. Cada ganho tem um custo. */
export function modTatico(t: Coletiva, s: Setores, adv: Coletiva): { criar: number; ceder: number; desgaste: number; faltas: number } {
  let criar = 0, ceder = 0, desgaste = 1, faltas = 1;
  if (t.bloco === 'alta') { criar += 0.05; ceder += 0.04; desgaste += 0.15; faltas += 0.12; }
  if (t.bloco === 'baixo') { criar -= 0.09; ceder -= 0.1; desgaste -= 0.08; }
  if (t.linha === 'alta') { criar += 0.05; ceder += adv.estilo === 'contra' || adv.estilo === 'direto' ? 0.1 : 0.03; }
  if (t.linha === 'baixa') { criar -= 0.05; ceder -= adv.estilo === 'posse' ? 0.03 : 0.06; }
  if (t.estilo === 'posse') { const v = (s.meio - 62) * 0.004; criar += v; ceder -= 0.03 + v * 0.5; if (adv.bloco === 'alta') ceder += 0.05; }
  if (t.estilo === 'contra') { criar += adv.linha === 'alta' || adv.bloco === 'alta' ? 0.1 : -0.03; ceder -= 0.03; }
  if (t.estilo === 'direto') { criar += adv.bloco === 'alta' ? 0.07 : 0.01; ceder += 0.02; }
  if (t.construcaoCurta) { criar += adv.bloco === 'alta' ? -0.05 : 0.03; ceder += adv.bloco === 'alta' ? 0.04 : -0.01; }
  if (t.foco === 'laterais') criar += adv.foco === 'centro' ? 0.03 : 0.01;
  if (t.foco === 'centro') criar += s.ataque > s.meio ? 0.03 : 0;
  return { criar, ceder, desgaste, faltas };
}
