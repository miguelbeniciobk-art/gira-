import type { Continente, Tier } from './tipos';

export type Idioma = 'lus' | 'his' | 'ing' | 'ita' | 'ger' | 'fra' | 'hol' | 'nor' | 'esl' | 'gre' | 'tur' | 'hun' | 'rom';
export interface Pais {
  cod: string; nome: string; cont: Continente; idioma: Idioma;
  /** Força relativa do futebol local, 0–1. */
  coef: number;
}
const p = (cod: string, nome: string, cont: Continente, idioma: Idioma, coef: number): Pais => ({ cod, nome, cont, idioma, coef });

export const PAISES: readonly Pais[] = [
  p('BRA', 'Brasil', 'AMS', 'lus', 0.86), p('ARG', 'Argentina', 'AMS', 'his', 0.76),
  p('URU', 'Uruguai', 'AMS', 'his', 0.5), p('COL', 'Colômbia', 'AMS', 'his', 0.52),
  p('EQU', 'Equador', 'AMS', 'his', 0.48), p('CHI', 'Chile', 'AMS', 'his', 0.45),
  p('PAR', 'Paraguai', 'AMS', 'his', 0.44), p('PER', 'Peru', 'AMS', 'his', 0.36),
  p('BOL', 'Bolívia', 'AMS', 'his', 0.24), p('VEN', 'Venezuela', 'AMS', 'his', 0.26),

  p('ING', 'Inglaterra', 'EUR', 'ing', 1), p('ESP', 'Espanha', 'EUR', 'his', 0.93),
  p('ITA', 'Itália', 'EUR', 'ita', 0.92), p('ALE', 'Alemanha', 'EUR', 'ger', 0.9),
  p('FRA', 'França', 'EUR', 'fra', 0.85), p('POR', 'Portugal', 'EUR', 'lus', 0.7),
  p('PBA', 'Países Baixos', 'EUR', 'hol', 0.69), p('BEL', 'Bélgica', 'EUR', 'fra', 0.6),
  p('TUR', 'Turquia', 'EUR', 'tur', 0.58), p('TCH', 'Tchéquia', 'EUR', 'esl', 0.5),
  p('GRE', 'Grécia', 'EUR', 'gre', 0.5), p('NOR', 'Noruega', 'EUR', 'nor', 0.46),
  p('POL', 'Polônia', 'EUR', 'esl', 0.48), p('DIN', 'Dinamarca', 'EUR', 'nor', 0.47),
  p('AUT', 'Áustria', 'EUR', 'ger', 0.46), p('SUI', 'Suíça', 'EUR', 'ger', 0.45),
  p('ESC', 'Escócia', 'EUR', 'ing', 0.44), p('SUE', 'Suécia', 'EUR', 'nor', 0.4),
  p('CRO', 'Croácia', 'EUR', 'esl', 0.4), p('SER', 'Sérvia', 'EUR', 'esl', 0.38),
  p('UCR', 'Ucrânia', 'EUR', 'esl', 0.38), p('HUN', 'Hungria', 'EUR', 'hun', 0.36),
  p('ROM', 'Romênia', 'EUR', 'rom', 0.35), p('IRL', 'Irlanda', 'EUR', 'ing', 0.24),
  p('ELN', 'Eslovênia', 'EUR', 'esl', 0.28), p('EVQ', 'Eslováquia', 'EUR', 'esl', 0.29),
];
const PORCOD: Record<string, Pais> = Object.fromEntries(PAISES.map((x) => [x.cod, x]));
export const pais = (cod: string): Pais => PORCOD[cod];

/** Multiplicador continental: força esportiva e poder financeiro. */
export const CONTINENTES: Record<Continente, { nome: string; forca: number; dinheiro: number }> = {
  AMS: { nome: 'América do Sul', forca: 0.95, dinheiro: 0.35 },
  EUR: { nome: 'Europa', forca: 1, dinheiro: 1 },
};

const CORTES: [Tier, number][] = [['Gigante', 84], ['Top', 70], ['Médio', 54], ['Modesto', 36], ['Fraco', 0]];
export const tierDe = (rep: number): Tier => CORTES.find(([, min]) => rep >= min)![0];
export const nomeDaLiga = (liga: string) => `${pais(liga.slice(0, 3)).nome} D${liga.at(-1)}`;
