import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { carregar, exportar } from '../engine/save';
import type { EstadoJogo } from '../engine/tipos';

export const SLOTS_SAVE = ['auto', '1', '2', '3'] as const;
export type SlotSave = (typeof SLOTS_SAVE)[number];
export interface ResumoSave { slot: SlotSave; salvoEm: number; clube: string; tecnico: string; temporada: number; rodada: number }

const BANCO = 'estadio-prancheta';
function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, erro) => {
    const r = indexedDB.open(BANCO, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('estados');
      r.result.createObjectStore('resumos', { keyPath: 'slot' });
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
}
async function transacao<T>(modo: IDBTransactionMode, f: (t: IDBTransaction) => IDBRequest<T>): Promise<T> {
  const db = await abrir();
  try {
    return await new Promise<T>((ok, erro) => {
      const t = db.transaction(['estados', 'resumos'], modo);
      const r = f(t);
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => erro(t.error);
    });
  } finally { db.close(); }
}

export const listar = async (): Promise<ResumoSave[]> => transacao('readonly', (t) => t.objectStore('resumos').getAll());
export async function salvar(slot: SlotSave, s: EstadoJogo): Promise<void> {
  const resumo: ResumoSave = { slot, salvoEm: Date.now(), clube: s.clubes[s.usuario].nome, tecnico: s.tecnico, temporada: s.temporada, rodada: s.rodada };
  await transacao('readwrite', (t) => { t.objectStore('estados').put(s, slot); return t.objectStore('resumos').put(resumo); });
}
export async function ler(slot: SlotSave): Promise<EstadoJogo> {
  const bruto = await transacao('readonly', (t) => t.objectStore('estados').get(slot));
  if (!bruto) throw new Error('Esse espaço está vazio.');
  return carregar(bruto);
}
export async function apagar(slot: SlotSave): Promise<void> {
  await transacao('readwrite', (t) => { t.objectStore('estados').delete(slot); return t.objectStore('resumos').delete(slot); });
}

/** No Android abre o compartilhamento; no navegador baixa o arquivo. */
export async function exportarArquivo(s: EstadoJogo): Promise<void> {
  const nome = `estadio-prancheta-${s.temporada}-r${s.rodada}.json`;
  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.writeFile({ path: nome, data: exportar(s), directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: 'Save do Estádio & Prancheta', url: uri });
    return;
  }
  const url = URL.createObjectURL(new Blob([exportar(s)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nome });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
