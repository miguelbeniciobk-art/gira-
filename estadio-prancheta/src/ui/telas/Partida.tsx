import { useEffect, useRef, useState } from 'react';
import { MAX_TROCAS, minutoDe, podeTrocar } from '../../engine/partida/aovivo';
import { overallEm } from '../../engine/jogador';
import { luminancia } from '../../engine/mundo';
import type { Grito, Partida, TimeEmCampo } from '../../engine/tipos';
import { enviar, lerJogo, useJogo } from '../loja';
import { Botao, Escudo, Modal, nota1, Opcoes, Painel, Pos } from '../comum';
import { ControlesTatica } from './Prancheta';

const dist = (a: string, b: string) => {
  const [x, y] = [a, b].map((h) => parseInt(h.slice(1), 16));
  return Math.hypot((x >> 16) - (y >> 16), ((x >> 8) & 255) - ((y >> 8) & 255), (x & 255) - (y & 255));
};
/** Visitante troca de camisa quando as cores se confundem. */
function uniformes(p: Partida): [string, string] {
  const [a, b] = p.times.map((t) => t.cores);
  const opcoes = [b[0], b[1], '#ffffff', '#111111'];
  return [a[0], opcoes.find((c) => dist(c, a[0]) > 130) ?? '#ffffff'];
}
type Pontos = Record<string, [number, number]>;
const fotografar = (p: Partida): Pontos => ({
  bola: [p.bola.x, p.bola.y], ...Object.fromEntries(p.times.flatMap((t) => t.campo.filter((j) => !j.fora).map((j) => [j.id, [j.x, j.y] as [number, number]]))),
});

function Campo({ intervalo }: { intervalo: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const passo = useRef(intervalo);
  passo.current = intervalo;
  useEffect(() => {
    const cv = ref.current!;
    const g = cv.getContext('2d')!;
    let quadro = 0;
    let atual = lerJogo()!.partida!;
    let de = fotografar(atual);
    let para = de;
    let t0 = performance.now();
    const desenhar = (agora: number) => {
      quadro = requestAnimationFrame(desenhar);
      const p = lerJogo()?.partida;
      if (!p) return;
      const k = Math.min(1, (agora - t0) / passo.current);
      if (p !== atual) {
        // Parte da posição visível agora, para não dar saltos.
        de = Object.fromEntries(Object.entries(para).map(([id, b]) => { const a = de[id] ?? b; return [id, [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]]; }));
        para = fotografar(p);
        atual = p;
        t0 = agora;
      }
      const f = Math.min(1, (agora - t0) / passo.current);
      const W = cv.clientWidth;
      const H = cv.clientHeight;
      const d = Math.min(3, devicePixelRatio || 1);
      if (cv.width !== Math.round(W * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
      g.setTransform(d, 0, 0, d, 0, 0);
      const m = W * 0.02;
      const px = (x: number) => m + x * (W - 2 * m);
      const py = (y: number) => m + y * (H - 2 * m);
      for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#1d7a48' : '#217f4d'; g.fillRect((i * W) / 12, 0, W / 12 + 1, H); }
      g.strokeStyle = 'rgba(255,255,255,.75)';
      g.lineWidth = 1.2;
      g.strokeRect(px(0), py(0), W - 2 * m, H - 2 * m);
      g.beginPath();
      g.moveTo(px(0.5), py(0)); g.lineTo(px(0.5), py(1));
      g.moveTo(px(0.5) + H * 0.13, py(0.5)); g.arc(px(0.5), py(0.5), H * 0.13, 0, 7);
      for (const [x, w] of [[0, 0.157], [1, -0.157]]) { g.rect(px(x), py(0.2), w * (W - 2 * m), 0.6 * (H - 2 * m)); g.rect(px(x), py(0.36), w * 0.35 * (W - 2 * m), 0.28 * (H - 2 * m)); }
      g.stroke();
      const cores = uniformes(p);
      const r = Math.max(7, W * 0.0145);
      const pos = (id: string): [number, number] => { const b = para[id]; const a = de[id] ?? b; return [px(a[0] + (b[0] - a[0]) * f), py(a[1] + (b[1] - a[1]) * f)]; };
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `600 ${Math.round(r * 1.15)}px 'Barlow Condensed', sans-serif`;
      p.times.forEach((t, i) => t.campo.forEach((j, idx) => {
        if (j.fora || !para[j.id]) return;
        const [x, y] = pos(j.id);
        g.fillStyle = 'rgba(0,0,0,.25)';
        g.beginPath(); g.ellipse(x + 1.5, y + r * 0.75, r, r * 0.5, 0, 0, 7); g.fill();
        g.fillStyle = cores[i];
        g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        const portador = p.posse === i && p.dono === idx;
        g.strokeStyle = portador ? '#ffd02e' : luminancia(cores[i]) > 0.6 ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.85)';
        g.lineWidth = portador ? 2.5 : 1.2;
        g.stroke();
        g.fillStyle = luminancia(cores[i]) > 0.6 ? '#14201a' : '#fff';
        g.fillText(String(j.num), x, y + 0.5);
      }));
      const [bx, by] = pos('bola');
      g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 1;
      g.beginPath(); g.arc(bx + r * 0.75, by + r * 0.75, Math.max(3, r * 0.42), 0, 7); g.fill(); g.stroke();
    };
    quadro = requestAnimationFrame(desenhar);
    return () => cancelAnimationFrame(quadro);
  }, []);
  return <canvas ref={ref} role="img" aria-label="Campo visto de cima com os 22 jogadores e a bola. Os lances são narrados em texto abaixo." className="block aspect-[105/68] w-full" />;
}

const GRITO: [Grito, string][] = [['incentivar', 'Incentivar'], ['cobrar', 'Cobrar'], ['acalmar', 'Acalmar'], ['concentrar', 'Concentrar']];
export function TelaPartida() {
  const s = useJogo();
  const p = s.partida!;
  const [vel, setVel] = useState(1);
  const [pausado, setPausado] = useState(false);
  const [aba, setAba] = useState<'lances' | 'time' | 'tatica' | 'numeros'>('lances');
  const [sai, setSai] = useState('');
  const rolando = (p.fase === '1T' || p.fase === '2T') && !p.aguarda && !pausado && !sai;
  const intervalo = vel === 1 ? 110 : vel === 2 ? 55 : 40;
  useEffect(() => {
    if (!rolando) return;
    const id = setInterval(() => { if (!document.hidden) enviar({ t: 'avancar', ticks: vel === 4 ? 3 : 1 }); }, intervalo);
    return () => clearInterval(id);
  }, [rolando, vel, intervalo]);

  const min = minutoDe(p);
  const meu = p.times[p.ladoUsuario];
  const [casa, fora] = p.times;
  const cores = uniformes(p);
  const bloqueio = podeTrocar(p, p.ladoUsuario);
  const saindo = meu.campo.find((j) => j.id === (sai || p.aguarda));
  const relogio = p.fase === 'INT' ? 'Intervalo' : p.fase === 'FIM' ? 'Fim de jogo' : p.fase === '1T' && min > 45 ? `45+${min - 45}'` : min > 90 ? `90+${min - 90}'` : `${min}'`;
  const totalPosse = casa.posse + fora.posse || 1;
  const Lado = ({ t, i }: { t: TimeEmCampo; i: number }) => <div className={`flex min-w-0 flex-1 items-center gap-2 ${i ? 'flex-row-reverse text-right' : ''}`}><Escudo clube={t} tam={34} /><div className="min-w-0"><b className="line-clamp-2 font-placar text-lg leading-5">{t.nome}</b><span className="inline-block h-1.5 w-10 rounded-full border border-white/40" style={{ background: cores[i] }} /></div></div>;
  const NUMS: [string, (t: TimeEmCampo) => number, ((v: number) => string)?][] = [
    ['Posse', (t) => (t.posse / totalPosse) * 100, (v) => `${Math.round(v)}%`], ['Finalizações', (t) => t.finalizacoes], ['No alvo', (t) => t.noAlvo], ['Gols esperados (xG)', (t) => t.xg, (v) => v.toFixed(2).replace('.', ',')],
    ['Passes certos', (t) => t.passesCertos], ['Escanteios', (t) => t.escanteios], ['Faltas', (t) => t.faltas]];
  return (
    <div className="mx-auto min-h-dvh max-w-7xl bg-campo-3 text-white lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="pt-[env(safe-area-inset-top)] lg:sticky lg:top-0 lg:self-start">
        <div className="flex items-center gap-2 px-3 py-2.5"><Lado t={casa} i={0} /><div className="text-center"><p className="num font-placar text-4xl leading-9 font-bold" aria-label={`${p.placar[0]} a ${p.placar[1]}`}>{p.placar[0]} – {p.placar[1]}</p><p className="num text-sm whitespace-nowrap">{relogio}</p></div><Lado t={fora} i={1} /></div>
        <Campo intervalo={intervalo} />
        <div className="p-3">
          {p.fase === 'INT' ? <Botao tom="destaque" cheio onClick={() => enviar({ t: 'segundoTempo' })}>Começar o segundo tempo</Botao>
            : p.fase === 'FIM' ? <Botao tom="destaque" cheio onClick={() => { location.hash = 'inicio'; enviar({ t: 'fecharRodada' }); }}>Encerrar a rodada</Botao>
              : <div className="flex gap-1.5"><Botao className="flex-1 px-2!" tom="destaque" onClick={() => setPausado(!pausado)}>{pausado ? 'Continuar' : 'Pausar'}</Botao>{[1, 2, 4].map((v) => <Botao key={v} className={`px-3! ${vel === v ? 'ring-2 ring-white' : ''}`} ativo={vel === v} onClick={() => setVel(v)}>{v}×</Botao>)}<Botao className="px-3!" onClick={() => enviar({ t: 'simularPartida' })}>Até o fim</Botao></div>}
        </div>
      </div>
      <div className="space-y-3 bg-papel p-3 pb-10 text-tinta">
        <Painel>
          <p className="mb-1 text-[15px] text-fosco">Beira do campo {p.fase !== 'FIM' && min < meu.proxGrito && `(novo grito aos ${meu.proxGrito} min)`}</p>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">{GRITO.map(([t, n]) => <Botao key={t} disabled={p.fase === 'FIM' || min < meu.proxGrito} onClick={() => enviar({ t: 'grito', tipo: t })}>{n}</Botao>)}</div>
        </Painel>
        <Opcoes rotulo="Ver" valor={aba} ops={[['lances', 'Lances'], ['time', 'Time'], ['tatica', 'Tática'], ['numeros', 'Números']]} mudar={setAba} />
        {aba === 'lances' && <Painel><ol aria-live="polite">{[...p.lances].reverse().slice(0, 40).map((l, i) => <li key={p.lances.length - i} className={`flex gap-3 border-t border-linha py-2 text-[15px] first:border-0 ${l.tipo === 'gol' ? 'text-lg font-semibold' : ''}`}><span className="num w-8 shrink-0 text-right text-fosco">{l.min}'</span>{l.lado >= 0 ? <span className="mt-1 h-4 w-2 shrink-0 rounded-sm border border-black/30" style={{ background: l.tipo === 'cartao' ? '#ffd02e' : l.tipo === 'vermelho' ? '#b3261e' : cores[l.lado === 1 ? 1 : 0] }} /> : <span className="w-2 shrink-0" />}<span>{l.texto}</span></li>)}</ol></Painel>}
        {aba === 'time' && <Painel titulo={`Trocas: ${meu.trocas} de ${MAX_TROCAS}`}>
          {bloqueio && <p className="mb-2 text-[15px] text-fosco">{bloqueio}</p>}
          <ul>{meu.campo.map((j) => <li key={j.id} className="grid grid-cols-[40px_minmax(0,1fr)_auto_auto] items-center gap-2 border-t border-linha py-1.5 text-[15px] first:border-0"><Pos p={j.pos} />
            <span className={j.fora ? 'text-fosco line-through' : ''}>{j.nome}{j.gols > 0 && <b> {j.gols}G</b>}{j.amarelos > 0 && <span className="ml-1 inline-block h-3.5 w-2.5 rounded-sm bg-cartao" title="Amarelo" />}<span className="block h-1.5 rounded-full bg-papel" role="meter" aria-label={`Energia de ${j.nome}`} aria-valuenow={Math.round(j.energia)} aria-valuemin={0} aria-valuemax={100}><span className="block h-full rounded-full" style={{ width: `${j.energia}%`, background: j.energia < 60 ? '#b3261e' : '#12613f' }} /></span></span>
            <b className="num">{nota1(j.nota)}</b><Botao className="px-3!" disabled={!!bloqueio || j.fora === 'vermelho'} onClick={() => setSai(j.id)}>Trocar</Botao></li>)}</ul>
        </Painel>}
        {aba === 'tatica' && <Painel><ControlesTatica t={meu.tatica} mudar={(valor) => enviar({ t: 'taticaAoVivo', valor })} /></Painel>}
        {aba === 'numeros' && <><Painel titulo="Números do jogo"><ul className="space-y-3 text-[15px]">{NUMS.map(([n, f, fmt = String]) => { const a = f(casa); const b = f(fora); const t = a + b || 1; return <li key={n}><div className="num flex justify-between"><b>{fmt(a)}</b><span>{n}</span><b>{fmt(b)}</b></div><div className="mt-1 flex h-2 gap-0.5 overflow-hidden rounded-full"><span className="bg-campo-2" style={{ width: `${a + b ? (a / t) * 100 : 50}%` }} /><span className="flex-1 bg-[#98a59d]" /></div></li>; })}</ul></Painel>
          <Painel titulo="Fadiga por zona do seu time"><div className="grid grid-cols-3 gap-1">{[0, 1, 2].flatMap((cor) => [0, 1, 2].map((fx) => { const v = meu.zonas[fx * 3 + cor]; return <div key={`${fx}${cor}`} className="grid h-12 place-items-center rounded font-semibold" style={{ background: `color-mix(in srgb, #b3261e ${Math.round(v * 100)}%, #dfe9e0)`, color: v > 0.5 ? '#fff' : '#14201a' }}>{Math.round(v * 100)}</div>; }))}</div><p className="mt-2 text-sm text-fosco">Da esquerda (sua defesa) para a direita (seu ataque). Zonas cansadas perdem duelos.</p></Painel></>}
      </div>
      {saindo && p.fase !== 'FIM' && <Modal titulo={p.aguarda ? `${saindo.nome} se lesionou` : `Sai ${saindo.nome}`} fechar={() => { if (p.aguarda) enviar({ t: 'umAMenos' }); setSai(''); }}>
        <p className="mb-2 text-[15px] text-fosco">{p.aguarda ? 'Escolha quem entra. Se fechar, o time segue com um a menos e você ainda pode trocá-lo depois.' : 'Quem sai não pode voltar.'}</p>
        <ul>{meu.banco.map((j) => <li key={j.id} className="border-t border-linha first:border-0"><button type="button" onClick={() => { enviar({ t: 'substituir', sai: saindo.id, entra: j.id }); setSai(''); }} className="flex min-h-12 w-full items-center gap-3 text-left text-[15px] hover:bg-papel"><Pos p={j.pos} /><span className="flex-1">{j.nome}</span><span className="text-fosco">{Math.round(j.energia)}%</span><b className="num font-placar text-xl">{overallEm(j.at, j.pos)}</b></button></li>)}</ul>
        {!meu.banco.length && <p>Não há reservas disponíveis.</p>}
      </Modal>}
    </div>
  );
}
