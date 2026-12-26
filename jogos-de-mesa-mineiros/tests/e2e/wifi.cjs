// Quatro celulares na mesma mesa Wi-Fi: node tests/e2e/wifi.cjs http://localhost:8765 [chave-do-dono] [pasta-das-fotos]
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const [url, key, shots] = process.argv.slice(2);

const phone = async (browser, name) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.nome = name;
  page.erros = [];
  page.vistos = [];
  page.on('pageerror', (e) => page.erros.push(e.message));
  page.on('websocket', (ws) => ws.on('framereceived', (f) => page.vistos.push(String(f.payload))));
  // O servidor do APK sorteia a chave do dono; no teste ela é conhecida.
  if (key) await page.addInitScript((k) => { const W = WebSocket; window.WebSocket = class extends W { constructor(u) { super(String(u).replace(/key=\w+/, `key=${k}`)); } }; }, key);
  await page.goto(url);
  await page.fill('#login-nome', name);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  return page;
};
const labels = (p) => p.locator('.hand-card .face').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
const lastView = (p) => p.vistos.map((f) => JSON.parse(f)).filter((m) => m.t === 'view').pop();

async function enter(p) {
  await p.locator('#meu-nome').waitFor();
  await p.fill('#meu-nome', p.nome);
  await p.fill('#mesa', new URL(url).host.replace('localhost', '127.0.0.1'));
  await p.getByRole('button', { name: 'Entrar' }).click();
}
async function openTable(host, guests, game) {
  await host.getByRole('button', { name: game }).click();
  await host.getByRole('radio', { name: 'Wi-Fi' }).click();
  // As falsas batidas do teste precisam do botão Bater.
  const auto = host.getByRole('switch', { name: /Vitória automática/ });
  if (await auto.count()) await auto.uncheck();
  await host.getByRole('button', { name: /Abrir mesa/ }).click();
  await host.getByText('Número da mesa').waitFor();
  for (const g of guests) { await g.goto(url); await enter(g); await g.getByText(/Você está na mesa/).waitFor(); }
  await host.getByRole('button', { name: 'Distribuir as cartas' }).click();
  for (const p of [host, ...guests]) await p.locator('.hand-card').first().waitFor();
}
const turnOf = async (all) => {
  for (let i = 0; i < 100; i++) {
    for (const p of all) if (await p.locator('.pife .mine .btn.primary').filter({ hasText: 'Comprar' }).count()) return p;
    await all[0].waitForTimeout(50);
  }
  throw new Error('ninguém está na vez');
};

(async () => {
  const browser = await chromium.launch();
  const all = [];
  for (const n of ['Ana', 'Bento', 'Cida', 'Davi']) all.push(await phone(browser, n));
  const [host, ...guests] = all;

  // --- Pife
  await openTable(host, guests, /Pife Mineiro/);
  const hands = await Promise.all(all.map(labels));
  assert.deepEqual(hands.map((h) => h.length), [9, 9, 9, 9]);
  for (let i = 0; i < 8; i++) {
    const p = await turnOf(all);
    await p.getByRole('button', { name: 'Comprar', exact: true }).click();
    await p.getByRole('button', { name: 'Bater' }).waitFor();
    await p.locator('.hand-card').nth(9).click();
    await p.getByRole('button', { name: 'Descartar' }).click();
    await p.getByRole('button', { name: 'Descartar' }).waitFor({ state: 'detached' });
  }
  for (const g of guests) {
    const v = lastView(g);
    for (const p of v.state.players) if (p.id !== v.you) assert.ok(p.hand.every((c) => c.hidden && c.rank === 0), 'mão alheia vazou');
    assert.ok(v.state.stock.every((c) => c.hidden), 'monte vazou');
  }
  console.log('pife: 8 jogadas em 4 celulares, sem vazar cartas');
  if (shots) await guests[1].screenshot({ path: `${shots}/wifi-pife.png` });

  // Queda e volta: um bot segura o lugar e a mesma mão espera a pessoa.
  const before = (await labels(guests[2])).sort();
  const seat = lastView(guests[2]).you;
  await guests[2].goto('about:blank');
  await host.getByText('Davi caiu da rede', { exact: false }).waitFor();
  assert.notEqual(lastView(guests[0]).state.players.find((p) => p.id === seat).kind, 'human');
  await guests[2].goto(url);
  await enter(guests[2]);
  await guests[2].locator('.hand-card').first().waitFor();
  assert.equal(lastView(guests[2]).you, seat);
  const kept = (await labels(guests[2])).filter((c) => before.includes(c)).length;
  assert.ok(kept >= 7, `mão trocada: ${kept}`);
  console.log('queda e volta: mesmo lugar, mesma mão');

  // Três falsas batidas: sobra um, que leva.
  for (let i = 0; i < 3; i++) {
    const p = await turnOf(all);
    await p.getByRole('button', { name: 'Comprar', exact: true }).click();
    await p.locator('.actions .danger').filter({ hasText: 'Bater' }).click();
    await p.locator('.sheet .danger').click();
    await p.locator('.sheet .false-hand').waitFor();
    if (i < 2) for (const q of all) await q.getByRole('button', { name: 'Seguir o jogo' }).click();
  }
  for (const p of all) await p.getByText('Só sobrou um jogador').waitFor();
  assert.equal(await guests[0].getByRole('button', { name: 'Revanche' }).count(), 0);
  await host.getByRole('button', { name: 'Revanche' }).click();
  await guests[0].locator('.sheet').waitFor({ state: 'detached' });
  assert.notDeepEqual((await labels(guests[0])).sort(), hands[1].slice().sort());
  console.log('falsa batida e revanche com cartas novas');
  await host.getByLabel('Sair da mesa').click();
  await host.locator('.sheet .danger').click();

  for (const p of guests) {
    await p.getByText(/^Histórico/).click();
    assert.ok(await p.getByText(/ganhou no Pife/).count(), 'partida fora do histórico');
    assert.ok(await p.getByRole('cell', { name: 'Ana', exact: true }).count(), 'dono fora da classificação');
  }
  console.log('login e histórico: a partida ficou registrada em cada celular');

  // --- Burro
  await openTable(host, guests, /^Burro/);
  assert.deepEqual((await Promise.all(all.map(labels))).map((h) => h.length), [4, 4, 4, 4]);
  let ate = 0;
  const until = Date.now() + 150000;
  while (Date.now() < until && !(await host.locator('.sheet').count())) {
    for (const p of all) {
      try {
        if (await p.getByRole('button', { name: 'Comer do monte' }).count()) { await p.getByRole('button', { name: 'Comer do monte' }).click({ timeout: 400 }); ate++; continue; }
        if (!(await p.locator('.mineiro .status[data-mine=true]').count())) continue;
        await p.locator('.hand-card:not(.cannot)').first().click({ timeout: 400 });
        const play = p.getByRole('button', { name: 'Jogar', exact: true });
        if (await play.isEnabled({ timeout: 400 })) await play.click({ timeout: 400 });
      } catch { /* a vez passou no meio do toque */ }
    }
    await host.waitForTimeout(40);
  }
  for (const g of guests) {
    for (const m of g.vistos.map((f) => JSON.parse(f)).filter((m) => m.t === 'view' && m.state.game === 'mineiro' && m.state.phase !== 'roundEnd')) {
      assert.ok(m.state.stock.every((c) => c.hidden) && m.state.players.every((p) => p.id === m.you || p.hand.every((c) => c.hidden)), 'carta vazou no Burro');
    }
  }
  for (const p of all) await p.locator('.sheet .tally').waitFor();
  const tallies = await Promise.all(all.map((p) => p.locator('.tally').textContent()));
  assert.equal(new Set(tallies).size, 1);
  console.log(`burro: rodada inteira nos 4 celulares, ${ate} cartas comidas, mesmo placar em todas as telas (${tallies[0]})`);
  if (shots) await guests[0].screenshot({ path: `${shots}/wifi-burro.png` });

  // O dono sai: a mesa fecha para todos.
  await host.locator('.sheet').getByText('Sair da mesa').click();
  await host.getByRole('button', { name: 'Sair', exact: true }).click();
  for (const g of guests) await g.locator('.hub').waitFor();
  assert.deepEqual(all.flatMap((p) => p.erros), []);
  await browser.close();
  console.log('ok');
})().catch((e) => { console.error(e); process.exit(1); });
