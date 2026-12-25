import qrcode from 'qrcode-generator';
import { useMemo } from 'react';
import { IconButton } from '../components/ui';
import { DEFAULT_PORT } from '../net/lan';
import { useGame } from '../store/gameStore';

function Qr({ text }: { text: string }) {
  const { path, n } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const size = qr.getModuleCount();
    let d = '';
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    return { path: d, n: size };
  }, [text]);
  return <svg className="qr" viewBox={`-3 -3 ${n + 6} ${n + 6}`} role="img" aria-label={`QR code para ${text}`} shapeRendering="crispEdges"><path d={path} /></svg>;
}

export function LobbyScreen({ onLeave }: { onLeave(): void }) {
  const { role, lobby, address, link, startHosted, setup, me } = useGame();
  const ip = address?.ips[0];
  const free = lobby.filter((s) => s.kind === 'aberto').length;
  return (
    <main className="lobby">
      <header><IconButton icon="back" label="Sair" onClick={onLeave} /><h1>Mesa de {setup.game === 'pife' ? 'Pife' : 'Burro'}</h1></header>
      {role === 'host' && (ip && address ? (
        <section className="invite">
          <Qr text={`http://${ip}:${address.port}`} />
          <div>
            <p>Número da mesa</p>
            <strong className="number">{address.port === DEFAULT_PORT ? ip.split('.')[3] : `${ip}:${address.port}`}</strong>
            <p>No aplicativo: “Entrar numa mesa por Wi-Fi”. Sem o aplicativo, aponte a câmera ou abra <b className="addr">{ip}:{address.port}</b> no navegador.</p>
          </div>
        </section>
      ) : <p className="check erro">Este celular está sem Wi-Fi. Conecte ou ligue o roteador do aparelho e abra a mesa de novo.</p>)}
      <ul className="lobby-seats">
        {lobby.map((s) => (
          <li key={s.id} data-free={s.kind === 'aberto'}><strong>{s.name}</strong><span>{s.id === me ? 'Você' : s.kind === 'aberto' ? 'Esperando' : s.id === 'p0' ? 'Dono da mesa' : 'Na mesa'}</span></li>
        ))}
      </ul>
      <footer>
        {role === 'host' ? (
          <>
            {link !== 'ok' && <p className="hint">Conectando a mesa…</p>}
            <button className="btn primary" disabled={link !== 'ok'} onClick={startHosted}>{free ? `Começar com ${free} ${free === 1 ? 'bot' : 'bots'}` : 'Distribuir as cartas'}</button>
          </>
        ) : <p className="wait">{link === 'ok' ? 'Você está na mesa. Esperando o dono dar as cartas…' : 'Sem conexão. Tentando voltar…'}</p>}
      </footer>
    </main>
  );
}
