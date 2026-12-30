import { CONTINENTES, PAISES, pais } from './paises';
import { limitar, rngDe, type Rng } from './rng';
import { LEXICO, nomeDeLugar, nomeDePessoa, nomePermitido, siglaDe } from './nomes';
import { arredondar, COMPOSICAO, criarJogador, dinheiroDe, elencoMedio, estatZero, overall } from './jogador';
import { receitaBase, atualizarStatus, orcamentoInicial } from './financas';
import { autoPlano } from './escalacao';
import {
  CARGOS, CATEGORIAS_CAIXA, CLUBES_POR_LIGA, INSTALACOES, VERSAO_SCHEMA,
  type CategoriaCaixa, type Cargo, type Clube, type EstadoJogo, type Instalacao, type Membro,
} from './tipos';

export const TEMPORADA_INICIAL = 2026;
const CORES = [
  '#c8102e', '#003da5', '#111111', '#ffffff', '#007a33', '#f5c400', '#6b1f2b', '#5bb5e8', '#f26a21', '#4b2a84',
  '#00857c', '#8a8d8f', '#1c2b4a', '#d9a441', '#b5e061', '#e58bb0',
];
export const tabelaZero = () => ({ j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, pts: 0 });
export const caixaZero = () => Object.fromEntries(CATEGORIAS_CAIXA.map((c) => [c, 0])) as Record<CategoriaCaixa, number>;

export const luminancia = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};

export const salarioStaff = (nivel: number, cod: string) => arredondar(1200 * Math.exp(nivel * 0.21) * dinheiroDe(cod));
export function criarMembro(rng: Rng, cod: string, nivel: number): Membro {
  const n = limitar(Math.round(nivel), 1, 20);
  const origem = rng.chance(0.8) ? cod : rng.escolher(PAISES).cod;
  return { nome: nomeDePessoa(rng, pais(origem).idioma), nivel: n, salario: salarioStaff(n, cod) };
}

function criarClube(seed: number, cod: string, indice: number, usados: Record<string, true>, lugares: Record<string, true>): Clube {
  const p = pais(cod);
  const id = `${cod}-${String(indice).padStart(3, '0')}`;
  const rng = rngDe(seed, 'clube', id);
  const div = Math.floor(indice / CLUBES_POR_LIGA);
  const posto = indice % CLUBES_POR_LIGA;
  const centro = 40 + 38 * p.coef - 14 * div;
  const rep = Math.round(limitar((centro + (9.5 - posto) * 1.7 + rng.normal(0, 1.5)) * CONTINENTES[p.cont].forca, 5, 97));

  const lex = LEXICO[p.idioma];
  let lugar: string;
  let nome: string;
  do {
    lugar = nomeDeLugar(rng, p.idioma);
    nome = rng.escolher(lex.clube).replace('#', lugar);
  } while (usados[nome] || lugares[lugar] || !nomePermitido(nome));
  usados[nome] = true;
  lugares[lugar] = true;

  const c1 = rng.escolher(CORES);
  const c2 = rng.escolher(CORES.filter((c) => Math.abs(luminancia(c) - luminancia(c1)) > 0.3));
  const capacidade = Math.round((2600 * Math.exp(rep * 0.034) * rng.real(0.85, 1.2)) / 100) * 100;
  const nivel = (d = 2) => Math.round(limitar(rep / 5.2 + rng.normal(0, d), 1, 20));
  const inst = Object.fromEntries(INSTALACOES.map((k) => [k, nivel()])) as Record<Instalacao, number>;
  const staff = Object.fromEntries(CARGOS.map((k) => [k, criarMembro(rng, cod, nivel())])) as Record<Cargo, Membro>;
  const receita = receitaBase(rep, cod);
  const clube: Clube = {
    id, pais: cod, nome, sigla: siglaDe(lugar), cores: [c1, c2], rep, moral: rng.int(55, 70),
    estadio: {
      nome: lex.estadio.replace('#', lugar), capacidade,
      assentos: Math.round((capacidade * limitar(0.45 + rep / 170, 0.45, 1)) / 100) * 100,
      gramado: nivel(), aquecimento: p.cont === 'EUR' && rng.chance(rep / 90), ingresso: ingressoJusto(rep, cod),
      posse: rng.chance(0.55) ? 'proprio' : rng.chance(0.6) ? 'municipal' : 'alugado', obras: [],
    },
    inst, staff,
    fin: {
      saldo: arredondar(receita * rng.real(0.1, 0.3)), orcamento: 0, tv: arredondar(receita * 0.45), patrocinio: arredondar(receita * 0.33),
      divida: arredondar(receita * rng.real(0, 0.5)), status: 'Estável', infracoesFpf: 0, embargo: false,
    },
    dir: { paciencia: rng.int(6, 18), ambicao: rng.int(6, 18), confianca: 60, meta: Math.min(18, posto + 2) },
    tab: tabelaZero(), forma: [], elenco: [], saidas: [],
  };
  clube.fin.orcamento = orcamentoInicial(clube);
  return clube;
}
export const ingressoJusto = (rep: number, cod: string) => Math.max(2, Math.round((5 + rep * 0.55) * Math.sqrt(dinheiroDe(cod))));

/** Gera o elenco completo de um clube do país do usuário. */
export function povoar(s: EstadoJogo, c: Clube) {
  const rng = rngDe(s.seed, 'elenco', c.id);
  COMPOSICAO.forEach((pos, i) => {
    const idade = i >= 22 ? rng.int(17, 20) : rng.int(19, 33);
    const base = elencoMedio(c.rep) + (i < 11 ? 2.5 : i < 22 ? -2.5 : -7) + rng.normal(0, 2.2) + (idade < 22 ? -2 : 0);
    const j = criarJogador(rng, { id: `${c.id}:${i}`, clubeId: c.id, paisCod: c.pais, pos, idade, ovr: Math.round(base), temporada: s.temporada });
    s.jogadores[j.id] = j;
    c.elenco.push(j.id);
  });
}

/** Só clubes e ligas, para a tela de escolha (sem elencos). */
export function gerarClubes(seed: number): Pick<EstadoJogo, 'clubes' | 'ligas'> {
  const clubes: Record<string, Clube> = {};
  const ligas: Record<string, string[]> = {};
  const usados: Record<string, true> = {};
  for (const p of PAISES) {
    const lugares: Record<string, true> = {};
    for (let i = 0; i < 3 * CLUBES_POR_LIGA; i++) {
      const c = criarClube(seed, p.cod, i, usados, lugares);
      clubes[c.id] = c;
      (ligas[`${p.cod}-${Math.floor(i / CLUBES_POR_LIGA) + 1}`] ??= []).push(c.id);
    }
  }
  return { clubes, ligas };
}

export function novoJogo(seed: number, usuario: string, tecnico: string): EstadoJogo {
  const { clubes, ligas } = gerarClubes(seed);
  const s: EstadoJogo = {
    versao: VERSAO_SCHEMA, seed, temporada: TEMPORADA_INICIAL, rodada: 1, fase: 'semana', usuario,
    tecnico: tecnico.trim().slice(0, 40) || 'Técnico', proxId: 1, clubes, ligas, jogadores: {},
    plano: { formacao: '4-3-3', mentalidade: 0, pressao: 2, ritmo: 2, titulares: [], reservas: [], treino: 'equilibrado' },
    partida: null, grupos: { lideres: 65, veteranos: 65, estrangeiros: 65, jovens: 65 },
    promessas: [], conversas: [], parcelas: [], revendas: [], emprestimos: [], ofertas: [], recusas: {},
    mensagens: [], caixa: caixaZero(), saldos: [], ultimaRodada: [], historico: [], relatorios: [],
  };
  const cod = clubes[usuario].pais;
  for (const c of Object.values(clubes)) {
    if (c.pais === cod) {
      povoar(s, c);
      calibrarFolha(s, c);
    }
    atualizarStatus(s, c);
  }
  s.saldos.push(clubes[usuario].fin.saldo);
  autoPlano(s);
  return s;
}

/** Ajusta os salários iniciais para a folha custar ~50% da receita. */
function calibrarFolha(s: EstadoJogo, c: Clube) {
  const js = c.elenco.map((id) => s.jogadores[id]);
  const alvo = (receitaBase(c.rep, c.pais) * 0.5) / 12;
  const pesos = js.map((j) => Math.exp(overall(j) * 0.1));
  const total = pesos.reduce((a, b) => a + b, 0);
  js.forEach((j, i) => { j.salario = arredondar((alvo * pesos[i]) / total); j.est = estatZero(); });
}
