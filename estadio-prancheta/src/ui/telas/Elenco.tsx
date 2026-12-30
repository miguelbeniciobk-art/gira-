import { useState } from 'react';
import { notaMedia, overall } from '../../engine/jogador';
import { emprestimoDe, ELENCO_MAX, ELENCO_MIN } from '../../engine/mercado';
import { euros, folhaMensal } from '../../engine/financas';
import { FOCOS, POSICOES, type FocoTreino, type Jogador } from '../../engine/tipos';
import { enviar, useJogo } from '../loja';
import { Forca, nota1, Opcoes, Painel, Pos } from '../comum';
import { FichaJogador } from './FichaJogador';

const NOME_FOCO: Record<FocoTreino, string> = { equilibrado: 'Equilibrado', fisico: 'Físico', tecnico: 'Técnico', tatico: 'Tático', descanso: 'Descanso' };
const ORDENS = { pos: 'Posição', forca: 'Força', idade: 'Idade', contrato: 'Contrato' } as const;

export function Elenco() {
  const s = useJogo();
  const [aberto, setAberto] = useState('');
  const [ordem, setOrdem] = useState<keyof typeof ORDENS>('pos');
  const c = s.clubes[s.usuario];
  const cmp: Record<keyof typeof ORDENS, (a: Jogador, b: Jogador) => number> = {
    pos: (a, b) => POSICOES.indexOf(a.pos) - POSICOES.indexOf(b.pos) || overall(b) - overall(a), forca: (a, b) => overall(b) - overall(a), idade: (a, b) => a.idade - b.idade, contrato: (a, b) => a.contratoAte - b.contratoAte,
  };
  const js = c.elenco.map((id) => s.jogadores[id]).sort(cmp[ordem]);
  const status = (j: Jogador) => {
    if (j.lesao) return <span className="text-perigo">Lesão: {j.lesao} rod.</span>;
    if (j.suspensao) return <span className="text-perigo">Suspenso</span>;
    if (emprestimoDe(s, j.id)) return <span>Emprestado</span>;
    if (j.listado !== 'nao') return <span>{j.listado === 'venda' ? 'À venda' : 'Para empréstimo'}</span>;
    if (j.contratoAte === s.temporada) return <span className="text-perigo">Contrato acaba</span>;
    return null;
  };
  const cedidos = s.emprestimos.filter((e) => e.dono === c.id);
  return (
    <div className="space-y-3">
      <Painel>
        <p className="mb-3 text-[15px]">{js.length} jogadores (mínimo {ELENCO_MIN}, máximo {ELENCO_MAX}) · folha de {euros(folhaMensal(s, c))} por mês</p>
        <div className="grid gap-3 lg:grid-cols-2">
          <Opcoes rotulo="Foco do treino" valor={s.plano.treino} ops={FOCOS.map((f) => [f, NOME_FOCO[f]] as const)} mudar={(foco) => enviar({ t: 'treino', foco })} />
          <Opcoes rotulo="Ordenar por" valor={ordem} ops={Object.entries(ORDENS) as [keyof typeof ORDENS, string][]} mudar={setOrdem} />
        </div>
      </Painel>
      <Painel>
        <table className="text-[15px]">
          <thead><tr><th>Pos</th><th>Jogador</th><th className="hidden sm:table-cell">Idade</th><th className="hidden sm:table-cell">J / G / A</th><th className="hidden sm:table-cell">Nota</th><th className="hidden md:table-cell">Salário</th><th>Cond.</th><th className="text-right!">Força</th></tr></thead>
          <tbody>{js.map((j) => (
            <tr key={j.id}>
              <td><Pos p={j.pos} /></td>
              <td><button type="button" onClick={() => setAberto(j.id)} className="min-h-11 text-left"><b className="font-semibold underline decoration-linha underline-offset-4">{j.nome}</b><span className="block text-sm text-fosco"><span className="sm:hidden">{j.idade} anos </span>{status(j)}</span></button></td>
              <td className="hidden sm:table-cell">{j.idade}</td><td className="hidden sm:table-cell">{j.est.jogos} / {j.est.gols} / {j.est.assist}</td><td className="hidden sm:table-cell">{j.est.jogos ? nota1(notaMedia(j)) : '—'}</td>
              <td className="hidden md:table-cell">{euros(j.salario)}</td><td className={j.condicao < 75 ? 'text-perigo' : ''}>{j.condicao}%</td><td className="text-right"><Forca j={j} /></td>
            </tr>))}</tbody>
        </table>
      </Painel>
      {cedidos.length > 0 && <Painel titulo="Cedidos por empréstimo"><ul className="text-[15px]">{cedidos.map((e) => <li key={e.id} className="py-1">{s.jogadores[e.jogadorId].nome}: {s.clubes[e.tomador].nome}, que paga {e.pctSalario}% do salário</li>)}</ul></Painel>}
      {aberto && <FichaJogador id={aberto} fechar={() => setAberto('')} />}
    </div>
  );
}
