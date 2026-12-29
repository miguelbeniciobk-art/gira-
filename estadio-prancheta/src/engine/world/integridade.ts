import type { Estado, IdentidadeClube } from '../core/tipos';
import { clubeProibido, jogadorProibido, normalizar } from './proibidos';
import { CLUBES_POR_LIGA, CLUBES_POR_PAIS, DIVISOES, PAISES, TOTAL_CLUBES, TOTAL_LIGAS } from './paises';

/** Verifica nomes proibidos e duplicados. Retorna a lista de problemas (vazia = íntegro). */
export function verificarNomes(ids: readonly IdentidadeClube[]): string[] {
  const erros: string[] = [];
  const nomes = new Set<string>(), cidades = new Set<string>();
  for (const c of ids) {
    const n = normalizar(c.nome), cid = normalizar(c.cidade);
    if (!n || !cid) erros.push(`Clube ${c.id} sem nome`);
    if (nomes.has(n)) erros.push(`Nome duplicado: ${c.nome}`);
    if (cidades.has(cid)) erros.push(`Cidade duplicada: ${c.cidade}`);
    if (clubeProibido(c.nome, c.cidade)) erros.push(`Nome proibido: ${c.nome}`);
    nomes.add(n);
    cidades.add(cid);
  }
  return erros;
}

/** Percorre qualquer valor JSON e aponta NaN, Infinity, undefined ou funções. */
export function acharInvalidos(v: unknown, caminho = '$', saida: string[] = []): string[] {
  if (saida.length > 10) return saida;
  if (typeof v === 'number') { if (!Number.isFinite(v)) saida.push(`${caminho} = ${v}`); }
  else if (v === undefined || typeof v === 'function') saida.push(`${caminho} é ${typeof v}`);
  else if (Array.isArray(v)) for (let i = 0; i < v.length; i++) acharInvalidos(v[i], `${caminho}[${i}]`, saida);
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) acharInvalidos((v as Record<string, unknown>)[k], `${caminho}.${k}`, saida);
  return saida;
}

/** Integridade estrutural completa do universo; usada em testes, na importação e ao carregar saves. */
export function verificarEstado(e: Estado): string[] {
  const erros = verificarNomes(e.identidades);
  if (PAISES.length !== 36) erros.push('Quantidade de países');
  if (e.identidades.length !== TOTAL_CLUBES || e.forca.length !== TOTAL_CLUBES || e.reputacao.length !== TOTAL_CLUBES || e.campanhas.length !== TOTAL_CLUBES) erros.push('Quantidade de clubes');
  if (e.ligas.length !== TOTAL_LIGAS) erros.push('Quantidade de ligas');
  const vistos = new Set<number>();
  e.ligas.forEach((l, i) => {
    if (l.length !== CLUBES_POR_LIGA) erros.push(`Liga ${i} com ${l.length} clubes`);
    for (const c of l) {
      if (vistos.has(c)) erros.push(`Clube ${c} em duas ligas`);
      vistos.add(c);
      if (Math.floor(c / CLUBES_POR_PAIS) !== Math.floor(i / DIVISOES)) erros.push(`Clube ${c} em país errado`);
    }
  });
  if (vistos.size !== TOTAL_CLUBES) erros.push('Há clubes sem liga');
  const lugar = new Map<string, number>();
  for (const [c, ids] of Object.entries(e.elencos)) for (const id of ids) {
    const j = e.jogadores[id];
    if (!j) { erros.push(`Elenco ${c} cita atleta inexistente ${id}`); continue; }
    if (j.clube !== Number(c)) erros.push(`Atleta ${id} com clube divergente`);
    if (lugar.has(id)) erros.push(`Atleta ${id} em dois elencos`);
    lugar.set(id, Number(c));
  }
  for (const id of e.livres) {
    if (!e.jogadores[id]) erros.push(`Livre inexistente ${id}`);
    if (lugar.has(id)) erros.push(`Livre ${id} também está em elenco`);
    lugar.set(id, -1);
  }
  for (const j of Object.values(e.jogadores)) {
    if (!lugar.has(j.id)) erros.push(`Atleta ${j.id} sem lugar`);
    if (jogadorProibido(j.nome, j.sobrenome)) erros.push(`Nome de atleta proibido: ${j.nome} ${j.sobrenome}`);
    if (j.atr.length !== 23) erros.push(`Atributos de ${j.id}`);
  }
  for (const c of Object.values(e.clubes)) {
    const n = (e.elencos[c.id] ?? []).filter((id) => !e.jogadores[id]?.base).length;
    if (n < 16) erros.push(`Clube ${c.id} com ${n} atletas`);
  }
  if (!e.clubes[e.usuario.clube]) erros.push('Clube do usuário ausente');
  return [...erros, ...acharInvalidos(e)];
}
