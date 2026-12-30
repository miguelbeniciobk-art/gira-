import { ATRIBUTOS, CARGOS, CATEGORIAS_CAIXA, CLUBES_POR_LIGA, FOCOS, FORMACOES, GRUPOS, INSTALACOES, POSICOES, VERSAO_SCHEMA, type EstadoJogo } from './tipos';
import { PAISES } from './paises';

/* Validador mínimo, sem dependências: devolve o caminho e o motivo do primeiro erro. */
type Checa = (v: unknown, c: string) => string;
const num = (min = -Infinity, max = Infinity): Checa => (v, c) =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? '' : `${c}: número inválido`;
const txt = (max = 400): Checa => (v, c) => (typeof v === 'string' && v.length <= max ? '' : `${c}: texto inválido`);
const bool: Checa = (v, c) => (typeof v === 'boolean' ? '' : `${c}: esperado verdadeiro/falso`);
const um = (...ops: readonly unknown[]): Checa => (v, c) => (ops.includes(v) ? '' : `${c}: valor não reconhecido`);
const cor: Checa = (v, c) => (typeof v === 'string' && /^#[0-9a-f]{6}$/.test(v) ? '' : `${c}: cor inválida`);
const lista = (item: Checa, tam?: number): Checa => (v, c) => {
  if (!Array.isArray(v) || (tam !== undefined && v.length !== tam)) return `${c}: lista inválida`;
  for (let i = 0; i < v.length; i++) { const e = item(v[i], `${c}[${i}]`); if (e) return e; }
  return '';
};
const eObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const obj = (f: Record<string, Checa>): Checa => (v, c) => {
  if (!eObj(v)) return `${c}: objeto ausente`;
  for (const k in f) { const e = f[k](v[k], `${c}.${k}`); if (e) return e; }
  return '';
};
const mapa = (item: Checa): Checa => (v, c) => {
  if (!eObj(v)) return `${c}: objeto ausente`;
  for (const k of Object.keys(v)) { const e = item(v[k], `${c}.${k}`); if (e) return e; }
  return '';
};
const chaves = (ks: readonly string[], item: Checa) => obj(Object.fromEntries(ks.map((k) => [k, item])));
const opcional = (f: Checa): Checa => (v, c) => (v === null ? '' : f(v, c));

const nivel = num(1, 20);
const pct = num(0, 100);
const momento = obj({ temporada: num(2000, 9999), rodada: num(1, 38) });
const atributos = chaves(ATRIBUTOS, nivel);
const tabela = obj({ j: num(0, 38), v: num(0), e: num(0), d: num(0), gp: num(0), gc: num(0), pts: num(0) });
const caixa = chaves(CATEGORIAS_CAIXA, num());
const tatica = { formacao: um(...FORMACOES), mentalidade: num(-2, 2), pressao: num(1, 3), ritmo: num(1, 3) };
const efeitos = obj({});
const jogador = obj({
  id: txt(), nome: txt(80), idade: num(14, 60), nac: um(...PAISES.map((p) => p.cod)), pos: um(...POSICOES), at: atributos, potencial: num(1, 99),
  clubeId: txt(), salario: num(0), contratoAte: num(), moral: pct, condicao: pct, lesao: num(0), suspensao: num(0), formadoEm: txt(),
  listado: um('nao', 'venda', 'emprestimo'),
  est: obj({ jogos: num(0), gols: num(0), assist: num(0), somaNotas: num(0), amarelos: num(0), vermelhos: num(0) }),
});
const clube = obj({
  id: txt(), pais: um(...PAISES.map((p) => p.cod)), nome: txt(80), sigla: txt(5), cores: lista(cor, 2), rep: num(1, 99), moral: pct,
  estadio: obj({
    nome: txt(100), capacidade: num(100), assentos: num(0), gramado: nivel, aquecimento: bool, ingresso: num(0),
    posse: um('proprio', 'municipal', 'alugado'),
    obras: lista(obj({ id: num(), tipo: um('expansao', 'gramado', 'aquecimento', 'cadeiras', ...INSTALACOES.map((i) => `inst:${i}`)), rotulo: txt(), custo: num(0), total: num(1), restam: num(0), delta: num() })),
  }),
  inst: chaves(INSTALACOES, nivel), staff: chaves(CARGOS, obj({ nome: txt(80), nivel, salario: num(0) })),
  fin: obj({ saldo: num(), orcamento: num(0), tv: num(0), patrocinio: num(0), divida: num(0), status: um('Rico', 'Saudável', 'Estável', 'Apertado', 'Crise'), infracoesFpf: num(0), embargo: bool }),
  dir: obj({ paciencia: nivel, ambicao: nivel, confianca: pct, meta: num(1, 20) }),
  tab: tabela, forma: lista(um('V', 'E', 'D')), elenco: lista(txt()), saidas: lista(txt()),
});
const emCampo = obj({
  id: txt(), nome: txt(80), num: num(), pos: um(...POSICOES), at: atributos, encaixe: num(0, 1), energia: pct, nota: num(1, 10), gols: num(0), assist: num(0),
  amarelos: num(0), fora: um('', 'vermelho', 'lesao', 'substituido'), minutos: num(0), ax: num(0, 1), ay: num(0, 1), x: num(), y: num(),
});
const time = obj({
  clubeId: txt(), nome: txt(80), sigla: txt(5), cores: lista(cor, 2), tatica: obj(tatica), campo: lista(emCampo, 11), banco: lista(emCampo), sairam: lista(emCampo),
  trocas: num(0), janelas: num(0), ultimaJanela: num(), fator: num(0), nervos: num(0, 1), grito: opcional(obj({ tipo: txt(), efeito: num(), ate: num() })), proxGrito: num(),
  zonas: lista(num(0, 1), 9), riscoLesao: num(), finalizacoes: num(0), noAlvo: num(0), xg: num(0), escanteios: num(0), faltas: num(0), passes: num(0), passesCertos: num(0), posse: num(0),
});
const partida = obj({
  casa: txt(), fora: txt(), ladoUsuario: um(0, 1), rng: num(0), tick: num(0), fase: um('1T', 'INT', '2T', 'FIM'), fimTick: num(0), placar: lista(num(0), 2),
  times: lista(time, 2), posse: um(0, 1), dono: num(0, 10), ultimoPasse: txt(), bola: obj({ x: num(), y: num() }), gramado: num(), publico: num(0),
  lances: lista(obj({ min: num(0), tipo: txt(20), lado: um(-1, 0, 1), texto: txt() })), aguarda: txt(),
});
const resultado = { casa: txt(), fora: txt(), gm: num(0), gv: num(0) };
const estado = obj({
  versao: um(VERSAO_SCHEMA), seed: num(0, 0xffffffff), temporada: num(2000, 9999), rodada: num(1, 38), fase: um('semana', 'partida', 'fim', 'demitido'),
  usuario: txt(), tecnico: txt(60), proxId: num(1), clubes: mapa(clube), ligas: mapa(lista(txt(), CLUBES_POR_LIGA)), jogadores: mapa(jogador),
  plano: obj({ ...tatica, titulares: lista(txt(), 11), reservas: lista(txt()), treino: um(...FOCOS) }), partida: opcional(partida),
  grupos: chaves(GRUPOS, pct),
  promessas: lista(obj({ id: num(), tipo: um('titularidade', 'reforco', 'posicao', 'obra', 'vitorias'), texto: txt(), para: um('diretoria', 'jogador', ...GRUPOS), jogadorId: txt(), alvo: num(), progresso: num(), prazo: momento, status: um('ativa', 'cumprida', 'quebrada') })),
  conversas: lista(obj({ id: num(), origem: um('imprensa', 'jogador', 'grupo'), quem: txt(), pergunta: txt(), jogadorId: txt(), opcoes: lista(obj({ texto: txt(), reacao: txt(), efeitos })), expira: momento })),
  parcelas: lista(obj({ id: num(), de: txt(), para: txt(), jogador: txt(), valor: num(0), vence: momento })),
  revendas: lista(obj({ id: num(), jogadorId: txt(), jogador: txt(), detentor: txt(), beneficiario: txt(), pct })),
  emprestimos: lista(obj({ id: num(), jogadorId: txt(), dono: txt(), tomador: txt(), ate: num(), pctSalario: pct, veto: bool, opcaoCompra: num(0) })),
  ofertas: lista(obj({ id: num(), jogadorId: txt(), de: txt(), tipo: um('compra', 'emprestimo'), taxa: num(0), parcelas: num(1, 4), revendaPct: pct, pctSalario: pct, teto: num(0), expira: momento, rebatida: bool })),
  recusas: mapa(num(0)),
  mensagens: lista(obj({ id: num(), quando: momento, cat: txt(20), titulo: txt(), corpo: txt(2000), lida: bool })),
  caixa, saldos: lista(num()), ultimaRodada: lista(obj(resultado)),
  historico: lista(obj({ ...resultado, temporada: num(), rodada: num(1, 38), publico: num(0), xg: lista(num(0), 2) })),
  relatorios: lista(obj({
    temporada: num(), clubeId: txt(), divisao: um(1, 2, 3), posicao: num(1, 20), meta: num(1, 20), tab: tabela, campeoes: mapa(txt()),
    movimentos: lista(obj({ clubeId: txt(), de: num(1, 3), para: num(1, 3) })), destino: um('acesso', 'rebaixamento', 'permanência'),
    artilheiros: lista(obj({ nome: txt(), clubeId: txt(), gols: num(0) })), melhor: opcional(obj({ nome: txt(), nota: num() })), caixa,
    saldoFinal: num(), confianca: pct, cumpridas: num(0), quebradas: num(0),
  })),
});

/** Coerência entre as partes: ids órfãos quebrariam o jogo mais tarde. */
function referencias(s: EstadoJogo): string {
  const clubeOk = (id: string) => Object.hasOwn(s.clubes, id);
  if (!clubeOk(s.usuario)) return 'usuario: clube inexistente';
  const vistos: Record<string, true> = {};
  for (const p of PAISES) for (const d of [1, 2, 3]) {
    const l = s.ligas[`${p.cod}-${d}`];
    if (!l) return `ligas: falta ${p.cod}-${d}`;
    for (const id of l) {
      if (!clubeOk(id) || s.clubes[id].pais !== p.cod) return `ligas.${p.cod}-${d}: clube inválido ${id}`;
      if (vistos[id]) return `ligas: ${id} aparece duas vezes`;
      vistos[id] = true;
    }
  }
  if (Object.keys(s.ligas).length !== PAISES.length * 3 || Object.keys(s.clubes).length !== Object.keys(vistos).length) return 'ligas: quantidade incorreta de ligas ou clubes';
  for (const [id, c] of Object.entries(s.clubes)) {
    if (c.id !== id) return `clubes.${id}: id divergente`;
    for (const j of c.elenco) if (!Object.hasOwn(s.jogadores, j) || s.jogadores[j].clubeId !== id) return `clubes.${id}.elenco: jogador inválido ${j}`;
    if (new Set(c.elenco).size !== c.elenco.length) return `clubes.${id}.elenco: jogador repetido`;
  }
  if (!s.clubes[s.usuario].elenco.length) return 'usuario: clube sem elenco';
  for (const [id, j] of Object.entries(s.jogadores)) if (j.id !== id || !clubeOk(j.clubeId)) return `jogadores.${id}: referência inválida`;
  for (const p of s.parcelas) if (!clubeOk(p.de) || !clubeOk(p.para)) return 'parcelas: clube inexistente';
  for (const r of s.revendas) if (!clubeOk(r.detentor) || !clubeOk(r.beneficiario)) return 'revendas: clube inexistente';
  for (const e of s.emprestimos) if (!clubeOk(e.dono) || !clubeOk(e.tomador) || !Object.hasOwn(s.jogadores, e.jogadorId)) return 'emprestimos: referência inválida';
  for (const o of s.ofertas) if (!clubeOk(o.de) || !Object.hasOwn(s.jogadores, o.jogadorId)) return 'ofertas: referência inválida';
  for (const r of [...s.ultimaRodada, ...s.historico]) if (!clubeOk(r.casa) || !clubeOk(r.fora)) return 'resultados: clube inexistente';
  for (const r of s.relatorios) if ([r.clubeId, ...Object.values(r.campeoes), ...r.movimentos.map((m) => m.clubeId), ...r.artilheiros.map((a) => a.clubeId)].some((x) => !clubeOk(x))) return 'relatorios: clube inexistente';
  if ((s.fase === 'partida') !== (s.partida !== null)) return 'partida: não combina com a fase';
  if (s.partida && (!clubeOk(s.partida.casa) || !clubeOk(s.partida.fora))) return 'partida: clube inexistente';
  return '';
}

export type Migracao = (antigo: Record<string, unknown>) => Record<string, unknown>;
/** Chave = versão de origem. Ao mudar o schema: suba VERSAO_SCHEMA e acrescente `n: (s) => ({ ...s, versao: n + 1 })`. */
export const MIGRACOES: Record<number, Migracao> = {};

export function migrar(bruto: unknown, passos = MIGRACOES, alvo = VERSAO_SCHEMA): Record<string, unknown> {
  if (!eObj(bruto) || typeof bruto.versao !== 'number') throw new Error('O arquivo não é um save deste jogo.');
  let s = bruto;
  while (s.versao !== alvo) {
    const v = s.versao as number;
    if (v > alvo) throw new Error(`O save é de uma versão mais nova do jogo (v${v}).`);
    if (!passos[v]) throw new Error(`Não há migração a partir da versão ${v}.`);
    s = passos[v](s);
    if (s.versao !== v + 1) throw new Error(`Migração da versão ${v} falhou.`);
  }
  return s;
}
/** Migra, valida o schema e confere as referências. Lança erro com o motivo. */
export function carregar(bruto: unknown): EstadoJogo {
  const s = migrar(bruto);
  const erro = estado(s, 'save') || referencias(s as unknown as EstadoJogo);
  if (erro) throw new Error(`Save inválido: ${erro}.`);
  return s as unknown as EstadoJogo;
}
export const exportar = (s: EstadoJogo): string => JSON.stringify(s);
export function importar(texto: string): EstadoJogo {
  let bruto: unknown;
  try { bruto = JSON.parse(texto); } catch { throw new Error('O arquivo não contém JSON válido.'); }
  return carregar(bruto);
}
