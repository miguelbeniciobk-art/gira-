import { nomeDaLiga } from '../../engine/paises';
import { vagas } from '../../engine/temporada';
import { euros } from '../../engine/financas';
import { enviar, useJogo } from '../loja';
import { Botao, Escudo, nota1, Painel } from '../comum';
import { Caixa } from './Financas';

export function Relatorio() {
  const s = useJogo();
  const r = s.relatorios.at(-1)!;
  const c = s.clubes[r.clubeId];
  const nome = (id: string) => s.clubes[id].nome;
  const titulo = r.posicao === 1 ? 'Campeão!' : r.destino === 'acesso' ? 'Acesso conquistado' : r.destino === 'rebaixamento' ? 'Rebaixado' : `${r.posicao}º lugar`;
  const cod = c.pais;
  return (
    <div>
      <header className={`px-4 pt-[max(28px,env(safe-area-inset-top))] pb-7 text-white ${r.destino === 'rebaixamento' ? 'bg-perigo' : 'bg-campo'}`}><div className="mx-auto flex max-w-5xl items-center gap-4"><Escudo clube={c} tam={76} /><div><p>{c.nome}, temporada {r.temporada}</p><h1 className="text-[2.6rem]!">{titulo}</h1><p>{nomeDaLiga(`${cod}-${r.divisao}`)} · meta: {r.meta}º · {r.tab.pts} pontos, {r.tab.v}V {r.tab.e}E {r.tab.d}D, {r.tab.gp} gols pró e {r.tab.gc} contra</p></div></div></header>
      <main className="mx-auto grid max-w-5xl items-start gap-3 p-4 pb-28 md:grid-cols-2">
        <Painel titulo="Destaques"><ul className="space-y-2 text-[15px]">
          {r.melhor && <li>Melhor média do seu time: <b>{r.melhor.nome}</b> ({nota1(r.melhor.nota)})</li>}<li>Promessas: {r.cumpridas} cumpridas e {r.quebradas} quebradas</li><li>Confiança da diretoria: {Math.round(r.confianca)}</li><li>Saldo final: {euros(r.saldoFinal)}</li></ul>
          <h3 className="mt-4 mb-1">Artilheiros da liga</h3><ol className="text-[15px]">{r.artilheiros.map((a, i) => <li key={i} className="flex justify-between gap-2 border-t border-linha py-2"><span>{a.nome} <span className="text-fosco">{nome(a.clubeId)}</span></span><b>{a.gols}</b></li>)}</ol></Painel>
        <Painel titulo="Finanças"><Caixa caixa={r.caixa} /></Painel>
        <Painel titulo="Quem sobe e quem cai">{([[1, 2], [2, 3]] as const).map(([a, b]) => <div key={a} className="mb-3 text-[15px]"><h3>D{a} e D{b}</h3><p><b className="text-bom">Sobem:</b> {r.movimentos.filter((m) => m.de === b && m.para === a).map((m) => nome(m.clubeId)).join(', ')}</p><p><b className="text-perigo">Caem:</b> {r.movimentos.filter((m) => m.de === a && m.para === b).map((m) => nome(m.clubeId)).join(', ')}</p></div>)}</Painel>
        <Painel titulo="Campeões pelo mundo"><details><summary className="min-h-11 font-semibold">Ver as 108 ligas</summary><ul className="text-[15px]">{Object.entries(r.campeoes).map(([l, id]) => <li key={l} className="flex justify-between gap-3 border-t border-linha py-1.5"><span className="text-fosco">{nomeDaLiga(l)}</span><span className="text-right">{nome(id)}</span></li>)}</ul></details></Painel>
      </main>
      <div className="fixed inset-x-0 bottom-0 bg-white p-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-2px_10px_rgba(0,0,0,.15)]"><div className="mx-auto max-w-5xl"><Botao tom="principal" cheio onClick={() => { location.hash = 'inicio'; enviar({ t: 'novaTemporada' }); }}>Começar a temporada {r.temporada + 1}</Botao></div></div>
    </div>
  );
}
export function Demitido() {
  const s = useJogo();
  return (
    <div><header className="bg-tinta px-4 pt-[max(32px,env(safe-area-inset-top))] pb-8 text-white"><div className="mx-auto max-w-2xl"><h1 className="text-[2.6rem]!">Você foi demitido</h1><p>O {s.clubes[s.usuario].nome} encerrou o seu contrato. Três clubes têm interesse no seu trabalho.</p></div></header>
      <main className="mx-auto max-w-2xl space-y-3 p-4">{vagas(s).map((id) => { const c = s.clubes[id]; return <Painel key={id}><div className="flex flex-wrap items-center gap-3"><Escudo clube={c} tam={44} /><div className="min-w-0 flex-1 basis-40"><b>{c.nome}</b><p className="text-[15px] text-fosco">Saldo de {euros(c.fin.saldo)} · meta: {c.dir.meta}º</p></div><Botao tom="principal" onClick={() => { location.hash = 'inicio'; enviar({ t: 'assumir', clubeId: id }); }}>Assumir</Botao></div></Painel>; })}</main></div>
  );
}
