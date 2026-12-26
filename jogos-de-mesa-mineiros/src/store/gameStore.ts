import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { actorOf, applyAction, deciders, matchOver, nextRound, viewFor, type GameState, type PlayerAction } from '../engine/actions';
import { burroTurn, createBurro } from '../engine/burroEngine';
import { createPife, currentPlayer } from '../engine/pifeEngine';
import { createEscopa } from '../engine/escopaEngine';
import { createTruco } from '../engine/trucoEngine';
import { createVinte, vinteTurn } from '../engine/vinteEngine';
import { RuleError, type Seat } from '../engine/types';
import { feedback, type Cue } from '../lib/feedback';
import { addMatch, matchRecord, type MatchRecord } from './history';
import { closeTable, holdSeat, isNative, openTable, resolveTable, type TableAddress } from '../net/lan';
import { openLink, type Link } from '../net/link';
import type { GuestMessage, HostMessage, LobbySeat, RelayToHost } from '../net/protocol';
import { createRunner } from './runner';
import { activeStyles, buildSeats, DEFAULT_SETUP, publicName, randomTrucoSeats, seatFirst, usualDecks, uniqueName, type GameId, type Setup } from './setup';

export type Screen = 'login' | 'history' | 'hub' | 'setup' | 'lobby' | 'join' | 'table';
export type Role = 'local' | 'host' | 'guest';

export interface SessionScore {
  pife?: number;
  vinte?: number;
  mineiro?: number;
  escopa?: number;
  truco?: number;
}

interface Store {
  screen: Screen;
  setup: Setup;
  muted: boolean;
  /** Modo inteligente: a mão se arruma sozinha, juntando o que está perto de virar jogo. */
  smart: boolean;
  /** Placar da sessão, por nome: partidas vencidas em cada jogo e, no Burro, as vezes que ficou burro. */
  session: Record<string, SessionScore>;
  /** Quem está usando este aparelho e quem já usou. */
  profile: string | null;
  profiles: string[];
  /** Partidas terminadas que passaram por este aparelho, da mais nova para a mais velha. */
  history: MatchRecord[];
  lastTable: string;
  /** Chegou pelo QR code: depois do nome, vai direto para a mesa. */
  invited: boolean;

  role: Role;
  /** Mesa completa (local ou dono) ou só a minha visão (convidado). */
  state: GameState | null;
  styles: string[];
  me: string | null;
  /** No passa-e-joga, quem está com o celular na mão. */
  holder: string | null;
  lobby: LobbySeat[];
  address: TableAddress | null;
  link: 'off' | 'conectando' | 'ok' | 'caiu';
  toast: { text: string; id: number } | null;
  /** Partida neste aparelho, guardada para o caso de o app ser fechado no meio. */
  saved: { state: GameState; styles: string[] } | null;

  go(screen: Screen): void;
  patchSetup(patch: Partial<Setup>): void;
  toggleMute(): void;
  setSmart(on: boolean): void;
  resetSession(): void;
  login(name: string): void;
  forgetProfile(name: string): void;
  clearHistory(): void;
  notify(text: string): void;
  pickGame(game: GameId): void;
  startLocal(): void;
  act(action: PlayerAction, as?: string): void;
  takePhone(playerId: string): void;
  next(): void;
  leave(): void;
  resume(): void;
  hostTable(): Promise<void>;
  startHosted(): void;
  joinTable(where: string, name: string): Promise<void>;
}

/** Quanto tempo o lugar de quem caiu fica guardado antes de aceitar outra pessoa. */
const SEAT_HOLD_MS = 60_000;
const PING_MS = 4000;
const SILENCE_MS = 13_000;
let heartbeat: ReturnType<typeof setInterval> | undefined;
/** Última mensagem de cada conexão. */
const heardAt = new Map<string, number>();
/** Depois que a mesa volta de uma queda, o prazo para os convidados voltarem. */
const REGROUP_MS = 6000;
let regroup: ReturnType<typeof setTimeout> | undefined;
const awaySince = new Map<string, number>();
let link: Link | null = null;
/** Conexão da rede → lugar na mesa, e aparelho → lugar, para reconhecer quem volta. */
const seatByClient = new Map<string, string>();
const seatByToken = new Map<string, string>();

function deviceToken(): string {
  const make = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36)).join('');
  try {
    // No navegador, por aba: dois jogadores na mesma máquina não se confundem.
    // No aplicativo, por aparelho: fechar e reabrir devolve o mesmo lugar.
    const store = isNative() ? localStorage : sessionStorage;
    const saved = store.getItem('jmm-token') ?? make();
    store.setItem('jmm-token', saved);
    return saved;
  } catch {
    return make();
  }
}

export const humansOf = (s: GameState) => s.players.filter((p) => p.kind === 'human');

/** Quem esta tela representa agora; null = ninguém (celular entre duas pessoas). */
export function viewerOf(s: Pick<Store, 'role' | 'me' | 'holder' | 'state'>): string | null {
  if (!s.state) return null;
  if (s.role !== 'local') return s.me;
  const humans = humansOf(s.state);
  return humans.length === 1 ? humans[0].id : s.holder;
}

export const isPassAndPlay = (s: Pick<Store, 'role' | 'state'>) =>
  s.role === 'local' && !!s.state && humansOf(s.state).length > 1;

/** O Burro de bater na mesa saiu do aplicativo: o placar dele segue valendo no Burro, e a partida parada some. */
function withoutOldBurro(old: Partial<Store>, setup: Setup): Partial<Store> {
  const gone = (game: string | undefined) => game === 'burro';
  if (gone(setup.game)) setup.game = 'mineiro';
  // Burro da 1.3.0 parado no meio: ainda não guardava as voltas jogadas.
  const game = old.saved?.state;
  if (game?.game === 'mineiro') game.tricks ??= [];
  // Escopa da 1.4.0 parada no meio: não guardava a mesa de antes da jogada.
  if (game?.game === 'escopa') {
    game.lastTake ??= null;
    if (game.last) game.last.board ??= [...game.table, ...game.last.taken];
  }
  const session = Object.fromEntries(
    Object.entries((old.session ?? {}) as Record<string, SessionScore & { burro?: number }>).map(([name, { burro, ...score }]) => [name, burro ? { ...score, mineiro: (score.mineiro ?? 0) + burro } : score]),
  );
  return {
    ...old, session,
    history: (old.history ?? []).map((m) => (gone(m.game) ? { ...m, game: 'mineiro' } : m)),
    saved: gone(old.saved?.state.game) ? null : (old.saved ?? null),
  };
}

export const useGame = create<Store>()(
  persist(
    (set, get) => {
      const cue = (c: Cue) => feedback(c, get().muted);

      const runner = createRunner({
        state: () => get().state,
        act: (id, action) => attempt(id, action),
        replace: (next) => commit(next),
      });

      const sendTo = (to: string, data: HostMessage) => link?.send({ to, data });

      function broadcast() {
        const { role, state, styles, lobby, setup } = get();
        if (role !== 'host') return;
        for (const [client, seat] of seatByClient) {
          sendTo(
            client,
            state
              ? { t: 'view', you: seat, seats: lobby, styles, state: viewFor(state, seat) }
              : { t: 'lobby', you: seat, seats: lobby, game: setup.game },
          );
        }
      }

      /** Efeitos comuns a uma mesa que andou, no dono e no convidado. */
      function onStateChange(prev: GameState | null, next: GameState) {
        if (prev && next.phase === 'roundEnd' && prev.phase !== 'roundEnd') {
          cue(matchOver(next) ? 'vitoria' : 'batida');
          recordMatch(next);
        } else if (next.game === 'pife' && prev?.game === 'pife' && next.seq !== prev.seq) {
          if (next.falseKnock?.seq === next.seq) cue('erro');
          else if (next.phase === 'draw' && currentPlayer(next).id === viewerOf({ ...get(), state: next })) cue('vez');
          else cue(next.phase === 'draw' ? 'carta' : 'compra');
        } else if (next.game === 'vinte' && prev?.game === 'vinte' && next.seq !== prev.seq) {
          const moved = next.turn !== prev.turn || prev.phase === 'roundEnd';
          cue(moved && vinteTurn(next).id === viewerOf({ ...get(), state: next }) ? 'vez' : 'carta');
        } else if (next.game === 'mineiro' && prev?.game === 'mineiro' && next.seq !== prev.seq) {
          const moved = next.phase === 'turn' && (next.turn !== prev.turn || prev.phase !== 'turn');
          cue(moved && burroTurn(next).id === viewerOf({ ...get(), state: next }) ? 'vez' : next.stock.length < prev.stock.length ? 'compra' : 'carta');
        } else if ((next.game === 'escopa' || next.game === 'truco') && prev && next.seq !== prev.seq) {
          const loud = next.game === 'truco' ? next.phase === 'reply' : next.phase === 'show' && next.last!.sweep;
          const mine = (next.phase === 'turn' || next.phase === 'ten') && (actorOf(next) !== actorOf(prev) || prev.phase !== next.phase) && actorOf(next) === viewerOf({ ...get(), state: next });
          cue(loud ? 'batida' : mine ? 'vez' : 'carta');
        }
      }

      function recordMatch(s: GameState) {
        const ids = deciders(s);
        if (!ids.length) return;
        const session = { ...get().session };
        for (const { name } of s.players.filter((p) => ids.includes(p.id))) session[name] = { ...session[name], [s.game]: (session[name]?.[s.game] ?? 0) + 1 };
        set({ history: addMatch(get().history, matchRecord(s, get().lobby, Date.now())), session });
      }

      function commit(next: GameState) {
        const prev = get().state;
        if (next === prev) return;
        let holder = get().holder;
        if (isPassAndPlay({ role: get().role, state: next }) && prev && next.phase !== 'roundEnd') {
          const turnMoved = actorOf(next) !== actorOf(prev) || next.round !== prev.round;
          if (turnMoved || prev.phase === 'roundEnd') holder = null;
        }
        set({ state: next, holder, ...(get().role === 'local' ? { saved: { state: next, styles: get().styles } } : {}) });
        onStateChange(prev, next);
        broadcast();
        runner.sync();
      }

      /** Aplica uma jogada. O erro de regra volta para quem tentou. */
      function attempt(playerId: string, action: PlayerAction, onError: (msg: string) => void = () => undefined) {
        const { state } = get();
        if (!state) return;
        try {
          commit(applyAction(state, playerId, action));
        } catch (e) {
          if (!(e instanceof RuleError)) throw e;
          onError(e.message);
        }
      }

      function deal(seats: Seat[], role: Role) {
        const { setup } = get();
        const state =
          setup.game === 'pife'
            ? createPife(seats, { ...setup.pife, decks: setup.decks })
            : setup.game === 'vinte'
              ? createVinte(seats, { ...setup.vinte, decks: setup.decks })
              : setup.game === 'escopa'
              ? createEscopa(seats, { ...setup.escopa, decks: Math.min(2, setup.decks) })
              : setup.game === 'truco'
              ? createTruco(setup.truco.random ? randomTrucoSeats(seats, role === 'host' ? 'wifi' : setup.mode) : seats)
              : createBurro(seats, { decks: setup.decks });
        runner.clear();
        set({ role, state, styles: activeStyles(setup), holder: null, me: role === 'host' ? 'p0' : null, screen: 'table', saved: role === 'local' ? { state, styles: activeStyles(setup) } : get().saved });
        broadcast();
        runner.sync();
      }

      const patchSeat = (id: string, patch: Partial<LobbySeat>) =>
        set({ lobby: get().lobby.map((s) => (s.id === id ? { ...s, ...patch } : s)) });

      /** Quem cai é substituído por um bot; quando volta, reassume o lugar. */
      function setAway(seatId: string, away: boolean) {
        patchSeat(seatId, { away });
        if (away) awaySince.set(seatId, Date.now());
        else awaySince.delete(seatId);
        const { state } = get();
        if (!state) return;
        const kind = away ? ('esperto' as const) : ('human' as const);
        const swap = <T extends Seat>(players: T[]) => players.map((p) => (p.id === seatId ? { ...p, kind } : p));
        commit({ ...state, players: swap(state.players as Seat[]) } as GameState);
      }

      function dropClient(client: string, forget: boolean) {
        const seat = seatByClient.get(client);
        if (!seat) return;
        seatByClient.delete(client);
        if ([...seatByClient.values()].includes(seat)) return; // já voltou por outra conexão
        vacate(seat, forget);
      }

      /** A mesa caiu e voltou: quem não reapareceu perde a vez para um bot. */
      function sweepMissing() {
        const present = new Set(seatByClient.values());
        for (const s of get().lobby) if (s.id !== 'p0' && s.kind === 'human' && !s.away && !present.has(s.id)) vacate(s.id, false);
      }

      function vacate(seat: string, forget: boolean) {
        const name = get().lobby.find((s) => s.id === seat)?.name;
        if (get().state) {
          setAway(seat, true);
          get().notify(`${name} caiu da rede. Um bot segura o lugar.`);
        } else {
          patchSeat(seat, { kind: 'aberto', name: 'Lugar livre', away: false });
          for (const [token, id] of seatByToken) if (id === seat) seatByToken.delete(token);
        }
        if (forget) {
          for (const [token, id] of seatByToken) if (id === seat) seatByToken.delete(token);
          awaySince.set(seat, 0); // saiu por vontade própria: o lugar já está livre
        }
        broadcast();
      }

      function renameSeat(id: string, name: string) {
        patchSeat(id, { name });
        const { state } = get();
        const rename = <T extends Seat>(players: T[]) => players.map((p) => (p.id === id ? { ...p, name } : p));
        if (state) set({ state: { ...state, players: rename(state.players as Seat[]) } as GameState });
      }

      /**
       * Sinal de vida. O navegador responde ao servidor mesmo com a página travada,
       * por isso quem confere é o próprio jogo: calado demais, um bot segura o lugar.
       */
      function startHeartbeat() {
        let last = Date.now();
        clearInterval(heartbeat);
        heartbeat = setInterval(() => {
          const now = Date.now();
          // O dono é que ficou parado (app em segundo plano): ninguém tem culpa.
          if (now - last > PING_MS * 2) for (const c of heardAt.keys()) heardAt.set(c, now);
          last = now;
          sendTo('*', { t: 'ping' });
          for (const client of [...seatByClient.keys()]) if (now - (heardAt.get(client) ?? now) > SILENCE_MS) dropClient(client, false);
        }, PING_MS);
      }

      function hello(client: string, token: string, name: string) {
        const known = seatByClient.get(client) ?? seatByToken.get(token);
        const { lobby, state } = get();
        const wanted = publicName(name, 'Visitante');
        // Lugar reservado a quem volta (pelo aparelho ou pelo nome); depois, lugar livre; no meio do jogo, o de quem saiu.
        const mine = lobby.find((s) => s.id === known) ?? lobby.find((s) => state && s.away && s.name.toLowerCase() === wanted.toLowerCase());
        const seat = mine ?? lobby.find((s) => s.kind === 'aberto' || (state && s.away && Date.now() - (awaySince.get(s.id) ?? 0) > SEAT_HOLD_MS));
        if (!seat) return sendTo(client, { t: 'full' });
        for (const [t, id] of seatByToken) if (id === seat.id && t !== token) seatByToken.delete(t);
        for (const [c, id] of seatByClient) if (id === seat.id && c !== client) seatByClient.delete(c);
        seatByToken.set(token, seat.id);
        seatByClient.set(client, seat.id);
        if (state) {
          if (!mine) renameSeat(seat.id, uniqueName(wanted, new Set(lobby.filter((s) => s.id !== seat.id).map((s) => s.name))));
          const back = seat.away;
          setAway(seat.id, false);
          if (back) get().notify(mine ? `${seat.name} voltou para a mesa.` : `${get().lobby.find((s) => s.id === seat.id)!.name} entrou no lugar de ${seat.name}.`);
        } else {
          const used = new Set(lobby.filter((s) => s.id !== seat.id && s.kind === 'human').map((s) => s.name));
          patchSeat(seat.id, { kind: 'human', away: false, name: uniqueName(wanted, used) });
        }
        broadcast();
      }

      function onRelay(msg: RelayToHost) {
        if (msg.event === 'leave') heardAt.delete(msg.from);
        if (msg.event === 'leave') return dropClient(msg.from, false);
        heardAt.set(msg.from, Date.now());
        if (msg.event !== 'msg' || !msg.data || typeof msg.data !== 'object') return;
        const data = msg.data;
        if (data.t === 'hello') return hello(msg.from, String(data.token), String(data.name ?? ''));
        if (data.t === 'bye') return dropClient(msg.from, true);
        const seat = seatByClient.get(msg.from);
        if (!seat) return sendTo(msg.from, { t: 'who' });
        if (data.t === 'action' && data.action && typeof data.action === 'object') {
          const action = data.action;
          attempt(seat, action, (message) => sendTo(msg.from, { t: 'toast', message }));
        }
      }

      let introduce = () => {};

      function onHostMessage(msg: HostMessage) {
        switch (msg.t) {
          case 'ping':
            return void link?.send({ t: 'pong' } satisfies GuestMessage);
          case 'who':
            return introduce();
          case 'lobby':
            return set({ me: msg.you, lobby: msg.seats, state: null, screen: 'lobby', link: 'ok', setup: { ...get().setup, game: msg.game } });
          case 'view': {
            const prev = get().state;
            set({ me: msg.you, lobby: msg.seats, styles: msg.styles, state: msg.state, screen: 'table', link: 'ok' });
            return onStateChange(prev, msg.state);
          }
          case 'toast':
            cue('erro');
            return get().notify(msg.message);
          case 'bye':
            get().leave();
            return get().notify('O dono encerrou a mesa.');
          case 'full':
            get().leave();
            set({ screen: 'join' });
            return get().notify('A mesa está completa. Se você caiu dela, entre com o mesmo nome.');
        }
      }

      function hangUp() {
        clearTimeout(regroup);
        clearInterval(heartbeat);
        heardAt.clear();
        awaySince.clear();
        link?.close();
        link = null;
        seatByClient.clear();
        seatByToken.clear();
        runner.clear();
        if (get().role === 'guest') void closeTable();
      }

      return {
        screen: 'login',
        setup: DEFAULT_SETUP,
        muted: false,
        smart: true,
        session: {},
        profile: null,
        profiles: [],
        history: [],
        lastTable: '',
        invited: false,
        role: 'local',
        state: null,
        styles: [],
        me: null,
        holder: null,
        lobby: [],
        address: null,
        link: 'off',
        toast: null,
        saved: null,

        go: (screen) => set({ screen }),
        patchSetup: (patch) => set({ setup: { ...get().setup, ...patch } }),
        setSmart: (smart) => set({ smart }),
        toggleMute: () => set({ muted: !get().muted }),
        resetSession: () => set({ session: {} }),
        login(name) {
          const clean = name.trim().slice(0, 14);
          if (!clean) return;
          const { profiles, setup } = get();
          // "corel" e "Corel" são a mesma pessoa.
          const known = profiles.find((p) => p.toLowerCase() === clean.toLowerCase()) ?? clean;
          set({
            profile: known,
            profiles: [known, ...profiles.filter((p) => p !== known)],
            setup: { ...setup, names: seatFirst(setup.names, known) },
            screen: get().invited ? 'join' : 'hub',
          });
        },
        forgetProfile: (name) => set({ profiles: get().profiles.filter((p) => p !== name), profile: get().profile === name ? null : get().profile }),
        clearHistory: () => set({ history: [], session: {} }),
        notify: (text) => set({ toast: { text, id: Date.now() + Math.random() } }),
        pickGame(game) {
          const { setup } = get();
          const players = game === 'truco' && (setup.players === 3 || setup.truco.random) ? 4 : setup.players;
          set({ setup: { ...setup, game, players, decks: usualDecks(game, players) }, screen: 'setup' });
        },

        startLocal() {
          try {
            deal(buildSeats(get().setup), 'local');
          } catch (e) {
            get().notify((e as Error).message);
          }
        },

        act(action, as) {
          const s = get();
          const id = as ?? viewerOf(s);
          if (!id || !s.state) return;
          if (s.role === 'guest') {
            // Arrumar a mão aparece na hora; o resto espera a mesa confirmar.
            if (action.t === 'order') set({ state: applyAction(s.state, id, action) });
            link?.send({ t: 'action', action } satisfies GuestMessage);
            return;
          }
          attempt(id, action, (message) => {
            cue('erro');
            get().notify(message);
          });
        },

        takePhone: (playerId) => set({ holder: playerId }),

        next() {
          const { state, role } = get();
          if (state && role !== 'guest') commit(nextRound(state));
        },

        resume() {
          const { saved } = get();
          if (!saved) return;
          runner.clear();
          set({ role: 'local', state: saved.state, styles: saved.styles, me: null, holder: null, screen: 'table' });
          runner.sync();
        },

        leave() {
          const { role } = get();
          if (role === 'guest') link?.send({ t: 'bye' } satisfies GuestMessage);
          if (role === 'host') sendTo('*', { t: 'bye' });
          hangUp();
          // Dá um instante para o aviso sair antes de desligar o servidor.
          if (role === 'host') setTimeout(() => get().role !== 'host' && void closeTable(), 400);
          set({ saved: role === 'local' ? null : get().saved, role: 'local', state: null, me: null, holder: null, lobby: [], address: null, link: 'off', screen: 'hub' });
        },

        async hostTable() {
          hangUp();
          const { setup } = get();
          const { address, url } = await openTable();
          const lobby = Array.from({ length: setup.players }, (_, i): LobbySeat =>
            i === 0
              ? { id: 'p0', name: publicName(setup.names[0], 'Anfitrião').slice(0, 14), kind: 'human', away: false }
              : { id: `p${i}`, name: 'Lugar livre', kind: 'aberto', away: false },
          );
          set({ role: 'host', me: 'p0', state: null, lobby, address, link: 'conectando', screen: 'lobby' });
          link = openLink(url, {
            onOpen: () => {
              if (get().link === 'caiu') regroup = setTimeout(sweepMissing, REGROUP_MS);
              startHeartbeat();
              set({ link: 'ok' });
            },
            onMessage: (m) => onRelay(m as RelayToHost),
            onDrop: () => {
              clearTimeout(regroup);
              clearInterval(heartbeat);
              heardAt.clear();
              seatByClient.clear();
              set({ link: 'caiu' });
            },
          });
        },

        startHosted() {
          const { lobby, setup } = get();
          const used = new Set(lobby.filter((s) => s.kind === 'human').map((s) => s.name));
          const filled = lobby.map((s, i): LobbySeat =>
            s.kind === 'aberto' ? { ...s, name: uniqueName(setup.botNames[i], used), kind: setup.bots[i] } : s,
          );
          set({ lobby: filled });
          try {
            deal(filled.map(({ id, name, kind }) => ({ id, name, kind: kind as Seat['kind'] })), 'host');
          } catch (e) {
            set({ lobby });
            get().notify((e as Error).message);
          }
        },

        async joinTable(where, name) {
          const target = await resolveTable(where);
          hangUp();
          set({ role: 'guest', lastTable: where, link: 'conectando', state: null, lobby: [] });
          const token = deviceToken();
          introduce = () => link?.send({ t: 'hello', token, name } satisfies GuestMessage);
          let entered = false;
          link = openLink(`ws://${target}/ws?role=guest`, {
            onOpen: () => introduce(),
            onMessage: (m) => {
              if (!entered) void holdSeat();
              entered = true;
              onHostMessage(m as HostMessage);
            },
            onDrop: (code) => {
              set({ link: 'caiu' });
              if (entered) return; // segue tentando voltar
              hangUp();
              set({ role: 'local', link: 'off' });
              get().notify(
                code === 4004 ? 'Não tem mesa aberta nesse endereço.' : code === 4005 ? 'A mesa já está completa.' : 'Não achei a mesa. Confira o número e se os dois estão no mesmo Wi-Fi.',
              );
            },
          }, SILENCE_MS);
        },
      };
    },
    {
      name: 'jogos-de-mesa-mineiros',
      version: 1,
      partialize: ({ setup, muted, smart, session, profile, profiles, history, lastTable, saved }) => ({
        setup, muted, smart, session, profile, profiles, history, lastTable, saved,
      }),
      // Opções novas ganham o valor padrão em quem já tinha o jogo.
      merge: (stored, current) => {
        const old = (stored ?? {}) as Partial<Store>;
        const setup = { ...DEFAULT_SETUP, ...old.setup, pife: { ...DEFAULT_SETUP.pife, ...old.setup?.pife }, vinte: { ...DEFAULT_SETUP.vinte, ...old.setup?.vinte }, escopa: { ...DEFAULT_SETUP.escopa, ...old.setup?.escopa }, truco: { ...DEFAULT_SETUP.truco, ...old.setup?.truco } };
        return { ...current, ...withoutOldBurro(old, setup), setup, screen: old.profile ? 'hub' : 'login' };
      },
    },
  ),
);
