import { jogoDoClube, ligaDoClube } from '../../engine/competitions/calendario';
import { pontos, tabela } from '../../engine/competitions/classificacao';
import { problemasEscalacao } from '../../engine/core/aplicar';
import { dinheiro } from '../../engine/core/util';
import { statusFinanceiro } from '../../engine/economy/financas';
import { rotuloObra } from '../../engine/clubs/obras';
import { janelaAberta } from '../../engine/transfers/base';
import { comEspera, despachar, navegar, useEstado, verClube, verJogador } from '../hooks/loja';
import { milhar, ordinal } from '../hooks/rotulos';
import { Acao, Escudo, Forma, Medidor, Painel, ROTULO_STATUS, Vazio } from '../components/base';
import { LinhaJogador } from '../components/jogador';

export function TelaPainel() {
  const e = useEstado(), id = e.usuario.clube, c = e.clubes[id]!, t = tabela(e, ligaDoClube(e, id)), pos = t.indexOf(id), ini = Math.max(0, Math.min(15, pos - 2));
  const elenco = (e.elencos[id] ?? []).map((x) => e.jogadores[x]!).filter((j) => !j.base);
  const fora = elenco.filter((j) => j.lesao || j.suspensao > 0), naoLidas = e.mensagens.filter((m) => !m.lida).slice(-3).reverse(), ativas = e.promessas.filter((p) => p.status === 'ativa');
  return (
    <div className="grid items-start gap-3 lg:grid-cols-2">
      <div className="space-y-3">
        <ProximoJogo />
        <Painel titulo="Classificação" acao={<button type="button" className="btn btn-nu" onClick={() => navegar('ligas')}>Ver tabela</button>}>
          <ul>{t.slice(ini, ini + 5).map((k, i) => <li key={k}><button type="button" className={`linha-toque ${k === id ? 'bg-alto' : ''}`} onClick={() => verClube(k)}><span className="num w-7 text-center text-lg">{ini + i + 1}</span><Escudo c={e.identidades[k]!} tam={24} /><span className={`min-w-0 grow truncate ${k === id ? 'font-semibold' : ''}`}>{e.identidades[k]!.curto}</span><Forma f={e.campanhas[k]!.forma} /><span className="num w-8 text-right text-lg">{pontos(e.campanhas[k]!)}</span></button></li>)}</ul>
        </Painel>
      </div>
      <div className="space-y-3">
        <Painel titulo="Mensagens" acao={<button type="button" className="btn btn-nu" onClick={() => navegar('mensagens')}>Abrir caixa</button>}>
          {naoLidas.length ? <ul>{naoLidas.map((m) => <li key={m.id}><button type="button" className="linha-toque" onClick={() => navegar('mensagens')}><span className="min-w-0"><span className="block font-medium">{m.titulo}</span><span className="line-clamp-2 text-sm text-nevoa">{m.texto}</span></span></button></li>)}</ul> : <Vazio>Nenhuma mensagem nova.</Vazio>}
        </Painel>
        <Painel titulo="Clube">
          <div className="grid grid-cols-2 gap-x-4 gap-y-3"><Medidor rotulo="Confiança da diretoria" valor={c.diretoria.confianca} /><Medidor rotulo="Humor da torcida" valor={c.torcida.humor} /></div>
          <ul className="mt-3">
            <Atalho onClick={() => navegar('financas')} rotulo="Finanças" valor={`${ROTULO_STATUS[statusFinanceiro(c.fin)]} · ${dinheiro(c.fin.saldo)}`} />
            <Atalho onClick={() => navegar('mercado')} rotulo="Mercado" valor={c.fin.bloqueado ? 'Bloqueado pela fiscalização' : e.fase === 'rodada' && janelaAberta(e.rodada) ? `Janela aberta${e.propostas.length ? ` · ${e.propostas.length} proposta(s)` : ''}` : 'Janela fechada'} />
            <Atalho onClick={() => navegar('estadio')} rotulo="Obra" valor={c.obra ? `${rotuloObra(c.obra)} · ${c.obra.restante} rod.` : 'Nenhuma'} />
            <Atalho onClick={() => navegar('bastidores')} rotulo="Bastidores" valor={e.coletiva && e.coletiva.escolhida < 0 ? 'Coletiva aguardando resposta' : `${ativas.length} promessa(s) ativa(s)`} />
          </ul>
        </Painel>
        <Painel titulo="Desfalques">{fora.length ? fora.map((j) => <LinhaJogador key={j.id} e={e} j={j} onClick={() => verJogador(j.id)} />) : <Vazio>Todo o elenco está à disposição.</Vazio>}</Painel>
      </div>
    </div>
  );
}
const Atalho = ({ rotulo, valor, onClick }: { rotulo: string; valor: string; onClick: () => void }) => <li><button type="button" className="linha-toque justify-between" onClick={onClick}><span className="text-nevoa">{rotulo}</span><span className="text-right font-medium">{valor}</span></button></li>;

function ProximoJogo() {
  const e = useEstado(), id = e.usuario.clube, j = jogoDoClube(e, id), u = e.ultimaPartida;
  if (e.fase === 'entressafra' || !j) {
    const pos = tabela(e, ligaDoClube(e, id)).indexOf(id) + 1, fim = (e.elencos[id] ?? []).map((x) => e.jogadores[x]!).filter((x) => !x.base && !x.emprestimo && x.contratoAte <= e.temporada);
    return (
      <Painel titulo={`Temporada ${e.temporada} encerrada`}>
        <p className="mb-3">Seu time terminou em <strong>{ordinal(pos)} lugar</strong>. A meta era o {ordinal(e.clubes[id]!.diretoria.meta)}.</p>
        {fim.length > 0 && <div className="mb-3"><p className="mb-1 text-cal">{fim.length} contrato(s) terminam agora. Quem não renovar sai de graça.</p>{fim.map((x) => <LinhaJogador key={x.id} e={e} j={x} />)}</div>}
        <Acao tipo="btn-cal" onClick={() => comEspera('Virando a temporada…', () => { if (despachar({ tipo: 'virarTemporada' })) navegar('painel'); })}>Iniciar temporada {e.temporada + 1}</Acao>
      </Painel>
    );
  }
  const casa = e.identidades[j.casa]!, fora = e.identidades[j.fora]!, pr = problemasEscalacao(e), vivo = e.fase === 'partida';
  const lado = (c: typeof casa) => <button type="button" className="flex min-w-0 flex-1 flex-col items-center gap-2 rounded-lg py-2 hover:bg-alto" onClick={() => verClube(c.id)}><Escudo c={c} tam={64} /><span className="w-full truncate text-center font-semibold">{c.curto}</span><Forma f={e.campanhas[c.id]!.forma} /></button>;
  return (
    <Painel>
      <p className="mb-2 text-center text-nevoa">Rodada {e.rodada} de 38 · {j.emCasa ? 'em casa' : 'fora de casa'}</p>
      <div className="mb-4 flex items-center gap-2">{lado(casa)}<span className="num text-3xl text-nevoa">{vivo && e.partida ? e.partida.placar.join(' × ') : '×'}</span>{lado(fora)}</div>
      {vivo ? <Acao tipo="btn-cal" onClick={() => navegar('partida')}>Voltar à partida</Acao> : <>
        <Acao tipo="btn-cal" motivo={pr.length ? pr.join('. ') : null} onClick={() => comEspera('Preparando o campo…', () => { if (despachar({ tipo: 'iniciarPartida' })) navegar('partida'); })}>Jogar partida</Acao>
        <div className="mt-2 flex gap-2">{pr.length > 0 && <button type="button" className="btn grow" onClick={() => despachar({ tipo: 'escalarAuto' })}>Escalar automaticamente</button>}<button type="button" className="btn grow" onClick={() => navegar('prancheta')}>Ajustar o time</button></div>
      </>}
      {u && !vivo && <button type="button" className="linha-toque mt-3 justify-between border-t border-b-0 border-linha" onClick={() => navegar('relatorios')}><span className="text-nevoa">Último jogo</span><span className="num text-lg">{e.identidades[u.casa]!.sigla} {u.gc} × {u.gf} {e.identidades[u.fora]!.sigla}</span></button>}
      {u && !vivo && e.resultados.length > 0 && <p className="text-sm text-nevoa">Público: {milhar(e.resultados[e.resultados.length - 1]!.jogos.find((x) => x.casa === u.casa)?.publico ?? 0)}</p>}
    </Painel>
  );
}
