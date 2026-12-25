// Mesa Wi-Fi no computador: serve o app e repassa mensagens entre os celulares.
// Mesmo protocolo do servidor embutido no APK (android/.../MesaServer.java).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff',
};
const MAX_GUESTS = 8;
const MAX_MESSAGE = 64 * 1024;

export const lanAddresses = () =>
  Object.values(networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);

export function startRelay({ dist, port = 8765, host = '0.0.0.0' }) {
  /** @type {{ ws: import('ws').WebSocket, key: string } | null} */
  let table = null;
  const guests = new Map();
  let nextId = 1;

  const http = createServer(async (req, res) => {
    let path;
    try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return res.writeHead(400).end(); }
    if (path === '/mesa.json') {
      const address = http.address();
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify({ mesa: true, open: table !== null, ips: lanAddresses(), port: address.port }));
      return;
    }
    const file = normalize(join(dist, path === '/' ? 'index.html' : path));
    if (!file.startsWith(normalize(dist) + sep)) return res.writeHead(403).end();
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' }).end(body);
    } catch {
      res.writeHead(404).end('Não encontrado');
    }
  });

  const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: MAX_MESSAGE });
  const toHost = (msg) => table?.ws.readyState === 1 && table.ws.send(JSON.stringify(msg));

  // Celular que some do Wi-Fi não se despede: quem não responde ao ping cai.
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.silent >= 3) ws.terminate();
      else { ws.silent = (ws.silent ?? 0) + 1; ws.ping(); }
    }
  }, 4000);

  wss.on('connection', (ws, req) => {
    ws.on('pong', () => (ws.silent = 0));
    ws.on('error', () => ws.close());
    const q = new URL(req.url, 'http://x').searchParams;
    if (q.get('role') === 'host') {
      const key = q.get('key') ?? '';
      if (table && table.key !== key) return ws.close(4003, 'mesa ocupada');
      const previous = table;
      table = { ws, key };
      previous?.ws.close(4000, 'reconectado');
      // O dono voltou por outra conexão e não conhece mais ninguém: todos se reapresentam.
      if (previous) for (const guest of guests.values()) guest.close(4001, 'mesa religada');
      ws.on('message', (raw) => {
        let msg;
        try { msg = JSON.parse(raw); } catch { return; }
        if (!msg || typeof msg !== 'object' || !msg.data) return;
        const text = JSON.stringify(msg.data);
        for (const [id, guest] of guests) if (msg.to === '*' || msg.to === id) guest.send(text);
      });
      ws.on('close', () => {
        if (table?.ws !== ws) return;
        table = null;
        for (const guest of guests.values()) guest.close(4001, 'mesa fechada');
      });
      return;
    }
    if (!table) return ws.close(4004, 'sem mesa');
    if (guests.size >= MAX_GUESTS) return ws.close(4005, 'mesa cheia');
    const id = `c${nextId++}`;
    guests.set(id, ws);
    toHost({ from: id, event: 'join' });
    ws.on('message', (raw) => {
      try { toHost({ from: id, event: 'msg', data: JSON.parse(raw) }); } catch { /* lixo na linha */ }
    });
    ws.on('close', () => {
      guests.delete(id);
      toHost({ from: id, event: 'leave' });
    });
  });

  return new Promise((resolve, reject) => {
    http.once('error', reject);
    http.listen(port, host, () =>
      resolve({ port: http.address().port, close: () => { clearInterval(heartbeat); for (const c of wss.clients) c.terminate(); http.close(); } }),
    );
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const dist = fileURLToPath(new URL('../dist', import.meta.url));
  const { port } = await startRelay({ dist, port: Number(process.env.PORT ?? 8765) });
  console.log('\n  Jogos de Mesa Mineiros no ar. No celular, no mesmo Wi-Fi, abra:\n');
  for (const ip of lanAddresses()) console.log(`    http://${ip}:${port}`);
  console.log('');
}
