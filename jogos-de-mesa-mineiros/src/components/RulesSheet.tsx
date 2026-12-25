import type { ReactNode } from 'react';
import type { GameId } from '../store/setup';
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
  burro: [
    ['Objetivo', 'Juntar quatro cartas do mesmo valor. São tantos valores quantos jogadores; a dois e no modo calmo entra um valor a mais, girando no monte.'],
    ['A roda', 'Todos escolhem uma carta e passam juntos para a esquerda. Com deck estendido, parte das cartas gira pelo monte.'],
    ['O sinal', 'Fechou a quadra? Dê o sinal. Os outros têm que reagir: o último leva uma letra. A dois, escapa quem der o sinal primeiro.'],
    ['Sinal falso', 'Dar o sinal sem ter quadra custa uma letra.'],
    ['Empate', 'Reações quase juntas contam como empate: entre pessoa e bot, perde o bot; senão, perde quem está mais longe de quem deu o sinal.'],
    ['Modo calmo', 'Sem gesto final. A quadra encerra a rodada, e a letra vai para quem tem menos cartas iguais.'],
    ['Fim', 'Quem completar a palavra primeiro é o Burro da mesa.'],
  ],
};

export function RulesSheet({ game, onClose }: { game: GameId; onClose(): void }) {
  return (
    <Sheet title={game === 'pife' ? 'Regras do Pife' : 'Regras do Burro'} onClose={onClose}>
      <dl className="rules">{RULES[game].map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
    </Sheet>
  );
}
