import { useMemo, useState } from 'react';
import { POSICOES, type Jogador, type Posicao, type Proposta } from '../../engine/core/tipos';
import { dinheiro } from '../../engine/core/util';
import { nomeClube, nomeJogador } from '../../engine/core/mensagens';
import { carencias } from '../../engine/ai/mercado';
import { elencoDe } from '../../engine/players/externos';
import { potencialEstimado } from '../../engine/players/avaliacao';
import { JANELAS, janelaAberta } from '../../engine/transfers/base';
import { bloqueioContratacao } from '../../engine/transfers/negociacao';
import { CLUBES_POR_PAIS, PAISES } from '../../engine/world/paises';
import { despachar, useEstado, verJogador } from '../hooks/loja';
import { Abas, Campo, Dado, Numero, Painel, Vazio } from '../components/base';
import { LinhaJogador } from '../components/jogador';

type Ordem = 'ovr' | 'pot' | 'valor' | 'idade';
export function TelaMercado() {
  const e = useEstado(), id = e.usuario.clube, f = e.clubes[id]!.fin, [aba, setAba] = useState<'buscar' | 'livres' | 'propostas' | 'observados'>(e.propostas.length ? 'propostas' : 'buscar');
  const aberta = e.fase === 'rodada' && janelaAberta(e.rodada), fim = JANELAS.find(([a, b]) => e.rodada >= a && e.rodada <= b)?.[1], b = bloqueioContratacao(e);
  return (
    <div className="space-y-3">
      <Painel><dl className="grid grid-cols-2 gap-3 sm:grid-cols-3"><Dado rotulo="Janela">{aberta ? `Aberta até a R${fim}` : 'Fechada'}</Dado><Dado rotulo="Orçamento">{dinheiro(f.orcamento)}</Dado><Dado rotulo="Saldo">{dinheiro(f.saldo)}</Dado></dl>{b && <p className="mt-3 text-cal">{b}. Você ainda pode observar atletas.</p>}</Painel>
      <Painel>
        <Abas rotulo="Mercado" valor={aba} mudar={setAba} opcoes={[['buscar', 'Buscar'], ['livres', 'Sem clube'], ['propostas', `Propostas (${e.propostas.length})`], ['observados', 'À venda']]} />
        {aba === 'propostas' ? (e.propostas.length ? e.propostas.map((p) => <CartaoProposta key={p.id} p={p} />) : <Vazio>Nenhuma proposta pelos seus atletas. Colocar alguém à venda atrai interessados.</Vazio>) : <Busca key={aba} modo={aba} />}
      </Painel>
    </div>
  );
}
function Busca({ modo }: { modo: 'buscar' | 'livres' | 'observados' }) {
  const e = useEstado(), id = e.usuario.clube, [pais, setPais] = useState(e.pais), [div, setDiv] = useState(1), [pos, setPos] = useState<Posicao | ''>(''), [idade, setIdade] = useState(40), [min, setMin] = useState(0), [teto, setTeto] = useState(0), [o, setO] = useState<Ordem>('ovr'), [n, setN] = useState(30), [nome, setNome] = useState('');
  const fonte = useMemo((): Jogador[] => {
    if (modo === 'livres') return e.livres.flatMap((x) => (e.jogadores[x] ? [e.jogadores[x]!] : []));
    if (modo === 'observados') return Object.values(e.jogadores).filter((j) => j.listado && j.clube !== id && j.clube >= 0 && !j.base);
    if (pais === e.pais) return Object.values(e.jogadores).filter((j) => j.clube >= 0 && j.clube !== id && !j.base && Math.floor(j.clube / CLUBES_POR_PAIS) === e.pais);
    return e.ligas[pais * 3 + div - 1]!.flatMap((c) => elencoDe(e, c)).filter((j) => !j.base);
  }, [e, modo, pais, div, id]);
  const l = useMemo(() => {
    const busca = nome.trim().toLowerCase(), pot = (j: Jogador): number => { const p = potencialEstimado(e, j); return p.min + p.max; };
    const r = fonte.filter((j) => (!pos || j.pos === pos || j.pos2.includes(pos)) && j.idade <= idade && j.ovr >= min && (!teto || j.valor <= teto) && (!busca || nomeJogador(j).toLowerCase().includes(busca)));
    if (o === 'pot') { const m = new Map(r.map((j) => [j.id, pot(j)])); return r.sort((a, b) => m.get(b.id)! - m.get(a.id)!); }
    return r.sort((a, b) => (o === 'idade' ? a.idade - b.idade || b.ovr - a.ovr : o === 'valor' ? a.valor - b.valor : b.ovr - a.ovr));
  }, [e, fonte, pos, idade, min, teto, o, nome]);
  const falta = carencias(e, id).slice(0, 3);
  return (
    <div>
      {falta.length > 0 && <p className="mb-3 text-nevoa">Seu elenco está mais carente em: {falta.map((x) => <button key={x.grupo} type="button" className="btn mr-1 min-w-11 px-2" onClick={() => setPos(x.grupo as Posicao)}>{x.grupo}</button>)}</p>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {modo === 'buscar' && <Campo rotulo="País"><select className="campo" value={pais} onChange={(ev) => { setPais(+ev.target.value); setN(30); }}>{PAISES.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>}
        {modo === 'buscar' && pais !== e.pais && <Campo rotulo="Divisão"><select className="campo" value={div} onChange={(ev) => setDiv(+ev.target.value)}><option value={1}>1ª</option><option value={2}>2ª</option><option value={3}>3ª</option></select></Campo>}
        <Campo rotulo="Posição"><select className="campo" value={pos} onChange={(ev) => setPos(ev.target.value as Posicao | '')}><option value="">Todas</option>{POSICOES.map((p) => <option key={p}>{p}</option>)}</select></Campo>
        <Campo rotulo="Ordenar por"><select className="campo" value={o} onChange={(ev) => setO(ev.target.value as Ordem)}><option value="ovr">Overall</option><option value="pot">Potencial</option><option value="valor">Menor valor</option><option value="idade">Mais jovem</option></select></Campo>
        <Campo rotulo="Idade máxima"><select className="campo" value={idade} onChange={(ev) => setIdade(+ev.target.value)}><option value={40}>Qualquer</option>{[19, 21, 23, 26, 29, 32].map((x) => <option key={x}>{x}</option>)}</select></Campo>
        <Campo rotulo="Overall mínimo"><select className="campo" value={min} onChange={(ev) => setMin(+ev.target.value)}><option value={0}>Qualquer</option>{[50, 55, 60, 65, 70, 75, 80, 85].map((x) => <option key={x}>{x}</option>)}</select></Campo>
        <Campo rotulo="Valor até"><select className="campo" value={teto} onChange={(ev) => setTeto(+ev.target.value)}><option value={0}>Qualquer</option>{[2.5e5, 1e6, 3e6, 1e7, 3e7, 1e8].map((x) => <option key={x} value={x}>{dinheiro(x)}</option>)}</select></Campo>
        <Campo rotulo="Nome"><input className="campo" value={nome} onChange={(ev) => setNome(ev.target.value)} /></Campo>
      </div>
      <p className="mt-3 text-sm text-nevoa" role="status">{l.length} atleta(s) encontrados</p>
      {l.length ? l.slice(0, n).map((j) => { const p = potencialEstimado(e, j); return <LinhaJogador key={j.id} e={e} j={j} detalhe={`${j.idade} anos · ${j.clube >= 0 ? `${nomeClube(e, j.clube)} · ` : ''}${dinheiro(j.valor)} · pot. ${p.min === p.max ? p.min : `${p.min}–${p.max}`}`} />; }) : <Vazio>Ninguém atende a esses filtros. Tente ampliar idade, valor ou posição.</Vazio>}
      {l.length > n && <button type="button" className="btn mt-3 w-full" onClick={() => setN(n + 40)}>Mostrar mais</button>}
    </div>
  );
}
function CartaoProposta({ p }: { p: Proposta }) {
  const e = useEstado(), j = e.jogadores[p.jogador], [v, setV] = useState(Math.round(p.valor * 1.15)), trava = e.fase === 'partida';
  if (!j) return null;
  return (
    <article className="border-b border-linha py-4 last:border-0">
      <LinhaJogador e={e} j={j} onClick={() => verJogador(j.id)} detalhe={`Vale ${dinheiro(j.valor)}`} />
      <p className="my-2">{nomeClube(e, p.clube)} {p.tipo === 'compra' ? <>oferece <strong>{dinheiro(p.valor)}</strong>{p.parcelas > 1 ? ` em ${p.parcelas} vezes` : ' à vista'}{p.revendaPct ? `, com ${p.revendaPct}% de uma revenda futura para você` : ''}</> : <>quer por empréstimo, pagando <strong>{p.salarioPct}%</strong> do salário{p.veto ? ', aceitando não usá-lo contra você' : ''}{p.opcaoCompra ? `, com opção de compra por ${dinheiro(p.opcaoCompra)}` : ''}</>}. Vale até a rodada {p.expiraR}.</p>
      <div className="flex gap-2"><button type="button" className="btn btn-cal grow" disabled={trava} onClick={() => despachar({ tipo: 'responderProposta', id: p.id, resposta: 'aceitar' })}>Aceitar</button><button type="button" className="btn grow" disabled={trava} onClick={() => despachar({ tipo: 'responderProposta', id: p.id, resposta: 'recusar' })}>Recusar</button></div>
      {p.tipo === 'compra' && <details className="mt-2"><summary className="flex min-h-11 items-center">Fazer contraproposta</summary><Numero rotulo="Valor pedido (R$)" valor={v} mudar={setV} passo={Math.max(1000, Math.round(p.valor * 0.05))} dica="Pedir demais pode fazer o clube desistir." /><button type="button" className="btn mt-2 w-full" disabled={trava} onClick={() => despachar({ tipo: 'responderProposta', id: p.id, resposta: 'contrapor', valor: v })}>Enviar contraproposta</button></details>}
    </article>
  );
}
