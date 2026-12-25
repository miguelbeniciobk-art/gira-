import { useRef, type PointerEvent } from 'react';

interface Drag {
  el: HTMLElement;
  id: number;
  x: number;
  y: number;
  moving: boolean;
}

const THRESHOLD = 8;

/**
 * Toque ou arraste na mesma peça. O alvo é o elemento com `data-drop` embaixo do
 * dedo. O movimento mexe direto no estilo, sem passar pelo React.
 */
export function useDrag({ onTap, onDrop, disabled }: { onTap?(): void; onDrop?(target: string): void; disabled?: boolean }) {
  const drag = useRef<Drag | null>(null);

  const reset = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    d.el.style.transform = '';
    d.el.removeAttribute('data-dragging');
    document.querySelectorAll('[data-over]').forEach((e) => e.removeAttribute('data-over'));
  };
  const under = (e: PointerEvent) => {
    const d = drag.current!;
    d.el.style.pointerEvents = 'none';
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-drop]') ?? null;
    d.el.style.pointerEvents = '';
    return hit;
  };

  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (disabled || !e.isPrimary || e.button !== 0) return;
      drag.current = { el: e.currentTarget, id: e.pointerId, x: e.clientX, y: e.clientY, moving: false };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const d = drag.current;
      if (!d || d.id !== e.pointerId || !onDrop) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.moving && Math.hypot(dx, dy) < THRESHOLD) return;
      if (!d.moving) {
        d.moving = true;
        d.el.setAttribute('data-dragging', '');
      }
      d.el.style.transform = `translate(${dx}px, ${dy}px) scale(1.06)`;
      const over = under(e);
      document.querySelectorAll('[data-over]').forEach((x) => x !== over && x.removeAttribute('data-over'));
      over?.setAttribute('data-over', '');
    },
    onPointerUp(e: PointerEvent<HTMLElement>) {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      const target = d.moving ? under(e)?.dataset.drop : undefined;
      const tapped = !d.moving;
      reset();
      if (tapped) onTap?.();
      else if (target) onDrop?.(target);
    },
    onPointerCancel: reset,
    // O clique do teclado e de leitores de tela chega com detail 0.
    onClick(e: { detail: number }) {
      if (e.detail === 0 && !disabled) onTap?.();
    },
  };
}
