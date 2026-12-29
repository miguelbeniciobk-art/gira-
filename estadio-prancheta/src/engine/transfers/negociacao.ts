import type { Comando, Contra, Estado, Jogador, Negociacao } from '../core/tipos';
import { dinheiro, limitar, redondo } from '../core/util';
import { fluxo, hash } from '../core/rng';
import { mensagem, nomeClube, nomeJogador } from '../core/mensagens';
import { folhaMensal, limiteFolhaMensal, statusFinanceiro } from '../economy/financas';
import { lancar } from '../economy/lancar';
import { buscarJogador, elencoDe } from '../players/externos';
import { chaveJanela, janelaAberta, materializar, MAX_ELENCO, MIN_ELENCO, precoPedido, principais, salarioExigido } from './base';
import { dividir, emprestar, liberar, revalorizar, transferir } from './transferir';

export type Retorno = { ok: true; texto: string } | { ok: false; erro: string } | { ok: true; texto: string; contra: Contra };
const erro = (m: string): Retorno => ({ ok: false, erro: m });
const ok = (texto: string): Retorno => ({ ok: true, texto });

export function negociacaoDe(e: Estado, id: string): Negociacao {
  const n = e.negociacoes[id];
  return n && n.janela === chaveJanela(e) ? n : { recusas: 0, encerrada: false, janela: chaveJanela(e), contra: null };
}
function recusar(e: Estado, id: string, motivo: string): Retorno {
  const n = negociacaoDe(e, id);
  const recusas = n.recusas + 1;
  e.negociacoes[id] = { ...n, recusas, encerrada: recusas >= 3, contra: null };
  return erro(recusas >= 3 ? `${motivo} Foram três recusas: a negociação está encerrada nesta janela.` : `${motivo} (recusa ${recusas}/3)`);
}
/** Motivo que impede o usuário de contratar agora, ou null. Também usado pela interface para explicar bloqueios. */
export function bloqueioContratacao(e: Estado, precisaJanela = true): string | null {
  const c = e.clubes[e.usuario.clube]!;
  if (e.fase === 'partida') return 'Termine a partida antes de negociar';
  if (e.fase === 'demitido') return 'Você está sem clube';
  if (c.fin.bloqueado) return 'A fiscalização financeira bloqueou novas contratações até a regularização';
  if (precisaJanela && (e.fase !== 'rodada' || !janelaAberta(e.rodada))) return 'A janela de transferências está fechada (abre nas rodadas 1–6 e 19–23)';
  if (principais(e, c.id).length >= MAX_ELENCO) return `O elenco já tem ${MAX_ELENCO} atletas`;
  return null;
}
const folhaCabe = (e: Estado, extra: number): string | null => {
  const c = e.clubes[e.usuario.clube]!, f = folhaMensal(e, c.id) + extra, teto = limiteFolhaMensal(c.fin) * 1.1;
  return f > teto ? `A diretoria vetou: a folha iria a ${dinheiro(f)}/mês, acima do limite de ${dinheiro(teto)}` : null;
};
const termosValidos = (salario: number, anos: number): string | null => (!(Number.isFinite(salario) && salario > 0) ? 'Informe um salário válido' : !(Number.isInteger(anos) && anos >= 1 && anos <= 5) ? 'O contrato deve ter de 1 a 5 temporadas' : null);

export function proporCompra(e: Estado, c: Extract<Comando, { tipo: 'proporCompra' }>): Retorno {
  const meu = e.usuario.clube, b = bloqueioContratacao(e);
  if (b) return erro(b);
  const j = buscarJogador(e, c.jogador);
  if (!j) return erro('Atleta não encontrado');
  if (j.clube === meu) return erro('O atleta já é seu');
  if (j.clube < 0) return erro('O atleta está livre: ofereça um contrato direto');
  if (j.emprestimo) return erro('O atleta está emprestado e não pode ser vendido agora');
  if (j.base) return erro('O clube não negocia atletas da base');
  const n = negociacaoDe(e, j.id);
  if (n.encerrada) return erro('Negociação encerrada nesta janela após três recusas');
  if (!(Number.isFinite(c.valor) && c.valor >= 0)) return erro('Valor inválido');
  if (!(Number.isInteger(c.parcelas) && c.parcelas >= 1 && c.parcelas <= 4)) return erro('O pagamento pode ser dividido em 1 a 4 vezes');
  if (!(Number.isFinite(c.revendaPct) && c.revendaPct >= 0 && c.revendaPct <= 40)) return erro('O percentual de revenda vai de 0 a 40%');
  const t = termosValidos(c.salario, c.anos);
  if (t) return erro(t);
  const fin = e.clubes[meu]!.fin, entrada = dividir(Math.round(c.valor), c.parcelas)[0]!;
  if (c.valor > fin.orcamento) return erro(`O orçamento de transferências é de ${dinheiro(fin.orcamento)}`);
  if (entrada > fin.saldo) return erro(`Saldo insuficiente para a entrada de ${dinheiro(entrada)}`);
  const fo = folhaCabe(e, c.salario);
  if (fo) return erro(fo);
  if (elencoDe(e, j.clube).filter((x) => !x.base).length <= 18) return erro('O clube tem elenco curto e não negocia ninguém');
  if (e.reputacao[meu]! < j.ovr - 11) return recusar(e, j.id, `${nomeJogador(j)} não quer jogar em um clube deste porte.`);
  const pedido = precoPedido(e, j), sal = salarioExigido(e, j, meu);
  const efetivo = c.valor * (1 - 0.035 * (c.parcelas - 1)) + j.valor * (c.revendaPct / 100) * (j.idade < 24 ? 0.45 : 0.2);
  const k = n.contra, aceitaContra = !!k && c.valor >= k.valor && c.parcelas <= k.parcelas && c.revendaPct >= k.revendaPct && c.salario >= k.salario;
  if ((efetivo >= pedido * 0.98 && c.salario >= sal * 0.98) || aceitaContra) {
    const de = j.clube, m = materializar(e, j.id)!;
    transferir(e, m, meu, c);
    delete e.negociacoes[j.id];
    return ok(`${nomeJogador(j)} é seu! ${nomeClube(e, de)} aceitou ${dinheiro(c.valor)}${c.parcelas > 1 ? ` em ${c.parcelas} vezes` : ''}.`);
  }
  if (efetivo < pedido * 0.68) return recusar(e, j.id, `${nomeClube(e, j.clube)} considerou a oferta muito baixa.`);
  if (c.salario < sal * 0.7) return recusar(e, j.id, `${nomeJogador(j)} recusou o salário oferecido.`);
  const falta = Math.max(0, pedido - (efetivo - c.valor));
  const contra: Contra = { valor: redondo(Math.max(c.valor, falta * 1.005)), parcelas: c.parcelas, revendaPct: c.revendaPct, salario: Math.max(Math.round(c.salario), sal), anos: c.anos, motivo: efetivo < pedido * 0.98 && c.salario < sal * 0.98 ? 'O clube quer mais dinheiro e o atleta, mais salário' : efetivo < pedido * 0.98 ? 'O clube quer um valor maior' : 'O atleta quer um salário maior' };
  e.negociacoes[j.id] = { ...n, contra };
  return { ok: true, texto: `Contraproposta: ${dinheiro(contra.valor)} e salário de ${dinheiro(contra.salario)}/mês. ${contra.motivo}.`, contra };
}

export function proporEmprestimo(e: Estado, c: Extract<Comando, { tipo: 'proporEmprestimo' }>): Retorno {
  const meu = e.usuario.clube, b = bloqueioContratacao(e);
  if (b) return erro(b);
  const j = buscarJogador(e, c.jogador);
  if (!j || j.clube === meu || j.clube < 0 || j.emprestimo || j.base) return erro('Esse atleta não pode ser emprestado a você');
  if (!(c.salarioPct >= 0 && c.salarioPct <= 100)) return erro('O percentual de salário vai de 0 a 100');
  if (!(Number.isFinite(c.opcaoCompra) && c.opcaoCompra >= 0)) return erro('Opção de compra inválida');
  const n = negociacaoDe(e, j.id);
  if (n.encerrada) return erro('Negociação encerrada nesta janela após três recusas');
  const fo = folhaCabe(e, (j.salario * c.salarioPct) / 100);
  if (fo) return erro(fo);
  if (elencoDe(e, j.clube).filter((x) => !x.base).length <= 18) return erro('O clube tem elenco curto e não empresta ninguém');
  if (e.reputacao[meu]! < j.ovr - 11) return recusar(e, j.id, `${nomeJogador(j)} não quer jogar em um clube deste porte.`);
  if (j.ovr > e.forca[j.clube]! + 1 && !j.listado) return recusar(e, j.id, `${nomeClube(e, j.clube)} conta com ${j.sobrenome} e não o empresta.`);
  const domestico = !!e.clubes[j.clube];
  if (domestico && !c.aceitaVeto && j.ovr > e.reputacao[meu]! - 2) return recusar(e, j.id, `${nomeClube(e, j.clube)} exige veto para o atleta não o enfrentar.`);
  const minimo = j.idade <= 22 ? 30 : 60;
  if (c.salarioPct < minimo) return recusar(e, j.id, `O clube exige que você pague ao menos ${minimo}% do salário.`);
  if (c.opcaoCompra > 0 && c.opcaoCompra < precoPedido(e, j) * 0.95) return recusar(e, j.id, `A opção de compra precisa ser de pelo menos ${dinheiro(redondo(precoPedido(e, j) * 0.95))}.`);
  const m = materializar(e, j.id)!;
  const fim = c.ateFim || e.rodada >= 19;
  emprestar(e, m, meu, { salarioPct: Math.round(c.salarioPct), ateTemporada: e.temporada, ateRodada: fim ? 38 : 19, opcaoCompra: Math.round(c.opcaoCompra), veto: c.aceitaVeto });
  return ok(`${nomeJogador(j)} chega por empréstimo até ${fim ? 'o fim da temporada' : 'a rodada 19'}.`);
}
export function exercerOpcao(e: Estado, id: string): Retorno {
  const j = e.jogadores[id], meu = e.usuario.clube, b = bloqueioContratacao(e, false);
  if (b) return erro(b);
  if (!j || j.clube !== meu || !j.emprestimo || j.emprestimo.opcaoCompra <= 0) return erro('Não há opção de compra para este atleta');
  const v = j.emprestimo.opcaoCompra, fin = e.clubes[meu]!.fin, sal = Math.max(j.salario, salarioExigido(e, j, meu));
  if (v > fin.saldo) return erro(`Saldo insuficiente para a opção de ${dinheiro(v)}`);
  const fo = folhaCabe(e, sal - (j.salario * j.emprestimo.salarioPct) / 100);
  if (fo) return erro(fo);
  const dono = j.emprestimo.dono;
  lancar(e, -v, 'transferencia', { clube: meu, desc: `Opção de compra de ${nomeJogador(j)}` });
  lancar(e, v, 'venda', { clube: dono, desc: `Opção de compra de ${nomeJogador(j)}` });
  // A venda por opção também aciona cláusulas de revenda anteriores.
  for (const c of j.revenda) if (c.clube !== dono) { const p = Math.round((v * c.pct) / 100); lancar(e, -p, 'transferencia', { clube: dono, desc: `Repasse de revenda de ${nomeJogador(j)}` }); lancar(e, p, 'venda', { clube: c.clube, desc: `Repasse de revenda de ${nomeJogador(j)}` }); }
  fin.orcamento = Math.max(0, fin.orcamento - v);
  j.revenda = []; j.emprestimo = null; j.salario = sal; j.contratoAte = e.temporada + 2;
  revalorizar(e, j);
  return ok(`Opção exercida: ${nomeJogador(j)} é definitivamente do clube.`);
}
export function contratarLivre(e: Estado, id: string, salario: number, anos: number): Retorno {
  const b = bloqueioContratacao(e, false), j = e.jogadores[id];
  if (b) return erro(b);
  if (!j || j.clube >= 0) return erro('O atleta não está livre');
  const t = termosValidos(salario, anos) ?? folhaCabe(e, salario);
  if (t) return erro(t);
  if (negociacaoDe(e, id).encerrada) return erro('Negociação encerrada nesta janela após três recusas');
  if (e.reputacao[e.usuario.clube]! < j.ovr - 11) return recusar(e, id, `${nomeJogador(j)} espera propostas de clubes maiores.`);
  const s = salarioExigido(e, j, e.usuario.clube) * 0.95;
  if (salario < s) return recusar(e, id, `${nomeJogador(j)} pede cerca de ${dinheiro(redondo(s))}/mês.`);
  transferir(e, j, e.usuario.clube, { valor: 0, parcelas: 1, revendaPct: 0, salario, anos });
  return ok(`${nomeJogador(j)} assinou por ${anos} temporada(s).`);
}
export function renovar(e: Estado, id: string, salario: number, anos: number): Retorno {
  const j = e.jogadores[id], meu = e.usuario.clube;
  if (!j || j.clube !== meu || j.base) return erro('O atleta não está no elenco principal');
  if (j.emprestimo) return erro('O contrato pertence ao clube que o emprestou');
  const t = termosValidos(salario, anos) ?? folhaCabe(e, salario - j.salario);
  if (t) return erro(t);
  const k = `r-${id}`;
  if (negociacaoDe(e, k).encerrada) return erro('O atleta encerrou as conversas nesta janela após três recusas');
  if (j.moral < 25) return recusar(e, k, `${nomeJogador(j)} está insatisfeito e não quer renovar.`);
  const s = salarioExigido(e, j, meu, true);
  if (salario < s * 0.99) return recusar(e, k, `${nomeJogador(j)} pede ao menos ${dinheiro(s)}/mês.`);
  if (j.idade >= 33 && anos > 2) return recusar(e, k, 'Aos 33 anos ou mais, o atleta aceita no máximo 2 temporadas.');
  j.salario = Math.round(salario);
  j.contratoAte = e.temporada + anos - (e.fase === 'entressafra' ? 0 : 1);
  j.moral = limitar(j.moral + 6, 1, 100);
  revalorizar(e, j);
  delete e.negociacoes[k];
  return ok(`${nomeJogador(j)} renovou até ${j.contratoAte}.`);
}
export const multaRescisao = (e: Estado, j: Jogador): number => redondo(j.salario * 12 * Math.max(0.25, j.contratoAte - e.temporada + 1 - (e.rodada - 1) / 38) * 0.45);
export function rescindir(e: Estado, id: string): Retorno {
  const j = e.jogadores[id], meu = e.usuario.clube;
  if (!j || j.clube !== meu || j.base) return erro('O atleta não está no elenco principal');
  if (j.emprestimo) return erro('Atleta emprestado: aguarde o fim do vínculo');
  if (principais(e, meu).length <= MIN_ELENCO) return erro(`O elenco não pode ter menos de ${MIN_ELENCO} atletas`);
  const v = multaRescisao(e, j);
  if (e.clubes[meu]!.fin.saldo < v) return erro(`Saldo insuficiente para a multa de ${dinheiro(v)}`);
  lancar(e, -v, 'rescisao', { clube: meu, desc: `Rescisão de ${nomeJogador(j)}` });
  liberar(e, j);
  return ok(`Contrato de ${nomeJogador(j)} rescindido por ${dinheiro(v)}.`);
}
/** Oferece um atleta por empréstimo; um clube menor com carência na posição pode aceitar. */
export function oferecerEmprestimo(e: Estado, id: string, salarioPct: number, veto: boolean): Retorno {
  const j = e.jogadores[id], meu = e.usuario.clube;
  if (e.fase !== 'rodada' || !janelaAberta(e.rodada)) return erro('A janela de transferências está fechada (abre nas rodadas 1–6 e 19–23)');
  if (!j || j.clube !== meu || j.base) return erro('O atleta não está no elenco principal');
  if (j.emprestimo) return erro('O atleta já está emprestado a você');
  if (principais(e, meu).length <= MIN_ELENCO) return erro(`O elenco não pode ter menos de ${MIN_ELENCO} atletas`);
  if (!(salarioPct >= 0 && salarioPct <= 100)) return erro('O percentual de salário vai de 0 a 100');
  const interessados = Object.values(e.clubes).filter((c) => c.id !== meu && !c.fin.bloqueado && principais(e, c.id).length < 30 && j.ovr >= e.forca[c.id]! - 5 && j.ovr <= e.forca[c.id]! + 9 && (j.salario * salarioPct * 12) / 100 < c.fin.receitaBase * 0.05 && statusFinanceiro(c.fin) !== 'crise');
  if (!interessados.length) return erro('Nenhum clube se interessou nessas condições. Reduza a parte do salário paga por eles.');
  const c = fluxo(e.seed, e.temporada, e.rodada, 'emprestimo-oferta', id).pick(interessados);
  emprestar(e, j, c.id, { salarioPct: Math.round(salarioPct), ateTemporada: e.temporada, ateRodada: 38, opcaoCompra: 0, veto });
  return ok(`${nomeClube(e, c.id)} recebe ${nomeJogador(j)} até o fim da temporada, pagando ${Math.round(salarioPct)}% do salário.`);
}

export function responderProposta(e: Estado, id: number, resposta: 'aceitar' | 'recusar' | 'contrapor', valor?: number): Retorno {
  const p = e.propostas.find((x) => x.id === id);
  if (!p) return erro('A proposta expirou');
  const j = e.jogadores[p.jogador];
  const tirar = (): void => { e.propostas = e.propostas.filter((x) => x.id !== id); };
  if (!j || j.clube !== e.usuario.clube) { tirar(); return erro('O atleta não está mais no clube'); }
  if (resposta === 'recusar') {
    tirar();
    if (j.personalidade === 'ambicioso' && e.reputacao[p.clube]! > e.reputacao[j.clube]! + 3) { j.moral = limitar(j.moral - 10, 1, 100); return ok(`Proposta recusada. ${j.sobrenome} queria a transferência e ficou chateado.`); }
    return ok('Proposta recusada.');
  }
  if (principais(e, j.clube).length <= MIN_ELENCO) return erro(`O elenco não pode ter menos de ${MIN_ELENCO} atletas`);
  if (resposta === 'contrapor') {
    if (!(valor && Number.isFinite(valor) && valor > 0)) return erro('Informe um valor');
    const teto = p.valor * (1.03 + (hash(e.seed, 0, 0, 'teto', p.id) % 1000) / 1000 * 0.35);
    if (p.contrapropostas >= 3 || valor > teto * 1.5) { tirar(); return ok(`${nomeClube(e, p.clube)} desistiu do negócio.`); }
    if (valor > teto) { p.contrapropostas++; p.valor = Math.max(p.valor, redondo((p.valor + teto) / 2)); return ok(`${nomeClube(e, p.clube)} não chega a esse valor, mas subiu para ${dinheiro(p.valor)}.`); }
    p.valor = Math.round(valor);
  }
  const comprador = e.clubes[p.clube];
  if (comprador && comprador.fin.saldo < dividir(p.valor, p.parcelas)[0]!) { tirar(); return erro('O comprador ficou sem recursos e retirou a proposta'); }
  if (p.tipo === 'emprestimo') emprestar(e, j, p.clube, { salarioPct: p.salarioPct, ateTemporada: e.temporada, ateRodada: 38, opcaoCompra: p.opcaoCompra, veto: p.veto });
  else transferir(e, j, p.clube, { valor: p.valor, parcelas: p.parcelas, revendaPct: p.revendaPct, salario: salarioExigido(e, j, p.clube), anos: 3 });
  tirar();
  return ok(p.tipo === 'emprestimo' ? `${nomeJogador(j)} emprestado a ${nomeClube(e, p.clube)}.` : `${nomeJogador(j)} vendido a ${nomeClube(e, p.clube)} por ${dinheiro(p.valor)}.`);
}
export function avisarProposta(e: Estado, id: number): void {
  const p = e.propostas.find((x) => x.id === id)!, j = e.jogadores[p.jogador]!;
  mensagem(e, 'proposta', `Proposta por ${j.sobrenome}`, `${nomeClube(e, p.clube)} oferece ${p.tipo === 'compra' ? `${dinheiro(p.valor)}${p.parcelas > 1 ? ` em ${p.parcelas} vezes` : ''}` : `empréstimo pagando ${p.salarioPct}% do salário`} por ${nomeJogador(j)} (valor de mercado: ${dinheiro(j.valor)}). A oferta vale até a rodada ${p.expiraR}.`, { jogador: j.id, clube: p.clube, acoes: [{ rotulo: 'Aceitar', comando: { tipo: 'responderProposta', id, resposta: 'aceitar' } }, { rotulo: 'Recusar', comando: { tipo: 'responderProposta', id, resposta: 'recusar' } }] });
}
