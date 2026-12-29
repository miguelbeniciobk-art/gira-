import { INSTALACOES, type Clube, type Estado, type Financas, type StatusFinanceiro } from '../core/tipos';
import { dinheiro, limitar, redondo } from '../core/util';
import { mensagem } from '../core/mensagens';
import { aluguelAnual, manutencaoAnual } from '../clubs/estadio';
import { nivelPorForca } from '../clubs/comissao';
import { PAISES } from '../world/paises';
import { lancar } from './lancar';

export const RODADAS_ANO = 38;
export const PARTES = { tv: 0.3, patrocinio: 0.25, comercial: 0.12, premiacao: 0.08 } as const;

/** Folha mensal de todos os clubes, com o rateio dos empréstimos. */
export function folhas(e: Estado): Map<number, number> {
  const m = new Map<number, number>();
  const add = (c: number, v: number): void => { m.set(c, (m.get(c) ?? 0) + v); };
  for (const id in e.jogadores) {
    const j = e.jogadores[id]!;
    if (j.clube < 0) continue;
    if (j.emprestimo) { add(j.clube, (j.salario * j.emprestimo.salarioPct) / 100); add(j.emprestimo.dono, (j.salario * (100 - j.emprestimo.salarioPct)) / 100); } else add(j.clube, j.salario);
  }
  return m;
}
export const folhaMensal = (e: Estado, clube: number): number => Math.round(folhas(e).get(clube) ?? 0);
export const folhaComissao = (c: Clube): number => Object.values(c.comissao).reduce((s, p) => s + (p?.salario ?? 0), 0);
export const LIMITE_FOLHA = 0.7;
export const limiteFolhaMensal = (f: Financas): number => (f.receitaBase * LIMITE_FOLHA) / 12;

export function statusFinanceiro(f: Financas): StatusFinanceiro {
  const x = (f.saldo - f.divida * 0.6) / Math.max(1, f.receitaBase);
  return x > 0.6 ? 'rico' : x > 0.25 ? 'saudavel' : x > 0.05 ? 'estavel' : x > -0.12 ? 'apertado' : 'crise';
}
const custoInstalacao = (nivel: number, mult: number): number => nivel * nivel * 4700 * mult;
export function despesasFixasAnuais(c: Clube, mult: number): { manutencao: number; medico: number; comissao: number; aluguel: number } {
  return {
    manutencao: manutencaoAnual(c.estadio) + INSTALACOES.filter((i) => i !== 'medico').reduce((s, i) => s + custoInstalacao(c.instalacoes[i], mult), 0),
    medico: custoInstalacao(c.instalacoes.medico, mult) * 1.5, comissao: folhaComissao(c) * 12, aluguel: aluguelAnual(c.estadio),
  };
}
export function receitasFixasAnuais(e: Estado, c: Clube): { tv: number; patrocinio: number; comercial: number } {
  const corp = 1 + (c.instalacoes.corporativo - nivelPorForca(e.reputacao[c.id]!)) * 0.015, R = c.fin.receitaBase;
  return { tv: R * PARTES.tv, patrocinio: R * PARTES.patrocinio * corp, comercial: R * PARTES.comercial * corp * (0.7 + c.torcida.humor / 200) * (1 + c.estadio.modernizacao * 0.02 + c.estadio.iluminacao * 0.01) };
}

/** Etapa "Finanças": receitas recorrentes, bilheteria da rodada, salários, custos fixos e juros. */
export function processarFinancas(e: Estado): void {
  const f = folhas(e), mult = PAISES[e.pais]!.multFinanceiro;
  const jogos = e.resultados[e.resultados.length - 1];
  const publico = new Map<number, number>();
  if (jogos && jogos.t === e.temporada && jogos.r === e.rodada) for (const j of jogos.jogos) publico.set(j.casa, j.publico);
  for (const k in e.clubes) {
    const c = e.clubes[k]!, id = c.id, r = receitasFixasAnuais(e, c), d = despesasFixasAnuais(c, mult);
    lancar(e, r.tv / RODADAS_ANO, 'tv', { clube: id, desc: 'Direitos de transmissão' });
    lancar(e, r.patrocinio / RODADAS_ANO, 'patrocinio', { clube: id, desc: 'Patrocinadores' });
    lancar(e, r.comercial / RODADAS_ANO, 'comercial', { clube: id, desc: 'Lojas e licenciamento' });
    const pub = publico.get(id);
    if (pub !== undefined) lancar(e, pub * c.estadio.preco, 'bilheteria', { clube: id, desc: `Bilheteria: ${pub.toLocaleString('pt-BR')} pagantes` });
    lancar(e, (-(f.get(id) ?? 0) * 12) / RODADAS_ANO, 'salarios', { clube: id, desc: 'Folha de atletas' });
    lancar(e, -d.comissao / RODADAS_ANO, 'comissao', { clube: id, desc: 'Comissão técnica' });
    lancar(e, -(d.manutencao + d.aluguel) / RODADAS_ANO, 'manutencao', { clube: id, desc: d.aluguel ? 'Manutenção e aluguel do estádio' : 'Manutenção' });
    lancar(e, -d.medico / RODADAS_ANO, 'medico', { clube: id, desc: 'Departamento médico' });
    const juros = (c.fin.divida * 0.14 + Math.max(0, -c.fin.saldo) * 0.22) / RODADAS_ANO;
    lancar(e, -juros, 'juros', { clube: id, desc: 'Juros sobre dívidas' });
    c.fin.fluxo.push(c.fin.saldo);
    if (c.fin.fluxo.length > 77) c.fin.fluxo.shift();
    if (id !== e.usuario.clube && c.fin.divida > 0 && c.fin.saldo > c.fin.receitaBase * 0.3) amortizar(e, id, Math.min(c.fin.divida, c.fin.receitaBase * 0.02));
  }
}
export function amortizar(e: Estado, clube: number, valor: number): void {
  const v = Math.round(valor);
  e.clubes[clube]!.fin.divida -= v;
  lancar(e, -v, 'amortizacao', { clube, desc: 'Amortização de dívida' });
}

/** Etapa "Fiscalização": a cada 4 rodadas. Três infrações seguidas bloqueiam contratações até uma vistoria regular. */
export function fiscalizar(e: Estado): void {
  if (e.rodada % 4 !== 0) return;
  const f = folhas(e);
  for (const k in e.clubes) {
    const c = e.clubes[k]!, fin = c.fin, motivos: string[] = [];
    const folha = f.get(c.id) ?? 0, teto = limiteFolhaMensal(fin);
    if (folha > teto) motivos.push(`folha de ${dinheiro(folha)} acima do teto de ${dinheiro(teto)}`);
    if (fin.saldo < -0.05 * fin.receitaBase) motivos.push('saldo negativo além do tolerado');
    if (fin.divida > 0.6 * fin.receitaBase) motivos.push('endividamento excessivo');
    const ok = motivos.length === 0, meu = c.id === e.usuario.clube;
    fin.ultimaFiscalizacao = { t: e.temporada, r: e.rodada, ok, motivo: ok ? 'Contas regulares' : motivos.join('; ') };
    if (ok) {
      if (fin.bloqueado && meu) mensagem(e, 'fiscalizacao', 'Contas regularizadas', 'A fiscalização aprovou as contas e liberou novas contratações.');
      fin.infracoes = 0; fin.bloqueado = false;
      continue;
    }
    fin.infracoes++;
    if (fin.infracoes >= 3) { fin.bloqueado = true; lancar(e, -redondo(fin.receitaBase * 0.004), 'multa', { clube: c.id, desc: 'Multa da fiscalização financeira' }); }
    if (meu) mensagem(e, 'fiscalizacao', fin.bloqueado ? 'Contratações bloqueadas' : `Infração financeira ${fin.infracoes}/3`, `A fiscalização apontou: ${motivos.join('; ')}. ${fin.bloqueado ? 'O clube não pode contratar até passar em uma vistoria.' : 'Três infrações seguidas bloqueiam contratações.'}`);
  }
}

/** Etapa "Parcelas": paga tudo que venceu até a rodada atual. Obrigações sobrevivem à virada de temporada. */
export function pagarParcelas(e: Estado): void {
  const vence = (p: { t: number; r: number }): boolean => p.t < e.temporada || (p.t === e.temporada && p.r <= e.rodada);
  const restam = [];
  for (const p of e.parcelas) {
    if (!vence(p)) { restam.push(p); continue; }
    lancar(e, -p.valor, 'parcela', { clube: p.devedor, desc: p.desc });
    lancar(e, p.valor, 'parcela', { clube: p.credor, desc: p.desc });
  }
  e.parcelas = restam;
}
export function agendar(t: number, r: number, passos: number): { t: number; r: number } {
  const total = r + passos;
  return { t: t + Math.floor((total - 1) / 38), r: ((total - 1) % 38) + 1 };
}
export const limiteCredito = (f: Financas): number => Math.max(0, redondo(f.receitaBase * 0.5 - f.divida));

export function fecharBalanco(e: Estado, c: Clube): void {
  const f = c.fin, v = Object.values(f.categorias) as number[];
  f.balancos.push({ t: e.temporada, saldoInicial: f.saldoInicial, saldoFinal: f.saldo, receitas: v.filter((x) => x > 0).reduce((a, b) => a + b, 0), despesas: v.filter((x) => x < 0).reduce((a, b) => a + b, 0), categorias: { ...f.categorias } });
  if (f.balancos.length > 60) f.balancos.shift();
  f.categorias = {};
  f.saldoInicial = f.saldo;
  f.livro = f.livro.filter((l) => l.t >= e.temporada);
}
export const orcamentoAnual = (f: Financas, ousadia: number): number => redondo(limitar(f.saldo - f.receitaBase * 0.12, 0, f.receitaBase * 2) * ousadia);
