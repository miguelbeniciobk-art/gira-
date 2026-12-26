import { useEffect, useRef, type RefObject } from 'react';

/** Sacode a mesa e acende um brilho, uma vez por acontecimento. Parado para quem desligou as animações. */
export function useImpact(arena: RefObject<HTMLDivElement | null>, key: string | null, tone: 'gold' | 'red', px: number) {
  // Ao voltar para uma partida em andamento, o que já estava na mesa não conta.
  const seen = useRef(key);
  useEffect(() => {
    if (seen.current === key) return;
    seen.current = key;
    const el = arena.current;
    if (!key || !el?.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const at = (x: number, y: number) => ({ transform: `translate(${x * px}px, ${y * px}px)` });
    el.animate([at(0, 0), at(-1, 0.8), at(0.8, -0.6), at(-0.5, 0.4), at(0.25, -0.2), at(0, 0)], { duration: 380, easing: 'ease-out' });
    const glow = el.querySelector<HTMLElement>('.glow');
    if (!glow) return;
    glow.dataset.tone = tone;
    glow.animate([{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 0 }], { duration: 900, easing: 'ease-out' });
  }, [arena, key, tone, px]);
}
