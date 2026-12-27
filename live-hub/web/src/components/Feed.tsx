import { useLayoutEffect, useRef, useState } from 'react';
import type { LiveEvent } from '../../../server/src/types';

const FILTERS = [
  ['chat', 'Chat'], ['gift', 'Presentes'], ['like', 'Curtidas'], ['follow', 'Seguidores'], ['share', 'Compart.'], ['join', 'Entradas'],
] as const;

function describe(event: LiveEvent) {
  switch (event.type) {
    case 'chat': return event.comment;
    case 'gift': return <>enviou <b>{event.count}x {event.giftName}</b> · {event.diamonds} moedas{event.streaking && ' · combo…'}</>;
    case 'like': return `curtiu ${event.count}x`;
    case 'follow': return 'começou a seguir';
    case 'share': return 'compartilhou a live';
    case 'join': return 'entrou';
  }
}

export function Feed({ events }: { events: LiveEvent[] }) {
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set(['join']));
  const [following, setFollowing] = useState(true);
  const list = useRef<HTMLUListElement>(null);
  const visible = events.filter((e) => !hidden.has(e.type));

  // Acompanha o fim da lista, a menos que a pessoa tenha rolado para ler algo.
  useLayoutEffect(() => {
    if (following && list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [visible, following]);

  const toggle = (type: string) => setHidden((h) => {
    const next = new Set(h);
    if (!next.delete(type)) next.add(type);
    return next;
  });

  return (
    <section className="feed">
      <h2>Ao vivo</h2>
      <div className="chips">
        {FILTERS.map(([type, label]) => (
          <button key={type} type="button" aria-pressed={!hidden.has(type)} onClick={() => toggle(type)}>{label}</button>
        ))}
      </div>
      <ul ref={list} onScroll={(e) => {
        const el = e.currentTarget;
        setFollowing(el.scrollHeight - el.scrollTop - el.clientHeight < 40);
      }}>
        {visible.length === 0 && <li className="empty">Os eventos da live aparecem aqui. Use o Simulador para testar sem estar ao vivo.</li>}
        {visible.map((event) => (
          <li key={event.id} className={event.type}>
            <b title={`@${event.user.username}`}>{event.user.nickname}</b> {describe(event)}
            {event.test && <small> teste</small>}
          </li>
        ))}
      </ul>
      {!following && <button type="button" onClick={() => setFollowing(true)}>Ir para os mais recentes</button>}
    </section>
  );
}
