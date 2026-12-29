import { useState } from 'react';
import { CARGOS, INSTALACOES, type Cargo, type Instalacao, type TipoObra } from '../../engine/core/tipos';
import { dinheiro, limitar } from '../../engine/core/util';
import { candidatos, EFEITO_CARGO, ROTULO_CARGO } from '../../engine/clubs/comissao';
import { EFEITO_INST, orcarObra, ROTULO_INST, ROTULO_OBRA, rotuloObra } from '../../engine/clubs/obras';
import { capacidadeEfetiva, demanda } from '../../engine/clubs/publico';
import { aluguelAnual } from '../../engine/clubs/estadio';
import { jogoDoClube } from '../../engine/competitions/calendario';
import { folhaComissao } from '../../engine/economy/financas';
import { despachar, useEstado } from '../hooks/loja';
import { milhar, PROPRIEDADE } from '../hooks/rotulos';
import { Acao, Barra, Camisa, Confirmar, Dado, Medidor, Modal, Numero, Painel, Vazio } from '../components/base';

type Pedido = { obra: TipoObra; instalacao?: Instalacao; lugares?: number; texto: string };
function usarObra() {
  const e = useEstado(), c = e.clubes[e.usuario.clube]!, [ped, setPed] = useState<Pedido | null>(null);
  /** Custo, prazo e motivo de bloqueio, com as mesmas regras do motor. */
  const ver = (obra: TipoObra, instalacao?: Instalacao, lugares?: number) => {
    const o = orcarObra(e, c, obra, instalacao, lugares), erro = 'erro' in o ? o.erro : null;
    const motivo = erro ?? (e.fase === 'partida' ? 'Termine a partida antes' : c.obra ? 'Já há uma obra em andamento' : 'custo' in o && c.fin.saldo < o.custo ? 'Saldo insuficiente' : null);
    return { motivo, custo: 'custo' in o ? o.custo : 0, prazo: 'total' in o ? o.total : 0, pedir: () => 'custo' in o && setPed({ obra, texto: `${rotuloObra(o)} custa ${dinheiro(o.custo)}, pagos agora, e leva ${o.total} rodadas.`, ...(instalacao ? { instalacao } : {}), ...(lugares ? { lugares } : {}) }) };
  };
  const dialogo = ped && <Confirmar titulo="Iniciar obra" texto={ped.texto} rotulo="Iniciar" sim={() => despachar({ tipo: 'iniciarObra', obra: ped.obra, ...(ped.instalacao ? { instalacao: ped.instalacao } : {}), ...(ped.lugares ? { lugares: ped.lugares } : {}) })} fechar={() => setPed(null)} />;
  return { e, c, ver, dialogo };
}
function ObraAtual() {
  const e = useEstado(), o = e.clubes[e.usuario.clube]!.obra;
  return <Painel titulo="Obra em andamento">{o ? <><p className="mb-2">{rotuloObra(o)}: faltam {o.restante} de {o.total} rodadas.{o.tipo === 'expansao' ? ' Durante a obra, 25% dos lugares ficam fechados.' : ''}</p><Barra valor={o.total - o.restante} max={o.total} rotulo="Progresso da obra" cor="var(--color-serie-b)" /></> : <Vazio>Nenhuma obra em andamento. Só uma pode avançar por vez.</Vazio>}</Painel>;
}
export function TelaEstadio() {
  const { e, c, ver, dialogo } = usarObra(), s = c.estadio, id = e.identidades[c.id]!, [preco, setPreco] = useState(s.preco), [lug, setLug] = useState(1000);
  let r = Math.min(38, e.rodada);
  while (r < 38 && !jogoDoClube(e, c.id, r)?.emCasa) r++;
  const j = jogoDoClube(e, c.id, r), cap = capacidadeEfetiva(c), pub = (p: number): number => Math.round(limitar(demanda(e, c.id, j?.emCasa ? j.adversario : c.id, p), 50, cap));
  const obras: [TipoObra, string][] = [['reforma', 'Recupera a conservação e os assentos'], ['modernizacao', `Nível ${s.modernizacao}/10. Aumenta conforto e receita comercial`], ['iluminacao', `Nível ${s.iluminacao}/5. Atrai mais público`], ['cobertura', `Nível ${s.cobertura}/5. Protege torcida e gramado`], ['gramado', 'Deixa o campo em estado excelente'], ['aquecimento', 'Evita o desgaste do gramado no inverno']];
  const ex = ver('expansao', undefined, lug);
  return (
    <div className="grid items-start gap-3 lg:grid-cols-2">
      <div className="space-y-3">
        <Painel titulo={s.nome}>
          <dl className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3"><Dado rotulo="Capacidade">{milhar(s.capacidade)}</Dado><Dado rotulo="Liberada hoje">{milhar(cap)}</Dado><Dado rotulo="Assentos">{milhar(s.assentos)}</Dado><Dado rotulo="Propriedade">{PROPRIEDADE[s.propriedade]}</Dado><Dado rotulo="Aquecimento">{s.aquecimento ? 'Instalado' : 'Não tem'}</Dado><Dado rotulo="Último público">{milhar(s.ultimoPublico)}</Dado></dl>
          {aluguelAnual(s) > 0 && <p className="mb-3 text-nevoa">Aluguel de {dinheiro(aluguelAnual(s))} por ano.</p>}
          <div className="grid grid-cols-2 gap-4"><Medidor rotulo="Gramado" valor={s.gramado} /><Medidor rotulo="Conservação" valor={s.conservacao} /></div>
          <div className="mt-4 flex items-center gap-4"><Camisa c={id} /><Camisa c={id} alternativa /><p className="text-sm text-nevoa">Uniformes principal e alternativo</p></div>
        </Painel>
        <Painel titulo="Ingressos">
          <Numero rotulo="Preço (R$)" valor={preco} mudar={setPreco} passo={Math.max(1, Math.round(s.precoRef * 0.05))} min={1} max={2000} dica={`Preço de referência do mercado: R$ ${s.precoRef}`} />
          {j?.emCasa && <p className="my-3">Contra {e.identidades[j.adversario]!.curto}: cerca de <strong>{milhar(pub(preco))}</strong> pessoas e <strong>{dinheiro(pub(preco) * preco)}</strong> de renda. Com o preço atual: {dinheiro(pub(s.preco) * s.preco)}.</p>}
          <Acao tipo="btn-cal" motivo={e.fase === 'partida' ? 'Termine a partida antes' : preco === s.preco ? 'Este já é o preço em vigor' : null} onClick={() => despachar({ tipo: 'definirPreco', preco })}>Aplicar preço</Acao>
        </Painel>
      </div>
      <div className="space-y-3">
        <ObraAtual />
        <Painel titulo="Expandir"><Numero rotulo="Novos lugares" valor={lug} mudar={setLug} passo={500} max={50000} /><p className="my-2 text-nevoa">{ex.custo ? `${dinheiro(ex.custo)} · ${ex.prazo} rodadas · 25% dos lugares fechados durante a obra` : 'Ajuste a quantidade'}</p><Acao motivo={ex.motivo} onClick={ex.pedir}>Expandir estádio</Acao></Painel>
        <Painel titulo="Melhorias">{obras.map(([o, d]) => { const v = ver(o); return <div key={o} className="border-b border-linha py-3 last:border-0"><p className="font-medium">{ROTULO_OBRA[o]}</p><p className="mb-2 text-sm text-nevoa">{d}{v.custo ? ` · ${dinheiro(v.custo)} · ${v.prazo} rodadas` : ''}</p><Acao motivo={v.motivo} onClick={v.pedir}>Iniciar</Acao></div>; })}</Painel>
      </div>
      {dialogo}
    </div>
  );
}
export function TelaInstalacoes() {
  const { c, ver, dialogo } = usarObra();
  return (
    <div className="space-y-3"><ObraAtual />
      <div className="grid gap-3 md:grid-cols-2">{INSTALACOES.map((i) => { const n = c.instalacoes[i], v = ver('instalacao', i); return <Painel key={i}><div className="flex items-baseline justify-between gap-3"><h2 className="text-xl">{ROTULO_INST[i]}</h2><span className="num text-2xl">{n}<span className="text-base text-nevoa">/20</span></span></div><Barra valor={n} max={20} rotulo={ROTULO_INST[i]} cor="var(--color-serie-b)" /><p className="my-2 text-nevoa">{EFEITO_INST[i]}.</p><Acao motivo={v.motivo} onClick={v.pedir}>{n >= 20 ? 'Nível máximo' : `Subir para ${n + 1} · ${dinheiro(v.custo)} · ${v.prazo} rod.`}</Acao></Painel>; })}</div>
      {dialogo}
    </div>
  );
}
export function TelaComissao() {
  const e = useEstado(), c = e.clubes[e.usuario.clube]!, [vaga, setVaga] = useState<Cargo | null>(null), [dem, setDem] = useState<Cargo | null>(null), trava = e.fase === 'partida' ? 'Termine a partida antes' : null;
  return (
    <div className="space-y-3">
      <Painel><p>Folha da comissão: <span className="num text-lg">{dinheiro(folhaComissao(c))}</span> por mês. Demitir custa três salários.</p></Painel>
      <div className="grid gap-3 md:grid-cols-2">{CARGOS.map((k) => { const p = c.comissao[k]; return (
        <Painel key={k} titulo={ROTULO_CARGO[k]}><p className="mb-3 text-nevoa">{EFEITO_CARGO[k]}.</p>
          {p ? <><div className="mb-3 flex items-center justify-between gap-3"><div className="min-w-0"><p className="truncate font-medium">{p.nome}</p><p className="text-sm text-nevoa">{p.especialidade} · {dinheiro(p.salario)}/mês</p></div><span className="num text-2xl">{p.nivel}<span className="text-base text-nevoa">/20</span></span></div><Acao tipo="btn-perigo" motivo={trava ?? (c.fin.saldo < p.salario * 3 ? 'Saldo insuficiente para a multa' : null)} onClick={() => setDem(k)}>Demitir por {dinheiro(p.salario * 3)}</Acao></>
            : <Acao tipo="btn-cal" motivo={trava} onClick={() => setVaga(k)}>Contratar</Acao>}
        </Painel>); })}</div>
      {dem && <Confirmar titulo="Demitir profissional" texto={`${c.comissao[dem]?.nome} deixa o clube e a multa de ${dinheiro((c.comissao[dem]?.salario ?? 0) * 3)} é paga agora. O cargo fica sem efeito até uma nova contratação.`} rotulo="Demitir" perigo sim={() => despachar({ tipo: 'demitirProfissional', cargo: dem })} fechar={() => setDem(null)} />}
      {vaga && <Modal titulo={`Contratar: ${ROTULO_CARGO[vaga].toLowerCase()}`} fechar={() => setVaga(null)}>{candidatos(e, vaga).map((p, i) => <div key={i} className="flex items-center gap-3 border-b border-linha py-3"><div className="min-w-0 grow"><p className="font-medium">{p.nome}</p><p className="text-sm text-nevoa">{p.especialidade} · {dinheiro(p.salario)}/mês</p></div><span className="num text-2xl">{p.nivel}</span><button type="button" className="btn btn-cal" onClick={() => { if (despachar({ tipo: 'contratarProfissional', cargo: vaga, indice: i })) setVaga(null); }}>Contratar</button></div>)}<p className="mt-3 text-sm text-nevoa">A lista de candidatos muda a cada quatro rodadas.</p></Modal>}
    </div>
  );
}
