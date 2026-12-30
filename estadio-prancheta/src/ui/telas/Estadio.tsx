import { useState } from 'react';
import { MAX_FILA, orcarObra, precoCompraEstadio } from '../../engine/clube';
import { euros, publicoEsperado } from '../../engine/financas';
import type { TipoObra } from '../../engine/tipos';
import { enviar, useJogo } from '../loja';
import { Botao, Medidor, Painel, pct, Vazio } from '../comum';

const mil = (n: number) => n.toLocaleString('pt-BR');
export function Estadio() {
  const s = useJogo();
  const c = s.clubes[s.usuario];
  const e = c.estadio;
  const [delta, setDelta] = useState(2000);
  const [preco, setPreco] = useState(e.ingresso);
  const publico = publicoEsperado({ ...c, estadio: { ...e, ingresso: preco } }, null);
  const Obra = ({ tipo, d = 0 }: { tipo: TipoObra; d?: number }) => {
    const o = orcarObra(c, tipo, d);
    return <li className="flex flex-wrap items-center justify-between gap-2 border-t border-linha py-3 text-[15px] first:border-0"><span className="min-w-0 flex-1 basis-44"><b>{o.rotulo}</b><span className="block text-fosco">{o.erro || `${euros(o.custo)} · ${o.total} rodadas`}</span></span><Botao tom="principal" disabled={!!o.erro} onClick={() => enviar({ t: 'obra', tipo, delta: d })}>Contratar</Botao></li>;
  };
  return (
    <div className="grid items-start gap-3 lg:grid-cols-2">
      <Painel titulo={e.nome}>
        <svg viewBox="0 0 320 120" className="mb-3 w-full rounded-md bg-campo" aria-hidden>
          <ellipse cx="160" cy="66" rx={Math.min(150, 90 + e.capacidade / 900)} ry={Math.min(52, 34 + e.capacidade / 3200)} fill={c.cores[0]} stroke="#fff" strokeOpacity=".5" />
          <ellipse cx="160" cy="66" rx={Math.min(122, 82 + e.capacidade / 1800)} ry={Math.min(42, 30 + e.capacidade / 6000)} fill={c.cores[1]} />
          <path d="M106 48h108l10 36H96z" fill="#2d9a55" stroke="#fff" /><path d="M160 48v36" stroke="#fff" /><ellipse cx="160" cy="66" rx="12" ry="6" fill="none" stroke="#fff" />
        </svg>
        <dl className="mb-3 grid grid-cols-2 gap-3 text-[15px]">
          <div><dt className="text-fosco">Capacidade</dt><dd className="font-semibold">{mil(e.capacidade)}</dd></div><div><dt className="text-fosco">Assentos</dt><dd className="font-semibold">{mil(e.assentos)}</dd></div>
          <div><dt className="text-fosco">Posse</dt><dd className="font-semibold">{{ proprio: 'Próprio', municipal: 'Municipal', alugado: 'Alugado' }[e.posse]}</dd></div><div><dt className="text-fosco">Aquecimento do solo</dt><dd className="font-semibold">{e.aquecimento ? 'Sim' : 'Não'}</dd></div>
        </dl>
        <Medidor rotulo="Gramado" valor={e.gramado} max={20} texto={`${e.gramado}/20`} />
        {e.posse !== 'proprio' && <Botao className="mt-4" cheio onClick={() => enviar({ t: 'comprarEstadio' })}>Comprar estádio por {euros(precoCompraEstadio(c))}</Botao>}
      </Painel>
      <div className="space-y-3">
        <Painel titulo="Ingresso médio">
          <label><span className="sr-only">Preço do ingresso</span><input type="range" min={1} max={Math.max(40, Math.round(c.rep * 1.3))} value={preco} onChange={(x) => setPreco(Number(x.target.value))} /></label>
          <p className="text-[15px]"><b className="font-placar text-2xl">€ {preco}</b> · público esperado de {mil(publico)} ({pct(publico / e.capacidade)}) · renda de {euros(publico * preco)} por jogo</p>
          {preco !== e.ingresso && <Botao tom="principal" className="mt-3" onClick={() => enviar({ t: 'ingresso', valor: preco })}>Aplicar preço</Botao>}
        </Painel>
        <Painel titulo={`Fila de obras (${e.obras.length}/${MAX_FILA})`}>
          {!e.obras.length && <Vazio>Nenhuma obra em andamento.</Vazio>}
          <ol className="space-y-3">{e.obras.map((o, i) => <li key={o.id}><Medidor rotulo={o.rotulo} valor={o.total - o.restam} max={o.total} ruim={0} texto={i === 0 ? `faltam ${o.restam} rod.` : 'aguardando'} />{o.restam === o.total && <Botao tom="perigo" className="mt-2" onClick={() => enviar({ t: 'cancelarObra', id: o.id })}>Cancelar</Botao>}</li>)}</ol>
          <p className="mt-2 text-sm text-fosco">Só a primeira obra avança. Ampliações fecham 10% do estádio enquanto duram.</p>
        </Painel>
        <Painel titulo="Novas obras">
          <label className="block text-[15px]"><span className="text-fosco">Tamanho da ampliação: </span><b>{mil(delta)} lugares</b><input type="range" min={500} max={20000} step={500} value={delta} onChange={(x) => setDelta(Number(x.target.value))} /></label>
          <ul><Obra tipo="expansao" d={delta} /><Obra tipo="cadeiras" /><Obra tipo="gramado" /><Obra tipo="aquecimento" /></ul>
        </Painel>
      </div>
    </div>
  );
}
