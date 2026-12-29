import { useState } from 'react';
import { ganhoEsperado } from '../../engine/progression/treino';
import type { Jogador } from '../../engine/core/tipos';
import { POSICOES } from '../../engine/core/tipos';
import { dinheiro, media } from '../../engine/core/util';
import { folhaMensal, limiteFolhaMensal } from '../../engine/economy/financas';
import { potencialEstimado } from '../../engine/players/avaliacao';
import { MIN_ELENCO, MAX_ELENCO } from '../../engine/transfers/base';
import { despachar, useEstado } from '../hooks/loja';
import { TREINO, TREINO_DICA } from '../hooks/rotulos';
import { Abas, Campo, Dado, Escolha, Painel, Vazio } from '../components/base';
import { LinhaJogador } from '../components/jogador';

type Ordem = 'pos' | 'ovr' | 'idade' | 'moral' | 'condicao' | 'contrato' | 'salario' | 'valor';
const ORD: Record<Ordem, [string, (a: Jogador, b: Jogador) => number, (j: Jogador) => string]> = {
  pos: ['Posição', (a, b) => POSICOES.indexOf(a.pos) - POSICOES.indexOf(b.pos) || b.ovr - a.ovr, (j) => `${j.idade} anos`], ovr: ['Overall', (a, b) => b.ovr - a.ovr, (j) => `${j.idade} anos`], idade: ['Idade', (a, b) => a.idade - b.idade, (j) => `${j.idade} anos`],
  moral: ['Moral', (a, b) => a.moral - b.moral, (j) => `Moral ${Math.round(j.moral)}%`], condicao: ['Condição', (a, b) => a.condicao - b.condicao, (j) => `Condição ${Math.round(j.condicao)}%`],
  contrato: ['Contrato', (a, b) => a.contratoAte - b.contratoAte, (j) => `Até ${j.contratoAte}`], salario: ['Salário', (a, b) => b.salario - a.salario, (j) => `${dinheiro(j.salario)}/mês`], valor: ['Valor', (a, b) => b.valor - a.valor, (j) => dinheiro(j.valor)],
};
export function TelaElenco() {
  const e = useEstado(), id = e.usuario.clube, c = e.clubes[id]!, [aba, setAba] = useState<'principal' | 'base' | 'emprestados' | 'treino'>('principal'), [o, setO] = useState<Ordem>('pos');
  const todos = (e.elencos[id] ?? []).map((x) => e.jogadores[x]!), pr = todos.filter((j) => !j.base), base = todos.filter((j) => j.base), emp = Object.values(e.jogadores).filter((j) => j.emprestimo?.dono === id && j.clube !== id);
  return (
    <Painel>
      <Abas rotulo="Elenco" valor={aba} mudar={setAba} opcoes={[['principal', `Principal (${pr.length})`], ['base', `Base (${base.length})`], ['emprestados', `Cedidos (${emp.length})`], ['treino', 'Treino']]} />
      {aba === 'principal' && <>
        <dl className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-4"><Dado rotulo="Atletas">{pr.length} de {MAX_ELENCO}</Dado><Dado rotulo="Média de idade">{media(pr.map((j) => j.idade)).toFixed(1).replace('.', ',')}</Dado><Dado rotulo="Moral média">{Math.round(media(pr.map((j) => j.moral)))}%</Dado><Dado rotulo="Folha / teto">{dinheiro(folhaMensal(e, id))} / {dinheiro(limiteFolhaMensal(c.fin))}</Dado></dl>
        {pr.length <= MIN_ELENCO + 2 && <p className="mb-3 text-cal">Elenco curto: o mínimo é de {MIN_ELENCO} atletas.</p>}
        <Campo rotulo="Ordenar por"><select className="campo" value={o} onChange={(ev) => setO(ev.target.value as Ordem)}>{Object.entries(ORD).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select></Campo>
        <div className="mt-2 xl:grid xl:grid-cols-2 xl:gap-x-6">{pr.slice().sort(ORD[o][1]).map((j) => <LinhaJogador key={j.id} e={e} j={j} detalhe={ORD[o][2](j)} />)}</div>
      </>}
      {aba === 'base' && (base.length ? base.sort((a, b) => b.pot - a.pot || b.ovr - a.ovr).map((j) => { const p = potencialEstimado(e, j); return <LinhaJogador key={j.id} e={e} j={j} detalhe={`${j.idade} anos · potencial ${p.min === p.max ? p.min : `${p.min}–${p.max}`}`} />; }) : <Vazio>A base está vazia. Uma nova safra chega a cada virada de temporada.</Vazio>)}
      {aba === 'emprestados' && (emp.length ? emp.map((j) => <LinhaJogador key={j.id} e={e} j={j} detalhe={`${e.identidades[j.clube]!.curto} · ${j.est.j} jogos`} />) : <Vazio>Nenhum atleta cedido. Ofereça um empréstimo pela ficha do jogador durante a janela.</Vazio>)}
      {aba === 'treino' && <Treino />}
    </Painel>
  );
}
function Treino() {
  const e = useEstado(), id = e.usuario.clube, c = e.clubes[id]!, l = (e.elencos[id] ?? []).map((x) => e.jogadores[x]!).map((j) => ({ j, g: ganhoEsperado(c, j) })).filter((x) => x.g > 0.005).sort((a, b) => b.g - a.g).slice(0, 12);
  return <><Escolha rotulo="Foco do treino" valor={c.foco} mudar={(foco) => despachar({ tipo: 'definirTreino', foco })} opcoes={TREINO} /><p className="mb-4 text-nevoa">{TREINO_DICA[c.foco]} CT nível {c.instalacoes.ct}, treino de base nível {c.instalacoes.treinoBase}.</p><h3 className="text-lg">Quem mais evolui agora</h3>{l.length ? l.map(({ j, g }) => <LinhaJogador key={j.id} e={e} j={j} detalhe={`${j.idade} anos · cerca de +${(g * 38).toFixed(1).replace('.', ',')} de overall por temporada`} />) : <Vazio>Ninguém evolui com este foco ou todos atingiram o potencial.</Vazio>}</>;
}
