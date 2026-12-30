import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { overall } from '../engine/jogador';
import { luminancia } from '../engine/mundo';
import type { Clube, Jogador, Momento, Posicao } from '../engine/tipos';

type Tom = 'principal' | 'neutro' | 'destaque' | 'perigo';
const TONS: Record<Tom, string> = {
  principal: 'bg-campo text-white hover:bg-campo-2', neutro: 'border border-[#98a59d] bg-white text-tinta hover:bg-papel',
  destaque: 'bg-cartao text-tinta hover:brightness-95', perigo: 'border border-perigo bg-white text-perigo hover:bg-[#fdf0ef]',
};
export function Botao({ tom = 'neutro', cheio, ativo, className = '', ...p }: { tom?: Tom; cheio?: boolean; ativo?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" aria-pressed={ativo} {...p}
    className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 text-[15px] font-semibold disabled:opacity-45 ${TONS[ativo ? 'principal' : tom]} ${cheio ? 'w-full' : ''} ${className}`} />;
}
export function Painel({ titulo, acao, children, className = '' }: { titulo?: string; acao?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-lg bg-white p-4 ${className}`}>
      {titulo && <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2>{titulo}</h2>{acao}</div>}
      {children}
    </section>
  );
}
export function Medidor({ rotulo, valor, max = 100, texto, ruim = 30 }: { rotulo: string; valor: number; max?: number; texto?: string; ruim?: number }) {
  const pct = Math.max(0, Math.min(100, (valor / max) * 100));
  return (
    <div>
      <div className="flex justify-between gap-2 text-[15px]"><span>{rotulo}</span><span className="num font-semibold">{texto ?? Math.round(valor)}</span></div>
      <div className="mt-1 h-2 rounded-full bg-papel" role="meter" aria-label={rotulo} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.round(valor)}>
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: pct < ruim ? 'var(--color-perigo)' : 'var(--color-campo-2)' }} />
      </div>
    </div>
  );
}
export function Escudo({ clube, tam = 36 }: { clube: Pick<Clube, 'cores' | 'sigla'>; tam?: number }) {
  const id = useId();
  const [a, b] = clube.cores;
  return (
    <svg width={tam} height={tam * 1.15} viewBox="0 0 40 46" aria-hidden className="shrink-0">
      <defs><clipPath id={id}><path d="M3 4h34v20c0 11-8 17-17 20C11 41 3 35 3 24z" /></clipPath></defs>
      <g clipPath={`url(#${id})`}><rect width="40" height="46" fill={a} /><path d="M0 34 40 6v14L0 46z" fill={b} /></g>
      <path d="M3 4h34v20c0 11-8 17-17 20C11 41 3 35 3 24z" fill="none" stroke={luminancia(a) > 0.85 ? '#6d7a72' : 'rgba(0,0,0,.45)'} strokeWidth="2" />
    </svg>
  );
}
export function Modal({ titulo, fechar, children }: { titulo: string; fechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const sair = useRef(fechar);
  sair.current = fechar;
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={titulo} onCancel={(e) => { e.preventDefault(); sair.current(); }} onClick={(e) => { if (e.target === ref.current) fechar(); }}
      className="m-auto max-h-[88dvh] w-[min(560px,calc(100vw-24px))] overflow-y-auto rounded-xl bg-white p-0 text-tinta backdrop:bg-black/60">
      <div className="p-4">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2>{titulo}</h2>
          <button type="button" onClick={fechar} aria-label="Fechar" className="-mt-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-md hover:bg-papel"><X size={22} /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Opcoes<T extends string | number>({ rotulo, valor, ops, mudar }: { rotulo: string; valor: T; ops: readonly (readonly [T, string])[]; mudar: (v: T) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-[15px] text-fosco">{rotulo}</legend>
      <div className="flex flex-wrap gap-1.5">
        {ops.map(([v, t]) => <Botao key={v} ativo={v === valor} onClick={() => mudar(v)} className="flex-1 whitespace-nowrap px-2.5!">{t}</Botao>)}
      </div>
    </fieldset>
  );
}
export function CampoNum({ rotulo, valor, mudar, min = 0, max, passo = 1, ajuda }: { rotulo: string; valor: number; mudar: (v: number) => void; min?: number; max?: number; passo?: number; ajuda?: string }) {
  return (
    <label className="block text-[15px]"><span className="text-fosco">{rotulo}</span>
      <input type="number" inputMode="numeric" min={min} max={max} step={passo} value={valor} onChange={(e) => mudar(Math.max(min, Number(e.target.value) || 0))} />
      {ajuda && <span className="text-sm text-fosco">{ajuda}</span>}
    </label>
  );
}
const COR_POS: Record<Posicao, string> = { GOL: '#8a5a00', ZAG: '#1d4f8f', LAT: '#1d4f8f', VOL: '#0f6b3d', MEI: '#0f6b3d', PON: '#a3261d', CA: '#a3261d' };
export const Pos = ({ p }: { p: Posicao }) => <span className="inline-block w-10 rounded text-center text-sm font-semibold text-white" style={{ background: COR_POS[p] }}>{p}</span>;
export const Nota = ({ v }: { v: number }) => <span className="num font-placar text-xl font-bold">{v}</span>;
export const Forca = ({ j }: { j: Jogador }) => <Nota v={overall(j)} />;
export function Forma({ f }: { f: Clube['forma'] }) {
  if (!f.length) return <span className="text-fosco">Sem jogos</span>;
  return <span className="inline-flex gap-1">{f.map((r, i) => (
    <span key={i} className={`grid size-6 place-items-center rounded text-sm font-semibold ${r === 'V' ? 'bg-bom text-white' : r === 'D' ? 'bg-perigo text-white' : 'bg-linha'}`}>{r}</span>))}</span>;
}
export const Vazio = ({ children }: { children: ReactNode }) => <p className="py-3 text-fosco">{children}</p>;
export const dataDe = (m: Momento) => `rod. ${m.rodada}/${m.temporada}`;
export const pct = (v: number) => `${Math.round(v * 100)}%`;
export const nota1 = (v: number) => v.toFixed(1).replace('.', ',');
