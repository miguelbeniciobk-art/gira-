export interface RemoteState {
  name: string; layer: number; total: number; playing: boolean;
  materials: { name: string; count: number; color: string }[];
  map: { w: number; h: number; colors: string[]; rle: number[] };
}

/** Lado do estúdio no Phone Remote: envia o estado e recebe comandos. */
export class RemoteLink {
  private ws?: WebSocket;
  private last?: string;
  constructor(private onCommand: (cmd: string, layer?: number) => void) {}

  get connected(): boolean { return this.ws?.readyState === WebSocket.OPEN; }

  connect(port: number, onPhones: (n: number) => void): void {
    this.ws?.close();
    const ws = new WebSocket(`ws://127.0.0.1:${port}/host`);
    this.ws = ws;
    ws.onopen = () => { if (this.last) ws.send(this.last); };
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.type === 'phones') onPhones(m.count); else if (m.type === 'cmd') this.onCommand(m.cmd, m.layer); };
    ws.onclose = () => { if (this.ws === ws) setTimeout(() => { if (this.ws === ws) this.connect(port, onPhones); }, 2000); };
  }

  send(state: RemoteState): void {
    this.last = JSON.stringify({ type: 'state', ...state });
    if (this.connected) this.ws!.send(this.last);
  }
}
