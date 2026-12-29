import { useEffect, useRef } from 'react';
import type { Estado, Partida } from '../../engine/core/tipos';
import { CAMPO_X, CAMPO_Y } from '../../engine/matches/lod1';
import { lerLoja } from '../hooks/loja';

export interface Quadro { ids: string[]; x: number[]; y: number[]; bx: number; by: number }
export const fotografar = (p: Partida): Quadro => ({ ids: p.campo.map((a) => a.id), x: p.campo.map((a) => a.x), y: p.campo.map((a) => a.y), bx: p.bola.x, by: p.bola.y });
const rgb = (h: string): [number, number, number] => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const longe = (a: string, b: string): number => { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
const claro = (h: string): boolean => { const [r, g, b] = rgb(h); return (r * 299 + g * 587 + b * 114) / 1000 > 140; };
/** Cores dos times em campo: o visitante troca de uniforme quando as cores se confundem. */
export function coresDaPartida(e: Estado, p: Partida): [string, string] {
  const a = e.identidades[p.casa]!, b = e.identidades[p.fora]!, op = [b.cor1, b.cor3, b.cor2, '#f4f6f3', '#16202c'];
  return [a.cor1, op.find((c) => longe(c, a.cor1) > 130) ?? op[3]!];
}
/** Desenha o estado real do motor; `fracao` interpola entre o quadro anterior e o atual. */
export function CampoAoVivo({ anterior, fracao, cores }: { anterior: React.RefObject<Quadro | null>; fracao: () => number; cores: [string, string] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!, g = cv.getContext('2d')!;
    let vivo = true, larg = 0, fundo: HTMLCanvasElement | null = null, ultimo = 0;
    const M = 3;
    const medir = (): void => {
      const w = cv.clientWidth, d = Math.min(3, devicePixelRatio || 1);
      if (!w || w === larg) return;
      larg = w; cv.width = Math.round(w * d); cv.height = Math.round((w * (CAMPO_Y + M * 2)) / (CAMPO_X + M * 2) * d);
      fundo = document.createElement('canvas'); fundo.width = cv.width; fundo.height = cv.height;
      const f = fundo.getContext('2d')!, k = cv.width / (CAMPO_X + M * 2);
      f.scale(k, k); f.fillStyle = '#184a30'; f.fillRect(0, 0, 200, 200); f.translate(M, M);
      for (let i = 0; i < 14; i++) { f.fillStyle = i % 2 ? '#1d5a3a' : '#1a5135'; f.fillRect(i * 7.5, 0, 7.5, CAMPO_Y); }
      f.strokeStyle = 'rgba(236,244,239,.7)'; f.lineWidth = 0.3;
      f.strokeRect(0, 0, CAMPO_X, CAMPO_Y); f.beginPath(); f.moveTo(52.5, 0); f.lineTo(52.5, CAMPO_Y); f.stroke(); f.beginPath(); f.arc(52.5, 34, 9.15, 0, 7); f.stroke();
      for (const s of [0, 1]) { const X = (x: number, w2: number): number => (s ? CAMPO_X - x - w2 : x); f.strokeRect(X(0, 16.5), 13.85, 16.5, 40.3); f.strokeRect(X(0, 5.5), 24.85, 5.5, 18.3); f.strokeRect(X(-2, 2), 30.34, 2, 7.32); f.beginPath(); if (s) f.arc(CAMPO_X - 11, 34, 9.15, Math.PI - 0.93, Math.PI + 0.93); else f.arc(11, 34, 9.15, -0.93, 0.93); f.stroke(); }
    };
    const desenhar = (agora: number): void => {
      if (!vivo) return;
      requestAnimationFrame(desenhar);
      const { estado, config } = lerLoja(), p = estado?.partida;
      if (!p || (config.menosMovimento && agora - ultimo < 600)) return;
      ultimo = agora; medir();
      if (!fundo) return;
      const k = cv.width / (CAMPO_X + M * 2), q = anterior.current, f = config.menosMovimento ? 1 : fracao(), mix = (a: number, b: number): number => a + (b - a) * f;
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(fundo, 0, 0); g.setTransform(k, 0, 0, k, M * k, M * k);
      const R = Math.max(1.45, 6 / (larg / (CAMPO_X + M * 2)));
      g.textAlign = 'center'; g.textBaseline = 'middle';
      p.campo.forEach((a, i) => {
        if (a.fora) return;
        const mesmo = q && q.ids[i] === a.id, x = mesmo ? mix(q.x[i]!, a.x) : a.x, y = mesmo ? mix(q.y[i]!, a.y) : a.y, cor = cores[a.time];
        g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(x + 0.3, y + R * 0.8, R, R * 0.45, 0, 0, 7); g.fill();
        g.fillStyle = a.pos === 'GOL' ? (a.time ? '#d58cf0' : '#ffb347') : cor; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
        g.lineWidth = p.bola.dono === i ? 0.7 : 0.32; g.strokeStyle = p.bola.dono === i ? '#f3cf55' : claro(cor) ? '#111814' : '#f6f8f5'; g.stroke();
        if (a.amarelo) { g.fillStyle = '#ffd93b'; g.fillRect(x + R * 0.6, y - R * 1.5, R * 0.6, R * 0.85); }
        if (a.mancando) { g.fillStyle = '#ff9184'; g.fillRect(x - R * 1.4, y - R * 1.2, R * 0.9, R * 0.28); g.fillRect(x - R * 1.09, y - R * 1.51, R * 0.28, R * 0.9); }
      });
      const bx = q ? mix(q.bx, p.bola.x) : p.bola.x, by = q ? mix(q.by, p.bola.y) : p.bola.y, v = p.bola.voo, alt = v?.alto ? Math.sin(Math.min(1, v.t / Math.max(1, v.dur)) * Math.PI) * 3.2 : 0;
      g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.arc(bx, by, R * 0.42, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.strokeStyle = '#111814'; g.lineWidth = 0.25; g.beginPath(); g.arc(bx, by - alt, R * 0.48 + alt * 0.08, 0, 7); g.fill(); g.stroke();
      const d = p.campo[p.bola.dono];
      if (d) { g.font = `600 ${R * 1.75}px Barlow, sans-serif`; const yy = by < 6 ? by + R * 3 : by - R * 2.3, w = g.measureText(d.nome).width + R, xx = Math.min(CAMPO_X - w / 2, Math.max(w / 2, bx)); g.fillStyle = 'rgba(13,20,18,.82)'; g.fillRect(xx - w / 2, yy - R * 1.15, w, R * 2.3); g.fillStyle = '#eff4f0'; g.fillText(d.nome, xx, yy); }
    };
    const id = requestAnimationFrame(desenhar);
    return () => { vivo = false; cancelAnimationFrame(id); };
  }, [anterior, fracao, cores]);
  return <canvas ref={ref} role="img" aria-label="Campo visto de cima com a posição dos 22 atletas e da bola. Os lances são narrados abaixo." className="block aspect-[111/74] w-full" />;
}
