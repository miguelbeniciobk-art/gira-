import { useState } from 'react';
import { dinheiro } from '../../engine/core/util';

/** Linha de uma série com leitura por toque, mouse ou setas do teclado. */
export function GraficoLinha({ dados, rotulo }: { dados: { x: string; y: number }[]; rotulo: string }) {
  const [i, setI] = useState<number | null>(null);
  if (dados.length < 2) return <p className="text-nevoa">O gráfico aparece depois da primeira rodada.</p>;
  const L = 320, H = 130, ys = dados.map((d) => d.y), min = Math.min(0, ...ys), max = Math.max(1, ...ys), v = max - min;
  const px = (k: number): number => 4 + (k / (dados.length - 1)) * (L - 8), py = (y: number): number => 8 + (1 - (y - min) / v) * (H - 16);
  const s = i ?? dados.length - 1, d = dados[s]!;
  const mover = (cx: number, r: DOMRect): void => setI(Math.max(0, Math.min(dados.length - 1, Math.round(((cx - r.left) / r.width) * (dados.length - 1)))));
  return (
    <figure>
      <figcaption className="mb-1 flex justify-between text-sm"><span className="text-nevoa">{rotulo} · {d.x}</span><span className="num text-base">{dinheiro(d.y)}</span></figcaption>
      <svg viewBox={`0 0 ${L} ${H}`} className="w-full touch-pan-y" role="slider" tabIndex={0} aria-label={rotulo} aria-valuemin={0} aria-valuemax={dados.length - 1} aria-valuenow={s} aria-valuetext={`${d.x}: ${dinheiro(d.y)}`}
        onPointerMove={(ev) => mover(ev.clientX, ev.currentTarget.getBoundingClientRect())} onPointerDown={(ev) => mover(ev.clientX, ev.currentTarget.getBoundingClientRect())} onPointerLeave={() => setI(null)}
        onKeyDown={(ev) => { const k = ev.key === 'ArrowLeft' ? -1 : ev.key === 'ArrowRight' ? 1 : 0; if (k) { ev.preventDefault(); setI(Math.max(0, Math.min(dados.length - 1, s + k))); } }}>
        <line x1="0" x2={L} y1={py(0)} y2={py(0)} stroke="var(--color-linha)" />
        <line x1={px(s)} x2={px(s)} y1="4" y2={H - 4} stroke="var(--color-nevoa)" strokeDasharray="3 3" />
        <polyline points={dados.map((p, k) => `${px(k)},${py(p.y)}`).join(' ')} fill="none" stroke="var(--color-serie-b)" strokeWidth="2" strokeLinejoin="round" />
        <circle cx={px(s)} cy={py(d.y)} r="4.5" fill="var(--color-serie-b)" stroke="var(--color-painel)" strokeWidth="2" />
      </svg>
    </figure>
  );
}
/** Barras horizontais com valor escrito em cada linha. */
export function Barras({ itens }: { itens: { rotulo: string; valor: number }[] }) {
  const max = Math.max(1, ...itens.map((x) => Math.abs(x.valor)));
  return (
    <ul className="space-y-2">
      {itens.map((x) => (
        <li key={x.rotulo}>
          <div className="flex justify-between gap-3 text-sm"><span>{x.rotulo}</span><span className="num text-base">{dinheiro(x.valor)}</span></div>
          <div className="mt-0.5 h-2"><div className="h-full rounded-r" style={{ width: `${Math.max(0.8, (Math.abs(x.valor) / max) * 100)}%`, background: x.valor >= 0 ? 'var(--color-serie-b)' : 'var(--color-saida)' }} /></div>
        </li>
      ))}
    </ul>
  );
}
export function Comparar({ a, b, rotulo, f = String }: { a: number; b: number; rotulo: string; f?: (n: number) => string }) {
  const t = a + b || 1;
  return (
    <div className="py-1">
      <div className="flex justify-between"><span className="num text-lg">{f(a)}</span><span className="text-sm text-nevoa">{rotulo}</span><span className="num text-lg">{f(b)}</span></div>
      <div className="flex h-1.5 gap-0.5" aria-hidden><div className="rounded-l bg-serie-a" style={{ width: `${(a / t) * 100}%` }} /><div className="rounded-r bg-serie-b" style={{ width: `${(b / t) * 100}%` }} /></div>
    </div>
  );
}
