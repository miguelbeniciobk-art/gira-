import { salarioRef } from '../players/valor';

/** Folha anual típica de um clube cuja força média é `f`. */
export const folhaAlvo = (f: number, mult: number): number => 12 * mult * (11 * salarioRef(f + 0.5) + 13 * salarioRef(f - 5)) * 0.95;
/**
 * Receita estrutural anual. Deriva da mesma escala dos salários (folha ≈ 55% da receita),
 * de modo que a economia se mantém equilibrada em qualquer divisão ou país.
 */
export const receitaEstrutural = (rep: number, mult: number): number => folhaAlvo(rep, mult) / 0.55;
