import { useEffect, useMemo, useState } from 'react';
import type { InfoSlot } from '../../persistencia/armazem';
import { ESTRATEGIAS } from '../../engine/ai/perfis';
import { gerarIdentidades } from '../../engine/world/gerador';
import { CLUBES_POR_PAIS, PAISES } from '../../engine/world/paises';
import { armazem, carregar, comecar, configurar, useLoja } from '../hooks/loja';
import { Acao, Campo, Confirmar, Escolha, Escudo, Modal, Painel } from '../components/base';
import { ListaSaves } from './Salvamentos';

const sortear = (): number => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0]! % 1_000_000_000; };

export function Menu() {
  const [ver, setVer] = useState<'inicio' | 'novo' | 'carregar' | 'config'>('inicio'), [ultimo, setUltimo] = useState<InfoSlot | null>(null);
  useEffect(() => { void armazem.listar().then((l) => setUltimo(l.filter((s) => s.resumo).sort((a, b) => b.salvoEm - a.salvoEm)[0] ?? null)).catch(() => setUltimo(null)); }, [ver]);
  if (ver === 'novo') return <NovoJogo voltar={() => setVer('inicio')} anterior={ultimo} />;
  return (
    <main className="relative mx-auto flex min-h-dvh max-w-md flex-col justify-end gap-3 px-5 pt-[calc(2rem+var(--topo))] pb-[calc(2rem+var(--pe))]">
      <Prancha />
      <h1 className="mb-6 text-6xl leading-[0.9] font-bold uppercase">Estádio<br /><span className="text-cal">&amp;</span> Prancheta</h1>
      {ultimo?.resumo && <button type="button" className="btn btn-cal flex-col gap-0 py-3 text-lg" onClick={() => void carregar(ultimo.slot)}>Continuar<span className="text-sm font-medium">{ultimo.resumo.clube} · {ultimo.resumo.temporada}, rodada {Math.min(38, ultimo.resumo.rodada)}</span></button>}
      <button type="button" className={`btn text-lg ${ultimo ? '' : 'btn-cal'}`} onClick={() => setVer('novo')}>Novo jogo</button>
      <button type="button" className="btn text-lg" onClick={() => setVer('carregar')}>Carregar</button>
      <button type="button" className="btn text-lg" onClick={() => setVer('config')}>Configurações</button>
      {ver === 'carregar' && <Modal titulo="Carregar jogo" fechar={() => setVer('inicio')}><ListaSaves /></Modal>}
      {ver === 'config' && <Modal titulo="Configurações" fechar={() => setVer('inicio')}><Configuracoes /></Modal>}
    </main>
  );
}
/** Marcação de prancheta: a assinatura visual do jogo. */
const Prancha = () => (
  <svg viewBox="0 0 300 330" aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[52dvh] w-full opacity-80" preserveAspectRatio="xMidYMin slice">
    <g fill="none" stroke="var(--color-linha)" strokeWidth="1.5"><path d="M20-10v290h260V-10M90 280v-52h120v52M120 280v-20h60v20M122 228a34 34 0 0 1 56 0" /><circle cx="150" cy="60" r="46" /><path d="M20 60h260" /></g>
    <g fill="none" stroke="var(--color-cal)" strokeWidth="2.5" strokeLinecap="round"><circle cx="78" cy="96" r="9" /><circle cx="214" cy="84" r="9" /><circle cx="150" cy="150" r="9" /><path d="M88 102C112 116 128 128 140 144M157 158c22 16 32 34 34 56l-8-7M191 214l6-9" /><path d="M208 93c-14 22-26 36-46 50" strokeDasharray="5 7" /></g>
    <g stroke="var(--color-giz)" strokeWidth="2.5" strokeLinecap="round"><path d="M112 178l14 14M126 178l-14 14M176 186l14 14M190 186l-14 14M60 150l14 14M74 150l-14 14" /></g>
  </svg>
);
export function Configuracoes() {
  const c = useLoja((l) => l.config);
  return <><Escolha rotulo="Velocidade inicial da partida" valor={String(c.velocidade) as '1' | '2' | '4'} mudar={(v) => configurar({ velocidade: +v as 1 | 2 | 4 })} opcoes={[['1', '1×'], ['2', '2×'], ['4', '4×']]} /><Escolha rotulo="Pausar quando sair gol" valor={c.pausarEmGol ? 's' : 'n'} mudar={(v) => configurar({ pausarEmGol: v === 's' })} opcoes={[['s', 'Sim'], ['n', 'Não']]} /><Escolha rotulo="Movimento dos jogadores em campo" valor={c.menosMovimento ? 'n' : 's'} mudar={(v) => configurar({ menosMovimento: v === 'n' })} opcoes={[['s', 'Contínuo'], ['n', 'Reduzido']]} /></>;
}
function NovoJogo({ voltar, anterior }: { voltar: () => void; anterior: InfoSlot | null }) {
  const [conf, setConf] = useState(false);
  const [seed, setSeed] = useState(sortear), [pais, setPais] = useState(0), [div, setDiv] = useState<'1' | '2' | '3'>('1'), [clube, setClube] = useState<number | null>(null), [nome, setNome] = useState('');
  const ids = useMemo(() => gerarIdentidades(seed), [seed]);
  const ini = pais * CLUBES_POR_PAIS + (+div - 1) * 20, lista = ids.slice(ini, ini + 20).sort((a, b) => b.forcaBase - a.forcaBase);
  const p = PAISES[pais]!, esc = clube === null ? null : ids[clube]!;
  const ir = (): void => comecar(seed, clube!, nome.trim() || 'Treinador');
  return (
    <main className="mx-auto max-w-2xl space-y-3 px-3 pt-[calc(0.75rem+var(--topo))] pb-36">
      <div className="flex items-center gap-2"><button type="button" className="btn btn-nu" onClick={voltar} aria-label="Voltar ao menu">←</button><h1 className="text-3xl">Novo jogo</h1></div>
      <Painel>
        <Campo rotulo="Seu nome"><input className="campo" value={nome} maxLength={30} placeholder="Como a imprensa vai te chamar" onChange={(ev) => setNome(ev.target.value)} /></Campo>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Campo rotulo="País"><select className="campo" value={pais} onChange={(ev) => { setPais(+ev.target.value); setClube(null); }}>{(['America do Sul', 'Europa'] as const).map((c) => <optgroup key={c} label={c === 'Europa' ? c : 'América do Sul'}>{PAISES.filter((x) => x.continente === c).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</optgroup>)}</select></Campo>
          <Campo rotulo="Código do mundo"><span className="flex gap-2"><input className="campo num" inputMode="numeric" value={seed} onChange={(ev) => { setSeed(Number(ev.target.value.replace(/\D/g, '').slice(0, 9)) || 0); setClube(null); }} /><button type="button" className="btn" onClick={() => { setSeed(sortear()); setClube(null); }}>Sortear</button></span></Campo>
        </div>
        <p className="mt-2 text-sm text-nevoa">Coeficiente {p.coeficiente} · Economia {p.economia} · Força média {p.forcaMedia}. O mesmo código recria sempre os mesmos clubes.</p>
      </Painel>
      <Painel titulo="Escolha o clube">
        <Escolha rotulo="Divisão" valor={div} mudar={(v) => { setDiv(v); setClube(null); }} opcoes={[['1', '1ª'], ['2', '2ª'], ['3', '3ª']]} />
        <ul>{lista.map((c) => <li key={c.id}><button type="button" aria-pressed={c.id === clube} className={`linha-toque ${c.id === clube ? 'bg-alto outline-2 -outline-offset-2 outline-cal' : ''}`} onClick={() => setClube(c.id)}><Escudo c={c} tam={34} /><span className="min-w-0 grow"><span className="block truncate font-medium">{c.nome}</span><span className="block truncate text-sm text-nevoa">{c.cidade} · {ESTRATEGIAS[c.perfil].rotulo}</span></span><span className="num text-xl" title="Força do time">{Math.round(c.forcaBase)}</span></button></li>)}</ul>
      </Painel>
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-linha bg-painel px-4 pt-3 pb-[calc(0.75rem+var(--pe))]"><div className="mx-auto max-w-2xl"><Acao tipo="btn-cal" motivo={esc ? null : 'Escolha um clube para começar'} onClick={() => (anterior ? setConf(true) : ir())}>{esc ? `Assumir ${esc.curto}` : 'Assumir clube'}</Acao></div></div>
      {conf && <Confirmar titulo="Começar novo jogo" texto="O novo jogo passa a usar o save automático. Se quiser manter o jogo anterior, volte, abra-o e guarde em um dos espaços." rotulo="Começar" sim={ir} fechar={() => setConf(false)} />}
    </main>
  );
}
