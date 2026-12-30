import { useEffect, useState } from 'react';
import { App as AppNativo } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { ArrowLeftRight, Building2, CircleDollarSign, ClipboardList, House, Mail, MessagesSquare, MoreHorizontal, Save, Table2, Users, Wrench, X } from 'lucide-react';
import { divisaoDe } from '../engine/calendario';
import { euros } from '../engine/financas';
import { pais } from '../engine/paises';
import { autosalvar, fecharToast, useLoja } from './loja';
import { Escudo } from './comum';
import { NovoJogo } from './telas/NovoJogo';
import { Inicio } from './telas/Inicio';
import { Elenco } from './telas/Elenco';
import { Prancheta } from './telas/Prancheta';
import { Mercado } from './telas/Mercado';
import { Estadio } from './telas/Estadio';
import { Estrutura } from './telas/Estrutura';
import { Financas } from './telas/Financas';
import { Bastidores } from './telas/Bastidores';
import { Ligas } from './telas/Ligas';
import { Mensagens } from './telas/Mensagens';
import { Saves } from './telas/Saves';
import { TelaPartida } from './telas/Partida';
import { Demitido, Relatorio } from './telas/FimDeTemporada';

const TELAS = {
  inicio: ['Início', House, Inicio], elenco: ['Elenco', Users, Elenco], prancheta: ['Prancheta', ClipboardList, Prancheta], mercado: ['Mercado', ArrowLeftRight, Mercado],
  bastidores: ['Bastidores', MessagesSquare, Bastidores], estadio: ['Estádio', Building2, Estadio], estrutura: ['Estrutura e comissão', Wrench, Estrutura],
  financas: ['Finanças', CircleDollarSign, Financas], ligas: ['Ligas', Table2, Ligas], mensagens: ['Mensagens', Mail, Mensagens], saves: ['Saves', Save, Saves],
} as const;
export type Tela = keyof typeof TELAS;
const FIXAS: Tela[] = ['inicio', 'elenco', 'prancheta', 'mercado'];
const telaAtual = (): Tela => { const h = location.hash.slice(1); return h in TELAS ? (h as Tela) : 'inicio'; };
export const ir = (t: Tela) => { location.hash = t; };

export function App() {
  const jogo = useLoja((l) => l.jogo);
  const toasts = useLoja((l) => l.toasts);
  const [tela, setTela] = useState<Tela>(telaAtual);
  const [mais, setMais] = useState(false);
  useEffect(() => {
    const f = () => { setTela(telaAtual()); setMais(false); scrollTo(0, 0); };
    addEventListener('hashchange', f);
    // Botão voltar do Android: volta de tela; no início, salva e minimiza.
    const nativo = Capacitor.isNativePlatform()
      ? AppNativo.addListener('backButton', () => { if (telaAtual() === 'inicio') void autosalvar().then(() => AppNativo.minimizeApp()); else ir('inicio'); }) : null;
    return () => { removeEventListener('hashchange', f); void nativo?.then((l) => l.remove()); };
  }, []);

  let corpo;
  if (!jogo) corpo = <NovoJogo />;
  else if (jogo.fase === 'partida') corpo = <TelaPartida />;
  else if (jogo.fase === 'fim') corpo = <Relatorio />;
  else if (jogo.fase === 'demitido') corpo = <Demitido />;
  else {
    const c = jogo.clubes[jogo.usuario];
    const [titulo, , Conteudo] = TELAS[tela];
    const alerta: Partial<Record<Tela, number>> = { bastidores: jogo.conversas.length, mensagens: jogo.mensagens.filter((m) => !m.lida).length, mercado: jogo.ofertas.length };
    const item = (t: Tela, lateral: boolean) => {
      const [nome, Icone] = TELAS[t];
      return (
        <button key={t} type="button" onClick={() => ir(t)} aria-current={tela === t ? 'page' : undefined}
          className={`relative flex items-center gap-3 rounded-md text-white ${lateral ? 'min-h-11 w-full px-3 text-left' : 'min-h-14 flex-1 flex-col justify-center gap-0.5! text-[13px]'} ${tela === t ? 'bg-campo-2 font-semibold' : 'hover:bg-campo-2/60'}`}>
          <Icone size={lateral ? 19 : 22} aria-hidden />{nome}
          {!!alerta[t] && <span className={`grid h-5 min-w-5 place-items-center rounded-full bg-cartao px-1 text-[13px] font-semibold text-tinta ${lateral ? 'ml-auto' : 'absolute top-1 left-1/2 ml-2'}`}>{alerta[t]}</span>}
        </button>
      );
    };
    const resto = (Object.keys(TELAS) as Tela[]).filter((t) => !FIXAS.includes(t));
    const totalResto = resto.reduce((n, t) => n + (alerta[t] ?? 0), 0);
    corpo = (
      <div className="lg:grid lg:min-h-dvh lg:grid-cols-[232px_minmax(0,1fr)]">
        <aside className="hidden bg-campo p-3 lg:block"><nav aria-label="Principal" className="sticky top-3 space-y-1">
          <p className="mb-3 px-3 pt-1 font-placar text-2xl leading-6 font-bold text-white">Estádio &amp; Prancheta</p>
          {(Object.keys(TELAS) as Tela[]).map((t) => item(t, true))}
        </nav></aside>
        <div className="min-w-0 pb-24 lg:pb-6">
          <header className="bg-campo px-4 pt-[max(12px,env(safe-area-inset-top))] pb-3 text-white lg:bg-campo-3">
            <div className="mx-auto flex max-w-6xl items-center gap-3">
              <Escudo clube={c} tam={38} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-placar text-xl leading-6 font-bold">{c.nome}</p>
                <p className="truncate text-sm text-white/85">{pais(c.pais).nome} D{divisaoDe(jogo, c.id)} · {jogo.temporada} · rodada {jogo.rodada}</p>
              </div>
              <button type="button" onClick={() => ir('financas')} className="num min-h-11 text-right text-sm leading-5"><span className="text-white/85">Saldo</span><br /><b className="text-base">{euros(c.fin.saldo)}</b></button>
            </div>
          </header>
          <main className="mx-auto max-w-6xl p-3 sm:p-4">
            {tela !== 'inicio' && <h1 className="mt-1 mb-3">{titulo}</h1>}
            <Conteudo />
          </main>
        </div>
        {mais && <div className="fixed inset-0 z-20 bg-black/50 lg:hidden" onClick={() => setMais(false)}>
          <nav aria-label="Mais telas" className="absolute inset-x-0 bottom-0 grid grid-cols-1 gap-1 rounded-t-xl bg-campo p-3 pb-[calc(76px+env(safe-area-inset-bottom))]">{resto.map((t) => item(t, true))}</nav>
        </div>}
        <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-30 flex gap-1 bg-campo px-1 pt-1 pb-[max(4px,env(safe-area-inset-bottom))] lg:hidden">
          {FIXAS.map((t) => item(t, false))}
          <button type="button" aria-expanded={mais} onClick={() => setMais(!mais)}
            className={`relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-md text-[13px] text-white ${mais || !FIXAS.includes(tela) ? 'bg-campo-2 font-semibold' : ''}`}>
            <MoreHorizontal size={22} aria-hidden />Mais
            {totalResto > 0 && <span className="absolute top-1 left-1/2 ml-2 grid h-5 min-w-5 place-items-center rounded-full bg-cartao px-1 font-semibold text-tinta">{totalResto}</span>}
          </button>
        </nav>
      </div>
    );
  }
  return (
    <>
      {corpo}
      <div aria-live="polite" popover="manual" ref={(e) => { if (e && toasts.length) { try { e.hidePopover(); e.showPopover(); } catch { /* sem suporte: segue como elemento fixo */ } } }}
        className={`fixed inset-x-3 top-[max(12px,env(safe-area-inset-top))] bottom-auto z-50 mx-auto w-auto max-w-md space-y-2 bg-transparent p-0 ${toasts.length ? 'block' : 'hidden'}`}>
        {toasts.map((t) => (
          <div key={t.id} role={t.tipo === 'erro' ? 'alert' : 'status'} className={`flex items-center gap-2 rounded-lg py-1 pl-4 shadow-lg ${t.tipo === 'erro' ? 'bg-perigo text-white' : t.tipo === 'ok' ? 'bg-bom text-white' : 'bg-tinta text-white'}`}>
            <span className="flex-1 py-2 text-[15px]">{t.texto}</span>
            <button type="button" aria-label="Fechar aviso" onClick={() => fecharToast(t.id)} className="grid size-11 place-items-center"><X size={18} /></button>
          </div>
        ))}
      </div>
    </>
  );
}
