import { limiteDemissao, membrosDe, NOME_GRUPO, rodadasAte } from '../../engine/bastidores';
import { posicaoDe } from '../../engine/calendario';
import { GRUPOS } from '../../engine/tipos';
import { enviar, useJogo } from '../loja';
import { Botao, dataDe, Medidor, Painel, Vazio } from '../comum';

export function Bastidores() {
  const s = useJogo();
  const c = s.clubes[s.usuario];
  const passadas = s.promessas.filter((p) => p.status !== 'ativa').slice(-6).reverse();
  const ativas = s.promessas.filter((p) => p.status === 'ativa');
  return (
    <div className="grid items-start gap-3 lg:grid-cols-2">
      <div className="space-y-3">
        {!s.conversas.length && <Painel titulo="Conversas"><Vazio>Ninguém espera resposta agora. A imprensa volta a cada 3 rodadas.</Vazio></Painel>}
        {s.conversas.map((v) => <Painel key={v.id} titulo={v.quem}>
          <blockquote className="mb-3 text-lg">“{v.pergunta}”</blockquote>
          <div className="space-y-2">{v.opcoes.map((o, i) => <button key={i} type="button" onClick={() => enviar({ t: 'responder', id: v.id, opcao: i })} className="block min-h-12 w-full rounded-md border border-[#98a59d] px-4 py-2.5 text-left hover:bg-papel">{o.texto}{o.efeitos.promessa && <span className="block text-sm font-semibold text-perigo">Vira promessa com prazo de {o.efeitos.promessa.rodadas} rodadas</span>}</button>)}</div>
          <p className="mt-2 text-sm text-fosco">Responda até {dataDe(v.expira)}.</p>
        </Painel>)}
        <Painel titulo="Promessas">
          {!s.promessas.length && <Vazio>Você ainda não prometeu nada.</Vazio>}
          <ul className="space-y-3">{ativas.map((p) => <li key={p.id}>{p.tipo === 'posicao'
            ? <p className="text-[15px]">{p.texto}: hoje em <b>{posicaoDe(s, c.id)}º</b></p> : <Medidor rotulo={p.texto} valor={p.progresso} max={p.alvo} ruim={0} texto={`${p.progresso}/${p.alvo}`} />}<p className="text-sm text-fosco">Cobrança em {rodadasAte(s, p)} rodadas</p></li>)}</ul>
          {passadas.length > 0 && <ul className="mt-3 border-t border-linha pt-2 text-[15px]">{passadas.map((p) => <li key={p.id} className="py-1"><b className={p.status === 'cumprida' ? 'text-bom' : 'text-perigo'}>{p.status === 'cumprida' ? 'Cumprida' : 'Quebrada'}</b>: {p.texto}</li>)}</ul>}
        </Painel>
      </div>
      <div className="space-y-3">
        <Painel titulo="Diretoria"><div className="space-y-3">
          <Medidor rotulo="Confiança" valor={c.dir.confianca} ruim={limiteDemissao(c.dir.paciencia) + 12} />
          <Medidor rotulo="Paciência" valor={c.dir.paciencia} max={20} texto={`${c.dir.paciencia}/20`} /><Medidor rotulo="Ambição" valor={c.dir.ambicao} max={20} ruim={0} texto={`${c.dir.ambicao}/20`} />
          <p className="text-[15px]">Meta: terminar em {c.dir.meta}º ou melhor. Com confiança de {Math.round(limiteDemissao(c.dir.paciencia))} ou menos, você é demitido.</p>
          <Botao cheio onClick={() => enviar({ t: 'pedirVerba' })}>Pedir verba extra, prometendo o {Math.max(1, c.dir.meta - 2)}º lugar</Botao>
        </div></Painel>
        <Painel titulo="Vestiário"><ul className="space-y-3">{GRUPOS.map((g) => { const m = membrosDe(s, g); return <li key={g}><Medidor rotulo={`${NOME_GRUPO[g]} (${m.length})`} valor={s.grupos[g]} /><p className="mt-1 text-sm text-fosco">{m.slice(0, 5).map((j) => j.nome.split(' ').at(-1)).join(', ')}{m.length > 5 && '…'}</p></li>; })}</ul></Painel>
      </div>
    </div>
  );
}
