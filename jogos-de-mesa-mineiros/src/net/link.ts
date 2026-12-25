/** WebSocket que reconecta sozinho até alguém mandar parar. */
export interface Link {
  send(data: unknown): void;
  close(): void;
}

interface LinkEvents {
  onOpen(): void;
  onMessage(data: unknown): void;
  /** `code` vem do servidor da mesa: 4001 fechada, 4004 sem mesa, 4005 cheia. */
  onDrop(code: number): void;
}

const RETRY_MS = 1500;

export function openLink(url: string, on: LinkEvents): Link {
  let ws: WebSocket | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  const connect = () => {
    const socket = new WebSocket(url);
    ws = socket;
    socket.onopen = () => !stopped && on.onOpen();
    socket.onmessage = (e) => {
      if (stopped) return;
      let data: unknown;
      try {
        data = JSON.parse(e.data);
      } catch {
        return;
      }
      on.onMessage(data);
    };
    socket.onclose = (e) => {
      if (stopped) return;
      on.onDrop(e.code);
      if (!stopped) timer = setTimeout(connect, RETRY_MS);
    };
  };
  connect();
  return {
    send: (data) => ws?.readyState === WebSocket.OPEN && ws.send(JSON.stringify(data)),
    close() {
      stopped = true;
      clearTimeout(timer);
      ws?.close();
    },
  };
}
