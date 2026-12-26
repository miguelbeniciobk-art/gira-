import { Capacitor, registerPlugin } from '@capacitor/core';

export interface TableAddress {
  ips: string[];
  port: number;
  /** Chave que só o dono da mesa conhece. */
  key: string;
}

interface MesaWifiPlugin {
  start(): Promise<TableAddress>;
  stop(): Promise<void>;
  hold(): Promise<void>;
  addresses(): Promise<{ ips: string[] }>;
  cutout(): Promise<{ left: number; right: number }>;
  rotate(options: { landscape: boolean }): Promise<void>;
}
export const MesaWifi = registerPlugin<MesaWifiPlugin>('MesaWifi');

export const DEFAULT_PORT = 8765;
export const isNative = () => Capacitor.isNativePlatform();

const randomKey = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

/** O computador está servindo esta página como mesa Wi-Fi? */
async function relayInfo(): Promise<{ ips: string[]; port: number; open: boolean } | null> {
  try {
    const res = await fetch('mesa.json', { cache: 'no-store' });
    const info = res.ok ? await res.json() : null;
    return info?.mesa ? info : null;
  } catch {
    return null;
  }
}

export async function openTable(): Promise<{ address: TableAddress; url: string }> {
  if (isNative()) {
    const address = await MesaWifi.start();
    return { address, url: `ws://127.0.0.1:${address.port}/ws?role=host&key=${address.key}` };
  }
  const info = await relayInfo();
  if (!info) throw new Error('Neste navegador não dá para abrir mesa. Use o aplicativo Android ou o comando npm run celular.');
  const key = randomKey();
  return { address: { ips: info.ips, port: info.port, key }, url: `ws://${location.host}/ws?role=host&key=${key}` };
}

/** No aplicativo, o convidado segue na mesa mesmo saindo do jogo por um instante. */
export async function holdSeat() {
  if (isNative()) await MesaWifi.hold().catch(() => undefined);
}

export async function closeTable() {
  if (isNative()) await MesaWifi.stop().catch(() => undefined);
}

/** Aberto pelo endereço da mesa (QR code): já sabemos onde entrar. */
export async function tableHere(): Promise<string | null> {
  if (isNative()) return null;
  const info = await relayInfo();
  return info?.open ? location.host : null;
}

const isIp = (s: string) => /^(\d{1,3}\.){3}\d{1,3}$/.test(s) && s.split('.').every((n) => Number(n) < 256);

/** Aceita o número da mesa ("23"), o IP ou o endereço inteiro. */
export async function resolveTable(input: string): Promise<string> {
  const text = input.trim().replace(/^\w+:\/\//, '').replace(/\/.*$/, '');
  const [host, port = String(DEFAULT_PORT)] = text.split(':');
  if (!/^\d{1,5}$/.test(port)) throw new Error('Porta inválida.');
  if (isIp(host)) return `${host}:${port}`;
  if (/^\d{1,3}$/.test(host) && Number(host) < 256) {
    const mine = isNative() ? (await MesaWifi.addresses()).ips : isIp(location.hostname) ? [location.hostname] : [];
    if (!mine[0]) throw new Error('Ligue o Wi-Fi ou digite o endereço completo da mesa.');
    return `${mine[0].split('.').slice(0, 3).join('.')}.${host}:${port}`;
  }
  throw new Error('Digite o número da mesa ou o endereço completo.');
}
