import { useMemo, useState } from 'react';
import { ligaDoClube, rodadaDaLiga } from '../../engine/competitions/calendario';
import { pontos, tabela } from '../../engine/competitions/classificacao';
import { nomeJogador } from '../../engine/core/mensagens';
import { PAISES } from '../../engine/world/paises';
import { useEstado, verClube, verJogador } from '../hooks/loja';
import { Abas, Campo, Escolha, Escudo, Forma, Painel, Vazio } from '../components/base';

export function TelaLigas() {
  const e = useEstado(), meu = e.usuario.clube, minha = ligaDoClube(e, meu), [pais, setPais] = useState(e.pais), [div, setDiv] = useState(String((minha % 3) + 1) as '1' | '2' | '3'), [aba, setAba] = useState<'tabela' | 'jogos' | 'artilharia'>('tabela'), [r, setR] = useState(Math.min(38, e.rodada));
  const liga = pais * 3 + +div - 1, t = tabela(e, liga), res = e.resultados.find((x) => x.t === e.temporada && x.r === r);
  const gols = useMemo(() => Object.values(e.jogadores).filter((j) => j.clube >= 0 && j.est.g > 0 && e.ligas[liga]!.includes(j.clube)).sort((a, b) => b.est.g - a.est.g || a.est.j - b.est.j).slice(0, 25), [e, liga]);
  return (
    <Painel>
      <div className="mb-3 grid gap-x-3 sm:grid-cols-2"><div className="mb-3"><Campo rotulo="País"><select className="campo" value={pais} onChange={(ev) => setPais(+ev.target.value)}>{PAISES.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo></div><Escolha rotulo="Divisão" valor={div} mudar={setDiv} opcoes={[['1', '1ª'], ['2', '2ª'], ['3', '3ª']]} /></div>
      <Abas rotulo="Liga" valor={aba} mudar={setAba} opcoes={[['tabela', 'Classificação'], ['jogos', 'Jogos'], ['artilharia', 'Artilharia']]} />
      {aba === 'tabela' && <><div className="rolagem"><table className="tabela"><thead><tr><th>#</th><th className="esq">Clube</th><th>P</th><th>J</th><th>V</th><th>E</th><th>D</th><th>GP</th><th>GC</th><th>SG</th><th className="esq">Forma</th></tr></thead><tbody>
        {t.map((c, i) => { const k = e.campanhas[c]!, id = e.identidades[c]!, sobe = div !== '1' && i < 4, cai = div !== '3' && i > 15; return <tr key={c} className={c === meu ? 'bg-alto font-semibold' : ''}><td className={`num text-base ${sobe ? 'text-relva' : cai ? 'text-perigo' : ''}`}>{i + 1}{sobe ? '↑' : cai ? '↓' : ''}</td><td className="esq"><button type="button" className="flex min-h-11 items-center gap-2" onClick={() => verClube(c)}><Escudo c={id} tam={22} /><span className="max-w-[8.5rem] truncate sm:max-w-none">{id.curto}</span></button></td><td className="num text-lg">{pontos(k)}</td><td>{k.v + k.e + k.d}</td><td>{k.v}</td><td>{k.e}</td><td>{k.d}</td><td>{k.gp}</td><td>{k.gc}</td><td>{k.gp - k.gc}</td><td className="esq"><Forma f={k.forma} /></td></tr>; })}
      </tbody></table></div><p className="mt-3 text-sm text-nevoa">{div === '1' ? '↓ quatro caem' : div === '2' ? '↑ quatro sobem · ↓ quatro caem' : '↑ quatro sobem · não há rebaixamento'}</p></>}
      {aba === 'jogos' && <><div className="mb-3 flex items-end gap-2"><button type="button" className="btn" aria-label="Rodada anterior" disabled={r <= 1} onClick={() => setR(r - 1)}>←</button><div className="grow"><Campo rotulo="Rodada"><select className="campo" value={r} onChange={(ev) => setR(+ev.target.value)}>{Array.from({ length: 38 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></Campo></div><button type="button" className="btn" aria-label="Próxima rodada" disabled={r >= 38} onClick={() => setR(r + 1)}>→</button></div>
        <ul>{rodadaDaLiga(e, liga, r).map(([a, b]) => { const x = res?.jogos.find((q) => q.casa === a); return <li key={a} className={`grid min-h-12 grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-linha last:border-0 ${a === meu || b === meu ? 'font-semibold' : ''}`}><button type="button" className="min-h-11 truncate text-right" onClick={() => verClube(a)}>{e.identidades[a]!.curto}</button><span className="num min-w-14 rounded bg-alto px-2 py-1 text-center text-lg">{x ? `${x.gc} × ${x.gf}` : '×'}</span><button type="button" className="min-h-11 truncate text-left" onClick={() => verClube(b)}>{e.identidades[b]!.curto}</button></li>; })}</ul>
        {pais !== e.pais && r < e.rodada && <p className="mt-3 text-sm text-nevoa">Para manter o save leve, os placares jogo a jogo são guardados só para {PAISES[e.pais]!.nome}. A classificação dos outros países é completa.</p>}</>}
      {aba === 'artilharia' && (pais !== e.pais ? <Vazio>A artilharia é acompanhada só no país em que você trabalha.</Vazio> : gols.length ? <ol>{gols.map((j, i) => <li key={j.id}><button type="button" className="linha-toque" onClick={() => verJogador(j.id)}><span className="num w-7 text-center text-lg text-nevoa">{i + 1}</span><Escudo c={e.identidades[j.clube]!} tam={24} /><span className="min-w-0 grow"><span className="block truncate font-medium">{nomeJogador(j)}</span><span className="text-sm text-nevoa">{e.identidades[j.clube]!.curto} · {j.est.j} jogos</span></span><span className="num text-xl">{j.est.g}</span></button></li>)}</ol> : <Vazio>Ainda não saíram gols nesta temporada.</Vazio>)}
    </Painel>
  );
}
