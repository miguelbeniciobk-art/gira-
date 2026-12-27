# O Reino da Conquista – GDD

Jogo de cartas para navegador e Android, contra a IA ou para dois jogadores, cada um no seu aparelho. Une a mana, as reações e as palavras-chave de *Magic* com os 6 turnos, 3 locais e a soma de força de *Marvel Snap*. Nomes, regras e mundo são próprios. Entrega: um único arquivo HTML, em `jogo/as-21-linhagens.html`.

**História.** O Coração do Clima se partiu, e 21 linhagens disputam os fragmentos. Cada vitória rende fragmentos ao jogador.

## 1. Objetivo
Ao fim do turno 6, vence quem tiver mais força em mais locais. Se houver empate em locais, vence a maior soma total de força. Se ela também empatar, a partida termina empatada.

## 2. Fluxo do turno
1. **Início:** a mana passa a ser o número do turno mais 2 (de 3 a 8), mais os bônus. Cada jogador começa com 4 cartas e, do turno 2 em diante, compra 2. Não há limite de cartas por turno: só a mana e as vagas limitam. Nos turnos 1, 2 e 3, um local é revelado. Nos turnos 3 e 5, o clima previsto entra.
2. **Ação:** os dois jogam cartas ao mesmo tempo, sem ver a jogada do outro. Reações não podem ser jogadas aqui.
3. **Revelação:** quem está ganhando revela primeiro (sorteio, se empatado). Cartas com Ímpeto dos dois lados vêm antes de todas as outras.
4. **Janela de reação:** se sobrou mana e há na mão uma Reação que possa pagar e que mude algo, o jogo pergunta se o jogador quer usá-la e em qual local. É no máximo 1 por turno. A IA segue a mesma regra e decide depois do jogador.
5. **Fim:** resolvem os efeitos de fim de turno, de clima e de local. No turno 6, o resultado sai sozinho.

A mana que sobra não passa para o turno seguinte. Mão inicial: 4 cartas. Mão máxima: 9; com a mão cheia, a compra não acontece e a carta fica no baralho. Cabem 5 cartas por lado em cada local.

## 3. Cartas
Toda carta mostra custo (azul), força (laranja), nome, tipo, palavras-chave e texto.

| Tipo | Regra |
|---|---|
| Criatura | Fica no local e soma força. Lendária é uma criatura única, de custo alto |
| Feitiço | Faz efeito no local ao revelar e sai de jogo. Não exige nenhuma outra carta |
| Clima / Campo | Feitiços que mudam o clima geral ou transformam o local |
| Reação | Só na janela de reação, em um local onde o oponente revelou uma carta neste turno |

| Palavra-chave | Regra |
|---|---|
| Ao Revelar | Acontece uma vez, quando a carta é revelada |
| Constante | Vale enquanto a carta estiver em jogo |
| Ímpeto | É revelada antes das cartas sem Ímpeto |
| Escudo | Ignora a primeira vez que seria destruída, movida, tomada, devolvida ou perderia força por um efeito. Depois, o Escudo quebra |
| Indestrutível | Não pode ser destruída, movida, tomada, devolvida nem perder força |

## 4. As 21 classes
São 7 famílias de 3 classes. Cada classe tem vantagem sobre 10 e desvantagem contra 10. A vantagem vale +1 nos dois primeiros locais.

| Família | Classes | Vence |
|---|---|---|
| Raiz | Elfos, Fadas, Silvanos | Maré, Estrela, Véu |
| Maré | Tritões, Krakens, Nagas | Estrela, Reino, Chama |
| Estrela | Alienígenas, Autômatos, Cronomantes | Reino, Véu, Presa |
| Reino | Humanos, Anões, Gigantes | Véu, Chama, Raiz |
| Véu | Anjos, Demônios, Mortos-Vivos | Chama, Presa, Maré |
| Chama | Dragões, Elementais, Gênios | Presa, Raiz, Estrela |
| Presa | Animalescos, Híbridos, Insetoides | Raiz, Maré, Reino |

Dentro da família, a primeira vence a segunda, a segunda vence a terceira e a terceira vence a primeira. Cada classe tem um **traço** próprio, um clima favorável (+1 em suas cartas) e um hostil (-1).

**Cada classe tem 29 cartas.** As 21 do deck padrão são 14 criaturas, 3 feitiços, 2 reações, 1 clima e 1 terreno da classe. As 8 extras, em `jogo/novas.js`, são 5 criaturas, 2 feitiços e 1 reação, e formam com o resto um segundo deck pronto, com outro estilo de jogo. O deck continua com 21. A lista completa está em `docs/cartas.md`.

## 5. Clima e locais
- **7 climas**, cada um com um efeito geral. A previsão dos turnos 3 e 5 aparece desde o começo.
- **24 locais:** 7 campos de família e 17 neutros, cada um com uma regra diferente. São sorteados 3 por partida, sem repetir. O campo dá +1 a todas as cartas de quem joga com uma classe da família dele. Em outros decks, só às cartas da família. Um local só age depois de revelado.
- **Símbolos:** toda carta tem um, igual em todos os decks: Guerreiro (ataque), Guardião (defesa) ou Magia. Feitiço, reação e clima são Magia. Todo deck pronto tem ao menos 3 de cada. A lista está em `jogo/simbolos.js`.
- **Combos de reino (desligados por enquanto, `COMBOS_LIGADOS` em `jogo/simbolos.js`):** cartas do mesmo reino com os dois símbolos pedidos, no mesmo local e do mesmo lado, mesmo de classes diferentes. Feitiço ou reação usado no local deixa Magia ali até o fim. Aurora: Guerreiro e Guardião, seu lado +3. Abismo: Guerreiro e Magia, lado inimigo -2. Bravio: Guardião e Magia, +1 por criatura do reino ali, até +2.
- **21 terrenos de classe:** a 21ª carta de cada deck. Troca um local pelo terreno. No deck da classe, qualquer carta tem +1 ali, mesmo de outra classe; em outro deck, só as da classe. Um efeito extra vale só para o lado que tiver uma dessas cartas no local. O deck misturado leva o terreno do líder. Lista em `docs/cartas.md`. O campo da família continua disponível no construtor.
- **Campo de batalha:** cada local e cada terreno tem paisagem e chão próprios, na mesa e no duelo em 3D.
- **História:** 3 reinos com 7 classes cada, em `docs/historia.md`. É só contexto.
- **Modo história:** o jogador escolhe uma classe e luta 9 batalhas (`jogo/jornada.js`).
  - Batalhas 1 a 4 e 5 a 8: 4 classes sorteadas de cada um dos dois reinos rivais, nunca do próprio reino. O sorteio vale para a jornada inteira. Em cada reino vêm antes as classes que a do jogador vence, e por último as que a vencem.
  - Batalha 9: o **Rei Antigo**, chefe secreto com deck próprio (`jogo/reiantigo.js`). O deck não aparece na galeria, no construtor nem nos sorteios. Não há vantagem de classe contra ele. Traço Reinado: no fim dos turnos 3 e 5, a carta inimiga mais forte perde 1 e a mais fraca dele recebe +1.
  - Vencer o Rei Antigo faz o celular vibrar e, depois da tela de vitória, abre o final da classe.
  - Jornadas da versão antiga, de 15 batalhas, continuam no ponto equivalente.
  - Quem perde repete a mesma batalha, com limite: 5 tentativas por batalha e 15 chances (derrotas) na jornada inteira. Vencer renova as tentativas, mas não as chances. Se uma das duas acabar, a jornada volta à batalha 1 com a mesma classe. Fugir conta como derrota; empate não gasta nada. O deck pode ser trocado entre batalhas.
  - Final: quatro cenas pintadas por classe, com a guerra contra cada reino rival, a última muralha e o líder no trono (`jogo/finais.js`). Pode ser revisto.
- **Fenômeno:** campo de família com o clima certo dá mais +3 no local ao lado que tiver ali ao menos uma carta que ganha o bônus do campo.
- **Sem vaga:** se o lado encher durante a revelação, a criatura volta para a mão. Com a mão cheia, vai para o cemitério.

## 6. Modos de jogo e construtor de decks
A tela inicial oferece dois modos:

- **Partida aleatória:** um toque, e o jogo sorteia o deck do jogador e o da IA. Os dois decks sorteados aparecem antes do turno 1. "Jogar de novo" sorteia outros.
- **Escolher meu deck:** o jogador escolhe a classe, usa o deck pronto ou edita o seu no construtor. O oponente é sorteado, a menos que o jogador o escolha.

Todas as cartas podem ser vistas em uma **galeria**, com ilustração, custo, força, tipo, palavras-chave e texto, e filtro por classe e tipo.

**Construtor:**
- Escolha uma classe principal, que define traço, clima e vantagem, e, se quiser, uma aliada.
- O deck tem **exatamente 21 cartas**, sem repetição, tiradas das cartas das duas classes. A classe tem dois decks prontos: o padrão e o segundo estilo.
- A tela mostra a contagem e a **curva de mana** em barras. Jogar só funciona com 21 cartas.
- O deck fica salvo no navegador.

**Arquétipos de referência**, que o jogador pode carregar e a IA pode usar:

| Arquétipo | Classes | Plano |
|---|---|---|
| Controle | Elfos + Nagas | Feitiços e reações que enfraquecem e destroem; vence com poucas cartas grandes |
| Invocação rápida | Insetoides + Humanos | Cartas baratas, fichas e bônus para o grupo |

A IA sorteia entre os 21 decks de classe e os 2 arquétipos, a menos que o jogador escolha o oponente.

## 7. Aposta
A partida vale 1 fragmento. Cada jogador pode dobrar uma vez, e o turno 6 dobra de novo. Fugir custa o valor atual da aposta, e começar outra partida com uma em andamento conta como fuga. Guardar a partida e sair não custa nada. Ninguém fica com menos de zero fragmentos.

## 8. Interface
Modo escuro. Três colunas com força do jogador e da IA, efeito do local e turno em que ele aparece. Clique ou arraste para jogar. Ganho de força aparece em verde e perda em vermelho. O histórico da partida fica em um painel lateral no computador e em um painel que abre por botão no celular.

**Arte:** pinturas realistas e sombrias, uma por carta, em `jogo/arte/`. `jogo/ferramentas/arte.py` converte as pinturas e os personagens que existirem e pode rodar de novo quando chegarem mais; depois rode `gerar.js`. O que falta aparece com um desenho neutro. `arte-refazer.txt` lista as recusadas. Ao abrir uma carta, na galeria ou na partida, ela aparece grande em 3D: a figura se desloca em relação ao fundo e a moldura inclina com o dedo, o mouse ou o giroscópio do celular. O giroscópio é opcional e ligado por botão.

**Mesa vista de cima:** a carta jogada cai deitada no chão do local, em até 2 x 2 por lado. O personagem em pé, em 3D, aparece na cena de duelo. Cada criatura tem altura, peso e se voa (`jogo/fichas.js`), mostrados no verso da carta. A altura define o tamanho no duelo, o peso define a força do impacto e quem voa flutua acima da carta. São dados visuais: não mudam custo nem força.

**Ataque:** quando um efeito enfraquece ou destrói uma carta inimiga, o personagem golpeia o alvo na cena de duelo. Na mesa, a perda aparece em vermelho sobre a carta. As regras de pontuação continuam as mesmas.

**Cenário animado:** `vivo.js` desenha por cima das pinturas paradas. Na capa, fogo no castelo e criaturas voando, que se espantam com o toque. Na mesa e no duelo, o movimento de cada terreno (fogo, bolhas, folhas, neve, almas e outros) e do clima. Pode ser desligado na tela inicial, respeita o pedido de menos movimento do aparelho e se reduz sozinho em aparelho lento.

**Cena de duelo:** `cena.js` escolhe as jogadas mais importantes de cada etapa, até uns 6 segundos, e mostra o atacante e o alvo frente a frente, com o golpe da classe, que não pode ser trocado. Magias usam a lendária da classe. Um toque pula. Em **Animações**: completas; rápidas, só lendárias e destruições; desligadas, tudo na mesa. Sem WebGL, com a aba oculta ou em aparelho lento, a cena é pulada.

**Carta ampliada:** toque na carta da mesa, ou segure o dedo na carta da mão. O verso compara a criatura com uma pessoa de 1,75 m.

## 9. Metas de equilíbrio
Medidas por simulação IA contra IA: cada classe entre 44% e 56% de vitórias; quem tem vantagem de classe vence até 62%; toda carta é usada em alguma partida.

## Dois jogadores e aplicativo Android

- **Quem cria a sala:** um celular com o aplicativo. A tela mostra o código de 4 números e o endereço, como `http://192.168.0.10:48021`.
- **Quem entra:** outro celular com o aplicativo (busca no Wi-Fi, IP ou Bluetooth), ou qualquer navegador no mesmo Wi-Fi pelo endereço. O roteador do celular também serve como rede.
- **Regras:** as mesmas da partida contra a IA. O turno é revelado quando os dois encerram. As reações são escolhidas às cegas, e age primeiro quem revelou primeiro. Se a primeira reação tirar o alvo da segunda, a segunda volta para a mão sem gastar mana.
- **Segredo:** só o aparelho anfitrião roda as regras. Cada tela recebe a própria mão e, do outro jogador, apenas quantas cartas ele tem.
- **Queda:** a partida volta sozinha por até 60 segundos. Depois disso, quem ficou pode encerrar sem ninguém ganhar nem perder fragmentos.
- **Montar o APK:** `jogo/android/monta.sh`. Para a Google Play, `jogo/android/monta.sh --loja` gera o AAB; textos, imagens e passo a passo estão em `jogo/loja/`. O arquivo sai em `jogo/android/build/`. A chave de assinatura fica em `jogo/privado/`, fora do git; sem ela não dá para atualizar um aplicativo já instalado.
- **Testes:** `node jogo/ferramentas/testes.js` (regras) e `node jogo/ferramentas/teste-rede.js` (navegadores reais e o servidor Java).

## Novidades da versão 1.1
- **Relógio:** 40 segundos em todos os turnos, no desempate e na janela de reação. Ao zerar, vale o que estiver na mesa. Contra o computador ele para enquanto a pessoa lê uma carta ou olha o campo, e pode ser desligado. Entre duas pessoas, vale sempre.
- **Recolher:** as cartas do turno atual podem voltar para a mão ou mudar de local até a confirmação. As de turnos anteriores ficam travadas.
- **Personagens em pé** sobre a carta na mesa e **visão do campo** (na mesa, trocados pelas próprias cartas na versão 2.6; o campo e o duelo mostram os personagens frente a frente).
- **Cartas misturadas:** cada deck é sorteado com cartas de todas as classes. A classe líder dá o traço e a vantagem.
- **Explicações:** cada carta mostra o que faz, como usar e quem é.
- **Quatro locais:** abrem nos turnos 1 a 4. Vence quem ganhar mais locais. Com empate no fim do turno 6, abre o quinto local e há um turno 7 de desempate; se ainda empatar, decide a força total. Onde este documento falar em 3 locais, vale esta regra.
- **Cartas na mão:** cada um começa com 4 e, a cada novo turno, compra 2 aleatórias do deck.

## Som

Todos os sons são criados pelo navegador na hora (`jogo/som.js`), sem arquivos de áudio.

- **Golpes:** um por classe (21), com o impacto no instante do acerto e som próprio para o bloqueio.
- **Mesa:** jogar, recolher e revelar carta, lendária, feitiço, clima (7), início, turno, desempate, reação, aposta dobrada, últimos 5 segundos e fim do tempo.
- **Música:** harpa, coro e tambor em ré menor, com melodia sorteada; mais calma no menu e com tambor na partida.
- **Final:** vitória, derrota e empate.
- **Botão:** ligado, sem música ou desligado. A escolha fica guardada. O som para quando o jogo sai da frente.

## Mesa e leitura das cartas

- **Arena:** um chão único de pedra (`cenarios/arena.webp`, feito por `ferramentas/arena.py`), com três setores para os reinos, estrela de 7 pontas e 21 runas. As placas dos locais ficam no centro, com a força de cada lado nas pontas, e o clima aparece como céu.
- **Barra do alto:** você à esquerda, aposta no centro, oponente à direita. Tocar em um jogador mostra o traço da classe.
- **Carta aberta:** sem texto repetido. O X vermelho fica sempre visível embaixo; tocar fora também fecha.
- **Letras:** o nome da carta usa uma fonte própria de cada classe (21, SIL OFL). Efeitos e instruções seguem em Alegreya Sans, para leitura fácil.

## Versão 2.0

- **168 cartas novas**, 8 por classe, e 21 decks novos nos sorteios.
- **Efeitos novos:** ao ser destruída, a carta pode comprar, ferir ou criar criaturas; bônus no terreno da própria classe ou no campo da família; bônus por criatura criada; efeitos só do turno 5 em diante; efeitos para a carta sozinha no local.
- **Equilíbrio:** as cartas do deck padrão não mudaram. Só a força das criaturas novas foi ajustada, com os segundos decks jogando contra os padrão no simulador.
- **Capa:** a batalha dos três reinos pelo castelo abre o aplicativo e ocupa a tela inicial. O ícone é o castelo da mesma pintura.

## Novidades da versão 2.6
- **Uma mecânica por classe:** Marca (Elfos), sapo, troca e silêncio (Fadas), crescimento (Silvanos), clima e movimento (Tritões), puxar e devorar (Krakens), veneno (Nagas), cópias (Alienígenas), reação em cadeia (Autômatos), efeitos com atraso (Cronomantes), formação (Humanos), bônus dobrados (Anões), esmagar (Gigantes), Escudos (Anjos), sacrifício (Demônios), cemitério (Mortos-Vivos), tesouro e fogo (Dragões), clima variável (Elementais), desejos e mão cheia (Gênios), luta (Animalescos), evolução (Híbridos) e enxame (Insetoides). Os limites ficam em `MAX_CONTA` (4 por contagem) e em 3 doses de veneno.
- **Terrenos e locais:** os 21 terrenos têm efeitos diferentes entre si, e entraram 10 locais neutros.
- **Dificuldade:** Fácil, Normal (padrão), Difícil e Lenda, em `NIVEIS` (`regras.js`). O computador nunca vê a mão do jogador, e os dois lados compram o mesmo número de cartas. No modo história, as 3 primeiras batalhas e qualquer batalha com 2 derrotas seguidas baixam um nível.
- **Dicas:** `dicas.js` testa pares da mão em uma cópia da partida, só com o que o jogador já sabe, e mostra a dupla que vale mais junta. A carta aberta lista até 3 cartas da classe que combinam com ela. Dá para desligar.
- **Mesa com cartas:** a própria carta fica na mesa, com sinais de veneno, marca e silêncio.
- **Histórico de partidas:** placar por adversário e as últimas 100 partidas, só no aparelho. No modo de dois jogadores, cada um escreve seu nome.

## Novidades da versão 2.8
- **Equilíbrio por deck:** 61 cartas mudaram de força, quase todas em 1 ponto (Nave-Mãe -2, Centopeia Gigante +2, Gênio da Tempestade +2). Em 35.639 partidas simuladas, os 42 decks ficaram entre 46% e 53% de vitórias.
- **Finais em estilo de filme de abertura:** cortes de 1,2 s com as cartas do próprio deck, nome com traço dourado, clarão, batida e título. Cada classe tem uma história própria narrada (`DESFILES`), de 23 a 28 s. O dos Humanos tem cerca de 1 minuto e conta o final do livro (`LIVRO`). As quatro cenas antigas continuam no botão "História completa".
- **Pinturas novas dos finais:** guerras, muralhas, tronos e nove cenas do final principal. Cinco cartas também foram consertadas (duas Nagas, dois Tritões e Tiro Perfeito).
- **Partida:** a vantagem de classe do oponente virou um selo no retrato; o nome e as cartas na mão não são mais cortados.

## Novidades da versão 2.7
- **Pinturas novas em todas as cartas:** as 21 classes, o Rei Antigo, as criaturas extras e os climas foram refeitos em estilo de pintura a óleo, com uma descrição própria para cada carta. A carta aberta usa uma imagem maior.
- **Campos de batalha novos:** 24 locais e 21 terrenos, na horizontal.
