import { useState } from 'react';
import type { Mensagem } from '../../engine/core/tipos';
import { despachar, useEstado, verClube, verJogador } from '../hooks/loja';
import { Campo, Painel, Vazio } from '../components/base';

const TEMA: Record<string, [string, string[]]> = { todas: ['Todos os assuntos', []], elenco: ['Elenco e vestiário', ['elenco', 'insatisfeito', 'disputa', 'lesao', 'retorno', 'revelacao', 'veto', 'aposentadoria']], mercado: ['Mercado e contratos', ['proposta', 'renovacao', 'contrato', 'emprestimo', 'revenda']], clube: ['Clube e finanças', ['obra', 'fiscalizacao', 'crise', 'base', 'safra']], fora: ['Diretoria, torcida e imprensa', ['diretoria', 'demissao', 'torcida', 'imprensa', 'promessa', 'treinador', 'temporada', 'boasvindas']] };
export function TelaMensagens() {
  const e = useEstado(), [tema, setTema] = useState('todas'), [n, setN] = useState(25), [ver, setVer] = useState<'caixa' | 'noticias'>('caixa');
  const l = e.mensagens.filter((m) => tema === 'todas' || TEMA[tema]![1].includes(m.tipo)).slice().reverse(), novas = e.mensagens.filter((m) => !m.lida).length;
  return (
    <Painel titulo={ver === 'caixa' ? 'Caixa de entrada' : 'Notícias da liga'} acao={<button type="button" className="btn" onClick={() => setVer(ver === 'caixa' ? 'noticias' : 'caixa')}>{ver === 'caixa' ? 'Notícias' : 'Caixa'}</button>}>
      {ver === 'noticias' ? (e.noticias.length ? <ul>{e.noticias.slice().reverse().map((x, i) => <li key={i} className="flex gap-3 border-b border-linha py-2.5 last:border-0"><span className="num shrink-0 text-nevoa">{x.t} R{Math.min(38, x.r)}</span><span>{x.texto}</span></li>)}</ul> : <Vazio>As notícias dos outros clubes aparecem com o andar da temporada.</Vazio>) : <>
        <div className="mb-2 flex items-end gap-2"><div className="min-w-0 grow"><Campo rotulo="Assunto"><select className="campo" value={tema} onChange={(ev) => { setTema(ev.target.value); setN(25); }}>{Object.entries(TEMA).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select></Campo></div><button type="button" className="btn" disabled={!novas} onClick={() => despachar({ tipo: 'lerTodas' })}>Ler todas</button></div>
        {l.length ? l.slice(0, n).map((m) => <Item key={m.id} m={m} />) : <Vazio>Nada sobre este assunto ainda.</Vazio>}
        {l.length > n && <button type="button" className="btn mt-3 w-full" onClick={() => setN(n + 40)}>Mensagens mais antigas</button>}
      </>}
    </Painel>
  );
}
function Item({ m }: { m: Mensagem }) {
  const e = useEstado(), [aberta, setAberta] = useState(false), trava = e.fase === 'partida';
  return (
    <article className="border-b border-linha last:border-0">
      <button type="button" aria-expanded={aberta} className="flex min-h-12 w-full items-center gap-3 py-2 text-left" onClick={() => { setAberta(!aberta); if (!m.lida) despachar({ tipo: 'lerMensagem', id: m.id }); }}>
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${m.lida ? 'border border-linha' : 'bg-cal'}`} /><span className="min-w-0 grow"><span className={`block truncate ${m.lida ? '' : 'font-semibold'}`}>{m.titulo}{!m.lida && <span className="sr-only"> (não lida)</span>}</span>{!aberta && <span className="block truncate text-sm text-nevoa">{m.texto}</span>}</span><span className="num shrink-0 text-sm text-nevoa">{m.t} R{Math.min(38, m.r)}</span>
      </button>
      {aberta && <div className="pb-3 pl-5"><p className="mb-3">{m.texto}</p><div className="flex flex-wrap gap-2">
        {m.jogador && e.jogadores[m.jogador] && <button type="button" className="btn" onClick={() => verJogador(m.jogador!)}>Ver atleta</button>}{m.clube !== undefined && <button type="button" className="btn" onClick={() => verClube(m.clube!)}>Ver clube</button>}
        {!m.resolvida && m.acoes?.map((a, i) => <button key={i} type="button" className={`btn ${i === 0 ? 'btn-cal' : ''}`} disabled={trava} onClick={() => despachar({ tipo: 'acaoMensagem', id: m.id, indice: i })}>{a.rotulo}</button>)}
      </div>{m.resolvida && <p className="mt-2 text-sm text-nevoa">Sua decisão: {m.resolvida}</p>}{trava && !!m.acoes?.length && !m.resolvida && <p className="mt-2 text-sm text-nevoa">Decida depois da partida.</p>}</div>}
    </article>
  );
}
