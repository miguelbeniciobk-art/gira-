import type { ReactNode } from 'react';
import { GAME_NAME, type GameId } from '../store/setup';
import { Sheet } from './ui';

const RULES: Record<GameId, [string, ReactNode][]> = {
  pife: [
    ['Objetivo', 'Fechar as 9 cartas em jogos de três ou mais: trincas (mesmo valor) e sequências (mesmo naipe).'],
    ['Na sua vez', 'Compre do monte ou pegue a última carta do lixo e depois descarte uma. A carta que veio do lixo não pode voltar na mesma jogada, a não ser batendo.'],
    ['Vitória automática', 'Ligada, a mesa bate por você assim que a mão fecha. Desligada, você precisa perceber e tocar em Bater.'],
    ['Bater', 'Depois de comprar, escolha a carta que sobra e toque em Bater. Se as 10 encaixarem, bata sem descartar.'],
    ['Falsa batida', 'Bateu sem ter jogo: mostra a mão, perde 1 vida ou 1 ponto e fica fora da rodada.'],
    ['Cortar', 'Se a casa permitir, quem está fora da vez pode pegar o descarte para bater na hora. Se não fechar, é falsa batida.'],
    ['Curinga', 'Cada jogo aceita um curinga. No vira, o curinga é a carta seguinte à virada, do mesmo naipe.'],
    ['Ás', 'Sempre vale antes do 2. Com a regra ligada, vale também depois do K. Nunca dá a volta (K-A-2).'],
  ],
  mineiro: [
    ['Objetivo', 'Acabar com as cartas da mão. Quem sobrar com cartas é o burro, e conta quantas sobraram.'],
    ['As cartas', 'Quatro para cada um; o resto fica no monte. Da mais fraca para a mais forte: 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K e Ás.'],
    ['Seguir o naipe', 'Quem começa é sorteado e joga a carta que quiser. Os outros têm que jogar do mesmo naipe.'],
    ['Comer', 'Não tem o naipe? Coma do monte, uma por uma, até achar. As que não servem ficam na sua mão.'],
    ['Monte vazio', 'Quando o monte acaba, quem não tem o naipe passa a vez.'],
    ['Quem leva', 'A carta mais forte leva a volta, e quem a jogou começa a próxima. As cartas jogadas saem do jogo.'],
    ['Fim', 'Quem fica sem cartas está salvo. A rodada acaba quando só uma pessoa tem cartas: ela é o burro. Se as últimas saírem na mesma volta, ninguém fica burro.'],
  ],
  vinte: [
    ['Objetivo', 'Chegar o mais perto de 21 sem passar. Não tem banca: é todo mundo contra todo mundo.'],
    ['Valores', 'De 2 a 10, o número da carta. Valete, dama e rei valem 10. O Ás vale 11 e vira 1 quando 11 faria estourar.'],
    ['Na sua vez', 'Peça quantas cartas quiser, uma por uma, e pare quando achar bom. Passou de 21, estourou.'],
    ['21 de mão', 'Ás com 10, valete, dama ou rei nas duas primeiras cartas ganha a rodada na hora.'],
    ['Automático', 'Ao fazer 21 ou estourar, a vez passa sozinha. Se só sobrar uma pessoa sem estourar, ela já ganhou.'],
    ['Empate', 'Duas pessoas com a mesma melhor mão: ninguém marca, e vem outra rodada.'],
    ['Quem começa', 'A vez de começar roda a cada rodada.'],
  ],
};

export function RulesSheet({ game, onClose }: { game: GameId; onClose(): void }) {
  return (
    <Sheet title={`Regras do ${GAME_NAME[game]}`} onClose={onClose}>
      <dl className="rules">{RULES[game].map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
    </Sheet>
  );
}
