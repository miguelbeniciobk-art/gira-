import { useState } from 'react';
import type { Estado, ResultadoPartida } from '../../engine/core/tipos';
import { nomeClube, nomeJogador } from '../../engine/core/mensagens';
import { divisaoDoClube } from '../../engine/competitions/calendario';
import { PAISES } from '../../engine/world/paises';
import { useEstado, verClube, verJogador } from '../hooks/loja';
import { ordinal } from '../hooks/rotulos';
import { Abas, Campo, corNota, Escudo, Painel, Vazio } from '../components/base';
import { Pos } from '../components/jogador';
import { Numeros } from './Partida';

const dec = (n: number): string => n.toFixed(1).replace('.', ',');
export function TelaRelatorios() {
  const e = useEstado(), [aba, setAba] = useState<'jogo' | 'elenco' | 'clube' | 'campeoes'>('jogo');
  return <Painel><Abas rotulo="Relatórios" valor={aba} mudar={setAba} opcoes={[['jogo', 'Último jogo'], ['elenco', 'Desempenho'], ['clube', 'Trajetória'], ['campeoes', 'Campeões']]} />{aba === 'jogo' ? (e.ultimaPartida ? <Jogo e={e} u={e.ultimaPartida} /> : <Vazio>O relatório aparece depois da primeira partida.</Vazio>) : aba === 'elenco' ? <Desempenho e={e} /> : aba === 'clube' ? <Trajetoria e={e} /> : <Campeoes e={e} />}</Painel>;
}
function Jogo({ e, u }: { e: Estado; u: ResultadoPartida }) {
  const a = e.identidades[u.casa]!, b = e.identidades[u.fora]!, [t, setT] = useState<'c' | 'f'>(u.fora === e.usuario.clube ? 'f' : 'c'), clube = t === 'c' ? u.casa : u.fora;
  const nome = (id: string): string => e.jogadores[id]?.sobrenome ?? 'atleta que saiu';
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div><div className="mb-3 flex items-center justify-center gap-4"><Escudo c={a} tam={44} /><p className="num text-4xl">{u.gc} × {u.gf}</p><Escudo c={b} tam={44} /></div>
        {u.gols.length > 0 && <ul className="mb-4">{u.gols.map((g, i) => <li key={i} className="flex gap-2 py-1"><span className="num w-8 text-right text-nevoa">{g.min}'</span><span className="num w-10 text-nevoa">{e.identidades[g.clube]!.sigla}</span><span>{nome(g.id)}{g.assist ? <span className="text-nevoa"> (passe de {nome(g.assist)})</span> : null}</span></li>)}</ul>}
        <Numeros est={u.est} siglas={[a.sigla, b.sigla]} /></div>
      <div><Abas rotulo="Notas" valor={t} mudar={setT} opcoes={[['c', a.curto], ['f', b.curto]]} />{u.atuacoes.filter((x) => x.clube === clube).sort((x, y) => y.nota - x.nota).map((x) => { const j = e.jogadores[x.id]; return <button key={x.id} type="button" className="linha-toque" disabled={!j} onClick={() => verJogador(x.id)}>{j && <Pos>{j.pos}</Pos>}<span className="min-w-0 grow"><span className="block truncate">{j ? nomeJogador(j) : 'Atleta que deixou o clube'}</span><span className="text-sm text-nevoa">{[`${x.min} min`, x.g ? `${x.g} gol(s)` : '', x.a ? `${x.a} assist.` : '', x.cv ? 'expulso' : x.ca ? 'amarelo' : '', x.lesao ? 'lesionado' : ''].filter(Boolean).join(' · ')}</span></span><span className={`num text-xl ${corNota(x.nota * 10)}`}>{dec(x.nota)}</span></button>; })}</div>
    </div>
  );
}
type Col = 'j' | 'g' | 'a' | 'nota' | 'min';
function Desempenho({ e }: { e: Estado }) {
  const [o, setO] = useState<Col>('nota'), l = (e.elencos[e.usuario.clube] ?? []).map((x) => e.jogadores[x]!).filter((j) => j.est.j > 0).map((j) => ({ j, x: { j: j.est.j, g: j.est.g, a: j.est.a, min: j.est.min, nota: j.est.somaNota / j.est.j } })).sort((a, b) => b.x[o] - a.x[o]);
  if (!l.length) return <Vazio>Ninguém entrou em campo nesta temporada.</Vazio>;
  return <><Campo rotulo="Ordenar por"><select className="campo" value={o} onChange={(ev) => setO(ev.target.value as Col)}><option value="nota">Nota média</option><option value="g">Gols</option><option value="a">Assistências</option><option value="j">Jogos</option><option value="min">Minutos</option></select></Campo><div className="rolagem mt-2"><table className="tabela"><thead><tr><th className="esq">Atleta</th><th>Nota</th><th>J</th><th>G</th><th>A</th><th>Min</th><th>CA</th><th>CV</th><th>Melhor</th></tr></thead><tbody>{l.map(({ j, x }) => <tr key={j.id}><td className="esq"><button type="button" className="min-h-11 max-w-36 truncate text-left sm:max-w-none" onClick={() => verJogador(j.id)}>{j.nome[0]}. {j.sobrenome}</button></td><td className={corNota(x.nota * 10)}>{dec(x.nota)}</td><td>{x.j}</td><td>{x.g}</td><td>{x.a}</td><td>{x.min}</td><td>{j.est.ca}</td><td>{j.est.cv}</td><td>{j.est.melhor}</td></tr>)}</tbody></table></div></>;
}
function Trajetoria({ e }: { e: Estado }) {
  const id = e.usuario.clube, h = e.clubes[id]!.historico;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section><h3 className="mb-2 text-lg">{nomeClube(e, id)}</h3><p className="mb-2 text-nevoa">Hoje na {divisaoDoClube(e, id)}ª divisão.</p>{h.length ? <table className="tabela"><thead><tr><th className="esq">Ano</th><th>Divisão</th><th>Posição</th><th>Pontos</th></tr></thead><tbody>{h.slice().reverse().map((x) => <tr key={x.t}><td className="esq">{x.t}</td><td>{x.divisao}ª</td><td>{ordinal(x.pos)}</td><td>{x.pts}</td></tr>)}</tbody></table> : <Vazio>A história começa a ser escrita nesta temporada.</Vazio>}</section>
      <section><h3 className="mb-2 text-lg">{e.usuario.nome}</h3><p className="mb-2 text-nevoa">Reputação {Math.round(e.usuario.reputacao)}</p>{e.usuario.historico.length ? <ul>{e.usuario.historico.slice().reverse().map((x, i) => <li key={i} className="border-b border-linha py-2"><span className="num mr-2 text-nevoa">{x.t}</span>{nomeClube(e, x.clube)}: {x.evento}{x.pos ? ` (${ordinal(x.pos)} na ${x.divisao}ª)` : ''}</li>)}</ul> : <Vazio>Sua carreira está começando.</Vazio>}</section>
    </div>
  );
}
function Campeoes({ e }: { e: Estado }) {
  const [pais, setPais] = useState(e.pais);
  return <><Campo rotulo="País"><select className="campo" value={pais} onChange={(ev) => setPais(+ev.target.value)}>{PAISES.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>
    {e.campeoes.length ? <div className="rolagem mt-3"><table className="tabela"><thead><tr><th className="esq">Ano</th><th className="esq">1ª</th><th className="esq">2ª</th><th className="esq">3ª</th></tr></thead><tbody>{e.campeoes.slice().reverse().map((c) => <tr key={c.t}><td className="esq">{c.t}</td>{[0, 1, 2].map((d) => { const k = c.ligas[pais * 3 + d]!; return <td key={d} className="esq"><button type="button" className="min-h-11" onClick={() => verClube(k)}>{nomeClube(e, k)}</button></td>; })}</tr>)}</tbody></table></div> : <div className="mt-3"><Vazio>Os primeiros campeões saem no fim desta temporada.</Vazio></div>}
    {e.artilharia.length > 0 && <><h3 className="mt-5 mb-1 text-lg">Artilheiros: {PAISES[e.pais]!.nome}</h3><ul>{e.artilharia.slice().reverse().slice(0, 30).map((a, i) => <li key={i} className="flex justify-between gap-2 border-b border-linha py-2"><span><span className="num mr-2 text-nevoa">{a.t} · {a.divisao}ª</span>{a.nome} ({e.identidades[a.clube]?.sigla})</span><span className="num">{a.gols}</span></li>)}</ul></>}</>;
}
