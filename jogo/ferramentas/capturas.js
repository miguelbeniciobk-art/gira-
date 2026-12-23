// Capturas de tela para a Google Play, da versão pública. Uso: node ferramentas/capturas.js [celular|tablet7|tablet10]
const { chromium } = require('playwright'), path = require('path');
const T = { celular: [360, 640, 3], tablet7: [600, 960, 2], tablet10: [800, 1280, 2] }, SAI = path.join(__dirname, '..', 'loja'), U = 'file://' + path.join(__dirname, '..', 'as-21-linhagens.html');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  for (const n of process.argv[2] ? [process.argv[2]] : Object.keys(T)) {
    const [width, height, deviceScaleFactor] = T[n], p = await b.newPage({ viewport: { width, height }, deviceScaleFactor }), E = []; p.on('pageerror', e => E.push(e.message));
    const f = async i => { await p.waitForTimeout(700); await p.screenshot({ path: path.join(SAI, `${n}-${i}.png`) }); };
    const guarda = g => p.evaluate(g => { const k = 'linhagens-v3', s = JSON.parse(localStorage.getItem(k)) || {}; Object.assign(s, g); localStorage.setItem(k, JSON.stringify(s)); }, g);
    await p.addInitScript(() => localStorage.setItem('linhagens-anim', 'desligadas')); await p.goto(U); await p.waitForTimeout(1500); await f(1);
    await p.click('[data-a=aleatoria]'); await p.click('[data-a=comecar]');
    for (let t = 0; t < 4; t++) {
      await p.waitForFunction(() => document.querySelector('.passa') || document.querySelector('.fim:not([disabled])'), null, { timeout: 15000 }); await p.waitForTimeout(250);
      if (await p.$('.passa')) { await p.click('.passa'); await p.waitForTimeout(300); t--; continue; }
      for (let k = 0; k < 5; k++) {
        const c = await p.evaluate(() => { const e = document.querySelector('.mao .carta:not(.nao)'); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + 8, r.y + r.height * .6]; }); if (!c) break;
        await p.mouse.click(...c); await p.waitForTimeout(150); if (t === 2 && k === 0) await f(3);
        const z = await p.evaluate(k => { const L = [...document.querySelectorAll('.jogar [data-em]')], e = L[k % (L.length || 1)]; if (!e) { document.querySelector('dialog').close(); return null; } e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, k + t); if (!z) break; await p.mouse.click(...z);
      }
      if (t === 3) await f(2); else await p.click('.fim');
    }
    await guarda({ G: null, res: null, saga: { cl: 'Humanos', v: 2, sem: 1, i: 9, dk: 'p', quedas: 0 }, coroas: { Humanos: 1 } }); await p.reload(); await p.waitForTimeout(1500);
    await p.click('[data-v=jornada]'); await p.evaluate(() => scrollTo(0, 0)); await f(5);
    await p.click('[data-a=verFinal]'); await p.waitForTimeout(900); await f(4); for (let i = 0; i < 3; i++) { await p.click('[data-a=cenaVai]', { timeout: 1500 }).catch(() => { }); await p.waitForTimeout(500); } await p.waitForTimeout(2500); await f(6);
    console.log(n, 'erros', E); await p.close();
  }
  await b.close();
})();
