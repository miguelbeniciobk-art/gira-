import { limitar } from './rng';
import { arredondar, dinheiroDe } from './jogador';
import { divisaoDe } from './calendario';
import { mensagem } from './mensagens';
import { INSTALACOES, RODADAS, type CategoriaCaixa, type Clube, type EstadoJogo } from './tipos';

export const euros = (v: number): string => {
  const a = Math.abs(v);
  const f = (n: number, c: number) => n.toFixed(c).replace('.', ',');
  const t = a >= 1e9 ? f(a / 1e9, 2) + ' bi' : a >= 1e6 ? f(a / 1e6, a >= 1e8 ? 0 : 1) + ' mi' : a >= 1e4 ? f(a / 1e3, 0) + ' mil' : f(a, 0);
  return `${v < 0 ? '-' : ''}€ ${t}`.replaceAll(' ', '\u00a0');
};

/** Receita anual esperada para uma reputação. */
export const receitaBase = (rep: number, cod: string) => 0.8e6 * Math.exp(rep * 0.07) * dinheiroDe(cod);
/** Valor mensal convertido em custo por rodada (12 meses em 38 rodadas). */
export const porRodada = (mensal: number) => (mensal * 12) / RODADAS;

export const FPF: Record<number, { teto: number; multa: number }> = {
  1: { teto: 0.7, multa: 0.3 }, 2: { teto: 0.75, multa: 0.2 }, 3: { teto: 0.8, multa: 0.1 },
};

/** Único ponto por onde o dinheiro entra (+) ou sai (-). */
export function lancar(s: EstadoJogo, clubeId: string, cat: CategoriaCaixa, valor: number) {
  s.clubes[clubeId].fin.saldo += Math.round(valor);
  if (clubeId === s.usuario) s.caixa[cat] += Math.round(valor);
}

/** Parte do salário que o clube paga (considera empréstimos). */
export function folhaMensal(s: EstadoJogo, c: Clube): number {
  if (!c.elenco.length) return (receitaBase(c.rep, c.pais) * 0.5) / 12;
  let total = 0;
  for (const id of c.elenco) total += s.jogadores[id].salario;
  for (const e of s.emprestimos) {
    const sal = s.jogadores[e.jogadorId]?.salario ?? 0;
    if (e.tomador === c.id) total -= sal * (1 - e.pctSalario / 100);
    if (e.dono === c.id) total += sal * (1 - e.pctSalario / 100);
  }
  return Math.round(total);
}
export const comissaoMensal = (c: Clube) => Object.values(c.staff).reduce((t, m) => t + m.salario, 0);

/** Patrocínio é turbinado pela instalação corporativa. */
export const patrocinioReal = (c: Clube) => c.fin.patrocinio * (1 + (c.inst.corporativo - 10) * 0.012);
export function operacaoAnual(c: Clube): number {
  const niveis = INSTALACOES.reduce((t, k) => t + c.inst[k], 0) / INSTALACOES.length;
  return receitaBase(c.rep, c.pais) * (0.2 + niveis * 0.006 + (c.estadio.posse === 'proprio' ? 0 : 0.02));
}

/** Público esperado: reputação, fase, adversário e preço do ingresso. */
export function publicoEsperado(c: Clube, adversario: Clube | null): number {
  const e = c.estadio;
  const justo = Math.max(2, (5 + c.rep * 0.55) * Math.sqrt(dinheiroDe(c.pais)));
  const forma = c.forma.reduce((t, r) => t + (r === 'V' ? 0.025 : r === 'D' ? -0.02 : 0), 0);
  const visita = adversario ? (adversario.rep - c.rep) * 0.003 : 0;
  const preco = Math.pow(justo / Math.max(1, e.ingresso), 0.9);
  const conforto = 0.92 + 0.08 * (e.assentos / e.capacidade);
  const taxa = limitar((0.62 + c.rep * 0.003 + forma + visita) * preco * conforto, 0.05, 1);
  const emObra = e.obras[0]?.tipo === 'expansao' ? 0.9 : 1;
  return Math.round(e.capacidade * emObra * taxa);
}
export const receitaProjetada = (c: Clube) =>
  c.fin.tv + patrocinioReal(c) + publicoEsperado(c, null) * c.estadio.ingresso * (RODADAS / 2);

export const indiceFpf = (s: EstadoJogo, c: Clube) => ((folhaMensal(s, c) + comissaoMensal(c)) * 12) / receitaProjetada(c);

export function orcamentoInicial(c: Clube): number {
  return arredondar(Math.max(0, c.fin.saldo) * (0.25 + c.dir.ambicao * 0.015));
}

export function atualizarStatus(s: EstadoJogo, c: Clube) {
  const despesaMes = folhaMensal(s, c) + comissaoMensal(c) + operacaoAnual(c) / 12;
  const meses = c.fin.saldo / despesaMes;
  c.fin.status = c.fin.saldo < 0 ? 'Crise' : meses < 1 ? 'Apertado' : meses < 3.5 ? 'Estável' : meses < 8 ? 'Saudável' : 'Rico';
}

/** Receitas e despesas de uma rodada. `publico` só existe para quem jogou em casa. */
export function fecharCaixa(s: EstadoJogo, c: Clube, publico: number) {
  lancar(s, c.id, 'tv', c.fin.tv / RODADAS);
  lancar(s, c.id, 'patrocinio', patrocinioReal(c) / RODADAS);
  if (publico) lancar(s, c.id, 'bilheteria', publico * c.estadio.ingresso);
  lancar(s, c.id, 'folha', -porRodada(folhaMensal(s, c)));
  lancar(s, c.id, 'comissao', -porRodada(comissaoMensal(c)));
  lancar(s, c.id, 'operacao', -operacaoAnual(c) / RODADAS);
  // Juros de 6% ao ano mais 10% de amortização.
  lancar(s, c.id, 'juros', -(c.fin.divida * 0.16) / RODADAS);
  c.fin.divida = Math.max(0, Math.round(c.fin.divida * (1 - 0.1 / RODADAS)));
  atualizarStatus(s, c);
}

/** Fiscalização do Fair Play Financeiro, a cada 4 rodadas, no clube do usuário. */
export function fiscalizarFpf(s: EstadoJogo) {
  const c = s.clubes[s.usuario];
  const regra = FPF[divisaoDe(s, c.id)];
  const indice = indiceFpf(s, c);
  if (indice <= regra.teto) {
    if (c.fin.embargo) mensagem(s, 'financas', 'Embargo suspenso', 'A folha voltou ao limite do Fair Play. O clube pode contratar de novo.');
    c.fin.embargo = false;
    c.fin.infracoesFpf = 0;
    return;
  }
  const excesso = (indice - regra.teto) * receitaProjetada(c);
  const multa = Math.round((excesso * regra.multa) / 9);
  lancar(s, c.id, 'multas', -multa);
  c.fin.infracoesFpf++;
  if (c.fin.infracoesFpf >= 3) c.fin.embargo = true;
  mensagem(s, 'financas', `Multa do Fair Play: ${euros(multa)}`,
    `Folha e comissão consomem ${Math.round(indice * 100)}% da receita; o teto da divisão é ${regra.teto * 100}%. ` +
    (c.fin.embargo ? 'Terceira infração: o clube está proibido de contratar até se regularizar.' : `Infração ${c.fin.infracoesFpf} de 3.`));
}
