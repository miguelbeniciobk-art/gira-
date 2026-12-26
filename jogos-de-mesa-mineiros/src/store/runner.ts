import { chooseDraw, choosePass, choosePlay, reactionDelay, signalDelay, wantsCut, wantsHit } from '../engine/ai';
import type { GameState, PlayerAction } from '../engine/actions';
import { allSelected, closeReaction, pendingReactions, quadraHolders, resolvePasses, selectPass, type BurroState } from '../engine/burroEngine';
import { autoWin, canTryCut, currentPlayer, type PifeState } from '../engine/pifeEngine';
import { closeNatural, GOAL, handTotal, naturals, vinteTurn, type VinteState } from '../engine/vinteEngine';
import { secureRng } from '../engine/rng';

export interface Table {
  state(): GameState | null;
  act(playerId: string, action: PlayerAction): void;
  replace(next: GameState): void;
  /** Quanto falta para a reação valer (celular indo para o meio da mesa). */
  opensIn(): number;
  /** Folga para a reação de quem está em outro aparelho chegar. */
  graceMs(): number;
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

function burroJobs(s: BurroState, table: Table): Job[] {
  const now = () => table.state() as BurroState;
  const jobs: Job[] = [];
  const turn = `${s.round}:${s.passes}`;
  if (s.phase === 'passing') {
    const botHolders = s.rules.calm ? [] : quadraHolders(s).filter((p) => p.kind !== 'human');
    for (const p of botHolders) {
      jobs.push({ key: `sinal:${turn}:${p.id}`, delay: () => signalDelay(p.kind), run: () => table.act(p.id, { t: 'signal' }) });
    }
    // Com quadra na mão de um bot, a roda espera o sinal dele.
    if (!botHolders.length && s.players.every((p) => p.kind !== 'human' || s.selections[p.id])) {
      jobs.push({
        key: `roda:${turn}`,
        delay: () => (s.players.some((p) => p.kind === 'human') ? 500 : 900),
        run: () => {
          let next = now();
          for (const p of next.players) {
            if (!next.selections[p.id]) next = selectPass(next, p.id, choosePass(p.hand, p.kind));
          }
          if (allSelected(next)) table.replace(resolvePasses(next));
        },
      });
    }
  }
  if (s.phase === 'reaction') {
    const pending = pendingReactions(s);
    for (const p of pending) {
      if (p.kind === 'human') continue;
      let ms = 0;
      jobs.push({
        key: `reacao:${s.round}:${p.id}`,
        delay: () => {
          ms = Math.min(reactionDelay(p.kind, s.rules.signal), s.rules.windowMs);
          return table.opensIn() + ms;
        },
        run: () => table.act(p.id, { t: 'react', ms }),
      });
    }
    const close = () => table.replace(closeReaction(now()));
    jobs.push({ key: `fim:${s.round}`, delay: () => table.opensIn() + s.rules.windowMs + table.graceMs(), run: close });
    if (pending.length === 0) jobs.push({ key: `todos:${s.round}`, delay: () => 350, run: close });
    else if (pending.length === 1 && pending[0].kind === 'human' && s.players.length > 2) {
      // Só falta um: passada a tolerância, já se sabe quem ficou por último.
      jobs.push({
        key: `ultimo:${s.round}:${pending[0].id}`,
        delay: () => table.opensIn() + s.rules.toleranceMs + table.graceMs() + 250,
        run: close,
      });
    }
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
    const jobs = !s ? [] : s.game === 'pife' ? pifeJobs(s, table) : s.game === 'vinte' ? vinteJobs(s, table) : burroJobs(s, table);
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
