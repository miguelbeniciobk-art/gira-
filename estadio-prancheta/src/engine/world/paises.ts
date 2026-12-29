export type Cultura = 'pt' | 'es' | 'en' | 'fr' | 'de' | 'it' | 'nl' | 'nor' | 'esl' | 'sul' | 'ua' | 'ro' | 'hu' | 'gr' | 'tr' | 'fi';
export interface Pais {
  id: number; nome: string; sigla: string; continente: 'America do Sul' | 'Europa'; cultura: Cultura;
  /** Coeficiente futebolístico 0–100 (ranking internacional). */ coeficiente: number;
  /** Tamanho relativo da economia local 0–100. */ economia: number;
  /** Multiplica receitas e salários do país. */ multFinanceiro: number;
  /** Overall médio esperado na primeira divisão. */ forcaMedia: number;
  /** Bônus de potencial de jovens (0.8–1.2). */ desenvolvimento: number;
  /** Reputação internacional 0–100. */ reputacao: number;
}
type L = [string, string, Cultura, number, number, number, number];
// nome, sigla, cultura, coeficiente, economia, força média D1, desenvolvimento
const SUL: L[] = [
  ['Brasil', 'BRA', 'pt', 88, 70, 72, 1.2], ['Argentina', 'ARG', 'es', 84, 55, 70, 1.18], ['Uruguai', 'URU', 'es', 68, 45, 65, 1.14],
  ['Colômbia', 'COL', 'es', 66, 48, 65, 1.1], ['Chile', 'CHI', 'es', 60, 52, 63, 1.0], ['Equador', 'EQU', 'es', 58, 42, 63, 1.08],
  ['Paraguai', 'PAR', 'es', 55, 38, 62, 1.02], ['Peru', 'PER', 'es', 48, 42, 60, 0.95], ['Bolívia', 'BOL', 'es', 36, 32, 57, 0.86], ['Venezuela', 'VEN', 'es', 40, 32, 58, 0.95],
];
const EUR: L[] = [
  ['Inglaterra', 'ING', 'en', 97, 100, 78, 1.08], ['Espanha', 'ESP', 'es', 94, 85, 77, 1.16], ['Itália', 'ITA', 'it', 91, 82, 76, 1.05],
  ['Alemanha', 'ALE', 'de', 90, 88, 76, 1.1], ['França', 'FRA', 'fr', 86, 78, 74, 1.18], ['Portugal', 'POR', 'pt', 78, 60, 70, 1.15],
  ['Holanda', 'HOL', 'nl', 77, 64, 70, 1.16], ['Bélgica', 'BEL', 'nl', 73, 60, 68, 1.1], ['Turquia', 'TUR', 'tr', 68, 62, 68, 0.95],
  ['Escócia', 'ESC', 'en', 62, 52, 64, 0.95], ['Áustria', 'AUT', 'de', 64, 54, 65, 1.02], ['Suíça', 'SUI', 'de', 63, 58, 65, 1.02],
  ['Grécia', 'GRE', 'gr', 60, 48, 65, 0.95], ['Dinamarca', 'DIN', 'nor', 62, 54, 65, 1.08], ['Suécia', 'SUE', 'nor', 56, 52, 63, 1.02],
  ['Noruega', 'NOR', 'nor', 57, 52, 63, 1.03], ['Polônia', 'POL', 'esl', 56, 50, 63, 0.98], ['Tchéquia', 'TCH', 'esl', 60, 48, 64, 1.0],
  ['Croácia', 'CRO', 'sul', 62, 44, 64, 1.14], ['Sérvia', 'SER', 'sul', 58, 42, 64, 1.1], ['Ucrânia', 'UCR', 'ua', 57, 40, 64, 1.03],
  ['Romênia', 'ROM', 'ro', 50, 44, 62, 0.94], ['Hungria', 'HUN', 'hu', 50, 46, 62, 0.94], ['Irlanda', 'IRL', 'en', 40, 44, 58, 0.92],
  ['Finlândia', 'FIN', 'fi', 38, 44, 58, 0.9], ['Eslováquia', 'SVK', 'esl', 46, 40, 60, 0.96],
];
const montar = (l: L, id: number, continente: Pais['continente']): Pais => ({
  id, nome: l[0], sigla: l[1], continente, cultura: l[2], coeficiente: l[3], economia: l[4],
  multFinanceiro: Math.round((0.6 + l[4] / 125) * 100) / 100, forcaMedia: l[5], desenvolvimento: l[6], reputacao: Math.round(l[3] * 0.8 + l[4] * 0.2),
});
export const PAISES: readonly Pais[] = [...SUL.map((l, i) => montar(l, i, 'America do Sul')), ...EUR.map((l, i) => montar(l, i + 10, 'Europa'))];
export const CLUBES_POR_LIGA = 20;
export const DIVISOES = 3;
export const CLUBES_POR_PAIS = CLUBES_POR_LIGA * DIVISOES;
export const TOTAL_CLUBES = PAISES.length * CLUBES_POR_PAIS;
export const TOTAL_LIGAS = PAISES.length * DIVISOES;
export const paisDoClube = (clubeId: number): number => Math.floor(clubeId / CLUBES_POR_PAIS);
export const ligaId = (pais: number, divisao: number): number => pais * DIVISOES + (divisao - 1);
export const paisDaLiga = (liga: number): number => Math.floor(liga / DIVISOES);
export const divisaoDaLiga = (liga: number): number => (liga % DIVISOES) + 1;
