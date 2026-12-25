import { buildDecks, hiddenCard, RANKS, shuffle } from './deck';
import { randomInt, secureRng, type Rng } from './rng';
import { RuleError, type Card, type Rank, type Seat } from './types';

export const QUADRA = 4;
/** Ordem da escolha automática: A, K, Q, J e daí para baixo. */
export const HIGH_RANKS: readonly Rank[] = [1, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];
const EXTRA_RANKS = 2;

export type BurroDeckMode = 'auto' | 'sorteio' | 'escolha' | 'estendido';
export type BurroSignal = 'centro' | 'discreto' | 'em-pe';
export type BurroWord = 'BURRO' | 'BURRINHO';

export interface BurroRules {
  decks: number;
  deckMode: BurroDeckMode;
  /** Valores escolhidos à mão no modo "escolha". */
  ranks: Rank[];
  signal: BurroSignal;
  /** Tempo máximo para reagir ao sinal. */
  windowMs: number;
  /** Diferença que ainda conta como empate na reação. */
  toleranceMs: number;
  word: BurroWord;
  /** Sem gesto final: a quadra encerra a rodada sozinha. */
  calm: boolean;
}

export interface BurroPlan {
  ok: boolean;
  message: string;
  /** N jogadores x 4 cartas. */
  dealt: number;
  total: number;
  /** Cartas que ficam girando no monte. */
  rotating: number;
  ranksNeeded: number;
}

export interface BurroPlayer extends Seat {
  hand: Card[];
  letters: number;
}

export interface BurroResult {
  reason: 'reacao' | 'sinal-falso' | 'calmo';
  loserId: string | null;
  quadraIds: string[];
  /** Do mais rápido ao mais lento; null = não reagiu. */
  order: { playerId: string; ms: number | null }[];
  tieBreak: 'tolerancia' | 'assento' | null;
}

export interface BurroState {
  game: 'burro';
  seq: number;
  rules: BurroRules;
  players: BurroPlayer[];
  /** Fila giratória: quem abre a roda recebe da frente; o último repõe atrás. */
  stock: Card[];
  ranks: Rank[];
  phase: 'passing' | 'reaction' | 'roundEnd';
  selections: Record<string, string>;
  signalBy: string | null;
  reactions: Record<string, number>;
  burned: string[];
  round: number;
  passes: number;
  result: BurroResult | null;
  /** Quem completou a palavra. */
  matchLoser: string | null;
}

type RankRules = Pick<BurroRules, 'deckMode' | 'ranks' | 'calm'>;

/**
 * Um valor por jogador. A dois, e no modo calmo, entra um valor a mais girando no
 * monte: sem ele, quando um fecha a quadra os outros fecham junto e ninguém perde.
 */
const minRanks = (players: number, calm: boolean) => players + (players === 2 || calm ? 1 : 0);

export function planBurro(players: number, rules: RankRules & Pick<BurroRules, 'decks'>): BurroPlan {
  const dealt = players * QUADRA;
  const needed = minRanks(players, rules.calm);
  const rankCount =
    rules.deckMode === 'escolha' ? new Set(rules.ranks).size : rules.deckMode === 'estendido' ? players + EXTRA_RANKS : needed;
  const total = rankCount * QUADRA * (rules.deckMode === 'estendido' ? rules.decks : 1);
  const ok = rankCount >= needed;
  const rotating = Math.max(0, total - dealt);
  const missing = needed - rankCount;
  return {
    ok,
    dealt,
    total,
    rotating,
    ranksNeeded: needed,
    message: ok
      ? `${players} jogadores × 4 = ${dealt} cartas${rotating ? `, mais ${rotating} girando no monte` : ''}.`
      : `Escolha mais ${missing} ${missing === 1 ? 'valor' : 'valores'}: esta mesa precisa de ${needed}.`,
  };
}

export function chooseRanks(players: number, rules: RankRules, rng: Rng = secureRng): Rank[] {
  switch (rules.deckMode) {
    case 'escolha':
      return [...new Set(rules.ranks)];
    case 'sorteio':
      return shuffle(RANKS, rng).slice(0, minRanks(players, rules.calm));
    case 'estendido':
      return HIGH_RANKS.slice(0, players + EXTRA_RANKS);
    case 'auto':
      return HIGH_RANKS.slice(0, minRanks(players, rules.calm));
  }
}

/**
 * Uma quadra completa por valor; no estendido entram todas as cópias. Cada carta sai de um
 * baralho sorteado: se um valor viesse inteiro do mesmo baralho, o verso entregaria a carta.
 */
export function buildBurroDeck(ranks: readonly Rank[], decks: number, extended: boolean, rng: Rng = secureRng): Card[] {
  const cards = buildDecks({ decks, ranks });
  if (extended) return cards;
  const perDeck = cards.length / decks;
  return Array.from({ length: perDeck }, (_, i) => cards[randomInt(decks, rng) * perDeck + i]);
}

const countByRank = (hand: Card[]) => {
  const counts = new Map<Rank, number>();
  for (const c of hand) counts.set(c.rank, (counts.get(c.rank) ?? 0) + 1);
  return counts;
};
export const biggestGroup = (hand: Card[]) => Math.max(0, ...countByRank(hand).values());
export const hasQuadra = (hand: Card[]) => hand.every((c) => !c.hidden) && biggestGroup(hand) >= QUADRA;
export const quadraHolders = (s: BurroState) => s.players.filter((p) => hasQuadra(p.hand));

function dealBurro(base: Omit<BurroState, 'stock' | 'ranks'>, rng: Rng): BurroState {
  const n = base.players.length;
  const ranks = chooseRanks(n, base.rules, rng);
  for (;;) {
    const cards = shuffle(buildBurroDeck(ranks, base.rules.decks, base.rules.deckMode === 'estendido', rng), rng);
    const hands = base.players.map((_, i) => cards.slice(i * QUADRA, (i + 1) * QUADRA));
    // Quadra servida não tem graça: embaralha e dá de novo.
    if (hands.some((h) => biggestGroup(h) >= QUADRA)) continue;
    return {
      ...base,
      ranks,
      players: base.players.map((p, i) => ({ ...p, hand: hands[i] })),
      stock: cards.slice(n * QUADRA),
    };
  }
}

export function createBurro(seats: Seat[], rules: BurroRules, rng: Rng = secureRng): BurroState {
  if (seats.length < 2 || seats.length > 4) throw new RuleError('O Burro é para 2 a 4 jogadores.');
  const plan = planBurro(seats.length, rules);
  if (!plan.ok) throw new RuleError(plan.message);
  return dealBurro(
    {
      game: 'burro',
      seq: 0,
      rules,
      players: seats.map((s) => ({ ...s, hand: [], letters: 0 })),
      phase: 'passing',
      selections: {},
      signalBy: null,
      reactions: {},
      burned: [],
      round: 1,
      passes: 0,
      result: null,
      matchLoser: null,
    },
    rng,
  );
}

export function nextBurroRound(s: BurroState, rng: Rng = secureRng): BurroState {
  if (s.phase !== 'roundEnd') throw new RuleError('A rodada ainda não acabou.');
  return dealBurro(
    {
      ...s,
      seq: s.seq + 1,
      players: s.matchLoser ? s.players.map((p) => ({ ...p, letters: 0 })) : s.players,
      phase: 'passing',
      selections: {},
      signalBy: null,
      reactions: {},
      burned: [],
      round: s.matchLoser ? 1 : s.round + 1,
      passes: 0,
      result: null,
      matchLoser: null,
    },
    rng,
  );
}

const findPlayer = (s: BurroState, id: string) => {
  const p = s.players.find((x) => x.id === id);
  if (!p) throw new RuleError('Jogador fora da mesa.');
  return p;
};

/** Separa a carta que vai para o vizinho. Pode trocar de ideia até a roda girar. */
export function selectPass(s: BurroState, playerId: string, cardId: string | null): BurroState {
  if (s.phase !== 'passing') throw new RuleError('Agora não é hora de passar carta.');
  const player = findPlayer(s, playerId);
  const selections = { ...s.selections };
  if (cardId === null) delete selections[playerId];
  else {
    if (!player.hand.some((c) => c.id === cardId)) throw new RuleError('Essa carta não está na sua mão.');
    selections[playerId] = cardId;
  }
  return { ...s, seq: s.seq + 1, selections };
}

export const allSelected = (s: BurroState) => s.players.every((p) => s.selections[p.id]);

/** Todos passam ao mesmo tempo para a esquerda. */
export function resolvePasses(s: BurroState, rng: Rng = secureRng): BurroState {
  if (s.phase !== 'passing') throw new RuleError('Agora não é hora de passar carta.');
  if (!allSelected(s)) throw new RuleError('Ainda falta gente escolher.');
  const n = s.players.length;
  const passed = s.players.map((p) => p.hand.find((c) => c.id === s.selections[p.id])!);
  // Quem abre a roda (compra do monte) é sorteado a cada troca: nenhum lugar leva
  // vantagem, e a roda não entra em ciclo como entraria com uma ordem fixa.
  const opener = Math.floor(rng() * n);
  const queue = [...s.stock, passed[(opener + n - 1) % n]];
  const fromStock = queue.shift()!;
  const next: BurroState = {
    ...s,
    seq: s.seq + 1,
    passes: s.passes + 1,
    selections: {},
    stock: queue,
    players: s.players.map((p, i) => ({
      ...p,
      hand: p.hand.map((c) => (c === passed[i] ? (i === opener ? fromStock : passed[(i + n - 1) % n]) : c)),
    })),
  };
  return s.rules.calm && quadraHolders(next).length ? endCalm(next) : next;
}

function finish(s: BurroState, result: BurroResult): BurroState {
  const players = s.players.map((p) => (p.id === result.loserId ? { ...p, letters: p.letters + 1 } : p));
  const burro = players.find((p) => p.letters >= s.rules.word.length);
  return { ...s, seq: s.seq + 1, players, phase: 'roundEnd', selections: {}, result, matchLoser: burro?.id ?? null };
}

/** Distância na roda, para a esquerda, a partir de quem deu o sinal. */
const seatDistance = (s: { players: Seat[] }, from: string, to: string) => {
  const n = s.players.length;
  const at = (id: string) => s.players.findIndex((p) => p.id === id);
  return (at(to) - at(from) + n) % n;
};

function endCalm(s: BurroState): BurroState {
  const holders = quadraHolders(s);
  const others = s.players.filter((p) => !holders.includes(p));
  const worst = Math.min(...others.map((p) => biggestGroup(p.hand)));
  const tied = others.filter((p) => biggestGroup(p.hand) === worst);
  const loser = tied.sort((a, b) => seatDistance(s, holders[0].id, b.id) - seatDistance(s, holders[0].id, a.id))[0];
  return finish(s, {
    reason: 'calmo',
    loserId: loser?.id ?? null,
    quadraIds: holders.map((p) => p.id),
    order: [],
    tieBreak: tied.length > 1 ? 'assento' : null,
  });
}

/** Dar o sinal. Com quadra, abre a reação; sem quadra, é sinal falso e custa uma letra. */
export function signal(s: BurroState, playerId: string): BurroState {
  if (s.phase !== 'passing') throw new RuleError('O sinal já foi dado.');
  if (s.rules.calm) throw new RuleError('No modo calmo não tem sinal.');
  const player = findPlayer(s, playerId);
  if (!hasQuadra(player.hand)) {
    return finish(s, { reason: 'sinal-falso', loserId: playerId, quadraIds: quadraHolders(s).map((p) => p.id), order: [], tieBreak: null });
  }
  return { ...s, seq: s.seq + 1, phase: 'reaction', selections: {}, signalBy: playerId, reactions: { [playerId]: 0 }, burned: [] };
}

/** `ms` conta desde que o sinal apareceu para aquele jogador. Negativo = queimou a largada. */
export function react(s: BurroState, playerId: string, ms: number): BurroState {
  if (s.phase !== 'reaction') throw new RuleError('Ninguém deu o sinal.');
  findPlayer(s, playerId);
  if (!Number.isFinite(ms)) throw new RuleError('Tempo de reação inválido.');
  if (s.reactions[playerId] !== undefined || s.burned.includes(playerId)) return s;
  if (ms < 0) return { ...s, seq: s.seq + 1, burned: [...s.burned, playerId] };
  return { ...s, seq: s.seq + 1, reactions: { ...s.reactions, [playerId]: ms } };
}

export const pendingReactions = (s: BurroState) =>
  s.players.filter((p) => s.reactions[p.id] === undefined && !s.burned.includes(p.id));

/**
 * Quem ficou por último. Critérios, em ordem:
 * 1. queimar a largada perde de todos; não reagir perde de qualquer reação;
 * 2. o tempo mais lento; quem ficou dentro da tolerância empata com ele;
 * 3. no empate entre gente e bot, perde o bot;
 * 4. persistindo, perde quem está mais longe de quem deu o sinal.
 */
export function lastToReact(s: BurroState): { loserId: string; tieBreak: BurroResult['tieBreak'] } {
  const time = (p: Seat) => {
    const ms = s.reactions[p.id];
    return ms === undefined || s.burned.includes(p.id) || ms > s.rules.windowMs ? Infinity : ms;
  };
  let racers = s.players.filter((p) => p.id !== s.signalBy);
  const burned = racers.filter((p) => s.burned.includes(p.id));
  if (burned.length === 1) return { loserId: burned[0].id, tieBreak: null };
  if (burned.length) racers = burned;
  const slowest = Math.max(...racers.map(time));
  let tied = racers.filter((p) => (slowest === Infinity ? time(p) === Infinity : slowest - time(p) <= s.rules.toleranceMs));
  if (tied.length === 1) return { loserId: tied[0].id, tieBreak: null };
  let tieBreak: BurroResult['tieBreak'] = 'assento';
  const bots = tied.filter((p) => p.kind !== 'human');
  if (slowest !== Infinity && bots.length && bots.length < tied.length) {
    tied = bots;
    tieBreak = 'tolerancia';
  }
  const loser = tied.reduce((far, p) => (seatDistance(s, s.signalBy!, p.id) > seatDistance(s, s.signalBy!, far.id) ? p : far));
  return { loserId: loser.id, tieBreak };
}

export function closeReaction(s: BurroState): BurroState {
  if (s.phase !== 'reaction') throw new RuleError('Ninguém deu o sinal.');
  const { loserId, tieBreak } = lastToReact(s);
  const order = s.players
    .map((p) => ({ playerId: p.id, ms: s.burned.includes(p.id) ? null : (s.reactions[p.id] ?? null) }))
    .sort((a, b) => (a.ms ?? Infinity) - (b.ms ?? Infinity));
  return finish(s, { reason: 'reacao', loserId, quadraIds: quadraHolders(s).map((p) => p.id), order, tieBreak });
}

export const lettersOf = (s: BurroState, p: BurroPlayer) => s.rules.word.slice(0, p.letters);

export function burroViewFor(s: BurroState, viewerId: string | null): BurroState {
  const open = s.phase === 'roundEnd';
  const selections: Record<string, string> = {};
  // Saber QUEM já escolheu, nunca o quê.
  for (const [id, card] of Object.entries(s.selections)) selections[id] = id === viewerId ? card : 'oculta';
  return {
    ...s,
    selections,
    players: s.players.map((p) =>
      open || p.id === viewerId ? p : { ...p, hand: p.hand.map((c, i) => hiddenCard(c.deck, `${p.id}-${i}`)) },
    ),
    stock: s.stock.map((c, i) => hiddenCard(c.deck, `monte-${i}`)),
  };
}
