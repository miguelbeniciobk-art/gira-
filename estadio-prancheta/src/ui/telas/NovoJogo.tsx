import { useEffect, useMemo, useState } from 'react';
import { PAISES, tierDe } from '../../engine/paises';
import { gerarClubes, novoJogo } from '../../engine/mundo';
import { normalizarSeed } from '../../engine/rng';
import { euros } from '../../engine/financas';
import { importar } from '../../engine/save';
import { ler, listar, type ResumoSave } from '../../persistencia/saves';
import { abrirJogo, avisar } from '../loja';
import { Botao, Escudo, Opcoes } from '../comum';

export function NovoJogo() {
  const [saves, setSaves] = useState<ResumoSave[]>([]);
  const [semente, setSemente] = useState(() => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000));
  const [tecnico, setTecnico] = useState('');
  const [cod, setCod] = useState('BRA');
  const [div, setDiv] = useState(1);
  const [clube, setClube] = useState('');
  const [criando, setCriando] = useState(false);
  useEffect(() => { listar().then(setSaves, () => {}); }, []);
  const seed = normalizarSeed(semente || '1');
  const mundo = useMemo(() => gerarClubes(seed), [seed]);
  const ids = [...mundo.ligas[`${cod}-${div}`]].sort((a, b) => mundo.clubes[b].rep - mundo.clubes[a].rep);
  const sel = ids.includes(clube) ? mundo.clubes[clube] : null;
  const recente = [...saves].sort((a, b) => b.salvoEm - a.salvoEm)[0];

  return (
    <div>
      <header className="relative overflow-hidden bg-campo px-4 pt-[max(28px,env(safe-area-inset-top))] pb-7 text-white">
        <svg aria-hidden viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full opacity-30">
          <g fill="none" stroke="#fff" strokeWidth="2"><path d="M200 0v200M-10 40h70v120h-70M410 40h-70v120h70" /><circle cx="200" cy="100" r="42" /><path d="M70 150c40-60 90-10 120-70" strokeDasharray="7 7" stroke="#ffd02e" /><path d="m178 78 14 1-4 14" stroke="#ffd02e" /></g>
        </svg>
        <div className="relative mx-auto max-w-4xl">
          <h1 className="text-[2.6rem]!">Estádio &amp; Prancheta</h1>
          <p className="mt-1 max-w-md">Comande um clube em um mundo com 36 países, 108 ligas e 2.160 clubes fictícios.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {recente && <Botao tom="destaque" onClick={() => ler(recente.slot).then(abrirJogo, (e: Error) => avisar('erro', e.message))}>Continuar: {recente.clube}, {recente.temporada}</Botao>}
            <label className="inline-flex min-h-11 cursor-pointer items-center rounded-md border border-white/70 px-4 text-[15px] font-semibold focus-within:outline-3">Importar save
              <input type="file" accept=".json,application/json" className="sr-only" onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) try { abrirJogo(importar(await f.text())); } catch (x) { avisar('erro', (x as Error).message); }
              }} /></label>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl space-y-4 p-4 pb-32">
        <h2>Nova carreira</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <label><span className="text-[15px] text-fosco">Seu nome</span><input id="tecnico" value={tecnico} maxLength={40} placeholder="Técnico" onChange={(e) => setTecnico(e.target.value)} /></label>
          <label><span className="text-[15px] text-fosco">País</span><select id="pais" value={cod} onChange={(e) => setCod(e.target.value)}>
            <optgroup label="América do Sul">{PAISES.filter((p) => p.cont === 'AMS').map((p) => <option key={p.cod} value={p.cod}>{p.nome}</option>)}</optgroup>
            <optgroup label="Europa">{PAISES.filter((p) => p.cont === 'EUR').map((p) => <option key={p.cod} value={p.cod}>{p.nome}</option>)}</optgroup>
          </select></label>
          <label><span className="text-[15px] text-fosco">Seed do mundo (número ou texto)</span><input id="seed" value={semente} maxLength={40} onChange={(e) => setSemente(e.target.value)} /></label>
        </div>
        <Opcoes rotulo="Divisão" valor={div} ops={[[1, 'D1'], [2, 'D2'], [3, 'D3']]} mudar={setDiv} />
        <ul className="grid gap-2 sm:grid-cols-2" aria-label="Clubes">
          {ids.map((id) => {
            const c = mundo.clubes[id];
            return <li key={id}><button type="button" aria-pressed={clube === id} onClick={() => setClube(id)}
              className={`flex w-full items-center gap-3 rounded-lg border-2 bg-white p-2.5 text-left ${clube === id ? 'border-campo' : 'border-transparent hover:border-linha'}`}>
              <Escudo clube={c} tam={34} /><span className="min-w-0 flex-1"><b className="block truncate">{c.nome}</b><span className="text-sm text-fosco">{tierDe(c.rep)} · meta: {c.dir.meta}º</span></span>
              <span className="num text-right text-sm">{euros(c.fin.saldo)}<br /><span className="text-fosco">{c.estadio.capacidade.toLocaleString('pt-BR')} lug.</span></span>
            </button></li>;
          })}
        </ul>
      </main>
      <div className="fixed inset-x-0 bottom-0 bg-white p-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-2px_10px_rgba(0,0,0,.15)]">
        <div className="mx-auto max-w-4xl"><Botao tom="principal" cheio disabled={!sel || criando} onClick={() => {
          setCriando(true);
          location.hash = 'inicio';
          setTimeout(() => abrirJogo(novoJogo(seed, sel!.id, tecnico)), 30);
        }}>{criando ? 'Criando o mundo…' : sel ? `Assumir o ${sel.nome}` : 'Escolha um clube'}</Botao></div>
      </div>
    </div>
  );
}
