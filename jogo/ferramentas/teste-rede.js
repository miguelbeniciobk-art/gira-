// Dois jogadores de verdade: navegadores reais e o servidor Java do aplicativo. Uso: node teste-rede.js [caso...]
// O "aplicativo" é a mesma página com uma ponte Nativo falsa, ligada às mesmas classes Java que vão no APK.
const { chromium } = require('playwright'), { spawn, execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os'), net = require('net'), R = require('./carrega.js');
const HTML = path.join(R.dir, 'as-21-linhagens.html'), CLS = fs.mkdtempSync(path.join(os.tmpdir(), 'rede-')), CH = 'linhagens-v3', nada = ms => new Promise(r => setTimeout(r, ms));
const J = path.join(R.dir, 'android/java/br/linhagens/rede'); execFileSync('javac', ['-source', '8', '-target', '8', '-Xlint:-options', '-encoding', 'UTF-8', '-d', CLS, ...fs.readdirSync(J).map(f => path.join(J, f)), path.join(R.dir, 'android/teste/Console.java'), path.join(R.dir, 'android/teste/Contas.java'), path.join(R.dir, 'android/java/br/linhagens/Angulos.java')], { stdio: ['ignore', 'ignore', 'pipe'] });
const falhas = [], certos = [], t = (n, c) => { (c ? certos : falhas).push(n); }, procs = []; let porta = 48100 + process.pid % 400 * 8, nav, PAGINA;
function java(aoEvento) {
  const p = spawn('java', ['-Xmx200m', '-Dfile.encoding=UTF-8', '-cp', CLS, 'Console', HTML, 'Celular de Teste'], { stdio: ['pipe', 'pipe', 'ignore'] }); procs.push(p); let b = '';
  p.stdout.setEncoding('utf8').on('data', d => { b += d; let i; while ((i = b.indexOf('\n')) >= 0) { const l = b.slice(0, i); b = b.slice(i + 1); if (l) aoEvento(l); } }); return { p, manda: (...a) => p.stdin.write(a.join('\t') + '\n') };
}
const vigia = (p, n) => p.on('pageerror', e => falhas.push(`${n}: erro na página: ${e.message}`));
async function app(nome, { bt = 0 } = {}) { // página com a ponte
  const c = await nav.newContext({ viewport: { width: 390, height: 800 } }), p = await c.newPage(); vigia(p, nome); const ev = [], P = porta++; let j;
  j = java(l => { ev.push(l); p.evaluate(s => deNativo(s), l).catch(() => { }); });
  await p.exposeFunction('_nat', (f, a) => { if (f === 'criaSala') { j.manda('cria', P); if (bt) j.manda('fluxo', bt); } else if (f === 'entraBt') j.manda('entraFluxo', bt, a[1], a[2]); else if (f === 'btLista') setTimeout(() => p.evaluate(() => { deNativo('{"t":"btAchei","mac":"AA:BB","par":true,"nome":"<img src=x onerror=alert(1)>"}'); deNativo('{"t":"procurou"}'); }), 50); else if (f !== 'giro' && f !== 'sai') j.manda(f, ...a); });
  await p.addInitScript(b => { window.Nativo = { info: () => JSON.stringify({ bt: b, giro: true }) }; for (const f of ['criaSala', 'fechaSala', 'manda', 'derruba', 'libera', 'procura', 'entra', 'entraBt', 'btLista', 'btSala', 'saiDaSala', 'giro', 'sai']) window.Nativo[f] = (...a) => { _nat(f, a); }; }, !!bt);
  await p.goto(PAGINA); return { p, ev, j, P, c };
}
const ler = p => p.evaluate(k => JSON.parse(localStorage.getItem(k)), CH);
async function cria(a) { await a.p.click('[data-a=dois]'); await a.p.click('[data-a=criaSala]'); await a.p.waitForSelector('.codigo'); return (await a.p.textContent('.codigo')).trim(); }
async function web(P, cod, nome = 'navegador') { const c = await nav.newContext({ viewport: { width: 390, height: 800 } }), p = await c.newPage(); vigia(p, nome); const rec = []; p.on('websocket', w => w.on('framereceived', f => rec.push(String(f.payload)))); await p.goto(`http://127.0.0.1:${P}/`); await p.click('[data-a=dois]'); if (cod) { await p.fill('#cod', cod); await p.click('[data-a=entraAqui]'); } return { p, rec, c }; }
const pronto = async p => { await p.click('[data-a=pronto]:not(:disabled)'); };
async function joga(p, { ate = 99, meta = {} } = {}) { // joga até o resultado, ou até o turno "ate"
  for (let g = 0; g < 80; g++) {
    if (await p.$('dialog.cartao[open]')) await p.keyboard.press('Escape');
    await p.waitForFunction(() => document.querySelector('dialog[open]') || document.querySelector('.fim:not(:disabled)'), null, { timeout: 50000 }); if (await p.$('dialog.cartao[open]')) continue; if (await p.$('dialog[open]')) return;
    const turno = await p.evaluate(() => +document.querySelector('.info')?.textContent.match(/Turno (\d)/)?.[1] || 0); if (turno >= ate) return; const rea = !!await p.$('.reagindo');
    for (let k = 0; k < 4; k++) { const u = await p.$('.mao .carta:not(.nao)'); if (!u) break; if (!await u.click({ timeout: 1500 }).then(() => 1, () => 0)) break; const L = await p.$$('.jogar [data-em]'); if (!L.length) { await p.keyboard.press('Escape'); break; } if (!await L[(g + k) % L.length].click({ timeout: 1500 }).then(() => 1, () => 0)) break; if (rea) { meta.reagiu = (meta.reagiu || 0) + 1; break; } }
    if (rea) await nada(650); if (!rea || await p.$('.reagindo')) await p.click('.fim:not(:disabled)', { timeout: 2000 }).catch(() => { }); await nada(120);
  } throw Error('partida não acabou');
}
const res = p => p.textContent('dialog h2');
const oposto = (a, b) => (a === 'Vitória!' && b === 'Derrota') || (b === 'Vitória!' && a === 'Derrota') || (a === 'Empate' && b === 'Empate');
// Tudo que o convidado recebeu: só contagens do outro lado, nada de semente nem de local oculto.
function semSegredo(rec) {
  let n = 0; const olha = G => { n++; if (typeof G.p[1].mao !== 'number' || typeof G.p[1].deck !== 'number' || typeof G.p[0].deck !== 'number' || G.p[1].en !== 0 || G.p[1].extra !== 0) return false; return G.loc.every((L, i) => L.rev || (L.id === 'Ruínas Silenciosas' && i >= G.turno)) && !('seed' in G) && !('jogadas' in G); };
  return rec.filter(x => x.startsWith('{"t":"estado"')).every(x => { const m = JSON.parse(x); return olha(m.G) && m.q.every(q => olha(q.G)); }) && n > 10;
}
const casos = {
  async navegador() { // partida inteira: aplicativo x navegador, e revanche
    const a = await app('anfitrião'), cod = await cria(a), b = await web(a.P, cod); await b.p.waitForSelector('[data-a=pronto]:not(:disabled)');
    await pronto(b.p); await pronto(a.p); const m = {}; await Promise.all([joga(a.p, { meta: m }), joga(b.p, { meta: m })]); const r = [await res(a.p), await res(b.p)]; t(`navegador: partida inteira (${r.join(' / ')}, reações ${m.reagiu || 0})`, oposto(...r)); t('navegador: convidado não recebe segredos', semSegredo(b.rec));
    const s = [await ler(a.p), await ler(b.p)]; t('navegador: fragmentos só de quem ganhou', (s[0].frag > 0) + (s[1].frag > 0) === (r[0] === 'Empate' ? 0 : 1)); t('navegador: partida contra a IA intacta', s[0].G === null && s[0].pagas.length === 1);
    await a.p.click('[data-a=revanche]'); await b.p.waitForFunction(() => /quer revanche/.test(document.querySelector('dialog').textContent)); await b.p.click('[data-a=revanche]'); await a.p.waitForSelector('.fim:not(:disabled)'); t('revanche começa no turno 1', /Turno 1/.test(await a.p.textContent('.info')));
    await b.p.click('[data-a=dobra]'); await a.p.waitForFunction(() => /^2/.test(document.querySelector('.aposta').textContent)); t('dobrar aparece para o outro', true); await b.p.waitForFunction(() => document.querySelector('.fim:not(:disabled)')); await b.p.click('[data-a=fugir]'); await b.p.click('[data-a=foge]'); await a.p.waitForSelector('dialog[open]'); await b.p.waitForSelector('dialog[open]'); t('fuga: ' + await res(a.p), await res(a.p) === 'O oponente fugiu' && await res(b.p) === 'Você fugiu'); t('fuga vale 2', (await ler(a.p)).frag === s[0].frag + 2);
    await a.p.click('dialog [data-a=menu]'); await b.p.waitForFunction(() => /Conexão|quer|Revanche/.test(document.body.textContent)); await nada(500); t('sala fecha ao sair', !await new Promise(r => { const c = net.connect(a.P, '127.0.0.1', () => { c.destroy(); r(true); }); c.on('error', () => r(false)); }));
  },
  async aplicativos() { // descoberta por UDP e convidado por socket nativo
    const a = await app('anf2'), cod = await cria(a), b = await app('conv2'); await b.p.click('[data-a=dois]'); await b.p.fill('#cod', cod); await b.p.click('[data-a=procura]'); const achou = await b.p.waitForSelector('[data-a=entraAchada]', { timeout: 6000 }).catch(() => null); t('descoberta por UDP', !!achou && /Celular de Teste/.test(await b.p.textContent('.achadas')));
    await b.p.waitForSelector('[data-a=procura]:not(:disabled)'); t('código continua digitado', await b.p.inputValue('#cod') === cod); await b.p.fill('#ip', `127.0.0.1:${a.P}`); await b.p.click('[data-a=entraIp]'); await b.p.waitForSelector('[data-a=pronto]:not(:disabled)');
    await pronto(a.p); await pronto(b.p); await Promise.all([joga(a.p), joga(b.p)]); const r = [await res(a.p), await res(b.p)]; t(`dois aplicativos: partida inteira (${r.join(' / ')})`, oposto(...r)); t('dois aplicativos: sem segredos', semSegredo(b.ev.map(x => JSON.parse(x)).filter(x => x.t === 'msg').map(x => x.d)));
  },
  async bluetooth() { // mesmo caminho do Bluetooth, com os fluxos sobre um socket comum
    const B = porta++; const a = await app('anfBt', { bt: B }), cod = await cria(a), b = await app('convBt', { bt: B }); await nada(200); await b.p.click('[data-a=dois]'); await b.p.fill('#cod', cod); await b.p.click('[data-a=btLista]'); await b.p.waitForSelector('[data-a=entraAchada]'); t('nome recebido é só texto', !await b.p.$('.achadas img')); await b.p.click('[data-a=entraAchada]'); await b.p.waitForSelector('[data-a=pronto]:not(:disabled)');
    await pronto(a.p); await pronto(b.p); await Promise.all([joga(a.p), joga(b.p)]); const r = [await res(a.p), await res(b.p)]; t(`fluxo do Bluetooth: partida inteira (${r.join(' / ')})`, oposto(...r)); a.j.manda('derruba'); await nada(400);
  },
  async queda() {
    const a = await app('anf3'), cod = await cria(a), b = await web(a.P, cod, 'conv3'); await pronto(a.p); await pronto(b.p); await Promise.all([joga(a.p, { ate: 3 }), joga(b.p, { ate: 3 })]);
    a.j.manda('derruba'); await a.p.waitForFunction(() => !document.querySelector('#rede').hidden, null, { timeout: 4000, polling: 30 }); t('queda avisada', /Conexão perdida/.test(await a.p.textContent('#rede'))); await a.p.waitForFunction(() => document.querySelector('#rede').hidden, null, { timeout: 9000 }); await nada(300); t('voltou sozinho no mesmo turno', /Turno 3/.test(await b.p.textContent('.info')) && await b.p.evaluate(() => document.querySelector('#rede').hidden));
    await b.p.reload(); await b.p.click('[data-a=dois]'); await b.p.click('[data-a=voltaSala]'); await b.p.waitForSelector('.fim:not(:disabled)', { timeout: 9000 }); t('recarregou a página e voltou', /Turno 3/.test(await b.p.textContent('.info')));
    const c = await web(a.P, cod, 'intruso'); await c.p.waitForSelector('[role=alert]'); t('segundo convidado recusado', /já tem um convidado/.test(await c.p.textContent('[role=alert]')));
    await Promise.all([joga(a.p), joga(b.p)]); const r = [await res(a.p), await res(b.p)]; t(`após a queda: partida inteira (${r.join(' / ')})`, oposto(...r)); const f = (await ler(b.p)).frag; a.j.manda('derruba'); await nada(2500); t('fim repetido não paga de novo', (await ler(b.p)).frag === f && (await ler(b.p)).pagas.length === 1);
  },
  async volta() { // recarrega a página depois de 11 minutos e digita o código, em vez de tocar em Voltar
    const a = await app('anf7'), cod = await cria(a), b = await web(a.P, cod, 'volta'); await pronto(a.p); await pronto(b.p); await b.p.waitForSelector('.fim:not(:disabled)');
    await b.p.reload(); await b.p.click('[data-a=dois]'); await b.p.fill('#cod', cod); await b.p.click('[data-a=entraAqui]'); t('digitar o código de novo devolve a partida', !!await b.p.waitForSelector('.mesa .fim:not(:disabled)', { timeout: 9000 }).catch(() => 0));
    const x = await web(a.P, cod, 'intruso'); await x.p.waitForSelector('[role=alert]'); t('com a partida em curso, outro convidado é recusado', !!await b.p.$('.mesa'));
  },
  async segundo() { // o primeiro convidado sai; o segundo entra com o mesmo código e não herda nada
    const a = await app('anf8'), cod = await cria(a), b = await web(a.P, cod, 'primeiro'); await pronto(a.p); await pronto(b.p); await b.p.waitForSelector('.fim:not(:disabled)'); await b.p.click('[data-a=fugir]'); await b.p.click('[data-a=foge]'); await b.p.waitForSelector('dialog[open]'); await b.p.click('dialog [data-a=menu]'); await nada(800);
    const c = await web(a.P, null, 'segundo'); await c.p.evaluate(k => localStorage.setItem(k, JSON.stringify({ frag: 10 })), CH); await c.p.reload(); await c.p.click('[data-a=dois]'); await c.p.fill('#cod', cod); await c.p.click('[data-a=entraAqui]');
    const ok = await c.p.waitForSelector('[data-a=pronto]:not(:disabled)', { timeout: 9000 }).catch(() => 0); t('segundo convidado chega à sala, sem resultado alheio', !!ok && !await c.p.$('dialog[open]') && (await ler(c.p)).frag === 10); if (ok) { await pronto(c.p); await c.p.waitForSelector('.fim:not(:disabled)'); await a.p.waitForSelector('.mesa .fim:not(:disabled)'); t('segundo convidado joga uma partida nova', true); }
  },
  async vagas() { // um aparelho com muitas conexões paradas não trava os outros
    const a = await app('anf9'); await cria(a); const S = []; for (let i = 0; i < 12; i++) S.push(net.connect(a.P, '127.0.0.1')); S.forEach(s => s.on('error', () => { })); await nada(400);
    t('conexões paradas de um aparelho não fecham a sala', await new Promise(r => { const c = net.connect({ port: a.P, host: '127.0.0.1', localAddress: '127.0.0.2' }, () => c.write('GET /x HTTP/1.1\r\n\r\n')); let d = ''; c.on('data', x => { d += x; }); c.on('close', () => r(/404/.test(d))); c.on('error', () => r(false)); })); S.forEach(s => s.destroy());
  },
  async abandono() { // o convidado some de vez: 60 s e encerra sem resultado
    const a = await app('anf4'), cod = await cria(a), b = await web(a.P, cod, 'conv4'); await pronto(a.p); await pronto(b.p); await a.p.waitForSelector('.fim:not(:disabled)'); await b.c.close(); await a.p.waitForFunction(() => !document.querySelector('#rede').hidden); t('antes de 60 s não oferece encerrar', await a.p.isHidden('[data-a=anula]')); await a.p.waitForSelector('[data-a=anula]:visible', { timeout: 65000 }); await a.p.click('[data-a=anula]'); await a.p.waitForSelector('dialog[open]'); t('encerrada sem resultado', await res(a.p) === 'Partida encerrada' && (await ler(a.p)).frag === 0);
  },
  async aparelho() { // giroscópio, botão voltar e nome de carta privada
    const c = require('child_process').spawnSync('java', ['-cp', CLS, 'br.linhagens.Contas'], { encoding: 'utf8' }); t('ângulos do sensor batem com o padrão da web', c.stdout.trim() === 'certo');
    const a = await app('voltar'), p = a.p; t('giroscópio vira evento da página', await p.evaluate(() => new Promise(r => { addEventListener('deviceorientation', e => r(e.beta === 10.5 && e.gamma === -3)); deGiro(1, 10.5, -3); })));
    const volta = () => p.evaluate(() => deNativo('{"t":"voltar"}')); await p.click('[data-v=galeria]'); await volta(); t('voltar: galeria para o início', !!await p.$('[data-a=dois]')); await p.click('[data-a=aleatoria]'); await p.click('[data-a=comecar]'); await volta(); t('voltar: na partida pergunta', /Sair da partida/.test(await res(p))); await volta(); t('voltar: fecha o diálogo', !await p.$('dialog[open]')); await p.setViewportSize({ width: 800, height: 390 }); t('girar mantém a partida', !!await p.$('.mesa'));
  },
  async ataques() {
    const a = await app('anf5'), cod = await cria(a), errado = cod === '0000' ? '1111' : '0000', P = a.P; const conv = (msgs, o = {}) => new Promise(r => { const w = new WebSocket(`ws://127.0.0.1:${P}/ws`), v = []; w.onopen = () => msgs.forEach(m => w.send(m)); w.onmessage = e => { v.push(e.data); o.aoMsg?.(e.data, w); }; w.onclose = () => r(v); w.onerror = () => { }; setTimeout(() => { r(v); w.close(); }, o.ms || 1500); }), F = 'a'.repeat(32);
    const b = await web(P, errado, 'errado'); await b.p.waitForSelector('[role=alert]'); t('código errado avisa', /Código errado/.test(await b.p.textContent('[role=alert]')));
    for (const m of ['oi', `SALA ${cod}`, `SALA ${cod} xyz`]) t('apresentação inválida: ' + m.slice(0, 4) + m.length, (await conv([m]))[0] === 'NAO codigo'); await conv([`SALA ${errado} ${F}`]); t('depois de 5 erros, nem o código certo entra', (await conv([`SALA ${cod} ${F}`]))[0] === 'NAO espera');
    const cru = (txt, ms = 700) => new Promise(r => { const c = net.connect(P, '127.0.0.1', () => c.write(txt)); let d = ''; c.on('data', x => { d += x; }); c.on('close', () => r(d)); c.on('error', () => r(d)); setTimeout(() => { c.destroy(); r(d); }, ms); }), WS = o => `GET /ws HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: AAAAAAAAAAAAAAAAAAAAAA==\r\n${o}\r\n`;
    t('outra origem recusada', /403/.test(await cru(WS('Origin: http://mau.example\r\n')))); t('só GET', /405/.test(await cru('POST / HTTP/1.1\r\n\r\n'))); t('caminho estranho', /404/.test(await cru('GET /../../etc/passwd HTTP/1.1\r\n\r\n'))); t('cabeçalho enorme cai', await cru('GET / HTTP/1.1\r\nX: ' + 'a'.repeat(20000)) === ''); t('quadro sem máscara cai', /101/.test(await cru(WS('') + '\x81\x02oi')));
    const g = await app('anf6'), cod2 = await cria(g), P2 = g.P; const con = (aoMsg, ms) => new Promise(r => { const w = new WebSocket(`ws://127.0.0.1:${P2}/ws`), v = []; let f = false; w.onopen = () => w.send(`SALA ${cod2} ${F}`); w.onmessage = e => { v.push(e.data); if (e.data === 'OK') aoMsg(w); }; w.onclose = () => { f = true; r({ v, f }); }; setTimeout(() => { r({ v, f }); w.close(); }, ms); });
    t('mensagem gigante derruba', (await con(w => w.send('x'.repeat(9000)), 1500)).f); t('enxurrada derruba', (await con(w => { for (let i = 0; i < 200; i++) w.send('{"t":"p"}'); }, 1500)).f); t('lixo repetido derruba', (await con(w => { for (let i = 0; i < 20; i++) w.send('{"t":"plano","plano":"<img>"}'); }, 2500)).f); t('binário derruba', (await con(w => w.send(new Uint8Array([1, 2, 3])), 1500)).f);
    t('anfitrião segue de pé', !!await g.p.$('.codigo') && !await g.p.$('.dois img[src=x]'));
  },
};
(async () => {
  // servidor local: a página passou do tamanho que o Playwright consegue entregar por route()
  const corpo = fs.readFileSync(HTML), srv = require('http').createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(corpo); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); srv.unref(); PAGINA = `http://localhost:${srv.address().port}/`;
  nav = await chromium.launch(); const quais = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(casos);
  await Promise.all(quais.map(n => casos[n]().catch(e => falhas.push(`${n}: ${e.message.split('\n').slice(0, 3).join(' ')}`))));
  console.log(`${certos.length} certos: ${certos.join('; ')}`); if (falhas.length) console.log(`${falhas.length} FALHAS:\n- ${falhas.join('\n- ')}`); procs.forEach(p => p.kill()); fs.rmSync(CLS, { recursive: true }); await nav.close(); process.exit(falhas.length ? 1 : 0);
})();
