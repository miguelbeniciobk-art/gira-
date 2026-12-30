/** Todo o estado é JSON puro: nada de Map, Set, Date, classes ou funções. */

export const VERSAO_SCHEMA = 1;
export const RODADAS = 38;
export const CLUBES_POR_LIGA = 20;
export const VAGAS_ACESSO = 4;

export type Continente = 'AMS' | 'EUR';
export type Divisao = 1 | 2 | 3;
export type Tier = 'Gigante' | 'Top' | 'Médio' | 'Modesto' | 'Fraco';

export const POSICOES = ['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'CA'] as const;
export type Posicao = (typeof POSICOES)[number];
export const ATRIBUTOS = ['fin', 'pas', 'dri', 'def', 'fis', 'vel', 'gol'] as const;
export type Atributo = (typeof ATRIBUTOS)[number];
/** Escala 1–20. */
export type Atributos = Record<Atributo, number>;

export const CARGOS = ['auxiliar', 'preparador', 'goleiros', 'analista', 'olheiro', 'medico', 'fisio', 'base'] as const;
export type Cargo = (typeof CARGOS)[number];
export const INSTALACOES = ['ct', 'base', 'treinoBase', 'recrutamento', 'dados', 'corporativo', 'medico'] as const;
export type Instalacao = (typeof INSTALACOES)[number];
export const GRUPOS = ['lideres', 'veteranos', 'estrangeiros', 'jovens'] as const;
export type Grupo = (typeof GRUPOS)[number];

export interface Momento { temporada: number; rodada: number }

export interface EstatJogador {
  jogos: number; gols: number; assist: number; somaNotas: number; amarelos: number; vermelhos: number;
}

export interface Jogador {
  id: string; nome: string; idade: number;
  /** Código do país de origem. */
  nac: string;
  pos: Posicao; at: Atributos;
  /** Teto de overall (1–99). */
  potencial: number;
  clubeId: string; salario: number;
  /** Temporada em que o contrato termina (inclusive). */
  contratoAte: number;
  moral: number; condicao: number; lesao: number; suspensao: number;
  formadoEm: string;
  listado: 'nao' | 'venda' | 'emprestimo';
  est: EstatJogador;
}

export type TipoObra = 'expansao' | 'gramado' | 'aquecimento' | 'cadeiras' | `inst:${Instalacao}`;
export interface Obra { id: number; tipo: TipoObra; rotulo: string; custo: number; total: number; restam: number; delta: number }

export interface Estadio {
  nome: string; capacidade: number;
  /** Lugares sentados (≤ capacidade). */
  assentos: number;
  gramado: number; aquecimento: boolean; ingresso: number;
  posse: 'proprio' | 'municipal' | 'alugado';
  /** Só a primeira obra da fila avança. */
  obras: Obra[];
}

export interface Membro { nome: string; nivel: number; salario: number }

export type StatusFinanceiro = 'Rico' | 'Saudável' | 'Estável' | 'Apertado' | 'Crise';
export interface Financas {
  saldo: number; orcamento: number;
  /** Valores por temporada. */
  tv: number; patrocinio: number;
  divida: number; status: StatusFinanceiro; infracoesFpf: number; embargo: boolean;
}
export interface Diretoria { paciencia: number; ambicao: number; confianca: number; meta: number }
export interface Tabela { j: number; v: number; e: number; d: number; gp: number; gc: number; pts: number }

export interface Clube {
  id: string; pais: string; nome: string; sigla: string; cores: [string, string];
  /** Reputação 1–99: base de força, receita e atração. */
  rep: number;
  moral: number;
  estadio: Estadio;
  inst: Record<Instalacao, number>;
  staff: Record<Cargo, Membro>;
  fin: Financas; dir: Diretoria; tab: Tabela;
  /** Últimos cinco resultados, mais recente no fim. */
  forma: ('V' | 'E' | 'D')[];
  /** Ids: preenchido só nos clubes do país do usuário (LOD 1/2). */
  elenco: string[];
  /** Jogadores virtuais (LOD 3) que já deixaram o clube. */
  saidas: string[];
}

export const FORMACOES = ['4-3-3', '4-4-2', '4-2-3-1', '3-5-2', '5-3-2'] as const;
export type Formacao = (typeof FORMACOES)[number];
export interface Tatica {
  formacao: Formacao;
  /** -2 (retranca) a +2 (tudo ao ataque). */
  mentalidade: number;
  /** 1–3 */
  pressao: number;
  /** 1–3 */
  ritmo: number;
}
export const FOCOS = ['equilibrado', 'fisico', 'tecnico', 'tatico', 'descanso'] as const;
export type FocoTreino = (typeof FOCOS)[number];
export interface Plano extends Tatica {
  /** 11 ids na ordem dos slots da formação ('' = vazio). */
  titulares: string[];
  reservas: string[];
  treino: FocoTreino;
}

/* ---------- Partida LOD 1 ---------- */
export interface EmCampo {
  id: string; nome: string; num: number; pos: Posicao; at: Atributos;
  /** Encaixe na posição do slot (0–1). */
  encaixe: number;
  energia: number; nota: number; gols: number; assist: number; amarelos: number;
  fora: '' | 'vermelho' | 'lesao' | 'substituido';
  minutos: number;
  /** Âncora tática (sentido de ataque próprio). */
  ax: number; ay: number;
  /** Posição absoluta em campo (0–1). */
  x: number; y: number;
}
export const GRITOS = ['incentivar', 'cobrar', 'acalmar', 'concentrar'] as const;
export type Grito = (typeof GRITOS)[number];
export interface TimeEmCampo {
  clubeId: string; nome: string; sigla: string; cores: [string, string];
  tatica: Tatica;
  campo: EmCampo[]; banco: EmCampo[]; sairam: EmCampo[];
  trocas: number; janelas: number; ultimaJanela: number;
  /** Multiplicador fixo: mando, moral e análise de dados. */
  fator: number;
  /** 0–1: nervosismo alto aumenta faltas e cartões. */
  nervos: number;
  grito: { tipo: Grito; efeito: number; ate: number } | null;
  proxGrito: number;
  /** Fadiga coletiva nas 9 zonas (3 faixas × 3 corredores), 0–1. */
  zonas: number[];
  riscoLesao: number;
  finalizacoes: number; noAlvo: number; xg: number; escanteios: number; faltas: number;
  passes: number; passesCertos: number; posse: number;
}
export type TipoLance = 'gol' | 'chance' | 'defesa' | 'cartao' | 'vermelho' | 'lesao' | 'troca' | 'grito' | 'info';
export interface Lance { min: number; tipo: TipoLance; lado: 0 | 1 | -1; texto: string }
export interface Partida {
  casa: string; fora: string; ladoUsuario: 0 | 1;
  rng: number; tick: number;
  fase: '1T' | 'INT' | '2T' | 'FIM';
  fimTick: number;
  placar: [number, number];
  times: [TimeEmCampo, TimeEmCampo];
  posse: 0 | 1;
  /** Índice do portador em times[posse].campo. */
  dono: number;
  ultimoPasse: string;
  bola: { x: number; y: number };
  gramado: number; publico: number;
  lances: Lance[];
  /** Id do lesionado do usuário aguardando decisão. */
  aguarda: string;
}

/* ---------- Mercado ---------- */
export interface Parcela { id: number; de: string; para: string; jogador: string; valor: number; vence: Momento }
export interface ClausulaRevenda {
  id: number; jogadorId: string; jogador: string;
  /** Clube que pagará quando revender. */
  detentor: string;
  beneficiario: string; pct: number;
}
export interface Emprestimo {
  id: number; jogadorId: string; dono: string; tomador: string; ate: number;
  /** % do salário pago pelo tomador. */
  pctSalario: number;
  /** Proíbe o jogador de enfrentar o clube dono. */
  veto: boolean;
  opcaoCompra: number;
}
export interface Oferta {
  id: number; jogadorId: string; de: string; tipo: 'compra' | 'emprestimo';
  taxa: number; parcelas: number; revendaPct: number; pctSalario: number;
  /** Máximo que o comprador aceita pagar. */
  teto: number;
  expira: Momento; rebatida: boolean;
}
export interface Proposta {
  jogadorId: string; tipo: 'compra' | 'emprestimo';
  taxa: number; parcelas: number; revendaPct: number;
  salario: number; anos: number;
  pctSalario: number; opcaoCompra: number; veto: boolean;
}

/* ---------- Bastidores ---------- */
export type TipoPromessa = 'titularidade' | 'reforco' | 'posicao' | 'obra' | 'vitorias';
export type Destinatario = 'diretoria' | Grupo | 'jogador';
export interface Promessa {
  id: number; tipo: TipoPromessa; texto: string; para: Destinatario; jogadorId: string;
  /** Meta numérica: jogos, posição máxima, vitórias... */
  alvo: number; progresso: number;
  prazo: Momento;
  status: 'ativa' | 'cumprida' | 'quebrada';
}
export interface Efeitos {
  confianca?: number; moral?: number; orcamento?: number; jogador?: number;
  grupos?: Partial<Record<Grupo, number>>;
  promessa?: { tipo: TipoPromessa; alvo: number; rodadas: number; para: Destinatario };
}
export interface OpcaoResposta { texto: string; reacao: string; efeitos: Efeitos }
export interface Conversa {
  id: number; origem: 'imprensa' | 'jogador' | 'grupo'; quem: string; pergunta: string;
  jogadorId: string; opcoes: OpcaoResposta[]; expira: Momento;
}
export type CategoriaMsg = 'diretoria' | 'mercado' | 'medico' | 'imprensa' | 'financas' | 'base' | 'obras' | 'liga';
export interface Mensagem { id: number; quando: Momento; cat: CategoriaMsg; titulo: string; corpo: string; lida: boolean }

export const CATEGORIAS_CAIXA = [
  'bilheteria', 'tv', 'patrocinio', 'vendas', 'premios',
  'folha', 'comissao', 'operacao', 'juros', 'compras', 'obras', 'multas',
] as const;
export type CategoriaCaixa = (typeof CATEGORIAS_CAIXA)[number];

export interface Resultado { casa: string; fora: string; gm: number; gv: number }
export interface JogoUsuario extends Resultado { temporada: number; rodada: number; publico: number; xg: [number, number] }

export interface RelatorioTemporada {
  temporada: number; clubeId: string; divisao: Divisao; posicao: number; meta: number; tab: Tabela;
  campeoes: Record<string, string>;
  /** Movimentos do país do usuário. */
  movimentos: { clubeId: string; de: number; para: number }[];
  destino: 'acesso' | 'rebaixamento' | 'permanência';
  artilheiros: { nome: string; clubeId: string; gols: number }[];
  melhor: { nome: string; nota: number } | null;
  caixa: Record<CategoriaCaixa, number>;
  saldoFinal: number; confianca: number; cumpridas: number; quebradas: number;
}

export interface EstadoJogo {
  versao: number; seed: number; temporada: number;
  /** Próxima rodada a disputar (1–38). Após a 38ª, a fase vira 'fim'. */
  rodada: number;
  fase: 'semana' | 'partida' | 'fim' | 'demitido';
  usuario: string; tecnico: string; proxId: number;
  clubes: Record<string, Clube>;
  /** "BRA-1" -> ids dos 20 clubes. */
  ligas: Record<string, string[]>;
  jogadores: Record<string, Jogador>;
  plano: Plano;
  partida: Partida | null;
  grupos: Record<Grupo, number>;
  promessas: Promessa[]; conversas: Conversa[];
  parcelas: Parcela[]; revendas: ClausulaRevenda[]; emprestimos: Emprestimo[]; ofertas: Oferta[];
  /** Recusas por jogador na janela atual. */
  recusas: Record<string, number>;
  mensagens: Mensagem[];
  caixa: Record<CategoriaCaixa, number>;
  saldos: number[];
  ultimaRodada: Resultado[];
  historico: JogoUsuario[];
  relatorios: RelatorioTemporada[];
}

export interface Aviso { tipo: 'ok' | 'erro' | 'info'; texto: string }
