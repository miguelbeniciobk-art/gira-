import type { Perfil } from '../core/tipos';

/** Parâmetros que tornam as decisões de cada clube realmente diferentes. */
export interface Estrategia {
  rotulo: string; descricao: string;
  /** Chance por rodada de janela de ir ao mercado. */ atividade: number;
  pesoOvr: number; pesoPot: number; pesoPreco: number; idadeMax: number; idadeIdeal: number;
  /** Fração do orçamento aceita em uma contratação. */ ousadia: number;
  /** Fração da receita aceita em salários. */ folha: number;
  parcelas: number; revendaPedida: number;
  /** Tolerância (pontos abaixo da força do time) para promover jovens. */ base: number;
  venda: number; emprestimo: number; renovaAte: number; estrangeiros: number; obra: 'expansao' | 'base' | 'ct' | 'corporativo';
}
export const ESTRATEGIAS: Record<Perfil, Estrategia> = {
  conservador: { rotulo: 'Conservador', descricao: 'Gasta pouco, protege o caixa e valoriza experiência barata', atividade: 0.2, pesoOvr: 1, pesoPot: 0.1, pesoPreco: 9, idadeMax: 32, idadeIdeal: 28, ousadia: 0.45, folha: 0.5, parcelas: 1, revendaPedida: 0, base: 7, venda: 0.12, emprestimo: 0.3, renovaAte: 34, estrangeiros: 0.1, obra: 'corporativo' },
  desenvolvedor: { rotulo: 'Desenvolvedor de jovens', descricao: 'Aposta em potencial, promove a base e dá tempo de jogo', atividade: 0.3, pesoOvr: 0.55, pesoPot: 0.75, pesoPreco: 5, idadeMax: 25, idadeIdeal: 20, ousadia: 0.6, folha: 0.55, parcelas: 2, revendaPedida: 10, base: 12, venda: 0.1, emprestimo: 0.7, renovaAte: 32, estrangeiros: 0.2, obra: 'base' },
  agressivo: { rotulo: 'Financeiramente agressivo', descricao: 'Compra caro, parcela e aceita dívida para subir', atividade: 0.55, pesoOvr: 1.15, pesoPot: 0.2, pesoPreco: 1.5, idadeMax: 31, idadeIdeal: 26, ousadia: 1, folha: 0.68, parcelas: 4, revendaPedida: 0, base: 5, venda: 0.1, emprestimo: 0.2, renovaAte: 34, estrangeiros: 0.4, obra: 'expansao' },
  formador: { rotulo: 'Formador e vendedor', descricao: 'Compra barato, valoriza e vende com cláusula de revenda', atividade: 0.35, pesoOvr: 0.6, pesoPot: 0.6, pesoPreco: 7, idadeMax: 24, idadeIdeal: 21, ousadia: 0.55, folha: 0.5, parcelas: 2, revendaPedida: 20, base: 11, venda: 0.4, emprestimo: 0.5, renovaAte: 31, estrangeiros: 0.2, obra: 'base' },
  competitivo: { rotulo: 'Competitivo', descricao: 'Quer vencer agora: contrata prontos e segura titulares', atividade: 0.45, pesoOvr: 1.3, pesoPot: 0.1, pesoPreco: 3, idadeMax: 31, idadeIdeal: 27, ousadia: 0.85, folha: 0.62, parcelas: 3, revendaPedida: 5, base: 5, venda: 0.06, emprestimo: 0.4, renovaAte: 34, estrangeiros: 0.3, obra: 'ct' },
  reconstrutor: { rotulo: 'Reconstrutor', descricao: 'Corta gastos, vende veteranos e refaz o elenco', atividade: 0.3, pesoOvr: 0.8, pesoPot: 0.4, pesoPreco: 8, idadeMax: 27, idadeIdeal: 23, ousadia: 0.5, folha: 0.45, parcelas: 2, revendaPedida: 15, base: 10, venda: 0.35, emprestimo: 0.4, renovaAte: 32, estrangeiros: 0.15, obra: 'ct' },
};
