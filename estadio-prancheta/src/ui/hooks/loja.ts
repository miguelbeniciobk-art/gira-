/** Loja da interface: guarda o estado do motor e só o altera por `aplicar`. */
import { useSyncExternalStore } from 'react';
import { aplicar, novoJogo } from '../../engine/core/aplicar';
import type { Aviso, Comando, Estado } from '../../engine/core/tipos';
import { criarArmazem, type Slot } from '../../persistencia/armazem';

export type Tela = 'painel' | 'elenco' | 'prancheta' | 'partida' | 'estadio' | 'instalacoes' | 'comissao' | 'financas' | 'mercado' | 'bastidores' | 'ligas' | 'mensagens' | 'relatorios' | 'salvamentos';
export interface Config { velocidade: 1 | 2 | 4; menosMovimento: boolean; pausarEmGol: boolean }
export interface Toast { id: number; tipo: Aviso['tipo']; texto: string }
interface Loja { estado: Estado | null; tela: Tela; toasts: Toast[]; ocupado: string | null; jogador: string | null; clube: number | null; config: Config; semDisco: boolean }

const CHAVE = 'ep-config';
function lerConfig(): Config {
  const base: Config = { velocidade: 1, menosMovimento: false, pausarEmGol: true };
  try { return { ...base, ...(JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as Partial<Config>) }; } catch { return base; }
}
let loja: Loja = { estado: null, tela: 'painel', toasts: [], ocupado: null, jogador: null, clube: null, config: lerConfig(), semDisco: false };
const ouvintes = new Set<() => void>();
const avisar = (): void => ouvintes.forEach((f) => f());
const mudar = (p: Partial<Loja>): void => { loja = { ...loja, ...p }; avisar(); };
export const lerLoja = (): Loja => loja;
export function useLoja<T>(sel: (l: Loja) => T): T {
  return useSyncExternalStore((f) => { ouvintes.add(f); return () => ouvintes.delete(f); }, () => sel(loja), () => sel(loja));
}
/** Estado do jogo; só pode ser usado dentro das telas, quando há um jogo aberto. */
export const useEstado = (): Estado => useLoja((l) => l.estado)!;

const indexedDb = (): IDBFactory | undefined => { try { return window.indexedDB; } catch { return undefined; } };
export const armazem = criarArmazem(indexedDb(), () => Date.now(), () => { mudar({ semDisco: true }); toast('erro', 'Não foi possível gravar neste aparelho. O jogo continua, mas exporte o save antes de fechar.'); });

let seq = 1;
export function toast(tipo: Aviso['tipo'], texto: string): void {
  const id = seq++;
  mudar({ toasts: [...loja.toasts.slice(-1), { id, tipo, texto }] });
  setTimeout(() => mudar({ toasts: loja.toasts.filter((t) => t.id !== id) }), tipo === 'erro' ? 6500 : 4200);
}
const erroDe = (x: unknown): string => (x instanceof Error ? x.message : 'Erro inesperado');

export async function salvar(slot: Slot, silencioso = false): Promise<void> {
  if (!loja.estado) return;
  try { await armazem.salvar(slot, loja.estado); if (armazem.persistente() && loja.semDisco) mudar({ semDisco: false }); if (!silencioso && armazem.persistente()) toast('sucesso', 'Jogo salvo'); } catch (x) { toast('erro', erroDe(x)); }
}
/** Envia um comando ao motor. Retorna true quando foi aceito. */
export function despachar(c: Comando): boolean {
  if (!loja.estado) return false;
  const r = aplicar(loja.estado, c);
  mudar({ estado: r.estado });
  for (const a of r.avisos) if (a.tipo === 'autosave') void salvar('auto', true); else toast(a.tipo, a.texto);
  return !r.avisos.some((a) => a.tipo === 'erro');
}
/** Avança a partida sem redesenhar toda a interface a cada passo; o campo lê a loja diretamente. */
export function avancarQuieto(ticks: number, notificar: boolean): void {
  if (!loja.estado) return;
  loja = { ...loja, estado: aplicar(loja.estado, { tipo: 'avancarPartida', ticks }).estado };
  if (notificar) avisar();
}
/** Redesenha as telas com o estado que `avancarQuieto` já gravou. */
export const redesenhar = (): void => avisar();
/** Executa trabalho pesado depois de pintar o indicador de espera. */
export function comEspera(texto: string, f: () => void): void {
  mudar({ ocupado: texto });
  setTimeout(() => { try { f(); } catch (x) { toast('erro', erroDe(x)); } finally { mudar({ ocupado: null }); } }, 40);
}
export const navegar = (tela: Tela): void => { mudar({ tela, jogador: null, clube: null, toasts: loja.toasts.slice(-1) }); window.scrollTo(0, 0); };
export const verJogador = (jogador: string | null): void => mudar({ jogador });
export const verClube = (clube: number | null): void => mudar({ clube });
export const configurar = (p: Partial<Config>): void => { const config = { ...loja.config, ...p }; try { localStorage.setItem(CHAVE, JSON.stringify(config)); } catch { /* sem armazenamento local: vale só nesta sessão */ } mudar({ config }); };
export function comecar(seed: number, clube: number, treinador: string): void {
  comEspera('Criando 2.160 clubes…', () => { mudar({ estado: novoJogo({ seed, clube, treinador }), tela: 'painel', jogador: null }); void salvar('auto', true); });
}
export const abrirEstado = (estado: Estado): void => mudar({ estado, toasts: [], tela: estado.fase === 'partida' ? 'partida' : 'painel', jogador: null });
export async function carregar(slot: Slot): Promise<void> {
  try { const r = await armazem.carregar(slot); abrirEstado(r.estado); toast(r.recuperado ? 'info' : 'sucesso', r.recuperado ? 'O save principal estava danificado. A cópia anterior foi recuperada.' : 'Jogo carregado'); } catch (x) { toast('erro', erroDe(x)); }
}
export const sairAoMenu = (): void => mudar({ estado: null, tela: 'painel', jogador: null, clube: null });
