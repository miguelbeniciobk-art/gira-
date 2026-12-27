/** Espelho local do estado do servidor. */
import { useCallback, useEffect, useState } from 'react';
import type { LiveEvent, Settings, Snapshot } from '../../server/src/types';
import { socket } from './socket';

const FEED_LIMIT = 300;

/** Combo em andamento atualiza a própria linha em vez de criar outra. */
function mergeFeed(feed: LiveEvent[], batch: LiveEvent[]): LiveEvent[] {
  const next = [...feed];
  for (const event of batch) {
    const index = event.type === 'gift' ? next.findIndex((e) => e.id === event.id) : -1;
    if (index >= 0) next[index] = event;
    else next.push(event);
  }
  return next.slice(-FEED_LIMIT);
}

export function useLive() {
  const [online, setOnline] = useState(socket.connected);
  const [data, setData] = useState<Snapshot | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const patch = (part: Partial<Snapshot>) => setData((d) => d && { ...d, ...part });
    const listeners = {
      connect: () => setOnline(true),
      disconnect: () => setOnline(false),
      snapshot: setData,
      status: (status: Snapshot['status']) => patch({ status }),
      settings: (settings: Settings) => patch({ settings }),
      session: (session: Snapshot['session']) => patch({ session }),
      sounds: (sounds: string[]) => patch({ sounds }),
      gifts: (gifts: Snapshot['gifts']) => patch({ gifts }),
      feed: (batch: LiveEvent[]) => setData((d) => d && { ...d, feed: mergeFeed(d.feed, batch) }),
    };
    const entries = Object.entries(listeners) as [never, never][];
    for (const [name, fn] of entries) socket.on(name, fn);
    // O snapshot pode ter chegado antes deste componente montar: pede outro reconectando.
    if (socket.connected) socket.disconnect().connect();
    return () => { for (const [name, fn] of entries) socket.off(name, fn); };
  }, []);

  /** Aplica na hora e envia; se o servidor recusar, mostra o motivo e volta ao valor anterior. */
  const saveSettings = useCallback((patch: Partial<Settings>) => {
    setData((d) => d && { ...d, settings: { ...d.settings, ...patch } });
    socket.emit('settings:update', patch, (result) => {
      if (result.ok) return setError('');
      setError(result.error);
      socket.disconnect().connect();
    });
  }, []);

  return { online, data, saveSettings, error, setError };
}
