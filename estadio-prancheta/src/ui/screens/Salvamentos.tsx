import { useCallback, useEffect, useRef, useState } from 'react';
import { exportarTexto, type InfoSlot, type Slot } from '../../persistencia/armazem';
import { abrir } from '../../persistencia/schema';
import { abrirEstado, armazem, carregar, lerLoja, sairAoMenu, salvar, toast, useLoja } from '../hooks/loja';
import { entregarArquivo } from '../hooks/nativo';
import { Confirmar, Painel } from '../components/base';
import { Configuracoes } from './Menu';

const nomeSlot = (s: Slot): string => (s === 'auto' ? 'Automático' : `Espaço ${s.slice(4)}`);
type Pedido = { acao: 'salvar' | 'apagar' | 'carregar'; slot: Slot };
export function ListaSaves({ podeSalvar }: { podeSalvar?: boolean }) {
  const [l, setL] = useState<InfoSlot[] | null>(null), [ped, setPed] = useState<Pedido | null>(null), arq = useRef<HTMLInputElement>(null);
  const recarregar = useCallback((): void => { void armazem.listar().then(setL).catch(() => setL([])); }, []);
  useEffect(recarregar, [recarregar]);
  const gravar = (s: Slot): void => { void salvar(s).then(recarregar); };
  const importar = async (f: File | undefined): Promise<void> => {
    if (!f) return;
    try { const e = abrir(await f.text()); abrirEstado(e); toast('sucesso', 'Save importado. Use um espaço para guardá-lo.'); } catch (x) { toast('erro', `Importação recusada: ${x instanceof Error ? x.message : 'arquivo inválido'}. Nada foi alterado.`); }
  };
  return (
    <div>
      {!l ? <p className="text-nevoa">Lendo saves…</p> : l.map((s) => (
        <div key={s.slot} className="flex flex-wrap items-center gap-2 border-b border-linha py-3 last:border-0">
          <div className="min-w-0 grow basis-40"><p className="font-medium">{nomeSlot(s.slot)}</p><p className="text-sm text-nevoa">{s.resumo ? `${s.resumo.clube} · ${s.resumo.temporada}, rodada ${Math.min(38, s.resumo.rodada)}${s.resumo.fase === 'partida' ? ' (em jogo)' : ''} · ${new Date(s.salvoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : 'Vazio'}</p></div>
          {podeSalvar && s.slot !== 'auto' && <button type="button" className="btn" onClick={() => (s.resumo ? setPed({ acao: 'salvar', slot: s.slot }) : gravar(s.slot))}>Salvar</button>}
          {s.resumo && <button type="button" className="btn" onClick={() => (podeSalvar ? setPed({ acao: 'carregar', slot: s.slot }) : void carregar(s.slot))}>Carregar</button>}
          {s.resumo && <button type="button" className="btn btn-perigo" aria-label={`Apagar ${nomeSlot(s.slot)}`} onClick={() => setPed({ acao: 'apagar', slot: s.slot })}>Apagar</button>}
        </div>
      ))}
      <input ref={arq} type="file" accept=".json,application/json" className="sr-only" tabIndex={-1} aria-label="Arquivo de save" onChange={(ev) => { void importar(ev.target.files?.[0]); ev.target.value = ''; }} />
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn grow" onClick={() => arq.current?.click()}>Importar arquivo</button>
        {podeSalvar && <button type="button" className="btn grow" onClick={() => { const e = lerLoja().estado!; void entregarArquivo(`estadio-prancheta-${e.identidades[e.usuario.clube]!.sigla}-${e.temporada}-r${Math.min(38, e.rodada)}.json`, exportarTexto(e, Date.now())).catch((x: unknown) => { if (!/cancel/i.test(String(x))) toast('erro', 'Não foi possível exportar o arquivo'); }); }}>Exportar arquivo</button>}
      </div>
      {ped && <Confirmar titulo={ped.acao === 'salvar' ? 'Substituir save' : ped.acao === 'apagar' ? 'Apagar save' : 'Carregar save'} perigo={ped.acao === 'apagar'} rotulo={ped.acao === 'salvar' ? 'Substituir' : ped.acao === 'apagar' ? 'Apagar' : 'Carregar'}
        texto={ped.acao === 'salvar' ? `O jogo guardado em ${nomeSlot(ped.slot)} será substituído pelo atual.` : ped.acao === 'apagar' ? `O jogo em ${nomeSlot(ped.slot)} será apagado de vez, com a cópia de segurança.` : 'O que não foi salvo no jogo atual será perdido.'}
        sim={() => { if (ped.acao === 'salvar') gravar(ped.slot); else if (ped.acao === 'carregar') void carregar(ped.slot); else void armazem.apagar(ped.slot).then(recarregar).catch(() => toast('erro', 'Não foi possível apagar')); }} fechar={() => setPed(null)} />}
    </div>
  );
}
export function Salvamentos() {
  const sem = useLoja((l) => l.semDisco), [sair, setSair] = useState(false);
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Painel titulo="Jogos salvos">{sem && <p className="mb-3 rounded-lg border border-perigo px-3 py-2">O armazenamento falhou neste aparelho. Exporte o arquivo antes de fechar o jogo.</p>}<p className="mb-2 text-nevoa">O jogo salva sozinho ao fim de cada rodada e quando você sai do app, mesmo no meio da partida.</p><ListaSaves podeSalvar /></Painel>
      <Painel titulo="Configurações"><Configuracoes /><button type="button" className="btn mt-4 w-full" onClick={() => setSair(true)}>Voltar ao menu principal</button></Painel>
      {sair && <Confirmar titulo="Voltar ao menu" texto="O jogo atual será guardado no save automático antes de sair." rotulo="Salvar e sair" sim={() => { void salvar('auto', true).then(sairAoMenu); }} fechar={() => setSair(false)} />}
    </div>
  );
}
