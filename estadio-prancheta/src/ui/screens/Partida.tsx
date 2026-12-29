import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Atleta, Estado, Grito, Partida, ResultadoPartida, TipoEvento } from '../../engine/core/tipos';
import { MAX_PARADAS, MAX_SUBS, notaDe, podeSubstituir, posseDe, rotuloTempo } from '../../engine/matches/lod1';
import { avancarQuieto, comEspera, configurar, despachar, lerLoja, navegar, redesenhar, useEstado, useLoja } from '../hooks/loja';
import { milhar } from '../hooks/rotulos';
import { Abas, Acao, Barra, corNota, Escudo, Modal, Painel, Vazio } from '../components/base';
import { CampoAoVivo, coresDaPartida, fotografar, type Quadro } from '../components/campo';
import { Comparar } from '../components/graficos';
import { Pos } from '../components/jogador';
import { Instrucoes } from './Prancheta';

const PASSO = 50;
const nota = (n: number): string => n.toFixed(1).replace('.', ',');
const GRITOS: readonly (readonly [Grito, string])[] = [['incentivar', 'Incentivar'], ['cobrar', 'Cobrar'], ['acalmar', 'Acalmar'], ['concentrar', 'Concentrar']];
const DESTAQUE = new Set<TipoEvento>(['gol', 'vermelho', 'penalti', 'cartao', 'lesao', 'sub', 'info', 'trave']);

export function TelaPartida() {
  const e = useEstado(), p = e.partida;
  if (!p) return <Painel titulo="Partida"><Vazio>{e.fase === 'rodada' ? 'Nenhuma partida em andamento. Comece pelo Painel.' : 'A temporada terminou. Não há jogos agora.'}</Vazio><button type="button" className="btn btn-cal mt-3 w-full" onClick={() => navegar('painel')}>Ir para o Painel</button></Painel>;
  return <AoVivo e={e} p={p} />;
}
function AoVivo({ e, p }: { e: Estado; p: Partida }) {
  const config = useLoja((l) => l.config), [rodando, setRodando] = useState(false), [aba, setAba] = useState<'lances' | 'numeros' | 'atletas'>('lances'), [folha, setFolha] = useState<'subs' | 'tatica' | null>(null), [festa, setFesta] = useState<string | null>(null);
  const anterior = useRef<Quadro | null>(null), acum = useRef(0), cores = useMemo(() => coresDaPartida(e, p), [p.casa, p.fora]); // eslint-disable-line react-hooks/exhaustive-deps
  const fracao = useCallback(() => Math.min(1, acum.current / PASSO), []);
  const jogando = (p.fase === 'jogo' || p.fase === 'parado') && rodando && !folha && !festa;
  useEffect(() => {
    if (!jogando) return;
    let vivo = true, ant = performance.now(), avisado = ant, id = 0;
    const laco = (agora: number): void => {
      if (!vivo) return;
      acum.current += Math.min(250, agora - ant); ant = agora;
      while (acum.current >= PASSO) {
        const antes = lerLoja().estado?.partida;
        if (!antes) return;
        acum.current -= PASSO; anterior.current = fotografar(antes);
        avancarQuieto(lerLoja().config.velocidade, false);
        const d = lerLoja().estado!.partida!, mudou = d.fase === 'intervalo' || d.fase === 'fim' || d.fase === 'decisao' || d.eventos.length !== antes.eventos.length;
        if (mudou || agora - avisado > 400) { avisado = agora; redesenhar(); }
        if (d.gols.length > antes.gols.length && lerLoja().config.pausarEmGol) { const g = d.gols[d.gols.length - 1]!; setFesta(`${lerLoja().estado!.jogadores[g.id]?.sobrenome ?? ''}`.trim() || 'Gol'); }
        if (d.fase !== 'jogo' && d.fase !== 'parado') { acum.current = 0; return; }
      }
      id = requestAnimationFrame(laco);
    };
    id = requestAnimationFrame(laco);
    return () => { vivo = false; cancelAnimationFrame(id); redesenhar(); };
  }, [jogando]);
  useEffect(() => { if (!festa) return; const t = setTimeout(() => setFesta(null), 2200); return () => clearTimeout(t); }, [festa]);
  useEffect(() => { const f = (): void => { if (document.hidden) setRodando(false); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, []);
  // A tela não pode apagar no meio da partida.
  useEffect(() => { if (!jogando) return; let l: WakeLockSentinel | null = null, sair = false; navigator.wakeLock?.request('screen').then((x) => { if (sair) void x.release(); else l = x; }).catch(() => undefined); return () => { sair = true; void l?.release(); }; }, [jogando]);

  const meu = p.meuTime, c = p.times[meu], bloqSub = podeSubstituir(p, meu), espera = c.ultimoGrito + 960 - p.tick, casa = e.identidades[p.casa]!, fora = e.identidades[p.fora]!;
  return (
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(320px,1fr)]">
      <div className="space-y-3">
        <section className="painel overflow-hidden p-0">
          <div className="flex items-center gap-2 px-3 py-2">
            <Escudo c={casa} tam={30} /><span className="min-w-0 grow truncate font-semibold"><i aria-hidden className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full border border-giz" style={{ background: cores[0] }} />{casa.sigla}</span>
            <div className="text-center"><p className="num text-3xl leading-none" aria-label={`Placar: ${casa.curto} ${p.placar[0]}, ${fora.curto} ${p.placar[1]}`}>{p.placar[0]} × {p.placar[1]}</p><p className="num text-nevoa">{p.fase === 'intervalo' ? 'Intervalo' : p.fase === 'fim' ? 'Fim de jogo' : rotuloTempo(p)}</p></div>
            <span className="min-w-0 grow truncate text-right font-semibold">{fora.sigla}<i aria-hidden className="ml-1.5 inline-block h-2.5 w-2.5 rounded-full border border-giz" style={{ background: cores[1] }} /></span><Escudo c={fora} tam={30} />
          </div>
          <div className="relative"><CampoAoVivo anterior={anterior} fracao={fracao} cores={cores} />{festa && <div className="surgir absolute inset-0 grid place-content-center bg-noite/60 text-center"><p className="num text-6xl leading-none text-cal uppercase">Gol</p><p className="text-xl font-semibold">{festa}</p></div>}</div>
          <div className="space-y-2 p-3">
            {p.fase === 'fim' ? <Acao tipo="btn-cal" onClick={() => comEspera('Simulando as 1.080 partidas da rodada…', () => { if (despachar({ tipo: 'fecharRodada' })) navegar('painel'); })}>Fechar rodada</Acao>
              : p.fase === 'intervalo' ? <button type="button" className="btn btn-cal w-full" onClick={() => { if (despachar({ tipo: 'retomarIntervalo' })) { anterior.current = null; setRodando(true); } }}>Começar segundo tempo</button>
                : <div className="flex gap-2"><button type="button" className="btn btn-cal grow" onClick={() => setRodando(!rodando)}>{rodando ? 'Pausar' : p.tick ? 'Continuar' : 'Apito inicial'}</button>{([1, 2, 4] as const).map((v) => <button key={v} type="button" aria-pressed={config.velocidade === v} className={`btn num px-0 text-lg ${config.velocidade === v ? 'border-cal text-cal' : ''}`} onClick={() => configurar({ velocidade: v })}>{v}×</button>)}</div>}
            {p.fase !== 'fim' && <>
              <div className="grid grid-cols-3 gap-2"><button type="button" className="btn px-2" disabled={!!bloqSub} onClick={() => setFolha('subs')}>Trocar ({MAX_SUBS - c.subs})</button><button type="button" className="btn px-2" onClick={() => setFolha('tatica')}>Tática</button><button type="button" className="btn px-2" onClick={() => { setRodando(false); comEspera('Simulando até o fim…', () => { anterior.current = null; despachar({ tipo: 'simularAteFim' }); }); }}>Até o fim</button></div>
              {bloqSub && <p className="text-sm text-nevoa">{bloqSub}.</p>}
              <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Orientações à beira do campo">{GRITOS.map(([g, r]) => <button key={g} type="button" className="btn px-0 text-[13px]" disabled={espera > 0} onClick={() => despachar({ tipo: 'gritar', grito: g })}>{r}</button>)}</div>
              {espera > 0 && <p className="text-sm text-nevoa">O time assimila a última orientação. Nova em {Math.ceil(espera / 120)} min de jogo.</p>}
            </>}
          </div>
        </section>
        <p className="px-1 text-sm text-nevoa">Público: {milhar(p.publico)} · Gramado {Math.round(p.gramado)}% · Paradas usadas {c.paradas}/{MAX_PARADAS}</p>
      </div>
      <Painel>
        <Abas rotulo="Partida" valor={aba} mudar={setAba} opcoes={[['lances', 'Lances'], ['numeros', 'Números'], ['atletas', 'Atletas']]} />
        {aba === 'lances' && <Lances e={e} p={p} />}
        {aba === 'numeros' && <Numeros est={[{ ...p.est[0], posse: posseDe(p)[0] }, { ...p.est[1], posse: posseDe(p)[1] }]} siglas={[casa.sigla, fora.sigla]} />}
        {aba === 'atletas' && <Atletas p={p} siglas={[casa.sigla, fora.sigla]} />}
      </Painel>
      {folha === 'subs' && <Trocas e={e} p={p} fechar={() => setFolha(null)} />}
      {folha === 'tatica' && <Modal titulo="Mudar a tática" fechar={() => setFolha(null)}><Instrucoes t={c.tatica} mudar={(mudanca) => despachar({ tipo: 'ajustarAoVivo', mudanca })} /><p className="mt-3 text-sm text-nevoa">Vale só para esta partida.</p></Modal>}
      {p.fase === 'decisao' && <Decisao p={p} />}
    </div>
  );
}

function Lances({ e, p }: { e: Estado; p: Partida }) {
  const l = p.eventos.slice().reverse();
  if (!l.length) return <Vazio>Os lances aparecem aqui com a bola rolando.</Vazio>;
  return <ol aria-live="polite" className="max-h-[60dvh] overflow-y-auto">{l.map((x, i) => <li key={l.length - i} className={`flex gap-3 border-b border-linha py-2 last:border-0 ${x.tipo === 'gol' ? 'text-lg font-semibold text-cal' : DESTAQUE.has(x.tipo) ? 'font-medium' : 'text-nevoa'}`}><span className="num w-8 shrink-0 text-right">{x.min}'</span><span className="num w-10 shrink-0 text-nevoa">{x.tipo === 'info' ? '' : e.identidades[x.time ? p.fora : p.casa]!.sigla}</span><span>{x.texto}</span></li>)}</ol>;
}
export function Numeros({ est, siglas }: { est: ResultadoPartida['est']; siglas: [string, string] }) {
  const [a, b] = est, pct = (x: typeof a): number => (x.passes ? Math.round((x.certos / x.passes) * 100) : 0);
  return (
    <div>
      <div className="mb-1 flex justify-between font-semibold"><span><i aria-hidden className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-serie-a" />{siglas[0]}</span><span>{siglas[1]}<i aria-hidden className="ml-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-serie-b" /></span></div>
      <Comparar rotulo="Posse de bola" a={a.posse} b={b.posse} f={(n) => `${n}%`} /><Comparar rotulo="Finalizações" a={a.fin} b={b.fin} /><Comparar rotulo="Finalizações certas" a={a.gol} b={b.gol} /><Comparar rotulo="Gols esperados (xG)" a={a.xg} b={b.xg} f={(n) => n.toFixed(2).replace('.', ',')} />
      <Comparar rotulo="Passes certos" a={a.certos} b={b.certos} /><Comparar rotulo="Precisão do passe" a={pct(a)} b={pct(b)} f={(n) => `${n}%`} /><Comparar rotulo="Desarmes" a={a.des} b={b.des} /><Comparar rotulo="Faltas" a={a.faltas} b={b.faltas} /><Comparar rotulo="Amarelos" a={a.ca} b={b.ca} /><Comparar rotulo="Vermelhos" a={a.cv} b={b.cv} /><Comparar rotulo="Escanteios" a={a.esc} b={b.esc} /><Comparar rotulo="Impedimentos" a={a.imp} b={b.imp} />
    </div>
  );
}
function Atletas({ p, siglas }: { p: Partida; siglas: [string, string] }) {
  const [t, setT] = useState<'0' | '1'>(String(p.meuTime) as '0' | '1'), l = [...p.campo.filter((a) => a.time === +t), ...p.sairam.filter((a) => a.time === +t)];
  return <><Abas rotulo="Time" valor={t} mudar={setT} opcoes={[['0', siglas[0]], ['1', siglas[1]]]} /><ul>{l.map((a) => <li key={a.id} className="linha-toque"><Pos>{a.pos}</Pos><span className="min-w-0 grow"><span className="block truncate">{a.nome}</span><span className="text-sm text-nevoa">{[a.expulso ? 'expulso' : a.fora ? 'saiu' : '', a.est.g ? `${a.est.g} gol(s)` : '', a.est.a ? `${a.est.a} assist.` : '', a.amarelo ? 'amarelo' : '', `${a.est.cer}/${a.est.pas} passes`].filter(Boolean).join(' · ')}</span></span><span className="w-14 shrink-0"><Barra valor={a.energia} rotulo="Energia" /></span><span className={`num w-9 text-right text-xl ${corNota(notaDe(p, a) * 10)}`}>{nota(notaDe(p, a))}</span></li>)}</ul></>;
}
const LinhaAtleta = ({ a, p, marcado, onClick }: { a: Atleta; p?: Partida; marcado?: boolean; onClick: () => void }) => <button type="button" aria-pressed={marcado} className={`linha-toque ${marcado ? 'bg-alto outline-2 -outline-offset-2 outline-cal' : ''}`} onClick={onClick}><Pos>{a.pos}</Pos><span className="min-w-0 grow truncate">{a.nome}{a.amarelo ? ' (amarelo)' : ''}{a.mancando ? ' (lesionado)' : ''}</span><span className="w-14 shrink-0"><Barra valor={a.energia} rotulo="Energia" /></span>{p && <span className="num w-9 text-right text-lg">{nota(notaDe(p, a))}</span>}</button>;
function Trocas({ e, p, fechar }: { e: Estado; p: Partida; fechar: () => void }) {
  const [sai, setSai] = useState<string | null>(null), [entra, setEntra] = useState<string | null>(null), m = podeSubstituir(p, p.meuTime);
  const ovr = (id: string): number => Math.round(e.jogadores[id]?.ovr ?? 0);
  return (
    <Modal titulo="Substituições" fechar={fechar}>
      <p className="mb-3 text-nevoa">Trocas feitas agora contam como uma única parada. Quem sai não volta.</p>
      <h3 className="text-lg">Quem sai</h3>{p.campo.filter((a) => a.time === p.meuTime && !a.fora).map((a) => <LinhaAtleta key={a.id} a={a} p={p} marcado={sai === a.id} onClick={() => setSai(a.id)} />)}
      <h3 className="mt-4 text-lg">Quem entra</h3>{p.banco[p.meuTime].length ? p.banco[p.meuTime].map((a) => <div key={a.id} className="flex items-center gap-2"><LinhaAtleta a={a} marcado={entra === a.id} onClick={() => setEntra(a.id)} /><span className="num w-8 text-right text-lg">{ovr(a.id)}</span></div>) : <Vazio>Não há mais reservas.</Vazio>}
      <div className="sticky bottom-0 mt-4 bg-painel pt-2"><Acao tipo="btn-cal" motivo={m ?? (!sai || !entra ? 'Escolha quem sai e quem entra' : null)} onClick={() => { if (despachar({ tipo: 'substituir', sai: sai!, entra: entra! })) { setSai(null); setEntra(null); } }}>Confirmar troca</Acao></div>
    </Modal>
  );
}
function Decisao({ p }: { p: Partida }) {
  const a = p.campo[p.decisaoDe], m = podeSubstituir(p, p.meuTime);
  if (!a) return null;
  const grave = !!a.lesao && a.lesao.rodadas > 3;
  return (
    <Modal titulo={`${a.nome} se machucou`} fechar={() => undefined}>
      <p className="mb-3">{a.lesao ? `${a.lesao.nome}, previsão de ${a.lesao.rodadas} rodada(s) fora.` : 'Lesão em avaliação.'} O jogo espera sua decisão.</p>
      {m ? <p className="mb-3 text-perigo">{m}.</p> : p.banco[p.meuTime].map((b) => <LinhaAtleta key={b.id} a={b} onClick={() => despachar({ tipo: 'decidirLesao', entra: b.id })} />)}
      <button type="button" className="btn btn-perigo mt-4 w-full" onClick={() => despachar({ tipo: 'decidirLesao', entra: null })}>{grave ? 'Continuar com um a menos' : 'Manter em campo no sacrifício'}</button>
    </Modal>
  );
}
