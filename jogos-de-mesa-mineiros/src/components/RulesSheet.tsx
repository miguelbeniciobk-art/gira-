import type { ReactNode } from 'react';
import { GAME_NAME, type GameId } from '../store/setup';
import { Sheet } from './ui';

const RULES: Record<GameId, [string, ReactNode][]> = {
  pife: [
    ['Objetivo', 'Fechar as 9 cartas em jogos de três ou mais: trincas (mesmo valor) e sequências (mesmo naipe).'],
    ['Marca 2×', 'Você tem duas cartas iguais na mão. Elas não servem juntas numa sequência nem numa trinca de naipes diferentes.'],
    ['Na sua vez', 'Compre do monte ou pegue a última carta do lixo e depois descarte uma. A carta que veio do lixo não pode voltar na mesma jogada, a não ser batendo.'],
    ['Vitória automática', 'Ligada, a mesa bate por você assim que a mão fecha. Desligada, você precisa perceber e tocar em Bater.'],
    ['Bater', 'Depois de comprar, escolha a carta que sobra e toque em Bater. Se as 10 encaixarem, bata sem descartar.'],
    ['Falsa batida', 'Bateu sem ter jogo: mostra a mão, perde 1 vida ou 1 ponto e fica fora da rodada.'],
    ['Cortar', 'Se a casa permitir, quem está fora da vez pode pegar o descarte para bater na hora. Se não fechar, é falsa batida.'],
    ['Falsa batida', 'Bateu ou cortou e as cartas não fecharam: perde o jogo e só volta na próxima partida, em qualquer modo.'],
    ['Curinga', 'Cada jogo aceita um curinga. No vira, o curinga é a carta seguinte à virada, do mesmo naipe.'],
    ['Ás', 'Sempre vale antes do 2. Com a regra ligada, vale também depois do K. Nunca dá a volta (K-A-2).'],
  ],
  mineiro: [
    ['Objetivo', 'Acabar com as cartas da mão. Quem sobrar com cartas é o burro, e conta quantas sobraram.'],
    ['As cartas', 'Quatro para cada um; o resto fica no monte. Da mais fraca para a mais forte: 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K e Ás.'],
    ['Seguir o naipe', 'Quem começa é sorteado e joga a carta que quiser. Os outros têm que jogar do mesmo naipe.'],
    ['Comer', 'Não tem o naipe? Coma do monte, uma por uma, até achar. As que não servem ficam na sua mão.'],
    ['Monte vazio', 'Quando o monte acaba, quem não tem o naipe passa a vez.'],
    ['Quem leva', 'A carta mais forte leva a volta, e quem a jogou começa a próxima. As cartas jogadas não voltam, mas ficam à vista: toque em "Já saíram" para ver todas.'],
    ['Fim', 'Quem fica sem cartas está salvo. A rodada acaba quando só uma pessoa tem cartas: ela é o burro. Se as últimas saírem na mesma volta, ninguém fica burro.'],
  ],
  truco: [
    ['Objetivo', 'Chegar a 12 tentos. Cada mão é uma melhor de três vazas e começa valendo 2.'],
    ['Quem joga', 'Dois, ou quatro em duplas, com o parceiro de frente. Três cartas para cada um; o baralho vai sem 8, 9 e 10.'],
    ['As manilhas', 'As mais fortes, nesta ordem: 4 de paus (Zap), 7 de copas, Ás de espadas (espadilha) e 7 de ouros.'],
    ['As outras cartas', 'Da mais forte para a mais fraca: 3, 2, Ás, K, J, Q, 7, 6, 5 e 4. Não precisa seguir naipe.'],
    ['Trucar', 'Na sua vez, peça Truco e a mão passa a valer 4. Do outro lado podem correr, aceitar ou aumentar: Seis vale 8, Nove vale 10 e Doze vale 12. Quem aumentou não aumenta de novo em seguida.'],
    ['Correr', 'Quem corre entrega ao outro lado o que a mão já valia.'],
    ['Cangou', 'Empatou a primeira vaza, leva a mão quem fizer a segunda. Empatou depois, leva quem fez a primeira. Cangaram as três, ninguém marca.'],
    ['Mão de dez', 'Quem tem 10 tentos vê as cartas do parceiro e decide: jogar valendo 4 ou correr e dar 2. Ninguém truca. Dez a dez joga direto, valendo 2.'],
  ],
  escopa: [
    ['Objetivo', 'Pegar cartas da mesa somando 15 e chegar primeiro aos pontos combinados.'],
    ['Valores', 'Cada carta vale o seu número, e o Ás vale 1. O baralho vai do Ás ao 10, sem valete, dama e rei.'],
    ['Na sua vez', 'Escolha uma carta da mão. Se ela fizer 15 com uma ou mais da mesa, você pega todas. O jogo já marca a melhor opção; toque nas cartas da mesa para trocar.'],
    ['Não deu 15', 'Se a carta não pega nada, ela fica na mesa. Se pega, não pode ser largada.'],
    ['Escopa', 'Limpou a mesa inteira, vale 1 ponto na hora.'],
    ['Cartas novas', 'São três para cada um. Quando acabam, vêm mais três, até o fim do monte. O que sobrar na mesa é de quem pegou por último.'],
    ['Contagem', '1 ponto para quem tem mais cartas, 1 para mais ouros, 1 para mais setes e 1 pelo sete de ouros. Empatou, ninguém marca.'],
    ['Em quatro', 'Em duplas, parceiros de frente, com as cartas e os pontos juntos. Dá para desligar e jogar cada um por si.'],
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
    <Sheet title={`Regras: ${GAME_NAME[game]}`} onClose={onClose}>
      <dl className="rules">{RULES[game].map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
    </Sheet>
  );
}
