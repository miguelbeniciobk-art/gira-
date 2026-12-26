import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openLink } from '../src/net/link';

class FakeSocket {
  static OPEN = 1;
  static all: FakeSocket[] = [];
  readyState = 1;
  onopen?: () => void;
  onmessage?: (e: { data: string }) => void;
  onclose?: (e: { code: number }) => void;
  constructor() { FakeSocket.all.push(this); }
  send() {}
  close() {}
}
let doc: EventTarget & { visibilityState: string };
beforeEach(() => {
  vi.useFakeTimers();
  FakeSocket.all = [];
  doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  vi.stubGlobal('WebSocket', FakeSocket);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', new EventTarget());
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const open = () => {
  const drops: number[] = [];
  return { drops, link: openLink('ws://mesa', { onOpen() {}, onMessage() {}, onDrop: (c) => drops.push(c) }, 13_000) };
};

it('voltou ao jogo com a conexão caída: reconecta na hora, uma vez só', () => {
  open();
  FakeSocket.all[0].onclose!({ code: 1006 });
  doc.dispatchEvent(new Event('visibilitychange'));
  expect(FakeSocket.all).toHaveLength(2);
  vi.advanceTimersByTime(3000);
  expect(FakeSocket.all).toHaveLength(2);
});

it('voltou com a conexão muda: troca em 5 s; se a mesa deu sinal, mantém', () => {
  const { drops } = open();
  doc.dispatchEvent(new Event('visibilitychange'));
  vi.advanceTimersByTime(4000);
  FakeSocket.all[0].onmessage!({ data: '{"t":"ping"}' });
  vi.advanceTimersByTime(9000);
  expect(drops).toEqual([]);
  doc.dispatchEvent(new Event('visibilitychange'));
  vi.advanceTimersByTime(5000);
  expect(drops).toEqual([1006]);
});

it('mesa encerrada não reconecta mais', () => {
  open().link.close();
  doc.dispatchEvent(new Event('visibilitychange'));
  vi.advanceTimersByTime(60_000);
  expect(FakeSocket.all).toHaveLength(1);
});
