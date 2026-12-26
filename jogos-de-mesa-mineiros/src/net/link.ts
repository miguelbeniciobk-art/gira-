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
/** De volta à tela, a mesa tem este tempo para dar sinal; senão, reconecta. */
const WAKE_MS = 5000;

/** `silenceMs`: sem nenhuma mensagem nesse tempo, dá a conexão por morta e reconecta. */
export function openLink(url: string, on: LinkEvents, silenceMs = 0): Link {
  let ws: WebSocket | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let watchdog: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  let wake = () => {};
  const connect = () => {
    clearTimeout(timer);
    const socket = new WebSocket(url);
    ws = socket;
    const drop = (code: number) => {
      clearTimeout(watchdog);
      if (stopped || ws !== socket) return;
      ws = null;
      on.onDrop(code);
      if (!stopped) timer = setTimeout(connect, RETRY_MS);
    };
    const alive = () => {
      if (!silenceMs) return;
      clearTimeout(watchdog);
      watchdog = setTimeout(() => {
        drop(1006);
        socket.close();
      }, silenceMs);
    };
    alive();
    wake = () => {
      if (ws !== socket) return connect(); // esperando para tentar de novo: tenta já
      if (!silenceMs || socket.readyState !== WebSocket.OPEN) return;
      clearTimeout(watchdog);
      watchdog = setTimeout(() => {
        drop(1006);
        socket.close();
      }, WAKE_MS);
    };
    socket.onopen = () => !stopped && on.onOpen();
    socket.onmessage = (e) => {
      if (stopped || ws !== socket) return;
      alive();
      let data: unknown;
      try {
        data = JSON.parse(e.data);
      } catch {
        return;
      }
      on.onMessage(data);
    };
    socket.onclose = (e) => drop(e.code);
  };
  // Quem volta ao jogo depois de sair dele não fica esperando a próxima tentativa.
  const onWake = () => !stopped && document.visibilityState === 'visible' && wake();
  document.addEventListener('visibilitychange', onWake);
  window.addEventListener('online', onWake);
  connect();
  return {
    send: (data) => ws?.readyState === WebSocket.OPEN && ws.send(JSON.stringify(data)),
    close() {
      stopped = true;
      document.removeEventListener('visibilitychange', onWake);
      window.removeEventListener('online', onWake);
      clearTimeout(timer);
      clearTimeout(watchdog);
      ws?.close();
    },
  };
}
