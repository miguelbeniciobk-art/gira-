/** Etapa "Mercado da IA": cada clube decide conforme estratégia, carências, contas e tática. */
import { fluxo, type Rng } from '../core/rng';
import type { Clube, Estado, Jogador, Posicao } from '../core/tipos';
import { limitar, redondo } from '../core/util';
import { folhas, statusFinanceiro } from '../economy/financas';
import { lancar } from '../economy/lancar';
import { iniciarObra, orcarObra } from '../clubs/obras';
import { elencoExterno } from '../players/externos';
import { gerarNewgen } from '../players/gerador';
import { salarioDe } from '../players/valor';
import { adequacao, chaveJanela, GRUPO_POS, janelaAberta, materializar, multDe, precoPedido, principais, salarioExigido } from '../transfers/base';
import { disponiveis } from '../matches/elegibilidade';
import { devolverVencidos, dividir, emprestar, liberar, revalorizar, transferir } from '../transfers/transferir';
import { avisarProposta } from '../transfers/negociacao';
import { CLUBES_POR_PAIS, PAISES } from '../world/paises';
import { nomesUsados } from '../progression/nomes';
import { ESTRATEGIAS, type Estrategia } from './perfis';

/** Profundidade desejada por grupo de posição num elenco de ~24. */
const COTA: Record<string, number> = { GOL: 3, LD: 2, LE: 2, ZAG: 4, MC: 5, MEI: 2, PD: 2, PE: 2, ATA: 3 };
const PRINCIPAL: Record<string, Posicao> = { GOL: 'GOL', LD: 'LD', LE: 'LE', ZAG: 'ZAG', MC: 'MC', MEI: 'MEI', PD: 'PD', PE: 'PE', ATA: 'ATA' };

export interface Carencia { grupo: string; falta: number; nivel: number }
export function carencias(e: Estado, clube: number): Carencia[] {
  const l = principais(e, clube), f = e.reputacao[clube]!;
  return Object.entries(COTA).map(([grupo, cota]) => {
    const g = l.filter((j) => GRUPO_POS[j.pos] === grupo).sort((a, b) => b.ovr - a.ovr), tit = g.slice(0, Math.ceil(cota / 2));
    const nivel = tit.length ? tit.reduce((s, j) => s + j.ovr, 0) / tit.length : f - 15;
    return { grupo, nivel, falta: Math.max(0, cota - g.length) * 2.2 + Math.max(0, f + 0.5 - nivel) };
  }).sort((a, b) => b.falta - a.falta || (a.grupo < b.grupo ? -1 : 1));
}
/** Nota de um alvo para este clube: idade, overall, potencial, salário, valor, posição, tática, necessidade e contas. */
export function avaliarAlvo(e: Estado, c: Clube, s: Estrategia, j: Jogador, preco: number, falta: number): number {
  const orc = Math.max(1, c.fin.orcamento);
  return s.pesoOvr * (j.ovr - e.reputacao[c.id]!) + s.pesoPot * Math.max(0, j.pot - j.ovr) - s.pesoPreco * limitar(preco / orc, 0, 3) - Math.abs(j.idade - s.idadeIdeal) * 0.25
    - (salarioExigido(e, j, c.id) * 12 * 40) / c.fin.receitaBase + (adequacao(e, c.id, j) - 1) * 40 + falta * 0.4 - (j.lesao ? j.lesao.rodadas * 0.3 : 0);
}

function comprar(e: Estado, c: Clube, s: Estrategia, rng: Rng, folha: number, porGrupo: Map<string, Jogador[]>): void {
  const alvo = carencias(e, c.id)[rng.chance(0.75) ? 0 : 1]!;
  if (alvo.falta < 1.2 && !rng.chance(s.atividade * 0.4)) return;
  const rep = e.reputacao[c.id]!, max = c.fin.orcamento * s.ousadia, folhaMax = (c.fin.receitaBase * s.folha) / 12 - folha;
  const cand: { j: Jogador; preco: number; n: number }[] = [];
  const considerar = (j: Jogador): void => {
    if (j.clube === c.id || j.emprestimo || j.base || j.idade > s.idadeMax + (j.clube < 0 ? 5 : 0) || j.ovr > rep + 9 || j.ovr < rep - 9 || j.pot < rep - 4) return;
    if (GRUPO_POS[j.pos] !== alvo.grupo) return;
    const preco = j.clube < 0 ? 0 : precoPedido(e, j);
    if (dividir(preco, s.parcelas)[0]! > Math.max(0, c.fin.saldo) * 0.8 || preco > max || salarioExigido(e, j, c.id) > folhaMax) return;
    if (j.ovr < alvo.nivel + (alvo.falta > 2 ? -6 : 0.5) && j.pot < alvo.nivel + 5) return;
    cand.push({ j, preco, n: avaliarAlvo(e, c, s, j, preco, alvo.falta) + rng.gauss(0, 1.5) });
  };
  for (const j of porGrupo.get(alvo.grupo) ?? []) considerar(j);
  if (rng.chance(s.estrangeiros)) {
    // Observa dois clubes estrangeiros de nível parecido.
    for (let k = 0; k < 2; k++) {
      const p = rng.int(0, PAISES.length - 1), x = p * CLUBES_POR_PAIS + rng.int(0, CLUBES_POR_PAIS - 1);
      if (p === e.pais || Math.abs(e.forca[x]! - rep) > 9) continue;
      const l = elencoExterno(e, x);
      if (l.length > 19) l.forEach(considerar);
    }
  }
  cand.sort((a, b) => b.n - a.n || (a.j.id < b.j.id ? -1 : 1));
  for (const { j, preco, n } of cand.slice(0, 3)) {
    if (n < -9) break;
    const de = j.clube, vendedor = de >= 0 ? ESTRATEGIAS[e.identidades[de]!.perfil] : null;
    if (de === e.usuario.clube) {
      if (e.propostas.length < 4 && !e.propostas.some((p) => p.jogador === j.id) && !e.mensagens.some((m) => m.tipo === 'proposta' && m.jogador === j.id && chaveJanela(e) === `${m.t}-${m.r < 19 ? 1 : 2}`)) {
        const id = e.proximoId++, valor = redondo(j.valor * rng.range(0.85, 1.25));
        e.propostas.push({ id, tipo: 'compra', clube: c.id, jogador: j.id, valor, parcelas: s.parcelas, revendaPct: 0, salarioPct: 100, veto: false, opcaoCompra: 0, expiraT: e.temporada, expiraR: Math.min(e.rodada + 2, 38), contrapropostas: 0 });
        avisarProposta(e, id);
      }
      continue;
    }
    if (de >= 0) {
      const restam = e.clubes[de] ? principais(e, de) : null;
      if (restam && (restam.length <= 20 || restam.filter((x) => GRUPO_POS[x.pos] === GRUPO_POS[j.pos]).length <= 1)) continue;
      // O vendedor ainda pode dizer não, conforme o próprio perfil e a necessidade de caixa.
      const crise = e.clubes[de] && ['apertado', 'crise'].includes(statusFinanceiro(e.clubes[de]!.fin));
      if (!rng.chance(limitar(0.5 + vendedor!.venda + (crise ? 0.35 : 0) + (j.listado ? 0.4 : 0), 0, 0.95))) continue;
    }
    const m = materializar(e, j.id)!;
    transferir(e, m, c.id, { valor: preco, parcelas: preco > 0 ? s.parcelas : 1, revendaPct: vendedor?.revendaPedida ?? 0, salario: salarioExigido(e, m, c.id), anos: m.idade > 30 ? 1 + rng.int(0, 1) : rng.int(2, 5) });
    return;
  }
}

function vender(e: Estado, c: Clube, s: Estrategia, rng: Rng, folha: number): void {
  const st = statusFinanceiro(c.fin), l = principais(e, c.id), acima = folha > (c.fin.receitaBase * (s.folha + 0.06)) / 12;
  const quer = st === 'crise' ? 0.9 : st === 'apertado' ? 0.55 : acima ? 0.5 : s.venda * 0.35;
  if (l.length > 21 && rng.chance(quer)) {
    const ordem = l.filter((j) => !j.emprestimo && !j.listado).map((j) => ({ j, n: (st === 'crise' || acima ? j.salario / 1000 : 0) + (s.venda > 0.3 && j.idade >= 22 && j.idade <= 27 ? j.valor / 1e6 : 0) + (j.idade >= 30 ? 20 : 0) - (j.ovr - e.forca[c.id]!) * 2 + rng.range(0, 8) })).sort((a, b) => b.n - a.n);
    if (ordem[0]) ordem[0].j.listado = true;
  }
  // Clubes do exterior também compram: um atleta listado pode sair do país.
  for (const j of l) {
    if (!j.listado || j.emprestimo || principais(e, c.id).length <= 20 || !rng.chance(0.1)) continue;
    for (let k = 0; k < 6; k++) {
      const p = rng.int(0, PAISES.length - 1), x = p * CLUBES_POR_PAIS + rng.int(0, CLUBES_POR_PAIS - 1);
      if (p === e.pais || Math.abs(e.forca[x]! - j.ovr) > 6 || (e.elencos[x]?.length ?? 0) > 6) continue;
      transferir(e, j, x, { valor: redondo(precoPedido(e, j) * 0.95), parcelas: 1, revendaPct: s.revendaPedida, salario: Math.max(j.salario, salarioDe(j.ovr, j.idade, PAISES[p]!.multFinanceiro)), anos: rng.int(2, 4) });
      break;
    }
  }
}
/** Interesse estrangeiro nos atletas do usuário. */
function interesseExterno(e: Estado, rng: Rng): void {
  if (e.propostas.length >= 4 || !rng.chance(0.22)) return;
  const l = principais(e, e.usuario.clube).filter((j) => !j.emprestimo && (j.listado || j.ovr >= e.forca[e.usuario.clube]!) && !e.propostas.some((p) => p.jogador === j.id));
  if (!l.length) return;
  const j = rng.pick(l);
  for (let k = 0; k < 10; k++) {
    const p = rng.int(0, PAISES.length - 1), x = p * CLUBES_POR_PAIS + rng.int(0, CLUBES_POR_PAIS - 1);
    if (p === e.pais || e.forca[x]! < j.ovr - 5 || e.forca[x]! > j.ovr + 6) continue;
    const id = e.proximoId++;
    e.propostas.push({ id, tipo: 'compra', clube: x, jogador: j.id, valor: redondo(j.valor * rng.range(0.9, 1.4) * (j.listado ? 0.9 : 1)), parcelas: rng.int(1, 3), revendaPct: 0, salarioPct: 100, veto: false, opcaoCompra: 0, expiraT: e.temporada, expiraR: Math.min(e.rodada + 2, 38), contrapropostas: 0 });
    avisarProposta(e, id);
    return;
  }
}

function emprestarJovens(e: Estado, c: Clube, s: Estrategia, rng: Rng): void {
  if (!rng.chance(s.emprestimo * 0.35)) return;
  const l = principais(e, c.id);
  if (l.length < 23) return;
  const j = l.filter((x) => !x.emprestimo && x.idade <= 22 && x.ovr < e.forca[c.id]! - 4 && x.pot >= e.forca[c.id]! - 3).sort((a, b) => b.pot - a.pot || (a.id < b.id ? -1 : 1))[0];
  if (!j) return;
  const destinos = Object.values(e.clubes).filter((d) => d.id !== c.id && d.id !== e.usuario.clube && !d.fin.bloqueado && e.forca[d.id]! <= j.ovr + 3 && e.forca[d.id]! >= j.ovr - 7 && (e.elencos[d.id]?.length ?? 0) < 34);
  if (!destinos.length) return;
  const d = rng.pick(destinos);
  emprestar(e, j, d.id, { salarioPct: rng.pick([30, 50, 70]), ateTemporada: e.temporada, ateRodada: 38, opcaoCompra: 0, veto: rng.chance(0.6) });
}

function renovarContratos(e: Estado, c: Clube, s: Estrategia, rng: Rng, folha: number): void {
  if (e.rodada < 12) return;
  for (const j of principais(e, c.id)) {
    if (j.emprestimo || j.contratoAte > e.temporada || !rng.chance(0.14)) continue;
    const util = j.ovr >= e.forca[c.id]! - 7 || (j.idade <= 23 && j.pot >= e.forca[c.id]! - 1);
    const sal = salarioExigido(e, j, c.id, true);
    if (!util || j.idade > s.renovaAte || j.moral < 25 || folha - j.salario + sal > (c.fin.receitaBase * (s.folha + 0.04)) / 12) continue;
    j.salario = sal;
    j.contratoAte = e.temporada + (j.idade > 30 ? 1 : rng.int(2, 4));
    revalorizar(e, j);
  }
}
function promoverBase(e: Estado, c: Clube, s: Estrategia): void {
  const n = principais(e, c.id).length;
  for (const id of e.elencos[c.id] ?? []) {
    const j = e.jogadores[id]!;
    if (!j.base || j.idade < 17) continue;
    if ((n < 20 && j.ovr >= e.forca[c.id]! - 14) || j.ovr >= e.forca[c.id]! - s.base * 0.7 || (j.idade >= 19 && j.pot >= e.forca[c.id]! + 1)) promover(e, j);
  }
}
export function promover(e: Estado, j: Jogador): void {
  j.base = false;
  j.salario = salarioDe(j.ovr, j.idade, multDe(j.clube));
  j.contratoAte = e.temporada + 2;
  j.moral = limitar(j.moral + 10, 1, 100);
  revalorizar(e, j);
}
function investir(e: Estado, c: Clube, s: Estrategia, rng: Rng): void {
  if (c.obra || !rng.chance(0.05)) return;
  const reserva = c.fin.receitaBase * 0.3, st = c.estadio;
  const tentar = (t: Parameters<typeof iniciarObra>[2], inst?: Parameters<typeof iniciarObra>[3], lug?: number): boolean => {
    const o = orcarObra(e, c, t, inst, lug);
    return !('erro' in o) && c.fin.saldo - o.custo > reserva && iniciarObra(e, c.id, t, inst, lug) === null;
  };
  if (st.gramado < 50 && tentar('gramado')) return;
  if (st.conservacao < 50 && tentar('reforma')) return;
  if (s.obra === 'expansao' && st.ultimoPublico > st.capacidade * 0.92 && tentar('expansao', undefined, Math.max(500, Math.round(st.capacidade * 0.12)))) return;
  if (s.obra === 'base') tentar('instalacao', rng.pick(['base', 'treinoBase', 'recrutamento'] as const));
  else if (s.obra === 'corporativo') tentar('instalacao', 'corporativo');
  else tentar('instalacao', rng.pick(['ct', 'medico', 'dados'] as const));
}

const melhorLivre = (e: Estado, clube: number, grupo: string): Jogador | undefined =>
  e.livres.map((id) => e.jogadores[id]!).filter((x) => GRUPO_POS[x.pos] === grupo && x.ovr <= e.reputacao[clube]! + 5 && x.ovr >= e.reputacao[clube]! - 12 && x.idade < 36).sort((a, b) => b.ovr - a.ovr || (a.id < b.id ? -1 : 1))[0];

/** Nenhum clube pode ficar abaixo do mínimo: sobe a base, contrata livres e, em último caso, forma um jovem. */
export function garantirElenco(e: Estado, clube: number, minimo: number): Jogador[] {
  const novos: Jogador[] = [], ids = (): Jogador[] => (e.elencos[clube] ?? []).map((id) => e.jogadores[id]!);
  let l = principais(e, clube);
  const falta = (): Posicao | null => { if (l.filter((j) => j.pos === 'GOL').length < 2) return 'GOL'; if (l.length >= minimo) return null; const c = carencias(e, clube)[0]!; return PRINCIPAL[c.grupo]!; };
  for (let k = 0, pos = falta(); pos && k < 40; k++, pos = falta()) {
    const grupo = GRUPO_POS[pos];
    const jovem = ids().filter((j) => j.base && (GRUPO_POS[j.pos] === grupo || (pos !== 'GOL' && l.length < 16 && j.pos !== 'GOL'))).sort((a, b) => b.ovr - a.ovr || (a.id < b.id ? -1 : 1))[0];
    let j: Jogador;
    const veterano = clube === e.usuario.clube ? undefined : melhorLivre(e, clube, grupo);
    if (jovem && !(veterano && veterano.ovr > jovem.ovr + 4)) { promover(e, jovem); j = jovem; } else {
      const livre = veterano;
      if (livre) { transferir(e, livre, clube, { valor: 0, parcelas: 1, revendaPct: 0, salario: salarioExigido(e, livre, clube), anos: 2 }); j = livre; } else {
        j = formarEmergencia(e, clube, pos);
        promover(e, j);
      }
    }
    novos.push(j);
    l = principais(e, clube);
  }
  return novos;
}

/**
 * Lesões, suspensões e vetos podem deixar um elenco grande sem gente para jogar. Antes da próxima rodada,
 * todo clube precisa de 13 atletas aptos (e um goleiro); a base cobre a emergência.
 */
export function garantirAptos(e: Estado, clube: number, adversario: number | null): Jogador[] {
  const novos: Jogador[] = [];
  for (let k = 0; k < 20; k++) {
    const aptos = disponiveis(e, clube, adversario), semGol = !aptos.some((j) => j.pos === 'GOL');
    if (aptos.length >= 13 && !semGol) break;
    let j = (e.elencos[clube] ?? []).map((id) => e.jogadores[id]!).filter((x) => x.base && !x.lesao && (!semGol || x.pos === 'GOL')).sort((a, b) => b.ovr - a.ovr || (a.id < b.id ? -1 : 1))[0];
    j ??= formarEmergencia(e, clube, semGol ? 'GOL' : PRINCIPAL[carencias(e, clube)[0]!.grupo]!);
    promover(e, j);
    novos.push(j);
  }
  return novos;
}
function formarEmergencia(e: Estado, clube: number, pos: Posicao): Jogador {
  const id = `n${clube}-x${e.proximoId++}`;
  const j = gerarNewgen(fluxo(e.seed, e.temporada, e.rodada, 'emergencia', id), id, clube, e.pais, e.reputacao[clube]!, 8, e.temporada, nomesUsados(e), pos);
  j.idade = 18;
  e.jogadores[id] = j;
  (e.elencos[clube] ??= []).push(id);
  return j;
}

export function mercadoIA(e: Estado): void {
  devolverVencidos(e);
  e.propostas = e.propostas.filter((p) => p.expiraT > e.temporada || (p.expiraT === e.temporada && p.expiraR >= e.rodada));
  const aberta = janelaAberta(e.rodada), f = folhas(e);
  const porGrupo = new Map<string, Jogador[]>();
  if (aberta) for (const id in e.jogadores) { const j = e.jogadores[id]!; if (j.base || j.emprestimo || (j.clube >= 0 && !e.clubes[j.clube])) continue; const g = GRUPO_POS[j.pos]; (porGrupo.get(g) ?? porGrupo.set(g, []).get(g)!).push(j); }
  const ordem = fluxo(e.seed, e.temporada, e.rodada, 'ordem-mercado', 0).embaralhar(Object.keys(e.clubes).map(Number).sort((a, b) => a - b));
  for (const id of ordem) {
    if (id === e.usuario.clube) continue;
    const c = e.clubes[id]!, s = ESTRATEGIAS[e.identidades[id]!.perfil], rng = fluxo(e.seed, e.temporada, e.rodada, 'mercado', id), folha = f.get(id) ?? 0;
    renovarContratos(e, c, s, rng, folha);
    promoverBase(e, c, s);
    investir(e, c, s, rng);
    if (aberta) {
      vender(e, c, s, rng, folha);
      if (!c.fin.bloqueado && principais(e, id).length < 29 && rng.chance(s.atividade * 1.3 + (principais(e, id).length < 22 ? 0.4 : 0))) comprar(e, c, s, rng, folha, porGrupo);
      emprestarJovens(e, c, s, rng);
    }
    const l = principais(e, id);
    // Bloqueado pela fiscalização: dispensa quem custa mais do que rende até caber no teto.
    if (c.fin.bloqueado && l.length > 19 && folha * 12 > c.fin.receitaBase * 0.66) {
      const caro = l.filter((j) => !j.emprestimo).sort((a, b) => b.salario / Math.max(1, b.valor) - a.salario / Math.max(1, a.valor) || (a.id < b.id ? -1 : 1))[0];
      if (caro) { lancar(e, -redondo(caro.salario * 3), 'rescisao', { clube: id, desc: 'Rescisão para reduzir a folha' }); liberar(e, caro); }
    } else if (l.length > 28) {
      const pior = l.filter((j) => !j.emprestimo).sort((a, b) => a.ovr + (a.idade < 22 ? (a.pot - a.ovr) * 0.7 : 0) - (b.ovr + (b.idade < 22 ? (b.pot - b.ovr) * 0.7 : 0)))[0];
      if (pior) { lancar(e, -redondo(pior.salario * 3), 'rescisao', { clube: id, desc: 'Rescisão' }); liberar(e, pior); }
    }
    garantirElenco(e, id, 18);
  }
  if (aberta) interesseExterno(e, fluxo(e.seed, e.temporada, e.rodada, 'interesse-externo', e.usuario.clube));
}
