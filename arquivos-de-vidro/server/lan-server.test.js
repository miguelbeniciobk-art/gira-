const test = require('node:test');
const assert = require('node:assert');
const WebSocket = require('ws');
const { criaServidor, carregaMotor } = require('./lan-server.js');

const AV = carregaMotor();

// Cliente de teste: guarda tudo o que recebeu e espera por condições.
function cliente(porta, nome, token) {
  return new Promise(ok => {
    const ws = new WebSocket(`ws://127.0.0.1:${porta}`);
    const c = { ws, msgs: [], view: null, envia: m => ws.send(JSON.stringify(m)) };
    c.ate = (f, ms = 15000) => new Promise((res, rej) => {
      const fim = Date.now() + ms;
      (function olha() { const r = f(c); if (r) res(r); else if (Date.now() > fim) rej(new Error('tempo esgotado: ' + f)); else setTimeout(olha, 10); })();
    });
    c.tem = tipo => c.msgs.find(m => m.type === tipo);
    ws.on('message', d => { const m = JSON.parse(d); c.msgs.push(m); if (m.type === 'state') c.view = m; if (m.type === 'welcome') c.token = m.token; });
    ws.on('open', () => { c.envia({ type: 'set_name', name: nome, token }); ok(c); });
  });
}

test('lobby, limite de 4, início só pelo anfitrião e sigilo das cartas', async t => {
  const s = await criaServidor({ porta: 0, host: '127.0.0.1' }); t.after(() => s.fecha());
  const a = await cliente(s.porta, 'Ana'); await a.ate(c => c.view);
  const b = await cliente(s.porta, 'Bia'); await b.ate(c => c.view && c.view.players.length === 2);
  b.envia({ type: 'start_game', fillBots: true });
  assert.match((await b.ate(c => c.tem('error'))).message, /anfitrião/);
  a.envia({ type: 'start_game', fillBots: true });
  await a.ate(c => c.view.phase === 'draw'); await b.ate(c => c.view.phase === 'draw');
  assert.equal(a.view.players.length, 4);
  assert.equal(a.view.players.filter(p => p.bot).length, 2);
  const c = await cliente(s.porta, 'Caio');
  assert.match((await c.ate(x => x.tem('refused'))).message, /andamento/);
  for (const x of [a, b]) for (const m of x.msgs) {
    const txt = JSON.stringify(m);
    assert.ok(!txt.includes('envelope"'), 'mensagem expõe o envelope');
    if (m.type === 'state') for (const p of m.players) assert.equal(typeof p.mao, 'number');
  }
});

test('jogadas inválidas não quebram a sala', async t => {
  const s = await criaServidor({ porta: 0, host: '127.0.0.1' }); t.after(() => s.fecha());
  const a = await cliente(s.porta, '<b>Ana</b>'); await a.ate(c => c.view);
  assert.ok(!/[<>]/.test(a.view.players[0].nome));
  a.envia({ type: 'start_game', fillBots: true }); await a.ate(c => c.view.phase === 'draw');
  for (const m of ['lixo', '[]', 'null', '{"type":"play_card"}', '{"type":"accuse","suspeito":"__proto__"}', '{"type":"start_game","difficulty":"constructor"}']) a.ws.send(m);
  await a.ate(c => c.view.turnoDe === c.view.you && c.view.phase === 'draw' && !c.view.pausado, 60000);
  a.envia({ type: 'draw_card' }); await a.ate(c => c.view.phase === 'play');
  a.envia({ type: 'play_card', cardId: a.view.hand[0].id, locationId: 'toString' });
  assert.match((await a.ate(c => c.msgs.filter(m => m.type === 'error').pop())).message, /./);
  assert.equal(a.view.hand.length, 3);
});

test('reconexão devolve a mesma mão e o caso espera quando todos caem', async t => {
  const s = await criaServidor({ porta: 0, host: '127.0.0.1' }); t.after(() => s.fecha());
  const a = await cliente(s.porta, 'Ana'); await a.ate(c => c.view);
  a.envia({ type: 'start_game', fillBots: false }); await a.ate(c => c.tem('error')); // sozinha e sem bots
  a.envia({ type: 'start_game', fillBots: true }); await a.ate(c => c.view.phase !== 'lobby');
  await a.ate(c => c.view.turnoDe === c.view.you && c.view.phase === 'draw' && !c.view.pausado, 60000);
  const mao = JSON.stringify(a.view.hand), eu = a.view.you;
  a.ws.close(); await a.ate(() => s.room.congelado);
  const b = await cliente(s.porta, 'Ana', a.token); await b.ate(c => c.view);
  assert.equal(b.view.you, eu); assert.equal(JSON.stringify(b.view.hand), mao); assert.ok(b.tem('log_sync'));
});

// Simulação acelerada: um relógio virtual executa os temporizadores em sequência.
function partida(rng) {
  let fila = [], t = 0, n = 0, fim = null, view = null;
  const ag = (f, ms) => { const e = { f, em: t + ms, n: n++ }; fila.push(e); return e; };
  const sala = new AV.Room({ rng, now: () => t, setTimer: ag, clearTimer: e => { fila = fila.filter(x => x !== e); }, deliver(id, m) {
    if (m.type === 'game_over') fim = m;
    if (m.type !== 'state') return;
    view = m;
    if (m.phase !== 'over') assert.ok(!('envelope' in m));
    if (m.phase === 'bluff' && m.bluff.por !== id) ag(() => sala.handle(id, { type: 'pass_bluff' }), 1000);
    if (m.turnoDe === id && !m.pausado && (m.phase === 'draw' || m.phase === 'play')) { const fase = m.phase; ag(() => {
      if (sala.phase !== fase || sala.atual().id !== id) return;
      if (fase === 'draw') return sala.handle(id, { type: 'draw_card' });
      const g = AV.Bot.acusacao(view, 'Cauteloso', rng); sala.handle(id, g ? { type: 'accuse', ...g } : AV.Bot.jogada(view, 'Cauteloso', rng));
    }, 2000); }
  } });
  sala.addHuman('eu', 'Eu'); sala.handle('eu', { type: 'start_game', fillBots: true });
  for (let i = 0; !fim && i < 5000; i++) {
    fila.sort((a, b) => a.em - b.em || a.n - b.n); const e = fila.shift(); assert.ok(e, 'partida travou em ' + sala.phase); t = e.em; e.f();
    if (!sala.pend) assert.equal(sala.deck.length + sala.descarte.length + sala.players.reduce((s, p) => s + p.mao.length, 0), 21, 'cartas sumiram');
    for (const p of sala.players) for (const k of Object.values(sala.envelope)) assert.ok(!p.know.elim[k], 'quadro eliminou uma carta do envelope');
  }
  assert.ok(fim, 'partida não terminou'); assert.equal(Object.keys(fim.envelope).length, 3);
}
test('500 partidas completas: 24 cartas, dedução correta e sempre há um vencedor', () => {
  let s = 12345; const rng = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  for (let i = 0; i < 500; i++) partida(rng);
});
