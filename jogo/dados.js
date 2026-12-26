// As 21 classes. Cada deck tem 21 cartas: 14 criaturas, 3 feitiços, 2 reações, 1 clima e 1 terreno.
// Linha de carta: nome|custo|força|efeitos  (força "-" = feitiço, "r" = reação; 5º item = criatura que melhor combina com o feitiço; só orienta o segundo deck, não é exigência)
// Efeitos: "R" ao revelar, "C" contínuo, "F" fim de turno, "D" ao ser destruída, "K" palavra-chave. O texto da carta é gerado a partir do código em regras.js.
const FAMILIAS = [
  { n: 'Raiz', campo: 'Floresta Ancestral', clima: 'Névoa', fen: 'Labirinto Verde', cor: ['#2f7d3b', '#a8d65c'] },
  { n: 'Maré', campo: 'Fossa Abissal', clima: 'Tempestade', fen: 'Maremoto', cor: ['#0b5f8a', '#4fd0d6'] },
  { n: 'Estrela', campo: 'Cratera Estelar', clima: 'Chuva de Meteoros', fen: 'Portal Estelar', cor: ['#3b3fa8', '#b9a8ff'] },
  { n: 'Reino', campo: 'Cidadela de Ferro', clima: 'Sol Pleno', fen: 'Era de Ouro', cor: ['#a8702a', '#ffd98a'] },
  { n: 'Véu', campo: 'Catedral do Crepúsculo', clima: 'Lua de Sangue', fen: 'Eclipse do Juízo', cor: ['#6b2a6e', '#f0b3d9'] },
  { n: 'Chama', campo: 'Vulcão Desperto', clima: 'Calor Abrasador', fen: 'Erupção', cor: ['#b8321f', '#ffb03a'] },
  { n: 'Presa', campo: 'Savana Selvagem', clima: 'Lua de Sangue', fen: 'Noite da Caçada', cor: ['#8a4a22', '#f2c24b'] },
];
const CLIMAS = {
  'Sol Pleno': 'No fim do turno, a carta mais fraca de cada jogador recebe +1.',
  'Tempestade': 'No fim do turno, um raio tira 1 da carta mais forte em jogo.',
  'Nevasca': 'Cartas de custo 1 têm -1 de força.',
  'Névoa': 'Cartas não podem ser destruídas.',
  'Lua de Sangue': 'Quando uma carta é destruída, a mais forte do dono dela recebe +2.',
  'Calor Abrasador': 'Efeitos que tiram força tiram 1 a mais.',
  'Chuva de Meteoros': 'No fim do turno, um meteoro tira 2 de uma carta sorteada.',
};
const CAMPOS = {
  'Floresta Ancestral': 'No fim do turno, a carta mais fraca de cada lado aqui recebe +1.',
  'Fossa Abissal': 'Cartas de custo 5 ou mais têm +2 aqui.',
  'Cratera Estelar': 'A primeira carta que cada jogador revela aqui compra 1 carta.',
  'Cidadela de Ferro': 'Cartas de custo 2 ou menos têm +1 aqui.',
  'Catedral do Crepúsculo': 'Quando uma carta é destruída aqui, as outras do mesmo lado recebem +2.',
  'Vulcão Desperto': 'No fim do turno 5, destrói a carta mais fraca de cada lado aqui.',
  'Savana Selvagem': 'Uma carta sozinha no seu lado tem +3.',
  'Ruínas Silenciosas': 'Sem efeito.',
  'Olho do Furacão': 'O bônus e a perda de força que o clima dá às cartas valem em dobro aqui. Raio e meteoro não mudam.',
  'Torre dos Ecos': 'Efeitos "Ao Revelar" de cartas acontecem duas vezes aqui.',
  'Pântano Esquecido': 'Cartas têm -1 aqui.',
  'Trono Vazio': 'Quem tiver mais cartas aqui recebe +3.',
  'Abrigo de Pedra': 'Cartas aqui não podem ser destruídas e ignoram todo efeito de clima.',
  'Ponte Quebrada': 'Só cabem 2 cartas por lado. As que já estavam aqui ficam.',
  'Arena dos Campeões': 'Só a carta mais forte de cada lado conta aqui, e vale o dobro.',
  'Espelho d’Água': 'No fim do turno 4, as cartas dos dois lados trocam de dono.',
  'Mercado Flutuante': 'Quem revela uma criatura aqui tem +1 de mana no próximo turno.',
  'Biblioteca Submersa': 'Quem usa um feitiço ou reação aqui compra 1 carta.',
  'Portal Instável': 'No fim do turno, a última carta que cada jogador revelou aqui vai para outro local.',
  'Campo de Treino': 'No fim do turno, a carta mais antiga de cada lado aqui recebe +1.',
  'Câmara do Silêncio': 'Efeitos "Ao Revelar" de criaturas não acontecem aqui.',
  'Cova Coletiva': 'Quando uma carta é destruída aqui, o dono dela compra 1 carta.',
  'Balança Antiga': 'Quem tiver menos cartas aqui recebe +3.',
  'Nascente Eterna': 'Cartas aqui não perdem força por efeitos.',
};
// Terreno de cada classe, a 21ª carta do deck. No deck da classe, toda carta tem +1 ali; em outro deck, só as da classe. O efeito extra só vale para o lado que tiver ao menos uma dessas cartas.
// classe: [nome, efeito, número, texto do efeito, texto curto para a mesa]. O efeito é aplicado em regras.js (forca, total, fimTurno, revela, destroi).
const TERRENOS = {
  Elfos: ['Cidade de Prata', 'marca', 1, 'A primeira criatura que o oponente revela aqui em cada turno fica marcada.', 'A 1ª inimiga do turno fica marcada.'],
  Fadas: ['Jardim Encantado', 'magia', 1, 'Quando você usa um feitiço ou reação aqui, compra 1 carta.', 'Usou magia aqui: compra 1 carta.'],
  Silvanos: ['Bosque Sagrado', 'cresce', 1, 'No fim do turno, sua carta mais fraca aqui recebe +1.', 'Fim do turno: a mais fraca ganha +1.'],
  Tritões: ['Palácio de Coral', 'mare', 1, 'Quando o clima muda, todas as suas cartas aqui recebem +1.', 'O clima mudou: suas cartas ganham +1.'],
  Krakens: ['Cemitério de Navios', 'arrasta', 4, 'No fim do turno 4, puxa para cá a carta inimiga mais fraca dos outros locais, e ela perde 2.', 'Fim do turno 4: puxa uma inimiga, com -2.'],
  Nagas: ['Templo da Serpente', 'veneno', 1, 'A primeira criatura que o oponente revela aqui em cada turno fica envenenada.', 'A 1ª inimiga do turno é envenenada.'],
  Alienígenas: ['Planeta Distante', 'abduz', 1, 'Uma vez por partida, quando o oponente revela uma criatura aqui, você recebe uma cópia dela na mão.', '1 vez: copia a inimiga revelada aqui.'],
  Autômatos: ['Fundição Eterna', 'monta', 2, 'Cada criatura que você revela aqui recebe +2.', 'Criatura revelada aqui ganha +2.'],
  Cronomantes: ['Templo do Tempo', 'mana', 1, 'No fim do turno, você ganha +1 de mana para o próximo turno.', 'Fim do turno: +1 de mana no próximo.'],
  Humanos: ['Castelo da União', 'grupo', 3, 'Seu lado vale +3 se você tiver 3 ou mais cartas aqui.', 'Com 3 ou mais cartas: +3.'],
  Anões: ['Salão da Forja', 'runa', 1, 'Toda força que suas cartas recebem aqui por efeito vem com 1 a mais.', 'Cada bônus de força aqui vem com +1.'],
  Gigantes: ['Pico Gelado', 'pesado', 4, 'Suas cartas de custo 4 ou mais têm +2 a mais aqui.', 'Custo 4 ou mais: +2 a mais.'],
  Anjos: ['Palácio das Nuvens', 'escudo', 0, 'No fim do turno, sua carta mais fraca aqui ganha Escudo.', 'Fim do turno: Escudo na mais fraca.'],
  Demônios: ['Fortaleza Infernal', 'pacto', 2, 'Quando uma carta sua é destruída aqui, sua carta mais forte em jogo recebe +2.', 'Perdeu uma aqui? A mais forte ganha +2.'],
  'Mortos-Vivos': ['Cemitério sem Paz', 'levanta', 5, 'No fim do turno 5, sua criatura destruída mais forte volta para cá.', 'Fim do turno 5: uma destruída volta.'],
  Dragões: ['Covil do Tesouro', 'tesouro', 2, 'No fim do turno, cada mana que sobrou, até 2, dá +1 à sua carta mais forte aqui.', 'Mana que sobra vira força, até +2.'],
  Elementais: ['Encontro dos Elementos', 'ciclo', 4, 'Seu lado vale +1 para cada vez que o clima mudou na partida, até +4.', '+1 por mudança de clima, até +4.'],
  Gênios: ['Palácio do Oásis', 'mao', 4, 'Seu lado vale +2 se você tiver 4 ou mais cartas na mão.', 'Com 4 ou mais na mão: +2.'],
  Animalescos: ['Desfiladeiro da Alcateia', 'duelo', 2, 'No fim do turno, se você e o oponente revelaram criaturas aqui, sua carta mais forte aqui recebe +2.', 'Os dois jogaram aqui: a mais forte ganha +2.'],
  Híbridos: ['Laboratório Tomado', 'mistura', 4, 'Seu lado vale +4 se você tiver cartas de 2 ou mais custos diferentes aqui.', 'Com 2 custos diferentes: +4.'],
  Insetoides: ['Colmeia de Âmbar', 'larva', 3, 'No fim dos turnos 3 e 5, nasce uma Larva no seu lado, se houver vaga.', 'Turnos 3 e 5: nasce uma Larva.'],
};
const DECKS = [
{ n: 'Elfos', f: 0, fav: 'Névoa', hos: 'Calor Abrasador', estilo: 'Precisão à distância', traco: 'Mira', tt: 'Em cada turno, a primeira carta que perder força por um efeito seu perde 1 a mais.', ficha: 'Broto', c: `
Vigia do Orvalho|1|3|R marca
Batedora do Musgo|1|3|K Ímpeto;R marca
Aprendiz de Arqueira|1|2|R eu 2 marca
Guarda da Copa|2|4|R zera
Tecelã de Folhas|2|2|R escT
Corredor do Vento|2|3|K Ímpeto;R salta
Cantor da Lua Verde|3|5|C ferida 1
Duelista de Marfim|3|4|R fere 3 marca
Cavaleira do Cervo|3|4|K Escudo
Mestra dos Arcos|4|4|R marcaT
Sábio Milenar|4|7|R compra 1 *marca
Guardião do Bosque|5|8|I fere 1
Sentinelas Gêmeas|5|6|R gemeo 4
Ilyra, a Última Flecha|6|6|R marcaT;R cacaM 2
Flecha Sussurrante|1|r|R marcaU;R fereU 1
Canto da Seiva|2|-|R compra 2
Emboscada Verde|2|r|R espinho 2
Chuva de Mil Flechas|3|-|R praga 1|Guarda da Copa
Tiro Perfeito|4|-|R abate|Mestra dos Arcos` },
{ n: 'Fadas', f: 0, fav: 'Névoa', hos: 'Tempestade', estilo: 'Truques e feitiços baratos', traco: 'Travessura', tt: 'Seus feitiços e reações custam 1 a menos.', ficha: 'Fagulha', c: `
Fada Ladina|1|2|K Ímpeto;R caro 1
Pirilampo Curioso|1|1|G eu 1
Colecionadora de Dentes|1|1|G barato 1
Tecelã de Sonhos|2|3|R cala
Duende Trapaceiro|2|3|R empurra
Dama das Pétalas|2|2|G fraca 1
Cavaleiro de Libélula|3|6|K Ímpeto;R tranca
Alquimista do Orvalho|3|5|R mao 1
Gêmeas do Espelho|3|3|R gemeo 3
Bruxa do Cogumelo|4|6|R sapo 3
Bailarina da Aurora|4|5|C viz 1
Guardiã do Anel|5|7|K Escudo;G aqui 1
Príncipe da Meia-Noite|5|7|R clona
Titânea, Rainha dos Enganos|6|7|R troca
Pó de Sono|2|r|R calaU;R tranca
Troca de Rostos|3|r|R devolveU
Pó de Estrelas|2|-|R maoF 3
Baile das Ilusões|3|-|R empurra;R cala|Dama das Pétalas
Pegadinha Real|4|-|R rouba 6|Duende Trapaceiro` },
{ n: 'Silvanos', f: 0, fav: 'Tempestade', hos: 'Calor Abrasador', estilo: 'Crescer turno a turno', traco: 'Raízes', tt: 'No fim do turno, sua carta mais fraca recebe +1.', ficha: 'Mudinha', c: `
Broto Teimoso|1|0|F cresce 1
Semente Errante|1|0|K Ímpeto;R criaL 1
Musgo Andante|1|1|
Flor Carnívora|2|2|R devora 2
Espinheiro|2|2|K Escudo;I queima 1
Cogumelo Gigante|2|2|P cria 2
Dríade Paciente|3|0|P forte 3
Trepadeira Faminta|3|2|C inimigo 1;F cresce 1 so
Urso de Casca|3|3|F cresce 1 so
Ent do Pântano|4|3|P eu 4
Mãe das Vinhas|4|3|F tropa 1
Sequoia Desperta|5|5|F cresce 2
Jardim Ambulante|5|5|R cria 3
Carvalho-Avô|6|7|C imune;F cresce 1
Adubo Vivo|1|r|R forte 1;R fraca 1
Prisão de Cipós|2|r|R fereU 2;R tranca
Primavera Súbita|3|-|R todos 1
Floresta em Marcha|4|-|R tropa 2;R aqui 1|Broto Teimoso
Raízes Profundas|4|-|R dobra|Ent do Pântano` },
{ n: 'Tritões', f: 1, fav: 'Tempestade', hos: 'Chuva de Meteoros', estilo: 'Surfar as mudanças de clima', traco: 'Correnteza', tt: 'Sempre que o clima muda, sua carta mais fraca recebe +2.', ficha: 'Peixinho', c: `
Mensageiro das Ondas|1|1|K Ímpeto;V eu 2
Coletora de Pérolas|1|1|W compra 1
Cavalo-Marinho|1|1|W eu 1
Guardiã do Recife|2|2|C imune
Lanceiro da Maré|2|1|R empurra
Cantora de Conchas|2|3|R eu 3 clima
Domador de Arraias|3|4|R surfa 2
Sacerdotisa da Espuma|3|1|W aqui 1
Mergulhador de Elite|3|5|R salta;V eu 3
Capitão do Coral|4|3|R chama 1
Tubarão de Guerra|4|4|K Ímpeto;R fere 2 ini
Profeta da Chuva|5|4|R favoravel
Guarda Real do Abismo|5|8|K Escudo;C so 2
Nerissa, Voz do Oceano|6|7|R empurra;W todos 1
Onda de Retorno|3|r|R devolveU
Bênção do Coral|1|-|R surfa 3
Correnteza Fria|2|r|R moveU
Maré Viva|4|-|R chuva 2|Lanceiro da Maré
Coro dos Mares|3|-|R climaR;R todos 1|Cantora de Conchas` },
{ n: 'Krakens', f: 1, fav: 'Tempestade', hos: 'Sol Pleno', estilo: 'Poucas cartas, todas enormes', traco: 'Profundezas', tt: 'Suas cartas de custo 5 ou mais custam 1 a menos e têm +1 de força.', ficha: 'Tentáculo', c: `
Lula Vampira|1|1|K Ímpeto;R suga 1
Polvo Espião|1|2|R adianta 1
Ovo das Profundezas|1|1|M cresce 1
Tentáculo Errante|2|4|R puxa 1
Água-Viva Gigante|2|4|I queima 1
Peixe-Lanterna|2|4|R energia 1
Caranguejo Titã|3|6|K Escudo
Moreia Ancestral|3|5|R devora 3
Devorador de Navios|4|5|R devoraA
Lula das Fendas|4|8|
Baleia Fantasma|5|9|D volta 2
Hidra dos Mares|5|7|D criaL 2
Serpente do Mundo|6|10|C inimigo 1
Ghorruum, o Fundo do Mar|6|9|C imune;C inis 1
Abraço Esmagador|2|r|R fereU 2;R caro 1
Tinta Negra|1|r|R escudos
Pressão Abissal|3|-|R esmaga 2
O Mar se Abre|4|-|R puxa 2;R tranca|Tentáculo Errante
Banquete Submerso|3|-|R energia 3|Peixe-Lanterna` },
{ n: 'Nagas', f: 1, fav: 'Calor Abrasador', hos: 'Névoa', estilo: 'Veneno que não para', traco: 'Peçonha', tt: 'No fim do turno, a carta inimiga mais forte em jogo perde 1.', ficha: 'Filhote de Víbora', c: `
Víbora do Templo|1|0|K Ímpeto;R ven 1
Encantadora de Serpentes|1|1|
Ladrão de Escamas|1|1|R suga 1
Dançarina Venenosa|2|0|I ven 1
Coletor de Peçonha|2|2|C ven 1
Áspide Dourada|2|3|C inis 1
Sacerdote da Muda|3|4|R limpa;R fraca 1
Naja de Guerra|3|2|K Ímpeto;R ven 2
Lutador de Quatro Braços|3|5|R luta
Medusa Exilada|4|5|R cala;R tranca
Basilisco|4|3|R mata 4
Rainha das Areias|5|4|R venT 1
Constritora Imperial|5|4|K Escudo;F queima 1
Vashtra, Mãe das Presas|6|7|R venT 1;R agonia 1
Cuspe Ácido|1|r|R venU 2
Troca de Pele|2|r|R limpa;R aqui 1
Nuvem Tóxica|3|-|R venT 1
Ninho de Víboras|4|-|R cria 2;R chuva 1|Encantadora de Serpentes
Mordida Fatal|3|-|R agonia 3|Naja de Guerra` },
{ n: 'Alienígenas', f: 2, fav: 'Chuva de Meteoros', hos: 'Tempestade', estilo: 'Copiar e abduzir', traco: 'Estranheza', tt: 'No início do turno 4, copia para sua mão a carta mais forte da mão inimiga, com custo 1 a menos.', ficha: 'Clone', c: `
Sonda Curiosa|1|1|R abduz
Drone de Coleta|1|1|K Ímpeto;R taxa 1
Larva Estelar|1|1|M cresce 1
Batedor de Zeta|2|1|R clona
Tradutor Universal|2|2|R absorve
Parasita Mental|2|2|R suga 2
Cientista de Órion|3|3|R abduzT
Metamorfo|3|1|R espelho
Guarda da Nave|3|3|K Escudo;R caro 1
Hipnotizador Cinzento|4|3|R rouba 3
Ceifador de Mundos|4|3|R descarta
Nave-Mãe|5|4|R criaL 2
Titã Biomecânico|5|6|R gemeo 5
O Observador|6|6|R rouba 6
Raio de Abdução|3|r|R devolveU
Sinal Cósmico|1|-|R compra 1
Campo de Gravidade|2|r|R moveU
Invasão Silenciosa|4|-|R rouba 7|Batedor de Zeta
Colheita Planetária|3|-|R mao 2;R fere 2|Cientista de Órion` },
{ n: 'Autômatos', f: 2, fav: 'Nevasca', hos: 'Tempestade', estilo: 'Peças que se encaixam', traco: 'Montagem', tt: 'Uma carta revelada onde você já tem outra recebe +1.', ficha: 'Engrenagem', c: `
Parafuso Vivo|1|2|C por aliado 1
Aranha de Engrenagens|1|2|A eu 1
Pombo-Correio de Lata|1|1|K Ímpeto;R salta
Sentinela de Latão|2|2|C imune
Mecânico-Chefe|2|3|A fraca 1
Lampião Ambulante|2|3|
Montador Duplo|3|3|R cria 1;A eu 1
Cão de Guarda a Vapor|3|4|I fere 1
Antena Central|3|3|C viz 1
Balista Automática|4|5|A queima 2
Forno Móvel|4|4|C aqui 1
Trem Blindado|5|7|K Escudo;R chama 2
Fábrica Viva|5|4|F cria 1
Colosso MK-VII|6|8|C cheio 3
Sobrecarga|2|r|R fereU 3
Peças de Reposição|1|r|R escudo;R fraca 1
Atualização Geral|3|-|R todos 1
Linha de Produção|3|-|R cria 2;R aqui 1|Montador Duplo
Fusão de Núcleos|4|-|R dobra|Sentinela de Latão` },
{ n: 'Cronomantes', f: 2, fav: 'Chuva de Meteoros', hos: 'Lua de Sangue', estilo: 'Mana e cartas adiantadas', traco: 'Ampulheta', tt: 'Você tem 1 de mana extra a partir do turno 3.', ficha: 'Eco', c: `
Aprendiz do Relógio|1|4|R adianta 1
Grão de Areia|1|2|M cresce 1
Mensageira do Ontem|1|1|K Ímpeto;P compra 1
Relojoeiro Cego|2|2|R energia 1
Duelista do Amanhã|2|3|P eu 3
Gato de Sete Eras|2|3|D volta 2
Colecionador de Minutos|3|4|P compra 2
Viajante Perdida|3|5|R barato 2
Guarda do Pêndulo|3|4|K Escudo;P escudos
Astrônoma do Fim|4|6|C tarde 3
Eco do Futuro|4|5|R repete
Paradoxo Vivo|5|6|F cresce 2
Juiz das Eras|5|7|R adianta 3
Aeon, Guardião das Horas|6|8|R revive
Rebobinar|3|r|R devolveU
Instante Congelado|2|r|R fereU 2;R tranca
Envelhecer|2|-|R fere 3
Laço Temporal|3|-|R repete;R energia 1|Relojoeiro Cego
Paradoxo|4|-|R repete;R aqui 1|Duelista do Amanhã` },
{ n: 'Humanos', f: 3, fav: 'Sol Pleno', hos: 'Nevasca', estilo: 'Número e união', traco: 'União', tt: 'Cada local com 5 cartas suas vale +3.', ficha: 'Soldado', c: `
Recruta da Muralha|1|2|C form 1
Camponesa Corajosa|1|3|R cria 1
Escudeiro|1|1|C por aliado 1
Capitã da Guarda|2|2|K Escudo;R fraca 2
Arqueiro da Torre|2|2|R fere 1
Ferreira da Vila|2|1|
Estandarte Real|3|1|C aqui 1
Cavaleiro Errante|3|3|K Ímpeto
Médica de Campo|3|4|R limpa;R fraca 1
General Veterano|4|5|R aqui 2 form
Milícia Popular|4|3|R cria 2
Paladina da Alvorada|5|5|C imune
Batalhão de Ferro|5|2|R criaL 2
Rainha Helena, a Unificadora|6|6|R todos 1;C form 2
Grito de Guerra|2|r|R escudo;R aqui 1
Convocação|2|r|R cria 2
Alistamento Geral|3|-|R enche
Muralha Humana|3|-|R cria 1;R aqui 1|Recruta da Muralha
Carga Final|4|-|R fere 1 *aliado;R aqui 1|Cavaleiro Errante` },
{ n: 'Anões', f: 3, fav: 'Nevasca', hos: 'Lua de Sangue', estilo: 'Melhorar as mesmas cartas', traco: 'Forja', tt: 'A primeira vez que uma carta sua recebe força em cada turno, recebe 1 a mais.', ficha: 'Lingote', c: `
Mineiro Teimoso|1|1|
Aprendiz de Forja|1|1|R fraca 1
Bode de Carga|1|1|K Ímpeto;R mao 1
Ferreiro das Profundezas|2|1|R maoF 2
Escudeiro de Pedra|2|2|C imune
Cervejeira|2|2|M cresce 1
Joalheiro de Runas|3|6|R forte 2
Guarda do Portão|3|4|K Escudo;I eu 1
Caçadora de Trolls|3|3|R longe 2
Mestre Armeiro|4|6|R mao 2
Aríete de Ferro|4|5|R zera
Golem de Runas|5|7|R lapida
Ancião da Montanha|5|6|C miudos 1
Borin Punho-de-Runa|6|8|C imune;R lapida
Martelo Rúnico|1|-|R forte 2
Cota de Mithar|2|r|R escudo;R fraca 2
Brasa Eterna|2|r|R espinho 2
Obra-Prima|3|-|R forte 5|Ferreiro das Profundezas
Arsenal Completo|4|-|R mao 1;R todos 1|Mestre Armeiro` },
{ n: 'Gigantes', f: 3, fav: 'Nevasca', hos: 'Calor Abrasador', estilo: 'Força bruta e direta', traco: 'Passo Pesado', tt: 'Suas cartas de custo 4 ou mais têm +1 de força.', ficha: 'Pedregulho', c: `
Gigante Bebê|1|4|
Cabra-Montesa|1|2|R energia 1
Eremita da Gruta|1|2|C so 3
Atirador de Pedras|2|2|K Ímpeto;R longe 1
Ogro Desajeitado|2|4|R esmaga 1
Tamboreira das Alturas|2|3|R maoF 3
Troll da Ponte|3|5|K Escudo;C so 2
Guardião do Passo|3|3|I eu 1
Pastor de Montanhas|4|3|R adianta 2
Ciclope Caçador|4|5|R longe 3
Ogro do Desfiladeiro|5|5|R luta
Gêmeos Trovão|5|6|R gemeo 5
Titã de Gelo|6|9|R esmaga 3
Ymra, a Avalanche|6|9|R chuva 2
Arremesso de Rocha|2|r|R fereU 3
Rugido do Pico|2|r|R espinho 2
Refeição Farta|2|-|R forte 3
Terremoto|4|-|R esmaga 4|Pastor de Montanhas
Pisão|4|-|R abate|Troll da Ponte` },
{ n: 'Anjos', f: 4, fav: 'Sol Pleno', hos: 'Lua de Sangue', estilo: 'Proteger e fortalecer', traco: 'Graça', tt: 'No fim do turno, sua carta mais enfraquecida volta à força normal.', ficha: 'Pena de Luz', c: `
Querubim|1|3|R escT
Mensageira Alada|1|1|K Ímpeto;E eu 2
Guardião da Vela|1|1|C imune
Sentinela Alada|2|3|K Escudo;E fraca 2
Cantora do Coro|2|2|C aqui 1
Portador da Lança|2|2|K Escudo;E fere 2
Curandeira Celeste|3|4|R limpa;R fraca 2
Anjo da Guarda|3|3|F escT
Vingador Dourado|3|3|R eu 3 perde
Arauto da Aurora|4|4|R favoravel
Trono de Asas|4|4|C escA 1
Arcanjo da Balança|5|6|R fere 1 *esc
Hoste Celestial|5|4|R criaL 2
Serafiel, Lâmina da Aurora|6|5|C imune;R consagra 2
Luz Restauradora|1|r|R limpa;R escudo
Escudo Sagrado|2|r|R escudos;R fraca 2
Bênção Geral|3|-|R consagra 2
Julgamento Final|4|-|R abate|Sentinela Alada
Coro da Alvorada|4|-|R todos 2|Cantora do Coro` },
{ n: 'Demônios', f: 4, fav: 'Lua de Sangue', hos: 'Sol Pleno', estilo: 'Sacrificar para ganhar poder', traco: 'Pacto', tt: 'A primeira carta sua destruída em cada turno faz você comprar 1 carta.', ficha: 'Diabinho', c: `
Diabrete Cobrador|1|4|R divida 1
Alma Penhorada|1|3|D dor 2
Imp Gêmeo|1|2|R cria 1
Carrasco das Brasas|2|3|R sac 3
Tentadora|2|5|R empurra
Cão do Inferno|2|4|K Ímpeto;X eu 1
Colecionador de Dívidas|3|6|R caro 2
Cultista Fiel|3|6|D forte 4
Devorador de Almas|3|4|C por morta 1
Cavaleiro do Flagelo|4|6|R devoraA
Duquesa da Ruína|4|7|R descarte;R chuva 1
Barão das Chamas|5|6|K Escudo;X queima 2
Besta do Abismo|5|11|R divida 2
Azhkar, Senhor dos Contratos|6|8|C por morta 2
Contrato de Sangue|1|-|R sac 0;R compra 2
Fogo Infernal|2|r|R fereU 3
Oferenda|2|r|R sac 0;R mataU 6
Portão do Inferno|3|-|R cria 3|Diabrete Cobrador
Pacto Selado|4|-|R abate|Tentadora` },
{ n: 'Mortos-Vivos', f: 4, fav: 'Névoa', hos: 'Sol Pleno', estilo: 'Morrer e voltar mais forte', traco: 'Insistência', tt: 'A primeira criatura sua destruída em cada turno, sem contar fichas, volta para sua mão com +2 de força e custando 1 a menos.', ficha: 'Ossinho', c: `
Esqueleto Insone|1|3|
Coveiro|1|2|R enterra 2
Mão Rastejante|1|2|D volta 2
Zumbi Faminto|2|6|R sac 3
Corvo do Cemitério|2|3|K Ímpeto;R eu 1 *cem
Noiva Pálida|2|4|D queima 3
Múmia Guardiã|3|5|K Escudo;D fere 2
Fantasma Inquieto|3|4|D volta 3
Ladra de Túmulos|3|4|R desenterra
Cavaleiro da Cripta|4|8|R suga 2
Abominação Costurada|4|4|R eu 2 *cem
Lorde Vampiro|5|5|R suga 4
Procissão Fúnebre|5|6|X cria 1
Morgath, o Rei sem Túmulo|6|9|R revive;C por morta 1
Reanimar|3|-|R revive
Toque Gélido|1|r|R fereU 2
Sussurro da Tumba|2|r|R mataU 3
Noite dos Mortos|4|-|R criaL 2;R todos 1|Esqueleto Insone
Colheita Sombria|3|-|R mata 5;R enterra 2|Corvo do Cemitério` },
{ n: 'Dragões', f: 5, fav: 'Calor Abrasador', hos: 'Chuva de Meteoros', estilo: 'Guardar mana e devastar', traco: 'Sopro', tt: 'Ao revelar uma carta de custo 4 ou mais, a carta inimiga mais fraca ali perde 2.', ficha: 'Ovo de Dragão', c: `
Ovo Fumegante|1|0|P eu 4
Kobold Tesoureiro|1|0|R energia 1
Salamandra|1|0|R tesouro 1
Filhote de Brasa|2|1|R queima 2
Guardiã do Ninho|2|0|K Escudo;M cresce 1
Cultista do Dragão|2|3|R adianta 2
Draco Veloz|3|3|K Ímpeto;R queima 2
Serpe Flamejante|3|5|R sopro 2
Wyrm da Montanha|4|5|R tesouro 2
Dragão de Cobre|4|7|R energia 2
Dragoa Matriarca|5|7|R criaL 1;R sopro 1
Dragão Ancião|5|6|
Devorador do Sol|6|10|C grandes 1
Vermithrax, o Céu em Chamas|6|8|R sopro 4
Sopro de Fogo|2|r|R espinho 2
Tesouro Escondido|1|-|R energia 2
Escamas de Aço|2|r|R escudo;R forte 2
Fúria Ancestral|4|-|R chuva 3|Filhote de Brasa
Revoada|4|-|R todos 1;R queima 3|Guardiã do Ninho` },
{ n: 'Elementais', f: 5, fav: 'Chuva de Meteoros', hos: 'Névoa', estilo: 'Tirar força de qualquer clima', traco: 'Sintonia', tt: 'Com qualquer clima ativo, cada local com cartas suas vale +1.', ficha: 'Faísca', c: `
Centelha Viva|1|0|K Ímpeto;W eu 1
Gota Primordial|1|1|
Sopro de Vento|1|0|K Ímpeto;R empurra
Pedra Rolante|2|0|C mudou 1
Dançarina das Chamas|2|2|R sint 2
Espírito da Geada|2|1|W queima 2
Golem de Tempestade|3|1|C clima 2
Onda Consciente|3|2|R empurra;R climaR
Coração de Magma|3|2|W fere 1
Ciclone|4|2|R climaR;R chuva 1
Guardião de Cristal|4|2|C mudou 2
Avatar da Tormenta|5|2|R sint 4
Montanha Viva|5|6|K Escudo;W escT
Primórdio, os Quatro em Um|6|5|R sint 4;C mudou 1
Explosão Elemental|2|r|R fereU 3
Fundir Essências|2|-|R sac 0;R forte 5
Mudança de Ares|1|r|R favoravel;R escudo
Convergência|4|-|R praga 1;R fraca 2|Centelha Viva
Dança dos Quatro|4|-|R todos 2 clima|Dançarina das Chamas` },
{ n: 'Gênios', f: 5, fav: 'Sol Pleno', hos: 'Névoa', estilo: 'Mão cheia de opções', traco: 'Três Desejos', tt: 'No turno 3, compra 1 carta extra.', ficha: 'Fumaça', c: `
Lamparina Velha|1|3|R compra 1
Vendedor de Areia|1|2|
Fumacinha|1|2|B eu 1
Tapete Voador|2|2|K Ímpeto;R surfa 1
Espírito da Lâmpada|2|3|R desejo 1
Odalisca de Vento|2|4|B queima 1
Mercador de Desejos|3|4|R desejo 1;R barato 1
Djinn das Dunas|3|4|R eu 1 *mao
Contadora de Histórias|3|4|C por mao 1
Ifrit do Deserto|4|6|R fere 3
Vizir Astuto|4|5|R abduz;R eu 1
Marid das Mil Noites|5|7|R fere 1 *mao
Guardião do Oásis|5|8|K Escudo;B fraca 1
Zahir, o Desejo Proibido|6|7|R desejo 2
Primeiro Desejo|1|-|R desejo 1
Miragem|2|r|R moveU
Segundo Desejo|3|r|R copiaU;R fereU 2
O Terceiro Desejo|4|-|R desejo 3|Espírito da Lâmpada
Palácio Instantâneo|4|-|R cria 3;R aqui 1|Mercador de Desejos` },
{ n: 'Animalescos', f: 6, fav: 'Lua de Sangue', hos: 'Chuva de Meteoros', estilo: 'Atacar onde está perdendo', traco: 'Caçada', tt: 'No fim do turno, em cada local que você está perdendo, sua carta mais forte recebe +1.', ficha: 'Lobinho', c: `
Raposa Astuta|1|2|R eu 2 ini
Javali Furioso|1|4|
Corvo Vigia|1|2|R compra 1 perde
Caçador da Matilha|2|5|K Ímpeto;R eu 2 ini
Loba Prateada|2|3|C por aliado 1
Pantera Sombria|2|4|K Ímpeto;R salta
Urso Guerreiro|3|3|R luta
Tigre Emboscador|3|4|K Ímpeto;R fere 3 ini
Rinoceronte|3|4|V eu 2;R salta
Gorila Ancião|4|3|C aqui 1
Leão de Batalha|4|4|R aqui 2 perde
Mamute|5|8|K Escudo;R luta
Alcateia da Noite|5|4|R criaL 2 perde
Fenra, Alfa das Alfas|6|6|R todos 2 perde
Uivo da Alcateia|2|-|R aqui 1
Bote|2|r|R fereU 3
Rastro de Sangue|3|r|R mataU 5
Caçada Selvagem|3|-|R cria 2;R fere 2|Caçador da Matilha
Instinto Primitivo|4|-|R chama 2;R aqui 1|Rinoceronte` },
{ n: 'Híbridos', f: 6, fav: 'Lua de Sangue', hos: 'Nevasca', estilo: 'Adaptar-se a qualquer lugar', traco: 'Duplo Sangue', tt: 'Suas cartas são nativas de todo campo de família.', ficha: 'Mutante', c: `
Sapo-Morcego|1|4|
Gosma Adaptável|1|2|I eu 1
Rato de Laboratório|1|3|R evolui
Quimera Jovem|2|4|R absorve
Homem-Peixe|2|4|R muta
Harpia|2|4|K Ímpeto;R empurra
Grifo Errante|3|6|K Escudo;K Ímpeto
Minotauro|3|4|R luta
Camaleão Humano|3|3|R espelho
Centauro Capitão|4|5|C locais 1
Mantícora|4|5|R ven 2
Esfinge|5|7|R compra 2
Hidra de Três Cabeças|5|6|D volta 4
Kaimera, a Mil Faces|6|6|R absorve;R espelho
Mutação Forçada|2|-|R evolui;R forte 1
Enxerto|1|r|R escudo;R fraca 1
Laboratório Secreto|2|r|R copiaU;R fereU 1
Evolução Perfeita|4|-|R dobra|Quimera Jovem
Quebra de Espécie|3|-|R rouba 5|Harpia` },
{ n: 'Insetoides', f: 6, fav: 'Calor Abrasador', hos: 'Nevasca', estilo: 'Encher a mesa', traco: 'Colmeia', tt: 'Quando uma carta sua é destruída, uma Larva nasce no lugar. Suas Larvas têm +1.', ficha: 'Larva', c: `
Formiga Operária|1|0|C por aliado 1
Operária da Colmeia|1|0|R cria 1
Besouro Couraçado|1|1|
Vespa Ferroadora|2|3|K Ímpeto;R fere 1
Casulo|2|0|P eu 4
Aranha Tecelã|2|1|R tranca
Louva-Deus Ceifador|3|2|R devoraA
Zangão|3|0|R criaL 1
Escaravelho Dourado|3|1|K Escudo;X eu 2
Centopeia Gigante|4|5|R funde 2
Mariposa Lunar|4|1|C tropa 1
Nuvem de Gafanhotos|5|4|R enche
Escorpião Imperador|5|4|R ven 2
Xil'Tha, a Rainha-Mãe|6|3|R criaL 1;C viz 1
Metamorfose|2|-|R evolui
Nuvem de Ferrões|2|r|R espinho 2
Feromônio|2|r|R cria 1;R aqui 1
Praga|3|-|R cria 3|Operária da Colmeia
Enxame Total|4|-|R tropa 3|Zangão` },
];

// Arquétipos de referência: decks mistos de 21 cartas que orientam o equilíbrio e que a IA também usa.
const ARQUETIPOS = [
  { n: 'Controle', cl: 'Elfos', al: 'Nagas', d: 'Enfraquecer, reagir e vencer com poucas cartas grandes.', deck: ['Batedora do Musgo', 'Víbora do Templo', 'Guarda da Copa', 'Coletor de Peçonha', 'Duelista de Marfim', 'Naja de Guerra', 'Mestra dos Arcos', 'Basilisco', 'Medusa Exilada', 'Guardião do Bosque', 'Rainha das Areias', 'Ilyra, a Última Flecha', 'Vashtra, Mãe das Presas', 'Flecha Sussurrante', 'Emboscada Verde', 'Cuspe Ácido', 'Canto da Seiva', 'Chuva de Mil Flechas', 'Tiro Perfeito', 'Troca de Pele', 'Névoa'] },
  { n: 'Invocação rápida', cl: 'Insetoides', al: 'Humanos', d: 'Encher a mesa cedo e fortalecer o grupo.', deck: ['Formiga Operária', 'Operária da Colmeia', 'Rainha Helena, a Unificadora', 'Camponesa Corajosa', 'Escudeiro', 'Cavaleiro Errante', 'Vespa Ferroadora', 'Capitã da Guarda', 'Zangão', 'Estandarte Real', 'Escaravelho Dourado', 'Centopeia Gigante', 'Ferreira da Vila', 'Milícia Popular', 'Batalhão de Ferro', "Xil'Tha, a Rainha-Mãe", 'Feromônio', 'Carga Final', 'Praga', 'Nuvem de Ferrões', 'Escorpião Imperador'] },
];
