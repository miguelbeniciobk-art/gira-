import { buildDecks, byRank, bySuit, hiddenCard, shuffle, MAX_DECKS } from './deck';
import { autoGroup, solveFull, wildFromVira, type Meld, type MeldContext, type MeldRules, type WildCard } from './melds';
import { randomInt, secureRng, type Rng } from './rng';
import { RuleError, type Card, type Seat } from './types';

export const HAND_SIZE = 9;
/** Compras que cada jogador deve ter garantidas antes de reembaralhar o lixo. */
const DRAWS_PER_PLAYER = 6;
/** Depois de tantos reembaralhamentos sem ninguém bater, a rodada morre. */
const MAX_RESHUFFLES = 8;
const HISTORY_LIMIT = 24;

export type PifeMode = 'avulsa' | 'vidas' | 'pontos';

export interface PifeRules extends MeldRules {
  decks: number;
  /** Fora da vez, pegar a carta recém-descartada para bater. */
  cutOnDiscard: boolean;
  /** Fechou a mão, ganhou: a mesa bate sozinha, sem botão. */
  autoKnock: boolean;
  mode: PifeMode;
  /** Vidas iniciais ou pontos para vencer, conforme o modo. */
  target: number;
}

export interface PifePlayer extends Seat {
  hand: Card[];
  score: number;
  /** Fora desta rodada (falsa batida ou eliminado). */
  out: boolean;
  eliminated: boolean;
}

export interface PifeResult {
  kind: 'batida' | 'corte' | 'sobrou' | 'morta';
  winnerId: string | null;
  melds: Meld[];
}

export interface PifeState {
  game: 'pife';
  /** Conta as jogadas: muda sempre que a mesa anda. */
  seq: number;
  rules: PifeRules;
  players: PifePlayer[];
  stock: Card[];
  discard: Card[];
  vira: Card | null;
  wild: WildCard | null;
  phase: 'draw' | 'discard' | 'roundEnd';
  turn: number;
  starter: number;
  round: number;
  drawn: { cardId: string; from: 'stock' | 'discard' } | null;
  lastDiscarder: string | null;
  history: { playerId: string; card: Card }[];
  reshuffles: number;
  falseKnock: { playerId: string; hand: Card[]; seq: number } | null;
  result: PifeResult | null;
  matchWinner: string | null;
}

export interface SetupCheck {
  level: 'ok' | 'alerta' | 'erro';
  message: string;
  total: number;
  dealt: number;
  /** Menor quantidade de baralhos que deixa a mesa folgada. */
  suggested: number;
}

export function checkPifeSetup(players: number, decks: number, wildMode: MeldRules['wildMode']): SetupCheck {
  const perDeck = wildMode === 'coringa' ? 54 : 52;
  const dealt = players * HAND_SIZE + (wildMode === 'vira' ? 1 : 0);
  const comfortable = dealt + players * DRAWS_PER_PLAYER;
  const total = decks * perDeck;
  const suggested = Math.min(MAX_DECKS, Math.ceil(comfortable / perDeck));
  const left = total - dealt;
  if (left < players) {
    return { level: 'erro', total, dealt, suggested, message: `Não dá para distribuir: são ${total} cartas para ${dealt} na mesa.` };
  }
  if (total < comfortable) {
    return { level: 'alerta', total, dealt, suggested, message: `Vão sobrar só ${left} cartas no monte, menos de ${DRAWS_PER_PLAYER} compras para cada um.` };
  }
  return { level: 'ok', total, dealt, suggested, message: `${dealt} cartas distribuídas e ${left} no monte.` };
}

export const meldContext = (s: Pick<PifeState, 'rules' | 'wild'>): MeldContext => ({ rules: s.rules, wild: s.wild });
const active = (s: PifeState) => s.players.filter((p) => !p.out);
export const currentPlayer = (s: PifeState) => s.players[s.turn];
export const topDiscard = (s: PifeState): Card | null => s.discard[s.discard.length - 1] ?? null;

function nextActive(players: PifePlayer[], from: number): number {
  for (let step = 1; step <= players.length; step++) {
    const i = (from + step) % players.length;
    if (!players[i].out) return i;
  }
  return from;
}

function deal(base: Omit<PifeState, 'stock' | 'discard' | 'vira' | 'wild'>, rng: Rng): PifeState {
  const { rules } = base;
  let stock = shuffle(buildDecks({ decks: rules.decks, jokers: rules.wildMode === 'coringa' }), rng);
  const hands = base.players.map(() => [] as Card[]);
  // Carta a carta, em roda, como na mesa.
  for (let n = 0; n < HAND_SIZE; n++) {
    base.players.forEach((p, i) => {
      if (!p.out) hands[i].push(stock.pop()!);
    });
  }
  let vira: Card | null = null;
  if (rules.wildMode === 'vira') {
    vira = stock[stock.length - 1];
    stock = stock.slice(0, -1);
  }
  return {
    ...base,
    players: base.players.map((p, i) => ({ ...p, hand: hands[i] })),
    stock,
    discard: [],
    vira,
    wild: vira && wildFromVira(vira),
  };
}

export function createPife(seats: Seat[], rules: PifeRules, rng: Rng = secureRng): PifeState {
  if (seats.length < 2 || seats.length > 4) throw new RuleError('O Pife é para 2 a 4 jogadores.');
  const check = checkPifeSetup(seats.length, rules.decks, rules.wildMode);
  if (check.level === 'erro') throw new RuleError(check.message);
  const starter = randomInt(seats.length, rng);
  return deal(
    {
      game: 'pife',
      seq: 0,
      rules,
      players: seats.map((s) => ({
        ...s,
        hand: [],
        score: rules.mode === 'vidas' ? rules.target : 0,
        out: false,
        eliminated: false,
      })),
      phase: 'draw',
      turn: starter,
      starter,
      round: 1,
      drawn: null,
      lastDiscarder: null,
      history: [],
      reshuffles: 0,
      falseKnock: null,
      result: null,
      matchWinner: null,
    },
    rng,
  );
}

export function nextPifeRound(s: PifeState, rng: Rng = secureRng): PifeState {
  if (s.phase !== 'roundEnd') throw new RuleError('A rodada ainda não acabou.');
  // Partida encerrada: recomeça do zero com a mesma mesa.
  if (s.matchWinner) {
    const fresh = createPife(s.players.map(({ id, name, kind }) => ({ id, name, kind })), s.rules, rng);
    return { ...fresh, seq: s.seq + 1 };
  }
  const players = s.players.map((p) => ({ ...p, out: p.eliminated }));
  const starter = nextActive(players, s.starter);
  return deal(
    {
      ...s,
      seq: s.seq + 1,
      players,
      phase: 'draw',
      turn: starter,
      starter,
      round: s.round + 1,
      drawn: null,
      lastDiscarder: null,
      history: [],
      reshuffles: 0,
      falseKnock: null,
      result: null,
    },
    rng,
  );
}

function requireTurn(s: PifeState, playerId: string, phase: 'draw' | 'discard'): PifePlayer {
  const p = currentPlayer(s);
  if (s.phase === 'roundEnd') throw new RuleError('A rodada já acabou.');
  if (p.id !== playerId) throw new RuleError(`Agora é a vez de ${p.name}.`);
  if (s.phase !== phase) throw new RuleError(phase === 'draw' ? 'Você já comprou: descarte uma carta.' : 'Compre uma carta antes.');
  return p;
}

const withHand = (s: PifeState, playerId: string, hand: Card[]) =>
  s.players.map((p) => (p.id === playerId ? { ...p, hand } : p));

function endRound(s: PifeState, result: PifeResult): PifeState {
  const { mode, target } = s.rules;
  let players = s.players;
  let matchWinner: string | null = null;
  if (result.winnerId) {
    if (mode === 'avulsa') {
      players = players.map((p) => (p.id === result.winnerId ? { ...p, score: p.score + 1 } : p));
      matchWinner = result.winnerId;
    } else if (mode === 'pontos') {
      players = players.map((p) => (p.id === result.winnerId ? { ...p, score: p.score + 1 } : p));
      if (players.some((p) => p.score >= target)) matchWinner = result.winnerId;
    } else {
      players = players.map((p) => {
        // Quem bateu em falso já pagou a sua vida na hora.
        if (p.id === result.winnerId || p.out) return p;
        const score = p.score - 1;
        return { ...p, score, eliminated: score <= 0 };
      });
      if (players.filter((p) => !p.eliminated).length === 1) matchWinner = result.winnerId;
    }
  }
  return { ...s, seq: s.seq + 1, players, phase: 'roundEnd', result, matchWinner };
}

/** Devolve o lixo ao monte, embaralhado, deixando a carta do topo na mesa. */
export function reshuffleDiscard(s: PifeState, rng: Rng = secureRng): PifeState {
  const top = topDiscard(s);
  if (!top) return s;
  return {
    ...s,
    stock: [...shuffle(s.discard.slice(0, -1), rng), ...s.stock],
    discard: [top],
    reshuffles: s.reshuffles + 1,
  };
}

export function draw(s: PifeState, playerId: string, from: 'stock' | 'discard', rng: Rng = secureRng): PifeState {
  const player = requireTurn(s, playerId, 'draw');
  if (from === 'discard') {
    const card = topDiscard(s);
    if (!card) throw new RuleError('O lixo está vazio.');
    return {
      ...s,
      seq: s.seq + 1,
      discard: s.discard.slice(0, -1),
      players: withHand(s, playerId, [...player.hand, card]),
      drawn: { cardId: card.id, from },
      phase: 'discard',
    };
  }
  let table = s;
  if (table.stock.length === 0) {
    if (table.reshuffles >= MAX_RESHUFFLES || table.discard.length < 2) {
      return endRound(table, { kind: 'morta', winnerId: null, melds: [] });
    }
    table = reshuffleDiscard(table, rng);
  }
  const card = table.stock[table.stock.length - 1];
  return {
    ...table,
    seq: s.seq + 1,
    stock: table.stock.slice(0, -1),
    players: withHand(table, playerId, [...player.hand, card]),
    drawn: { cardId: card.id, from },
    phase: 'discard',
  };
}

export function discard(s: PifeState, playerId: string, cardId: string): PifeState {
  const player = requireTurn(s, playerId, 'discard');
  const card = player.hand.find((c) => c.id === cardId);
  if (!card) throw new RuleError('Essa carta não está na sua mão.');
  if (s.drawn?.from === 'discard' && s.drawn.cardId === cardId) {
    throw new RuleError('Não vale devolver a carta que você acabou de pegar do lixo.');
  }
  return {
    ...s,
    seq: s.seq + 1,
    players: withHand(s, playerId, player.hand.filter((c) => c !== card)),
    discard: [...s.discard, card],
    history: [...s.history, { playerId, card }].slice(-HISTORY_LIMIT),
    lastDiscarder: playerId,
    drawn: null,
    phase: 'draw',
    turn: nextActive(s.players, s.turn),
  };
}

/** Falsa batida: mostra a mão, paga a multa e sai da rodada. A mão vai para baixo do lixo. */
function penalize(s: PifeState, playerId: string): PifeState {
  const cheated = s.players.find((p) => p.id === playerId)!;
  const players = s.players.map((p) => {
    if (p.id !== playerId) return p;
    const score = s.rules.mode === 'avulsa' ? p.score : p.score - 1;
    return { ...p, hand: [], out: true, score, eliminated: s.rules.mode === 'vidas' && score <= 0 };
  });
  const wasTurn = currentPlayer(s).id === playerId;
  const next: PifeState = {
    ...s,
    seq: s.seq + 1,
    players,
    // Sem lixo na mesa, a mão vai para o fundo do monte: ninguém ganha uma carta dela de presente.
    discard: s.discard.length ? [...cheated.hand, ...s.discard] : [],
    stock: s.discard.length ? s.stock : [...cheated.hand, ...s.stock],
    // A carta do topo voltou a ser antiga: ninguém pode cortar com ela.
    lastDiscarder: wasTurn && s.drawn?.from === 'discard' ? null : s.lastDiscarder,
    falseKnock: { playerId, hand: cheated.hand, seq: s.seq + 1 },
    drawn: wasTurn ? null : s.drawn,
    phase: 'draw',
    turn: wasTurn ? nextActive(players, s.turn) : s.turn,
  };
  const left = active(next);
  return left.length === 1 ? endRound(next, { kind: 'sobrou', winnerId: left[0].id, melds: [] }) : next;
}

/**
 * Bater na própria vez, com 10 cartas na mão. Passe a carta que vai ao lixo,
 * ou null para bater com as 10 encaixadas. A conferência é feita aqui.
 */
export function knock(s: PifeState, playerId: string, discardId: string | null): PifeState {
  const player = requireTurn(s, playerId, 'discard');
  const thrown = discardId === null ? null : player.hand.find((c) => c.id === discardId);
  if (thrown === undefined) throw new RuleError('Essa carta não está na sua mão.');
  const melds = solveFull(player.hand.filter((c) => c !== thrown), meldContext(s));
  if (!melds) return penalize(s, playerId);
  return endRound(
    {
      ...s,
      players: withHand(s, playerId, melds.flatMap((m) => m.cards)),
      discard: thrown ? [...s.discard, thrown] : s.discard,
    },
    { kind: 'batida', winnerId: playerId, melds },
  );
}

/** Melhor batida possível com a carta extra já na mão; null se não fecha. */
export function findKnock(hand: Card[], ctx: MeldContext, mustUse?: string): { discardId: string | null; melds: Meld[] } | null {
  const all = solveFull(hand, ctx);
  if (all) return { discardId: null, melds: all };
  for (const card of hand) {
    if (card.id === mustUse) continue;
    const melds = solveFull(hand.filter((c) => c !== card), ctx);
    if (melds) return { discardId: card.id, melds };
  }
  return null;
}

/** Com a batida automática, a vitória que o jogador da vez já tem na mão. */
export function autoWin(s: PifeState, playerId: string): { discardId: string | null } | null {
  const player = currentPlayer(s);
  if (!s.rules.autoKnock || s.phase !== 'discard' || player.id !== playerId) return null;
  return findKnock(player.hand, meldContext(s));
}

export function canTryCut(s: PifeState, playerId: string): boolean {
  const p = s.players.find((x) => x.id === playerId);
  return (
    s.rules.cutOnDiscard &&
    s.phase === 'draw' &&
    !!p &&
    !p.out &&
    s.lastDiscarder !== null &&
    s.lastDiscarder !== playerId &&
    s.discard.length > 0 &&
    currentPlayer(s).id !== playerId
  );
}

/** Cortar: fora da vez, pega o descarte e bate na hora. Se não fechar, é falsa batida. */
export function cut(s: PifeState, playerId: string): PifeState {
  if (!s.rules.cutOnDiscard) throw new RuleError('Nesta mesa não vale cortar.');
  if (!canTryCut(s, playerId)) throw new RuleError('Agora não dá para cortar.');
  const card = topDiscard(s)!;
  const player = s.players.find((p) => p.id === playerId)!;
  const hand = [...player.hand, card];
  const win = findKnock(hand, meldContext(s), card.id);
  if (!win) return penalize(s, playerId);
  const thrown = hand.find((c) => c.id === win.discardId);
  const pile = s.discard.slice(0, -1);
  return endRound(
    {
      ...s,
      players: withHand(s, playerId, win.melds.flatMap((m) => m.cards)),
      discard: thrown ? [...pile, thrown] : pile,
    },
    { kind: 'corte', winnerId: playerId, melds: win.melds },
  );
}

/** Arruma a mão. Ignora pedidos que não sejam exatamente as mesmas cartas. */
export function reorderHand(s: PifeState, playerId: string, ids: string[]): PifeState {
  const player = s.players.find((p) => p.id === playerId);
  if (!player || ids.length !== player.hand.length || new Set(ids).size !== ids.length) return s;
  const hand = ids.map((id) => player.hand.find((c) => c.id === id));
  if (hand.some((c) => !c)) return s;
  return { ...s, players: withHand(s, playerId, hand as Card[]) };
}

export function arrangeHand(s: PifeState, hand: Card[], how: 'naipe' | 'valor' | 'jogos'): string[] {
  const out =
    how === 'naipe' ? hand.slice().sort(bySuit) : how === 'valor' ? hand.slice().sort(byRank) : autoGroup(hand, meldContext(s));
  return out.map((c) => c.id);
}

/** O que um jogador pode ver: nunca a mão dos outros nem o monte. */
export function pifeViewFor(s: PifeState, viewerId: string | null): PifeState {
  const open = s.phase === 'roundEnd';
  const mine = s.drawn && currentPlayer(s).id === viewerId;
  return {
    ...s,
    players: s.players.map((p) =>
      open || p.id === viewerId ? p : { ...p, hand: p.hand.map((c, i) => hiddenCard(c.deck, `${p.id}-${i}`)) },
    ),
    stock: s.stock.map((c, i) => hiddenCard(i === s.stock.length - 1 ? c.deck : 0, `monte-${i}`)),
    drawn: s.drawn && (mine || s.drawn.from === 'discard') ? s.drawn : s.drawn && { cardId: 'oculta', from: s.drawn.from },
  };
}
