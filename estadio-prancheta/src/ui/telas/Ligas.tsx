import { useState } from 'react';
import { classificacao, ligaDe } from '../../engine/calendario';
import { PAISES, pais } from '../../engine/paises';
import type { EstadoJogo } from '../../engine/tipos';
import { useJogo } from '../loja';
import { Escudo, Opcoes, Painel, Vazio } from '../comum';

export function LinhasTabela({ s, ids, inicio, div }: { s: EstadoJogo; ids: string[]; inicio: number; div?: number }) {
  return (
    <table className="text-[15px]">
      <thead><tr><th className="w-8">#</th><th>Clube</th><th className="text-right!">J</th><th className="hidden text-right! sm:table-cell">V-E-D</th><th className="text-right!">SG</th><th className="text-right!">Pts</th></tr></thead>
      <tbody>{ids.map((id, i) => {
        const c = s.clubes[id];
        const p = inicio + i + 1;
        const zona = div && div > 1 && p <= 4 ? 'bg-bom text-white' : div && div < 3 && p > 16 ? 'bg-perigo text-white' : '';
        const sg = c.tab.gp - c.tab.gc;
        return <tr key={id} className={id === s.usuario ? 'bg-[#fff3c4] font-semibold' : ''}>
          <td><span className={`inline-grid h-6 min-w-6 place-items-center rounded ${zona}`}>{p}</span></td>
          <td><span className="flex min-w-0 items-center gap-2"><Escudo clube={c} tam={20} /><span className="line-clamp-2">{c.nome}</span></span></td>
          <td className="text-right">{c.tab.j}</td><td className="hidden text-right sm:table-cell">{c.tab.v}-{c.tab.e}-{c.tab.d}</td><td className="text-right">{sg > 0 ? `+${sg}` : sg}</td><td className="text-right font-semibold">{c.tab.pts}</td>
        </tr>;
      })}</tbody>
    </table>
  );
}
export function Ligas() {
  const s = useJogo();
  const minha = ligaDe(s, s.usuario);
  const [cod, setCod] = useState(minha.slice(0, 3));
  const [div, setDiv] = useState(Number(minha.at(-1)));
  const liga = `${cod}-${div}`;
  const jogos = s.ultimaRodada.filter((r) => s.ligas[liga].includes(r.casa));
  const goleadores = s.ligas[liga].flatMap((id) => s.clubes[id].elenco).map((id) => s.jogadores[id]).filter((j) => j.est.gols > 0).sort((a, b) => b.est.gols - a.est.gols).slice(0, 10);
  return (
    <div className="space-y-3">
      <Painel><div className="grid gap-3 sm:grid-cols-2">
        <label><span className="text-[15px] text-fosco">País</span><select value={cod} onChange={(e) => setCod(e.target.value)}>{PAISES.map((p) => <option key={p.cod} value={p.cod}>{p.nome}</option>)}</select></label>
        <Opcoes rotulo="Divisão" valor={div} ops={[[1, 'D1'], [2, 'D2'], [3, 'D3']]} mudar={setDiv} />
      </div></Painel>
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Painel titulo={`${pais(cod).nome} D${div}`}>
          <LinhasTabela s={s} ids={classificacao(s, liga)} inicio={0} div={div} />
          <p className="mt-3 text-sm text-fosco">{div > 1 && 'Verde: sobe de divisão. '}{div < 3 && 'Vermelho: cai de divisão.'}</p>
        </Painel>
        <div className="space-y-3">
          <Painel titulo="Última rodada">{jogos.length ? <ul className="text-[15px]">{jogos.map((r) => (
            <li key={r.casa} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-2 border-t border-linha py-2 first:border-0"><span className="text-right">{s.clubes[r.casa].nome}</span><b className="num">{r.gm} × {r.gv}</b><span>{s.clubes[r.fora].nome}</span></li>
          ))}</ul> : <Vazio>{cod === minha.slice(0, 3) ? 'A temporada ainda não começou.' : 'Placares detalhados só no país do seu clube.'}</Vazio>}</Painel>
          <Painel titulo="Artilharia">{goleadores.length ? <ol className="text-[15px]">{goleadores.map((j) => (
            <li key={j.id} className="flex justify-between gap-2 border-t border-linha py-2 first:border-0"><span>{j.nome} <span className="text-fosco">{s.clubes[j.clubeId].nome}</span></span><b>{j.est.gols}</b></li>
          ))}</ol> : <Vazio>Sem gols registrados aqui.</Vazio>}</Painel>
        </div>
      </div>
    </div>
  );
}
