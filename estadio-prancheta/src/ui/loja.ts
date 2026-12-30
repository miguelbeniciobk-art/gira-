import { useSyncExternalStore } from 'react';
import { aplicar, type Comando } from '../engine/comandos';
import type { Aviso, EstadoJogo } from '../engine/tipos';
import { salvar } from '../persistencia/saves';

/** Guarda o estado do motor e avisa a UI. Nenhuma regra de jogo mora aqui. */
export interface Toast extends Aviso { id: number }
interface Loja { jogo: EstadoJogo | null; toasts: Toast[] }
let loja: Loja = { jogo: null, toasts: [] };
const ouvintes = new Set<() => void>();
const publicar = (n: Partial<Loja>) => { loja = { ...loja, ...n }; ouvintes.forEach((f) => f()); };
const assinar = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };

export const useLoja = <T,>(sel: (l: Loja) => T): T => useSyncExternalStore(assinar, () => sel(loja));
/** Só para telas exibidas com um jogo aberto. */
export const useJogo = (): EstadoJogo => useLoja((l) => l.jogo)!;
export const lerJogo = () => loja.jogo;

let proximo = 1;
export function avisar(tipo: Aviso['tipo'], texto: string) {
  const id = proximo++;
  publicar({ toasts: [...loja.toasts, { id, tipo, texto }].slice(-3) });
  setTimeout(() => fecharToast(id), tipo === 'erro' ? 6000 : 4000);
}
export const fecharToast = (id: number) => publicar({ toasts: loja.toasts.filter((t) => t.id !== id) });

let relogio: ReturnType<typeof setTimeout> | undefined;
let falhou = false;
export async function autosalvar() {
  clearTimeout(relogio);
  relogio = undefined;
  if (!loja.jogo) return;
  try { await salvar('auto', loja.jogo); falhou = false; } catch {
    if (!falhou) avisar('erro', 'Não foi possível salvar neste aparelho. Exporte o save em Mais > Saves.');
    falhou = true;
  }
}
export function enviar(c: Comando): boolean {
  if (!loja.jogo) return false;
  const antes = loja.jogo;
  const r = aplicar(antes, c);
  if (r.estado !== antes) publicar({ jogo: r.estado });
  r.avisos.forEach((a) => avisar(a.tipo, a.texto));
  if (r.estado !== antes && c.t !== 'avancar') { clearTimeout(relogio); relogio = setTimeout(autosalvar, 800); }
  return !r.avisos.some((a) => a.tipo === 'erro');
}
export function abrirJogo(s: EstadoJogo | null) {
  publicar({ jogo: s });
  if (s) void autosalvar();
}
document.addEventListener('visibilitychange', () => { if (document.hidden && loja.jogo) void autosalvar(); });
