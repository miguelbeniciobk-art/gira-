import type { Rng } from '../core/rng';
import type { Cultura } from './paises';
import { clubeProibido, jogadorProibido, normalizar } from './proibidos';

interface Fonetica { ini: string[]; fim: string[]; pre: string[]; clubes: string[]; nomes: string[]; sobrenomes: string[] }
const p = (s: string): string[] => s.split(' ').map((x) => x.replace(/_/g, ' '));

const F: Record<Cultura, Fonetica> = {
  pt: {
    ini: p('Ibira Jacu Pira Tapi Guara Araci Itape Cambu Jeri Buriti Sapuca Mara Carna Urui Peroba Ingá Tucu Moju Cari Pindo Oliva Ribei Serra Campi Vali Monte Alde Figuei Lagoa Pedra'),
    fim: p('tinga mirim guaçu rama tuba nópolis lândia pava rana póra neira dela cema rema doso runa quara vília bela nhos'),
    pre: p('Vila Porto Santa Nova Alto Barra'), clubes: ['{c} Futebol Clube', 'Esporte Clube {c}', 'Atlético {c}', 'União {c}', 'Associação {c}', 'Clube Náutico {c}', 'Operários de {c}', 'Grêmio {c}', 'Estrela de {c}', 'Real {c}'],
    nomes: p('Adilson Breno Caíque Danilo Everton Fábio Geovane Heitor Igor Jonas Kauã Leandro Matheus Nathan Otávio Pablo Raí Samuel Tiago Ulisses Vítor Wesley Yago Zeca Murilo Renan Caio Davi Erick Luan Juliano Márcio Nícolas Rogério Sávio Tales Valter Willian Ícaro Bento'),
    sobrenomes: p('Aragão Barreto Camargo Dantas Esteves Falcão Gusmão Holanda Junqueira Lacerda Macedo Nogueira Pacheco Queiroz Rezende Siqueira Tavares Uchôa Valadares Xavier Zanetti Bastos Correia Damasceno Freitas Guedes Lopes Moraes Peixoto Ramalho Sampaio Teles Vilela Assunção Brandão Cardoso Duarte Fontes Pimentel Serpa Trindade Veloso'),
  },
  es: {
    ini: p('Alma Bari Cala Cerra Coli Duero Espi Fuen Guada Huari Jara Lomas Mira Nava Olmo Peña Quilla Riba Salva Talca Umbra Valde Yata Zorri Tuna Pampa Coro Chama Tala Molle'),
    fim: p('lejo mora reña chán quía rilla dales nera zuelo pata huasi lina rosa verde tillo guay cota mires vieja dura monte rey cruz bamba'),
    pre: p('San Villa Puerto Santa Alto Los'), clubes: ['Club Deportivo {c}', 'Atlético {c}', 'Unión {c}', 'Deportivo {c}', 'Sportivo {c}', '{c} Fútbol Club', 'Real {c}', 'Juventud {c}', 'Estrella de {c}', 'Club Social {c}'],
    nomes: p('Adrián Bruno Cristóbal Darío Elías Facundo Gael Hernán Ignacio Joaquín Kevin Leandro Matías Nahuel Octavio Patricio Ramiro Santiago Tomás Ulises Valentín Wilmer Yeison Agustín Benjamín Camilo Damián Esteban Franco Germán Iván Jairo Lisandro Maximiliano Nicolás Rodrigo Sebastián Thiago Braulio Ezequiel'),
    sobrenomes: p('Aguirre Barrientos Cabrera Duarte Escobar Figueroa Galindo Herrera Ibarra Jaramillo Ledesma Maidana Navarrete Olivera Paredes Quiroga Rivas Salcedo Toledo Urrutia Vergara Yáñez Zapata Acosta Benítez Cárdenas Domínguez Espinoza Funes Godínez Lozano Montero Ojeda Pizarro Rosales Sepúlveda Valdivia Villalba Zárate Arrieta'),
  },
  en: {
    ini: p('Ash Bram Cald Dunmor Elder Fen Gran Hollow Inver Kelling Lang Marsh Nether Oak Pem Raven Stain Thorn Under West Whit Yarl Bal Kil Glen Storm Black Hart Mill Crow'),
    fim: p('bourne combe dale field gate ham haven leigh mere ness ridge stead stow thorpe wick worth ton bury ford moor carrick more'),
    pre: p('Great Little Upper Port North East'), clubes: ['{c} Town', '{c} United', '{c} Rovers', '{c} Athletic', '{c} Wanderers', '{c} Albion', '{c} City', '{c} Rangers', '{c} County', '{c} FC'],
    nomes: p('Aidan Barney Callum Dexter Elliot Finlay Gareth Harvey Isaac Jamie Kieran Lewis Mason Nathan Owen Percy Quentin Reece Spencer Toby Vaughn Warren Zach Alfie Brandon Conor Dylan Ewan Freddie Graham Jasper Kyle Liam Marcus Niall Oscar Ruairi Sean Tristan Wyatt'),
    sobrenomes: p('Ashdown Bexley Calloway Drayton Ellwood Fairburn Garrick Hadley Ingram Jarrow Kingsley Lockhart Marlowe Norwood Oakes Pembrook Radcliffe Stanton Thornhill Upton Vickers Whitlock Yardley Abbott Brannigan Corcoran Devlin Farrow Gallagher Hennessy Kerrigan Loxley Mercer Nolan Prescott Quigley Rutledge Sinclair Tully Winslow'),
  },
  fr: {
    ini: p('Aube Beau Char Cler Dor Escla Font Gren Haute Issou Jolie Lunè Mont Neuv Orge Pont Roche Sauv Tour Vaux Vill Bris Cour Val Mar Ferr'),
    fim: p('briac court fort gny lieu mont nay ron sac say tigny vannes ville vray zelle clair doise reuil bois ligny'), pre: p('Saint- Le_ La_ Les_ Mont- Fort-'),
    clubes: ['Olympique {c}', 'Stade {c}', 'AS {c}', 'Racing {c}', 'FC {c}', 'Étoile {c}', 'Union {c}', 'US {c}', 'Sporting {c}', 'Entente {c}'],
    nomes: p('Adrien Bastien Cédric Damien Étienne Florent Gaël Hadrien Ismaël Jules Killian Loïc Mathis Noé Olivier Pierrick Quentin Rayan Sacha Théo Ulysse Valentin William Yanis Zacharie Amadou Boubacar Clément Dorian Enzo Félix Guillaume Ibrahim Jérémy Lassana Moussa Nolan Romain Souleymane Tanguy'),
    sobrenomes: p('Aubert Blanchard Carpentier Delacroix Escoffier Fontaine Girardin Hamelin Jourdan Kermadec Lambert Marchand Noirot Ouvrard Perrin Quesnel Rousselot Sabatier Texier Vasseur Berthier Chevalier Diakité Faye Guérin Koné Lemaire Mercier Ndiaye Poulain Renaudin Sarr Thévenet Vallet Bouvier Camara Dufresne Garnier Traoré Villard'),
  },
  de: {
    ini: p('Adels Birken Dorn Eichen Falken Grün Hohen Ilsen Kaiser Linden Mühl Nieder Ober Platten Rosen Schwarz Tannen Ulmen Wald Zell Stein Wolfs Kirch Hirsch Silber Alten'),
    fim: p('au bach berg brück burg dorf feld furt hausen heim hofen kirchen rode see stadt stein tal wang werder winkel'), pre: p('Bad Sankt Neu- Alt- Groß Klein'),
    clubes: ['FC {c}', 'SV {c}', 'VfB {c}', 'TSV {c}', 'Eintracht {c}', 'Fortuna {c}', 'SpVgg {c}', 'Viktoria {c}', 'Germania {c}', 'Sportfreunde {c}'],
    nomes: p('Anton Bastian Christoph Dominik Emil Fabian Gregor Hendrik Ingo Jannik Konstantin Lennart Moritz Niklas Oskar Philipp Quirin Robin Sebastian Tobias Ulrich Valentin Wolfgang Yannick Zeno Benedikt Clemens Dennis Elias Felix Georg Hannes Jonas Kilian Lorenz Matteo Nils Ruben Simon Till'),
    sobrenomes: p('Achterberg Baumgart Conradi Drexler Eberhardt Falkner Gutmann Hartwig Immel Jansen Kaltenbach Lindner Mertens Neubauer Oswald Pfeiffer Reinhardt Seidel Thalmann Uhlmann Vogler Wegener Zimmer Aigner Brenner Dietz Engel Forster Gruber Hofer Kessler Leitner Moser Nagel Pichler Ritter Steiner Trautmann Winter Zeller'),
  },
  it: {
    ini: p('Alba Bor Castel Dora Este Fior Gra Isola Lago Monte Nove Orta Pietra Rocca San Terra Val Vena Cala Ponte Mira Sera Riva Colle Forte'),
    fim: p('bella chiara dino fiore gnano lunga marina nara novo rica rossa sano tella vecchio verde zano mare gria letto vento'), pre: p('San Santa Borgo Porto Villa Monte'),
    clubes: ['AC {c}', 'US {c}', 'Calcio {c}', 'Virtus {c}', 'Pro {c}', 'Unione {c}', 'SS {c}', 'Aurora {c}', 'Audace {c}', 'Sporting {c}'],
    nomes: p('Alessio Bruno Cesare Davide Edoardo Fabrizio Giacomo Ivano Jacopo Leonardo Matteo Nicola Orlando Pietro Raffaele Simone Tommaso Umberto Valerio Walter Achille Bernardo Corrado Dario Emanuele Filippo Gennaro Ettore Lorenzo Manuel Nevio Ottavio Riccardo Samuele Tiziano Ugo Vincenzo Elia Carlo Diego'),
    sobrenomes: p('Albani Bertolini Caruso DeSantis Esposito Ferraro Galli Iacono Lombardi Marchetti Negri Orsini Pellegrini Quaranta Rinaldi Santoro Tedesco Umbri Valentini Zanella Amato Bianchi Colombo Donati Fabbri Greco Leone Mancini Neri Pagano Ricci Serra Testa Vitale Barone Costa Farina Grassi Moretti Palmieri'),
  },
  nl: {
    ini: p('Appel Berk Dijk Eiken Gras Hoog Kamper Laren Maas Noord Oost Polder Rijn Schoon Tulpen Vis Water Zand Zuid Winter Bloem Kroon Molen Heide Veen'),
    fim: p('beek berg broek dam dorp gem haven hout kerk lo meer oord rade stede veld waard wijk zele zijl burg'), pre: p('Nieuw- Oud- Sint- Groot- Klein- Ter_'),
    clubes: ['VV {c}', 'SC {c}', 'FC {c}', 'Sparta {c}', 'Excelsior {c}', 'KV {c}', 'Quick {c}', 'Racing {c}', 'Koninklijke {c}', 'Be Quick {c}'],
    nomes: p('Aaron Bram Cas Daan Ewout Floris Gijs Hidde Ivo Jelle Koen Lars Maarten Niels Olaf Pim Quinten Rens Sander Thijs Ward Xander Yorick Zeger Arne Bert Dries Emiel Geert Jasper Klaas Lander Mats Noud Pepijn Ruben Sem Tijn Wout Joris'),
    sobrenomes: p('Aerts Bakker Claes Dekker Everts Fransen Gerritsen Hendriks Jacobs Kuipers Lemmens Maes Nijs Oosterhuis Peeters Roelofs Smeets Timmer Verbeek Willems Zwart Bosman DeWit Goossens Hermans Koster Lammers Mulder Pauwels Schouten Terpstra VanLoon Vermeer Visser Wouters Zeegers Brouwer Dijkstra Hoekstra Postma'),
  },
  nor: {
    ini: p('Ask Bjørn Dal Eke Fager Gran Hav Is Kvarn Lind Mos Nor Ost Rønne Sand Skog Sten Sund Tor Ulv Var Ves Åker Ør Elg'),
    fim: p('berga borg by dal fjord fors gård hamn havn holm köping lunda nes ryd stad strand sund torp vik vang'), pre: p('Nye_ Store_ Lille_ Øvre_ Sankt_ Gamle_'),
    clubes: ['{c} IF', '{c} BK', '{c} FK', 'IK {c}', '{c} IL', '{c} Boldklub', 'IFK {c}', '{c} FF', 'SK {c}', '{c} SK'],
    nomes: p('Anders Birk Casper Daniel Eskil Frederik Gustav Håkon Isak Jesper Kristoffer Linus Magnus Nikolai Ola Patrik Rasmus Sigurd Tobias Ulrik Viggo William Aksel Björn Carl Emil Filip Henrik Jonas Kasper Lars Mikkel Noah Oskar Sander Sverre Theodor Tor Vetle Hugo'),
    sobrenomes: p('Aas Bakken Christiansen Dahl Ekström Frandsen Granlund Holmberg Iversen Jeppesen Kvist Lindqvist Mikkelsen Nyberg Olesen Pettersen Rydberg Solheim Thorsen Vestergaard Wallin Åkerman Berntsen Dalgaard Engström Fossum Gundersen Hedlund Jørgensen Kjær Lunde Moen Nordin Ravn Sandberg Strand Toft Ulven Winther Østby'),
  },
  esl: {
    ini: p('Biel Czar Dobro Grod Jas Kamen Lipo Miro Nowo Ostro Podo Rad Staro Tarno Wiel Zamo Brzo Horo Krasno Lesno Javo Beno Hole Vyso Dubo'),
    fim: p('bor chów dek gora grad ice kov lany mierz nica polna rzec sko slav tyn wice zno vec lava vany'), pre: p('Nowy_ Stary_ Horní_ Wielki_ Biały_ Dolní_'),
    clubes: ['KS {c}', 'Górnik {c}', 'Sokol {c}', 'Polonia {c}', 'FK {c}', 'Unia {c}', 'Tatran {c}', 'Orzel {c}', 'Stal {c}', 'TJ {c}'],
    nomes: p('Adam Bartosz Cyprian Dawid Eryk Filip Grzegorz Hubert Igor Jakub Kacper Lukáš Marek Norbert Ondřej Patryk Radek Szymon Tomáš Václav Wiktor Zbyněk Antonín Bohdan Dominik Emil Franciszek Hynek Jan Karel Libor Maciej Miroslav Oldřich Paweł Roman Stanisław Tadeusz Vojtěch Michal'),
    sobrenomes: p('Adamczyk Bednář Cieślak Dvořák Fiala Górski Hájek Jankowski Kolář Lisowski Malý Nowicki Olszewski Pospíšil Rogalski Sikora Tomczak Urban Veselý Wrona Zając Bartoš Czarnecki Dudek Havel Jelínek Kaczmarek Kubík Maciejewski Novotný Pawlak Růžička Sadowski Švec Tkáč Walczak Zelený Horváth Kováč Baran'),
  },
  sul: {
    ini: p('Bela Brod Crno Dobro Gora Jablan Kamen Lipo Mar Novo Orah Petro Rav Sin Trebin Vino Zele Jezer Kosti Slavo Bistri Duga Grma Hum Vuko'),
    fim: p('brdo čani gaj grad ica jevac kovo luka mir nik polje rijek sela stina šte vac var voda zor dol'), pre: p('Novi_ Stari_ Donji_ Gornji_ Sveti_ Veliki_'),
    clubes: ['NK {c}', 'FK {c}', 'Sloga {c}', 'Jedinstvo {c}', 'Mladost {c}', 'Radnički {c}', 'Borac {c}', 'Zvijezda {c}', 'Napredak {c}', 'Omladinac {c}'],
    nomes: p('Ante Bojan Dejan Emir Filip Goran Hrvoje Igor Jovan Krešimir Lazar Marko Nenad Ognjen Petar Rade Stefan Tomislav Uroš Vedran Zoran Aleksa Borna Damir Duje Dragan Josip Kristijan Lovro Miloš Nikola Pavle Roko Slaven Strahinja Toni Veljko Vuk Zvonimir Andrija'),
    sobrenomes: p('Antić Babić Cvetković Dragović Filipović Grgić Horvat Ilić Jurić Kovačević Lazić Marić Nikolić Obradović Pavlović Radić Savić Tomić Vuković Zorić Blažević Bogdanović Đurić Grubišić Janković Knežević Lončar Matić Novak Perković Ristić Stanković Šarić Todorović Vasić Vidović Živković Bašić Marušić Zec'),
  },
  ua: {
    ini: p('Bila Chorno Dubo Hory Kalyn Krasno Lysy Mykol Novo Ozer Polta Rivn Slavu Sten Tern Uman Verkh Yaro Zeleno Zoloto Bere Kremin Stepo Vyshne Luho'),
    fim: p('bir chyn dar hirsk ivka krai lisk mir nytsia pil rohy shyn slav stav tyn vets voda yar zhyn hrad'), pre: p('Nova_ Stara_ Velyka_ Mala_ Verkhnia_ Bila_'),
    clubes: ['FC {c}', 'Metalurh {c}', 'Nyva {c}', 'Avanhard {c}', 'Lokomotyv {c}', 'Kolos {c}', 'Hirnyk {c}', 'Chaika {c}', 'Spartak {c}', 'Zirka {c}'],
    nomes: p('Andriy Bohdan Danylo Eduard Fedir Hryhoriy Ihor Kyrylo Leonid Maksym Nazar Oleh Pavlo Roman Serhiy Taras Vadym Yaroslav Zakhar Anton Borys Denys Heorhiy Ivan Kostiantyn Lev Mykyta Oleksiy Petro Ruslan Stepan Tymofiy Valeriy Viktor Yehor Yuriy Artur Dmytro Illia Vitaliy'),
    sobrenomes: p('Andrushko Bondar Chernenko Demchuk Fedorenko Hnatiuk Ivashchenko Kravets Lysenko Marchuk Nesterenko Oliynyk Panchenko Romaniuk Savchuk Tkachenko Vasylenko Yurchenko Zakharchuk Babenko Danylenko Hordiyenko Koval Lutsenko Melnyk Ostapenko Petrenko Rudenko Shevchuk Tymoshchuk Voronin Yaremchuk Zinko Boyko Honchar Kushnir Moroz Pavlenko Sydorenko Bilous'),
  },
  ro: {
    ini: p('Alba Brad Cali Dorna Făge Gala Hârla Izvor Lupe Măgu Negru Oltea Pietro Râmni Săli Târna Urzi Vale Zărne Bota Codru Fântâ Mure Poia Runcu'),
    fim: p('bești ceni dava eni gara iești lac mări nești oara peni rău sani șani teni unda văț zești dești lești'), pre: p('Satu_ Valea_ Piatra_ Târgu_ Baia_ Podu_'),
    clubes: ['FC {c}', 'CS {c}', 'Unirea {c}', 'Gloria {c}', 'Viitorul {c}', 'Petrolul {c}', 'Victoria {c}', 'Metalul {c}', 'Olimpia {c}', 'Progresul {c}'],
    nomes: p('Alexandru Bogdan Cătălin Darius Emil Florin George Horia Ionuț Laurențiu Marius Nicolae Ovidiu Paul Răzvan Sorin Tudor Valentin Vlad Andrei Claudiu Costin Daniel Dragoș Eduard Gabriel Iulian Lucian Mihai Mircea Octavian Radu Robert Sergiu Ștefan Teodor Victor Cosmin Denis Silviu'),
    sobrenomes: p('Albu Bălan Ciobanu Dobre Enache Florea Ghiță Iordache Lazăr Manole Neagu Olaru Pârvu Rusu Stoica Toma Ungureanu Vasile Zaharia Anghel Barbu Cojocaru Dinu Dragomir Filip Grigore Ilie Luca Marin Moldovan Nistor Oprea Petrescu Rotaru Sandu Șerban Tănase Văduva Voicu Crăciun'),
  },
  hu: {
    ini: p('Alma Bodor Csere Diós Erdő Fekete Gyön Hárs Ibolya Kerek Liget Mező Nagy Orosz Páva Rózsa Szent Tisza Újvár Vörös Zöld Kis Halas Körös Szarvas'),
    fim: p('bánya csaba egyház falva fürdő halom háza hely kér kút liget mart patak szabad szeg szőlő telek vár völgy udvar'), pre: p('Kis- Nagy- Új- Ó- Felső- Alsó-'),
    clubes: ['{c} FC', '{c} SE', '{c} TK', '{c} VSC', '{c} AC', '{c} Vasas', '{c} Kinizsi', '{c} Spartacus', '{c} Egyetértés', '{c} Haladás'],
    nomes: p('Ádám Balázs Csaba Dániel Endre Ferenc Gábor Henrik István János Kristóf Levente Máté Norbert Olivér Péter Richárd Sándor Tamás Viktor Zoltán Attila Bence Dávid Ervin Gergő Imre József Kornél László Márk Nándor Patrik Roland Szabolcs Tibor Vince Zalán Ákos Botond'),
    sobrenomes: p('Antal Balogh Csonka Deák Erdélyi Farkas Gulyás Hegedűs Illés Jakab Katona Lakatos Mészáros Nemes Orbán Pásztor Rácz Sipos Takács Urbán Varga Zsoldos Bakó Bodnár Dobos Fazekas Gál Halász Juhász Kelemen Lukács Molnár Novák Oláh Pintér Simon Szalai Tóth Veres Vass'),
  },
  gr: {
    ini: p('Agra Argo Dendro Elaio Galato Helio Kala Karto Litho Mega Neo Olymo Palaio Petro Rodo Spilia Thalas Vasilo Xero Zeno Amfi Kryo Lefko Mavro Platy'),
    fim: p('chori dromi gialos kastro komi lakki limni mandri nisi petra pigi polis pyrgos rema skala sostis stavro thea vouni vrysi'), pre: p('Agios_ Nea_ Ano_ Kato_ Palaia_ Megali_'),
    clubes: ['AO {c}', 'PAS {c}', 'Ethnikos {c}', 'Iraklis {c}', 'Doxa {c}', 'Apollon {c}', 'Niki {c}', 'Asteras {c}', 'Atromitos {c}', 'Panionios {c}'],
    nomes: p('Alexandros Anastasios Christos Dimitris Evangelos Fotis Giorgos Ilias Kostas Lefteris Manolis Nikos Orestis Panagiotis Stavros Thanasis Vasilis Yannis Zisis Achilleas Angelos Apostolos Charalampos Dionysis Efthymis Grigoris Ioannis Konstantinos Lazaros Michalis Pavlos Petros Sotiris Spyros Stelios Taxiarchis Theodoros Tryfon Vangelis Marios'),
    sobrenomes: p('Alexiou Bakas Christou Dimou Economou Fotiadis Georgiou Hatzis Ioannidis Karras Lambrou Makris Nikolaou Oikonomidis Pappas Rallis Stathis Tsakalos Vlachos Xenakis Zervas Antoniou Dallas Galanis Kalogeras Kotsis Liakos Manos Moustakas Panagos Petridis Roussos Sarris Sideris Tasios Tzanis Vasileiou Voulgaris Zikos Andreou'),
  },
  tr: {
    ini: p('Ak Altın Bey Boz Çam Dere Elma Gök Gül İnce Kara Kızıl Koca Mavi Orta Pınar Sarı Taş Uzun Yeşil Yıldız Kır Yeni Demir Kuru'),
    fim: p('ağaç bahçe bayır burun çay dağ dere göl hisar kale kaya köprü köy kuyu ova pazar su tepe yayla yurt'), pre: p('Yeni_ Eski_ Büyük_ Küçük_ Aşağı_ Yukarı_'),
    clubes: ['{c}spor', '{c} Gençlik', '{c} Belediye', '{c} İdman Yurdu', '{c} Gücü', '{c} FK', '{c} Yıldızı', '{c} Birliği', '{c} Demir', '{c} SK'],
    nomes: p('Ahmet Berk Cem Deniz Emre Furkan Gökhan Halil İlker Kaan Levent Mert Necip Oğuz Ömer Polat Rıza Selim Tolga Umut Volkan Yasin Zafer Alper Barış Can Doruk Ege Ferhat Hasan İsmail Kerem Mustafa Onur Orkun Serkan Sinan Taylan Yiğit Eren'),
    sobrenomes: p('Akın Bulut Çelik Demirci Erdem Fidan Güneş Kaplan Korkmaz Öztürk Polat Sarı Şahin Taş Uçar Uysal Yalçın Yıldırım Zengin Aksoy Aslan Bayram Bozkurt Coşkun Doğan Ekinci Gündüz Kara Kaya Keskin Koç Mutlu Özdemir Özkan Sezer Tekin Toprak Turan Ünal Yavuz'),
  },
  fi: {
    ini: p('Aho Haapa Harju Hiekka Hirvi Järven Kallio Kangas Karhu Kivi Koivu Korpi Kuusi Lappa Lehto Luoto Metsä Mänty Niemi Pelto Ranta Salo Suvi Talvi Vuori'),
    fim: p('harju järvi joki kallio kangas kari korpi koski kylä lahti laakso lampi linna mäki niemi pää saari salmi suo vaara'), pre: p('Uusi_ Vanha_ Iso_ Pikku_ Ylä- Ala-'),
    clubes: ['{c} PS', 'FC {c}', '{c} Pallo', '{c} Veikot', '{c} JK', '{c} Kiri', '{c} Reipas', '{c} Toverit', '{c} Into', '{c} Palloseura'],
    nomes: p('Aapo Benjamin Eero Elias Henri Iiro Jaakko Joonas Kalle Kimmo Lauri Markus Mikko Niko Onni Oskari Otto Paavo Pekka Petteri Riku Roope Sakari Samuel Santeri Severi Tapio Timo Tomi Tuomas Tuukka Valtteri Veikko Ville Aleksi Arttu Jesse Juho Konsta Miro'),
    sobrenomes: p('Aaltonen Ahonen Hakala Heikkinen Hiltunen Huttunen Järvinen Kallio Karjalainen Kinnunen Koivisto Korhonen Koskinen Laaksonen Lahtinen Laine Lehtonen Leppänen Lindroos Manninen Mattila Mäkelä Niemelä Nieminen Nurmi Ojala Peltonen Pitkänen Rantanen Räsänen Saarinen Salminen Salonen Savolainen Toivonen Tuominen Turunen Virtanen Väisänen Ylönen'),
  },
};

export interface NomeClube { nome: string; curto: string; cidade: string; sigla: string }

/** Gera um clube com nome inédito. `usados` recebe as chaves normalizadas (nome e cidade). */
export function gerarNomeClube(rng: Rng, cultura: Cultura, usados: Set<string>): NomeClube {
  const f = F[cultura];
  for (let t = 0; t < 5000; t++) {
    let cidade = rng.pick(f.ini) + rng.pick(f.fim);
    if (rng.chance(t > 200 ? 0.7 : 0.14)) {
      const pre = rng.pick(f.pre);
      cidade = /[-\s]$/.test(pre) ? pre + cidade : `${pre} ${cidade}`;
    }
    const nome = rng.pick(f.clubes).replace('{c}', cidade);
    const kC = `c:${normalizar(cidade)}`, kN = `n:${normalizar(nome)}`;
    if (usados.has(kC) || usados.has(kN) || clubeProibido(nome, cidade)) continue;
    usados.add(kC);
    usados.add(kN);
    const letras = normalizar(cidade).replace(/ /g, '').toUpperCase();
    return { nome, curto: cidade, cidade, sigla: letras.slice(0, 2) + (letras[Math.min(letras.length - 1, 4)] ?? 'X') };
  }
  throw new Error(`Não foi possível gerar nome de clube para ${cultura}`);
}

export interface NomePessoa { nome: string; sobrenome: string }
/** Gera nome de pessoa. Se `usados` for informado, garante que o nome completo seja inédito no conjunto. */
export function gerarNomePessoa(rng: Rng, cultura: Cultura, usados?: Set<string>): NomePessoa {
  const f = F[cultura];
  for (let t = 0; ; t++) {
    const nome = rng.pick(f.nomes);
    let sobrenome = rng.pick(f.sobrenomes);
    if (t > 3 || rng.chance(0.08)) {
      const s2 = rng.pick(f.sobrenomes);
      if (s2 !== sobrenome) sobrenome = `${sobrenome} ${s2}`;
    }
    if (jogadorProibido(nome, sobrenome)) continue;
    if (usados && t < 500) {
      const k = normalizar(`${nome} ${sobrenome}`);
      if (usados.has(k)) continue;
      usados.add(k);
    }
    return { nome, sobrenome };
  }
}
export const gerarNomeEstadio = (rng: Rng, cidade: string, cultura: Cultura): string => {
  const s = rng.pick(F[cultura].sobrenomes);
  return rng.pick([`Estádio ${s}`, `Arena ${cidade}`, `Parque ${s}`, `Estádio Municipal de ${cidade}`, `Campo do ${s}`, `Arena ${s}`]);
};
