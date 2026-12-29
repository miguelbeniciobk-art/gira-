/** Formato do save: envelope versionado, soma de verificação, migração em cadeia e validação completa. */
import { hashTexto } from '../engine/core/rng';
import { VERSAO_MOTOR, type Estado } from '../engine/core/tipos';
import { verificarEstado } from '../engine/world/integridade';

export const FORMATO = 'estadio-prancheta';
export const VERSAO_SCHEMA = 2;
export interface ResumoSave { clube: string; treinador: string; temporada: number; rodada: number; fase: string }
export interface Envelope { formato: string; schema: number; motor: string; salvoEm: number; resumo: ResumoSave; hash: number; estado: Estado }
export class SaveInvalido extends Error {}

type Bruto = Record<string, unknown>;
export type Migracao = (estado: Bruto) => Bruto;
/** `MIGRACOES[n]` leva o estado da versão n para n+1. */
export const MIGRACOES: Record<number, Migracao> = {
  // v1: builds internas das fases 4–5, antes de existirem noticiário e artilharia histórica.
  1: (e) => ({ ...e, noticias: e.noticias ?? [], artilharia: e.artilharia ?? [], usuario: { pressao: 20, ofertas: [], ...(e.usuario as Bruto) } }),
};
export function migrar(estado: Bruto, de: number, ate = VERSAO_SCHEMA, cadeia: Record<number, Migracao> = MIGRACOES): Bruto {
  if (!Number.isInteger(de) || de < 1) throw new SaveInvalido('Versão de save desconhecida');
  if (de > ate) throw new SaveInvalido('Este save foi criado por uma versão mais nova do jogo');
  let e = estado;
  for (let v = de; v < ate; v++) {
    const m = cadeia[v];
    if (!m) throw new SaveInvalido(`Falta a migração da versão ${v}`);
    e = m(e);
  }
  return e;
}
export function embalar(estado: Estado, salvoEm: number): Envelope {
  const erros = verificarEstado(estado);
  if (erros.length) throw new SaveInvalido(`Estado inconsistente: ${erros.slice(0, 3).join('; ')}`);
  return {
    formato: FORMATO, schema: VERSAO_SCHEMA, motor: VERSAO_MOTOR, salvoEm, hash: hashTexto(JSON.stringify(estado)), estado,
    resumo: { clube: estado.identidades[estado.usuario.clube]!.nome, treinador: estado.usuario.nome, temporada: estado.temporada, rodada: estado.rodada, fase: estado.fase },
  };
}
/** Aceita texto JSON ou objeto; devolve um estado íntegro na versão atual, ou lança SaveInvalido. */
export function abrir(entrada: unknown): Estado {
  let env: Partial<Envelope>;
  try { env = (typeof entrada === 'string' ? JSON.parse(entrada) : entrada) as Partial<Envelope>; } catch { throw new SaveInvalido('O arquivo não é um JSON válido'); }
  if (!env || typeof env !== 'object' || env.formato !== FORMATO) throw new SaveInvalido('O arquivo não é um save de Estádio & Prancheta');
  if (!env.estado || typeof env.estado !== 'object') throw new SaveInvalido('O save está incompleto');
  if (env.hash !== hashTexto(JSON.stringify(env.estado))) throw new SaveInvalido('O save está corrompido ou foi alterado');
  const estado = migrar(env.estado as unknown as Bruto, env.schema ?? 0) as unknown as Estado;
  let erros: string[];
  try { erros = verificarEstado(estado); } catch { throw new SaveInvalido('A estrutura do save é inválida'); }
  if (erros.length) throw new SaveInvalido(`O save não passou na verificação: ${erros[0]}`);
  return estado;
}
