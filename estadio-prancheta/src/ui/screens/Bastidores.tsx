import { useState } from 'react';
import { GRUPOS, POSICOES, type Grupo, type Promessa, type TipoPromessa } from '../../engine/core/tipos';
import { nomeJogador } from '../../engine/core/mensagens';
import { rotuloDestinatario } from '../../engine/clubs/promessas';
import { membros } from '../../engine/clubs/vestiario';
import { statusFinanceiro } from '../../engine/economy/financas';
import { posicaoDoClube } from '../../engine/competitions/classificacao';
import { despachar, useEstado } from '../hooks/loja';
import { ordinal, PROMESSA } from '../hooks/rotulos';
import { Acao, Barra, Campo, Dado, Escolha, Medidor, Painel, ROTULO_STATUS, Vazio } from '../components/base';
import { LinhaJogador } from '../components/jogador';

const ROT: Record<Grupo, [string, string]> = { lideres: ['Líderes', 'Influenciam a moral de todos'], veteranos: ['Veteranos', '30 anos ou mais'], estrangeiros: ['Estrangeiros', 'Nascidos fora do país'], jovens: ['Jovens', 'Até 21 anos'] };
export function TelaBastidores() {
  const e = useEstado(), id = e.usuario.clube, c = e.clubes[id]!, d = c.diretoria, k = e.coletiva, ativas = e.promessas.filter((p) => p.status === 'ativa'), velhas = e.promessas.filter((p) => p.status !== 'ativa').slice(-10).reverse(), trava = e.fase === 'partida';
  return (
    <div className="grid items-start gap-3 lg:grid-cols-2">
      <div className="space-y-3">
        <Painel titulo="Coletiva">{k ? <><p className="text-sm text-nevoa">{k.contexto} · rodada {Math.min(38, k.r)}</p><blockquote className="my-2 text-lg font-medium">“{k.pergunta}”</blockquote>
          {k.escolhida < 0 ? <div className="space-y-2">{k.respostas.map((r, i) => <button key={i} type="button" disabled={trava} className="btn w-full flex-col items-start gap-0.5 text-left" onClick={() => despachar({ tipo: 'responderColetiva', indice: i })}><span className="text-sm text-cal">{r.tom}</span><span className="font-normal">{r.texto}</span></button>)}{trava && <p className="text-sm text-nevoa">Responda depois da partida.</p>}</div>
            : <><p className="mb-2">Você respondeu: {k.respostas[k.escolhida]!.texto}</p><p className="rounded-lg border border-linha px-3 py-2">{k.consequencia}</p></>}</> : <Vazio>A imprensa espera você depois da próxima partida.</Vazio>}</Painel>
        <Painel titulo="Diretoria"><div className="space-y-3"><Medidor rotulo="Confiança" valor={d.confianca} /><Medidor rotulo="Paciência" valor={d.paciencia} /><Medidor rotulo="Ambição" valor={d.ambicao} /><div><div className="mb-1 flex justify-between text-sm"><span className="text-nevoa">Pressão externa</span><span className="num text-base">{Math.round(e.usuario.pressao)}%</span></div><Barra valor={e.usuario.pressao} rotulo="Pressão externa" cor={e.usuario.pressao > 60 ? 'var(--color-perigo)' : 'var(--color-serie-b)'} /></div></div>
          <dl className="mt-4 grid grid-cols-2 gap-3"><Dado rotulo="Meta esportiva">{ordinal(d.meta)} ou melhor</Dado><Dado rotulo="Hoje">{ordinal(posicaoDoClube(e, id))}</Dado><Dado rotulo="Situação financeira">{ROTULO_STATUS[statusFinanceiro(c.fin)]}</Dado><Dado rotulo="Sua reputação">{Math.round(e.usuario.reputacao)}</Dado></dl>
          {d.confianca < 25 && <p className="mt-3 text-perigo">Seu cargo está em risco. Resultados e promessas cumpridas recuperam a confiança.</p>}</Painel>
        <Painel titulo="Vestiário"><div className="space-y-4">{GRUPOS.map((g) => { const l = membros(e, id, g); return <details key={g}><summary className="min-h-11 list-none [&::-webkit-details-marker]:hidden"><div className="mb-1 flex items-baseline justify-between gap-2"><span><span className="font-medium">{ROT[g][0]}</span> <span className="text-sm text-nevoa">{ROT[g][1]} · {l.length} ▾</span></span><span className="num text-lg">{Math.round(c.grupos[g])}%</span></div><Barra valor={c.grupos[g]} rotulo={`Satisfação: ${ROT[g][0]}`} /></summary>{l.length ? l.map((j) => <LinhaJogador key={j.id} e={e} j={j} detalhe={`Moral ${Math.round(j.moral)}%`} />) : <p className="py-3 text-nevoa">Ninguém neste grupo agora.</p>}</details>; })}</div></Painel>
      </div>
      <div className="space-y-3">
        <Painel titulo="Promessas">{ativas.length ? ativas.map((p) => <div key={p.id} className="border-b border-linha py-3 last:border-0"><p className="font-medium">{p.descricao}</p><p className="mb-1 text-sm text-nevoa">Para {rotuloDestinatario(e, p.destinatario)} · {p.tipo === 'posicao' ? `hoje em ${ordinal(posicaoDoClube(e, id))}` : `${p.progresso} de ${p.alvo}`}</p>{p.tipo !== 'posicao' && <Barra valor={p.progresso} max={p.alvo} rotulo="Progresso" cor="var(--color-serie-b)" />}</div>) : <Vazio>Nenhuma promessa ativa.</Vazio>}
          {velhas.length > 0 && <details className="mt-3"><summary className="flex min-h-11 items-center">Promessas anteriores</summary>{velhas.map((p) => <p key={p.id} className="border-b border-linha py-2"><span className={p.status === 'cumprida' ? 'text-relva' : 'text-perigo'}>{p.status === 'cumprida' ? 'Cumprida' : 'Quebrada'}</span> · {p.descricao} ({p.criadaT})</p>)}</details>}</Painel>
        <NovaPromessa />
      </div>
    </div>
  );
}
function NovaPromessa() {
  const e = useEstado(), [tipo, setTipo] = useState<TipoPromessa>('vitorias'), [dest, setDest] = useState('diretoria:diretoria'), [alvo, setAlvo] = useState(2), [prazo, setPrazo] = useState(5), [ref, setRef] = useState('');
  const l = (e.elencos[e.usuario.clube] ?? []).map((x) => e.jogadores[x]!).filter((j) => !j.base).sort((a, b) => b.ovr - a.ovr), atleta = tipo === 'titularidade', rj = atleta ? (l.some((j) => j.id === ref) ? ref : l[0]?.id ?? '') : ref, resta = 39 - e.rodada;
  const enviar = (): void => {
    const [t, id] = (atleta ? `jogador:${rj}` : dest).split(':') as [Promessa['destinatario']['tipo'], string];
    despachar({ tipo: 'prometer', promessa: tipo, destinatario: { tipo: t, id }, alvo: tipo === 'obra' ? 1 : alvo, prazo: Math.min(prazo, Math.max(1, resta)), ref: atleta || tipo === 'reforco' ? rj : '' });
  };
  return (
    <Painel titulo="Fazer uma promessa">
      <p className="mb-3 text-nevoa">Prometer rende crédito na hora. Quebrar custa bem mais.</p>
      <Escolha rotulo="O que prometer" valor={tipo} mudar={(t) => { setTipo(t); setRef(''); setAlvo(t === 'posicao' ? e.clubes[e.usuario.clube]!.diretoria.meta : t === 'reforco' ? 1 : 2); }} opcoes={(Object.keys(PROMESSA) as TipoPromessa[]).map((k) => [k, PROMESSA[k]] as const)} />
      <div className="mb-3 grid grid-cols-2 gap-3">
        {atleta ? <Campo rotulo="Atleta"><select className="campo" value={rj} onChange={(ev) => setRef(ev.target.value)}>{l.map((j) => <option key={j.id} value={j.id}>{nomeJogador(j)}</option>)}</select></Campo>
          : <Campo rotulo="Para quem"><select className="campo" value={dest} onChange={(ev) => setDest(ev.target.value)}><option value="diretoria:diretoria">Diretoria</option><option value="torcida:torcida">Torcida</option>{GRUPOS.map((g) => <option key={g} value={`grupo:${g}`}>{ROT[g][0]}</option>)}</select></Campo>}
        {tipo === 'reforco' && <Campo rotulo="Posição"><select className="campo" value={ref} onChange={(ev) => setRef(ev.target.value)}><option value="">Qualquer</option>{POSICOES.map((p) => <option key={p}>{p}</option>)}</select></Campo>}
        {tipo !== 'obra' && <Campo rotulo={tipo === 'posicao' ? 'Terminar entre os' : tipo === 'vitorias' ? 'Vitórias' : tipo === 'reforco' ? 'Reforços' : 'Jogos como titular'}><select className="campo" value={alvo} onChange={(ev) => setAlvo(+ev.target.value)}>{Array.from({ length: tipo === 'posicao' ? 20 : tipo === 'reforco' ? 5 : 15 }, (_, i) => i + 1).map((n) => <option key={n}>{n}</option>)}</select></Campo>}
        <Campo rotulo="Prazo"><select className="campo" value={prazo} onChange={(ev) => setPrazo(+ev.target.value)}>{[3, 5, 8, 12, 20, 38].map((n) => <option key={n} value={n}>{n >= resta ? 'Fim da temporada' : `${n} rodadas`}</option>)}</select></Campo>
      </div>
      <Acao tipo="btn-cal" motivo={e.fase === 'partida' ? 'Termine a partida antes' : e.rodada >= 38 ? 'A temporada está no fim: não há prazo para uma nova promessa' : e.promessas.filter((p) => p.status === 'ativa').length >= 5 ? 'Você já tem 5 promessas ativas' : null} onClick={enviar}>Prometer</Acao>
    </Painel>
  );
}
