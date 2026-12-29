import { useEffect, useRef, type ReactNode } from 'react';
import type { IdentidadeClube, StatusFinanceiro } from '../../engine/core/tipos';
import { useLoja } from '../hooks/loja';

export function Painel({ titulo, acao, children, className = '' }: { titulo?: string; acao?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`painel ${className}`}>
      {(titulo || acao) && <div className="mb-3 flex items-center justify-between gap-3">{titulo && <h2 className="text-xl">{titulo}</h2>}{acao}</div>}
      {children}
    </section>
  );
}
export const Vazio = ({ children }: { children: ReactNode }) => <p className="rounded-lg border border-dashed border-linha px-4 py-6 text-center text-nevoa">{children}</p>;
/** Botão que, quando bloqueado, explica o motivo logo abaixo. */
export function Acao({ motivo, children, onClick, tipo = '', className = '' }: { motivo?: string | null; children: ReactNode; onClick: () => void; tipo?: 'btn-cal' | 'btn-perigo' | ''; className?: string }) {
  return (
    <div className={className}>
      <button type="button" className={`btn w-full ${tipo}`} disabled={!!motivo} onClick={onClick}>{children}</button>
      {motivo && <p className="mt-1 text-sm text-nevoa">{motivo}</p>}
    </div>
  );
}
export function Abas<T extends string>({ valor, opcoes, mudar, rotulo }: { valor: T; opcoes: readonly (readonly [T, string])[]; mudar: (v: T) => void; rotulo: string }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div ref={ref} role="tablist" aria-label={rotulo} className="rolagem mb-3 flex gap-1 border-b border-linha"
      onKeyDown={(ev) => { const d = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0; if (!d) return; const i = (opcoes.findIndex((o) => o[0] === valor) + d + opcoes.length) % opcoes.length; mudar(opcoes[i]![0]); (ref.current?.children[i] as HTMLElement | undefined)?.focus(); }}>
      {opcoes.map(([v, r]) => (
        <button key={v} type="button" role="tab" aria-selected={v === valor} tabIndex={v === valor ? 0 : -1} onClick={() => mudar(v)}
          className={`min-h-11 shrink-0 border-b-3 px-3 font-semibold ${v === valor ? 'border-cal text-giz' : 'border-transparent text-nevoa'}`}>{r}</button>
      ))}
    </div>
  );
}
/** Grupo de escolha única. */
export function Escolha<T extends string>({ rotulo, valor, opcoes, mudar, desligado }: { rotulo: string; valor: T; opcoes: readonly (readonly [T, string])[]; mudar: (v: T) => void; desligado?: boolean }) {
  return (
    <fieldset className="mb-3 min-w-0">
      <legend className="mb-1 text-sm text-nevoa">{rotulo}</legend>
      <div className="flex flex-wrap gap-1.5">
        {opcoes.map(([v, r]) => <button key={v} type="button" aria-pressed={v === valor} disabled={desligado} onClick={() => mudar(v)} className={`btn grow px-3 ${v === valor ? 'btn-cal' : ''}`}>{r}</button>)}
      </div>
    </fieldset>
  );
}
export function Campo({ rotulo, children, dica }: { rotulo: string; children: ReactNode; dica?: string }) {
  return <label className="block min-w-0"><span className="mb-1 block text-sm text-nevoa">{rotulo}</span>{children}{dica && <span className="mt-1 block text-sm text-nevoa">{dica}</span>}</label>;
}
export function Numero({ rotulo, valor, mudar, passo, min = 0, max = 1e12, dica }: { rotulo: string; valor: number; mudar: (v: number) => void; passo: number; min?: number; max?: number; dica?: string }) {
  const por = (v: number): void => mudar(Math.min(max, Math.max(min, Math.round(v))));
  return (
    <div className="min-w-0">
      <Campo rotulo={rotulo}><input className="campo num text-lg" inputMode="numeric" value={valor.toLocaleString('pt-BR')} onChange={(ev) => por(Number(ev.target.value.replace(/\D/g, '')) || 0)} /></Campo>
      <div className="mt-1 flex items-center gap-1.5">
        <button type="button" className="btn grow" aria-label={`Diminuir ${rotulo}`} onClick={() => por(valor - passo)}>−</button>
        <button type="button" className="btn grow" aria-label={`Aumentar ${rotulo}`} onClick={() => por(valor + passo)}>+</button>
      </div>
      {dica && <p className="mt-1 text-sm text-nevoa">{dica}</p>}
    </div>
  );
}
export function Modal({ titulo, fechar, children }: { titulo: string; fechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); return () => d?.close(); }, []);
  return (
    <dialog ref={ref} aria-label={titulo} onCancel={(ev) => { ev.preventDefault(); fechar(); }} onClick={(ev) => { if (ev.target === ref.current) fechar(); }}
      className="surgir m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-2xl bg-painel p-0 sm:m-auto sm:max-w-xl sm:rounded-2xl">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-linha bg-painel py-1.5 pr-2 pl-4"><h2 className="text-xl">{titulo}</h2><button type="button" className="btn btn-nu" onClick={fechar} aria-label="Fechar">✕</button></div>
      <div className="p-4 pb-[calc(1.5rem+var(--pe))]">{children}</div>
      <Toasts />
    </dialog>
  );
}
export function Confirmar({ titulo, texto, rotulo, sim, fechar, perigo }: { titulo: string; texto: string; rotulo: string; sim: () => void; fechar: () => void; perigo?: boolean }) {
  return <Modal titulo={titulo} fechar={fechar}><p className="mb-4">{texto}</p><div className="flex gap-2"><button type="button" className="btn grow" onClick={fechar}>Voltar</button><button type="button" className={`btn grow ${perigo ? 'btn-perigo' : 'btn-cal'}`} onClick={() => { fechar(); sim(); }}>{rotulo}</button></div></Modal>;
}
export function Toasts() {
  const l = useLoja((x) => x.toasts);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(76px+var(--pe))] z-50 flex flex-col items-center gap-2 px-3 lg:bottom-6">
      {l.map((t) => <p key={t.id} className={`surgir w-full max-w-md rounded-lg border bg-alto px-4 py-3 shadow-lg shadow-black/40 ${t.tipo === 'erro' ? 'border-perigo' : t.tipo === 'sucesso' ? 'border-relva' : 'border-ceu'}`}><span className="sr-only">{t.tipo === 'erro' ? 'Erro: ' : ''}</span>{t.texto}</p>)}
    </div>
  );
}
export function Barra({ valor, max = 100, rotulo, cor }: { valor: number; max?: number; rotulo: string; cor?: string }) {
  const p = Math.max(0, Math.min(100, (valor / max) * 100));
  const c = cor ?? (p < 35 ? 'var(--color-perigo)' : p < 60 ? 'var(--color-cal)' : 'var(--color-relva)');
  return <div role="img" aria-label={`${rotulo}: ${Math.round(valor)}`} className="h-2 w-full overflow-hidden rounded-full bg-noite"><div className="h-full rounded-full" style={{ width: `${p}%`, background: c }} /></div>;
}
export const Medidor = ({ rotulo, valor }: { rotulo: string; valor: number }) => <div className="min-w-0"><div className="mb-1 flex justify-between gap-2 text-sm"><span className="text-nevoa">{rotulo}</span><span className="num text-base">{Math.round(valor)}%</span></div><Barra valor={valor} rotulo={rotulo} /></div>;
export const Dado = ({ rotulo, children }: { rotulo: string; children: ReactNode }) => <div className="min-w-0"><dt className="text-sm text-nevoa">{rotulo}</dt><dd className="num truncate text-lg">{children}</dd></div>;
export const corNota = (n: number): string => (n >= 80 ? 'text-ceu' : n >= 68 ? 'text-relva' : n >= 55 ? 'text-giz' : 'text-nevoa');
export function Forma({ f }: { f: string }) {
  if (!f) return <span className="text-sm text-nevoa">sem jogos</span>;
  return <span className="inline-flex gap-0.5" aria-label={`Últimos jogos: ${f}`}>{[...f].map((x, i) => <span key={i} aria-hidden className={`grid h-5 w-5 place-items-center rounded text-xs font-bold text-noite ${x === 'V' ? 'bg-relva' : x === 'E' ? 'bg-nevoa' : 'bg-perigo'}`}>{x}</span>)}</span>;
}
export const ROTULO_STATUS: Record<StatusFinanceiro, string> = { rico: 'Rico', saudavel: 'Saudável', estavel: 'Estável', apertado: 'Apertado', crise: 'Crise' };

const FORMAS = ['M4 4h40v24c0 12-10 18-20 22C14 46 4 40 4 28z', 'M24 2l20 6v20c0 12-9 18-20 22C13 46 4 40 4 28V8z', 'M24 2a23 23 0 1 1 0 46a23 23 0 1 1 0-46z', 'M4 4c7 3 13 3 20-1c7 4 13 4 20 1v22c0 14-11 19-20 24C15 45 4 40 4 26z', 'M24 2l21 12v22L24 49L3 36V14z', 'M6 3h36l3 9v16c0 11-10 17-21 22C13 45 3 39 3 28V12z'];
const SIMBOLOS = ['M24 12l3.6 8 8.6.8-6.5 5.7 2 8.5-7.7-4.6-7.7 4.6 2-8.5-6.5-5.7 8.6-.8z', 'M24 12c7 5 9 10 9 14a9 9 0 0 1-18 0c0-4 2-9 9-14z', 'M14 34V20l5 5 5-9 5 9 5-5v14z', 'M24 12v24M16 18h16M14 28c2 6 6 8 10 8s8-2 10-8', 'M12 34l8-14 5 8 4-6 7 12z', 'M24 13a11 11 0 1 0 0 22a11 11 0 1 0 0-22zM24 18l6 4-2 7h-8l-2-7z', 'M13 20c6-6 16-6 22 0-3 1-6 4-6 8l-5 8-5-8c0-4-3-7-6-8z', 'M15 14h18v8c0 7-4 11-9 14-5-3-9-7-9-14z', 'M12 24h24M24 12v24M15 15l18 18M33 15L15 33', 'M16 36V18l8-6 8 6v18h-5v-8h-6v8z', 'M12 28c4-4 8 4 12 0s8 4 12 0M12 21c4-4 8 4 12 0s8 4 12 0', 'M20 12h8v8h8v8h-8v8h-8v-8h-8v-8h8z'];
function padrao(p: number, c: string): ReactNode {
  switch (p) {
    case 0: return <rect x="24" width="24" height="52" fill={c} />;
    case 1: return [6, 20, 34].map((x) => <rect key={x} x={x} width="7" height="52" fill={c} />);
    case 2: return [6, 20, 34].map((y) => <rect key={y} y={y} width="48" height="7" fill={c} />);
    case 3: return <path d="M-4 40L40-4h14L2 54z" fill={c} />;
    case 4: return <rect width="48" height="17" fill={c} />;
    case 5: return <path d="M24 26V0h24v26zM0 26h24v26H0z" fill={c} />;
    case 6: return <path d="M0 30L24 12l24 18v11L24 23 0 41z" fill={c} />;
    default: return null;
  }
}
const claro = (h: string): boolean => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 140; };
export function Escudo({ c, tam = 32 }: { c: IdentidadeClube; tam?: number }) {
  const id = `e${c.id}`, traço = c.escudo.simbolo === 3 || c.escudo.simbolo === 8 || c.escudo.simbolo === 10;
  const disco = c.cor3, s = claro(disco) ? '#111814' : '#f6f8f5';
  return (
    <svg width={tam} height={tam * 1.06} viewBox="0 0 48 51" aria-hidden className="shrink-0">
      <defs><clipPath id={id}><path d={FORMAS[c.escudo.forma]!} /></clipPath></defs>
      <g clipPath={`url(#${id})`}><rect width="48" height="52" fill={c.cor1} />{padrao(c.escudo.padrao, c.cor2)}<circle cx="24" cy="25" r="14.5" fill={disco} /></g>
      <path d={SIMBOLOS[c.escudo.simbolo]!} fill={traço ? 'none' : s} stroke={traço ? s : 'none'} strokeWidth="3" strokeLinecap="round" transform="translate(24 25) scale(.72) translate(-24 -24)" />
      <path d={FORMAS[c.escudo.forma]!} fill="none" stroke="#dfe7e2" strokeWidth="1.6" />
    </svg>
  );
}
export function Camisa({ c, alternativa, tam = 72 }: { c: IdentidadeClube; alternativa?: boolean; tam?: number }) {
  const a = alternativa ? c.cor3 : c.cor1, b = alternativa ? c.cor1 : c.cor2, id = `k${c.id}${alternativa ? 'b' : 'a'}`;
  return (
    <svg width={tam} height={tam} viewBox="0 0 48 48" role="img" aria-label={alternativa ? 'Uniforme alternativo' : 'Uniforme principal'}>
      <defs><clipPath id={id}><path d="M16 4l-13 7 5 12 6-2v23h20V21l6 2 5-12-13-7c-2 4-14 4-16 0z" /></clipPath></defs>
      <g clipPath={`url(#${id})`}><rect width="48" height="48" fill={a} />{padrao(alternativa ? 4 : [7, 1, 2, 3, 0, 6][c.camisa]!, b)}</g>
      <path d="M16 4l-13 7 5 12 6-2v23h20V21l6 2 5-12-13-7c-2 4-14 4-16 0z" fill="none" stroke="#dfe7e2" strokeWidth="1.2" />
    </svg>
  );
}
