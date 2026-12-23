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
};
// Terreno de cada classe, a 21ª carta do deck. No deck da classe, toda carta tem +1 ali; em outro deck, só as da classe. O efeito extra só vale para o lado que tiver ao menos uma dessas cartas.
// classe: [nome, efeito, número, texto do efeito, texto curto para a mesa]. O efeito é aplicado em regras.js (forca, total, fimTurno, revela, destroi).
const TERRENOS = {
  Elfos: ['Cidade de Prata', 'fereForte', 1, 'No fim do turno, a carta inimiga mais forte aqui perde 1.', 'Fim do turno: inimiga mais forte -1.'],
  Fadas: ['Jardim Encantado', 'magia', 3, 'Quando você usa um feitiço ou reação aqui, sua carta mais fraca aqui recebe +3.', 'Usou magia aqui: a mais fraca ganha +3.'],
  Silvanos: ['Bosque Sagrado', 'cresce', 1, 'No fim do turno, sua carta mais fraca aqui recebe +1.', 'Fim do turno: a mais fraca ganha +1.'],
  Tritões: ['Palácio de Coral', 'clima', 2, 'Seu lado vale +2 enquanto houver um clima ativo.', 'Com clima ativo: +2.'],
  Krakens: ['Cemitério de Navios', 'pesado', 5, 'Suas cartas de custo 5 ou mais têm +2 a mais aqui.', 'Custo 5 ou mais: +2 a mais.'],
  Nagas: ['Templo da Serpente', 'fereFraca', 1, 'No fim do turno, a carta inimiga mais fraca aqui perde 1.', 'Fim do turno: inimiga mais fraca -1.'],
  Alienígenas: ['Planeta Distante', 'cercado', 2, 'Seu lado vale +2 se o oponente tiver 2 ou mais cartas aqui.', 'Contra 2 ou mais cartas: +2.'],
  Autômatos: ['Fundição Eterna', 'monta', 2, 'Cada criatura que você revela aqui recebe +2.', 'Criatura revelada aqui ganha +2.'],
  Cronomantes: ['Templo do Tempo', 'mana', 1, 'No fim do turno, você ganha +1 de mana para o próximo turno.', 'Fim do turno: +1 de mana no próximo.'],
  Humanos: ['Castelo da União', 'grupo', 3, 'Seu lado vale +3 se você tiver 3 ou mais cartas aqui.', 'Com 3 ou mais cartas: +3.'],
  Anões: ['Salão da Forja', 'forja', 1, 'No fim dos turnos 2, 4 e 6, sua carta mais forte aqui recebe +1.', 'Turnos 2, 4 e 6: a mais forte ganha +1.'],
  Gigantes: ['Pico Gelado', 'pesado', 4, 'Suas cartas de custo 4 ou mais têm +2 a mais aqui.', 'Custo 4 ou mais: +2 a mais.'],
  Anjos: ['Palácio das Nuvens', 'escudo', 0, 'No fim do turno, sua carta mais fraca aqui ganha Escudo.', 'Fim do turno: Escudo na mais fraca.'],
  Demônios: ['Fortaleza Infernal', 'pacto', 2, 'Quando uma carta sua é destruída aqui, sua carta mais forte em jogo recebe +2.', 'Perdeu uma aqui? A mais forte ganha +2.'],
  'Mortos-Vivos': ['Cemitério sem Paz', 'mortas', 6, 'Seu lado vale +2 para cada carta sua destruída na partida, até +6.', '+2 por carta sua destruída, até +6.'],
  Dragões: ['Covil do Tesouro', 'chefe', 2, 'Seu lado vale +2 se você tiver uma carta de custo 5 ou mais aqui.', 'Com carta de custo 5 ou mais: +2.'],
  Elementais: ['Encontro dos Elementos', 'clima', 1, 'Seu lado vale +1 enquanto houver um clima ativo.', 'Com clima ativo: +1.'],
  Gênios: ['Palácio do Oásis', 'mao', 4, 'Seu lado vale +2 se você tiver 4 ou mais cartas na mão.', 'Com 4 ou mais na mão: +2.'],
  Animalescos: ['Desfiladeiro da Alcateia', 'caca', 2, 'No fim do turno, se você estiver perdendo aqui, sua carta mais forte aqui recebe +2.', 'Perdendo aqui: a mais forte ganha +2.'],
  Híbridos: ['Laboratório Tomado', 'mistura', 4, 'Seu lado vale +4 se você tiver cartas de 2 ou mais custos diferentes aqui.', 'Com 2 custos diferentes: +4.'],
  Insetoides: ['Colmeia de Âmbar', 'larva', 3, 'No fim do turno 3, nasce uma Larva no seu lado, se houver vaga.', 'Fim do turno 3: nasce uma Larva.'],
};
const DECKS = [
{ n: 'Elfos', f: 0, fav: 'Névoa', hos: 'Calor Abrasador', estilo: 'Precisão à distância', traco: 'Mira', tt: 'Em cada turno, a primeira carta que perder força por um efeito seu perde 1 a mais.', ficha: 'Broto', c: `
Vigia do Orvalho|1|1|
Batedora do Musgo|1|1|K Ímpeto;R fere 1
Aprendiz de Arqueira|1|1|R eu 2 ini
Guarda da Copa|2|1|R fere 1
Tecelã de Folhas|2|2|R fraca 2
Corredor do Vento|2|3|K Ímpeto
Cantor da Lua Verde|3|1|C aqui 1
Duelista de Marfim|3|4|R fere 2
Cavaleira do Cervo|3|4|K Escudo
Mestra dos Arcos|4|4|R chuva 1
Sábio Milenar|4|5|R compra 1
Guardião do Bosque|5|7|R fere 2
Sentinelas Gêmeas|5|5|R criaL 1
Ilyra, a Última Flecha|6|6|R praga 1
Flecha Sussurrante|1|r|R fereU 2
Canto da Seiva|2|-|R compra 2
Emboscada Verde|2|r|R espinho 2
Chuva de Mil Flechas|3|-|R praga 1|Guarda da Copa
Tiro Perfeito|4|-|R abate|Mestra dos Arcos` },
{ n: 'Fadas', f: 0, fav: 'Névoa', hos: 'Tempestade', estilo: 'Truques e feitiços baratos', traco: 'Travessura', tt: 'Seus feitiços e reações custam 1 a menos.', ficha: 'Fagulha', c: `
Fada Ladina|1|1|K Ímpeto;R caro 1
Pirilampo Curioso|1|2|
Colecionadora de Dentes|1|1|R barato 1
Tecelã de Sonhos|2|5|R fere 1
Duende Trapaceiro|2|4|R empurra
Dama das Pétalas|2|2|R fraca 2
Cavaleiro de Libélula|3|7|K Ímpeto;R tranca
Alquimista do Orvalho|3|5|R mao 1
Gêmeas do Espelho|3|3|R cria 2
Bruxa do Cogumelo|4|7|R devolve
Bailarina da Aurora|4|5|C viz 1
Guardiã do Anel|5|7|K Escudo;C aqui 1
Príncipe da Meia-Noite|5|6|R clona
Titânea, Rainha dos Enganos|6|9|R rouba 4
Pó de Sono|2|r|R fereU 1;R tranca
Troca de Rostos|3|r|R devolveU
Pó de Estrelas|2|-|R aqui 1
Baile das Ilusões|3|-|R empurra;R todos 1|Dama das Pétalas
Pegadinha Real|4|-|R rouba 6|Duende Trapaceiro` },
{ n: 'Silvanos', f: 0, fav: 'Tempestade', hos: 'Calor Abrasador', estilo: 'Crescer turno a turno', traco: 'Raízes', tt: 'No fim do turno, sua carta mais fraca recebe +1.', ficha: 'Mudinha', c: `
Broto Teimoso|1|1|F cresce 1
Semente Errante|1|1|K Ímpeto;R criaL 1
Musgo Andante|1|1|
Flor Carnívora|2|1|R mata 2
Espinheiro|2|3|K Escudo
Cogumelo Gigante|2|2|F cresce 1
Dríade Paciente|3|3|R fraca 2
Trepadeira Faminta|3|1|C por inimigo 1
Urso de Casca|3|4|
Ent do Pântano|4|5|
Mãe das Vinhas|4|2|F cresce 2
Sequoia Desperta|5|6|
Jardim Ambulante|5|6|R cria 3
Carvalho-Avô|6|7|C imune
Adubo Vivo|1|r|R escudo;R fraca 1
Prisão de Cipós|2|r|R fereU 2;R tranca
Primavera Súbita|3|-|R todos 1
Floresta em Marcha|4|-|R todos 2|Broto Teimoso
Raízes Profundas|4|-|R dobra|Ent do Pântano` },
{ n: 'Tritões', f: 1, fav: 'Tempestade', hos: 'Chuva de Meteoros', estilo: 'Surfar as mudanças de clima', traco: 'Correnteza', tt: 'Sempre que o clima muda, sua carta mais fraca recebe +2.', ficha: 'Peixinho', c: `
Mensageiro das Ondas|1|1|K Ímpeto
Coletora de Pérolas|1|1|R compra 1
Cavalo-Marinho|1|1|R eu 2 clima
Guardiã do Recife|2|1|C imune
Lanceiro da Maré|2|1|R empurra
Cantora de Conchas|2|3|R eu 3 clima
Domador de Arraias|3|4|R fraca 1
Sacerdotisa da Espuma|3|2|C aqui 1
Mergulhador de Elite|3|5|
Capitão do Coral|4|3|R todos 1
Tubarão de Guerra|4|5|K Ímpeto;R fere 2
Profeta da Chuva|5|5|R favoravel
Guarda Real do Abismo|5|11|K Escudo
Nerissa, Voz do Oceano|6|7|R empurra;R todos 1
Onda de Retorno|3|r|R devolveU
Bênção do Coral|1|-|R fraca 2
Correnteza Fria|2|r|R moveU
Maré Viva|4|-|R chuva 2|Lanceiro da Maré
Coro dos Mares|3|-|R todos 1;R compra 1|Cantora de Conchas` },
{ n: 'Krakens', f: 1, fav: 'Tempestade', hos: 'Sol Pleno', estilo: 'Poucas cartas, todas enormes', traco: 'Profundezas', tt: 'Suas cartas de custo 5 ou mais custam 1 a menos e têm +1 de força.', ficha: 'Tentáculo', c: `
Lula Vampira|1|1|K Ímpeto;R fere 1
Polvo Espião|1|3|R barato 1
Ovo das Profundezas|1|0|R energia 1
Tentáculo Errante|2|4|R fere 1
Água-Viva Gigante|2|3|
Peixe-Lanterna|2|5|R energia 1
Caranguejo Titã|3|5|K Escudo
Moreia Ancestral|3|7|R mata 3
Devorador de Navios|4|4|R sac 4
Lula das Fendas|4|9|
Baleia Fantasma|5|11|
Hidra dos Mares|5|7|R chuva 1
Serpente do Mundo|6|11|
Ghorruum, o Fundo do Mar|6|9|C imune;C inis 1
Abraço Esmagador|2|r|R fereU 3
Tinta Negra|1|r|R escudos
Pressão Abissal|3|-|R chuva 1
O Mar se Abre|4|-|R abate|Tentáculo Errante
Banquete Submerso|3|-|R energia 3|Peixe-Lanterna` },
{ n: 'Nagas', f: 1, fav: 'Calor Abrasador', hos: 'Névoa', estilo: 'Veneno que não para', traco: 'Peçonha', tt: 'No fim do turno, a carta inimiga mais forte em jogo perde 1.', ficha: 'Filhote de Víbora', c: `
Víbora do Templo|1|1|K Ímpeto;R fere 1
Encantadora de Serpentes|1|2|
Ladrão de Escamas|1|1|R caro 1
Dançarina Venenosa|2|4|R fere 1
Coletor de Peçonha|2|2|
Áspide Dourada|2|1|C inis 1
Sacerdote da Muda|3|7|R limpa;R fraca 1
Naja de Guerra|3|3|K Ímpeto;R fere 2
Lutador de Quatro Braços|3|5|
Medusa Exilada|4|5|R tranca
Basilisco|4|4|R mata 4
Rainha das Areias|5|5|R chuva 1
Constritora Imperial|5|7|K Escudo;R fere 2
Vashtra, Mãe das Presas|6|10|C inis 2
Cuspe Ácido|1|r|R fereU 2
Troca de Pele|2|r|R limpa;R aqui 1
Nuvem Tóxica|3|-|R chuva 1
Ninho de Víboras|4|-|R cria 2;R chuva 1|Encantadora de Serpentes
Mordida Fatal|3|-|R mata 7|Naja de Guerra` },
{ n: 'Alienígenas', f: 2, fav: 'Chuva de Meteoros', hos: 'Tempestade', estilo: 'Copiar e abduzir', traco: 'Estranheza', tt: 'No início do turno 4, copia para sua mão a carta mais forte da mão inimiga, com custo 1 a menos.', ficha: 'Clone', c: `
Sonda Curiosa|1|2|R compra 1
Drone de Coleta|1|1|K Ímpeto
Larva Estelar|1|2|F cresce 1
Batedor de Zeta|2|2|R clona
Tradutor Universal|2|1|R barato 1
Parasita Mental|2|1|R fere 2
Cientista de Órion|3|3|R mao 1
Metamorfo|3|1|R espelho
Guarda da Nave|3|1|K Escudo
Hipnotizador Cinzento|4|1|R rouba 3
Ceifador de Mundos|4|1|R fere 2
Nave-Mãe|5|3|R criaL 2
Titã Biomecânico|5|7|
O Observador|6|5|R rouba 6
Raio de Abdução|3|r|R devolveU
Sinal Cósmico|1|-|R compra 1
Campo de Gravidade|2|r|R moveU
Invasão Silenciosa|4|-|R rouba 7|Batedor de Zeta
Colheita Planetária|3|-|R mao 2;R fere 2|Cientista de Órion` },
{ n: 'Autômatos', f: 2, fav: 'Nevasca', hos: 'Tempestade', estilo: 'Peças que se encaixam', traco: 'Montagem', tt: 'Uma carta revelada onde você já tem outra recebe +1.', ficha: 'Engrenagem', c: `
Parafuso Vivo|1|1|C por aliado 1
Aranha de Engrenagens|1|2|R compra 1
Pombo-Correio de Lata|1|3|K Ímpeto
Sentinela de Latão|2|2|C imune
Mecânico-Chefe|2|4|R fraca 2
Lampião Ambulante|2|3|
Montador Duplo|3|3|R cria 1
Cão de Guarda a Vapor|3|4|
Antena Central|3|2|C viz 1
Balista Automática|4|5|R fere 2
Forno Móvel|4|4|C aqui 1
Trem Blindado|5|6|K Escudo
Fábrica Viva|5|4|R cria 3
Colosso MK-VII|6|9|C cheio 3
Sobrecarga|2|r|R fereU 3
Peças de Reposição|1|r|R escudo;R fraca 1
Atualização Geral|3|-|R todos 1
Linha de Produção|3|-|R cria 2;R aqui 1|Montador Duplo
Fusão de Núcleos|4|-|R dobra|Sentinela de Latão` },
{ n: 'Cronomantes', f: 2, fav: 'Chuva de Meteoros', hos: 'Lua de Sangue', estilo: 'Mana e cartas adiantadas', traco: 'Ampulheta', tt: 'Você tem 1 de mana extra a partir do turno 3.', ficha: 'Eco', c: `
Aprendiz do Relógio|1|2|R barato 1
Grão de Areia|1|2|F cresce 1
Mensageira do Ontem|1|2|K Ímpeto
Relojoeiro Cego|2|2|R energia 1
Duelista do Amanhã|2|3|K Ímpeto
Gato de Sete Eras|2|4|D volta 2
Colecionador de Minutos|3|3|R compra 1
Viajante Perdida|3|7|R barato 2
Guarda do Pêndulo|3|5|K Escudo
Astrônoma do Fim|4|6|R favoravel
Eco do Futuro|4|5|R clona
Paradoxo Vivo|5|5|F cresce 3
Juiz das Eras|5|7|
Aeon, Guardião das Horas|6|10|R revive
Rebobinar|3|r|R devolveU
Instante Congelado|2|r|R fereU 2;R tranca
Envelhecer|2|-|R fere 3
Laço Temporal|3|-|R todos 1;R energia 1|Relojoeiro Cego
Paradoxo|4|-|R dobra|Duelista do Amanhã` },
{ n: 'Humanos', f: 3, fav: 'Sol Pleno', hos: 'Nevasca', estilo: 'Número e união', traco: 'União', tt: 'Cada local com 4 cartas suas vale +3.', ficha: 'Soldado', c: `
Recruta da Muralha|1|1|
Camponesa Corajosa|1|1|R cria 1
Escudeiro|1|1|C por aliado 1
Capitã da Guarda|2|1|K Escudo;R fraca 2
Arqueiro da Torre|2|2|R fere 1
Ferreira da Vila|2|2|
Estandarte Real|3|1|C aqui 1
Cavaleiro Errante|3|2|K Ímpeto
Médica de Campo|3|4|R limpa;R fraca 1
General Veterano|4|3|R todos 1
Milícia Popular|4|3|R cria 2
Paladina da Alvorada|5|7|C imune
Batalhão de Ferro|5|1|R criaL 2
Rainha Helena, a Unificadora|6|7|R todos 1
Grito de Guerra|2|r|R escudo;R aqui 1
Convocação|2|r|R cria 2
Alistamento Geral|3|-|R criaL 2
Muralha Humana|3|-|R cria 1;R aqui 1|Recruta da Muralha
Carga Final|4|-|R todos 2|Cavaleiro Errante` },
{ n: 'Anões', f: 3, fav: 'Nevasca', hos: 'Lua de Sangue', estilo: 'Melhorar as mesmas cartas', traco: 'Forja', tt: 'A primeira vez que uma carta sua recebe força em cada turno, recebe 1 a mais.', ficha: 'Lingote', c: `
Mineiro Teimoso|1|3|
Aprendiz de Forja|1|1|R fraca 1
Bode de Carga|1|1|K Ímpeto;R mao 1
Ferreiro das Profundezas|2|5|R fraca 2
Escudeiro de Pedra|2|2|C imune
Cervejeira|2|2|
Joalheiro de Runas|3|7|R forte 2
Guarda do Portão|3|5|K Escudo
Caçadora de Trolls|3|3|R fere 2
Mestre Armeiro|4|7|R mao 2
Aríete de Ferro|4|5|R mata 3
Golem de Runas|5|7|
Ancião da Montanha|5|6|C aqui 1
Borin Punho-de-Runa|6|11|R todos 1
Martelo Rúnico|1|-|R forte 2
Cota de Mithar|2|r|R escudo;R fraca 2
Brasa Eterna|2|r|R espinho 2
Obra-Prima|3|-|R forte 5|Ferreiro das Profundezas
Arsenal Completo|4|-|R todos 2|Mestre Armeiro` },
{ n: 'Gigantes', f: 3, fav: 'Nevasca', hos: 'Calor Abrasador', estilo: 'Força bruta e direta', traco: 'Passo Pesado', tt: 'Suas cartas de custo 4 ou mais têm +1 de força.', ficha: 'Pedregulho', c: `
Gigante Bebê|1|1|
Cabra-Montesa|1|2|R energia 1
Eremita da Gruta|1|2|C so 3
Atirador de Pedras|2|1|K Ímpeto;R fere 1
Ogro Desajeitado|2|3|
Tamboreira das Alturas|2|4|R mao 1
Troll da Ponte|3|4|K Escudo
Guardião do Passo|3|5|C so 2
Pastor de Montanhas|4|6|
Ciclope Caçador|4|5|R fere 2
Ogro do Desfiladeiro|5|7|
Gêmeos Trovão|5|5|R criaL 2
Titã de Gelo|6|10|
Ymra, a Avalanche|6|9|R chuva 2
Arremesso de Rocha|2|r|R fereU 3
Rugido do Pico|2|r|R espinho 2
Refeição Farta|2|-|R forte 3
Terremoto|4|-|R praga 1|Pastor de Montanhas
Pisão|4|-|R abate|Troll da Ponte` },
{ n: 'Anjos', f: 4, fav: 'Sol Pleno', hos: 'Lua de Sangue', estilo: 'Proteger e fortalecer', traco: 'Graça', tt: 'No fim do turno, sua carta mais enfraquecida volta à força normal.', ficha: 'Pena de Luz', c: `
Querubim|1|2|R fraca 1
Mensageira Alada|1|1|K Ímpeto
Guardião da Vela|1|1|C imune
Sentinela Alada|2|3|C imune
Cantora do Coro|2|2|C aqui 1
Portador da Lança|2|3|K Escudo
Curandeira Celeste|3|2|R limpa;R fraca 2
Anjo da Guarda|3|4|C aqui 1
Vingador Dourado|3|3|R eu 3 perde
Arauto da Aurora|4|3|R favoravel
Trono de Asas|4|4|C viz 1
Arcanjo da Balança|5|7|R fere 2
Hoste Celestial|5|5|R criaL 2
Serafiel, Lâmina da Aurora|6|6|C imune;C aqui 1
Luz Restauradora|1|r|R limpa;R escudo
Escudo Sagrado|2|r|R escudos;R fraca 2
Bênção Geral|3|-|R todos 1
Julgamento Final|4|-|R abate|Sentinela Alada
Coro da Alvorada|4|-|R todos 2|Cantora do Coro` },
{ n: 'Demônios', f: 4, fav: 'Lua de Sangue', hos: 'Sol Pleno', estilo: 'Sacrificar para ganhar poder', traco: 'Pacto', tt: 'A primeira carta sua destruída em cada turno faz você comprar 1 carta.', ficha: 'Diabinho', c: `
Diabrete Cobrador|1|3|
Alma Penhorada|1|2|D dor 2
Imp Gêmeo|1|2|R cria 1
Carrasco das Brasas|2|2|R sac 3
Tentadora|2|1|R empurra
Cão do Inferno|2|4|K Ímpeto
Colecionador de Dívidas|3|4|R caro 2
Cultista Fiel|3|1|D dor 2
Devorador de Almas|3|3|C por morta 1
Cavaleiro do Flagelo|4|3|R sac 5
Duquesa da Ruína|4|4|R mata 4
Barão das Chamas|5|5|K Escudo;R fere 2
Besta do Abismo|5|7|R sac 5
Azhkar, Senhor dos Contratos|6|8|C por morta 2
Contrato de Sangue|1|-|R sac 0;R compra 2
Fogo Infernal|2|r|R fereU 3
Oferenda|2|r|R sac 0;R mataU 6
Portão do Inferno|3|-|R cria 3|Diabrete Cobrador
Pacto Selado|4|-|R abate|Tentadora` },
{ n: 'Mortos-Vivos', f: 4, fav: 'Névoa', hos: 'Sol Pleno', estilo: 'Morrer e voltar mais forte', traco: 'Insistência', tt: 'A primeira criatura sua destruída em cada turno, sem contar fichas, volta para sua mão com +2 de força e custando 1 a menos.', ficha: 'Ossinho', c: `
Esqueleto Insone|1|3|
Coveiro|1|1|R sac 2
Mão Rastejante|1|2|D volta 2
Zumbi Faminto|2|5|R sac 3
Corvo do Cemitério|2|3|K Ímpeto;R fere 1
Noiva Pálida|2|4|D dor 2
Múmia Guardiã|3|5|K Escudo
Fantasma Inquieto|3|4|D volta 3
Ladra de Túmulos|3|4|C por morta 1
Cavaleiro da Cripta|4|7|R mata 3
Abominação Costurada|4|3|R sac 5
Lorde Vampiro|5|4|R rouba 3
Procissão Fúnebre|5|5|R criaL 2
Morgath, o Rei sem Túmulo|6|9|R revive;C por morta 1
Reanimar|3|-|R revive
Toque Gélido|1|r|R fereU 2
Sussurro da Tumba|2|r|R mataU 3
Noite dos Mortos|4|-|R criaL 2;R todos 1|Esqueleto Insone
Colheita Sombria|3|-|R mata 6|Corvo do Cemitério` },
{ n: 'Dragões', f: 5, fav: 'Calor Abrasador', hos: 'Chuva de Meteoros', estilo: 'Guardar mana e devastar', traco: 'Sopro', tt: 'Ao revelar uma carta de custo 4 ou mais, a carta inimiga mais fraca ali perde 2.', ficha: 'Ovo de Dragão', c: `
Ovo Fumegante|1|0|F cresce 1
Kobold Tesoureiro|1|1|R energia 1
Salamandra|1|1|
Filhote de Brasa|2|2|R fere 1
Guardiã do Ninho|2|1|K Escudo
Cultista do Dragão|2|5|R barato 2
Draco Veloz|3|3|K Ímpeto
Serpe Flamejante|3|7|R fere 2
Wyrm da Montanha|4|5|
Dragão de Cobre|4|6|R energia 1
Dragoa Matriarca|5|8|R chuva 1
Dragão Ancião|5|7|
Devorador do Sol|6|11|
Vermithrax, o Céu em Chamas|6|8|R chuva 2
Sopro de Fogo|2|r|R espinho 2
Tesouro Escondido|1|-|R energia 2
Escamas de Aço|2|r|R escudo;R forte 2
Fúria Ancestral|4|-|R chuva 3|Filhote de Brasa
Revoada|4|-|R todos 2|Guardiã do Ninho` },
{ n: 'Elementais', f: 5, fav: 'Chuva de Meteoros', hos: 'Névoa', estilo: 'Tirar força de qualquer clima', traco: 'Sintonia', tt: 'Com qualquer clima ativo, cada local com cartas suas vale +1.', ficha: 'Faísca', c: `
Centelha Viva|1|1|K Ímpeto;C clima 2
Gota Primordial|1|1|
Sopro de Vento|1|1|K Ímpeto;R empurra
Pedra Rolante|2|2|
Dançarina das Chamas|2|1|C clima 2
Espírito da Geada|2|3|R tranca
Golem de Tempestade|3|5|C clima 2
Onda Consciente|3|3|R empurra
Coração de Magma|3|3|R fere 2
Ciclone|4|4|R chuva 1
Guardião de Cristal|4|4|C clima 3
Avatar da Tormenta|5|5|C clima 3
Montanha Viva|5|9|K Escudo
Primórdio, os Quatro em Um|6|7|R favoravel;C aqui 1
Explosão Elemental|2|r|R fereU 3
Fundir Essências|2|-|R sac 0;R forte 5
Mudança de Ares|1|r|R favoravel;R escudo
Convergência|4|-|R praga 1;R fraca 2|Centelha Viva
Dança dos Quatro|4|-|R todos 2|Dançarina das Chamas` },
{ n: 'Gênios', f: 5, fav: 'Sol Pleno', hos: 'Névoa', estilo: 'Mão cheia de opções', traco: 'Três Desejos', tt: 'No turno 3, compra 1 carta extra.', ficha: 'Fumaça', c: `
Lamparina Velha|1|3|R compra 1
Vendedor de Areia|1|3|
Fumacinha|1|2|R barato 1
Tapete Voador|2|1|K Ímpeto;R empurra
Espírito da Lâmpada|2|1|R compra 1
Odalisca de Vento|2|2|
Mercador de Desejos|3|2|R barato 2
Djinn das Dunas|3|2|
Contadora de Histórias|3|1|C por mao 1
Ifrit do Deserto|4|4|R fere 3
Vizir Astuto|4|1|R clona
Marid das Mil Noites|5|3|C por mao 1
Guardião do Oásis|5|6|K Escudo
Zahir, o Desejo Proibido|6|7|R mao 1;R fere 3
Primeiro Desejo|1|-|R compra 1
Miragem|2|r|R moveU
Segundo Desejo|3|r|R copiaU;R fereU 2
O Terceiro Desejo|4|-|R todos 1;R compra 1;R fere 3|Espírito da Lâmpada
Palácio Instantâneo|4|-|R cria 3;R aqui 1|Mercador de Desejos` },
{ n: 'Animalescos', f: 6, fav: 'Lua de Sangue', hos: 'Chuva de Meteoros', estilo: 'Atacar onde está perdendo', traco: 'Caçada', tt: 'No fim do turno, em cada local que você está perdendo, sua carta mais forte recebe +1.', ficha: 'Lobinho', c: `
Raposa Astuta|1|1|R eu 2 ini
Javali Furioso|1|2|
Corvo Vigia|1|1|R compra 1
Caçador da Matilha|2|4|K Ímpeto;R eu 2 ini
Loba Prateada|2|2|C por aliado 1
Pantera Sombria|2|5|K Ímpeto
Urso Guerreiro|3|4|R eu 1 perde
Tigre Emboscador|3|4|K Ímpeto;R fere 2
Rinoceronte|3|4|
Gorila Ancião|4|2|C aqui 1
Leão de Batalha|4|5|R eu 3 perde
Mamute|5|8|K Escudo
Alcateia da Noite|5|5|R cria 2
Fenra, Alfa das Alfas|6|4|R todos 1
Uivo da Alcateia|2|-|R aqui 1
Bote|2|r|R fereU 3
Rastro de Sangue|3|r|R mataU 5
Caçada Selvagem|3|-|R cria 2;R fere 2|Caçador da Matilha
Instinto Primitivo|4|-|R dobra|Rinoceronte` },
{ n: 'Híbridos', f: 6, fav: 'Lua de Sangue', hos: 'Nevasca', estilo: 'Adaptar-se a qualquer lugar', traco: 'Duplo Sangue', tt: 'Suas cartas são nativas de todo campo de família.', ficha: 'Mutante', c: `
Sapo-Morcego|1|4|
Gosma Adaptável|1|2|F cresce 1
Rato de Laboratório|1|1|R mao 1
Quimera Jovem|2|1|R eu 2 perde
Homem-Peixe|2|2|
Harpia|2|2|K Ímpeto;R empurra
Grifo Errante|3|5|K Escudo
Minotauro|3|2|R fere 1
Camaleão Humano|3|2|R espelho
Centauro Capitão|4|3|R todos 1
Mantícora|4|4|R fere 2
Esfinge|5|4|R compra 2
Hidra de Três Cabeças|5|4|F cresce 3
Kaimera, a Mil Faces|6|4|R espelho;R eu 3
Mutação Forçada|2|-|R forte 3
Enxerto|1|r|R escudo;R fraca 1
Laboratório Secreto|2|r|R copiaU;R fereU 1
Evolução Perfeita|4|-|R dobra|Quimera Jovem
Quebra de Espécie|3|-|R rouba 5|Harpia` },
{ n: 'Insetoides', f: 6, fav: 'Calor Abrasador', hos: 'Nevasca', estilo: 'Encher a mesa', traco: 'Colmeia', tt: 'Quando uma carta sua é destruída, uma Larva nasce no lugar. Suas Larvas têm +1.', ficha: 'Larva', c: `
Formiga Operária|1|2|C por aliado 1
Operária da Colmeia|1|2|R cria 1
Besouro Couraçado|1|2|
Vespa Ferroadora|2|2|K Ímpeto;R fere 1
Casulo|2|1|D volta 4
Aranha Tecelã|2|3|R tranca
Louva-Deus Ceifador|3|2|R sac 4
Zangão|3|3|R criaL 1
Escaravelho Dourado|3|3|K Escudo
Centopeia Gigante|4|2|C por aliado 1
Mariposa Lunar|4|4|C aqui 1
Nuvem de Gafanhotos|5|4|R cria 3
Escorpião Imperador|5|3|R fere 2
Xil'Tha, a Rainha-Mãe|6|6|R criaL 1;C viz 1
Metamorfose|2|-|R fraca 3
Nuvem de Ferrões|2|r|R espinho 2
Feromônio|2|r|R cria 1;R aqui 1
Praga|3|-|R cria 3|Operária da Colmeia
Enxame Total|4|-|R todos 2|Zangão` },
];

// Arquétipos de referência: decks mistos de 21 cartas que orientam o equilíbrio e que a IA também usa.
const ARQUETIPOS = [
  { n: 'Controle', cl: 'Elfos', al: 'Nagas', d: 'Enfraquecer, reagir e vencer com poucas cartas grandes.', deck: ['Batedora do Musgo', 'Víbora do Templo', 'Guarda da Copa', 'Coletor de Peçonha', 'Duelista de Marfim', 'Naja de Guerra', 'Mestra dos Arcos', 'Basilisco', 'Medusa Exilada', 'Guardião do Bosque', 'Rainha das Areias', 'Ilyra, a Última Flecha', 'Vashtra, Mãe das Presas', 'Flecha Sussurrante', 'Emboscada Verde', 'Cuspe Ácido', 'Canto da Seiva', 'Chuva de Mil Flechas', 'Tiro Perfeito', 'Troca de Pele', 'Névoa'] },
  { n: 'Invocação rápida', cl: 'Insetoides', al: 'Humanos', d: 'Encher a mesa cedo e fortalecer o grupo.', deck: ['Formiga Operária', 'Operária da Colmeia', 'Rainha Helena, a Unificadora', 'Camponesa Corajosa', 'Escudeiro', 'Cavaleiro Errante', 'Vespa Ferroadora', 'Capitã da Guarda', 'Zangão', 'Estandarte Real', 'Escaravelho Dourado', 'Centopeia Gigante', 'Ferreira da Vila', 'Milícia Popular', 'Batalhão de Ferro', "Xil'Tha, a Rainha-Mãe", 'Feromônio', 'Carga Final', 'Praga', 'Nuvem de Ferrões', 'Escorpião Imperador'] },
];
