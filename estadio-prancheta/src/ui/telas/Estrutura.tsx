import { useState } from 'react';
import { candidatos, NOME_CARGO, NOME_INST, orcarObra } from '../../engine/clube';
import { comissaoMensal, euros } from '../../engine/financas';
import { CARGOS, INSTALACOES, type Cargo } from '../../engine/tipos';
import { enviar, useJogo } from '../loja';
import { Botao, Medidor, Modal, Painel } from '../comum';

export function Estrutura() {
  const s = useJogo();
  const c = s.clubes[s.usuario];
  const [cargo, setCargo] = useState<Cargo | ''>('');
  return (
    <div className="grid items-start gap-3 lg:grid-cols-2">
      <Painel titulo="Instalações"><ul>{INSTALACOES.map((k) => {
        const o = orcarObra(c, `inst:${k}`);
        return <li key={k} className="border-t border-linha py-3 first:border-0 first:pt-0"><Medidor rotulo={NOME_INST[k][0]} valor={c.inst[k]} max={20} texto={`${c.inst[k]}/20`} />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[15px]"><span className="min-w-0 flex-1 basis-44 text-fosco">{NOME_INST[k][1]}<br />{o.erro || `${euros(o.custo)} · ${o.total} rodadas`}</span><Botao disabled={!!o.erro} onClick={() => enviar({ t: 'obra', tipo: `inst:${k}`, delta: 0 })}>Melhorar</Botao></div></li>;
      })}</ul></Painel>
      <Painel titulo="Comissão técnica"><p className="mb-2 text-[15px]">Custo: {euros(comissaoMensal(c))} por mês</p><ul>{CARGOS.map((k) => (
        <li key={k} className="border-t border-linha py-3"><Medidor rotulo={NOME_CARGO[k][0]} valor={c.staff[k].nivel} max={20} texto={`${c.staff[k].nivel}/20`} />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[15px]"><span className="min-w-0 flex-1 basis-44">{c.staff[k].nome}, {euros(c.staff[k].salario)}/mês<br /><span className="text-fosco">{NOME_CARGO[k][1]}</span></span><Botao onClick={() => setCargo(k)}>Trocar</Botao></div></li>))}</ul></Painel>
      {cargo && <Modal titulo={NOME_CARGO[cargo][0]} fechar={() => setCargo('')}>
        <p className="mb-3 text-[15px]">Hoje: {c.staff[cargo].nome}, nível {c.staff[cargo].nivel}. A rescisão custa {euros(c.staff[cargo].salario * 3)} (3 salários).</p>
        <ul>{candidatos(s, cargo).map((m, i) => <li key={i} className="flex items-center justify-between gap-3 border-t border-linha py-3 text-[15px]"><span><b>{m.nome}</b><br />Nível {m.nivel} · {euros(m.salario)}/mês</span><Botao tom="principal" onClick={() => { if (enviar({ t: 'contratar', cargo, indice: i })) setCargo(''); }}>Contratar</Botao></li>)}</ul>
        <p className="mt-2 text-sm text-fosco">Novos candidatos a cada 6 rodadas.</p>
      </Modal>}
    </div>
  );
}
