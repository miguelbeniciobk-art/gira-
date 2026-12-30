import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { readFileSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import { afterAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { generatePlan } from '../server/ai.ts';
import { exportWithPython } from '../server/plugin.ts';
import { RemoteServer } from '../server/remote.ts';

const example = readFileSync(new URL('../../../examples/casa_ravenwick.json', import.meta.url));

describe('exportação', () => {
  it.each([['schem', 0x1f], ['litematic', 0x1f], ['mcstructure', 0x0a]])('.%s', async (f, magic) => {
    expect((await exportWithPython(f, example))[0]).toBe(magic);
  });
  it('explica documentos inválidos', () => expect(exportWithPython('schem', Buffer.from('{}'))).rejects.toThrow(/schemaVersion/));
  it('recusa formato desconhecido', () => expect(exportWithPython('exe', example)).rejects.toThrow(/Formato/));
});

describe('Phone Remote', () => {
  const server = new RemoteServer();
  afterAll(() => server.stop());
  const open = (url: string, origin?: string) => { const ws = new WebSocket(url, { origin }), queue: any[] = [], wait: ((v: any) => void)[] = []; ws.on('message', (d) => { const m = JSON.parse(d.toString()); const w = wait.shift(); if (w) w(m); else queue.push(m); }); return { ws, next: () => (queue.length ? Promise.resolve(queue.shift()) : new Promise<any>((r) => wait.push(r))) }; };
  const closed = (ws: WebSocket) => new Promise<number>((r) => { ws.on('close', (c) => r(c)); ws.on('error', () => r(-1)); });

  it('pareia, transmite estado e só repassa comandos conhecidos', async () => {
    const { port, code } = await server.start(0);
    const base = `ws://127.0.0.1:${port}`;
    expect(await (await fetch(`http://127.0.0.1:${port}/`)).text()).toContain('BlockForge Remote');
    expect(await closed(open(`${base}/host`, 'http://malicioso.example').ws)).toBe(-1);
    const host = open(`${base}/host`, 'http://localhost:5173');
    expect(await host.next()).toEqual({ type: 'phones', count: 0 });
    host.ws.send(JSON.stringify({ type: 'state', layer: 3 }));
    await new Promise((r) => setTimeout(r, 50));
    const phone = open(`${base}/phone?code=${code}`);
    expect(await phone.next()).toEqual({ type: 'state', layer: 3 });
    expect(await host.next()).toEqual({ type: 'phones', count: 1 });
    phone.ws.send('lixo'); phone.ws.send('{"cmd":"apagar"}'); phone.ws.send('{"cmd":"goto","layer":7}');
    expect(await host.next()).toEqual({ type: 'cmd', cmd: 'goto', layer: 7 });
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 8; i++) expect(await closed(open(`${base}/phone?code=${wrong}`).ws)).toBe(4401);
    expect(await closed(open(`${base}/phone?code=${code}`).ws)).toBe(4429);
  });
});

describe('IA (API simulada)', () => {
  const serve = async (text: string, stop = 'end_turn') => {
    let request: any;
    const http = createServer(async (req, res) => {
      let b = ''; for await (const c of req) b += c;
      request = JSON.parse(b);
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const ev = (type: string, d: object) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...d })}\n\n`);
      ev('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: 'x', content: [], stop_reason: null, usage: { input_tokens: 1, output_tokens: 1 } } });
      ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
      ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text } });
      ev('content_block_stop', { index: 0 });
      ev('message_delta', { delta: { stop_reason: stop }, usage: { output_tokens: 5 } });
      ev('message_stop', {});
      res.end();
    });
    await new Promise<void>((r) => http.listen(0, '127.0.0.1', r));
    return { client: new Anthropic({ apiKey: 'teste', maxRetries: 0, baseURL: `http://127.0.0.1:${(http.address() as AddressInfo).port}` }), request: () => request, close: () => http.close() };
  };
  const plan = { name: 'Cubo', category: 'custom', size: [5, 5, 5], steps: [{ op: 'box', from: [0, 0, 0], to: [4, 4, 4], block: 'stone', axis: 'z', hollow: false }] };

  it('devolve um plano compilável', async () => {
    const s = await serve(JSON.stringify(plan));
    expect(await generatePlan('um cubo', s.client)).toEqual(plan);
    expect(s.request().output_config.format.type).toBe('json_schema');
    s.close();
  });
  it('recusa planos impossíveis e respostas cortadas', async () => {
    const a = await serve(JSON.stringify({ ...plan, size: [900, 5, 5] })), b = await serve('{"name":', 'max_tokens');
    await expect(generatePlan('x', a.client)).rejects.toThrow(/dimensões/);
    await expect(generatePlan('x', b.client)).rejects.toThrow(/incompleta/);
    a.close(); b.close();
  });
});
