import { classificacao, divisaoDe, jogoDoClube, jogosDaRodada, ligaDe, posicaoDe } from './calendario';
import { amarelo, simularLod2, simularLod3 } from './partida/rapida';
import { prepararPartida } from './partida/aovivo';
import { atualizarStatus, euros, fecharCaixa, fiscalizarFpf, lancar, orcamentoInicial, publicoEsperado, receitaBase } from './financas';
import { avancarObras, desgastarGramado } from './clube';
import { avaliarResultado, avancarPromessa, cobrarPromessas, deveDemitir, gerarConversas, mudarConfianca } from './bastidores';
import { cobrarParcelas, devolverEmprestados, emprestimoDe, gerarOfertas, mercadoIa, revendasNoExterior } from './mercado';
import { arredondar, COMPOSICAO, criarJogador, elencoMedio, estatZero, notaMedia, overall, PESOS } from './jogador';
import { mensagem } from './mensagens';
import { autoPlano } from './escalacao';
import { caixaZero, tabelaZero } from './mundo';
import { nomeDaLiga } from './paises';
import { limitar, rngDe } from './rng';
import {
  RODADAS, VAGAS_ACESSO,
  type Atributo, type Clube, type EstadoJogo, type Jogador, type Partida, type Posicao, type RelatorioTemporada, type Tabela,
} from './tipos';

export function abrirPartida(s: EstadoJogo) {
  const [casa, fora] = jogoDoClube(s, s.usuario, s.rodada);
  s.partida = prepararPartida(s, casa, fora);
  s.fase = 'partida';
}

function somar(t: Tabela, pro: number, contra: number) {
  t.j++;
  t.gp += pro;
  t.gc += contra;
  if (pro > contra) { t.v++; t.pts += 3; } else if (pro === contra) { t.e++; t.pts++; } else t.d++;
}
function computar(s: EstadoJogo, casaId: string, foraId: string, gm: number, gv: number) {
  const casa = s.clubes[casaId];
  const fora = s.clubes[foraId];
  somar(casa.tab, gm, gv);
  somar(fora.tab, gv, gm);
  for (const [c, dif] of [[casa, gm - gv], [fora, gv - gm]] as const) {
    c.forma = [...c.forma, dif > 0 ? 'V' : dif < 0 ? 'D' : 'E'].slice(-5) as Clube['forma'];
    if (c.id !== s.usuario) c.moral = limitar(c.moral + (dif > 0 ? 3 : dif < 0 ? -3 : 0) + (62 - c.moral) * 0.08, 20, 95);
  }
}

/** Leva estatísticas, cansaço, cartões e lesões do LOD 1 para os jogadores. */
function registrarLod1(s: EstadoJogo, p: Partida) {
  p.times.forEach((t, lado) => {
    const c = s.clubes[t.clubeId];
    const rng = rngDe(s.seed, 'posjogo', s.temporada, s.rodada, t.clubeId);
    for (const e of [...t.campo, ...t.sairam]) {
      const j = s.jogadores[e.id];
      if (!j) continue;
      if (e.minutos > 0) {
        j.est.jogos++;
        j.est.somaNotas += e.nota;
        j.est.gols += e.gols;
        j.est.assist += e.assist;
      }
      j.condicao = Math.round(e.energia);
      if (e.amarelos && e.fora !== 'vermelho') amarelo(j);
      if (e.fora === 'vermelho') { j.est.vermelhos++; j.suspensao = 2; }
      if (e.fora === 'lesao') {
        const cuidado = (c.inst.medico + c.staff.fisio.nivel) / 40;
        j.lesao = Math.max(2, Math.round((1 + 11 * Math.pow(rng.prox(), 2.2)) * (1.25 - cuidado * 0.5)) + 1);
        if (lado === p.ladoUsuario) mensagem(s, 'medico', `${j.nome} lesionado`, `Previsão de retorno: ${j.lesao - 1} rodada${j.lesao > 2 ? 's' : ''}.`);
      }
    }
  });
  for (const id of s.plano.titulares) avancarPromessa(s, 'titularidade', id || '-');
}

export function fecharRodada(s: EstadoJogo) {
  const p = s.partida;
  if (!p || p.fase !== 'FIM') return;
  const cod = s.clubes[s.usuario].pais;
  const rival = s.clubes[p.casa === s.usuario ? p.fora : p.casa];
  const publicos: Record<string, number> = { [p.casa]: p.publico };

  registrarLod1(s, p);
  s.ultimaRodada = [];
  for (const liga of Object.keys(s.ligas)) {
    for (const [casa, fora] of jogosDaRodada(s, liga, s.rodada)) {
      const meu = casa === p.casa && fora === p.fora;
      const rng = rngDe(s.seed, 'jogo', s.temporada, s.rodada, casa);
      const [gm, gv] = meu ? p.placar
        : liga.startsWith(cod) ? simularLod2(s, rng, casa, fora)
          : simularLod3(rng, s.clubes[casa], s.clubes[fora]);
      if (!meu) publicos[casa] = publicoEsperado(s.clubes[casa], s.clubes[fora]);
      computar(s, casa, fora, gm, gv);
      if (liga.startsWith(cod)) s.ultimaRodada.push({ casa, fora, gm, gv });
    }
  }
  s.historico.push({ casa: p.casa, fora: p.fora, gm: p.placar[0], gv: p.placar[1], temporada: s.temporada, rodada: s.rodada, publico: p.publico, xg: [p.times[0].xg, p.times[1].xg] });
  if (s.historico.length > 120) s.historico.shift();
  s.partida = null;

  recuperar(s);
  if (s.rodada % 4 === 0) treinar(s);
  for (const c of Object.values(s.clubes)) fecharCaixa(s, c, publicos[c.id] ?? 0);
  if (p.casa === s.usuario) desgastarGramado(s, s.clubes[s.usuario]);
  if (s.rodada % 4 === 0) fiscalizarFpf(s);
  avancarObras(s);

  const saldo = p.placar[p.ladoUsuario] - p.placar[p.ladoUsuario === 0 ? 1 : 0];
  if (saldo > 0) avancarPromessa(s, 'vitorias');
  avaliarResultado(s, rival.rep, saldo);
  s.saldos.push(s.clubes[s.usuario].fin.saldo);

  if (s.rodada === RODADAS) {
    cobrarPromessas(s);
    encerrarTemporada(s);
    return;
  }
  s.rodada++;
  s.fase = 'semana';
  cobrarParcelas(s);
  if (s.rodada === 7 || s.rodada === 24) s.recusas = {};
  mercadoIa(s);
  gerarOfertas(s);
  cobrarPromessas(s);
  gerarConversas(s);
  if (s.rodada > 8 && deveDemitir(s)) demitir(s);
}

function recuperar(s: EstadoJogo) {
  const eu = s.clubes[s.usuario];
  const foco = s.plano.treino;
  const meuGanho = 21 + eu.staff.preparador.nivel * 0.45 + (foco === 'descanso' ? 8 : foco === 'fisico' ? -4 : 0);
  for (const j of Object.values(s.jogadores)) {
    const meu = j.clubeId === s.usuario;
    j.condicao = Math.min(100, Math.round(j.condicao + (meu ? meuGanho : 25)));
    if (j.lesao > 0 && --j.lesao === 0 && meu) mensagem(s, 'medico', `${j.nome} recuperado`, 'Liberado pelo departamento médico.');
    if (j.suspensao > 0) j.suspensao--;
    if (meu) j.moral = limitar(j.moral + (eu.moral - j.moral) * 0.05, 0, 100);
  }
}

const FOCO: Partial<Record<EstadoJogo['plano']['treino'], Atributo[]>> = {
  fisico: ['fis', 'vel'], tecnico: ['fin', 'pas', 'dri'], tatico: ['def', 'pas'],
};
/** Evolução e declínio, a cada 4 rodadas. */
function treinar(s: EstadoJogo) {
  const eu = s.clubes[s.usuario];
  for (const j of Object.values(s.jogadores)) {
    const c = s.clubes[j.clubeId];
    const meu = c === eu;
    const rng = rngDe(s.seed, 'treino', s.temporada, s.rodada, j.id);
    const chaves = Object.keys(PESOS[j.pos]) as Atributo[];
    if (j.idade >= 31 && rng.chance((j.idade - 30) * 0.05)) {
      const k = rng.chance(0.65) ? rng.escolher(['vel', 'fis'] as const) : rng.escolher(chaves);
      j.at[k] = Math.max(1, j.at[k] - 1);
      continue;
    }
    const falta = j.potencial - overall(j);
    if (falta <= 0 || j.idade > 29) continue;
    const staff = j.pos === 'GOL' ? c.staff.goleiros.nivel : c.staff.auxiliar.nivel;
    const qualidade = 0.65 + ((c.inst.ct + staff) / 40) * 0.7;
    const minutos = 0.75 + Math.min(0.5, (j.est.jogos / s.rodada) * 0.5);
    const intensidade = meu && s.plano.treino === 'descanso' ? 0.5 : 1;
    if (!rng.chance(limitar(falta * (j.idade <= 23 ? 0.035 : 0.015), 0, 0.5) * qualidade * minutos * intensidade)) continue;
    const foco = meu ? FOCO[s.plano.treino]?.filter((k) => chaves.includes(k)) : undefined;
    const k = rng.escolher(foco?.length && rng.chance(0.7) ? foco : chaves);
    if (j.at[k] < 20) j.at[k]++;
  }
}

/* ---------- Fim e virada de temporada ---------- */
export function moverDivisoes(s: EstadoJogo): RelatorioTemporada['movimentos'] {
  const cod = s.clubes[s.usuario].pais;
  const movimentos: RelatorioTemporada['movimentos'] = [];
  for (const p of Object.keys(s.ligas).filter((l) => l.endsWith('-1')).map((l) => l.slice(0, 3))) {
    const tab = [1, 2, 3].map((d) => classificacao(s, `${p}-${d}`));
    const novo = tab.map((t) => [...t]);
    for (const d of [0, 1]) {
      const caem = tab[d].slice(-VAGAS_ACESSO);
      const sobem = tab[d + 1].slice(0, VAGAS_ACESSO);
      novo[d] = novo[d].filter((x) => !caem.includes(x)).concat(sobem);
      novo[d + 1] = novo[d + 1].filter((x) => !sobem.includes(x)).concat(caem);
      for (const id of sobem) s.clubes[id].rep = Math.min(97, s.clubes[id].rep + 4);
      for (const id of caem) s.clubes[id].rep = Math.max(5, s.clubes[id].rep - 4);
      if (p === cod) {
        for (const id of sobem) movimentos.push({ clubeId: id, de: d + 2, para: d + 1 });
        for (const id of caem) movimentos.push({ clubeId: id, de: d + 1, para: d + 2 });
      }
    }
    tab.forEach((t) => t.forEach((id, i) => {
      const c = s.clubes[id];
      c.rep = Math.round(limitar(c.rep + limitar((c.dir.meta - 1 - i) * 0.18, -2, 2), 5, 97));
    }));
    novo.forEach((l, d) => { s.ligas[`${p}-${d + 1}`] = l; });
  }
  return movimentos;
}

function encerrarTemporada(s: EstadoJogo) {
  const eu = s.clubes[s.usuario];
  const liga = ligaDe(s, eu.id);
  const posicao = posicaoDe(s, eu.id);
  const campeoes: Record<string, string> = {};
  for (const l of Object.keys(s.ligas)) {
    const t = classificacao(s, l);
    campeoes[l] = t[0];
    t.forEach((id, i) => lancar(s, id, 'premios', receitaBase(s.clubes[id].rep, s.clubes[id].pais) * 0.07 * ((20 - i) / 20)));
  }
  mudarConfianca(s, limitar((eu.dir.meta - posicao) * 2, -14, 14));
  const meus = eu.elenco.map((id) => s.jogadores[id]).filter((j) => j.est.jogos >= 10).sort((a, b) => notaMedia(b) - notaMedia(a));
  const naLiga = s.ligas[liga].flatMap((id) => s.clubes[id].elenco).map((id) => s.jogadores[id]);
  const divisao = divisaoDe(s, eu.id);
  const base = { temporada: s.temporada, clubeId: eu.id, divisao, posicao, meta: eu.dir.meta, tab: { ...eu.tab } };
  const artilheiros = naLiga.sort((a, b) => b.est.gols - a.est.gols || (a.id < b.id ? -1 : 1)).slice(0, 5).map((j) => ({ nome: j.nome, clubeId: j.clubeId, gols: j.est.gols }));
  const movimentos = moverDivisoes(s);
  const meuMov = movimentos.find((m) => m.clubeId === eu.id);
  const r: RelatorioTemporada = {
    ...base, campeoes, movimentos, artilheiros,
    destino: !meuMov ? 'permanência' : meuMov.para < meuMov.de ? 'acesso' : 'rebaixamento',
    melhor: meus[0] ? { nome: meus[0].nome, nota: notaMedia(meus[0]) } : null,
    caixa: { ...s.caixa }, saldoFinal: eu.fin.saldo, confianca: eu.dir.confianca,
    cumpridas: s.promessas.filter((p) => p.status === 'cumprida').length, quebradas: s.promessas.filter((p) => p.status === 'quebrada').length,
  };
  s.relatorios.push(r);
  s.fase = 'fim';
  mensagem(s, 'liga', `Fim da temporada ${s.temporada}`, `${posicao}º lugar em ${nomeDaLiga(liga)}. Destino: ${r.destino}.`);
}

function novato(s: EstadoJogo, c: Clube, pos: Posicao, chave: string, ovr: number, potencial: number, idade: number): Jogador {
  const rng = rngDe(s.seed, 'newgen', s.temporada, c.id, chave);
  const j = criarJogador(rng, { id: `${c.id}:${s.temporada}:${chave}`, clubeId: c.id, paisCod: c.pais, pos, idade, ovr, potencial, temporada: s.temporada });
  j.formadoEm = c.id;
  j.contratoAte = s.temporada + 3;
  j.salario = arredondar(j.salario * 0.6);
  s.jogadores[j.id] = j;
  c.elenco.push(j.id);
  return j;
}
function remover(s: EstadoJogo, j: Jogador) {
  const c = s.clubes[j.clubeId];
  c.elenco = c.elenco.filter((x) => x !== j.id);
  delete s.jogadores[j.id];
  s.revendas = s.revendas.filter((r) => r.jogadorId !== j.id);
}

export function novaTemporada(s: EstadoJogo) {
  devolverEmprestados(s);
  s.temporada++;
  s.rodada = 1;
  s.fase = 'semana';
  revendasNoExterior(s);
  const eu = s.clubes[s.usuario];
  const cod = eu.pais;

  for (const j of Object.values(s.jogadores)) {
    const rng = rngDe(s.seed, 'virada', s.temporada, j.id);
    const c = s.clubes[j.clubeId];
    const meu = c === eu;
    j.idade++;
    Object.assign(j, { est: estatZero(), condicao: 100, lesao: Math.max(0, j.lesao - 6), suspensao: 0 });
    if (j.idade >= 34 && rng.chance((j.idade - 33) * 0.25)) {
      if (meu) mensagem(s, 'liga', `${j.nome} se aposenta`, `Aos ${j.idade} anos, ele encerra a carreira.`);
      remover(s, j);
    } else if (j.contratoAte < s.temporada) {
      if (meu) { mensagem(s, 'mercado', `${j.nome} saiu sem custos`, 'O contrato terminou sem renovação.'); remover(s, j); }
      else if (rng.chance(0.85)) j.contratoAte = s.temporada + rng.int(1, 4);
      else remover(s, j);
    }
  }
  for (const c of Object.values(s.clubes)) {
    c.tab = tabelaZero();
    c.forma = [];
    const receita = receitaBase(c.rep, c.pais);
    c.fin.tv = arredondar(receita * 0.45);
    c.fin.patrocinio = arredondar(receita * 0.33);
    // A IA reinveste o excedente; só o caixa do usuário acumula livremente.
    if (c !== eu) c.fin.saldo = Math.round(limitar(c.fin.saldo, receita * 0.05, receita * 0.35));
    c.fin.orcamento = orcamentoInicial(c);
    if (c.pais === cod) c === eu ? fornada(s, c) : reporElenco(s, c);
    const virtuais = c.saidas.filter((id) => Number(id.split(':')[3]) * 6 - (Number(id.split(':')[2]) % 6) + 6 > s.temporada);
    c.saidas = virtuais;
    atualizarStatus(s, c);
  }
  for (const l of Object.keys(s.ligas)) {
    [...s.ligas[l]].sort((a, b) => s.clubes[b].rep - s.clubes[a].rep || (a < b ? -1 : 1)).forEach((id, i) => { s.clubes[id].dir.meta = Math.min(16, i + 2); });
  }
  s.caixa = caixaZero();
  s.saldos = [eu.fin.saldo];
  s.recusas = {};
  s.ofertas = [];
  s.ultimaRodada = [];
  cobrarParcelas(s);
  cobrarPromessas(s);
  autoPlano(s);
  gerarOfertas(s);
  mensagem(s, 'diretoria', `Temporada ${s.temporada}: ${nomeDaLiga(ligaDe(s, eu.id))}`,
    `A diretoria espera ao menos o ${eu.dir.meta}º lugar e libera ${euros(eu.fin.orcamento)} para contratações.`);
  if (deveDemitir(s)) demitir(s);
}

/** Fornada anual do usuário: base = quantidade, treino = qualidade, recrutamento = potencial. */
function fornada(s: EstadoJogo, c: Clube) {
  const rng = rngDe(s.seed, 'fornada', s.temporada, c.id);
  const n = 2 + Math.round(c.inst.base / 7 + c.staff.base.nivel / 12);
  const nomes: string[] = [];
  const criar = (pos: Posicao, chave: string) => {
    const ovr = Math.round(limitar(elencoMedio(c.rep) - 21 + c.inst.treinoBase * 0.45 + rng.normal(0, 3), 20, 75));
    const pot = Math.round(limitar(elencoMedio(c.rep) - 9 + c.inst.recrutamento * 0.6 + c.staff.base.nivel * 0.3 + rng.normal(0, 6), ovr + 2, 95));
    return novato(s, c, pos, chave, ovr, pot, rng.int(16, 18));
  };
  for (let i = 0; i < n && c.elenco.length < 32; i++) {
    const j = criar(rng.escolher(COMPOSICAO), `f${i}`);
    nomes.push(`${j.nome} (${j.pos}, ${j.idade})`);
  }
  // Garante elenco jogável mesmo após muitas saídas.
  COMPOSICAO.slice(0, 20).forEach((pos, i) => {
    const alvo = COMPOSICAO.slice(0, i + 1).filter((x) => x === pos).length;
    if (c.elenco.length < 20 && c.elenco.filter((id) => s.jogadores[id].pos === pos).length < alvo) criar(pos, `e${i}`);
  });
  for (let i = 0; c.elenco.length < 18; i++) criar(COMPOSICAO[i % 22], `x${i}`);
  mensagem(s, 'base', `Fornada ${s.temporada}: ${nomes.length} jovens`, nomes.join(', ') + '.');
}
/** IA: recompõe as posições em falta e dispensa excedentes. */
function reporElenco(s: EstadoJogo, c: Clube) {
  const rng = rngDe(s.seed, 'repor', s.temporada, c.id);
  const js = c.elenco.map((id) => s.jogadores[id]).filter((j) => !emprestimoDe(s, j.id)).sort((a, b) => overall(a) - overall(b));
  while (c.elenco.length > 25 && js.length) remover(s, js.shift()!);
  const media = elencoMedio(c.rep);
  const falta: Record<string, number> = {};
  for (const pos of COMPOSICAO) falta[pos] = (falta[pos] ?? 0) + 1;
  for (const id of c.elenco) falta[s.jogadores[id].pos]--;
  for (const pos of Object.keys(falta) as Posicao[]) {
    for (let i = 0; i < falta[pos]; i++) {
      const idade = rng.int(18, 25);
      novato(s, c, pos, `${pos}${i}`, Math.round(media + rng.normal(0, 3) - (22 - Math.min(22, idade)) * 1.5), Math.round(media + rng.real(1, 9)), idade);
    }
  }
}

/* ---------- Demissão ---------- */
function demitir(s: EstadoJogo) {
  s.fase = 'demitido';
  mensagem(s, 'diretoria', 'Você foi demitido', `A diretoria do ${s.clubes[s.usuario].nome} perdeu a confiança no trabalho.`);
}
export function vagas(s: EstadoJogo): string[] {
  const eu = s.clubes[s.usuario];
  const rng = rngDe(s.seed, 'vagas', s.temporada, s.rodada, s.usuario);
  const mesmos = Object.values(s.clubes).filter((c) => c.pais === eu.pais && c !== eu);
  const menores = mesmos.filter((c) => c.rep <= eu.rep);
  return rng.embaralhar(menores.length >= 3 ? menores : mesmos.sort((a, b) => a.rep - b.rep).slice(0, 6)).slice(0, 3).map((c) => c.id);
}
export function assumir(s: EstadoJogo, clubeId: string) {
  s.usuario = clubeId;
  s.fase = 'semana';
  const c = s.clubes[clubeId];
  c.dir.confianca = 60;
  c.fin.embargo = false;
  c.fin.infracoesFpf = 0;
  s.grupos = { lideres: 60, veteranos: 60, estrangeiros: 60, jovens: 60 };
  s.promessas = [];
  s.conversas = [];
  s.ofertas = [];
  s.recusas = {};
  s.caixa = caixaZero();
  s.saldos = [c.fin.saldo];
  for (const id of c.elenco) s.jogadores[id].listado = 'nao';
  autoPlano(s);
  mensagem(s, 'diretoria', `Bem-vindo ao ${c.nome}`, `A meta é terminar em ${c.dir.meta}º ou melhor.`);
}
