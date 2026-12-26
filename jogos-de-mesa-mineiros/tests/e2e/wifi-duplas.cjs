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

  /** Joga até alguém fechar a mão, conferindo que nenhuma carta alheia passou pela rede. */
  async function playRound(game) {
    let calls = 0;
    const until = Date.now() + 100000;
    while (Date.now() < until && !(await host.locator('.sheet').count())) {
      for (const p of all) {
        try {
          if (await p.getByRole('button', { name: 'Correr' }).count()) { await p.getByRole('button', { name: /^(Aceitar|Jogar)$/ }).click({ timeout: 400 }); continue; }
          if (!(await p.locator('.status[data-mine=true]').count())) continue;
          const truco = p.getByRole('button', { name: 'Truco!' });
          if (!calls && (await truco.count()) && (await truco.isEnabled())) { await truco.click({ timeout: 400 }); calls++; continue; }
          if (!(await p.locator('.hand-card[aria-pressed=true]').count())) await p.locator('.hand-card').first().click({ timeout: 400 });
          const go = p.locator('.actions .primary');
          if (await go.isEnabled({ timeout: 400 })) await go.click({ timeout: 400 });
        } catch { /* a vez passou no meio do toque */ }
      }
      await host.waitForTimeout(40);
    }
    for (const p of all) await p.locator('.sheet').waitFor();
    for (const g of guests) {
      const views = g.vistos.map((f) => JSON.parse(f)).filter((m) => m.t === 'view' && m.state.game === game);
      assert.ok(views.length > 3);
      for (const m of views) assert.ok((m.state.stock ?? []).every((c) => c.hidden) && m.state.players.every((p) => p.id === m.you || p.hand.every((c) => c.hidden)), 'carta vazou');
    }
    return calls;
  }

  await openTable(host, guests, /^Truco/);
  assert.deepEqual((await Promise.all(all.map(labels))).map((h) => h.length), [3, 3, 3, 3]);
  const calls = await playRound('truco');
  const scores = await Promise.all(all.map((p) => p.locator('.sheet .tally').textContent()));
  assert.equal(new Set(scores).size, 1);
  assert.equal(calls, 1);
  console.log(`truco: mão com pedido aceito nos 4 celulares, placar igual em todos (${scores[0]})`);
  if (shots) await guests[0].screenshot({ path: `${shots}/wifi-truco.png` });
  await host.locator('.sheet').getByText('Sair da mesa').click();
  await host.getByRole('button', { name: 'Sair', exact: true }).click();
  for (const g of guests) await g.locator('.hub').waitFor();

  await openTable(host, guests, /^Escopa/);
  await playRound('escopa');
  const totals = await Promise.all(all.map((p) => p.locator('.score-table tbody').textContent()));
  assert.equal(new Set(totals).size, 1);
  console.log(`escopa: rodada inteira nos 4 celulares, mesma contagem em todos (${totals[0]})`);

  assert.deepEqual(all.flatMap((p) => p.erros), []);
  await browser.close();
  console.log('ok');
})().catch((e) => { console.error(e); process.exit(1); });
