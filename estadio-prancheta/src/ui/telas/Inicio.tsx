import { classificacao, janelaAberta, jogoDoClube, ligaDe, posicaoDe } from '../../engine/calendario';
import { overall } from '../../engine/jogador';
import { impedimento } from '../../engine/escalacao';
import { rivalDaRodada } from '../../engine/comandos';
import { limiteDemissao, rodadasAte } from '../../engine/bastidores';
import { nomeDaLiga, tierDe } from '../../engine/paises';
import { enviar, useJogo } from '../loja';
import { ir } from '../App';
import { Botao, dataDe, Escudo, Forma, Medidor, Painel, Vazio } from '../comum';
import { LinhasTabela } from './Ligas';

export function Inicio() {
  const s = useJogo();
  const c = s.clubes[s.usuario];
  const [casa, fora] = jogoDoClube(s, s.usuario, s.rodada);
  const rival = s.clubes[rivalDaRodada(s)];
  const liga = ligaDe(s, c.id);
  const pos = posicaoDe(s, c.id);
  const ordem = classificacao(s, liga);
  const ini = Math.max(0, Math.min(15, pos - 3));
  const fora11 = s.plano.titulares.filter((id) => !id || impedimento(s, s.jogadores[id], c.id, rival.id)).length;
  const ativas = s.promessas.filter((p) => p.status === 'ativa');
  const media = Math.round(s.plano.titulares.filter(Boolean).reduce((t, id) => t + overall(s.jogadores[id]), 0) / 11);
  const Lado = ({ id }: { id: string }) => (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-2 text-center"><Escudo clube={s.clubes[id]} tam={62} /><b className="font-placar text-xl leading-6">{s.clubes[id].nome}</b><span className="text-sm text-white/85">{s.clubes[id].tab.j ? `${posicaoDe(s, id)}º lugar` : tierDe(s.clubes[id].rep)}</span></div>
  );
  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section className="rounded-lg bg-campo-2 p-4 text-white lg:row-span-1">
        <p className="text-center text-[15px]">Rodada {s.rodada} de 38 · {casa === s.usuario ? 'em casa' : 'fora de casa'}</p>
        <div className="my-4 flex items-center gap-2"><Lado id={casa} /><span className="font-placar text-3xl font-bold" aria-label="contra">×</span><Lado id={fora} /></div>
        {fora11 > 0 && <p className="mb-3 rounded-md bg-cartao px-3 py-2 text-[15px] text-tinta">{fora11 === 1 ? 'Um titular não pode' : `${fora11} titulares não podem`} jogar. O auxiliar vai substituir automaticamente se você não mexer.</p>}
        <div className="grid grid-cols-2 gap-2"><Botao onClick={() => ir('prancheta')}>Ajustar time</Botao><Botao tom="destaque" onClick={() => enviar({ t: 'iniciarPartida' })}>Ir para o jogo</Botao></div>
      </section>
      <Painel titulo="Situação">
        <div className="space-y-3">
          <Medidor rotulo="Confiança da diretoria" valor={c.dir.confianca} ruim={limiteDemissao(c.dir.paciencia) + 12} />
          <Medidor rotulo="Moral do elenco" valor={c.moral} />
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-[15px]">
            <div><dt className="text-fosco">Posição / meta</dt><dd className="font-semibold">{c.tab.j ? `${pos}º` : '—'} / {c.dir.meta}º</dd></div>
            <div><dt className="text-fosco">Força do time titular</dt><dd className="font-semibold">{media}</dd></div>
            <div><dt className="text-fosco">Últimos jogos</dt><dd><Forma f={c.forma} /></dd></div>
            <div><dt className="text-fosco">Janela</dt><dd className="font-semibold">{janelaAberta(s.rodada) ? `Aberta até a rod. ${s.rodada <= 6 ? 6 : 23}` : s.rodada < 19 ? 'Abre na rod. 19' : 'Fechada'}</dd></div>
          </dl>
        </div>
      </Painel>
      <Painel titulo={nomeDaLiga(liga)} acao={<Botao onClick={() => ir('ligas')}>Tabela completa</Botao>}><LinhasTabela s={s} ids={ordem.slice(ini, ini + 5)} inicio={ini} /></Painel>
      <div className="space-y-3">
        <Painel titulo="Pendências">
          {!s.conversas.length && !s.ofertas.length && !ativas.length && <Vazio>Nada pendente. Aproveite para revisar o elenco.</Vazio>}
          <ul className="space-y-2 text-[15px]">
            {s.conversas.map((v) => <li key={v.id} className="flex items-center justify-between gap-2"><span>{v.quem} espera resposta</span><Botao onClick={() => ir('bastidores')}>Responder</Botao></li>)}
            {s.ofertas.length > 0 && <li className="flex items-center justify-between gap-2"><span>{s.ofertas.length} oferta{s.ofertas.length > 1 ? 's' : ''} por seus jogadores</span><Botao onClick={() => ir('mercado')}>Ver</Botao></li>}
            {ativas.map((p) => <li key={p.id}>{p.texto} <span className="text-fosco">({p.tipo === 'posicao' ? `hoje ${pos}º` : `${p.progresso}/${p.alvo}`}, faltam {rodadasAte(s, p)} rodadas)</span></li>)}
          </ul>
        </Painel>
        <Painel titulo="Últimas mensagens" acao={<Botao onClick={() => ir('mensagens')}>Todas</Botao>}>
          {!s.mensagens.length && <Vazio>As novidades do clube aparecem aqui.</Vazio>}
          <ul className="space-y-2">{s.mensagens.slice(0, 3).map((m) => <li key={m.id} className="text-[15px]"><b>{m.titulo}</b> <span className="text-fosco">{dataDe(m.quando)}</span></li>)}</ul>
        </Painel>
      </div>
    </div>
  );
}
