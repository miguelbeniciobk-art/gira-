export type Suit = 'S' | 'H' | 'D' | 'C';
/** 1 = Ás, 11 = J, 12 = Q, 13 = K. 0 = coringa impresso (ou carta escondida). */
export type Rank = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;

export interface Card {
  /** Único na mesa inteira: baralho + naipe + valor. */
  id: string;
  /** De qual baralho físico ela saiu (0 a 3): define o verso. */
  deck: number;
  rank: Rank;
  suit: Suit | 'JOKER';
  /** Carta alheia numa visão de rede: só o verso é verdadeiro. */
  hidden?: boolean;
}

export type SeatKind = 'human' | 'casual' | 'esperto';

export interface Seat {
  id: string;
  name: string;
  kind: SeatKind;
}

/** Jogada proibida pelas regras. A mensagem vai direto para a tela. */
export class RuleError extends Error {}
