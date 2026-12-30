import { useMemo, useState } from 'react';
import { buscar, parcelasPendentes, type Filtro } from '../../engine/mercado';
import { valorDeMercado } from '../../engine/jogador';
import { euros } from '../../engine/financas';
import { janelaAberta } from '../../engine/calendario';
import { PAISES } from '../../engine/paises';
import { POSICOES, type Oferta } from '../../engine/tipos';
import { enviar, useJogo } from '../loja';
import { Botao, CampoNum, dataDe, Modal, Opcoes, Painel, Pos, Vazio } from '../comum';
import { FichaJogador, forcaVisivel } from './FichaJogador';

export function Mercado() {
  const s = useJogo();
  const eu = s.clubes[s.usuario];
  const [aba, setAba] = useState<'buscar' | 'ofertas' | 'clausulas'>(s.ofertas.length ? 'ofertas' : 'buscar');
  const [f, setF] = useState<Filtro>({ pais: eu.pais, divisao: 1, pos: '', idadeMax: 40, valorMax: 1e12, soListados: false });
  const [aberto, setAberto] = useState('');
  const [rebater, setRebater] = useState<Oferta | null>(null);
  const achados = useMemo(() => (aba === 'buscar' ? buscar(s, f) : []), [s, f, aba]);
  const muda = (x: Partial<Filtro>) => setF((a) => ({ ...a, ...x }));
  const parcelas = parcelasPendentes(s, eu.id);
  const revendas = s.revendas.filter((r) => r.detentor === eu.id || r.beneficiario === eu.id);
  const emprestimos = s.emprestimos.filter((e) => e.dono === eu.id || e.tomador === eu.id);
  return (
    <div className="space-y-3">
      <Painel>
        <p className="mb-3 text-[15px]">Orçamento: <b>{euros(eu.fin.orcamento)}</b> · {janelaAberta(s.rodada) ? 'janela aberta' : 'janela fechada (rodadas 1 a 6 e 19 a 23)'}{eu.fin.embargo && <b className="text-perigo"> · embargado pelo Fair Play</b>}</p>
        <Opcoes rotulo="Ver" valor={aba} ops={[['buscar', 'Buscar'], ['ofertas', `Ofertas (${s.ofertas.length})`], ['clausulas', 'Cláusulas']]} mudar={setAba} />
      </Painel>
      {aba === 'buscar' && <Painel>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <label className="text-[15px]"><span className="text-fosco">País</span><select value={f.pais} onChange={(e) => muda({ pais: e.target.value })}>{PAISES.map((p) => <option key={p.cod} value={p.cod}>{p.nome}</option>)}</select></label>
          <label className="text-[15px]"><span className="text-fosco">Divisão</span><select value={f.divisao} onChange={(e) => muda({ divisao: Number(e.target.value) })}>{[1, 2, 3].map((d) => <option key={d} value={d}>D{d}</option>)}</select></label>
          <label className="text-[15px]"><span className="text-fosco">Posição</span><select value={f.pos} onChange={(e) => muda({ pos: e.target.value as Filtro['pos'] })}><option value="">Todas</option>{POSICOES.map((p) => <option key={p}>{p}</option>)}</select></label>
          <label className="text-[15px]"><span className="text-fosco">Idade máxima</span><select value={f.idadeMax} onChange={(e) => muda({ idadeMax: Number(e.target.value) })}>{[40, 30, 26, 23, 20].map((d) => <option key={d} value={d}>{d === 40 ? 'Qualquer' : d}</option>)}</select></label>
          <label className="text-[15px]"><span className="text-fosco">Valor até</span><select value={f.valorMax} onChange={(e) => muda({ valorMax: Number(e.target.value) })}><option value={1e12}>Qualquer</option><option value={Math.max(1, eu.fin.orcamento)}>Meu orçamento</option>{[5e5, 2e6, 1e7, 5e7].map((v) => <option key={v} value={v}>{euros(v)}</option>)}</select></label>
          <label className="flex min-h-11 items-center gap-2 text-[15px]"><input type="checkbox" checked={f.soListados} onChange={(e) => muda({ soListados: e.target.checked })} />Só listados</label>
        </div>
        {achados.length ? <table className="mt-3 text-[15px]"><thead><tr><th>Pos</th><th>Jogador</th><th className="text-right!">Valor</th><th className="text-right!">Força</th></tr></thead>
          <tbody>{achados.map((j) => <tr key={j.id}><td><Pos p={j.pos} /></td><td><button type="button" onClick={() => setAberto(j.id)} className="min-h-11 text-left"><b className="font-semibold underline decoration-linha underline-offset-4">{j.nome}</b><span className="block text-sm text-fosco">{j.idade} anos · {s.clubes[j.clubeId].nome}</span></button></td><td className="text-right">{euros(valorDeMercado(j, s.temporada))}</td><td className="text-right font-semibold whitespace-nowrap">{forcaVisivel(s, j)}</td></tr>)}</tbody></table>
          : <Vazio>Ninguém atende a esses filtros. Aumente a idade ou o valor.</Vazio>}
      </Painel>}
      {aba === 'ofertas' && <Painel titulo="Ofertas recebidas">
        {!s.ofertas.length && <Vazio>Nenhuma oferta agora. Coloque jogadores à venda na tela Elenco para atrair clubes.</Vazio>}
        <ul className="space-y-3">{s.ofertas.map((o) => {
          const j = s.jogadores[o.jogadorId];
          return <li key={o.id} className="border-t border-linha pt-3 text-[15px] first:border-0 first:pt-0">
            <p><b>{s.clubes[o.de].nome}</b> quer {o.tipo === 'compra' ? 'comprar' : 'emprestado'} <b>{j.nome}</b> ({j.pos}, avaliado em {euros(valorDeMercado(j, s.temporada))})</p>
            <p className="my-1">{o.tipo === 'compra' ? <>Paga <b>{euros(o.taxa)}</b> {o.parcelas > 1 ? `em ${o.parcelas}x` : 'à vista'}{o.revendaPct ? `, mais ${o.revendaPct}% de revenda` : ''}</> : <>Taxa de <b>{euros(o.taxa)}</b> e {o.pctSalario}% do salário, com veto contra o seu clube</>} <span className="text-fosco">· vale até {dataDe(o.expira)}</span></p>
            <div className="flex flex-wrap gap-2"><Botao tom="principal" onClick={() => enviar({ t: 'aceitarOferta', id: o.id })}>Aceitar</Botao>{o.tipo === 'compra' && !o.rebatida && <Botao onClick={() => setRebater(o)}>Contraproposta</Botao>}<Botao tom="perigo" onClick={() => enviar({ t: 'recusarOferta', id: o.id })}>Recusar</Botao></div>
          </li>;
        })}</ul>
      </Painel>}
      {aba === 'clausulas' && <div className="grid gap-3 lg:grid-cols-3">
        <Painel titulo="Parcelas">{parcelas.length ? <ul className="text-[15px]">{parcelas.map((p) => <li key={p.id} className="border-t border-linha py-2 first:border-0"><b className={p.de === eu.id ? 'text-perigo' : 'text-bom'}>{p.de === eu.id ? 'Pagar' : 'Receber'} {euros(p.valor)}</b><br />{p.jogador}, {s.clubes[p.de === eu.id ? p.para : p.de].nome}, {dataDe(p.vence)}</li>)}</ul> : <Vazio>Nenhuma parcela em aberto.</Vazio>}</Painel>
        <Painel titulo="Revenda">{revendas.length ? <ul className="text-[15px]">{revendas.map((r) => <li key={r.id} className="border-t border-linha py-2 first:border-0"><b>{r.jogador}: {r.pct}%</b><br />{r.beneficiario === eu.id ? `Você recebe quando ${s.clubes[r.detentor].nome} vender` : `Você repassa a ${s.clubes[r.beneficiario].nome} ao vender`}</li>)}</ul> : <Vazio>Nenhuma cláusula de revenda ativa.</Vazio>}</Painel>
        <Painel titulo="Empréstimos">{emprestimos.length ? <ul className="text-[15px]">{emprestimos.map((e) => <li key={e.id} className="border-t border-linha py-2 first:border-0"><b>{s.jogadores[e.jogadorId].nome}</b><br />{s.clubes[e.dono].nome} → {s.clubes[e.tomador].nome}, até o fim de {e.ate}{e.veto && '. Não enfrenta o clube dono'}</li>)}</ul> : <Vazio>Nenhum empréstimo ativo.</Vazio>}</Painel>
      </div>}
      {aberto && <FichaJogador id={aberto} fechar={() => setAberto('')} />}
      {rebater && <Rebater o={rebater} fechar={() => setRebater(null)} />}
    </div>
  );
}
function Rebater({ o, fechar }: { o: Oferta; fechar: () => void }) {
  const [taxa, setTaxa] = useState(Math.round(o.taxa * 1.15));
  const [revendaPct, setPct] = useState(10);
  return <Modal titulo="Contraproposta" fechar={fechar}><div className="space-y-4">
    <CampoNum rotulo="Valor pedido (€)" valor={taxa} mudar={setTaxa} passo={10000} ajuda={`${euros(taxa)}. A oferta atual é ${euros(o.taxa)}.`} />
    <label className="block text-[15px]"><span className="text-fosco">Sua parte em uma futura revenda: </span><b>{revendaPct}%</b><input type="range" min={0} max={50} step={5} value={revendaPct} onChange={(e) => setPct(Number(e.target.value))} /></label>
    <p className="text-sm text-fosco">Você tem uma única contraproposta. Se pedir demais, o clube desiste.</p>
    <Botao tom="principal" cheio onClick={() => { enviar({ t: 'rebaterOferta', id: o.id, taxa, revendaPct }); fechar(); }}>Enviar</Botao>
  </div></Modal>;
}
