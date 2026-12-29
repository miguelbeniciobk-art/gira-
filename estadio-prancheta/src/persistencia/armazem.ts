/** Slots em IndexedDB. Cada gravação guarda a anterior como cópia de segurança, na mesma transação. */
import type { Estado } from '../engine/core/tipos';
import { abrir, embalar, type Envelope, type ResumoSave } from './schema';

export const SLOTS = ['auto', 'slot1', 'slot2', 'slot3', 'slot4', 'slot5'] as const;
export type Slot = (typeof SLOTS)[number];
export interface InfoSlot { slot: Slot; resumo: ResumoSave | null; salvoEm: number; temCopia: boolean }
export interface Carregado { estado: Estado; recuperado: boolean }
const BANCO = 'estadio-prancheta', SAVES = 'saves', COPIAS = 'copias', INDICE = 'indice';

export interface Armazem {
  /** false quando o IndexedDB falhou e os saves só existem enquanto o app estiver aberto. */ persistente(): boolean;
  salvar(slot: Slot, estado: Estado): Promise<void>;
  carregar(slot: Slot): Promise<Carregado>;
  listar(): Promise<InfoSlot[]>;
  apagar(slot: Slot): Promise<void>;
}
const pedir = <T>(r: IDBRequest<T>): Promise<T> => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error ?? new Error('IndexedDB')); });
const fim = (t: IDBTransaction): Promise<void> => new Promise((ok, no) => { t.oncomplete = () => ok(); t.onabort = t.onerror = () => no(t.error ?? new Error('Transação interrompida')); });

export function criarArmazem(idb: IDBFactory | undefined, agora: () => number, aoFalhar: (motivo: string) => void): Armazem {
  const memoria = new Map<Slot, Envelope>();
  let falhou = false;
  let banco: Promise<IDBDatabase> | null = null;
  const conectar = (): Promise<IDBDatabase> => banco ??= new Promise((ok, no) => {
    if (!idb) return no(new Error('IndexedDB indisponível'));
    const r = idb.open(BANCO, 1);
    r.onupgradeneeded = () => { for (const n of [SAVES, COPIAS, INDICE]) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n); };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); banco = null; }; ok(r.result); };
    r.onerror = () => no(r.error ?? new Error('IndexedDB'));
    r.onblocked = () => no(new Error('IndexedDB bloqueado'));
  });
  const cair = (x: unknown): void => { banco = null; if (!falhou) { falhou = true; aoFalhar(x instanceof Error ? x.message : String(x)); } };
  return {
    persistente: () => !falhou,
    async salvar(slot, estado) {
      // embalar valida antes de qualquer escrita: um estado inválido nunca substitui o save atual.
      const env = embalar(estado, agora());
      memoria.set(slot, env);
      try {
        const db = await conectar(), t = db.transaction([SAVES, COPIAS, INDICE], 'readwrite'), s = t.objectStore(SAVES);
        const ant = (await pedir(s.get(slot))) as Envelope | undefined;
        if (ant) t.objectStore(COPIAS).put(ant, slot);
        s.put(env, slot);
        t.objectStore(INDICE).put({ resumo: env.resumo, salvoEm: env.salvoEm, temCopia: !!ant }, slot);
        await fim(t);
        falhou = false;
      } catch (x) { cair(x); }
    },
    async carregar(slot) {
      let env: Envelope | undefined, copia: Envelope | undefined;
      try {
        const db = await conectar(), t = db.transaction([SAVES, COPIAS]);
        [env, copia] = await Promise.all([pedir(t.objectStore(SAVES).get(slot)), pedir(t.objectStore(COPIAS).get(slot))]) as [Envelope | undefined, Envelope | undefined];
      } catch (x) { cair(x); }
      env ??= memoria.get(slot);
      if (!env) throw new Error('Não há jogo salvo neste espaço');
      try { return { estado: abrir(env), recuperado: false }; } catch (x) {
        if (!copia) throw x;
        return { estado: abrir(copia), recuperado: true };
      }
    },
    async listar() {
      const vazio = (slot: Slot): InfoSlot => { const m = memoria.get(slot); return { slot, resumo: m?.resumo ?? null, salvoEm: m?.salvoEm ?? 0, temCopia: false }; };
      try {
        const db = await conectar(), s = db.transaction(INDICE).objectStore(INDICE);
        return await Promise.all(SLOTS.map(async (slot) => { const x = (await pedir(s.get(slot))) as Omit<InfoSlot, 'slot'> | undefined; return x ? { slot, ...x } : vazio(slot); }));
      } catch (x) { cair(x); return SLOTS.map(vazio); }
    },
    async apagar(slot) {
      memoria.delete(slot);
      try { const db = await conectar(), t = db.transaction([SAVES, COPIAS, INDICE], 'readwrite'); for (const n of [SAVES, COPIAS, INDICE]) t.objectStore(n).delete(slot); await fim(t); } catch (x) { cair(x); }
    },
  };
}
export const exportarTexto = (estado: Estado, agora: number): string => JSON.stringify(embalar(estado, agora));
