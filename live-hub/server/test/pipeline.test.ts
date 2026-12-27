import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import { ConnectionManager, retryDelay } from '../src/connection/manager.js';
import { ProviderError, type LiveProvider, type ProviderHandlers } from '../src/connection/provider.js';
import { giftCombo, SIMULATED_GIFTS } from '../src/connection/simulator.js';
import { GiftStreakTracker } from '../src/events/giftStreaks.js';
import { EventQueue } from '../src/events/queue.js';
import { RuleEngine } from '../src/rules/engine.js';
import { defaultSettings } from '../src/schema.js';
import { censor, prepareSpeech, SpamGuard } from '../src/tts/filter.js';
import type { ConnectionStatus, GiftEvent, LiveEvent, Rule } from '../src/types.js';

const user = { id: 'u1', username: 'ana', nickname: 'Ana' };
const like = (count: number, id = 'u1'): LiveEvent => ({ id: `${Math.random()}`, ts: 0, user: { ...user, id }, type: 'like', count });
const rose = SIMULATED_GIFTS[0]!;

beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 }));
afterEach(() => mock.timers.reset());

describe('combos de presentes', () => {
  const setup = () => {
    const out: GiftEvent[] = [];
    return { out, finals: () => out.filter((e) => !e.streaking), tracker: new GiftStreakTracker((e) => out.push(e)) };
  };

  it('gera um único evento final, com o mesmo id das atualizações', () => {
    const { tracker, finals, out } = setup();
    giftCombo(rose, 5).forEach((m) => tracker.push(m));
    assert.deepEqual(finals().map((e) => [e.count, e.diamonds]), [[5, 5]]);
    assert.equal(new Set(out.map((e) => e.id)).size, 1);
  });

  it('ignora repeatEnd duplicado', () => {
    const { tracker, finals } = setup();
    const messages = giftCombo(rose, 3);
    [...messages, messages.at(-1)!].forEach((m) => tracker.push(m));
    assert.equal(finals().length, 1);
  });

  it('fecha por tempo e conta só a diferença se o combo continuar', () => {
    const { tracker, finals } = setup();
    const messages = giftCombo(rose, 5);
    messages.slice(0, 3).forEach((m) => tracker.push(m));
    mock.timers.tick(10_000);
    messages.slice(3).forEach((m) => tracker.push(m));
    assert.deepEqual(finals().map((e) => e.count), [3, 2]);
  });

  it('emite na hora presentes que não fazem combo', () => {
    const { tracker, finals } = setup();
    tracker.push({ ...giftCombo(rose, 1)[0]!, streakable: false });
    assert.equal(finals().length, 1);
  });
});

describe('fila', () => {
  it('soma curtidas do mesmo usuário e mantém a última atualização do combo', () => {
    const batches: LiveEvent[][] = [];
    const queue = new EventQueue((b) => batches.push(b));
    const tracker = new GiftStreakTracker((e) => queue.push(e));
    queue.push(like(5)); queue.push(like(7)); queue.push(like(1, 'u2'));
    giftCombo(rose, 4).forEach((m) => tracker.push(m));
    mock.timers.tick(150);
    assert.deepEqual(batches.flat().map((e) => 'count' in e && e.count), [12, 1, 4]);
  });

  it('cheia, descarta entradas antes de presentes', () => {
    const got: LiveEvent[] = [];
    const queue = new EventQueue((b) => got.push(...b), { intervalMs: 10, batchSize: 10, maxSize: 2 });
    new GiftStreakTracker((e) => queue.push(e)).push(giftCombo(rose, 1).at(-1)!);
    for (let i = 0; i < 5; i++) queue.push({ id: `${i}`, ts: 0, user, type: 'join' });
    mock.timers.tick(10);
    assert.deepEqual(got.map((e) => e.type), ['gift', 'join']);
  });
});

describe('regras', () => {
  const rule = (patch: Partial<Rule>): Rule => ({
    id: 'r', name: 'r', enabled: true, cooldownMs: 0, trigger: { type: 'follow' },
    actions: [{ type: 'tts', text: 'oi' }, { type: 'goal', amount: 1, per: 'unit' }], ...patch,
  });
  const gift: GiftEvent = { id: 'g', ts: 0, user, type: 'gift', giftId: '5655', giftName: 'Rose', count: 3, diamonds: 3, streaking: false };

  it('casa presente por nome ou id e ignora combo aberto', () => {
    const engine = new RuleEngine();
    for (const name of ['rose', '5655', '']) {
      assert.equal(engine.evaluate(gift, [rule({ trigger: { type: 'gift', gift: name, minDiamonds: 0 } })]).length, 2);
    }
    const any = [rule({ trigger: { type: 'gift', gift: '', minDiamonds: 0 } })];
    assert.equal(engine.evaluate({ ...gift, streaking: true }, any).length, 0);
    assert.equal(engine.evaluate(gift, [rule({ trigger: { type: 'gift', gift: 'Leão', minDiamonds: 0 } })]).length, 0);
  });

  it('acumula curtidas e guarda o resto', () => {
    const engine = new RuleEngine();
    const rules = [rule({ trigger: { type: 'like', every: 100 } })];
    assert.equal(engine.evaluate(like(60), rules).length, 0);
    assert.equal(engine.evaluate(like(190), rules)[0]?.units, 200);
    assert.equal(engine.evaluate(like(50), rules)[0]?.units, 100);
  });

  it('o intervalo silencia a voz, mas não a meta', () => {
    const engine = new RuleEngine();
    const follow: LiveEvent = { id: 'f', ts: 0, user, type: 'follow' };
    const rules = [rule({ cooldownMs: 1000 })];
    const types = (now: number) => engine.evaluate(follow, rules, now).map((f) => f.action.type);
    assert.deepEqual([types(0), types(500), types(1000)], [['tts', 'goal'], ['goal'], ['tts', 'goal']]);
  });
});

describe('filtro do TTS', () => {
  const words = defaultSettings.tts.blockedWords;

  it('pega variações de palavrões sem censurar palavras inocentes', () => {
    for (const text of ['PUTA', 'puuuta!!', 'p u t a', 'p.u.t.a', 'c4r4lh0', 'cuzão']) {
      assert.equal(censor(text, words).found, true, text);
    }
    for (const text of ['computador', 'deputado', 'cuidado', 'e o a', 'documento', 'Níger']) {
      assert.equal(censor(text, words).found, false, text);
    }
  });

  it('limpa links, emojis e repetição, e limita o tamanho', () => {
    const speak = (t: string) => prepareSpeech(t, defaultSettings.tts);
    assert.equal(speak('veja https://x.com/abc 😀 kkkkkkkkk'), 'veja link kkk');
    assert.equal(speak('😀😀'), null);
    assert.equal(speak('ab '.repeat(200))!.length, defaultSettings.tts.maxLength);
  });

  it('bloqueia flood por usuário e texto repetido', () => {
    const guard = new SpamGuard();
    assert.equal(guard.allow('a', 'oi', 5000, 0), true);
    assert.equal(guard.allow('a', 'tudo bem', 5000, 100), false);
    assert.equal(guard.allow('b', 'OIII!', 5000, 100), false);
    assert.equal(guard.allow('a', 'tudo bem', 5000, 5000), true);
  });
});

describe('conexão', () => {
  function setup(results: (ProviderError | null)[]) {
    const statuses: ConnectionStatus[] = [];
    const handlers: ProviderHandlers[] = [];
    const manager = new ConnectionManager((): LiveProvider => ({
      connect: async (_u, h) => { handlers.push(h); const r = results.shift(); if (r) throw r; },
      disconnect: async () => {},
    }), { onStatus: (s) => statuses.push(s), onEvent() {}, onViewers() {}, onGiftCatalog() {} });
    return { manager, statuses, handlers };
  }
  const settle = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

  it('reconecta sozinha após uma queda', async () => {
    const { manager, handlers } = setup([null, null]);
    manager.connect('ana', 'tiktok');
    await settle();
    assert.equal(manager.status.state, 'connected');
    handlers[0]!.onClosed(new ProviderError('network', 'caiu'));
    assert.equal(manager.status.state, 'reconnecting');
    mock.timers.tick(2000);
    await settle();
    assert.equal(manager.status.state, 'connected');
    // Um aviso atrasado da conexão antiga não derruba a nova.
    handlers[0]!.onClosed(new ProviderError('network', 'velho'));
    assert.equal(manager.status.state, 'connected');
    manager.disconnect();
  });

  it('detecta conexão sem tráfego', async () => {
    const { manager } = setup([null]);
    manager.connect('ana', 'tiktok');
    await settle();
    mock.timers.tick(180_000);
    assert.equal(manager.status.state, 'reconnecting');
    manager.disconnect();
  });

  it('desconectar cancela a nova tentativa', async () => {
    const { manager, handlers } = setup([new ProviderError('offline', 'off')]);
    manager.connect('ana', 'tiktok');
    await settle();
    assert.equal(manager.status.state, 'offline');
    manager.disconnect();
    mock.timers.tick(600_000);
    await settle();
    assert.equal(handlers.length, 1);
  });

  it('respeita o tempo de espera do rate limit e desiste de usuário inválido', () => {
    assert.equal(retryDelay(new ProviderError('rate_limited', '', 900_000), 1), 900_000);
    assert.equal(retryDelay(new ProviderError('rate_limited', ''), 1), 300_000);
    assert.equal(retryDelay(new ProviderError('invalid_user', ''), 1), null);
    assert.ok(retryDelay(new ProviderError('network', ''), 50)! <= 120_000);
  });
});
