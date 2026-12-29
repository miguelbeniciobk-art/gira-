import { useRef, useState } from 'react';
import type { Estado, InstrucaoInd, Jogador, Ponto, Tatica } from '../../engine/core/tipos';
import { problemasEscalacao } from '../../engine/core/aplicar';
import { nomeJogador } from '../../engine/core/mensagens';
import { jogoDoClube } from '../../engine/competitions/calendario';
import { impedimento } from '../../engine/matches/elegibilidade';
import { INSTRUCAO_NEUTRA } from '../../engine/matches/preparar';
import { nivelAnalise } from '../../engine/players/avaliacao';
import { familiaridade } from '../../engine/players/atributos';
import { aptidao, TAM_BANCO } from '../../engine/tactics/escalacao';
import { LISTA_FORMACOES, posicaoDaVaga } from '../../engine/tactics/formacoes';
import { despachar, useEstado, verClube } from '../hooks/loja';
import { BLOCO, ESTILO, FOCO, INSTRUCOES, LINHA, SAIDA } from '../hooks/rotulos';
import { Abas, Campo, Escolha, Modal, Painel, Vazio } from '../components/base';
import { LinhaJogador, Pos } from '../components/jogador';

export function TelaPrancheta() {
  const e = useEstado(), c = e.clubes[e.usuario.clube]!, t = c.tatica, [aba, setAba] = useState<'time' | 'instrucoes' | 'funcoes' | 'adversario'>('time'), [vaga, setVaga] = useState<number | null>(null);
  const pr = problemasEscalacao(e), trava = e.fase === 'partida';
  if (trava) return <Painel titulo="Prancheta"><Vazio>A partida está em andamento. Faça substituições e mude as instruções na tela da partida.</Vazio></Painel>;
  return (
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,460px)_1fr]">
      <Painel>
        <div className="mb-3 flex items-end gap-2"><div className="grow"><Campo rotulo="Formação"><select className="campo num text-lg" value={t.formacao} onChange={(ev) => despachar({ tipo: 'definirFormacao', formacao: ev.target.value as Tatica['formacao'] })}>{LISTA_FORMACOES.map((f) => <option key={f}>{f}</option>)}</select></Campo></div><button type="button" className="btn" onClick={() => despachar({ tipo: 'escalarAuto' })}>Melhor time</button></div>
        <Campo2 e={e} t={t} abrir={setVaga} />
        <p className="mt-2 text-sm text-nevoa">Arraste para mudar o posicionamento; solte sobre um colega para trocar os dois. Toque para escolher outro atleta. No teclado, use as setas.</p>
        {pr.length > 0 && <p role="status" className="mt-2 rounded-lg border border-perigo px-3 py-2">{pr.join('. ')}.</p>}
      </Painel>
      <Painel>
        <Abas rotulo="Prancheta" valor={aba} mudar={setAba} opcoes={[['time', 'Banco'], ['instrucoes', 'Instruções'], ['funcoes', 'Funções'], ['adversario', 'Adversário']]} />
        {aba === 'time' && <Banco e={e} t={t} />}
        {aba === 'instrucoes' && <Instrucoes t={t} mudar={(mudanca) => despachar({ tipo: 'definirTatica', mudanca })} />}
        {aba === 'funcoes' && <Funcoes e={e} t={t} />}
        {aba === 'adversario' && <Adversario e={e} />}
      </Painel>
      {vaga !== null && <Vaga e={e} t={t} i={vaga} fechar={() => setVaga(null)} />}
    </div>
  );
}
type Mudanca = Partial<Pick<Tatica, 'bloco' | 'estilo' | 'construcaoCurta' | 'foco' | 'linha'>>;
/** Usado também durante a partida. */
export function Instrucoes({ t, mudar }: { t: Pick<Tatica, 'bloco' | 'estilo' | 'construcaoCurta' | 'foco' | 'linha'>; mudar: (m: Mudanca) => void }) {
  return <>
    <Escolha rotulo="Marcação" valor={t.bloco} opcoes={BLOCO} mudar={(bloco) => mudar({ bloco })} />
    <Escolha rotulo="Estilo com a bola" valor={t.estilo} opcoes={ESTILO} mudar={(estilo) => mudar({ estilo })} />
    <Escolha rotulo="Saída de jogo" valor={t.construcaoCurta ? 'curta' : 'mista'} opcoes={SAIDA} mudar={(v) => mudar({ construcaoCurta: v === 'curta' })} />
    <Escolha rotulo="Foco do ataque" valor={t.foco} opcoes={FOCO} mudar={(foco) => mudar({ foco })} />
    <Escolha rotulo="Linha defensiva" valor={t.linha} opcoes={LINHA} mudar={(linha) => mudar({ linha })} />
    <p className="text-sm text-nevoa">{[t.bloco === 'alta' ? 'Pressão alta recupera a bola mais à frente, mas cansa e abre espaço às costas.' : t.bloco === 'baixo' ? 'Bloco baixo fecha a área e cede a posse.' : '', t.linha === 'alta' ? 'Linha alta provoca impedimentos e sofre com atacantes velozes.' : t.linha === 'baixa' ? 'Linha baixa protege contra lançamentos e deixa o meio mais aberto.' : '', t.estilo === 'contra' ? 'O contra-ataque depende de velocidade.' : t.estilo === 'posse' ? 'A posse depende de passe e técnica.' : t.estilo === 'direto' ? 'O jogo direto depende de força e cabeceio.' : ''].filter(Boolean).join(' ') || 'Instruções neutras: sem riscos e sem vantagens extras.'}</p>
  </>;
}
/** Faixa de profundidade mostrada: do fundo do próprio gol até a entrada da área adversária. */
const VISTA = 1;
const familia = (j: Jogador, pos: Jogador['pos']): string => { const f = familiaridade(j.pos, j.pos2, pos); return f >= 0.99 ? 'na posição' : `${pos}: rende ${Math.round(f * 100)}%`; };

function Campo2({ e, t, abrir }: { e: Estado; t: Tatica; abrir: (i: number) => void }) {
  const ref = useRef<HTMLDivElement>(null), ini = useRef<{ x: number; y: number; moveu: boolean } | null>(null), [arr, setArr] = useState<{ i: number; p: Ponto } | null>(null);
  const c = e.identidades[e.usuario.clube]!;
  // Campo vertical: ataque para cima. x do motor = profundidade; y = lateral.
  const ponto = (cx: number, cy: number): Ponto => { const r = ref.current!.getBoundingClientRect(); return { x: 0.9 - Math.min(0.98, Math.max(0, (cy - r.top) / r.height)) * VISTA, y: Math.min(0.97, Math.max(0.03, (cx - r.left) / r.width)) }; };
  const topo = (x: number): number => ((0.9 - x) / VISTA) * 100;
  const soltar = (i: number): void => {
    const a = arr; ini.current = null; setArr(null);
    if (!a) return;
    const r = ref.current!.getBoundingClientRect();
    const alvo = t.pontos.findIndex((q, k) => k !== i && Math.hypot((q.y - a.p.y) * r.width, ((q.x - a.p.x) / VISTA) * r.height) < 26), j = t.titulares[i];
    if (alvo >= 0 && j) despachar({ tipo: 'escalar', vaga: alvo, jogador: j }); else despachar({ tipo: 'moverVaga', vaga: i, ponto: a.p });
  };
  return (
    <div ref={ref} className="relative aspect-[68/90] w-full overflow-hidden rounded-lg select-none" style={{ background: 'repeating-linear-gradient(#1d5a3a 0 8.33%, #1a5135 8.33% 16.66%)' }}>
      <svg viewBox="0 0 68 90" aria-hidden className="absolute inset-0 h-full w-full"><g fill="none" stroke="#e8f1eb" strokeOpacity=".55" strokeWidth=".35"><rect x="1" y="-10" width="66" height="91" /><path d="M1 36h66M14 81V67h40v14M25 81v-5h18v5M27 67a9 9 0 0 1 14 0" /><circle cx="34" cy="36" r="9" /></g></svg>
      {t.pontos.map((p0, i) => {
        const p = arr?.i === i ? arr.p : p0, id = t.titulares[i], j = id ? e.jogadores[id] : undefined, pos = posicaoDaVaga({ formacao: t.formacao, pontos: t.pontos.map((q, k) => (k === i ? p : q)) }, i), fora = !!j && familiaridade(j.pos, j.pos2, pos) < 0.9;
        return (
          <button key={i} type="button" aria-label={`${pos}: ${j ? `${nomeJogador(j)}, ${familia(j, pos)}` : 'vaga aberta'}`}
            className={`absolute flex w-[68px] -translate-x-1/2 -translate-y-1/2 touch-none flex-col items-center ${arr?.i === i ? 'z-10 scale-110' : ''}`} style={{ left: `${p.y * 100}%`, top: `${topo(p.x)}%` }}
            onPointerDown={(ev) => { ini.current = { x: ev.clientX, y: ev.clientY, moveu: false }; ev.currentTarget.setPointerCapture(ev.pointerId); }}
            onPointerMove={(ev) => { const s = ini.current; if (!s) return; if (!s.moveu && Math.hypot(ev.clientX - s.x, ev.clientY - s.y) < 8) return; s.moveu = true; setArr({ i, p: ponto(ev.clientX, ev.clientY) }); }}
            onPointerUp={() => { if (ini.current?.moveu) soltar(i); else { ini.current = null; abrir(i); } }} onPointerCancel={() => { ini.current = null; setArr(null); }}
            onKeyDown={(ev) => { const d = { ArrowUp: [0.02, 0], ArrowDown: [-0.02, 0], ArrowLeft: [0, -0.02], ArrowRight: [0, 0.02] }[ev.key]; if (d) { ev.preventDefault(); despachar({ tipo: 'moverVaga', vaga: i, ponto: { x: p0.x + d[0]!, y: p0.y + d[1]! } }); } else if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); abrir(i); } }}>
            <span className={`num grid h-9 w-9 place-items-center rounded-full border-2 text-base shadow-md shadow-black/40 ${j ? '' : 'border-dashed'} ${fora ? 'border-perigo' : 'border-giz'}`} style={{ background: j ? c.cor1 : '#0d1412', color: j ? contraste(c.cor1) : '#eff4f0' }}>{j ? Math.round(j.ovr) : '+'}</span>
            <span className="mt-0.5 max-w-full truncate rounded bg-noite/85 px-1 text-[13px] leading-[18px] font-medium">{j ? j.sobrenome : pos}{t.capitao === id && j ? ' ©' : ''}</span>
            {j && <span className={`text-[12px] leading-none font-semibold ${fora ? 'rounded bg-noite/85 px-1 py-0.5 text-perigo' : 'text-giz'}`}>{pos}</span>}
          </button>
        );
      })}
    </div>
  );
}
export const contraste = (h: string): string => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 140 ? '#111814' : '#ffffff'; };

function Vaga({ e, t, i, fechar }: { e: Estado; t: Tatica; i: number; fechar: () => void }) {
  const pos = posicaoDaVaga(t, i), id = t.titulares[i] ?? null, atual = id ? e.jogadores[id] : undefined, adv = jogoDoClube(e, e.usuario.clube)?.adversario ?? null, [aba, setAba] = useState<'trocar' | 'orientar'>('trocar');
  const l = (e.elencos[e.usuario.clube] ?? []).map((x) => e.jogadores[x]!).filter((j) => !j.base && j.id !== id).map((j) => ({ j, m: impedimento(j, e.usuario.clube, adv), a: aptidao(j, pos) })).sort((a, b) => +!!a.m - +!!b.m || b.a - a.a);
  const ind = { ...INSTRUCAO_NEUTRA, ...(id ? t.individuais[id] : {}) } as InstrucaoInd;
  return (
    <Modal titulo={atual ? `${pos} · ${nomeJogador(atual)}` : `Vaga de ${pos}`} fechar={fechar}>
      {atual && <Abas rotulo="Vaga" valor={aba} mudar={setAba} opcoes={[['trocar', 'Trocar atleta'], ['orientar', 'Instruções individuais']]} />}
      {aba === 'orientar' && id ? INSTRUCOES.map(([k, r, o]) => <Escolha key={k} rotulo={r} opcoes={o} valor={String(ind[k]) as '-1' | '0' | '1'} mudar={(v) => despachar({ tipo: 'instruir', jogador: id, instrucao: { [k]: +v } })} />) : <>
        {atual && <button type="button" className="btn mb-2 w-full" onClick={() => { despachar({ tipo: 'escalar', vaga: i, jogador: null }); fechar(); }}>Deixar a vaga aberta</button>}
        {l.map(({ j, m }) => m ? <div key={j.id} className="linha-toque opacity-80"><Pos>{j.pos}</Pos><span className="min-w-0 grow"><span className="block truncate">{nomeJogador(j)}</span><span className="block text-sm text-perigo">{m}</span></span></div>
          : <LinhaJogador key={j.id} e={e} j={j} pos={pos} detalhe={`${familia(j, pos)} · condição ${Math.round(j.condicao)}%${t.titulares.includes(j.id) ? ' · titular' : t.banco.includes(j.id) ? ' · banco' : ''}`} onClick={() => { if (despachar({ tipo: 'escalar', vaga: i, jogador: j.id })) fechar(); }} />)}
      </>}
    </Modal>
  );
}
function Banco({ e, t }: { e: Estado; t: Tatica }) {
  const adv = jogoDoClube(e, e.usuario.clube)?.adversario ?? null, el = (e.elencos[e.usuario.clube] ?? []).map((x) => e.jogadores[x]!).filter((j) => !j.base && !t.titulares.includes(j.id));
  const banco = t.banco.map((x) => e.jogadores[x]!).filter(Boolean), resto = el.filter((j) => !t.banco.includes(j.id)).sort((a, b) => b.ovr - a.ovr);
  const linha = (j: Jogador, dentro: boolean) => { const m = impedimento(j, e.usuario.clube, adv); return <div key={j.id} className="flex items-center gap-2 border-b border-linha"><div className="min-w-0 grow [&>button]:border-0"><LinhaJogador e={e} j={j} detalhe={m ?? `Condição ${Math.round(j.condicao)}%`} /></div><button type="button" className="btn shrink-0 px-3" disabled={!dentro && !!m} aria-label={`${dentro ? 'Tirar' : 'Pôr'} ${j.sobrenome} ${dentro ? 'do' : 'no'} banco`} onClick={() => despachar({ tipo: 'definirBanco', jogador: j.id, dentro: !dentro })}>{dentro ? 'Tirar' : 'Pôr'}</button></div>; };
  return <><h3 className="text-lg">Banco ({banco.length}/{TAM_BANCO})</h3>{banco.length ? banco.map((j) => linha(j, true)) : <Vazio>Nenhum reserva relacionado.</Vazio>}<h3 className="mt-5 text-lg">Fora da relação</h3>{resto.length ? resto.map((j) => linha(j, false)) : <Vazio>Todos foram relacionados.</Vazio>}</>;
}
function Funcoes({ e, t }: { e: Estado; t: Tatica }) {
  const l = t.titulares.flatMap((x) => (x && e.jogadores[x] ? [e.jogadores[x]!] : []));
  const F = [['capitao', 'Capitão', 'A liderança dele ajuda o time inteiro.'], ['faltas', 'Cobrador de faltas', 'Conta finalização e técnica.'], ['penaltis', 'Cobrador de pênaltis', 'Conta finalização e compostura.'], ['escanteios', 'Cobrador de escanteios', 'Conta cruzamento.']] as const;
  return <div className="space-y-4">{F.map(([k, r, d]) => <Campo key={k} rotulo={r} dica={d}><select className="campo" value={t[k] ?? ''} onChange={(ev) => despachar({ tipo: 'definirFuncao', funcao: k, jogador: ev.target.value || null })}><option value="">Automático</option>{l.map((j) => <option key={j.id} value={j.id}>{nomeJogador(j)} ({j.pos})</option>)}</select></Campo>)}</div>;
}
function Adversario({ e }: { e: Estado }) {
  const j = jogoDoClube(e, e.usuario.clube), n = nivelAnalise(e);
  if (!j) return <Vazio>Não há próximo adversário.</Vazio>;
  const a = e.clubes[j.adversario]!, id = e.identidades[j.adversario]!, h = (e.elencos[a.id] ?? []).map((x) => e.jogadores[x]!).filter((x) => !x.base && !x.lesao && !x.suspensao).sort((x, y) => y.ovr - x.ovr), r = (l: readonly (readonly [string, string])[], v: string): string => l.find((x) => x[0] === v)![1];
  return (
    <div className="space-y-3">
      <button type="button" className="btn w-full" onClick={() => verClube(a.id)}>{id.nome}</button>
      <p>Joga no {a.tatica.formacao}. Força {Math.round(e.forca[a.id]!)} contra {Math.round(e.forca[e.usuario.clube]!)} do seu time.</p>
      {n >= 1 ? <p>Marcação: {r(BLOCO, a.tatica.bloco).toLowerCase()}. Estilo: {r(ESTILO, a.tatica.estilo).toLowerCase()}.</p> : null}
      {n >= 2 ? <p>Ataque: {r(FOCO, a.tatica.foco).toLowerCase()}. Linha defensiva {r(LINHA, a.tatica.linha).toLowerCase()}.</p> : null}
      {n >= 3 ? <div><h3 className="text-lg">Principais nomes</h3>{h.slice(0, 5).map((x) => <LinhaJogador key={x.id} e={e} j={x} />)}</div> : <p className="text-sm text-nevoa">Um analista melhor e mais investimento em análise de dados revelam {n === 0 ? 'o estilo de jogo' : n === 1 ? 'o foco de ataque e a linha defensiva' : 'os principais nomes'} do adversário.</p>}
    </div>
  );
}
