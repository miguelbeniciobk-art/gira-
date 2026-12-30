import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import type { Plugin } from 'vite';
import { aiAvailable, describeAiError, generatePlan } from './ai.ts';
import { isLoopback, RemoteServer } from './remote.ts';

const ROOT = resolve(import.meta.dirname, '../../..');
const EXPORTER = join(ROOT, 'services/exporter-py');
const PACKS = join(ROOT, 'assets/packs');
const FORMATS: Record<string, string> = { schem: 'export_schem.py', litematic: 'export_litematic.py', mcstructure: 'export_mcstructure.py' };
const MAX_BODY = 64 * 1024 * 1024;

class HttpError extends Error { constructor(readonly status: number, message: string) { super(message); } }

async function body(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) { size += c.length; if (size > MAX_BODY) throw new HttpError(413, 'Documento grande demais.'); chunks.push(c); }
  return Buffer.concat(chunks);
}

function run(cmd: string, args: string[]): Promise<{ code: number | null; stderr: string }> {
  return new Promise((ok, fail) => {
    const p = spawn(cmd, args, { cwd: EXPORTER, stdio: ['ignore', 'ignore', 'pipe'], env: { ...process.env, PYTHONIOENCODING: 'utf-8' }, timeout: 120_000 });
    let stderr = '';
    p.stderr.on('data', (d) => { stderr += d; });
    p.on('error', fail);
    p.on('close', (code) => ok({ code, stderr }));
  });
}

function pythons(): string[] {
  const venv = [join(EXPORTER, '.venv/bin/python'), join(EXPORTER, '.venv/Scripts/python.exe')].filter(existsSync);
  return [process.env.BLOCKFORGE_PYTHON, ...venv, ...(process.platform === 'win32' ? ['python', 'py'] : ['python3', 'python'])].filter((x): x is string => !!x);
}

export async function exportWithPython(format: string, json: Buffer): Promise<Buffer> {
  const script = FORMATS[format];
  if (!script) throw new HttpError(404, 'Formato desconhecido.');
  const dir = await mkdtemp(join(tmpdir(), 'blockforge-'));
  try {
    const input = join(dir, 'build.json'), output = join(dir, `build.${format}`);
    await writeFile(input, json);
    for (const py of pythons()) {
      let r;
      try { r = await run(py, [script, input, '-o', output]); } catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') continue; throw e; }
      if (r.code === 0) return await readFile(output);
      if (/ModuleNotFoundError/.test(r.stderr)) throw new HttpError(503, 'Dependências ausentes. Em services/exporter-py, rode: pip install -r requirements.txt');
      throw new HttpError(422, r.stderr.trim().split('\n').at(-1) || 'O exportador Python falhou.');
    }
    throw new HttpError(503, 'Python 3.11+ não encontrado. Instale-o ou defina BLOCKFORGE_PYTHON.');
  } finally { await rm(dir, { recursive: true, force: true }); }
}

export function blockforgeServer(): Plugin {
  const remote = new RemoteServer();

  async function route(req: IncomingMessage, res: ServerResponse, path: string): Promise<void> {
    const json = (v: unknown, status = 200) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(v)); };
    // Recursos locais: nunca atender outra máquina nem outra origem.
    const origin = req.headers.origin;
    if (!isLoopback(req.socket.remoteAddress) || (origin && new URL(origin).host !== req.headers.host)) throw new HttpError(403, 'Acesso permitido apenas neste computador.');
    if (req.method === 'POST' && req.headers['content-type'] !== 'application/json') throw new HttpError(415, 'Envie application/json.');

    const exp = /^\/api\/export\/(\w+)$/.exec(path);
    if (path === '/api/status') return json({ ai: aiAvailable() });
    if (path === '/api/packs') {
      const files = existsSync(PACKS) ? await readdir(PACKS, { recursive: true }) : [];
      return json(files.map((f) => f.split(sep).join('/')).filter((f) => /\.(png|zip)$/i.test(f)));
    }
    if (path.startsWith('/api/packs/')) {
      const file = resolve(PACKS, decodeURIComponent(path.slice(11)));
      if (!file.startsWith(PACKS + sep) || !/\.(png|zip)$/i.test(file) || !existsSync(file)) throw new HttpError(404, 'Arquivo não encontrado.');
      res.writeHead(200, { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' }).end(await readFile(file));
      return;
    }
    if (req.method !== 'POST') throw new HttpError(404, 'Rota não encontrada.');
    if (exp) { const out = await exportWithPython(exp[1], await body(req)); res.writeHead(200, { 'content-type': 'application/octet-stream' }).end(out); return; }
    if (path === '/api/remote/start') return json(await remote.start());
    if (path === '/api/generate') {
      if (!aiAvailable()) throw new HttpError(503, 'Nenhuma credencial de IA configurada.');
      const { prompt } = JSON.parse((await body(req)).toString()) as { prompt?: unknown };
      if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 4000) throw new HttpError(400, 'Descreva a construção em até 4000 caracteres.');
      try { return json({ plan: await generatePlan(prompt) }); } catch (e) { throw new HttpError(502, describeAiError(e)); }
    }
    throw new HttpError(404, 'Rota não encontrada.');
  }

  const middleware = (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const path = (req.url ?? '').split('?')[0];
    if (!path.startsWith('/api/')) return next();
    route(req, res, path).catch((e) => {
      if (!(e instanceof HttpError)) console.error('[blockforge]', e);
      res.writeHead(e instanceof HttpError ? e.status : 500, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ error: e instanceof HttpError ? e.message : 'Erro interno no servidor local.' }));
    });
  };

  return {
    name: 'blockforge-server',
    configureServer(server) {
      server.middlewares.use(middleware);
      mkdirSync(PACKS, { recursive: true });
      server.watcher.add(PACKS);
      let timer: NodeJS.Timeout | undefined;
      server.watcher.on('all', (_event, file) => {
        if (!resolve(file).startsWith(PACKS + sep) || !/\.(png|zip)$/i.test(file)) return;
        clearTimeout(timer);
        timer = setTimeout(() => server.ws.send({ type: 'custom', event: 'blockforge:packs' }), 150);
      });
      server.httpServer?.on('close', () => remote.stop());
    },
    configurePreviewServer(server) { server.middlewares.use(middleware); },
  };
}
