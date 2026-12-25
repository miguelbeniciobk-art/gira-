import { useEffect, type ReactNode } from 'react';
import { useGame } from '../store/gameStore';

const ICONS = {
  back: 'M15 5 8 12l7 7',
  close: 'M6 6l12 12M18 6 6 18',
  sound: 'M4 10v4h4l5 4V6L8 10H4M17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11',
  mute: 'M4 10v4h4l5 4V6L8 10H4M17 10l4 4M21 10l-4 4',
  book: 'M5 5h6a2 2 0 0 1 1 1 2 2 0 0 1 1-1h6v13h-6l-1 1-1-1H5zM12 6v13',
  wifi: 'M4 10a12 12 0 0 1 16 0M7 13.5a7.5 7.5 0 0 1 10 0M10 17a3 3 0 0 1 4 0',
  rotate: 'M4 9V6a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v3M9 20h9a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H9a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2zM17 4.5a4 4 0 0 1 3 4M18.3 7.500l1.7 1.5 1.5-1.800M4 12v3',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0',
  hand: 'M8 12V6a1.5 1.5 0 0 1 3 0v5V4.5a1.5 1.5 0 0 1 3 0V11V6a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6c-3 0-4-1.5-5.5-4L4 13a1.5 1.5 0 0 1 2.5-1.5z',
} as const;

export function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconButton({ icon, label, onClick }: { icon: keyof typeof ICONS; label: string; onClick(): void }) {
  return <button className="icon-btn" aria-label={label} title={label} onClick={onClick}><Icon name={icon} /></button>;
}

export function MuteButton() {
  const muted = useGame((s) => s.muted);
  const toggle = useGame((s) => s.toggleMute);
  return <IconButton icon={muted ? 'mute' : 'sound'} label={muted ? 'Ligar som e vibração' : 'Desligar som e vibração'} onClick={toggle} />;
}

export function Segmented<T extends string | number>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange(v: T): void;
}) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange(v: boolean): void }) {
  return (
    <label className="toggle">
      <span><b>{label}</b>{hint && <small>{hint}</small>}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose?: () => void; children: ReactNode }) {
  return (
    <div className="veil" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="sheet">
        <header><h2>{title}</h2>{onClose && <IconButton icon="close" label="Fechar" onClick={onClose} />}</header>
        {children}
      </div>
    </div>
  );
}

export function Toast() {
  const toast = useGame((s) => s.toast);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => useGame.setState({ toast: null }), 3400);
    return () => clearTimeout(t);
  }, [toast]);
  return <div className="toast" role="status" data-on={!!toast}>{toast?.text}</div>;
}
