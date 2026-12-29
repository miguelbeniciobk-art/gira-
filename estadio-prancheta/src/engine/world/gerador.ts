import { fluxo } from '../core/rng';
import { VERSAO_MOTOR, type Campanha, type Clube, type Estado, type Formacao, type IdentidadeClube, type Perfil } from '../core/tipos';
import { limitar, redondo } from '../core/util';
import { gerarComissao, gerarInstalacoes, nivelPorForca } from '../clubs/comissao';
import { gerarEstadio } from '../clubs/estadio';
import { receitaEstrutural } from '../economy/receita';
import { ANO_INICIAL } from '../players/externos';
import { gerarElencoInicial, gerarNewgen } from '../players/gerador';
import { LISTA_FORMACOES, taticaPadrao } from '../tactics/formacoes';
import { gerarNomeClube, gerarNomeEstadio, gerarNomePessoa } from './nomes';
import { CLUBES_POR_LIGA, CLUBES_POR_PAIS, DIVISOES, PAISES } from './paises';

export const PERFIS: Perfil[] = ['conservador', 'desenvolvedor', 'agressivo', 'formador', 'competitivo', 'reconstrutor'];
const CORES = ['#c8102e', '#0b3d91', '#006b3f', '#f2b705', '#111318', '#f4f4f0', '#6a1b9a', '#e85d04', '#0091ad', '#7b1e3b', '#1b5e20', '#5c4033', '#ff5d8f', '#2ec4b6', '#8d99ae', '#003049'];
export const campanhaVazia = (): Campanha => ({ v: 0, e: 0, d: 0, gp: 0, gc: 0, ca: 0, cv: 0, les: 0, forma: '' });

export function gerarIdentidades(seed: number): IdentidadeClube[] {
  const usados = new Set<string>();
  const r: IdentidadeClube[] = [];
  for (const pais of PAISES) {
    for (let d = 0; d < DIVISOES; d++) {
      const ordem = fluxo(seed, 0, d, 'ordem', pais.id).embaralhar(Array.from({ length: CLUBES_POR_LIGA }, (_, i) => i));
      for (let i = 0; i < CLUBES_POR_LIGA; i++) {
        const id = pais.id * CLUBES_POR_PAIS + d * CLUBES_POR_LIGA + i;
        const rng = fluxo(seed, 0, 0, 'clube', id);
        const n = gerarNomeClube(rng, pais.cultura, usados);
        const [c1, c2, c3] = rng.embaralhar(CORES) as [string, string, string];
        const degrau = (1 - (2 * ordem[i]!) / (CLUBES_POR_LIGA - 1)) * 4.6;
        r.push({
          id, pais: pais.id, ...n, cor1: c1, cor2: c2, cor3: c3, escudo: { forma: rng.int(0, 5), padrao: rng.int(0, 7), simbolo: rng.int(0, 11) }, camisa: rng.int(0, 5),
          fundacao: rng.int(1886, 1975), perfil: rng.pick(PERFIS), estadioNome: gerarNomeEstadio(rng, n.cidade, pais.cultura),
          forcaBase: Math.round(limitar(pais.forcaMedia - d * 7.5 + degrau + rng.gauss(0, 1.1), 36, 86) * 10) / 10,
        });
      }
    }
  }
  return r;
}

export function criarClube(seed: number, temporada: number, id: IdentidadeClube, forca: number, posEsperada: number): Clube {
  const rng = fluxo(seed, temporada, 0, 'gestao', id.id);
  const pais = PAISES[id.pais]!;
  const receita = redondo(receitaEstrutural(forca, pais.multFinanceiro));
  const caixa = { conservador: 0.4, desenvolvedor: 0.28, agressivo: 0.2, formador: 0.3, competitivo: 0.3, reconstrutor: 0.12 }[id.perfil];
  const saldo = redondo(receita * caixa * rng.range(0.7, 1.3));
  const t = gerarNomePessoa(rng, pais.cultura);
  const f = rng.pick(LISTA_FORMACOES) as Formacao;
  return {
    id: id.id, treinador: { nome: `${t.nome} ${t.sobrenome}`, nivel: Math.round(limitar(nivelPorForca(forca) + rng.gauss(0, 2), 1, 20)), desde: temporada * 38 },
    tatica: { ...taticaPadrao(f), bloco: rng.pick(['alta', 'medio', 'medio', 'baixo'] as const), estilo: rng.pick(['equilibrado', 'posse', 'contra', 'direto'] as const), foco: rng.pick(['misto', 'laterais', 'centro'] as const), linha: rng.pick(['normal', 'normal', 'alta', 'baixa'] as const) },
    fin: { saldo, divida: id.perfil === 'agressivo' || id.perfil === 'reconstrutor' ? redondo(receita * rng.range(0.05, 0.25)) : 0, orcamento: redondo(saldo * 0.55), saldoInicial: saldo, categorias: {}, livro: [], fluxo: [saldo], balancos: [], receitaBase: receita, infracoes: 0, bloqueado: false, ultimaFiscalizacao: null },
    estadio: gerarEstadio(rng, id.estadioNome, forca, receita), instalacoes: gerarInstalacoes(rng, forca), comissao: gerarComissao(rng, forca, id.pais), obra: null,
    torcida: { tamanho: redondo(6000 * Math.exp((forca - 45) * 0.13) * rng.range(0.7, 1.5)), humor: 60 },
    diretoria: { paciencia: rng.int(35, 80), ambicao: rng.int(35, 90), confianca: 60, meta: posEsperada, metaFinanceira: 0 },
    grupos: { lideres: 65, veteranos: 65, estrangeiros: 65, jovens: 65 }, historico: [], foco: 'geral',
  };
}

export interface OpcoesNovoJogo { seed: number; clube: number; treinador: string }
/** Cria o universo completo. Só o país do clube escolhido recebe atletas persistentes. */
export function criarMundo({ seed, clube, treinador }: OpcoesNovoJogo): Estado {
  const identidades = gerarIdentidades(seed);
  const pais = identidades[clube]?.pais;
  if (pais === undefined) throw new Error('Clube inexistente');
  const temporada = ANO_INICIAL;
  const ligas: number[][] = [];
  for (let l = 0; l < PAISES.length * DIVISOES; l++) ligas.push(Array.from({ length: CLUBES_POR_LIGA }, (_, i) => l * CLUBES_POR_LIGA + i));
  const forca = identidades.map((i) => i.forcaBase);
  const e: Estado = {
    versaoMotor: VERSAO_MOTOR, seed, temporada, rodada: 1, fase: 'rodada', pais,
    usuario: { nome: treinador, clube, reputacao: 40, pressao: 20, historico: [], ofertas: [] },
    identidades, forca, reputacao: forca.slice(), ligas, campanhas: identidades.map(campanhaVazia), clubes: {}, jogadores: {}, elencos: {}, livres: [], externosPersistidos: {},
    parcelas: [], propostas: [], negociacoes: {}, promessas: [], mensagens: [], coletiva: null, partida: null, ultimaPartida: null, resultados: [], campeoes: [], noticias: [], artilharia: [], proximoId: 1,
  };
  const usados = new Set<string>();
  for (let d = 0; d < DIVISOES; d++) {
    const liga = ligas[pais * DIVISOES + d]!;
    const ordem = liga.slice().sort((a, b) => forca[b]! - forca[a]! || a - b);
    for (const id of liga) {
      e.clubes[id] = criarClube(seed, temporada, identidades[id]!, forca[id]!, ordem.indexOf(id) + 1);
      const elenco = gerarElencoInicial(seed, temporada, id, pais, forca[id]!, usados);
      const rng = fluxo(seed, temporada, 0, 'base-inicial', id);
      const nv = (e.clubes[id]!.instalacoes.base + e.clubes[id]!.instalacoes.recrutamento) / 2;
      for (let k = 0; k < 5; k++) elenco.push(gerarNewgen(rng, `n${id}-0-${k}`, id, pais, forca[id]!, nv, temporada, usados));
      for (const j of elenco) e.jogadores[j.id] = j;
      e.elencos[id] = elenco.map((j) => j.id);
    }
  }
  return e;
}
