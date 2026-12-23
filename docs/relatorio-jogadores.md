# Relatório: 5 jogadores profissionais simulados

**Importante:** são jogadores simulados por computador, não pessoas. Cada um joga com um estilo próprio de jogos de cartas. As opiniões abaixo foram escritas a partir dos números das partidas. Diversão, beleza e facilidade de entender só dá para medir com gente de verdade.

- **Como foi:** todos contra todos, 2.720 partidas antes dos ajustes e 2.680 depois. Outras 9.820 partidas, com todas as classes e os dois decks prontos de cada uma, mediram o equilíbrio.
- **Como repetir:** `node jogo/ferramentas/profissionais.js 1 60` (semente e segundos).

## Quem jogou e quanto venceu

| Jogador | Estilo | Antes | Depois |
|---|---|---|---|
| Agressor | Enche a mesa cedo e gasta toda a mana | 53% | 53% |
| Combo | Segura cartas e explode no fim | 52% | 54% |
| Controle | Remove, trava e guarda reações | 49% | 49% |
| Apostador | Concentra a força em poucos locais | 48% | 47% |
| Matemático | Sempre a jogada com mais chance | 48% | 47% |

Nenhum estilo domina: todos ficaram entre 47% e 54%.

## O que cada um apontou

1. **Agressor:** "Os Insetoides são o melhor deck para atacar cedo." Venceu 63% com eles. Com jogadores neutros a classe fica em 51%, então a força vem do estilo combinar com o deck.
2. **Controle:** "Krakens não servem para mim." Venceu 35% com eles: guardar mana atrapalha uma classe que quer gastar tudo em monstros caros. Com jogadores neutros, 50%.
3. **Controle:** "Tenho reações que nunca uso." A Formação Tartaruga só foi usada em 4% das vezes em que apareceu na mão.
4. **Matemático:** "Muita partida termina empatada em locais." 40% foram ao turno de desempate.
5. **Combo:** "Nunca me sinto derrotado cedo." Em 72% das partidas a liderança mudou de lado, e quem liderava no turno 4 venceu 63% das vezes.
6. **Apostador:** "Quase sempre tenho o que jogar." Só no turno 1 alguém fica sem jogada, em 12% das vezes.

## O que já mudou no jogo

- **Escudo que serve para algo:** Formação Tartaruga e Escudo de Plasma agora também dão +1 a todas as suas cartas no local. A Formação Tartaruga saiu da lista das cartas esquecidas.
- **Redemoinho** custa 2, e não 3.
- **Mais fortes (+1 de força):** Golem de Tempestade, Ciclone, Avatar da Tormenta, Titã Remendado, Trem Blindado, Devorador de Navios, Lula das Fendas, Mãe das Vinhas, Dragão de Cobre, Dragão de Ossos e Carruagem Fúnebre.
- **Mais fracas:** Mil Ferroadas custa 5. Mariposa de Cristal, Relógio de Guerra, Feiticeira das Marés e Sentinela da Montanha têm 1 a menos.
- **Equilíbrio:** as 21 classes iam de 45% a 56% de vitória. Na última medição, de 45% a 53%.
- **Rei Antigo:** o chefe venceria 2 em cada 3 vezes. Com o ajuste, o jogador vence cerca de 44%.

## O que fica para decidir

- **Desempate:** 4 em cada 10 partidas abrem o quinto local. Se parecer demais, dá para decidir pela força total quando a diferença for grande, e abrir o quinto local só em jogo apertado.
- **Reações ainda pouco usadas:** Reanimar, Luz Restauradora, Contra-Flecha, Sussurro da Tumba e Oferenda. Elas dependem do momento certo; vale ver com jogadores de verdade antes de mexer.

# Varredura de segurança

Dois programas de código aberto examinaram o jogo: **mobsfscan** (aplicativo Android) e **njsscan** (JavaScript). Nenhum apontou uma falha que precise de correção.

| Aviso | O que é | Decisão |
|---|---|---|
| Aceita Android 6 | Celulares antigos têm falhas do próprio sistema | Mantido, para o jogo abrir em mais aparelhos |
| Uso de SHA-1 | A regra da conexão entre navegador e aparelho exige esse cálculo | Não protege senha nenhuma |
| Ponte entre página e aplicativo | A página pode chamar funções do aplicativo | Só abre a página do próprio jogo, e cada função confere o que recebe |
| Expressões de texto (2) | Poderiam travar com texto malicioso | São simples ou só leem textos do próprio jogo |

Os demais avisos são sugestões para aplicativos de banco, como impedir captura de tela. O exame de `regras.js` e de `gerar.js` ficou incompleto: uma regra em cada um passou do tempo.
