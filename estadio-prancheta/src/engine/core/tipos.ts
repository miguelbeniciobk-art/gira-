/** Tipos do estado. Tudo aqui é JSON puro: sem funções, classes, Map, Set ou referências circulares. */
export const VERSAO_MOTOR = '1.0.0';
export const RODADAS = 38;

export const POSICOES = ['GOL', 'LD', 'LE', 'ZAG', 'VOL', 'MC', 'MD', 'ME', 'MEI', 'PD', 'PE', 'ATA'] as const;
export type Posicao = (typeof POSICOES)[number];

/** Índices do vetor de atributos (0–99). Vetor em vez de objeto para reduzir save e custo de cópia. */
export const A = {
  passe: 0, finalizacao: 1, drible: 2, cruzamento: 3, controle: 4, marcacao: 5, desarme: 6, cabeceio: 7, tecnica: 8, goleiro: 9,
  velocidade: 10, aceleracao: 11, resistencia: 12, forca: 13, agilidade: 14, impulsao: 15,
  visao: 16, decisao: 17, posicionamento: 18, concentracao: 19, equipe: 20, lideranca: 21, compostura: 22,
} as const;
export type Atributo = keyof typeof A;
export const N_ATR = 23;
export const ROTULO_ATR: Record<Atributo, string> = {
  passe: 'Passe', finalizacao: 'Finalização', drible: 'Drible', cruzamento: 'Cruzamento', controle: 'Controle de bola', marcacao: 'Marcação', desarme: 'Desarme', cabeceio: 'Cabeceio', tecnica: 'Técnica', goleiro: 'Goleiro',
  velocidade: 'Velocidade', aceleracao: 'Aceleração', resistencia: 'Resistência', forca: 'Força', agilidade: 'Agilidade', impulsao: 'Impulsão',
  visao: 'Visão de jogo', decisao: 'Decisão', posicionamento: 'Posicionamento', concentracao: 'Concentração', equipe: 'Trabalho em equipe', lideranca: 'Liderança', compostura: 'Compostura',
};

export type Perfil = 'conservador' | 'desenvolvedor' | 'agressivo' | 'formador' | 'competitivo' | 'reconstrutor';
export type Personalidade = 'profissional' | 'ambicioso' | 'leal' | 'temperamental' | 'acomodado' | 'lider' | 'tranquilo';
export type Especialidade = 'cobrador' | 'velocista' | 'cabeceador' | 'finalizador' | 'maestro' | 'muralha' | 'driblador' | 'motor' | 'paredao';

export interface Escudo { forma: number; padrao: number; simbolo: number }
export interface IdentidadeClube {
  id: number; pais: number; nome: string; curto: string; sigla: string; cidade: string; cor1: string; cor2: string; cor3: string;
  escudo: Escudo; camisa: number; fundacao: number; perfil: Perfil; estadioNome: string;
  /** Força na criação do mundo; imutável. */ forcaBase: number;
}

export interface Emprestimo { dono: number; salarioPct: number; ateTemporada: number; ateRodada: number; opcaoCompra: number; veto: boolean }
export interface Revenda { clube: number; pct: number }
export interface EstTemporada { j: number; tit: number; min: number; g: number; a: number; ca: number; cv: number; somaNota: number; melhor: number }
export interface LinhaCarreira { t: number; clube: number; j: number; g: number; a: number; nota: number }
export interface Lesao { nome: string; rodadas: number }
export interface Jogador {
  id: string; nome: string; sobrenome: string; nac: number; idade: number; altura: number; peso: number; pe: 'D' | 'E' | 'A';
  pos: Posicao; pos2: Posicao[]; atr: number[]; ovr: number; pot: number;
  moral: number; condicao: number; fadiga: number; lesao: Lesao | null; suspensao: number; amarelos: number;
  salario: number; valor: number; contratoAte: number; clube: number; base: boolean;
  emprestimo: Emprestimo | null; revenda: Revenda[]; listado: boolean;
  est: EstTemporada; carreira: LinhaCarreira[]; premios: string[]; especialidades: Especialidade[]; personalidade: Personalidade;
  /** Últimas 5 rodadas: 1 = jogou, 0 = ficou fora. */ recentes: number[]; insatisfeitoDesde: number;
}

export type Formacao = '4-4-2' | '4-3-3' | '4-2-3-1' | '3-5-2' | '3-4-3' | '5-3-2' | '4-1-4-1' | '4-3-1-2';
export interface InstrucaoInd { avanco: -1 | 0 | 1; chute: -1 | 0 | 1; drible: -1 | 0 | 1; entrada: -1 | 0 | 1 }
export interface Ponto { x: number; y: number }
export interface Tatica {
  formacao: Formacao;
  bloco: 'alta' | 'medio' | 'baixo'; estilo: 'equilibrado' | 'posse' | 'contra' | 'direto'; construcaoCurta: boolean;
  foco: 'misto' | 'laterais' | 'centro'; linha: 'alta' | 'normal' | 'baixa';
  /** Coordenadas 0–1 por vaga; x = profundidade (0 gol próprio), y = lateral. */ pontos: Ponto[];
  titulares: (string | null)[]; banco: string[];
  capitao: string | null; faltas: string | null; penaltis: string | null; escanteios: string | null;
  individuais: Record<string, InstrucaoInd>;
}

export const CATEGORIAS = ['bilheteria', 'patrocinio', 'tv', 'premiacao', 'venda', 'comercial', 'emprestimoBancario', 'aporte',
  'salarios', 'comissao', 'manutencao', 'transferencia', 'parcela', 'juros', 'obras', 'medico', 'rescisao', 'amortizacao', 'multa'] as const;
export type Categoria = (typeof CATEGORIAS)[number];
export interface Lancamento { t: number; r: number; valor: number; cat: Categoria; desc: string }
export interface Balanco { t: number; saldoInicial: number; saldoFinal: number; receitas: number; despesas: number; categorias: Partial<Record<Categoria, number>> }
export type StatusFinanceiro = 'rico' | 'saudavel' | 'estavel' | 'apertado' | 'crise';
export interface Financas {
  saldo: number; divida: number; orcamento: number; saldoInicial: number;
  categorias: Partial<Record<Categoria, number>>; livro: Lancamento[]; fluxo: number[]; balancos: Balanco[];
  /** Receita estrutural anual, recalculada na virada. */ receitaBase: number;
  infracoes: number; bloqueado: boolean; ultimaFiscalizacao: { t: number; r: number; ok: boolean; motivo: string } | null;
}
export interface Parcela { id: number; devedor: number; credor: number; valor: number; t: number; r: number; desc: string }

export type Propriedade = 'proprio' | 'municipal' | 'alugado';
export interface Estadio {
  nome: string; capacidade: number; capacidadeRef: number; assentos: number; gramado: number; aquecimento: boolean; propriedade: Propriedade;
  preco: number; precoRef: number; conservacao: number; modernizacao: number; iluminacao: number; cobertura: number; ultimoPublico: number;
}
export const INSTALACOES = ['ct', 'base', 'treinoBase', 'recrutamento', 'dados', 'corporativo', 'medico'] as const;
export type Instalacao = (typeof INSTALACOES)[number];
export type TipoObra = 'expansao' | 'reforma' | 'modernizacao' | 'iluminacao' | 'gramado' | 'aquecimento' | 'cobertura' | 'instalacao';
export interface Obra { tipo: TipoObra; instalacao?: Instalacao; lugares?: number; custo: number; total: number; restante: number }

export const CARGOS = ['auxiliar', 'preparador', 'goleiros', 'analista', 'olheiro', 'medico', 'fisio', 'coordenador'] as const;
export type Cargo = (typeof CARGOS)[number];
export interface Profissional { nome: string; nivel: number; salario: number; especialidade: string }

export const GRUPOS = ['lideres', 'veteranos', 'estrangeiros', 'jovens'] as const;
export type Grupo = (typeof GRUPOS)[number];
export interface Diretoria { paciencia: number; ambicao: number; confianca: number; meta: number; metaFinanceira: number }
export interface Treinador { nome: string; nivel: number; desde: number }
export interface HistoricoClube { t: number; divisao: number; pos: number; pts: number }

export interface Clube {
  id: number; treinador: Treinador; tatica: Tatica; fin: Financas; estadio: Estadio; instalacoes: Record<Instalacao, number>;
  comissao: Record<Cargo, Profissional | null>; obra: Obra | null; torcida: { tamanho: number; humor: number };
  diretoria: Diretoria; grupos: Record<Grupo, number>; historico: HistoricoClube[]; foco: FocoTreino;
}
export type FocoTreino = 'geral' | 'tecnico' | 'fisico' | 'mental' | 'descanso';

/** Campanha compacta por clube, base das classificações das 108 ligas. */
export interface Campanha { v: number; e: number; d: number; gp: number; gc: number; ca: number; cv: number; les: number; forma: string }

export interface Placar { casa: number; fora: number; gc: number; gf: number; publico: number }
export interface EstTime { posse: number; fin: number; gol: number; xg: number; passes: number; certos: number; des: number; faltas: number; ca: number; cv: number; esc: number; imp: number }
export interface AtuacaoJogador { id: string; clube: number; titular: boolean; min: number; g: number; a: number; ca: number; cv: number; nota: number; lesao: Lesao | null; energia: number }
export interface ResultadoPartida { casa: number; fora: number; gc: number; gf: number; atuacoes: AtuacaoJogador[]; est: [EstTime, EstTime]; gols: { min: number; clube: number; id: string; assist: string | null }[] }

export type TipoEvento = 'gol' | 'chance' | 'defesa' | 'cartao' | 'vermelho' | 'lesao' | 'sub' | 'info' | 'penalti' | 'trave' | 'impedimento' | 'escanteio' | 'grito';
export interface EventoPartida { min: number; tipo: TipoEvento; time: 0 | 1; texto: string; id?: string }
export type Grito = 'incentivar' | 'cobrar' | 'acalmar' | 'concentrar';
export interface EstAtleta { pas: number; cer: number; fin: number; g: number; a: number; des: number; fal: number; def: number; dri: number; per: number }
export interface Atleta {
  id: string; nome: string; time: 0 | 1; pos: Posicao; atr: number[]; fator: number; x: number; y: number; bx: number; by: number;
  energia: number; amarelo: boolean; fora: boolean; expulso: boolean; mancando: boolean; ind: InstrucaoInd; esp: Especialidade[];
  est: EstAtleta; entrou: number; saiu: number; nota: number; lesao: Lesao | null; titular: boolean; moral: number;
}
export type TipoReinicio = 'saida' | 'lateral' | 'tiroMeta' | 'escanteio' | 'falta' | 'penalti';
export interface Reinicio { tipo: TipoReinicio; time: 0 | 1; x: number; y: number; espera: number; cobrador: number }
export interface Voo { x0: number; y0: number; x1: number; y1: number; t: number; dur: number; alto: boolean; de: number; alvo: number; tipo: 'passe' | 'cruzamento' | 'chute' | 'solta'; impedido: boolean; desfecho?: 'gol' | 'defesa' | 'rebote' | 'fora' | 'trave' | 'escanteio' }
export interface ConfigTime { clube: number; tatica: Omit<Tatica, 'titulares' | 'banco'>; animo: number; animoAte: number; calma: number; foco: number; ultimoGrito: number; subs: number; paradas: number; ultimaParada: number; ia: boolean }
export interface Partida {
  seed: number; t: number; r: number; casa: number; fora: number; meuTime: 0 | 1; tick: number; relogio: number; etapa: 1 | 2; acrescimo: number;
  fase: 'jogo' | 'parado' | 'intervalo' | 'decisao' | 'fim'; decisaoDe: number;
  placar: [number, number]; campo: Atleta[]; banco: [Atleta[], Atleta[]]; sairam: Atleta[];
  bola: { x: number; y: number; dono: number; voo: Voo | null; espera: number }; reinicio: Reinicio | null; ultimoPasse: { de: number; para: number } | null;
  times: [ConfigTime, ConfigTime]; est: [EstTime, EstTime]; posseTicks: [number, number]; eventos: EventoPartida[]; gols: ResultadoPartida['gols'];
  gramado: number; mando: number; publico: number; perdido: number;
}

export interface Mensagem { id: number; t: number; r: number; tipo: string; titulo: string; texto: string; lida: boolean; jogador?: string; clube?: number; acoes?: { rotulo: string; comando: Comando }[]; resolvida?: string }
export interface Proposta { id: number; tipo: 'compra' | 'emprestimo'; clube: number; jogador: string; valor: number; parcelas: number; revendaPct: number; salarioPct: number; veto: boolean; opcaoCompra: number; expiraT: number; expiraR: number; contrapropostas: number }
export interface Contra { valor: number; parcelas: number; revendaPct: number; salario: number; anos: number; motivo: string }
export interface Negociacao { recusas: number; encerrada: boolean; janela: string; contra: Contra | null }

export type TipoPromessa = 'titularidade' | 'reforco' | 'posicao' | 'obra' | 'vitorias';
export interface Promessa {
  id: number; tipo: TipoPromessa; destinatario: { tipo: 'jogador' | 'grupo' | 'diretoria' | 'torcida'; id: string };
  descricao: string; criadaT: number; criadaR: number; prazoR: number; prazoT: number; alvo: number; progresso: number; ref: string; status: 'ativa' | 'cumprida' | 'quebrada';
}
export interface EfeitoColetiva { confianca?: number; moral?: number; pressao?: number; grupo?: { g: Grupo; v: number }; promessa?: { tipo: TipoPromessa; alvo: number; prazo: number; ref?: string }; conflito?: string }
export interface Coletiva { t: number; r: number; pergunta: string; contexto: string; respostas: { texto: string; tom: string; efeito: EfeitoColetiva }[]; escolhida: number; consequencia: string }

export interface Usuario { nome: string; clube: number; reputacao: number; pressao: number; historico: { t: number; clube: number; divisao: number; pos: number; evento: string }[]; ofertas: number[] }
export interface ResumoRodada { t: number; r: number; jogos: Placar[] }

export interface Estado {
  versaoMotor: string; seed: number; temporada: number; rodada: number; fase: 'rodada' | 'partida' | 'entressafra' | 'demitido';
  pais: number; usuario: Usuario;
  identidades: IdentidadeClube[]; forca: number[]; reputacao: number[]; ligas: number[][]; campanhas: Campanha[];
  clubes: Record<string, Clube>;
  jogadores: Record<string, Jogador>; elencos: Record<string, string[]>; livres: string[];
  /** Vagas de elencos estrangeiros cujo ocupante virou registro persistente. */ externosPersistidos: Record<string, number>;
  parcelas: Parcela[]; propostas: Proposta[]; negociacoes: Record<string, Negociacao>; promessas: Promessa[]; mensagens: Mensagem[];
  coletiva: Coletiva | null; partida: Partida | null; ultimaPartida: ResultadoPartida | null;
  resultados: ResumoRodada[]; campeoes: { t: number; ligas: number[] }[]; noticias: { t: number; r: number; texto: string }[];
  artilharia: { t: number; divisao: number; jogador: string; nome: string; clube: number; gols: number }[];
  proximoId: number;
}

export type Comando =
  | { tipo: 'iniciarPartida' } | { tipo: 'avancarPartida'; ticks: number } | { tipo: 'retomarIntervalo' } | { tipo: 'simularAteFim' } | { tipo: 'fecharRodada' }
  | { tipo: 'substituir'; sai: string; entra: string } | { tipo: 'decidirLesao'; entra: string | null } | { tipo: 'gritar'; grito: Grito }
  | { tipo: 'ajustarAoVivo'; mudanca: Partial<Pick<Tatica, 'bloco' | 'estilo' | 'construcaoCurta' | 'foco' | 'linha'>> }
  | { tipo: 'virarTemporada' }
  | { tipo: 'definirFormacao'; formacao: Formacao } | { tipo: 'definirTatica'; mudanca: Partial<Pick<Tatica, 'bloco' | 'estilo' | 'construcaoCurta' | 'foco' | 'linha'>> }
  | { tipo: 'escalar'; vaga: number; jogador: string | null } | { tipo: 'escalarAuto' } | { tipo: 'definirBanco'; jogador: string; dentro: boolean }
  | { tipo: 'moverVaga'; vaga: number; ponto: Ponto } | { tipo: 'definirFuncao'; funcao: 'capitao' | 'faltas' | 'penaltis' | 'escanteios'; jogador: string | null }
  | { tipo: 'instruir'; jogador: string; instrucao: Partial<InstrucaoInd> } | { tipo: 'definirTreino'; foco: FocoTreino }
  | { tipo: 'promoverBase'; jogador: string } | { tipo: 'dispensarBase'; jogador: string } | { tipo: 'listar'; jogador: string; listado: boolean }
  | { tipo: 'definirPreco'; preco: number } | { tipo: 'iniciarObra'; obra: TipoObra; instalacao?: Instalacao; lugares?: number }
  | { tipo: 'contratarProfissional'; cargo: Cargo; indice: number } | { tipo: 'demitirProfissional'; cargo: Cargo }
  | { tipo: 'pedirEmprestimoBancario'; valor: number } | { tipo: 'amortizarDivida'; valor: number }
  | { tipo: 'proporCompra'; jogador: string; valor: number; parcelas: number; revendaPct: number; salario: number; anos: number }
  | { tipo: 'proporEmprestimo'; jogador: string; salarioPct: number; ateFim: boolean; opcaoCompra: number; aceitaVeto: boolean }
  | { tipo: 'exercerOpcao'; jogador: string } | { tipo: 'contratarLivre'; jogador: string; salario: number; anos: number }
  | { tipo: 'renovar'; jogador: string; salario: number; anos: number } | { tipo: 'rescindir'; jogador: string }
  | { tipo: 'oferecerEmprestimo'; jogador: string; salarioPct: number; veto: boolean } | { tipo: 'responderProposta'; id: number; resposta: 'aceitar' | 'recusar' | 'contrapor'; valor?: number }
  | { tipo: 'prometer'; promessa: TipoPromessa; destinatario: Promessa['destinatario']; alvo: number; prazo: number; ref?: string }
  | { tipo: 'responderColetiva'; indice: number } | { tipo: 'lerMensagem'; id: number } | { tipo: 'lerTodas' } | { tipo: 'acaoMensagem'; id: number; indice: number }
  | { tipo: 'assumirClube'; clube: number };

export interface Aviso { tipo: 'sucesso' | 'erro' | 'info' | 'autosave'; texto: string }
export interface Resultado { estado: Estado; avisos: Aviso[] }
