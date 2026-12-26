import { chooseCard, chooseDraw, choosePlay, wantsCut, wantsHit } from '../engine/ai';
import type { GameState, PlayerAction } from '../engine/actions';
import { chooseEscopa } from '../engine/aiEscopa';
import { chooseTruco, replyTruco, wantsRaise } from '../engine/aiTruco';
import { escopaTurn, settleEscopa, type EscopaState } from '../engine/escopaEngine';
import { collectTruco, trucoTurn, type TrucoState } from '../engine/trucoEngine';
import { collect, burroTurn, mustEat, mustPass, type BurroState } from '../engine/burroEngine';
import { autoWin, canTryCut, currentPlayer, type PifeState } from '../engine/pifeEngine';
import { closeNatural, GOAL, handTotal, naturals, vinteTurn, type VinteState } from '../engine/vinteEngine';
import { secureRng } from '../engine/rng';

export interface Table {
  state(): GameState | null;
  act(playerId: string, action: PlayerAction): void;
  replace(next: GameState): void;
}

interface Job {
  key: string;
  delay(): number;
  run(): void;
}

const spread = (min: number, max: number) => min + (max - min) * secureRng();

function pifeJobs(s: PifeState, table: Table): Job[] {
  if (s.phase === 'roundEnd') return [];
  const jobs: Job[] = [];
  const player = currentPlayer(s);
  const now = () => table.state() as PifeState;
  for (const p of s.players) {
    if (p.kind === 'human' || !canTryCut(s, p.id)) continue;
    jobs.push({
      key: `corte:${s.seq}:${p.id}`,
      delay: () => spread(700, 1300),
      run: () => wantsCut(now(), p.id) && table.act(p.id, { t: 'cut' }),
    });
  }
  if (player.kind === 'human') {
    const win = autoWin(s, player.id);
    // Um instante para a pessoa ver a carta que fechou o jogo.
    if (win) jobs.push({ key: `vitoria:${s.seq}`, delay: () => 800, run: () => table.act(player.id, { t: 'knock', discardId: win.discardId }) });
    return jobs;
  }
  if (s.phase === 'draw') {
    // Dá tempo de alguém cortar antes de o bot comprar.
    const someoneMayCut = s.players.some((p) => canTryCut(s, p.id));
    jobs.push({
      key: `compra:${s.seq}`,
      delay: () => (someoneMayCut ? spread(2400, 3000) : spread(700, 1200)),
      run: () => table.act(player.id, { t: 'draw', from: chooseDraw(now(), player.id) }),
    });
  } else {
    jobs.push({
      key: `jogada:${s.seq}`,
      delay: () => spread(800, 1400),
      run: () => {
        const play = choosePlay(now(), player.id);
        table.act(player.id, play.type === 'knock' ? { t: 'knock', discardId: play.discardId } : { t: 'discard', cardId: play.cardId });
      },
    });
  }
  return jobs;
}

function vinteJobs(s: VinteState, table: Table): Job[] {
  if (s.phase === 'roundEnd') return [];
  const now = () => table.state() as VinteState;
  if (naturals(s).length) return [{ key: `natural:${s.seq}`, delay: () => 1300, run: () => table.replace(closeNatural(now())) }];
  const player = vinteTurn(s);
  // Fechou 21 ou estourou: a vez passa sozinha, depois de dar tempo de ver a carta.
  if (handTotal(player.hand).total >= GOAL) return [{ key: `fechou:${s.seq}`, delay: () => 1500, run: () => table.act(player.id, { t: 'stand' }) }];
  if (player.kind === 'human') return [];
  return [{ key: `pede:${s.seq}`, delay: () => spread(800, 1400), run: () => table.act(player.id, { t: wantsHit(now(), player.id) ? 'hit' : 'stand' }) }];
}

function burroJobs(s: BurroState, table: Table): Job[] {
  if (s.phase === 'roundEnd') return [];
  const now = () => table.state() as BurroState;
  // Um tempo para todos verem quem levou a volta.
  if (s.phase === 'trickEnd') return [{ key: `recolhe:${s.seq}`, delay: () => 3000, run: () => table.replace(collect(now())) }];
  const player = burroTurn(s);
  if (mustPass(s)) return [{ key: `passa:${s.seq}`, delay: () => 1300, run: () => table.act(player.id, { t: 'skip' }) }];
  if (player.kind === 'human') return [];
  if (mustEat(s)) return [{ key: `come:${s.seq}`, delay: () => spread(450, 650), run: () => table.act(player.id, { t: 'eat' }) }];
  return [{ key: `joga:${s.seq}`, delay: () => spread(800, 1300), run: () => table.act(player.id, { t: 'play', cardId: chooseCard(now(), player.id) }) }];
}

function escopaJobs(s: EscopaState, table: Table): Job[] {
  if (s.phase === 'roundEnd') return [];
  const now = () => table.state() as EscopaState;
  // As cartas pegas ficam na mesa um tempo, para todos verem.
  if (s.phase === 'show') return [{ key: `pega:${s.seq}`, delay: () => (s.last?.sweep ? 4000 : 3200), run: () => table.replace(settleEscopa(now())) }];
  const player = escopaTurn(s);
  if (player.kind === 'human') return [];
  return [{ key: `escopa:${s.seq}`, delay: () => spread(1600, 2300), run: () => { const p = chooseEscopa(now(), player.id); table.act(player.id, { t: 'play', cardId: p.cardId, take: p.take }); } }];
}

function trucoJobs(s: TrucoState, table: Table): Job[] {
  if (s.phase === 'roundEnd') return [];
  const now = () => table.state() as TrucoState;
  if (s.phase === 'trickEnd') return [{ key: `vaza:${s.seq}`, delay: () => 3000, run: () => table.replace(collectTruco(now())) }];
  const player = s.asked ? s.players.find((p) => p.id === s.asked)! : trucoTurn(s);
  if (player.kind === 'human') return [];
  if (s.asked) return [{ key: `responde:${s.seq}`, delay: () => spread(1500, 2400), run: () => table.act(player.id, { t: replyTruco(now(), player.id) }) }];
  return [{ key: `truco:${s.seq}`, delay: () => spread(900, 1500), run: () => table.act(player.id, wantsRaise(now(), player.id) ? { t: 'raise' } : { t: 'play', cardId: chooseTruco(now(), player.id) }) }];
}

function jobsFor(s: GameState, table: Table): Job[] {
  switch (s.game) {
    case 'pife': return pifeJobs(s, table);
    case 'vinte': return vinteJobs(s, table);
    case 'escopa': return escopaJobs(s, table);
    case 'truco': return trucoJobs(s, table);
    case 'mineiro': return burroJobs(s, table);
  }
}

/** Agenda as jogadas dos bots. Cada tarefa tem uma chave: a mesma situação nunca é agendada duas vezes. */
export function createRunner(table: Table) {
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const done = new Set<string>();
  const clear = () => {
    timers.forEach((t) => clearTimeout(t));
    timers.clear();
    done.clear();
  };
  const sync = () => {
    const s = table.state();
    const jobs = s ? jobsFor(s, table) : [];
    const wanted = new Set(jobs.map((j) => j.key));
    for (const [key, timer] of timers) {
      if (wanted.has(key)) continue;
      clearTimeout(timer);
      timers.delete(key);
    }
    for (const key of done) if (!wanted.has(key)) done.delete(key);
    for (const job of jobs) {
      if (timers.has(job.key) || done.has(job.key)) continue;
      timers.set(
        job.key,
        setTimeout(() => {
          timers.delete(job.key);
          done.add(job.key);
          job.run();
        }, job.delay()),
      );
    }
  };
  return { sync, clear };
}
