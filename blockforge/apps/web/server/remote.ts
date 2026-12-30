import { randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import { networkInterfaces } from 'node:os';
import type { AddressInfo } from 'node:net';
import { WebSocketServer, WebSocket } from 'ws';

const PHONE_PAGE = new URL('./phone.html', import.meta.url);
const MAX_TRIES = 8;
const LOCK_MS = 60_000;
const COMMANDS = new Set(['next', 'prev', 'play', 'goto']);

export const isLoopback = (addr?: string) => !!addr && /^(::1|(::ffff:)?127\.)/.test(addr);
const localOrigin = (origin?: string) => { try { return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin ?? '').hostname); } catch { return false; } };

export interface RemoteInfo { port: number; code: string; urls: string[] }

/**
 * Servidor do Phone Remote. Só sobe quando o usuário pede, e é a única parte exposta na LAN:
 * serve uma página e aceita quatro comandos de quem tem o código.
 */
export class RemoteServer {
  code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  private http?: Server;
  private starting?: Promise<RemoteInfo>;
  private hosts = new Set<WebSocket>();
  private phones = new Set<WebSocket>();
  private lastState?: string;
  private tries = new Map<string, { n: number; until: number }>();

  start(port = Number(process.env.BLOCKFORGE_REMOTE_PORT) || 5199): Promise<RemoteInfo> {
    return (this.starting ??= this.listen(port).catch((e) => { this.starting = undefined; throw e; }));
  }

  private async listen(port: number): Promise<RemoteInfo> {
    const http = createServer((req, res) => {
      if (req.method !== 'GET' || (req.url ?? '').split('?')[0] !== '/') { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY' }).end(readFileSync(PHONE_PAGE));
    });
    const wss = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024 * 1024 });
    http.on('upgrade', (req, socket, head) => {
      const role = this.authorize(req);
      if (role === 'denied') { socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); return; }
      wss.handleUpgrade(req, socket, head, (ws) => {
        if (role === 'host') this.addHost(ws);
        else if (role === 'phone') this.addPhone(ws);
        else ws.close(role === 'locked' ? 4429 : 4401, role === 'locked' ? 'Muitas tentativas' : 'Código incorreto');
      });
    });
    const bind = (p: number) => new Promise<void>((ok, fail) => { http.once('error', fail); http.listen(p, '0.0.0.0', () => { http.off('error', fail); ok(); }); });
    try { await bind(port); } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw e; await bind(0); }
    this.http = http;
    http.unref();
    const actual = (http.address() as AddressInfo).port;
    const lan = Object.values(networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i!.address);
    return { port: actual, code: this.code, urls: (lan.length ? lan : ['127.0.0.1']).map((a) => `http://${a}:${actual}/#${this.code}`) };
  }

  private authorize(req: IncomingMessage): 'host' | 'phone' | 'denied' | 'wrong' | 'locked' {
    const url = new URL(req.url ?? '/', 'http://x'), ip = req.socket.remoteAddress ?? '';
    if (url.pathname === '/host') return isLoopback(ip) && localOrigin(req.headers.origin) ? 'host' : 'denied';
    if (url.pathname !== '/phone') return 'denied';
    const now = Date.now(), t = this.tries.get(ip);
    if (t && t.n >= MAX_TRIES && t.until > now) return 'locked';
    if (url.searchParams.get('code') === this.code) { this.tries.delete(ip); return 'phone'; }
    this.tries.set(ip, { n: (t && t.until > now ? t.n : 0) + 1, until: now + LOCK_MS });
    return 'wrong';
  }

  private send(targets: Iterable<WebSocket>, text: string): void {
    for (const ws of targets) if (ws.readyState === WebSocket.OPEN) ws.send(text);
  }
  private announce(): void { this.send(this.hosts, JSON.stringify({ type: 'phones', count: this.phones.size })); }

  private addHost(ws: WebSocket): void {
    this.hosts.add(ws);
    ws.on('message', (raw) => { this.lastState = raw.toString(); this.send(this.phones, this.lastState); });
    ws.on('close', () => this.hosts.delete(ws));
    ws.on('error', () => ws.terminate());
    this.announce();
  }

  private addPhone(ws: WebSocket): void {
    this.phones.add(ws);
    ws.on('message', (raw) => {
      let m: { cmd?: string; layer?: number };
      try { m = JSON.parse(raw.toString()); } catch { return; }
      if (!m || typeof m.cmd !== 'string' || !COMMANDS.has(m.cmd)) return;
      this.send(this.hosts, JSON.stringify({ type: 'cmd', cmd: m.cmd, layer: Number.isInteger(m.layer) ? m.layer : undefined }));
    });
    ws.on('close', () => { this.phones.delete(ws); this.announce(); });
    ws.on('error', () => ws.terminate());
    if (this.lastState) ws.send(this.lastState);
    this.announce();
  }

  stop(): void {
    for (const ws of [...this.hosts, ...this.phones]) ws.terminate();
    this.http?.close();
    this.http = this.starting = undefined;
  }
}
