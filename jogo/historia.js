// História do mundo: só contexto, não muda nenhuma regra. 3 reinos com 7 classes cada.
const HISTORIA = {
  abre: ['Houve um tempo em que o mundo tinha um só trono e uma só coroa. Quem a usava ouvia o clima, a terra e os mortos, e por isso ninguém ousava a guerra.',
    'Na noite em que o último rei morreu sem herdeiro, a Coroa se partiu em três. Cada pedaço caiu longe do outro, e em volta de cada um nasceu um reino.',
    'Hoje são três reinos divididos, com sete povos em cada um. Os povos do mesmo reino dividem a muralha, mas não a ambição: todos querem juntar os três pedaços e governar o mundo sozinhos.'],
  reinos: [
    { n: 'Reino da Aurora', lema: 'A ordem salva.', cor: '#e2b65c', lugar: 'Palácio das Nuvens', t: 'O pedaço claro da Coroa caiu no alto das montanhas do leste. Ali se juntaram os povos que acreditam em leis, muralhas e juramentos. Dizem querer a paz, desde que a paz obedeça a eles.', classes: {
      Humanos: 'Eram dezenas de feudos que se odiavam, até a Rainha Helena casar os exércitos em vez dos príncipes. Vivem pouco e sabem disso, então constroem depressa. Querem a Coroa para provar que o povo de vida mais curta pode deixar a marca mais longa.',
      Anjos: 'Guardavam o trono antigo e falharam na única noite que importava. Serafiel arrancou o próprio nome do livro do céu e desceu para consertar o erro. Eles não pedem o mundo: acham que ele já lhes foi confiado.',
      Anões: 'Foram eles que forjaram a Coroa, e nunca receberam o pagamento. Borin Punho-de-Runa guarda a conta gravada no braço. Quando os três pedaços voltarem à forja, os Anões pretendem ficar com a obra e com os juros.',
      Elfos: 'Lembram do primeiro rei porque estavam lá. Cada século perderam uma floresta para um tratado, e cansaram de assinar. Ilyra leva uma única flecha na aljava, reservada para quem se sentar no trono antes dela.',
      Tritões: 'Quando a Coroa se partiu, o mar subiu e engoliu metade das cidades deles e metade das dos outros. Nerissa cantou até a água parar. Agora ela cobra: quem comanda as marés deve comandar também as praias.',
      Cronomantes: 'Já viram esta guerra terminar de mil maneiras, e em nenhuma delas gostaram do vencedor. Aeon volta sempre à mesma véspera para tentar outra vez. O plano deles é simples: vencer uma vez só e parar o relógio.',
      Autômatos: 'O último rei os construiu para obedecer à Coroa. Com ela partida, receberam três ordens diferentes ao mesmo tempo. O Colosso MK-VII resolveu a contradição sozinho: se não há quem mande, a máquina manda.' } },
    { n: 'Reino do Abismo', lema: 'Tudo tem um preço.', cor: '#c2566a', lugar: 'Fortaleza Infernal', t: 'O pedaço escuro afundou no oeste, onde a terra se abriu em fossas, tumbas e fogo. Lá vivem os que foram expulsos, enterrados ou esquecidos. Eles não perdoaram, e aprenderam a esperar.', classes: {
      Demônios: 'Nenhum deles invadiu nada: foram convidados, sempre por escrito. Azhkar guarda contratos assinados por metade dos reis do passado. Falta só uma assinatura, a de quem usar a Coroa, e ele quer que seja a própria.',
      'Mortos-Vivos': 'São os soldados de todas as guerras anteriores, enterrados sem nome e sem salário. Morgath acordou, contou as covas e viu que tinha o maior exército do mundo. Eles não temem perder a batalha, porque já perderam.',
      Dragões: 'O mundo era deles antes de haver mundo para os outros. Dormiram sobre o ouro e acordaram com castelos no quintal. Vermithrax não quer governar ninguém, quer de volta o céu, a terra e tudo o que brilha nela.',
      Nagas: 'Serviam como conselheiras na corte do último rei, e foram acusadas de envenená-lo. Vashtra nunca negou nem confirmou. No templo da selva, ela ensina às filhas que paciência também é um veneno.',
      Krakens: 'Vivem tão fundo que levaram cem anos para saber que o rei tinha morrido. Ghorruum achou um pedaço de luz no lodo e, pela primeira vez, olhou para cima. Desde então os navios não voltam.',
      Gênios: 'Realizaram os desejos de todos os reis e continuaram presos. Zahir descobriu a brecha: a Coroa concede a quem a usa um desejo que não é de ninguém. Ele já escolheu as palavras, e não vai repeti-las em voz alta.',
      Insetoides: 'Uma só mente em um milhão de corpos, cavando embaixo de todos os reinos. Xil’Tha não entende a palavra “inimigo”, só “espaço” e “alimento”. Para a Colmeia, dominar o mundo é apenas crescer.' } },
    { n: 'Reino Bravio', lema: 'A terra não tem dono.', cor: '#7fae5a', lugar: 'Bosque Sagrado', t: 'O pedaço bruto cravou-se no norte, em terra sem estrada nem lei. A magia vazou dele e mudou tudo o que tocou. Os povos dali seguem o mais forte, até aparecer outro mais forte.', classes: {
      Silvanos: 'São as árvores que se levantaram quando a magia chegou às raízes. Carvalho-Avô se lembra de cada machado. Eles não têm pressa: basta o mundo ficar quieto por mil anos, e a floresta fecha sozinha.',
      Fadas: 'Contam que esconderam a Coroa por brincadeira na noite em que o rei morreu, e que ela se partiu na queda. Titânea jura que é mentira, sorrindo. Querem o trono porque seria a melhor travessura de todas.',
      Animalescos: 'Foram caçados por esporte durante três dinastias. Fenra uniu as alcateias com uma lei só: ninguém fica para trás. Agora os caçadores são eles, e o mundo inteiro virou território.',
      Gigantes: 'As montanhas são os avós deles, e as pedreiras dos outros reinos são feridas abertas. Ymra desceu com a neve e não encontrou muro que chegasse ao joelho. Querem um mundo onde ninguém mais olhe para baixo.',
      Elementais: 'Fogo, água, terra e ar eram inimigos até o clima enlouquecer com a queda da Coroa. Primórdio é a trégua dos quatro em um corpo só. Se o clima voltar a obedecer a um rei, eles deixam de existir, então o rei terá de ser ele.',
      Híbridos: 'Nasceram nos laboratórios dos três reinos, que buscavam o soldado perfeito, e foram jogados fora como erros. Kaimera traz no corpo um pouco de cada povo. Ela diz que, por direito de sangue, é herdeira de todos os tronos.',
      Alienígenas: 'O clarão da Coroa se partindo foi visto de muito longe. O Observador veio só anotar, mas a magia daqui não existe em nenhum outro mundo. O relatório dele tem duas palavras: “planeta útil”.' } },
  ],
  fecha: 'Cada partida é uma batalha por três lugares deste mundo. Quem dominar dois deles leva mais um passo em direção ao trono vazio.',
};
const reinoDe = cl => HISTORIA.reinos.find(r => Object.hasOwn(r.classes, cl));
