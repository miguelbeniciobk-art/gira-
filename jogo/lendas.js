// Quem é cada carta, na ordem do deck em dados.js: 14 criaturas, 5 magias e, por último, a ficha da classe. Só contexto, não muda regra.
const LENDAS = {
  Elfos: `Passa a noite acordada nas folhas mais altas e avisa a floresta antes do amanhecer.
Anda sobre o musgo sem deixar marca. Quando o inimigo a vê, ela já foi embora.
Ainda erra um alvo em cada dez, e treina até a corda cortar os dedos.
Protetor silencioso das copas. Ninguém corta um galho sem falar com ele antes.
Costura folhas vivas em mantos que fecham feridas e escondem quem os veste.
Leva mensagens entre as aldeias mais rápido do que a própria ventania.
Quando ele canta à lua, os elfos em volta lutam como se fossem um só.
Sua lâmina é de marfim encantado. Vence no primeiro golpe ou não aceita o duelo.
Ela e o cervo cresceram juntos, e um protege o outro na batalha.
Ensinou três gerações a atirar e ainda acerta uma gota de chuva.
Viu a Coroa inteira antes de se partir. Fala pouco, e todos param para ouvir.
Enorme e paciente, guarda a trilha que leva ao coração da floresta.
Irmãs que dividem o mesmo pensamento. Onde uma mira, a outra já acertou.
A maior arqueira viva. Guarda uma última flecha para quem partiu a Coroa.
Um disparo tão baixo que só o alvo escuta.
A canção antiga que faz a seiva correr e devolve as forças.
A mata inteira parece vazia, até a primeira corda soar.
Por alguns segundos, o céu fica verde de tantas flechas.
A flecha que todo elfo sonha em acertar uma vez na vida.
Uma planta recém-nascida que já quer defender a floresta.`,
  Fadas: `Rouba botões, moedas e, se você piscar, a sua coragem.
Brilha para todo lado e sempre volta com alguma novidade.
Guarda dentes de leite de reis e jura que cada um tem poder.
Tece sonhos em fios de prata e sabe desfazer os do inimigo.
Vende o mesmo tesouro três vezes e ri em todas elas.
Onde ela pousa, as flores se abrem mesmo no inverno.
Monta uma libélula de guerra e ataca antes que ouçam as asas.
Mistura orvalho e luar em frascos que nunca explicam o que fazem.
Uma é o reflexo da outra, e nem elas lembram qual nasceu primeiro.
Mora em um cogumelo enorme e cobra em segredos por seus feitiços.
Dança na primeira luz do dia, e quem assiste esquece por que lutava.
Guarda um anel que ninguém pode usar, nem ela.
Governa a hora em que tudo pode ser mentira. Educado e perigoso.
A rainha que nunca disse uma verdade inteira. Seu sorriso já venceu guerras.
Um punhado basta para o guerreiro mais feroz bocejar.
Quando o encanto passa, cada um está no lugar do outro.
Poeira caída do céu que deixa qualquer fada mais forte.
Um baile em que ninguém sabe quem está mesmo no salão.
A brincadeira favorita da rainha. Só ela acha graça.
Uma luz minúscula, cheia de travessura.`,
  Silvanos: `Pequeno e verde, não sai do lugar nem com tempestade.
Uma bolota de pernas compridas que procura o lugar certo para virar árvore.
Um tapete de musgo que se levanta quando pisam nele.
Linda e perfumada. O último a cheirá-la não voltou.
Todo feito de espinhos. Abraçá-lo é o pior erro de uma vida.
Cresce em uma noite e protege os pequenos embaixo do seu chapéu.
Espera cem anos por uma boa hora, e então age em um instante.
Sobe por muros, pernas e armaduras, sempre com fome.
Um urso com pele de carvalho. Machados quebram nele.
Dorme na lama por séculos e acorda de mau humor.
Suas vinhas ligam toda a floresta, e ela sente cada folha arrancada.
Dormia desde antes dos reinos. Acordou com o barulho da guerra.
Um jardim inteiro que caminha e planta vida por onde passa.
O mais velho de todos. Seus netos são florestas.
Terra rica e viva, que faz qualquer broto dobrar de tamanho.
Cipós que se fecham devagar, sem pressa nenhuma.
Em um segundo o inverno acaba e tudo brota de novo.
Quando a floresta decide andar, os castelos saem da frente.
Quanto mais fundas as raízes, mais difícil derrubar.
Uma muda de olhos curiosos que segue os mais velhos.`,
  Tritões: `Viaja na crista das ondas com cartas que nunca molham.
Mergulha onde a luz acaba e volta com pérolas que brilham sozinhas.
Montaria leal dos cavaleiros do mar, firme na pior correnteza.
Cuida do recife como de um filho e conhece cada peixe pelo nome.
Ataca junto com a maré cheia e recua com ela.
Suas conchas guardam vozes antigas que acalmam o mar.
Voa debaixo d'água sobre arraias que só obedecem a ele.
Lê o futuro na espuma e reza para que a Coroa volte ao mar.
Prende o fôlego por uma hora e luta no escuro total.
Sua armadura cresceu nele, coral por coral.
Couraça, dentes e nenhuma paciência.
Anuncia a chuva três dias antes e nunca errou.
Defende o portão mais fundo do palácio de Coral.
Com uma nota, levanta ondas. Com duas, afunda frotas.
A onda que leva o inimigo de volta para onde ele veio.
O coral antigo empresta sua dureza aos escolhidos.
Um frio súbito que prende as pernas e tira as forças.
O mar sobe todo de uma vez, e os tritões sobem com ele.
Mil vozes cantando a mesma nota embaixo d'água.
Pequeno, rápido e corajoso demais para o próprio tamanho.`,
  Krakens: `Vive onde o sol nunca chegou e abre o manto como uma capa.
Muda de cor e de forma. Pode estar na sua frente agora.
Ninguém sabe o que há dentro. Os navios desviam assim mesmo.
Perdeu-se do dono e continua agarrando tudo o que encontra.
Bonita como um lustre, e um toque paralisa um cavalo.
Sua luz parece ajuda para os marinheiros. Não é.
Carrega um naufrágio nas costas e usa os mastros como lanças.
Mora na mesma fenda há mil anos e morde quem bate à porta.
Come o casco primeiro e deixa o capitão para o fim.
Sai das fendas em silêncio, com braços mais longos que uma rua.
Morreu há séculos e ainda canta para chamar as tempestades.
Corte uma cabeça, e as outras ficam mais bravas.
Dizem que ela dá a volta no mundo e morde a própria cauda.
O fundo do mar não é um lugar. É ele, dormindo.
Oito braços se fecham, e a madeira começa a estalar.
De repente tudo fica preto, e algo se mexe ali dentro.
O peso do oceano inteiro em cima de um só inimigo.
As águas se separam, e o que vive embaixo aparece.
Quando os gigantes do mar jantam, nenhum porto fica aberto.
Só a ponta. O resto ainda está subindo.`,
  Nagas: `Dorme enrolada no altar e só acorda para morder intrusos.
Toca flauta para as cobras, e elas contam o que ouviram.
Rouba escamas sagradas e vende a mesma três vezes.
Cada passo da dança espalha um pouco mais de veneno.
Recolhe venenos gota a gota e prova todos em pequenas doses.
Pequena como uma pulseira e mais mortal que uma espada.
Troca de pele a cada lua e acredita renascer em todas elas.
Abre o capelo, e o exército da frente dá um passo atrás.
Quatro braços, quatro lâminas e nenhuma defesa que baste.
Expulsa do templo por seu olhar. Hoje ninguém a olha nos olhos.
Um olhar vira pedra, uma mordida vira silêncio.
Governa as dunas de um trono que ninguém consegue encontrar.
Abraça colunas até virarem pó. Faz o mesmo com gigantes.
Mãe de todas as serpentes. Cada veneno do mundo já foi dela.
Um jato verde que atravessa escudo, malha e coragem.
A pele velha fica no chão. A naga já está em outro lugar.
Uma neblina doce que ninguém respira duas vezes.
Pisou no lugar errado. Agora são dezenas.
Uma mordida só. Não precisa de outra.
Acabou de sair do ovo e já sabe morder.`,
  Alienígenas: `Desceu para olhar e ainda não parou de fazer perguntas.
Recolhe amostras de tudo: pedras, plantas e, às vezes, soldados.
Come luz de estrela e cresce quando ninguém está olhando.
Chega antes da frota e desenha o mapa do que vai ser tomado.
Fala todas as línguas e escolhe bem o que traduz errado.
Instala-se em um pensamento e, aos poucos, vira o dono dele.
Estuda este mundo com calma. Você está nas anotações.
Pode ser qualquer um da sua tropa. Talvez já seja.
Nunca pisca, nunca dorme e nunca deixa ninguém subir a bordo.
Olhe nos olhos dele por três segundos e a ideia parece sua.
Já apagou sete planetas do céu. Marca cada um na lâmina.
Uma cidade que voa. Sua sombra faz a noite chegar ao meio-dia.
Metade carne, metade máquina, feito para pisar em exércitos.
Assistiu a todas as eras sem interferir. Hoje decidiu descer.
Uma luz roxa, um grito curto e um lugar vazio.
Uma mensagem vinda de muito longe. A frota respondeu.
De repente tudo pesa dez vezes mais.
Ninguém ouviu nada. De manhã, já eram maioria.
Levam a safra, o rio e a montanha junto.
Igual ao original, menos no olhar.`,
  Autômatos: `Escapou de uma caixa de ferramentas e quer ser útil.
Corre pelas máquinas consertando o que range.
Entrega recados com chuva ou tiro. Só enferruja um pouco.
Montou guarda há cem anos e nunca pediu descanso.
Conserta qualquer coisa com uma chave e três palavrões.
Anda pelas minas iluminando o caminho dos outros.
Com um braço segura, com o outro parafusa. Nunca erra a peça.
Late vapor e morde com mandíbula de prensa.
Todas as máquinas escutam por ela. Se ela cai, vem o silêncio.
Mira sozinha, recarrega sozinha e nunca hesita.
Uma fornalha com pernas que derrete aço no caminho.
Não freia. Quem mora perto do trilho aprendeu isso cedo.
Entra sucata de um lado, saem soldados do outro.
A sétima versão. As seis primeiras venceram, mas esta não para.
Energia demais por pouco tempo. Costuma bastar.
Nenhuma máquina cai de vez enquanto houver sobras.
Uma ordem percorre os fios, e todos ficam melhores ao mesmo tempo.
A esteira liga, e o exército cresce de minuto em minuto.
Dois corações de máquina batendo como um só.
Pequena e dentada, mas nada gira sem ela.`,
  Cronomantes: `Chega sempre atrasado à aula de pontualidade.
Um único grão, e dentro dele cabe um dia inteiro.
Entrega hoje as cartas que você só vai escrever amanhã.
Não enxerga os ponteiros. Ele os sente passar.
Já lutou este duelo e sabe onde você vai errar.
Gastou seis vidas em outras épocas e guarda a última com cuidado.
Junta minutos perdidos em potes. Alguns eram seus.
Procura o próprio tempo e, enquanto não acha, ajuda o nosso.
Se o pêndulo parar, tudo para. Por isso ele está ali.
Viu nas estrelas o dia do fim e não conta a data.
Uma sombra do que ainda não aconteceu.
Existe porque não deveria existir. É melhor não pensar muito.
Julga reis de todas as épocas com a mesma balança.
Guarda todas as horas. A mais pesada é a da queda da Coroa.
O golpe desfeito, como se nunca tivesse vindo.
Tudo para no ar: a poeira, a espada e o grito.
Em um suspiro, o guerreiro vira um velho cansado.
A mesma coisa acontece de novo. E de novo.
Duas verdades contrárias no mesmo lugar. Uma vai ter que sair.
Uma cópia fraca de alguém que já passou por aqui.`,
  Humanos: `Primeiro dia na muralha, e as pernas ainda tremem.
Trocou o arado pela lança quando a guerra chegou ao campo.
Carrega o escudo do cavaleiro e sonha em ter o próprio.
Protege primeiro os mais novos. Por isso todos a seguem.
Do alto da torre, conhece cada pedra do caminho.
Fez metade das espadas deste exército e sabe de quem é cada uma.
Enquanto a bandeira estiver de pé, ninguém recua.
Sem rei e sem terra, luta por quem precisar.
Já costurou soldados sob chuva de flechas sem errar um ponto.
Quarenta anos de batalha. Quando fala, até o medo obedece.
Padeiros, pescadores e avós. Ninguém pediu, todos vieram.
Fez um juramento ao nascer do sol, e nada consegue quebrá-lo.
Escudos encostados e passo igual. Uma parede que anda.
Juntou sete povos em uma bandeira só e quer juntar o mundo.
Uma voz no meio do barulho, e o cansaço some.
O sino toca, e as portas das casas se abrem.
Nome no papel, lança na mão. Próximo!
Ombro com ombro, ninguém passa.
A última corrida, com tudo ou nada.
Um entre muitos, e é assim que vencem.`,
  Anões: `Disseram que ali não havia ouro. Ele ainda está cavando.
Queimou a barba duas vezes e aprendeu nas duas.
Carrega o dobro do peso e reclama a metade de um anão.
Trabalha tão fundo que a forja dele é a própria lava.
Seu escudo é um pedaço da montanha, e pesa como tal.
Seu barril já ganhou mais batalhas do que muito machado.
Grava runas em pedras preciosas. Algumas ainda sussurram.
O portão tem três metros de aço. Ele é a parte difícil.
Tem um troll empalhado na sala e espaço para mais um.
Uma peça dele passa de avô para neto sem perder o fio.
Bate na porta uma vez só.
Uma estátua que acordou quando leram suas runas em voz alta.
Lembra de quando a montanha era um morro.
Seu punho carrega a runa mais antiga. A bigorna tem medo dele.
O golpe faz a runa acender e o chão rachar.
Leve como pano, dura como a montanha.
Uma brasa que arde desde o primeiro anão.
Uma vida inteira de trabalho em uma única peça.
Todo mundo armado até a barba.
Metal bruto esperando a forma certa.`,
  Gigantes: `Tem três anos e já derrubou dois celeiros. Sem querer.
Sobe paredões que nem as águias arriscam.
Mudou-se para a gruta por causa do barulho. A guerra o achou.
Não precisa de catapulta. Ele é a catapulta.
Tropeça muito, e cada tropeço abre uma estrada.
Seu tambor se ouve em três vales, e a neve desce junto.
Cobra pedágio há duzentos anos e aceita cabras.
Fica parado no passo da montanha. O passo ficou menor.
Leva as montanhas para pastar, ou assim ele conta.
Um olho só, mas enxerga uma lebre a dez quilômetros.
Mora onde o vento uiva, e o vento aprendeu com ele.
Um bate, o outro ruge. Juntos, parecem tempestade.
Feito de gelo antigo. Verão nenhum conseguiu derretê-lo.
Quando ela desce a montanha, a montanha desce com ela.
Uma rocha do tamanho de uma casa, bem na direção certa.
O rugido chega primeiro. As pedras chegam depois.
Três bois, um barril e uma soneca. Pronto para a guerra.
O chão inteiro resolve se mexer.
Levantou o pé. Corra.
Era parte da montanha. Agora é um problema.`,
  Anjos: `O menor do coro, com a fé do maior.
Cruza o céu em um instante com ordens da Aurora.
Sua vela nunca apagou, nem na noite em que a Coroa caiu.
Vigia do alto, sem dormir e sem tremer.
Sua voz ergue quem está ao lado, mesmo quem já caiu.
Sua lança é feita da primeira luz da manhã.
Fecha feridas com as mãos e nunca pergunta de que lado você está.
Escolheu alguém para proteger e não sai de perto.
Calmo na vitória. Terrível quando seu lado está perdendo.
Quando ele chega, o céu muda de cor.
Um trono vivo de asas. Quem luta à sua sombra não cansa.
Pesa cada ato do inimigo e cobra o que falta.
Descem em fila, em silêncio, e o campo clareia.
A primeira espada da Aurora. Nada consegue corrompê-la.
Uma luz morna que apaga maldições e cansaço.
Uma barreira que só quebra depois de cumprir o dever.
Uma palavra do alto, e todos ficam um pouco mais fortes.
A balança desce para um lado, e tudo se decide.
O canto que abre a manhã e fecha a batalha.
Caiu de uma asa e ainda brilha.`,
  Demônios: `Aparece com a conta na mão, mesmo que você não lembre da dívida.
Perdeu a si mesma em um mau negócio e agora trabalha para pagar.
Sempre vem em dobro, e os dois põem a culpa no outro.
O fogo faz a sentença. Ele só segura o machado.
Oferece o que você mais quer. O preço vem em letra miúda.
Fareja promessas quebradas a quilômetros.
Tem um caderno com nomes. O seu está na página 21.
Acredita em cada palavra do mestre, até na última.
Quanto mais almas come, mais fome sente.
Seu chicote deixa marcas que ardem por anos.
Onde ela pisa, reinos caem com elegância.
Dono de sete vulcões e de um péssimo humor.
Mora tão no fundo que os demônios evitam descer.
Todo pacto do mundo tem sua assinatura. Ele nunca perdeu um.
Assine aqui. A tinta é sua.
Um fogo que queima até a sombra.
Algo se perde para algo maior ganhar.
Os portões abrem, e ninguém lembra como fechar.
Aperto de mão feito. Agora é tarde.
Pequeno, barulhento e muito mal pago.`,
  'Mortos-Vivos': `Não dorme desde que morreu e está de mau humor.
Conhece todos no cemitério pelo nome. Alguns respondem.
Perdeu o resto do corpo e não sente falta.
Só pensa em uma coisa, e pensa devagar.
Sabe quem será o próximo e pousa perto para esperar.
Ainda espera no altar, com o mesmo vestido.
Guarda um tesouro que já virou pó. Ordens são ordens.
Atravessa paredes procurando algo que esqueceu.
Rouba dos mortos. Um dia, eles roubaram de volta.
Jurou servir o rei para sempre e levou a sério.
Feita com pedaços de muitos heróis. Nenhum se entende.
Séculos de elegância e uma sede que não passa.
Andam em fila, devagar, e a fila só cresce.
Seu reino não o enterrou, então ele voltou para governar.
Levante-se. Ainda não acabou.
Dedos de gelo que levam embora as forças.
Uma voz debaixo da terra diz o que vem depois.
Nesta noite, nenhuma cova fica fechada.
Tudo o que caiu volta como força.
Um ossinho sozinho, procurando o resto.`,
  Dragões: `Está quente demais para ser só um ovo.
Conta as moedas do dragão todo dia e nunca tocou em uma.
Nasce do fogo e brinca nas brasas como criança na água.
Ainda não voa bem, mas já queima cortinas.
Vestida com escamas caídas, protege os ovos com a própria vida.
Acha que virará dragão se servir bem. Os dragões acham graça.
Magro e veloz, passa antes do próprio rugido.
Suas asas deixam um rastro de fogo no céu.
Dormiu tanto que nasceu uma floresta em cima dele.
Suas escamas valem mais que um castelo. Muitos tentaram.
Mãe de vinte ninhadas. Todas com medo dela.
Lembra do nome de reinos que ninguém mais lembra.
Uma vez, ao meio-dia, ele abriu a boca e escureceu.
Quando ele voa, o céu pega fogo e os mapas mudam.
Um rio de chamas saindo de uma só garganta.
Embaixo do ouro velho havia algo melhor.
Lança nenhuma encontra por onde entrar.
Uma raiva guardada por mil anos, solta de uma vez.
O horizonte se enche de asas.
Mexeu. Definitivamente mexeu.`,
  Elementais: `A primeira faísca do mundo, que ainda não se apagou.
Todos os rios começaram nela.
Você não o vê, mas ele acabou de levar seu chapéu.
Desceu a montanha há séculos e ainda não parou.
Cada giro acende mais uma fogueira.
Desenha flores de gelo em tudo o que toca.
Pedra por fora, relâmpago por dentro.
Uma onda que pensa e escolhe quem afogar.
Bate devagar no fundo de um vulcão, e a terra sente.
Gira sem raiva nenhuma. Destrói assim mesmo.
Seu corpo é um prisma, e a luz sai dele como lança.
A tempestade cansou de não ter rosto.
Todos achavam que era só paisagem.
Fogo, água, vento e pedra na mesma vontade.
Tudo o que estava preso escapa ao mesmo tempo.
Dois elementos entram. Um só sai, mais forte.
O vento vira, e a batalha vira junto.
Os quatro cantos do mundo se encontram aqui.
Chama, onda, vento e rocha no mesmo ritmo.
Pequena, rápida e pronta para virar incêndio.`,
  Gênios: `Esfregue com cuidado. Ninguém limpa essa lamparina há mil anos.
Vende areia no deserto e fica rico com isso.
Ainda não sabe virar gente, então vira nuvem.
Conhece todos os atalhos do céu e detesta sapatos sujos.
Realiza pequenos desejos enquanto espera um que o liberte.
Dança com o vento, e a areia a acompanha.
Troca sonhos por favores. O câmbio é sempre a favor dele.
As dunas mudam de lugar quando ele se vira para dormir.
Enquanto a história não termina, ninguém consegue ir embora.
Nasceu do fogo sem fumaça e não gosta de esperar.
Aconselha o sultão e já escolheu o próximo.
Já viveu mil noites e tem uma história para cada uma.
Só deixa beber quem disser a verdade.
O único desejo que nenhum gênio deve conceder. Alguém pediu.
Escolha bem. Todo mundo erra no primeiro.
O oásis estava ali há um segundo.
Agora você já sabe como funciona, ou acha que sabe.
O último. Depois dele, a lamparina fica fria.
Torres, jardins e guardas, prontos em um estalar de dedos.
Um restinho de magia com vontade própria.`,
  Animalescos: `Vence sem brigar. Quando briga, já planejou a saída.
Só conhece uma direção: em frente.
Vê tudo do alto e conta só para a alcateia.
Conhece cada rastro da mata e nunca caça sozinho.
Seu pelo brilha na lua, e os outros correm atrás dela.
Você só vai ver os olhos, e só uma vez.
Carrega cicatrizes de todas as guerras e nenhuma derrota.
Espera horas imóvel por um segundo de ataque.
Os muros foram uma boa ideia, até ele chegar.
Cuida do bando com sabedoria e, se preciso, com os punhos.
Luta melhor quando todos acham que já perdeu.
A terra treme antes de ele aparecer.
Dezenas de olhos no escuro, e um só uivo.
O lobo que nunca foi vencido. Todas as feras seguem seu passo.
Um chama, e cem respondem.
Um salto, garras abertas, e acabou.
Quem sangra não consegue se esconder da matilha.
A mata inteira corre na mesma direção.
Antes da razão, havia isto.
Ainda tropeça nas patas, mas já rosna sério.`,
  Híbridos: `Coaxa de dia, voa à noite e assusta sempre.
Leva um golpe e aprende a não sentir o próximo.
Fugiu da gaiola e ficou inteligente demais.
Ainda não decidiu quantas cabeças quer ter.
Não se sente em casa na terra nem no mar, e briga nos dois.
Mergulha gritando, com garras do tamanho de foices.
Meio águia, meio leão, sem dono e sem ninho.
Saiu do labirinto. Agora o labirinto é o mundo.
Já usou tantos rostos que esqueceu o primeiro.
Comanda a galope e nunca olha para trás.
Leão, asas e ferrão. Alguém exagerou.
Faz uma pergunta só. Ninguém gostou da resposta errada.
Três cabeças, três opiniões e uma fome.
Cada rosto é de uma fera que ela já venceu.
Dói um pouco. Depois fica muito mais forte.
Uma peça nova para um corpo velho.
Atrás da porta trancada, algo aprendeu a abrir portas.
O fim de todos os testes. Funcionou bem demais.
As regras da natureza, rasgadas ao meio.
Ninguém planejou. Mas está vivo, e está com fome.`,
  Insetoides: `Carrega cinquenta vezes o próprio peso e pede mais.
Constrói, limpa e chama as irmãs. Nunca está só.
Sua casca já parou flechas, pedras e uma carroça.
O zumbido avisa. A ferroada confirma.
Parece parado. Lá dentro, tudo está mudando.
Sua teia é tão fina que o inimigo só percebe tarde.
Parece rezar. Está escolhendo onde cortar.
Defende o ninho em bando e nunca pergunta o motivo.
Brilha como joia, e muitos ladrões se arrependeram.
Cem pernas, todas na sua direção.
Só voa em noite clara, e o enxame a segue como a uma estrela.
Chegam como nuvem e deixam o campo vazio.
Rei debaixo da areia. A cauda decide quem passa.
Mãe de milhões. Cada filho ouve sua voz ao mesmo tempo.
O casulo se abre, e quem sai não é quem entrou.
O ar inteiro começa a picar.
Um cheiro no vento, e a colmeia inteira obedece.
Primeiro uma, depois mil, depois tudo.
Não há céu, não há chão. Só asas.
Pequena e faminta. Vai crescer.`,
};
const LENDA = {};
for (const cl in LENDAS) LENDAS[cl].split('\n').forEach((t, i) => { LENDA[i === 19 ? CLASSE[cl].ficha : CLASSE[cl].deck[i]] = t; });
// O que cada tipo de carta faz ao ser jogado, em uma frase.
const TIPO_EXPLICA = { criatura: 'Fica em pé no local e soma a força dela.', lendária: 'A mais poderosa da classe. Fica em pé no local e soma a força dela.', feitiço: 'Faz o efeito na hora e sai do jogo.', combo: 'Magia forte, que só funciona com a criatura pedida em jogo.', reação: 'Usada depois da revelação, com a mana que sobrou, em um local onde o oponente jogou.', clima: 'Troca o clima da partida para os dois jogadores.', campo: 'Troca o local onde você jogar por este.' };
