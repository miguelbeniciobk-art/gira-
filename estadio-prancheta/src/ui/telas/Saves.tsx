import { useEffect, useState } from 'react';
import { apagar, exportarArquivo, ler, listar, salvar, SLOTS_SAVE, type ResumoSave, type SlotSave } from '../../persistencia/saves';
import { importar } from '../../engine/save';
import { abrirJogo, autosalvar, avisar, useJogo } from '../loja';
import { ir } from '../App';
import { Botao, Modal, Painel } from '../comum';

export function Saves() {
  const s = useJogo();
  const [lista, setLista] = useState<ResumoSave[]>([]);
  const [conf, setConf] = useState<{ texto: string; botao: string; f: () => Promise<void> } | null>(null);
  const recarregar = () => listar().then(setLista, () => avisar('erro', 'Este aparelho não permite saves locais. Use exportar.'));
  useEffect(() => { void recarregar(); }, []);
  const tentar = (f: () => Promise<void>) => async () => { setConf(null); try { await f(); await recarregar(); } catch (e) { avisar('erro', (e as Error).message || 'A operação falhou.'); } };
  const gravar = (slot: SlotSave) => tentar(async () => { await salvar(slot, s); avisar('ok', 'Jogo salvo.'); });
  return (
    <div className="space-y-3">
      <Painel titulo="Neste aparelho"><ul>{SLOTS_SAVE.map((slot) => {
        const r = lista.find((x) => x.slot === slot);
        const nome = slot === 'auto' ? 'Automático' : `Espaço ${slot}`;
        return <li key={slot} className="flex flex-wrap items-center justify-between gap-2 border-t border-linha py-3 text-[15px] first:border-0"><span className="min-w-0 flex-1 basis-48"><b>{nome}</b><br />{r ? `${r.clube}, ${r.temporada}, rod. ${r.rodada} · ${new Date(r.salvoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : <span className="text-fosco">Vazio</span>}</span>
          <span className="flex gap-2">{slot !== 'auto' && <Botao tom="principal" onClick={r ? () => setConf({ texto: `Substituir o save de ${r.clube} no ${nome.toLowerCase()}?`, botao: 'Substituir', f: gravar(slot) }) : gravar(slot)}>Salvar</Botao>}
            {r && <Botao onClick={() => setConf({ texto: 'Carregar este save? O jogo atual fica apenas no último ponto salvo.', botao: 'Carregar', f: tentar(async () => { abrirJogo(await ler(slot)); ir('inicio'); }) })}>Carregar</Botao>}
            {r && slot !== 'auto' && <Botao tom="perigo" onClick={() => setConf({ texto: `Apagar o ${nome.toLowerCase()}? Não dá para desfazer.`, botao: 'Apagar', f: tentar(() => apagar(slot)) })}>Apagar</Botao>}</span></li>;
      })}</ul></Painel>
      <Painel titulo="Arquivo JSON"><div className="flex flex-wrap gap-2"><Botao tom="principal" onClick={() => exportarArquivo(s).catch((e: Error) => { if (!/cancel/i.test(e.message)) avisar('erro', 'Não foi possível exportar.'); })}>Exportar</Botao>
        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-md border border-[#98a59d] px-4 text-[15px] font-semibold focus-within:outline-3">Importar<input type="file" accept=".json,application/json" className="sr-only" onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try { const novo = importar(await f.text()); setConf({ texto: `Abrir o save de ${novo.clubes[novo.usuario].nome}, ${novo.temporada}? Ele substitui o save automático.`, botao: 'Abrir', f: async () => { setConf(null); abrirJogo(novo); ir('inicio'); } }); } catch (x) { avisar('erro', (x as Error).message); }
        }} /></label></div><p className="mt-3 text-sm text-fosco">Seed deste mundo: {s.seed}</p></Painel>
      <Botao tom="perigo" onClick={() => setConf({ texto: 'Voltar à tela inicial? O jogo atual fica no save automático.', botao: 'Sair', f: async () => { await autosalvar(); abrirJogo(null); } })}>Sair para a tela inicial</Botao>
      {conf && <Modal titulo="Confirmar" fechar={() => setConf(null)}><p className="mb-4">{conf.texto}</p><div className="flex gap-2"><Botao cheio onClick={() => setConf(null)}>Cancelar</Botao><Botao cheio tom="principal" onClick={() => void conf.f()}>{conf.botao}</Botao></div></Modal>}
    </div>
  );
}
