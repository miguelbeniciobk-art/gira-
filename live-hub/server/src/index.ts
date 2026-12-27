import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { Server } from 'socket.io';
import { z } from 'zod';
import { Hub } from './hub.js';
import { settingsSchema, soundFile } from './schema.js';
import { createStarterSounds, listSounds, soundRoutes, watchSounds } from './sounds.js';
import { Store } from './store.js';
import type { Ack, ClientToServer, ServerToClient, TestKind } from './types.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const soundsDir = path.join(root, 'sounds');
const dataDir = process.env.DATA_DIR ?? path.join(root, 'data');
const webDir = path.resolve(root, '../web/dist');
const port = Number(process.env.PORT) || 3030;

const store = new Store(path.join(dataDir, 'db.json'));
if (store.isFirstRun) createStarterSounds(soundsDir);
let sounds = await listSounds(soundsDir);

/**
 * O servidor só escuta em 127.0.0.1, mas qualquer site aberto no navegador também alcança o localhost.
 * Exigir Host e Origin locais impede que uma página qualquer controle a live.
 */
const isLocal = (host: string | undefined) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host ?? '');
function isTrusted(headers: { host?: string; origin?: string }): boolean {
  return isLocal(headers.host) && (!headers.origin || isLocal(headers.origin.replace(/^https?:\/\//, '')));
}

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  if (isTrusted(req.headers)) return next();
  res.status(403).json({ error: 'Acesso permitido somente a partir deste computador.' });
});
app.get('/api/health', (_req, res) => { res.json({ ok: true, status: hub.connection.status }); });
app.use(soundRoutes(soundsDir));
if (existsSync(webDir)) {
  app.use(express.static(webDir));
  app.get(['/', '/overlay'], (_req, res) => { res.sendFile(path.join(webDir, 'index.html')); });
}
app.use((error: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
  const status = error.status ?? 500;
  if (status >= 500) console.error(error);
  res.status(status).json({ error: status === 413 ? 'Arquivo maior que 20 MB.' : error.message });
});

const http = createServer(app);
const io = new Server<ClientToServer, ServerToClient>(http, {
  allowRequest: (req, done) => done(null, isTrusted(req.headers)),
});
const hub = new Hub(io, store, () => sounds);
watchSounds(soundsDir, (files) => { sounds = files; io.emit('sounds', files); });

const connectSchema = z.object({
  // Aceita "@nome", "nome" ou a URL do perfil/da live.
  username: z.string().trim()
    .transform((v) => v.replace(/^https?:\/\/(www\.)?tiktok\.com\//i, '').replace(/^@/, '').split(/[/?]/)[0]!)
    .pipe(z.string().regex(/^[\w.]{2,24}$/, 'Informe um @username válido do TikTok.')),
  provider: settingsSchema.shape.provider,
});
const playSchema = z.object({ file: soundFile, volume: z.number().min(0).max(1) });
const testKinds: TestKind[] = ['gift', 'combo', 'follow', 'like', 'chat', 'share'];

function attempt(ack: Ack, run: () => void): void {
  const reply: Ack = typeof ack === 'function' ? ack : () => {};
  try {
    run();
    reply({ ok: true });
  } catch (error) {
    const message = error instanceof z.ZodError ? error.issues[0]?.message : (error as Error).message;
    reply({ ok: false, error: message ?? 'Dados inválidos.' });
  }
}

io.on('connection', (socket) => {
  socket.emit('snapshot', hub.snapshot());

  socket.on('live:connect', (data, ack) => attempt(ack, () => {
    const { username, provider } = connectSchema.parse(data);
    hub.connect(username, provider);
  }));
  socket.on('live:disconnect', () => hub.connection.disconnect());
  socket.on('settings:update', (patch, ack) => attempt(ack, () => {
    store.update(settingsSchema.partial().parse(patch));
    // Quem editou já tem o valor novo; o eco atrapalharia quem está arrastando um controle.
    socket.broadcast.emit('settings', store.settings);
  }));
  socket.on('goal:set', (value) => { if (Number.isFinite(value)) hub.setGoal(value); });
  socket.on('session:reset', () => hub.resetSession());
  socket.on('sound:play', (command) => {
    const parsed = playSchema.safeParse(command);
    if (parsed.success) io.emit('sound', parsed.data);
  });
  socket.on('sound:stopAll', () => io.emit('stopSounds'));
  socket.on('test:event', (kind) => { if (testKinds.includes(kind)) hub.test(kind); });
});

http.on('error', (error: NodeJS.ErrnoException) => {
  console.error(error.code === 'EADDRINUSE' ? `A porta ${port} já está em uso. Defina outra PORT no .env.` : error);
  process.exit(1);
});
http.listen(port, '127.0.0.1', () => {
  console.log(`\n  Painel:  http://localhost:${port}\n  Overlay: http://localhost:${port}/overlay\n`);
  if (!existsSync(webDir)) console.log('  (interface ainda não compilada: rode "npm run build", ou use "npm run dev")\n');
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => { hub.connection.disconnect(); store.flush(); process.exit(0); });
}
