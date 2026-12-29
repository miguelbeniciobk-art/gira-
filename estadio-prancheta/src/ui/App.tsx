import { Component, useState, type ReactNode } from 'react';
import { exportarTexto } from '../persistencia/armazem';
import { posicaoDoClube } from '../engine/competitions/classificacao';
import { divisaoDoClube } from '../engine/competitions/calendario';
import { dinheiro } from '../engine/core/util';
import { despachar, lerLoja, navegar, sairAoMenu, useEstado, useLoja, verClube, type Tela } from './hooks/loja';
import { entregarArquivo } from './hooks/nativo';
import { ordinal } from './hooks/rotulos';
import { Escudo, Modal, Painel, Toasts } from './components/base';
import { FichaClube } from './components/clube';
import { FichaJogador } from './components/jogador';
import { Menu } from './screens/Menu';
import { TelaPainel } from './screens/Painel';
import { TelaElenco } from './screens/Elenco';
import { TelaPrancheta } from './screens/Prancheta';
import { TelaPartida } from './screens/Partida';
import { TelaComissao, TelaEstadio, TelaInstalacoes } from './screens/Clube';
import { TelaFinancas } from './screens/Financas';
import { TelaMercado } from './screens/Mercado';
import { TelaBastidores } from './screens/Bastidores';
import { TelaLigas } from './screens/Ligas';
import { TelaMensagens } from './screens/Mensagens';
import { TelaRelatorios } from './screens/Relatorios';
import { Salvamentos } from './screens/Salvamentos';

const ICONE: Record<Tela, string> = {
  painel: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', elenco: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-4 3-6 6-6s6 2 6 6M16 11a2.500 2.500 0 1 0 0-5M17 14c3 0 5 2 5 5', prancheta: 'M4 4h16v16H4zM8 8l3 3M11 8l-3 3M13 16c3 0 4-2 4-5M15 12l2-2 2 2', partida: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM10 8l6 4-6 4z',
  mercado: 'M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4', estadio: 'M3 9c0-3 18-3 18 0v7c0 3-18 3-18 0zM3 9c0 3 18 3 18 0M9 18v-4h6v4', instalacoes: 'M4 20V9l6 4V9l6 4V4h4v16z', comissao: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-5 4-7 8-7s8 2 8 7M12 14v4', financas: 'M4 20V10M10 20V4M16 20v-8M22 20H2', bastidores: 'M4 5h16v10H10l-5 4v-4H4z', ligas: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 4 3 4M17 6h3c0 3-1 4-3 4M12 14v4M8 20h8', mensagens: 'M3 6h18v12H3zM3 7l9 7 9-7', relatorios: 'M6 3h9l4 4v14H6zM9 12h7M9 16h7M9 8h3', salvamentos: 'M4 4h13l3 3v13H4zM8 4v5h7V4M8 20v-6h8v6',
};
const NOME: Record<Tela, string> = { painel: 'Painel', elenco: 'Elenco', prancheta: 'Prancheta', partida: 'Partida', mercado: 'Mercado', estadio: 'Estádio', instalacoes: 'Instalações', comissao: 'Comissão', financas: 'Finanças', bastidores: 'Bastidores', ligas: 'Ligas', mensagens: 'Mensagens', relatorios: 'Relatórios', salvamentos: 'Salvamentos' };
const TELA: Record<Tela, () => ReactNode> = { painel: TelaPainel, elenco: TelaElenco, prancheta: TelaPrancheta, partida: TelaPartida, mercado: TelaMercado, estadio: TelaEstadio, instalacoes: TelaInstalacoes, comissao: TelaComissao, financas: TelaFinancas, bastidores: TelaBastidores, ligas: TelaLigas, mensagens: TelaMensagens, relatorios: TelaRelatorios, salvamentos: Salvamentos };
const TODAS = Object.keys(NOME) as Tela[], BARRA: Tela[] = ['painel', 'elenco', 'prancheta', 'mercado'];
const Icone = ({ t }: { t: Tela | 'mais' }) => <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={t === 'mais' ? 'M5 7h14M5 12h14M5 17h14' : ICONE[t]} /></svg>;

export function App() {
  const tem = useLoja((l) => !!l.estado), ocupado = useLoja((l) => l.ocupado);
  return <>{tem ? <Jogo /> : <Menu />}<Toasts />{ocupado && <div role="status" className="fixed inset-0 z-[60] grid place-items-center bg-noite/80"><p className="num text-2xl">{ocupado}</p></div>}</>;
}
function Jogo() {
  const e = useEstado(), tela = useLoja((l) => l.tela), jogador = useLoja((l) => l.jogador), clube = useLoja((l) => l.clube), [mais, setMais] = useState(false);
  const id = e.identidades[e.usuario.clube]!, novas = e.mensagens.filter((m) => !m.lida).length, propostas = e.propostas.length;
  const selo = (t: Tela): number => (t === 'mensagens' ? novas : t === 'mercado' ? propostas : t === 'bastidores' && e.coletiva && e.coletiva.escolhida < 0 ? 1 : 0);
  if (e.fase === 'demitido') return <><Demitido />{clube !== null && <FichaClube id={clube} />}</>;
  const Atual = TELA[tela], restantes = TODAS.filter((t) => !BARRA.includes(t));
  const Selo = ({ n }: { n: number }) => (n ? <span className="num grid h-5 min-w-5 place-items-center rounded-full bg-cal px-1 text-xs text-noite"><span aria-hidden>{n}</span><span className="sr-only">{n} pendente(s)</span></span> : null);
  return (
    <div className="lg:grid lg:grid-cols-[216px_minmax(0,1fr)]">
      <nav aria-label="Telas" className="sticky top-0 hidden h-dvh overflow-y-auto border-r border-linha bg-painel p-2 lg:block">{TODAS.map((t) => <button key={t} type="button" aria-current={t === tela ? 'page' : undefined} onClick={() => navegar(t)} className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left font-medium ${t === tela ? 'bg-cal text-[#1a1606]' : 'text-nevoa hover:bg-alto hover:text-giz'}`}><Icone t={t} /><span className="grow">{NOME[t]}</span>{t !== tela && <Selo n={selo(t)} />}</button>)}</nav>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-linha bg-painel pt-[var(--topo)]">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-3 py-1.5"><button type="button" className="flex min-h-11 min-w-0 grow items-center gap-3 text-left" onClick={() => verClube(id.id)}><Escudo c={id} tam={34} /><span className="min-w-0"><span className="block truncate leading-tight font-semibold">{id.curto}</span><span className="block truncate text-sm text-nevoa">{e.temporada} · {e.rodada > 38 ? 'entressafra' : `rodada ${e.rodada}`} · {ordinal(posicaoDoClube(e, id.id))} na {divisaoDoClube(e, id.id)}ª</span></span></button><span className={`num shrink-0 text-lg ${e.clubes[id.id]!.fin.saldo < 0 ? 'text-perigo' : ''}`}><span className="sr-only">Saldo: </span>{dinheiro(e.clubes[id.id]!.fin.saldo)}</span></div>
        </header>
        <main className="mx-auto max-w-6xl px-3 pt-3 pb-[calc(88px+var(--pe))] lg:pb-8"><h1 className="mb-2 px-1 text-3xl">{NOME[tela]}</h1><Barreira key={tela}><Atual /></Barreira></main>
      </div>
      <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-linha bg-painel pb-[var(--pe)] lg:hidden">
        {[...BARRA, 'mais' as const].map((t) => { const on = t === 'mais' ? !BARRA.includes(tela) : t === tela, n = t === 'mais' ? restantes.reduce((s, x) => s + selo(x), 0) : selo(t); return <button key={t} type="button" aria-current={on && t !== 'mais' ? 'page' : undefined} aria-haspopup={t === 'mais' ? 'dialog' : undefined} onClick={() => (t === 'mais' ? setMais(true) : navegar(t))} className={`relative flex min-h-[60px] flex-col items-center justify-center gap-0.5 text-[13px] font-medium ${on ? 'text-cal' : 'text-nevoa'}`}><Icone t={t} />{t === 'mais' ? 'Mais' : NOME[t]}<span className="absolute top-1 left-1/2 ml-2"><Selo n={n} /></span></button>; })}
      </nav>
      {mais && <Modal titulo="Todas as telas" fechar={() => setMais(false)}><div className="grid grid-cols-2 gap-2">{restantes.map((t) => <button key={t} type="button" aria-current={t === tela ? 'page' : undefined} className={`btn justify-start px-3 ${t === tela ? 'border-cal text-cal' : ''}`} onClick={() => { setMais(false); navegar(t); }}><Icone t={t} /><span className="grow text-left">{NOME[t]}</span><Selo n={selo(t)} /></button>)}</div></Modal>}
      {clube !== null && <FichaClube key={`c${clube}`} id={clube} />}
      {jogador && <FichaJogador key={jogador} id={jogador} />}
    </div>
  );
}
function Demitido() {
  const e = useEstado(), m = e.mensagens.filter((x) => x.tipo === 'demissao').at(-1);
  return (
    <main className="mx-auto max-w-xl space-y-3 px-3 py-[calc(1.5rem+var(--topo))]">
      <h1 className="text-4xl">Você foi demitido</h1><p className="text-nevoa">{m?.texto ?? 'A diretoria perdeu a confiança no seu trabalho.'}</p>
      <Painel titulo="Propostas de trabalho">{e.usuario.ofertas.map((c) => { const k = e.identidades[c]!; return <div key={c} className="flex items-center gap-3 border-b border-linha py-3 last:border-0"><Escudo c={k} tam={40} /><button type="button" className="min-h-11 min-w-0 grow text-left" onClick={() => verClube(c)}><span className="block truncate font-medium">{k.curto}</span><span className="text-sm text-nevoa">{divisaoDoClube(e, c)}ª divisão · {ordinal(posicaoDoClube(e, c))} · força {Math.round(e.forca[c]!)}</span></button><button type="button" className="btn btn-cal" onClick={() => { if (despachar({ tipo: 'assumirClube', clube: c })) navegar('painel'); }}>Assumir</button></div>; })}</Painel>
      <button type="button" className="btn w-full" onClick={sairAoMenu}>Voltar ao menu principal</button>
    </main>
  );
}
/** Uma falha de tela não derruba o jogo: o estado continua na loja e pode ser exportado. */
class Barreira extends Component<{ children: ReactNode }, { erro: string | null }> {
  override state = { erro: null as string | null };
  static getDerivedStateFromError(x: unknown) { return { erro: x instanceof Error ? x.message : 'Erro inesperado' }; }
  override render() {
    if (!this.state.erro) return this.props.children;
    return <Painel titulo="Esta tela falhou"><p className="mb-3">Seu jogo continua intacto. Tente outra tela ou exporte o save.</p><p className="mb-3 text-sm text-nevoa">{this.state.erro}</p><div className="flex gap-2"><button type="button" className="btn btn-cal grow" onClick={() => { this.setState({ erro: null }); navegar('painel'); }}>Ir para o Painel</button><button type="button" className="btn grow" onClick={() => { const e = lerLoja().estado; if (e) void entregarArquivo('estadio-prancheta-recuperado.json', exportarTexto(e, Date.now())); }}>Exportar save</button></div></Painel>;
  }
}
