// As 8 cartas extras de cada classe: 5 criaturas, 2 feitiços e 1 reação. O deck continua com 21; estas ampliam a escolha.
// Primeira linha: nome do segundo deck da classe | como ele joga. Demais: nome|custo|força|efeitos|criatura que melhor combina com o feitiço|altura/peso/v|história.
const NOVAS = {
'Elfos': `Mata Fechada|Dominar os terrenos da floresta e trancar locais.
Lince da Névoa|1|2|C casa 2||0.8/28|Some entre as árvores e só aparece quando a caça já terminou.
Falcoeira de Prata|2|3|K Ímpeto;C marca 1||1.73/57|O falcão dela vê o exército inimigo dois dias antes da floresta.
Druida da Raiz Funda|3|5|C inimigo 1||1.82/70|Enterra os pés no chão e fala com todas as árvores ao mesmo tempo.
Guardiã dos Portais|4|8|R tranca||1.85/68|Sela as trilhas da floresta. Quem insiste anda em círculos até desistir.
Unicórnio Ancestral|5|7|K Escudo;R limpa||2.4/700|Só aparece quando a floresta corre perigo de verdade.
Véu de Folhas|2|-|R escudos|||Milhares de folhas giram no ar e param qualquer lâmina.
Contra-Flecha|3|r|R fereU 4|||Ela espera o inimigo aparecer. Só precisa de um instante.
Caça ao Luar|3|-|R marca;R cacaM 2|Falcoeira de Prata||O falcão marca o alvo, e a lua mostra o caminho.`,
'Fadas': `Roda das Trapaças|Bagunçar a mão e a mesa do oponente.
Traquinas do Sótão|1|1|D caro 2||0.25/0.8/v|Quando alguém a pega, descobre que segurava só uma carta.
Ladra de Sombras|2|2|R taxa 1||0.5/1/v|Rouba a sombra das pessoas, e elas ficam lentas o dia inteiro.
Mariposa de Cristal|3|2|K Escudo;G queima 1||0.9/3/v|Suas asas refletem mentiras e quebram feitiços.
Sapo Encantado|3|2|R espelho||0.6/9|Já foi príncipe, ladrão e bispo. Prefere ser sapo.
Juíza das Flores|5|4|R devolve;R fraca 2||0.7/2/v|Todo acordo quebrado no jardim passa pelo tribunal dela.
Chuva de Purpurina|1|-|R fraca 1;R barato 1|||Gruda em tudo e deixa todo mundo um pouco mais corajoso.
Riso no Escuro|2|r|R moveU|||Você segue a risada e, quando percebe, está em outro lugar.
Festa Sem Fim|3|-|R tranca;R aqui 2|Sapo Encantado||Quem entra na dança só sai quando a fada deixar.`,
'Silvanos': `Bosque que Anda|Criar brotos e fortalecer todos eles.
Esquilo de Bolota|1|1|R cria 1||0.3/0.6|Esquece onde enterrou as sementes. Por isso a floresta cresce.
Raizeiro|2|4|D cria 2||1.1/70|Corte um, e dois nascem no mesmo buraco.
Cervo de Galhos|3|6|K Ímpeto;C casa 2||2.2/260|Seus chifres florescem no caminho certo.
Pastora de Brotos|4|3|C tropa 1;R cria 2||2/110|Conhece cada muda pelo nome e canta para todas crescerem.
Árvore dos Mil Olhos|5|5|R fere 2;F cresce 1||18/42000|Nada acontece na floresta sem que ela veja.
Chuva Verde|2|-|R fraca 1;R tropa 1|||Cai uma vez por estação, e tudo que toca cresce.
Muro de Espinhos|2|r|R espinho 1;R escudo|||Ninguém plantou. Ele nasceu quando o inimigo chegou.
O Bosque Desperta|3|-|R criaL 2|Pastora de Brotos||Todas as árvores abrem os olhos ao mesmo tempo.`,
'Tritões': `Tempo Fechado|Lutar melhor sempre que há clima ativo.
Peixe-Voador|1|1|K Ímpeto;C clima 1||0.4/2/v|Salta da onda direto para a batalha.
Sentinela da Corrente|2|1|C mudou 1||1.95/100|Fica parado no fundo e sente o tempo mudar antes de todos.
Feiticeira das Marés|3|2|R fere 1;R fraca 1||1.75/64|Tira a força de um lado e entrega ao outro, como a maré.
Orca de Guerra|4|4|R salta;C casa 1||7/4800|Vestiu armadura uma vez e nunca mais aceitou tirar.
Leviatã de Coral|5|4|C clima 3||20/38000|Um recife inteiro cresceu nas suas costas enquanto ele dormia.
Vento Sul|1|-|R favoravel;R fraca 1|||Os marinheiros rezam por ele. Os inimigos, contra.
Redemoinho|2|r|R moveU;R tranca|||O mar abre a boca e engole o caminho de volta.
Canção da Tempestade|3|-|R chuva 1;R todos 1|Feiticeira das Marés||Ela canta uma nota, e o céu responde.`,
'Krakens': `Naufrágio|Sacrificar pequenos para trazer os gigantes.
Ouriço-Bomba|1|1|D fere 3||0.5/6|Não toque. É sério.
Isca Viva|2|3|D compra 2||0.7/8|Nada devagar de propósito.
Arraia Sombria|3|6|K Ímpeto;C so 2||6/1500|Passa por cima do navio, e a lua se apaga.
Náutilo Colossal|4|4|K Escudo;F cresce 1||9/8000|Sua concha guarda o eco de mares que já secaram.
Besta do Naufrágio|5|5|R sac 4||24/60000|Veste os navios que afundou.
Maré Negra|2|-|R sac 0;R energia 3|||O mar cobra antes de entregar.
Puxão das Profundezas|3|r|R mataU 4|||Um segundo na superfície, e depois só bolhas.
Frota Perdida|4|-|R criaL 3|Besta do Naufrágio||Os navios afundados voltam, e não estão vazios.`,
'Nagas': `Abraço Lento|Enfraquecer o lado inimigo sem parar.
Serpente de Jade|1|1|D ven 2||0.6/4|Estátua até alguém encostar.
Vigia do Poço|2|6|R tranca||2/140|Ninguém bebe dessa água sem pagar.
Alquimista de Venenos|3|2|R aqui 1 *ven||1.9/130|Prova cada frasco antes de vender. Já não sente gosto de nada.
Cobra de Duas Cabeças|4|3|R fere 2;R queima 1||3/320|Uma cabeça morde, a outra pede desculpas e morde também.
Imperador Escamado|5|4|C inis 1;C ven 1||4.5/900|Governou mil anos antes da Coroa e acha que ela lhe pertence.
Banho de Peçonha|2|-|R aqui 1;R ven 1|||As lâminas saem verdes e famintas.
Bote da Serpente|2|r|R mataU 3|||Mais rápido que o medo.
Olhar de Pedra|4|-|R cala;R venT 1|Medusa Exilada||Quem encara aprende a ficar quieto para sempre.`,
'Alienígenas': `Colônia Avançada|Montar uma frota de clones.
Pulga Orbital|1|4|K Ímpeto||0.2/0.3/v|Cabe em um dedal e salta entre duas luas.
Incubadora|2|3|R cria 2||1.5/200|Aqueça por três minutos e afaste-se.
Colono Mental|3|2|C por fichas 1||1.6/40|Um pensa. Os outros já fizeram.
Devorador de Luz|4|3|R suga 3||3.5/600/v|Onde ele passa, as estrelas ficam mais fracas.
Arauto do Vazio|5|8|R clona;C casa 2||3/300/v|Anuncia a chegada de algo que ainda não tem nome.
Cópia Barata|2|-|R cria 1;R barato 1|||Quase igual. Ninguém repara no terceiro olho.
Escudo de Plasma|2|r|R escudos;R aqui 1|||Brilha uma vez e o impacto vira cor.
Exército de Clones|3|-|R criaL 1;R tropa 1|Colono Mental||Mil soldados e uma só ideia.`,
'Autômatos': `Linha de Montagem|Encher um local de peças que se fortalecem.
Rato de Corda|1|3|R barato 1||0.2/1|Gire a chave três vezes e guarde o queijo.
Bomba Ambulante|2|5|D chuva 2||0.8/60|Foi feita para um único passeio.
Soldador Incansável|3|4|R aqui 1||2.1/380|Trabalha dia e noite. Ninguém lembrou de desligá-lo.
Guindaste Vivo|4|6|R empurra||8/9000|Pega, levanta e coloca você em outro lugar.
Titã Remendado|5|6|K Escudo;C por aliado 1||7/22000|Feito das sobras de cem batalhas.
Óleo Novo|1|-|R fraca 2|||Um pingo na engrenagem certa muda tudo.
Alarme|2|r|R cria 1;R escudo|||O sino toca, e as portas da fábrica se abrem.
Montagem Final|4|-|R aqui 2|Soldador Incansável||A última peça se encaixa. O chão começa a tremer.`,
'Cronomantes': `Fim dos Tempos|Esperar os últimos turnos e virar o jogo.
Pardal do Meio-Dia|1|2|D compra 1||0.15/0.05/v|Canta sempre à mesma hora, mesmo quando a hora não existe.
Guardião do Calendário|2|1|R eu 3 tarde||1.7/68|Sabe em que dia tudo termina, e se prepara.
Gêmea de Amanhã|3|2|R gemeo 2||1.7/60|Veio de um dia à frente para avisar a si mesma.
Relógio de Guerra|4|3|R tranca;F cresce 1||4/5000|Cada batida dele é um golpe.
Dragão do Tempo|5|4|R longe 4 tarde||16/20000/v|Nasceu ontem e já é mais velho que o mundo.
Hora Extra|1|-|R energia 2|||Um pouco mais de tempo sempre cobra depois.
Volta no Tempo|3|r|R devolveU;R barato 1|||Você jura que já viu esse ataque. E viu.
Último Segundo|4|-|R todos 2 tarde|Relógio de Guerra||Entre o tique e o taque, ainda cabe uma vitória.`,
'Humanos': `Exército do Povo|Muitos soldados pequenos lutando juntos.
Tambor da Tropa|1|1|R aqui 1 form||1.6/58|Enquanto o tambor toca, ninguém recua.
Padeira da Guerra|2|4|R energia 1 form||1.63/68|Alimenta duzentos soldados com um forno só.
Lanceiros da Ponte|3|2|C por fichas 1||1.75/80|Seguraram a ponte por três dias. Ainda estão lá.
Capelã do Exército|4|4|K Escudo;R limpa||1.7/66|Reza de olhos abertos e com o escudo erguido.
Aríete do Povo|5|7|R mata 5||5/3500|Construído em uma noite com portas de cem casas.
Banquete da Vila|2|-|R tropa 1;R fraca 1|||A guerra espera quando a mesa é grande.
Formação Tartaruga|2|r|R escudos;R aqui 1|||Escudo com escudo, ombro com ombro.
Levante Popular|4|-|R criaL 2;R fraca 2|Padeira da Guerra||Vieram com foices, panelas e muita raiva.`,
'Anões': `Muralha de Pedra|Escudos e resistência no próprio terreno.
Toupeira de Carga|1|4|D compra 1||0.7/40|Cava torto, mas sempre encontra alguma coisa.
Sentinela da Mina|2|3|K Escudo;C esq 2||1.3/85|Trabalha no escuro e conhece cada pedra pelo som.
Engenheira de Pólvora|3|5|R sopro 2||1.28/72|Mede a pólvora no olho. No que ainda funciona.
Urso Encouraçado|4|7|C casa 2||2.6/700|Os anões fizeram a armadura. Ele escolheu o elmo.
Colosso da Forja|5|8|K Escudo;R forte 1||6/14000|Tem fogo no peito e martelos no lugar das mãos.
Barril de Cerveja|1|-|R fraca 1;R barato 1|||Coragem líquida, safra especial.
Porta Trancada|2|r|R tranca;R escudo|||Três toneladas de granito dizem não.
Fogo na Mina|4|-|R chuva 2|Engenheira de Pólvora||Todos correm. Menos ela, que está contando os segundos.`,
'Gigantes': `Avalanche Viva|Chegar cedo com mana extra e esmagar.
Iaque Lanudo|1|2|D energia 2||2/600|Carrega a casa inteira de um gigante sem reclamar.
Quebra-Gelo|2|4|R quebra;R fere 1||3.4/800|Abre estradas com a testa.
Xamã da Nevasca|3|5|R chuva 1 clima||3.5/850|Sopra devagar, e o vale inteiro fica branco.
Mamute de Guerra|4|7|K Ímpeto;R esmaga 2||4.2/8000|Quando ele corre, é tarde para sair da estrada.
Sentinela da Montanha|5|7|R tranca||14/30000|Sentou para descansar. Virou montanha. Agora levantou.
Pedra Rúnica|2|-|R forte 2;R energia 1|||Pesada demais para homens e leve demais para gigantes.
Muro de Neve|2|r|R fereU 1;R tranca|||Em um instante havia uma estrada.
Avalanche|4|-|R esmaga 2;R chuva 1|Xamã da Nevasca||Começa com um sussurro.`,
'Anjos': `Vigília Eterna|Escudos em tudo e cartas que não caem.
Pomba da Paz|1|1|D escudos||0.3/0.4/v|Leva a trégua no bico e uma lâmina escondida na asa.
Escudeira Celeste|2|4|R escudo||1.8/66/v|Carrega o escudo dos outros antes do seu.
Anjo do Silêncio|3|5|R cala;R caro 1||2/85/v|Quando ele chega, até a guerra fala baixo.
Carruagem Solar|4|7|K Ímpeto;R chama 1||3/1200/v|Puxa o amanhecer quando ele se atrasa.
Sentinela dos Portões|5|7|K Escudo;C esq 3||3.2/260/v|Guarda os portões do céu e nunca pediu descanso.
Hino da Manhã|2|-|R aqui 1;R limpa|||Uma voz começa, e o céu inteiro continua.
Asa Protetora|2|r|R escudos|||Penas mais duras que o aço.
Exército da Luz|4|-|R criaL 2;R escudos|Escudeira Celeste||O horizonte clareia, e não é o sol.`,
'Demônios': `Leilão de Almas|Cartas que rendem mais quando morrem.
Fogo-Fátuo|1|3|D compra 1||0.3/0.1/v|A última luz de alguém que assinou sem ler.
Bode Expiatório|2|4|D fere 4||1.1/60|A culpa é sempre dele, e ele cobra caro por isso.
Leiloeiro do Inferno|3|5|R sac 2;R compra 1||1.9/88|Dou-lhe uma, dou-lhe duas, vendida.
Gárgula Rubra|4|8|K Escudo;C casa 1||2.2/900/v|Dorme de dia nos telhados. É noite agora.
Legião Acorrentada|5|8|D cria 3;R fere 2||3/700|Quebre as correntes e verá quantos são.
Juros Altos|1|-|R sac 0;R forte 3|||Todo mês, um pouco mais.
Cláusula Oculta|2|r|R caro 2;R fereU 1|||Estava na última linha, em letras bem pequenas.
Liquidação Total|3|-|R sac 0;R chuva 2|Leiloeiro do Inferno||Tudo deve queimar.`,
'Mortos-Vivos': `Marcha dos Ossos|Trocar cartas pequenas por força.
Rato da Peste|1|4|D fere 2||0.25/0.5|Morreu no navio e continuou a viagem.
Cão Esquelético|2|5|K Ímpeto;D enterra 2||0.8/15|Ainda busca o osso. É dele mesmo.
Boticária da Cripta|3|8|R barato 1;D compra 1||1.65/50|Cura quase tudo, menos a morte. Essa ela aproveita.
Carruagem Fúnebre|4|6|R enterra 3;R compra 1||2.6/1400|Só faz viagens de ida, e às vezes volta.
Dragão de Ossos|5|11|C cem 1||15/9000/v|Caiu faz mil anos e ainda não aceitou.
Velório|2|-|R sac 0;R compra 2|||Chore baixo. Eles escutam.
Mãos da Cova|2|r|R fereU 2;R cria 1|||O chão segura quem anda distraído.
Levantai-vos|4|-|R revive;R todos 1|Boticária da Cripta||Duas palavras, e a terra se mexe.`,
'Dragões': `Ninho em Chamas|Encher o ninho de ovos e proteger todos.
Dragonete de Bolso|1|1|K Ímpeto;C casa 1||0.3/2/v|Dorme no bolso e acende o cachimbo do dono.
Chocadeira de Lava|2|1|P criaL 2||1.8/260|Mantém os ovos aquecidos e os ladrões também.
Cavaleira de Dragões|3|2|R chama 2||1.76/70|Não domou o dragão. Foi escolhida por ele.
Dragão de Obsidiana|4|3|K Escudo;R tesouro 1||9/15000/v|Suas escamas cortam a espada que tenta cortá-las.
Hidra Vulcânica|5|4|R chuva 1;D fere 3||12/26000|Cada cabeça acha que a outra é o problema.
Moeda de Ouro|1|-|R energia 1;R fraca 1|||Falta uma no tesouro, e o dragão já sabe.
Batida de Asas|2|r|R moveU|||Um só bater de asas, e a colina fica vazia.
Ninhada Furiosa|3|-|R cria 3|Chocadeira de Lava||Os ovos racham todos na mesma noite.`,
'Elementais': `Olho da Tormenta|Mudar o clima e ganhar com ele.
Floco Cortante|1|1|R fere 1 *mudou||0.1/0.01/v|Pequeno, lindo e afiado.
Lobo de Areia|2|2|C casa 2||1.2/90|Some com o vento e volta com a duna.
Fênix de Cinzas|3|3|D volta 3||2/12/v|Terminou em cinzas mil vezes. Nenhuma foi a última.
Tartaruga-Ilha|4|3|K Escudo;C clima 1||30/500000|Há uma aldeia nas costas dela, e ninguém percebeu.
Senhor dos Raios|5|5|R fere 3 clima||6/400/v|Chega sempre alguns segundos antes do trovão.
Céu Aberto|1|-|R favoravel|||As nuvens obedecem, mesmo de má vontade.
Parede de Fogo|2|r|R espinho 2|||Quem passa correndo passa em brasas.
Fúria do Clima|4|-|R praga 1;R todos 1|Senhor dos Raios||Sol, neve, raio e vento, todos no mesmo minuto.`,
'Gênios': `Mil e Uma Cartas|Comprar muito e baratear a mão.
Besouro de Lápis-Lazúli|1|1|D compra 1||0.1/0.05/v|Joia de dia, mensageiro de noite.
Guarda do Palácio|2|2|K Escudo;B eu 1||2/120|Jurou proteger a porta. Esqueceram de dizer qual.
Encantador de Tapetes|3|2|R barato 1;R compra 1||1.75/72|Assobia, e a sala inteira levanta voo.
Esfinge de Vidro|4|3|R eu 3 cheia||3/2500|Quem erra a resposta vê o próprio reflexo para sempre.
Gênio da Tempestade|5|5|R fere 2;R tranca||8/700/v|Passou mil anos em uma garrafa. Acumulou opiniões.
Bazar da Meia-Noite|2|-|R compra 1;R barato 1|||Vende de tudo, menos arrependimento.
De Volta à Garrafa|3|r|R devolveU|||O desejo tinha prazo de validade.
Tapete Mágico Real|3|-|R todos 1;R energia 1|Encantador de Tapetes||Cabem dez, se ninguém olhar para baixo.`,
'Animalescos': `Lua Cheia|Atacar no mesmo local que o inimigo.
Lebre Veloz|1|2|K Ímpeto;C inimigo 1||0.6/5|Já chegou, já olhou e já voltou para contar.
Hiena Risonha|2|3|R eu 1 *ferida||0.9/60|Ri antes da piada, e ninguém gosta da piada.
Coruja Vidente|3|2|R compra 1;R caro 1||0.8/4/v|Gira a cabeça e vê o turno que vem.
Lobisomem|4|3|C tarde 4||2.4/260|De dia conserta sapatos. De noite, não.
Rei Leão de Pedra|5|6|K Escudo;I aqui 1||4/6000|Estátua por mil anos, até alguém ameaçar a savana.
Marcar Território|1|-|R fraca 1;R escudo|||Garras na árvore, aviso dado.
Emboscada Noturna|2|r|R fereU 2;R fraca 1|||Dois olhos no escuro. Depois, vinte.
Uivo da Lua Cheia|3|-|R todos 1;R forte 2|Lobisomem||Todos respondem. Até quem não é lobo.`,
'Híbridos': `Experimento 21|Copiar e misturar o melhor de cada lado.
Coelho-Escorpião|1|4|D ven 1||0.4/3|Fofo até a página dois.
Lagarto-Pavão|2|4|R cala||1.2/45|Abre a cauda, e o inimigo esquece por que veio.
Ursoruja|3|4|R eu 2 so||2.6/500|Ninguém sabe quem teve essa ideia. Todos fogem dela.
Pégaso Sombrio|4|7|K Ímpeto;R fere 2||2.3/480/v|Fugiu do estábulo e do livro de regras.
Quimera Alfa|5|6|K Escudo;R clona||3.4/1100|A primeira a dar certo. A última a obedecer.
Soro Verde|1|-|R muta|||Efeitos colaterais: escamas, asas e bom humor.
Camuflagem|2|r|R escudos|||Onde estava o bando, agora há só folhas.
Mistura Proibida|4|-|R rouba 6|Ursoruja||A placa dizia para não juntar os frascos.`,
'Insetoides': `Ninho Subterrâneo|Larvas por todo lado e força em número.
Pulgão|1|1|D cria 1||0.2/0.3|Pequeno, doce e sempre acompanhado.
Babá das Larvas|2|1|C por fichas 1||1.3/55|Cuida de oitocentas crianças e sabe o nome de todas.
Vaga-Lume Guia|3|2|R mao 1;R criaL 1||0.8/6/v|Acende o caminho para as irmãs que ainda não chegaram.
Tatuzão Blindado|4|3|K Escudo;R cria 1||2.2/900|Vira uma bola e resolve o problema rolando.
Vespa Imperatriz|5|4|K Ímpeto;R queima 1 *fichas||2.4/140/v|Perdeu a colmeia e tomou outras três.
Mel de Âmbar|1|-|R fraca 1;R escudo|||Um gole cura. Dois prendem para sempre.
Túnel Secreto|2|r|R calaU|||O chão cede, e a saída fica longe.
Mil Ferroadas|5|-|R praga 1;R fere 2|Vespa Imperatriz||A primeira dói. Depois ninguém conta mais.`,
};
