import { useState } from 'react';
import { encaixe, overall } from '../../engine/jogador';
import { impedimento, NUM_RESERVAS, SLOTS } from '../../engine/escalacao';
import { rivalDaRodada } from '../../engine/comandos';
import { setoresDe } from '../../engine/partida/rapida';
import { luminancia } from '../../engine/mundo';
import { FORMACOES, type Tatica } from '../../engine/tipos';
import { enviar, useJogo } from '../loja';
import { Botao, Medidor, Modal, Nota, Opcoes, Painel, Pos } from '../comum';

export function ControlesTatica({ t, mudar, formacao = true }: { t: Tatica; mudar: (v: Partial<Tatica>) => void; formacao?: boolean }) {
  return (
    <div className="space-y-3">
      {formacao && <Opcoes rotulo="Formação" valor={t.formacao} ops={FORMACOES.map((f) => [f, f] as const)} mudar={(f) => mudar({ formacao: f })} />}
      <Opcoes rotulo="Mentalidade" valor={t.mentalidade} ops={[[-2, 'Retranca'], [-1, 'Cauteloso'], [0, 'Equilíbrio'], [1, 'Ofensivo'], [2, 'Tudo']]} mudar={(v) => mudar({ mentalidade: v })} />
      <Opcoes rotulo="Pressão" valor={t.pressao} ops={[[1, 'Baixa'], [2, 'Média'], [3, 'Alta']]} mudar={(v) => mudar({ pressao: v })} />
      <Opcoes rotulo="Ritmo" valor={t.ritmo} ops={[[1, 'Lento'], [2, 'Normal'], [3, 'Rápido']]} mudar={(v) => mudar({ ritmo: v })} />
    </div>
  );
}
export function Prancheta() {
  const s = useJogo();
  const [slot, setSlot] = useState(-1);
  const c = s.clubes[s.usuario];
  const rivalId = rivalDaRodada(s);
  const rival = s.clubes[rivalId];
  const slots = SLOTS[s.plano.formacao];
  const claro = luminancia(c.cores[0]) > 0.6;
  const js = c.elenco.map((id) => s.jogadores[id]);
  const alvo = slots[slot];
  const ops = alvo ? js.map((j) => ({ j, v: Math.round(overall(j) * encaixe(j.pos, alvo.pos)), imp: impedimento(s, j, c.id, rivalId) })).sort((a, b) => Number(!!a.imp) - Number(!!b.imp) || b.v - a.v) : [];
  const deles = setoresDe(s, rivalId, c.id);
  const erro = Math.max(0, Math.round((16 - c.staff.analista.nivel) / 3));
  const setor = (v: number) => (erro ? `${Math.round(v - erro)}–${Math.round(v + erro)}` : String(Math.round(v)));
  return (
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="overflow-hidden rounded-lg bg-campo-2">
        <div className="relative mx-auto aspect-[4/5] max-h-[640px] w-full" style={{ background: 'repeating-linear-gradient(0deg,#12613f 0 10%,#156a45 10% 20%)' }}>
          <svg aria-hidden viewBox="0 0 80 100" preserveAspectRatio="none" className="absolute inset-0 size-full"><g fill="none" stroke="rgba(255,255,255,.55)" strokeWidth=".5"><rect x="3" y="3" width="74" height="94" /><path d="M3 50h74M20 3v14h40V3M20 97V83h40v14M31 3v5h18V3M31 97v-5h18v5" /><ellipse cx="40" cy="50" rx="10" ry="8" /></g></svg>
          {slots.map((sl, i) => {
            const j = s.jogadores[s.plano.titulares[i]];
            const ruim = !j || !!impedimento(s, j, c.id, rivalId);
            return (
              <button key={i} type="button" onClick={() => setSlot(i)} aria-label={`${sl.pos}: ${j?.nome ?? 'vago'}. Trocar`}
                className="absolute flex w-[23%] -translate-x-1/2 -translate-y-1/2 flex-col items-center" style={{ left: `${8 + sl.y * 84}%`, top: `${93 - sl.x * 98}%` }}>
                <span className="num grid size-11 place-items-center rounded-full border-2 font-placar text-xl font-bold" style={{ background: c.cores[0], color: claro ? '#14201a' : '#fff', borderColor: ruim ? '#ffd02e' : c.cores[1] }}>{j ? Math.round(overall(j) * encaixe(j.pos, sl.pos)) : '?'}</span>
                <span className={`mt-0.5 line-clamp-2 rounded px-1 text-center text-[13px] leading-4 ${ruim ? 'bg-cartao text-tinta' : 'bg-campo-3/85 text-white'}`}>{j ? j.nome.split(' ').at(-1) : 'Vago'}{j && j.condicao < 80 ? ` ${j.condicao}%` : ''}</span>
              </button>
            );
          })}
        </div>
      </section>
      <div className="space-y-3">
        <Painel acao={<Botao tom="principal" onClick={() => enviar({ t: 'autoEscalar' })}>Melhor time</Botao>} titulo="Plano de jogo"><ControlesTatica t={s.plano} mudar={(valor) => enviar({ t: 'tatica', valor })} /></Painel>
        <Painel titulo={`Relatório: ${rival.nome}`}>
          <div className="space-y-2">{([['Ataque', deles.ataque], ['Meio', deles.meio], ['Defesa', deles.defesa]] as const).map(([n, v]) => <Medidor key={n} rotulo={n} valor={v} texto={setor(v)} />)}</div>
          <p className="mt-2 text-sm text-fosco">{erro ? 'Um analista melhor deixa a leitura mais precisa.' : 'Leitura precisa do seu analista.'}</p>
        </Painel>
        <Painel titulo={`Banco (${s.plano.reservas.length}/${NUM_RESERVAS})`}>
          <ul>{js.filter((j) => !s.plano.titulares.includes(j.id)).sort((a, b) => Number(s.plano.reservas.includes(b.id)) - Number(s.plano.reservas.includes(a.id)) || overall(b) - overall(a)).map((j) => {
            const imp = impedimento(s, j, c.id, rivalId);
            return <li key={j.id} className="border-t border-linha first:border-0"><label className="flex min-h-11 items-center gap-3 text-[15px]"><input type="checkbox" checked={s.plano.reservas.includes(j.id)} onChange={() => enviar({ t: 'reserva', jogadorId: j.id })} /><Pos p={j.pos} /><span className="flex-1">{j.nome}{imp && <span className="block text-sm text-perigo">{imp}</span>}</span><span className="text-fosco">{j.condicao}%</span><Nota v={overall(j)} /></label></li>;
          })}</ul>
        </Painel>
      </div>
      {alvo && <Modal titulo={`Escalar: ${alvo.pos}`} fechar={() => setSlot(-1)}>
        <ul>{ops.map(({ j, v, imp }) => (
          <li key={j.id} className="border-t border-linha first:border-0"><button type="button" disabled={!!imp} onClick={() => { enviar({ t: 'escalar', slot, jogadorId: j.id }); setSlot(-1); }} className="flex min-h-12 w-full items-center gap-3 py-1 text-left text-[15px] enabled:hover:bg-papel disabled:text-fosco">
            <Pos p={j.pos} /><span className="flex-1">{j.nome}<span className="block text-sm text-fosco">{imp || (s.plano.titulares.includes(j.id) ? 'Titular' : 'Disponível')}</span></span><span className="text-fosco">{j.condicao}%</span><Nota v={v} />
          </button></li>))}</ul>
      </Modal>}
    </div>
  );
}
