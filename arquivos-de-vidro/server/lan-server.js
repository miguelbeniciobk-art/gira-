/*
 * ARQUIVOS DE VIDRO: servidor de sala Wi-Fi LAN
 *   npm install && npm start
 *
 * O estado do jogo vive só aqui. Cada cliente recebe apenas a própria visão:
 * nunca o envelope secreto (antes do fim) nem a mão dos outros.
 * As regras e os bots vêm do bloco <script id="motor"> de www/index.html,
 * o mesmo usado no modo Solo, para que os dois modos nunca divirjam.
 */
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { randomUUID } = require('crypto');
const { WebSocketServer } = require('ws');

const PAGINA = path.join(__dirname, '..', 'www', 'index.html');
const ESPERA_VAZIA = 2 * 60 * 1000; // sala sem ninguém conectado é encerrada após 2 minutos

function carregaMotor() {
  const m = fs.readFileSync(PAGINA, 'utf8').match(/<script id="motor">([\s\S]*?)<\/script>/);
  if (!m) throw new Error('Bloco <script id="motor"> não encontrado em www/index.html');
  return new Function(m[1] + '\nreturn AV;')();
}

function criaServidor({ porta = 3000, host = '0.0.0.0' } = {}) {
  const { Room } = carregaMotor();
  const conexoes = new Map(); // playerId -> socket
  const tokens = new Map();   // token secreto -> playerId (permite reconectar)
  let vazia = null;

  const envia = (ws, msg) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); };
  const room = new Room({ deliver: (id, msg) => envia(conexoes.get(id), msg) });

  const servidor = http.createServer((req, res) => {
    // Quem não tem o APK pode jogar abrindo http://IP:3000 no navegador.
    if (req.method !== 'GET' || !['/', '/index.html'].includes(req.url.split('?')[0])) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    fs.createReadStream(PAGINA).pipe(res);
  });
  const wss = new WebSocketServer({ server: servidor, maxPayload: 4096 });

  function entra(ws, m) {
    const antigo = typeof m.token === 'string' ? tokens.get(m.token) : null;
    if (antigo && room.get(antigo)) {
      const outro = conexoes.get(antigo);
      if (outro && outro !== ws) { outro.playerId = null; envia(outro, { type: 'refused', message: 'Você entrou nesta sala por outro aparelho.' }); outro.close(); }
      ws.playerId = antigo; conexoes.set(antigo, ws);
      envia(ws, { type: 'welcome', token: m.token });
      room.reconnect(antigo);
      return;
    }
    const id = 'h' + randomUUID().slice(0, 8);
    ws.playerId = id; conexoes.set(id, ws);
    const token = randomUUID();
    envia(ws, { type: 'welcome', token });
    const r = room.addHuman(id, m.name);
    if (r.error) { ws.playerId = null; conexoes.delete(id); envia(ws, { type: 'refused', message: r.error }); return ws.close(); }
    tokens.set(token, id);
    console.log(`+ ${r.player.nome} entrou na sala`);
  }

  wss.on('connection', ws => {
    clearTimeout(vazia);
    ws.vivo = true; ws.playerId = null;
    ws.on('pong', () => { ws.vivo = true; });
    ws.on('error', () => {});
    ws.on('message', dados => {
      let m; try { m = JSON.parse(dados); } catch { return; }
      if (!m || typeof m !== 'object') return;
      if (!ws.playerId) { if (m.type === 'set_name') entra(ws, m); return; }
      room.handle(ws.playerId, m);
    });
    ws.on('close', () => {
      const id = ws.playerId;
      if (id && conexoes.get(id) === ws) {
        const p = room.get(id); if (p) console.log(`- ${p.nome} saiu`);
        conexoes.delete(id); room.disconnect(id);
      }
      if (!conexoes.size) { clearTimeout(vazia); vazia = setTimeout(() => { if (!conexoes.size) { room.abort(); tokens.clear(); } }, ESPERA_VAZIA); vazia.unref(); }
    });
  });

  // Celular que some do Wi-Fi não fecha a conexão: detecta por ping.
  const pulso = setInterval(() => { for (const ws of wss.clients) { if (!ws.vivo) { ws.terminate(); continue; } ws.vivo = false; ws.ping(); } }, 8000);
  pulso.unref();

  return new Promise((ok, falha) => {
    servidor.once('error', falha);
    servidor.listen(porta, host, () => ok({ room, porta: servidor.address().port, fecha: () => { clearInterval(pulso); clearTimeout(vazia); room.abort(); for (const ws of wss.clients) ws.terminate(); wss.close(); servidor.close(); } }));
  });
}

function ipsLocais() {
  return Object.entries(os.networkInterfaces()).flatMap(([nome, l]) => (l || []).filter(i => (i.family === 'IPv4' || i.family === 4) && !i.internal).map(i => ({ nome, ip: i.address })));
}

if (require.main === module) {
  const porta = Number(process.env.PORT) || 3000;
  criaServidor({ porta }).then(() => {
    const ips = ipsLocais();
    console.log('\n  ARQUIVOS DE VIDRO: sala aberta\n');
    if (!ips.length) console.log('  Nenhuma rede encontrada. Conecte este computador ao Wi-Fi.');
    for (const { nome, ip } of ips) console.log(`  No app:       ws://${ip}:${porta}   (${nome})\n  No navegador: http://${ip}:${porta}\n`);
    console.log('  Todos precisam estar no mesmo Wi-Fi. Ctrl+C encerra.\n');
  }).catch(e => { console.error(e.code === 'EADDRINUSE' ? `A porta ${porta} já está em uso. Feche o outro servidor ou use PORT=3001 npm start` : e); process.exit(1); });
}

module.exports = { criaServidor, carregaMotor };
