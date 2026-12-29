import { useMemo } from 'react';
import { ESTRATEGIAS } from '../../engine/ai/perfis';
import { statusFinanceiro } from '../../engine/economy/financas';
import { divisaoDoClube, jogoDoClube } from '../../engine/competitions/calendario';
import { posicaoDoClube } from '../../engine/competitions/classificacao';
import { elencoDe } from '../../engine/players/externos';
import { PAISES, paisDoClube } from '../../engine/world/paises';
import { useEstado, verClube } from '../hooks/loja';
import { milhar, ordinal } from '../hooks/rotulos';
import { Camisa, Dado, Escudo, Forma, Modal, ROTULO_STATUS } from './base';
import { LinhaJogador } from './jogador';

export function FichaClube({ id }: { id: number }) {
  const e = useEstado(), c = e.identidades[id]!, k = e.clubes[id], elenco = useMemo(() => elencoDe(e, id).filter((j) => !j.base).sort((a, b) => b.ovr - a.ovr), [e, id]);
  const prox = jogoDoClube(e, id);
  return (
    <Modal titulo={c.nome} fechar={() => verClube(null)}>
      <div className="mb-4 flex items-center gap-4"><Escudo c={c} tam={64} /><div className="text-nevoa"><p>{c.cidade}, {PAISES[paisDoClube(id)]!.nome}</p><p>Fundado em {c.fundacao}</p><Forma f={e.campanhas[id]!.forma} /></div><div className="ml-auto flex"><Camisa c={c} tam={52} /><Camisa c={c} alternativa tam={52} /></div></div>
      <dl className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Dado rotulo="Divisão">{divisaoDoClube(e, id)}ª · {ordinal(posicaoDoClube(e, id))}</Dado><Dado rotulo="Reputação">{Math.round(e.reputacao[id]!)}</Dado><Dado rotulo="Força do time">{Math.round(e.forca[id]!)}</Dado>
        {k && <><Dado rotulo="Treinador">{id === e.usuario.clube ? e.usuario.nome : k.treinador.nome}</Dado><Dado rotulo="Formação">{k.tatica.formacao}</Dado><Dado rotulo="Finanças">{ROTULO_STATUS[statusFinanceiro(k.fin)]}</Dado><Dado rotulo="Estádio">{k.estadio.nome}</Dado><Dado rotulo="Capacidade">{milhar(k.estadio.capacidade)}</Dado></>}
        {prox && <Dado rotulo="Próximo jogo">{prox.emCasa ? 'em casa' : 'fora'} · {e.identidades[prox.adversario]!.sigla}</Dado>}
      </dl>
      <p className="mb-4 text-nevoa">{ESTRATEGIAS[c.perfil].rotulo}: {ESTRATEGIAS[c.perfil].descricao.toLowerCase()}.</p>
      <h3 className="mb-1 text-lg">Elenco</h3>
      {elenco.map((j) => <LinhaJogador key={j.id} e={e} j={j} />)}
    </Modal>
  );
}
