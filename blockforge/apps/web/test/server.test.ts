import { readFileSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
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
    expect(await (await fetch(`http://127.0.0.1:${port}/`)).text()).toContain('MundocraftBK Remote');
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
