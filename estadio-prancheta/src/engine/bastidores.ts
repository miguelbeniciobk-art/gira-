import { abs, agora, daquiA, posicaoDe, venceu } from './calendario';
import { overall } from './jogador';
import { mensagem, novoId } from './mensagens';
import { limitar, rngDe } from './rng';
import { GRUPOS, RODADAS, type Conversa, type Efeitos, type EstadoJogo, type Grupo, type Jogador, type OpcaoResposta, type Promessa, type TipoPromessa } from './tipos';

export const NOME_GRUPO: Record<Grupo, string> = {
  lideres: 'Líderes', veteranos: 'Veteranos', estrangeiros: 'Estrangeiros', jovens: 'Jovens',
};
export function membrosDe(s: EstadoJogo, g: Grupo): Jogador[] {
  const c = s.clubes[s.usuario];
  const js = c.elenco.map((id) => s.jogadores[id]);
  if (g === 'veteranos') return js.filter((j) => j.idade >= 31);
  if (g === 'jovens') return js.filter((j) => j.idade <= 21);
  if (g === 'estrangeiros') return js.filter((j) => j.nac !== c.pais);
  return js.sort((a, b) => overall(b) + b.idade * 0.6 - overall(a) - a.idade * 0.6 || (a.id < b.id ? -1 : 1)).slice(0, 4);
}

/* ---------- Promessas ---------- */
function textoPromessa(s: EstadoJogo, tipo: TipoPromessa, alvo: number, jogadorId: string): string {
  switch (tipo) {
    case 'titularidade': return `Escalar ${s.jogadores[jogadorId]?.nome ?? 'o jogador'} como titular em ${alvo} jogos`;
    case 'reforco': return `Contratar ${alvo} reforço${alvo > 1 ? 's' : ''}`;
    case 'posicao': return `Estar entre os ${alvo} primeiros`;
    case 'obra': return `Iniciar ${alvo} obra${alvo > 1 ? 's' : ''} no clube`;
    case 'vitorias': return `Vencer ${alvo} jogos`;
  }
}
/** Soma progresso em promessas ativas do tipo e encerra as cumpridas. */
export function avancarPromessa(s: EstadoJogo, tipo: TipoPromessa, jogadorId = '') {
  for (const p of s.promessas) {
    if (p.status !== 'ativa' || p.tipo !== tipo || (jogadorId && p.jogadorId !== jogadorId)) continue;
    p.progresso++;
    if (p.progresso >= p.alvo) encerrar(s, p, true);
  }
}
function encerrar(s: EstadoJogo, p: Promessa, ok: boolean) {
  p.status = ok ? 'cumprida' : 'quebrada';
  const d = ok ? 1 : -1.6;
  if (p.para === 'diretoria') mudarConfianca(s, 7 * d);
  else if (p.para === 'jogador') {
    const j = s.jogadores[p.jogadorId];
    if (j) { j.moral = limitar(j.moral + 16 * d, 0, 100); if (!ok && j.clubeId === s.usuario) j.listado = 'venda'; }
    if (!ok) mudarGrupo(s, 'lideres', -6);
  } else mudarGrupo(s, p.para, 12 * d);
  const quem = p.para === 'diretoria' ? 'A diretoria' : p.para === 'jogador' ? (s.jogadores[p.jogadorId]?.nome ?? 'O jogador') : `O grupo de ${NOME_GRUPO[p.para].toLowerCase()}`;
  mensagem(s, 'diretoria', ok ? 'Promessa cumprida' : 'Promessa quebrada',
    `${p.texto}. ${quem} ${ok ? 'reconhece que você honrou a palavra.' : `cobra a palavra que você não cumpriu.${p.para === 'jogador' ? ' O jogador pediu para ser negociado.' : ''}`}`);
}
/** Cobrança automática, a cada rodada. */
export function cobrarPromessas(s: EstadoJogo) {
  for (const p of s.promessas) {
    if (p.status !== 'ativa') continue;
    if (p.tipo === 'titularidade' && s.jogadores[p.jogadorId]?.clubeId !== s.usuario) { p.status = 'cumprida'; continue; }
    if (!venceu(s, p.prazo)) continue;
    if (p.tipo === 'posicao') p.progresso = posicaoDe(s, s.usuario);
    encerrar(s, p, p.tipo === 'posicao' ? p.progresso <= p.alvo : p.progresso >= p.alvo);
  }
  const inativas = s.promessas.filter((p) => p.status !== 'ativa');
  if (inativas.length > 30) s.promessas = s.promessas.filter((p) => p.status === 'ativa' || inativas.indexOf(p) >= inativas.length - 30);
}
export const mudarConfianca = (s: EstadoJogo, d: number) => {
  const dir = s.clubes[s.usuario].dir;
  dir.confianca = limitar(dir.confianca + d, 0, 100);
};
const mudarGrupo = (s: EstadoJogo, g: Grupo, d: number) => { s.grupos[g] = limitar(s.grupos[g] + d, 0, 100); };

export function aplicarEfeitos(s: EstadoJogo, e: Efeitos, jogadorId: string) {
  const c = s.clubes[s.usuario];
  if (e.confianca) mudarConfianca(s, e.confianca);
  if (e.moral) c.moral = limitar(c.moral + e.moral, 0, 100);
  if (e.orcamento) c.fin.orcamento += Math.round(Math.max(0, c.fin.saldo) * e.orcamento);
  for (const g of GRUPOS) if (e.grupos?.[g]) mudarGrupo(s, g, e.grupos[g]);
  const j = s.jogadores[jogadorId];
  if (e.jogador && j) j.moral = limitar(j.moral + e.jogador, 0, 100);
  if (e.promessa) {
    const p = e.promessa;
    // Prazo nunca atravessa a temporada quando depende da tabela.
    const rodadas = p.tipo === 'posicao' ? Math.min(p.rodadas, RODADAS - s.rodada) : p.rodadas;
    s.promessas.push({
      id: novoId(s), tipo: p.tipo, texto: textoPromessa(s, p.tipo, p.alvo, jogadorId), para: p.para,
      jogadorId: p.para === 'jogador' ? jogadorId : '', alvo: p.alvo, progresso: 0, prazo: daquiA(s, rodadas), status: 'ativa',
    });
  }
}

/* ---------- Conversas ---------- */
const op = (texto: string, reacao: string, efeitos: Efeitos): OpcaoResposta => ({ texto, reacao, efeitos });
interface Pauta { quando: (s: EstadoJogo) => boolean; pergunta: (s: EstadoJogo) => string; opcoes: (s: EstadoJogo) => OpcaoResposta[] }
const ultimo = (s: EstadoJogo) => s.clubes[s.usuario].forma.at(-1);
const seq = (s: EstadoJogo, r: string) => s.clubes[s.usuario].forma.slice(-3).filter((x) => x === r).length;
const PAUTAS: Pauta[] = [
  {
    quando: (s) => seq(s, 'V') === 3, pergunta: () => 'Três vitórias seguidas. Já dá para falar em título?',
    opcoes: () => [
      op('Estamos prontos para brigar lá em cima.', 'A torcida se empolga, e a diretoria anota a frase.', { moral: 4, confianca: 2, promessa: { tipo: 'posicao', alvo: 4, rodadas: 12, para: 'diretoria' } }),
      op('Um jogo de cada vez.', 'Os líderes gostam da sobriedade.', { grupos: { lideres: 4 } }),
      op('O mérito é todo do elenco.', 'O vestiário se sente valorizado.', { moral: 3, grupos: { veteranos: 2, jovens: 2, estrangeiros: 2 } }),
    ],
  },
  {
    quando: (s) => seq(s, 'D') >= 2, pergunta: () => 'O time não reage. O senhor teme pelo cargo?',
    opcoes: () => [
      op('Assumo a responsabilidade. Vamos vencer 3 dos próximos 7.', 'A cobrança agora tem data marcada.', { confianca: 5, promessa: { tipo: 'vitorias', alvo: 3, rodadas: 7, para: 'diretoria' } }),
      op('Faltou entrega de alguns jogadores.', 'O vestiário não gostou de ser exposto.', { confianca: 2, moral: -5, grupos: { lideres: -7, veteranos: -5 } }),
      op('Preciso de reforços para competir.', 'A diretoria lê a frase como desculpa.', { confianca: -4, grupos: { lideres: 3 } }),
    ],
  },
  {
    quando: (s) => ultimo(s) === 'D', pergunta: () => 'O que faltou na última partida?',
    opcoes: () => [
      op('Erros meus na escalação.', 'O elenco aprecia a proteção pública.', { confianca: -2, moral: 4, grupos: { lideres: 3 } }),
      op('Falta profundidade no elenco.', 'Os reservas se sentem desprestigiados.', { grupos: { jovens: -5 }, moral: -1 }),
      op('A arbitragem pesou.', 'A frase rende manchete, mas a diretoria reprova.', { confianca: -2, moral: 2 }),
    ],
  },
  {
    quando: (s) => ultimo(s) === 'V', pergunta: () => 'Boa vitória. O time encontrou o caminho?',
    opcoes: () => [
      op('Ainda podemos render muito mais.', 'Veteranos aprovam o nível de exigência.', { grupos: { veteranos: 3 }, confianca: 1 }),
      op('Quero os garotos ganhando espaço.', 'A base vibra com o recado.', { grupos: { jovens: 7, veteranos: -3 } }),
      op('Hoje é dia de comemorar.', 'Clima leve no vestiário.', { moral: 4 }),
    ],
  },
  {
    quando: () => true, pergunta: (s) => `Qual é o plano para o ${s.clubes[s.usuario].nome} fora de campo?`,
    opcoes: () => [
      op('Vamos investir na estrutura do clube.', 'A diretoria cobra o começo das obras.', { confianca: 4, promessa: { tipo: 'obra', alvo: 1, rodadas: 8, para: 'diretoria' } }),
      op('O foco é integrar quem vem de fora.', 'Os estrangeiros se sentem acolhidos.', { grupos: { estrangeiros: 6 } }),
      op('Prefiro falar só de futebol.', 'Coletiva morna, sem consequências.', {}),
    ],
  },
];

export function gerarConversas(s: EstadoJogo) {
  const rng = rngDe(s.seed, 'conversas', s.temporada, s.rodada, s.usuario);
  const c = s.clubes[s.usuario];
  for (const v of s.conversas.filter((x) => venceu(s, x.expira))) {
    if (v.origem === 'imprensa') mudarConfianca(s, -1);
    else if (v.origem === 'jogador' && s.jogadores[v.jogadorId]) s.jogadores[v.jogadorId].moral = Math.max(0, s.jogadores[v.jogadorId].moral - 10);
    else if (v.origem === 'grupo') for (const g of GRUPOS) mudarGrupo(s, g, -2);
  }
  s.conversas = s.conversas.filter((x) => !venceu(s, x.expira) && (x.origem !== 'jogador' || s.jogadores[x.jogadorId]?.clubeId === s.usuario));
  const nova = (v: Omit<Conversa, 'id' | 'expira'>) => s.conversas.push({ ...v, id: novoId(s), expira: daquiA(s, 3) });

  if (s.rodada % 3 === 1 && !s.conversas.some((x) => x.origem === 'imprensa')) {
    const p = PAUTAS.find((x) => x.quando(s))!;
    nova({ origem: 'imprensa', quem: 'Coletiva de imprensa', pergunta: p.pergunta(s), jogadorId: '', opcoes: p.opcoes(s) });
    mensagem(s, 'imprensa', 'Coletiva marcada', 'Os jornalistas esperam você em Bastidores. Faltar pega mal com a diretoria.');
  }
  const js = c.elenco.map((id) => s.jogadores[id]).sort((a, b) => overall(b) - overall(a));
  const insatisfeito = js.slice(0, 15).find((j) =>
    s.rodada > 5 && j.lesao === 0 && j.pos !== 'GOL' && j.est.jogos < s.rodada * 0.4 && !s.promessas.some((p) => p.jogadorId === j.id && p.status === 'ativa'));
  if (insatisfeito && !s.conversas.some((x) => x.origem === 'jogador') && rng.chance(0.3)) {
    nova({
      origem: 'jogador', quem: insatisfeito.nome, jogadorId: insatisfeito.id, pergunta: 'Professor, preciso jogar mais. Qual é o meu lugar neste time?',
      opcoes: [
        op('Você será titular em 4 dos próximos 7 jogos.', 'Ele sai da sala motivado e vai cobrar.', { jogador: 12, promessa: { tipo: 'titularidade', alvo: 4, rodadas: 7, para: 'jogador' } }),
        op('Conquiste a vaga no treino.', 'Ele aceita, contrariado.', { jogador: -5, grupos: { veteranos: 2 } }),
        op('Pode procurar outro clube.', 'O recado foi duro.', { jogador: -18, grupos: { lideres: -3 } }),
      ],
    });
    mensagem(s, 'diretoria', `${insatisfeito.nome} quer conversar`, 'O jogador pede mais minutos em campo. Responda em Bastidores.');
  }
  const bravo = GRUPOS.find((g) => s.grupos[g] < 42 && membrosDe(s, g).length >= 2);
  if (bravo && !s.conversas.some((x) => x.origem === 'grupo') && rng.chance(0.4)) {
    nova({
      origem: 'grupo', quem: `Grupo: ${NOME_GRUPO[bravo].toLowerCase()}`, jogadorId: '', pergunta: 'O vestiário está pesado. O que muda daqui para a frente?',
      opcoes: [
        op('Vou trazer um reforço para dividir a carga.', 'Eles esperam ver o nome anunciado.', { grupos: { [bravo]: 14 }, promessa: { tipo: 'reforco', alvo: 1, rodadas: 20, para: bravo } }),
        op('Vamos conversar um a um.', 'O clima melhora um pouco.', { grupos: { [bravo]: 7 }, confianca: -1 }),
        op('Quem não estiver satisfeito pode sair.', 'Silêncio pesado no vestiário.', { grupos: { [bravo]: -8 }, confianca: 2, moral: -3 }),
      ],
    });
  }
}
export function responder(s: EstadoJogo, id: number, opcao: number): string | null {
  const v = s.conversas.find((x) => x.id === id);
  const o = v?.opcoes[opcao];
  if (!v || !o) return null;
  aplicarEfeitos(s, o.efeitos, v.jogadorId);
  s.conversas = s.conversas.filter((x) => x.id !== id);
  return o.reacao;
}

/** Pedido de verba: dinheiro agora em troca de uma promessa de posição. */
export function pedirVerba(s: EstadoJogo): string {
  const c = s.clubes[s.usuario];
  if (s.promessas.some((p) => p.status === 'ativa' && p.para === 'diretoria' && p.tipo === 'posicao')) return 'A diretoria só negocia depois da promessa de classificação em aberto.';
  if (s.rodada > RODADAS - 8) return 'A temporada está no fim; a diretoria não libera mais verba.';
  if (c.dir.confianca < 45) return 'Com a confiança abaixo de 45, a diretoria nega o pedido.';
  if (c.fin.saldo <= 0) return 'Não há saldo para liberar.';
  aplicarEfeitos(s, { orcamento: 0.15, promessa: { tipo: 'posicao', alvo: Math.max(1, c.dir.meta - 2), rodadas: RODADAS, para: 'diretoria' } }, '');
  return '';
}

/* ---------- Diretoria ---------- */
export const limiteDemissao = (paciencia: number) => Math.max(5, 17 - paciencia * 0.6);
export function avaliarResultado(s: EstadoJogo, repRival: number, saldo: number) {
  const c = s.clubes[s.usuario];
  const esperado = 1 / (1 + Math.pow(10, (repRival - c.rep) / 28));
  const real = saldo > 0 ? 1 : saldo === 0 ? 0.45 : 0;
  let d = (real - esperado) * 6;
  if (d < 0) d *= 1.35 - c.dir.paciencia * 0.03;
  mudarConfianca(s, d);
  if (s.rodada >= 8 && s.rodada % 4 === 0) {
    const pos = posicaoDe(s, c.id);
    mudarConfianca(s, limitar((c.dir.meta - pos) * 0.5, -4, 4));
    if (c.fin.status === 'Crise') mudarConfianca(s, -3);
  }
  for (const g of GRUPOS) mudarGrupo(s, g, saldo > 0 ? 1.4 : saldo < 0 ? -1.5 : 0.1 + (60 - s.grupos[g]) * 0.02);
  const media = GRUPOS.reduce((t, g) => t + s.grupos[g], 0) / GRUPOS.length;
  c.moral = limitar(c.moral + (media - c.moral) * 0.12 + (saldo > 0 ? 2.5 : saldo < 0 ? -2.5 : 0), 5, 100);
}
export const deveDemitir = (s: EstadoJogo) => {
  const d = s.clubes[s.usuario].dir;
  return d.confianca <= limiteDemissao(d.paciencia);
};
export const rodadasAte = (s: EstadoJogo, p: Promessa) => Math.max(0, abs(p.prazo) - abs(agora(s)));
