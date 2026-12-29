import { useState } from 'react';
import { A, type Atributo, type Estado, type Jogador, ROTULO_ATR } from '../../engine/core/tipos';
import { nomeClube, nomeJogador } from '../../engine/core/mensagens';
import { dinheiro, redondo } from '../../engine/core/util';
import { buscarJogador } from '../../engine/players/externos';
import { potencialEstimado } from '../../engine/players/avaliacao';
import { GRUPOS_ATR, ROTULO_ESP } from '../../engine/players/atributos';
import { impedimento } from '../../engine/matches/elegibilidade';
import { jogoDoClube } from '../../engine/competitions/calendario';
import { janelaAberta, MIN_ELENCO, principais, salarioExigido } from '../../engine/transfers/base';
import { bloqueioContratacao, multaRescisao, negociacaoDe } from '../../engine/transfers/negociacao';
import { PAISES } from '../../engine/world/paises';
import { despachar, useEstado, verClube, verJogador } from '../hooks/loja';
import { PERSONALIDADE } from '../hooks/rotulos';
import { Abas, Acao, Barra, Confirmar, corNota, Dado, Escolha, Medidor, Modal, Numero, Vazio } from './base';

export const Pos = ({ children, fora }: { children: string; fora?: boolean }) => <span className={`num grid h-6 w-10 shrink-0 place-items-center rounded text-sm ${fora ? 'bg-perigo text-noite' : 'bg-linha text-giz'}`}>{children}</span>;
/** Situação do atleta em palavras curtas. */
export function Situacao({ e, j }: { e: Estado; j: Jogador }) {
  const l: [string, string][] = [];
  if (j.lesao) l.push([`Lesão ${j.lesao.rodadas} rod.`, 'text-perigo']);
  if (j.suspensao) l.push([`Suspenso ${j.suspensao}`, 'text-perigo']);
  if (j.emprestimo) l.push(['Emprestado', 'text-ceu']);
  if (j.listado) l.push(['À venda', 'text-cal']);
  if (!l.length && j.clube === e.usuario.clube && j.contratoAte <= e.temporada && !j.base) l.push(['Contrato acaba', 'text-cal']);
  if (!l.length && j.moral < 38 && j.clube === e.usuario.clube) l.push(['Insatisfeito', 'text-perigo']);
  return <>{l.map(([t, c]) => <span key={t} className={`text-sm ${c}`}>{t}</span>)}</>;
}
export function LinhaJogador({ e, j, direita, detalhe, onClick, pos }: { e: Estado; j: Jogador; direita?: React.ReactNode; detalhe?: string; onClick?: () => void; pos?: string }) {
  return (
    <button type="button" className="linha-toque" onClick={onClick ?? (() => verJogador(j.id))}>
      <Pos fora={!!pos && pos !== j.pos && !j.pos2.includes(pos as Jogador['pos'])}>{j.pos}</Pos>
      <span className="min-w-0 grow">
        <span className="block truncate font-medium">{nomeJogador(j)}</span>
        <span className="flex flex-wrap gap-x-2 text-sm text-nevoa"><span>{detalhe ?? `${j.idade} anos`}</span><Situacao e={e} j={j} /></span>
      </span>
      {direita}
      <span className={`num w-8 shrink-0 text-right text-xl ${corNota(j.ovr)}`}>{Math.round(j.ovr)}</span>
    </button>
  );
}

type Aba = 'perfil' | 'atributos' | 'historico' | 'negociar';
export function FichaJogador({ id }: { id: string }) {
  const e = useEstado(), j = buscarJogador(e, id), [aba, setAba] = useState<Aba>('perfil');
  const fechar = (): void => verJogador(null);
  if (!j) return <Modal titulo="Atleta" fechar={fechar}><Vazio>Este atleta deixou o futebol.</Vazio></Modal>;
  const meu = j.clube === e.usuario.clube, pot = potencialEstimado(e, j), pais = PAISES[j.nac]!;
  const adv = jogoDoClube(e, e.usuario.clube)?.adversario ?? null, imp = meu ? impedimento(j, j.clube, adv) : null;
  return (
    <Modal titulo={nomeJogador(j)} fechar={fechar}>
      <div className="mb-3 flex items-center gap-4">
        <span className={`num text-5xl ${corNota(j.ovr)}`}>{Math.round(j.ovr)}</span>
        <div className="min-w-0 text-nevoa">
          <p className="text-giz">{[j.pos, ...j.pos2].join(' · ')} · {j.idade} anos</p>
          <p>{pais.nome} · {j.altura} cm · {j.peso} kg · {j.pe === 'A' ? 'ambidestro' : j.pe === 'D' ? 'destro' : 'canhoto'}</p>
          {j.clube >= 0 ? <button type="button" className="min-h-11 text-left underline underline-offset-4" onClick={() => { fechar(); verClube(j.clube); }}>{nomeClube(e, j.clube)}</button> : <p>Sem clube</p>}
        </div>
      </div>
      {imp && <p className="mb-3 rounded-lg border border-perigo px-3 py-2">Não pode atuar: {imp}.</p>}
      <Abas<Aba> rotulo="Ficha do atleta" valor={aba} mudar={setAba} opcoes={[['perfil', 'Perfil'], ['atributos', 'Atributos'], ['historico', 'Histórico'], ['negociar', meu ? 'Contrato' : 'Negociar']]} />
      {aba === 'perfil' && (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Dado rotulo="Potencial estimado">{pot.min === pot.max ? pot.min : `${pot.min}–${pot.max}`}</Dado><Dado rotulo="Valor">{dinheiro(j.valor)}</Dado><Dado rotulo="Salário mensal">{dinheiro(j.salario)}</Dado>
            <Dado rotulo="Contrato">{j.clube < 0 ? 'Livre' : `até ${j.contratoAte}`}</Dado><Dado rotulo="Personalidade">{PERSONALIDADE[j.personalidade]}</Dado><Dado rotulo="Amarelos">{j.amarelos}</Dado>
          </dl>
          <div className="grid gap-3 sm:grid-cols-3"><Medidor rotulo="Moral" valor={j.moral} /><Medidor rotulo="Condição física" valor={j.condicao} /><div><div className="mb-1 flex justify-between text-sm"><span className="text-nevoa">Fadiga</span><span className="num text-base">{Math.round(j.fadiga)}%</span></div><Barra rotulo="Fadiga" valor={j.fadiga} cor={j.fadiga > 60 ? 'var(--color-perigo)' : 'var(--color-ceu)'} /></div></div>
          {j.lesao && <p>Lesão: {j.lesao.nome}. Volta em {j.lesao.rodadas} rodada(s).</p>}
          {j.especialidades.length > 0 && <p><span className="text-nevoa">Especialidades: </span>{j.especialidades.map((x) => ROTULO_ESP[x]).join(', ')}</p>}
          {j.emprestimo && <p>Emprestado por {nomeClube(e, j.emprestimo.dono)} até a rodada {j.emprestimo.ateRodada}. {nomeClube(e, j.clube)} paga {j.emprestimo.salarioPct}% do salário.{j.emprestimo.veto ? ' Não pode enfrentar o clube proprietário.' : ''}</p>}
          {j.revenda.length > 0 && <p>Cláusula de revenda: {j.revenda.map((r) => `${r.pct}% para ${nomeClube(e, r.clube)}`).join('; ')}.</p>}
        </div>
      )}
      {aba === 'atributos' && <Atributos j={j} />}
      {aba === 'historico' && <Historico e={e} j={j} />}
      {aba === 'negociar' && (meu ? <Contrato e={e} j={j} /> : j.clube < 0 ? <Livre e={e} j={j} /> : <Compra e={e} j={j} />)}
    </Modal>
  );
}
function Atributos({ j }: { j: Jogador }) {
  const G: [string, readonly Atributo[]][] = [['Técnicos', GRUPOS_ATR.tecnicos], ['Físicos', GRUPOS_ATR.fisicos], ['Mentais', GRUPOS_ATR.mentais]];
  return (
    <div className="grid gap-5 sm:grid-cols-3">
      {G.map(([t, l]) => <div key={t}><h3 className="mb-2 text-lg">{t}</h3><ul className="space-y-2">{l.filter((i) => i !== 'goleiro' || j.pos === 'GOL').map((i) => <li key={i}><div className="flex justify-between text-sm"><span>{ROTULO_ATR[i]}</span><span className={`num text-base ${corNota(j.atr[A[i]]!)}`}>{Math.round(j.atr[A[i]]!)}</span></div><Barra valor={j.atr[A[i]]!} max={99} rotulo={ROTULO_ATR[i]} cor="var(--color-serie-b)" /></li>)}</ul></div>)}
    </div>
  );
}
function Historico({ e, j }: { e: Estado; j: Jogador }) {
  const s = j.est;
  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-4 gap-3"><Dado rotulo="Jogos">{s.j}</Dado><Dado rotulo="Titular">{s.tit}</Dado><Dado rotulo="Gols">{s.g}</Dado><Dado rotulo="Assist.">{s.a}</Dado><Dado rotulo="Amarelos">{s.ca}</Dado><Dado rotulo="Vermelhos">{s.cv}</Dado><Dado rotulo="Nota">{s.j ? (s.somaNota / s.j).toFixed(1).replace('.', ',') : '–'}</Dado><Dado rotulo="Melhor">{s.melhor}</Dado></dl>
      {j.carreira.length ? <div className="rolagem"><table className="tabela"><thead><tr><th className="esq">Ano</th><th className="esq">Clube</th><th>J</th><th>G</th><th>A</th><th>Nota</th></tr></thead><tbody>{j.carreira.slice().reverse().map((l, i) => <tr key={i}><td className="esq">{l.t}</td><td className="esq">{nomeClube(e, l.clube)}</td><td>{l.j}</td><td>{l.g}</td><td>{l.a}</td><td>{l.nota.toFixed(1).replace('.', ',')}</td></tr>)}</tbody></table></div> : <Vazio>Ainda não há temporadas anteriores registradas.</Vazio>}
      {j.premios.length > 0 && <div><h3 className="text-lg">Prêmios</h3><ul>{j.premios.map((p) => <li key={p}>{p}</li>)}</ul></div>}
    </div>
  );
}
const ANOS = [['1', '1 ano'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']] as const;
type Ano = (typeof ANOS)[number][0];
const passoDe = (v: number): number => Math.max(100, 10 ** Math.floor(Math.log10(Math.max(1000, v)) - 1) * 5);

function Compra({ e, j }: { e: Estado; j: Jogador }) {
  const n = negociacaoDe(e, j.id), k = n.contra, sal = salarioExigido(e, j, e.usuario.clube);
  const [modo, setModo] = useState<'compra' | 'emprestimo'>('compra');
  const [valor, setValor] = useState(k?.valor ?? j.valor), [parcelas, setParcelas] = useState<'1' | '2' | '3' | '4'>('1'), [rev, setRev] = useState<'0' | '10' | '20' | '30'>('0');
  const [salario, setSalario] = useState(k?.salario ?? sal), [anos, setAnos] = useState<Ano>('3');
  const [pct, setPct] = useState<'0' | '30' | '60' | '100'>('60'), [fim, setFim] = useState<'19' | '38'>('38'), [veto, setVeto] = useState<'s' | 'n'>('s'), [opcao, setOpcao] = useState(0);
  const motivo = bloqueioContratacao(e) ?? (n.encerrada ? 'Negociação encerrada nesta janela após três recusas' : j.emprestimo ? 'O atleta está emprestado e não pode ser negociado agora' : j.base ? 'O clube não negocia atletas da base' : null);
  const orc = e.clubes[e.usuario.clube]!.fin.orcamento;
  return (
    <div className="space-y-3">
      <p className="text-nevoa">Orçamento: <span className="num text-giz">{dinheiro(orc)}</span> · Recusas nesta janela: {n.recusas}/3</p>
      <Escolha rotulo="Tipo de negócio" valor={modo} mudar={setModo} opcoes={[['compra', 'Compra'], ['emprestimo', 'Empréstimo']]} />
      {modo === 'compra' ? <>
        {k && <div className="rounded-lg border border-cal p-3"><p>Contraproposta: {dinheiro(k.valor)} e {dinheiro(k.salario)} por mês. {k.motivo}.</p><button type="button" className="btn btn-cal mt-2 w-full" disabled={!!motivo} onClick={() => { if (despachar({ tipo: 'proporCompra', jogador: j.id, valor: k.valor, parcelas: k.parcelas, revendaPct: k.revendaPct, salario: k.salario, anos: k.anos })) verJogador(null); }}>Aceitar contraproposta</button></div>}
        <div className="grid gap-3 sm:grid-cols-2"><Numero rotulo="Valor da oferta (R$)" valor={valor} mudar={setValor} passo={passoDe(j.valor)} dica={`Valor de mercado: ${dinheiro(j.valor)}`} /><Numero rotulo="Salário mensal (R$)" valor={salario} mudar={setSalario} passo={passoDe(sal)} dica={`O atleta pede cerca de ${dinheiro(sal)}`} /></div>
        <Escolha rotulo="Pagamento" valor={parcelas} mudar={setParcelas} opcoes={[['1', 'À vista'], ['2', '2×'], ['3', '3×'], ['4', '4×']]} />
        <Escolha rotulo="Percentual de revenda para o vendedor" valor={rev} mudar={setRev} opcoes={[['0', '0%'], ['10', '10%'], ['20', '20%'], ['30', '30%']]} />
        <Escolha rotulo="Contrato (temporadas)" valor={anos} mudar={setAnos} opcoes={ANOS} />
        <Acao tipo="btn-cal" motivo={motivo} onClick={() => { if (despachar({ tipo: 'proporCompra', jogador: j.id, valor, parcelas: +parcelas, revendaPct: +rev, salario, anos: +anos })) { /* contraproposta fica visível acima; contratação muda o clube e a ficha troca de aba */ } }}>Enviar proposta</Acao>
      </> : <>
        <Escolha rotulo="Parte do salário que você paga" valor={pct} mudar={setPct} opcoes={[['0', '0%'], ['30', '30%'], ['60', '60%'], ['100', '100%']]} />
        <Escolha rotulo="Duração" valor={e.rodada >= 19 ? '38' : fim} mudar={setFim} opcoes={e.rodada >= 19 ? [['38', 'Fim da temporada']] : [['19', 'Até a rodada 19'], ['38', 'Fim da temporada']]} />
        <Escolha rotulo="Veto: não enfrenta o clube proprietário" valor={veto} mudar={setVeto} opcoes={[['s', 'Aceitar veto'], ['n', 'Sem veto']]} />
        <Numero rotulo="Opção de compra (R$, 0 = sem opção)" valor={opcao} mudar={setOpcao} passo={passoDe(j.valor)} />
        <Acao tipo="btn-cal" motivo={motivo} onClick={() => despachar({ tipo: 'proporEmprestimo', jogador: j.id, salarioPct: +pct, ateFim: fim === '38', opcaoCompra: opcao, aceitaVeto: veto === 's' })}>Pedir empréstimo</Acao>
      </>}
    </div>
  );
}
function Livre({ e, j }: { e: Estado; j: Jogador }) {
  const sal = salarioExigido(e, j, e.usuario.clube), [salario, setSalario] = useState(sal), [anos, setAnos] = useState<Ano>('2');
  const motivo = bloqueioContratacao(e, false) ?? (negociacaoDe(e, j.id).encerrada ? 'Negociação encerrada nesta janela após três recusas' : null);
  return <div className="space-y-3"><p className="text-nevoa">Atletas livres podem assinar em qualquer rodada, sem custo de transferência.</p><Numero rotulo="Salário mensal (R$)" valor={salario} mudar={setSalario} passo={passoDe(sal)} dica={`Pede cerca de ${dinheiro(sal)}`} /><Escolha rotulo="Contrato (temporadas)" valor={anos} mudar={setAnos} opcoes={ANOS} /><Acao tipo="btn-cal" motivo={motivo} onClick={() => despachar({ tipo: 'contratarLivre', jogador: j.id, salario, anos: +anos })}>Oferecer contrato</Acao></div>;
}
function Contrato({ e, j }: { e: Estado; j: Jogador }) {
  const sal = salarioExigido(e, j, j.clube, true), [salario, setSalario] = useState(sal), [anos, setAnos] = useState<Ano>('3'), [pct, setPct] = useState<'25' | '50' | '75' | '100'>('50'), [veto, setVeto] = useState<'s' | 'n'>('s'), [conf, setConf] = useState(false);
  const curto = principais(e, j.clube).length <= MIN_ELENCO ? `O elenco não pode ter menos de ${MIN_ELENCO} atletas` : null, emPartida = e.fase === 'partida' ? 'Termine a partida antes de negociar' : null;
  if (j.base) return (
    <div className="space-y-3"><p className="text-nevoa">Atleta da base. Ao subir, passa a contar no elenco principal e pode ser escalado.</p>
      <Acao tipo="btn-cal" motivo={emPartida} onClick={() => despachar({ tipo: 'promoverBase', jogador: j.id })}>Promover ao elenco principal</Acao>
      <Acao tipo="btn-perigo" motivo={emPartida} onClick={() => setConf(true)}>Dispensar</Acao>
      {conf && <Confirmar titulo="Dispensar atleta" texto={`${nomeJogador(j)} deixará o clube sem custo e sem volta.`} rotulo="Dispensar" perigo sim={() => { if (despachar({ tipo: 'dispensarBase', jogador: j.id })) verJogador(null); }} fechar={() => setConf(false)} />}
    </div>);
  if (j.emprestimo) return (
    <div className="space-y-3"><p>O contrato pertence a {nomeClube(e, j.emprestimo.dono)}. Você paga {j.emprestimo.salarioPct}% do salário.</p>
      {j.emprestimo.opcaoCompra > 0 ? <Acao tipo="btn-cal" motivo={bloqueioContratacao(e, false)} onClick={() => despachar({ tipo: 'exercerOpcao', jogador: j.id })}>Comprar por {dinheiro(j.emprestimo.opcaoCompra)}</Acao> : <Vazio>Este empréstimo não tem opção de compra.</Vazio>}
    </div>);
  const multa = multaRescisao(e, j);
  return (
    <div className="space-y-6">
      <section className="space-y-3"><h3 className="text-lg">Renovar</h3>
        <Numero rotulo="Salário mensal (R$)" valor={salario} mudar={setSalario} passo={passoDe(sal)} dica={`Atual: ${dinheiro(j.salario)}. Pede cerca de ${dinheiro(sal)}`} />
        <Escolha rotulo="Novo prazo (temporadas)" valor={anos} mudar={setAnos} opcoes={ANOS} />
        <Acao tipo="btn-cal" motivo={emPartida ?? (negociacaoDe(e, `r-${j.id}`).encerrada ? 'O atleta encerrou as conversas nesta janela' : null)} onClick={() => despachar({ tipo: 'renovar', jogador: j.id, salario, anos: +anos })}>Propor renovação</Acao>
      </section>
      <section className="space-y-3"><h3 className="text-lg">Saída</h3>
        <Acao motivo={emPartida} onClick={() => despachar({ tipo: 'listar', jogador: j.id, listado: !j.listado })}>{j.listado ? 'Tirar da lista de vendas' : 'Colocar à venda'}</Acao>
        <Escolha rotulo="Emprestar: parte do salário paga pelo outro clube" valor={pct} mudar={setPct} opcoes={[['25', '25%'], ['50', '50%'], ['75', '75%'], ['100', '100%']]} />
        <Escolha rotulo="Exigir veto (não joga contra você)" valor={veto} mudar={setVeto} opcoes={[['s', 'Sim'], ['n', 'Não']]} />
        <Acao motivo={emPartida ?? (e.fase !== 'rodada' || !janelaAberta(e.rodada) ? 'A janela está fechada (abre nas rodadas 1–6 e 19–23)' : curto)} onClick={() => { if (despachar({ tipo: 'oferecerEmprestimo', jogador: j.id, salarioPct: +pct, veto: veto === 's' })) verJogador(null); }}>Oferecer por empréstimo</Acao>
        <Acao tipo="btn-perigo" motivo={emPartida ?? curto} onClick={() => setConf(true)}>Rescindir por {dinheiro(redondo(multa))}</Acao>
      </section>
      {conf && <Confirmar titulo="Rescindir contrato" texto={`O clube pagará ${dinheiro(multa)} e ${nomeJogador(j)} ficará livre no mercado.`} rotulo="Rescindir" perigo sim={() => { if (despachar({ tipo: 'rescindir', jogador: j.id })) verJogador(null); }} fechar={() => setConf(false)} />}
    </div>
  );
}
