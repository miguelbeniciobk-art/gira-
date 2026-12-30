import { comissaoMensal, euros, folhaMensal, FPF, indiceFpf, receitaProjetada } from '../../engine/financas';
import { divisaoDe } from '../../engine/calendario';
import { CATEGORIAS_CAIXA, type CategoriaCaixa } from '../../engine/tipos';
import { enviar, useJogo } from '../loja';
import { Botao, Medidor, Painel, pct } from '../comum';

export const NOME_CAIXA: Record<CategoriaCaixa, string> = {
  bilheteria: 'Bilheteria', tv: 'TV', patrocinio: 'Patrocínio', vendas: 'Venda de jogadores', premios: 'Premiação', folha: 'Salários dos jogadores', comissao: 'Comissão técnica',
  operacao: 'Operação e manutenção', juros: 'Dívida e juros', compras: 'Compra de jogadores', obras: 'Obras', multas: 'Multas',
};
export function Caixa({ caixa }: { caixa: Record<CategoriaCaixa, number> }) {
  const linhas = CATEGORIAS_CAIXA.filter((k) => caixa[k] !== 0);
  const max = Math.max(1, ...linhas.map((k) => Math.abs(caixa[k])));
  const total = linhas.reduce((t, k) => t + caixa[k], 0);
  if (!linhas.length) return <p className="text-fosco">O balanço começa após a primeira rodada.</p>;
  return <><ul className="space-y-2 text-[15px]">{linhas.map((k) => <li key={k}><div className="flex justify-between gap-2"><span>{NOME_CAIXA[k]}</span><span className="num">{caixa[k] > 0 ? '+' : ''}{euros(caixa[k])}</span></div><div className="mt-0.5 h-2 rounded-full bg-papel"><div className="h-full rounded-full" style={{ width: `${(Math.abs(caixa[k]) / max) * 100}%`, background: caixa[k] > 0 ? 'var(--color-campo-2)' : 'var(--color-perigo)' }} /></div></li>)}</ul>
    <p className="mt-3 flex justify-between border-t border-tinta pt-2 font-semibold"><span>Resultado</span><span className="num">{euros(total)}</span></p></>;
}
export function Financas() {
  const s = useJogo();
  const c = s.clubes[s.usuario];
  const f = c.fin;
  const regra = FPF[divisaoDe(s, c.id)];
  const ind = indiceFpf(s, c);
  const min = Math.min(0, ...s.saldos);
  const max = Math.max(1, ...s.saldos);
  const y = (v: number) => 88 - ((v - min) / (max - min || 1)) * 76;
  const x = (i: number) => 4 + (i / Math.max(1, s.saldos.length - 1)) * 292;
  const abate = Math.min(f.divida, Math.max(0, Math.round(f.saldo * 0.25)));
  return (
    <div className="grid items-start gap-3 lg:grid-cols-2">
      <Painel titulo={`Situação: ${f.status}`}>
        <dl className="grid grid-cols-2 gap-3 text-[15px]">{([['Saldo', f.saldo], ['Orçamento de transferências', f.orcamento], ['Folha mensal', folhaMensal(s, c)], ['Comissão mensal', comissaoMensal(c)], ['Receita anual projetada', receitaProjetada(c)], ['Dívida', f.divida]] as const).map(([k, v]) => <div key={k}><dt className="text-fosco">{k}</dt><dd className="num font-placar text-2xl font-bold">{euros(v)}</dd></div>)}</dl>
        {abate > 0 && <Botao className="mt-4" cheio onClick={() => enviar({ t: 'abaterDivida', valor: abate })}>Abater {euros(abate)} da dívida</Botao>}
      </Painel>
      <Painel titulo="Fair Play Financeiro">
        <Medidor rotulo="Folha e comissão sobre a receita" valor={ind * 100} max={regra.teto * 100} ruim={0} texto={`${pct(ind)} de ${pct(regra.teto)}`} />
        <p className="mt-3 text-[15px]">{ind > regra.teto ? <b className="text-perigo">Acima do teto. A próxima fiscalização vai multar o clube.</b> : 'Dentro do limite da divisão.'} A fiscalização ocorre a cada 4 rodadas e a multa é de {pct(regra.multa)} sobre o excesso. Infrações: {f.infracoesFpf} de 3{f.embargo && '. Clube embargado'}.</p>
      </Painel>
      <Painel titulo="Balanço da temporada"><Caixa caixa={s.caixa} /></Painel>
      <Painel titulo="Evolução do saldo">
        {s.saldos.length < 2 ? <p className="text-fosco">O gráfico começa após a primeira rodada.</p> : <><svg viewBox="0 0 300 100" className="w-full" role="img" aria-label={`Saldo foi de ${euros(s.saldos[0])} a ${euros(f.saldo)} em ${s.saldos.length - 1} rodadas`}>
          <path d={`M4 ${y(0)}H296`} stroke="#98a59d" strokeWidth=".6" strokeDasharray="3 3" /><polyline fill="none" stroke="var(--color-campo-2)" strokeWidth="2" strokeLinejoin="round" points={s.saldos.map((v, i) => `${x(i)},${y(v)}`).join(' ')} /><circle cx={x(s.saldos.length - 1)} cy={y(s.saldos.at(-1)!)} r="3" fill="var(--color-campo)" /></svg>
          <p className="flex justify-between text-[15px]"><span>Início: {euros(s.saldos[0])}</span><b>Agora: {euros(f.saldo)}</b></p></>}
      </Painel>
    </div>
  );
}
