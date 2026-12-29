import type { Categoria, Estado } from '../core/tipos';

export interface Origem { clube: number; desc: string }
const DESPESAS: ReadonlySet<Categoria> = new Set<Categoria>(['salarios', 'comissao', 'manutencao', 'transferencia', 'juros', 'obras', 'medico', 'rescisao', 'amortizacao', 'multa']);
export const ehDespesa = (c: Categoria): boolean => DESPESAS.has(c);

/**
 * Único ponto do motor que altera o saldo de um clube. Valor positivo = entrada, negativo = saída.
 * Clubes estrangeiros têm finanças abstratas: seus lançamentos são aceitos e ignorados.
 */
export function lancar(e: Estado, valor: number, categoria: Categoria, origem: Origem): void {
  if (!Number.isFinite(valor)) throw new Error(`Lançamento inválido em ${categoria}`);
  const c = e.clubes[origem.clube], v = Math.round(valor);
  if (!c || v === 0) return;
  c.fin.saldo += v;
  c.fin.categorias[categoria] = (c.fin.categorias[categoria] ?? 0) + v;
  if (origem.clube === e.usuario.clube) c.fin.livro.push({ t: e.temporada, r: e.rodada, valor: v, cat: categoria, desc: origem.desc });
}
