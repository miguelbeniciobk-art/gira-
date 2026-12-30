import { abs, daquiA, janelaAberta, ligaDe, venceu } from './calendario';
import { acharJogador, arredondar, elencoDe, elencoMedio, overall, salarioDeMercado, valorDeMercado } from './jogador';
import { euros, lancar, receitaProjetada } from './financas';
import { mensagem, novoId } from './mensagens';
import { avancarPromessa } from './bastidores';
import { limitar, rngDe, type Rng } from './rng';
import type { Clube, EstadoJogo, Jogador, Oferta, Posicao, Proposta } from './tipos';

export const ELENCO_MIN = 16;
export const ELENCO_MAX = 32;
const ordenados = (s: EstadoJogo, id: string) => elencoDe(s, id).sort((a, b) => overall(b) - overall(a) || (a.id < b.id ? -1 : 1));

/** Traz um jogador virtual para o estado salvo, com o mesmo id. */
function materializar(s: EstadoJogo, id: string): Jogador {
  const j = acharJogador(s, id);
  if (!j) throw new Error(`Jogador inexistente: ${id}`);
  if (!s.jogadores[id]) {
    s.jogadores[id] = j;
    s.clubes[j.clubeId].saidas.push(id);
  }
  return s.jogadores[id];
}
function pagar(s: EstadoJogo, de: string, para: string, valor: number) {
  lancar(s, de, 'compras', -valor);
  lancar(s, para, 'vendas', valor);
  s.clubes[de].fin.orcamento = Math.max(0, s.clubes[de].fin.orcamento - valor);
  s.clubes[para].fin.orcamento += Math.round(valor * 0.7);
}
/** Paga a 1ª parcela agora e agenda as demais a cada 12 rodadas. */
function parcelar(s: EstadoJogo, de: string, para: string, jogador: string, total: number, n: number) {
  const base = Math.floor(total / n);
  for (let k = 0; k < n; k++) {
    const valor = k === n - 1 ? total - base * (n - 1) : base;
    if (valor <= 0) continue;
    if (k === 0) pagar(s, de, para, valor);
    else s.parcelas.push({ id: novoId(s), de, para, jogador, valor, vence: daquiA(s, 12 * k) });
  }
}
export function cobrarParcelas(s: EstadoJogo) {
  const vencidas = s.parcelas.filter((p) => venceu(s, p.vence));
  if (!vencidas.length) return;
  s.parcelas = s.parcelas.filter((p) => !venceu(s, p.vence));
  for (const p of vencidas) {
    pagar(s, p.de, p.para, p.valor);
    if (p.de === s.usuario) mensagem(s, 'financas', `Parcela paga: ${euros(p.valor)}`, `Referente a ${p.jogador}, para ${s.clubes[p.para].nome}.`);
    if (p.para === s.usuario) mensagem(s, 'financas', `Parcela recebida: ${euros(p.valor)}`, `Referente a ${p.jogador}, de ${s.clubes[p.de].nome}.`);
  }
}

export interface Transferencia { jogadorId: string; para: string; taxa: number; parcelas: number; revendaPct: number; salario: number; anos: number }
/** Única porta de saída definitiva: dispara as cláusulas de revenda para qualquer clube. */
export function transferir(s: EstadoJogo, t: Transferencia) {
  const j = materializar(s, t.jogadorId);
  const de = j.clubeId;
  parcelar(s, t.para, de, j.nome, t.taxa, t.parcelas);
  for (const r of s.revendas.filter((x) => x.jogadorId === j.id && x.detentor === de)) {
    const parte = Math.round((t.taxa * r.pct) / 100);
    parcelar(s, de, r.beneficiario, `${j.nome} (revenda ${r.pct}%)`, parte, t.parcelas);
    if (r.beneficiario === s.usuario) mensagem(s, 'mercado', `Cláusula de revenda: ${euros(parte)}`, `${s.clubes[de].nome} vendeu ${j.nome} por ${euros(t.taxa)} e repassa ${r.pct}% ao seu clube.`);
    if (de === s.usuario) mensagem(s, 'mercado', `Repasse de revenda: ${euros(parte)}`, `${r.pct}% da venda de ${j.nome} vai para ${s.clubes[r.beneficiario].nome}.`);
  }
  s.revendas = s.revendas.filter((x) => !(x.jogadorId === j.id && x.detentor === de));
  mover(s, j, t.para);
  j.salario = t.salario;
  j.contratoAte = s.temporada + t.anos;
  j.moral = Math.max(j.moral, 68);
  if (t.revendaPct > 0) s.revendas.push({ id: novoId(s), jogadorId: j.id, jogador: j.nome, detentor: t.para, beneficiario: de, pct: t.revendaPct });
  if (t.para === s.usuario) avancarPromessa(s, 'reforco');
}
function mover(s: EstadoJogo, j: Jogador, para: string) {
  const de = s.clubes[j.clubeId];
  de.elenco = de.elenco.filter((x) => x !== j.id);
  if (s.clubes[para].elenco.length) s.clubes[para].elenco.push(j.id);
  j.clubeId = para;
  j.listado = 'nao';
  if (de.id === s.usuario) {
    s.plano.titulares = s.plano.titulares.map((x) => (x === j.id ? '' : x));
    s.plano.reservas = s.plano.reservas.filter((x) => x !== j.id);
  }
  s.ofertas = s.ofertas.filter((o) => o.jogadorId !== j.id);
}
function emprestar(s: EstadoJogo, id: string, tomador: string, taxa: number, pctSalario: number, veto: boolean, opcaoCompra: number) {
  const j = materializar(s, id);
  const dono = j.clubeId;
  if (taxa) pagar(s, tomador, dono, taxa);
  mover(s, j, tomador);
  s.emprestimos.push({ id: novoId(s), jogadorId: id, dono, tomador, ate: s.temporada, pctSalario, veto, opcaoCompra });
  if (tomador === s.usuario) avancarPromessa(s, 'reforco');
}
export function devolverEmprestados(s: EstadoJogo) {
  for (const e of s.emprestimos) {
    const j = s.jogadores[e.jogadorId];
    if (!j) continue;
    mover(s, j, e.dono);
    if (e.dono === s.usuario) mensagem(s, 'mercado', `${j.nome} está de volta`, `Fim do empréstimo a ${s.clubes[e.tomador].nome}.`);
    if (e.tomador === s.usuario) mensagem(s, 'mercado', `${j.nome} deixou o clube`, `Fim do empréstimo; ele retorna a ${s.clubes[e.dono].nome}.`);
  }
  s.emprestimos = [];
}
export const emprestimoDe = (s: EstadoJogo, id: string) => s.emprestimos.find((e) => e.jogadorId === id);

/* ---------- Negociação do usuário ---------- */
export interface Avaliacao { ok: boolean; motivo: string; contra: Proposta | null; encerra: boolean }
/** Avalia sem alterar o estado. */
export function avaliarProposta(s: EstadoJogo, p: Proposta): Avaliacao {
  const nao = (motivo: string, contra: Proposta | null = null, encerra = false): Avaliacao => ({ ok: false, motivo, contra, encerra });
  const eu = s.clubes[s.usuario];
  const j = acharJogador(s, p.jogadorId);
  if (!j) return nao('Jogador não encontrado.');
  const nums = [p.taxa, p.parcelas, p.revendaPct, p.salario, p.anos, p.pctSalario, p.opcaoCompra];
  if (nums.some((n) => !Number.isFinite(n) || n < 0) || p.parcelas < 1 || p.parcelas > 4 || p.revendaPct > 50 || p.pctSalario > 100 || p.anos > 5) return nao('Valores da proposta inválidos.');
  const vendedor = s.clubes[j.clubeId];
  if (vendedor.id === eu.id) return nao('O jogador já é do seu clube.');
  if (!janelaAberta(s.rodada) || s.fase !== 'semana') return nao('A janela de transferências está fechada (abre nas rodadas 1 a 6 e 19 a 23).');
  if (eu.fin.embargo) return nao('Clube embargado pelo Fair Play Financeiro.');
  if (eu.elenco.length >= ELENCO_MAX) return nao(`Elenco cheio (${ELENCO_MAX}).`);
  if (emprestimoDe(s, j.id)) return nao('O jogador está emprestado.');
  if ((s.recusas[j.id] ?? 0) >= 3) return nao(`${vendedor.nome} encerrou a conversa nesta janela.`);
  if (vendedor.elenco.length && vendedor.elenco.length <= 20) return nao(`${vendedor.nome} não pode reduzir mais o elenco.`);

  const valor = valorDeMercado(j, s.temporada);
  const posto = ordenados(s, vendedor.id).findIndex((x) => x.id === j.id);
  if (eu.rep < vendedor.rep - 22 && j.idade < 32) return nao(`${j.nome} não quer descer tanto de nível.`, null, true);

  if (p.tipo === 'emprestimo') {
    if (posto < 11) return nao('Titular não sai por empréstimo.', null, true);
    const taxaMin = arredondar(valor * 0.04);
    const pctMin = 50;
    const opMin = p.opcaoCompra ? arredondar(valor * 1.15) : 0;
    if (p.taxa > Math.min(eu.fin.orcamento, eu.fin.saldo)) return nao(`A taxa passa do seu orçamento (${euros(eu.fin.orcamento)}).`);
    if (p.taxa < taxaMin || p.pctSalario < pctMin || p.opcaoCompra < opMin || !p.veto)
      return nao(p.veto ? `${vendedor.nome} pede condições melhores.` : `${vendedor.nome} exige a cláusula de veto: o atleta não enfrenta o clube dono.`,
        { ...p, taxa: Math.max(p.taxa, taxaMin), pctSalario: Math.max(p.pctSalario, pctMin), opcaoCompra: Math.max(p.opcaoCompra, opMin), veto: true });
    return { ok: true, motivo: '', contra: null, encerra: false };
  }

  const entrada = Math.ceil(p.taxa / p.parcelas);
  if (entrada > eu.fin.orcamento) return nao(`A entrada de ${euros(entrada)} passa do orçamento (${euros(eu.fin.orcamento)}).`);
  if (entrada > eu.fin.saldo) return nao('Não há saldo para a entrada.');
  const devendo = s.parcelas.filter((x) => x.de === eu.id).reduce((t, x) => t + x.valor, 0);
  if (devendo + p.taxa - entrada > receitaProjetada(eu) * 0.25) return nao('A diretoria veta: parcelas futuras passariam de 25% da receita anual.');

  let pedida = valor * (posto < 4 ? 1.4 : posto < 11 ? 1.18 : 0.98);
  if (j.listado === 'venda') pedida *= 0.8;
  if (vendedor.fin.status === 'Crise') pedida *= 0.85;
  if (vendedor.pais === eu.pais && ligaDe(s, vendedor.id) === ligaDe(s, eu.id)) pedida *= 1.1;
  const desconto = 1 - (p.parcelas - 1) * 0.03;
  const oferta = p.taxa * desconto + (p.revendaPct / 100) * valor * 0.5;
  if (oferta < pedida * 0.6) return nao(`${vendedor.nome} considerou a oferta muito baixa.`, null, true);
  if (oferta < pedida) {
    const taxa = arredondar((pedida - (p.revendaPct / 100) * valor * 0.5) / desconto + valor * 0.02);
    return nao(`${vendedor.nome} pede ${euros(taxa)} nas mesmas condições.`, { ...p, taxa });
  }
  const salario = salarioPedido(s, j, eu);
  if (p.salario < salario) return nao(`Clubes de acordo, mas ${j.nome} pede ${euros(salario)} por mês.`, { ...p, salario });
  if (p.anos < 1) return nao('O contrato precisa de ao menos 1 temporada.');
  return { ok: true, motivo: '', contra: null, encerra: false };
}
export function salarioPedido(s: EstadoJogo, j: Jogador, comprador: Clube): number {
  const atual = s.clubes[j.clubeId];
  const desce = Math.max(0, atual.rep - comprador.rep) * 0.02;
  return arredondar(Math.max(j.salario * 1.05, salarioDeMercado(overall(j), comprador.pais)) * (1 + desce));
}
export function fecharProposta(s: EstadoJogo, p: Proposta): Avaliacao {
  const av = avaliarProposta(s, p);
  const j = acharJogador(s, p.jogadorId);
  if (!j) return av;
  if (!av.ok) {
    if (av.encerra) s.recusas[j.id] = (s.recusas[j.id] ?? 0) + 1;
    return av;
  }
  const vendedor = s.clubes[j.clubeId].nome;
  if (p.tipo === 'compra') {
    transferir(s, { ...p, para: s.usuario });
    mensagem(s, 'mercado', `${j.nome} é do ${s.clubes[s.usuario].nome}`,
      `${euros(p.taxa)} em ${p.parcelas}x para ${vendedor}${p.revendaPct ? `, com ${p.revendaPct}% de uma futura revenda` : ''}. Contrato até ${s.temporada + p.anos}.`);
  } else {
    emprestar(s, j.id, s.usuario, p.taxa, p.pctSalario, p.veto, p.opcaoCompra);
    mensagem(s, 'mercado', `${j.nome} chega por empréstimo`, `Vem de ${vendedor} até o fim da temporada, sem poder enfrentar o clube dono.`);
  }
  return av;
}
export function exercerOpcao(s: EstadoJogo, id: number): string {
  const e = s.emprestimos.find((x) => x.id === id && x.tomador === s.usuario);
  if (!e || !e.opcaoCompra) return 'Esse empréstimo não tem opção de compra.';
  const eu = s.clubes[s.usuario];
  if (eu.fin.embargo) return 'Clube embargado pelo Fair Play Financeiro.';
  if (e.opcaoCompra > Math.min(eu.fin.orcamento, eu.fin.saldo)) return `A opção custa ${euros(e.opcaoCompra)}, acima do orçamento.`;
  const j = s.jogadores[e.jogadorId];
  // Volta ao dono no papel, para que as cláusulas dele sejam respeitadas.
  s.emprestimos = s.emprestimos.filter((x) => x !== e);
  mover(s, j, e.dono);
  transferir(s, { jogadorId: j.id, para: s.usuario, taxa: e.opcaoCompra, parcelas: 1, revendaPct: 0, salario: salarioPedido(s, j, eu), anos: 3 });
  return '';
}
export function renovar(s: EstadoJogo, id: string, salario: number, anos: number): string {
  const j = s.jogadores[id];
  if (!j || j.clubeId !== s.usuario || emprestimoDe(s, id)) return 'Só é possível renovar com jogadores do clube.';
  if (!Number.isFinite(salario) || anos < 1 || anos > 5) return 'Valores inválidos.';
  if (j.moral < 25) return `${j.nome} está insatisfeito e não quer renovar agora.`;
  const pede = pedidaRenovacao(s, j);
  if (salario < pede) return `${j.nome} pede ao menos ${euros(pede)} por mês.`;
  j.salario = Math.round(salario);
  j.contratoAte = s.temporada + anos;
  j.moral = Math.min(100, j.moral + 6);
  return '';
}
export const pedidaRenovacao = (s: EstadoJogo, j: Jogador) =>
  arredondar(Math.max(j.salario * (j.idade > 31 ? 0.85 : 1.05), salarioDeMercado(overall(j), s.clubes[j.clubeId].pais) * 0.75));

/* ---------- Ofertas recebidas ---------- */
export function gerarOfertas(s: EstadoJogo) {
  s.ofertas = s.ofertas.filter((o) => !venceu(s, o.expira));
  if (!janelaAberta(s.rodada)) { s.ofertas = []; return; }
  const eu = s.clubes[s.usuario];
  if (eu.elenco.length <= ELENCO_MIN) return;
  const ids = Object.keys(s.clubes);
  for (const id of eu.elenco) {
    const j = s.jogadores[id];
    if (emprestimoDe(s, id) || s.ofertas.filter((o) => o.jogadorId === id).length >= 2) continue;
    const rng = rngDe(s.seed, 'oferta', s.temporada, s.rodada, id);
    if (!rng.chance(j.listado === 'nao' ? 0.025 : 0.6)) continue;
    const valor = valorDeMercado(j, s.temporada);
    const o = overall(j);
    const folga = j.listado === 'emprestimo' ? 12 : 4;
    const interessados = Array.from({ length: 60 }, () => s.clubes[rng.escolher(ids)]).filter((c) =>
      c.id !== s.usuario && Math.abs(elencoMedio(c.rep) - o) < folga && (j.listado === 'emprestimo' || c.fin.orcamento > valor * 0.4) && c.elenco.length < 28);
    if (!interessados.length) continue;
    const c = rng.escolher(interessados);
    const teto = arredondar(valor * rng.real(0.95, 1.3));
    const parcelas = rng.int(1, 3);
    const base = { id: novoId(s), jogadorId: id, de: c.id, expira: daquiA(s, 2), rebatida: false };
    const oferta: Oferta = j.listado === 'emprestimo'
      ? { ...base, tipo: 'emprestimo', taxa: arredondar(valor * 0.03), parcelas: 1, revendaPct: 0, pctSalario: rng.int(5, 10) * 10, teto: arredondar(valor * 0.06) }
      : { ...base, tipo: 'compra', taxa: arredondar(teto * rng.real(0.75, 0.95)), parcelas, revendaPct: 0, pctSalario: 100, teto };
    s.ofertas.push(oferta);
    mensagem(s, 'mercado', `Oferta por ${j.nome}`, `${c.nome} oferece ${euros(oferta.taxa)}${oferta.tipo === 'compra' ? ` em ${parcelas}x` : ` de taxa e paga ${oferta.pctSalario}% do salário`}.`);
  }
}
export function aceitarOferta(s: EstadoJogo, id: number): string {
  const o = s.ofertas.find((x) => x.id === id);
  if (!o) return 'A oferta não está mais na mesa.';
  if (s.clubes[s.usuario].elenco.length <= ELENCO_MIN) return `O elenco não pode ficar com menos de ${ELENCO_MIN} jogadores.`;
  const j = s.jogadores[o.jogadorId];
  if (o.tipo === 'compra') {
    const c = s.clubes[o.de];
    transferir(s, { jogadorId: j.id, para: o.de, taxa: o.taxa, parcelas: o.parcelas, revendaPct: o.revendaPct, salario: salarioPedido(s, j, c), anos: 3 });
  } else emprestar(s, j.id, o.de, o.taxa, o.pctSalario, true, 0);
  return '';
}
/** Contraproposta única: mais dinheiro e/ou % de revenda. */
export function rebaterOferta(s: EstadoJogo, id: number, taxa: number, revendaPct: number): { ok: boolean; texto: string } {
  const o = s.ofertas.find((x) => x.id === id);
  if (!o) return { ok: false, texto: 'A oferta não está mais na mesa.' };
  if (o.tipo !== 'compra') return { ok: false, texto: 'Empréstimos não aceitam contraproposta.' };
  if (o.rebatida) return { ok: false, texto: 'O clube já respondeu à sua contraproposta.' };
  if (!Number.isFinite(taxa) || taxa <= 0 || revendaPct < 0 || revendaPct > 50) return { ok: false, texto: 'Valores inválidos.' };
  const custo = taxa * (1 + revendaPct * 0.005);
  if (custo > o.teto * 1.25) {
    s.ofertas = s.ofertas.filter((x) => x !== o);
    return { ok: false, texto: `${s.clubes[o.de].nome} achou o pedido alto demais e se retirou.` };
  }
  o.rebatida = true;
  if (custo > o.teto) {
    o.taxa = Math.max(o.taxa, arredondar((o.teto * 0.99) / (1 + revendaPct * 0.005)));
    o.revendaPct = revendaPct;
    return { ok: false, texto: `${s.clubes[o.de].nome} sobe para ${euros(o.taxa)}. É a oferta final.` };
  }
  o.taxa = Math.round(taxa);
  o.revendaPct = revendaPct;
  return { ok: true, texto: `${s.clubes[o.de].nome} topa ${euros(o.taxa)}. Falta você aceitar.` };
}

/* ---------- Mercado da IA ---------- */
export function mercadoIa(s: EstadoJogo) {
  if (!janelaAberta(s.rodada)) return;
  const cod = s.clubes[s.usuario].pais;
  const clubes = Object.values(s.clubes).filter((c) => c.pais === cod && c.id !== s.usuario);
  const rng = rngDe(s.seed, 'mercadoIa', s.temporada, s.rodada);
  for (let n = 0; n < 5; n++) tentarCompraIa(s, rng, clubes);
}
function tentarCompraIa(s: EstadoJogo, rng: Rng, clubes: Clube[]) {
  const c = rng.escolher(clubes);
  if (c.elenco.length >= 28 || c.fin.orcamento <= 0 || c.fin.saldo <= 0) return;
  const meus = c.elenco.map((id) => s.jogadores[id]);
  const pos: Posicao = rng.escolher(['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'CA']);
  const melhor = Math.max(0, ...meus.filter((j) => j.pos === pos).map(overall));
  for (let k = 0; k < 14; k++) {
    const v = rng.escolher(clubes);
    if (v === c || v.elenco.length <= 21 || v.rep > c.rep + 10) continue;
    const alvo = v.elenco.map((id) => s.jogadores[id]).find((j) => j.pos === pos && overall(j) >= melhor - 1 && j.idade < 31 && !emprestimoDe(s, j.id));
    if (!alvo) continue;
    const taxa = arredondar(valorDeMercado(alvo, s.temporada) * rng.real(1, 1.3));
    if (taxa > c.fin.orcamento || v.elenco.filter((id) => s.jogadores[id].pos === pos).length < 3) continue;
    transferir(s, { jogadorId: alvo.id, para: c.id, taxa, parcelas: rng.int(1, 3), revendaPct: rng.chance(0.25) ? rng.int(2, 4) * 5 : 0, salario: salarioPedido(s, alvo, c), anos: rng.int(2, 4) });
    return;
  }
}
/** Atletas guardados que foram para o exterior também são revendidos, disparando cláusulas. */
export function revendasNoExterior(s: EstadoJogo) {
  const cod = s.clubes[s.usuario].pais;
  const fora = Object.keys(s.clubes).filter((id) => s.clubes[id].pais !== cod);
  for (const j of Object.values(s.jogadores)) {
    if (s.clubes[j.clubeId].pais === cod || emprestimoDe(s, j.id)) continue;
    const rng = rngDe(s.seed, 'exterior', s.temporada, j.id);
    if (!rng.chance(0.2)) continue;
    const destino = Array.from({ length: 80 }, () => s.clubes[rng.escolher(fora)]).find((c) => c.id !== j.clubeId && Math.abs(elencoMedio(c.rep) - overall(j)) < 6);
    if (destino) transferir(s, { jogadorId: j.id, para: destino.id, taxa: valorDeMercado(j, s.temporada), parcelas: 1, revendaPct: 0, salario: j.salario, anos: 3 });
  }
}

/* ---------- Busca e olheiros ---------- */
export interface Filtro { pais: string; divisao: number; pos: Posicao | ''; idadeMax: number; valorMax: number; soListados: boolean }
export function buscar(s: EstadoJogo, f: Filtro): Jogador[] {
  return s.ligas[`${f.pais}-${f.divisao}`]
    .flatMap((id) => (id === s.usuario ? [] : elencoDe(s, id)))
    .filter((j) => (!f.pos || j.pos === f.pos) && j.idade <= f.idadeMax && valorDeMercado(j, s.temporada) <= f.valorMax && (!f.soListados || j.listado !== 'nao'))
    .sort((a, b) => overall(b) - overall(a) || (a.id < b.id ? -1 : 1))
    .slice(0, 60);
}
/** Faixa de overall/potencial vista pelo olheiro: quanto melhor, mais estreita. */
export function relatorio(s: EstadoJogo, j: Jogador): { ovr: [number, number]; pot: [number, number] } {
  const o = overall(j);
  if (j.clubeId === s.usuario) return { ovr: [o, o], pot: [Math.max(o, j.potencial - 3), Math.min(99, j.potencial + 3)] };
  const c = s.clubes[s.usuario];
  const larg = Math.max(0, Math.round(9 - (c.staff.olheiro.nivel + c.inst.dados * 0.4) * 0.32));
  const rng = rngDe(s.seed, 'olheiro', j.id);
  const faixa = (v: number, l: number): [number, number] => {
    const ini = v - rng.int(0, l);
    return [limitar(ini, 1, 99), limitar(ini + l, 1, 99)];
  };
  return { ovr: faixa(o, larg), pot: faixa(j.potencial, larg + 3) };
}
export const parcelasPendentes = (s: EstadoJogo, clubeId: string) =>
  s.parcelas.filter((p) => p.de === clubeId || p.para === clubeId).sort((a, b) => abs(a.vence) - abs(b.vence));
