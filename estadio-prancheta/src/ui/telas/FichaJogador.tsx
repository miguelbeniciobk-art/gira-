import { useState } from 'react';
import { acharJogador, notaMedia, overall, valorDeMercado } from '../../engine/jogador';
import { avaliarProposta, emprestimoDe, pedidaRenovacao, relatorio, salarioPedido } from '../../engine/mercado';
import { euros } from '../../engine/financas';
import { janelaAberta } from '../../engine/calendario';
import { pais } from '../../engine/paises';
import type { Atributo, Jogador, Proposta } from '../../engine/tipos';
import { avisar, enviar, useJogo } from '../loja';
import { Botao, CampoNum, Modal, nota1, Opcoes, Pos } from '../comum';

const NOME_AT: Record<Atributo, string> = { fin: 'Finalização', pas: 'Passe', dri: 'Drible', def: 'Defesa', fis: 'Físico', vel: 'Velocidade', gol: 'Goleiro' };
const faixa = ([a, b]: [number, number]) => (a === b ? String(a) : `${a}–${b}`);

export function FichaJogador({ id, fechar }: { id: string; fechar: () => void }) {
  const s = useJogo();
  const j = acharJogador(s, id);
  if (!j) return null;
  const meu = j.clubeId === s.usuario;
  const r = relatorio(s, j);
  const emp = emprestimoDe(s, id);
  return (
    <Modal titulo={j.nome} fechar={fechar}>
      <p className="flex flex-wrap items-center gap-x-2 text-[15px]"><Pos p={j.pos} /> {j.idade} anos · {pais(j.nac).nome} · {s.clubes[j.clubeId].nome}</p>
      <dl className="my-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[15px] sm:grid-cols-3">
        {([['Força', faixa(r.ovr)], ['Potencial', faixa(r.pot)], ['Valor', euros(valorDeMercado(j, s.temporada))], ['Salário', `${euros(j.salario)}/mês`], ['Contrato até', j.contratoAte],
          ['Na temporada', `${j.est.jogos}J ${j.est.gols}G ${j.est.assist}A`], ['Nota média', j.est.jogos ? nota1(notaMedia(j)) : '—'], ...(meu ? [['Moral', Math.round(j.moral)], ['Condição', `${j.condicao}%`]] : [])] as [string, string | number][]).map(([k, v]) => (
          <div key={k}><dt className="text-fosco">{k}</dt><dd className="font-semibold">{v}</dd></div>))}
      </dl>
      {meu ? <ul className="mb-4 grid gap-x-5 gap-y-1.5 text-[15px] sm:grid-cols-2">{(Object.keys(NOME_AT) as Atributo[]).filter((a) => (a === 'gol') === (j.pos === 'GOL') || a !== 'gol').map((a) => (
        <li key={a} className="grid grid-cols-[96px_1fr_24px] items-center gap-2"><span>{NOME_AT[a]}</span><span className="h-2 rounded-full bg-papel"><span className="block h-full rounded-full bg-campo-2" style={{ width: `${j.at[a] * 5}%` }} /></span><b className="num text-right">{j.at[a]}</b></li>))}</ul>
        : <p className="mb-4 text-sm text-fosco">Força e potencial são estimativas do olheiro. Um olheiro-chefe melhor estreita as faixas.</p>}
      {emp && <p className="mb-3 rounded-md bg-[#fff3c4] p-3 text-[15px]">Emprestado por {s.clubes[emp.dono].nome} a {s.clubes[emp.tomador].nome} até o fim de {emp.ate}. {emp.veto && 'Não pode enfrentar o clube dono.'}{emp.opcaoCompra > 0 && ` Opção de compra: ${euros(emp.opcaoCompra)}.`}</p>}
      {emp?.tomador === s.usuario && emp.opcaoCompra > 0 && <Botao tom="principal" cheio onClick={() => enviar({ t: 'opcaoCompra', id: emp.id })}>Exercer opção de compra</Botao>}
      {!emp && (meu ? <Contrato j={j} /> : <Negociar j={j} fechar={fechar} />)}
    </Modal>
  );
}
function Contrato({ j }: { j: Jogador }) {
  const s = useJogo();
  const pede = pedidaRenovacao(s, j);
  const [salario, setSalario] = useState(pede);
  const [anos, setAnos] = useState(3);
  return (
    <div className="space-y-4 border-t border-linha pt-4">
      <Opcoes rotulo="Situação no mercado" valor={j.listado} ops={[['nao', 'Não vender'], ['venda', 'À venda'], ['emprestimo', 'Emprestar']]} mudar={(v) => enviar({ t: 'listar', jogadorId: j.id, valor: v })} />
      <h3>Renovar contrato</h3>
      <CampoNum rotulo="Salário mensal (€)" valor={salario} mudar={setSalario} passo={1000} ajuda={`Ele pede ao menos ${euros(pede)}.`} />
      <Opcoes rotulo="Duração a partir de agora" valor={anos} ops={[[1, '1 ano'], [2, '2'], [3, '3'], [4, '4'], [5, '5']]} mudar={setAnos} />
      <Botao tom="principal" cheio onClick={() => enviar({ t: 'renovar', jogadorId: j.id, salario, anos })}>Renovar até {s.temporada + anos}</Botao>
    </div>
  );
}
function Negociar({ j, fechar }: { j: Jogador; fechar: () => void }) {
  const s = useJogo();
  const eu = s.clubes[s.usuario];
  const [p, setP] = useState<Proposta>(() => ({
    jogadorId: j.id, tipo: 'compra', taxa: valorDeMercado(j, s.temporada), parcelas: 1, revendaPct: 0, salario: salarioPedido(s, j, eu), anos: 3, pctSalario: 100, opcaoCompra: 0, veto: true,
  }));
  const [resposta, setResposta] = useState('');
  const muda = (x: Partial<Proposta>) => setP((a) => ({ ...a, ...x }));
  if (!janelaAberta(s.rodada)) return <p className="border-t border-linha pt-4 text-fosco">A janela está fechada. Ela abre nas rodadas 1 a 6 e 19 a 23.</p>;
  return (
    <div className="space-y-4 border-t border-linha pt-4">
      <Opcoes rotulo="Tipo de negócio" valor={p.tipo} ops={[['compra', 'Compra'], ['emprestimo', 'Empréstimo']]} mudar={(tipo) => muda({ tipo, taxa: tipo === 'compra' ? valorDeMercado(j, s.temporada) : Math.round(valorDeMercado(j, s.temporada) * 0.04) })} />
      <CampoNum rotulo={p.tipo === 'compra' ? 'Valor total (€)' : 'Taxa de empréstimo (€)'} valor={p.taxa} mudar={(taxa) => muda({ taxa })} passo={10000} ajuda={`${euros(p.taxa)}. Seu orçamento: ${euros(eu.fin.orcamento)}.`} />
      {p.tipo === 'compra' ? <>
        <Opcoes rotulo="Pagamento (uma parcela a cada 12 rodadas)" valor={p.parcelas} ops={[[1, 'À vista'], [2, '2x'], [3, '3x'], [4, '4x']]} mudar={(parcelas) => muda({ parcelas })} />
        <label className="block text-[15px]"><span className="text-fosco">Oferecer % de futura revenda: </span><b>{p.revendaPct}%</b><input type="range" min={0} max={50} step={5} value={p.revendaPct} onChange={(e) => muda({ revendaPct: Number(e.target.value) })} /></label>
        <CampoNum rotulo="Salário mensal (€)" valor={p.salario} mudar={(salario) => muda({ salario })} passo={1000} ajuda={euros(p.salario)} />
        <Opcoes rotulo="Contrato" valor={p.anos} ops={[[1, '1 ano'], [2, '2'], [3, '3'], [4, '4'], [5, '5']]} mudar={(anos) => muda({ anos })} />
      </> : <>
        <label className="block text-[15px]"><span className="text-fosco">Parte do salário que você paga: </span><b>{p.pctSalario}%</b><input type="range" min={0} max={100} step={10} value={p.pctSalario} onChange={(e) => muda({ pctSalario: Number(e.target.value) })} /></label>
        <CampoNum rotulo="Opção de compra (€, 0 = sem opção)" valor={p.opcaoCompra} mudar={(opcaoCompra) => muda({ opcaoCompra })} passo={10000} />
        <p className="text-sm text-fosco">O clube dono sempre exige a cláusula de veto: o atleta não joga contra ele.</p>
      </>}
      {resposta && <p role="status" className="rounded-md bg-[#fff3c4] p-3 text-[15px]">{resposta}</p>}
      <Botao tom="principal" cheio onClick={() => {
        const av = avaliarProposta(s, p);
        const ok = enviarProposta(p);
        if (ok) return fechar();
        setResposta(av.contra ? `${av.motivo} Os novos termos já estão preenchidos.` : av.motivo);
        if (av.contra) setP(av.contra);
      }}>Enviar proposta</Botao>
    </div>
  );
}
function enviarProposta(p: Proposta) {
  const ok = enviar({ t: 'proposta', valor: p });
  if (ok) avisar('info', 'Escale o reforço na Prancheta.');
  return ok;
}
export const forcaVisivel = (s: ReturnType<typeof useJogo>, j: Jogador) => (j.clubeId === s.usuario ? String(overall(j)) : faixa(relatorio(s, j).ovr));
