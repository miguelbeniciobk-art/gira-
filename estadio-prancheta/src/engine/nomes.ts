import type { Idioma } from './paises';
import type { Rng } from './rng';

/**
 * Nomes 100% fictícios: lugares e sobrenomes são montados com sílabas inventadas.
 * PROIBIDOS barra coincidências com clubes ou cidades-sede reais.
 */
interface Lexico {
  raiz: string[]; fim: string[];
  /** '#' é trocado pelo nome do lugar. */
  clube: string[];
  nome: string[]; sobreRaiz: string[]; sobreFim: string[]; estadio: string;
}
const l = (s: string) => s.split(' ');

export const LEXICO: Record<Idioma, Lexico> = {
  lus: {
    raiz: l('Arvo Belmi Cauri Dorva Estrel Farou Guari Itamo Jacur Lumi Mirat Nova Ouri Pedra Queri Ribal Serra Taqua Umbar Vales'),
    fim: l('nópolis lândia veras tinga brava pema dal guá mir voso ndeira lva'),
    clube: ['# FC', 'Atlético #', 'Esportivo #', 'União #', '# Clube', 'Associação #'],
    nome: l('Caio Davi Enzo Heitor Igor Joaquim Luan Murilo Nilo Otávio Rafael Samuel Tomás Vítor Yago Breno Cauã Danilo Iuri Levi'),
    sobreRaiz: l('Bard Calv Dorn Fral Gouv Jand Lour Mav Norb Pess Quin Sald Trav Urb Vald Zamb'),
    sobreFim: l('elo ães ino osa edo ares eira orim ada ulho'), estadio: 'Arena #',
  },
  his: {
    raiz: l('Alcor Bramo Cerro Duraz Esmer Fuent Galvi Huaro Iruma Jarami Laure Marqu Nevad Olivar Palmi Quebra Rosal Sauce Torre Urdal Vallej Yaraví Zorzal Monte'),
    fim: l('ales ena illas ondo ura azul agua anza eño erro ique osa uya ado'),
    clube: ['Atlético #', 'Deportivo #', '# FC', 'Unión #', 'Sportivo #', 'Club #', 'Juventud #'],
    nome: l('Adrián Bruno Ciro Dante Elías Facundo Gael Hugo Ibai Joel Lautaro Mateo Nahuel Óscar Pablo Ramiro Saúl Teo Unai Valentín'),
    sobreRaiz: l('Albor Barz Cald Echar Fonsal Garm Hurt Iriz Ledes Mend Oroz Pald Quir Rebol Sant Tab Urr Vill Yañ Zul'),
    sobreFim: l('ano ondo eda ique ales ero ibar osa uña eta'), estadio: 'Estadio #',
  },
  ing: {
    raiz: l('Ash Brack Cold Dun Elder Fern Glen Hart Iron Kings Lang Mill North Oak Pem Raven Stone Thorn West Wold'),
    fim: l('bourne croft den field gate ham hurst lock mere ridge stead wick worthy moor'),
    clube: ['# Town', '# United', '# Rovers', '# Athletic', '# FC', '# Albion'],
    nome: l('Alfie Ben Callum Dylan Ethan Finn George Harvey Isaac Jude Kit Lewis Mason Nathan Owen Rhys Scott Toby Will Zach'),
    sobreRaiz: l('Ack Birk Crom Dray Ells Fair Grim Hald Kirk Lind Marl Nor Pend Rad Scar Tarn Under Wend'),
    sobreFim: l('ley sworth ton by well den shaw more stock ridge'), estadio: '# Park',
  },
  ita: {
    raiz: l('Albar Borgo Castel Dorla Ferra Grano Lavi Monfer Orbe Pietra Roven Sasso Torre Valdo Verol Zanno'),
    fim: l('nera telli gnano leto rino cella vento lunga mara stura franca'),
    clube: ['US #', '# Calcio', 'AC #', 'Virtus #', 'Polisportiva #', 'FC #'],
    nome: l('Alessio Biagio Carlo Dario Elia Fabio Gianni Ivano Luca Marco Nicolò Oreste Pietro Renzo Sandro Tiziano Ugo Vito'),
    sobreRaiz: l('Albon Barz Cavig Dall Ferr Garb Lamb Mor Nard Pagn Quar Rov Salv Tost Vend Zamb'),
    sobreFim: l('elli atti ini osso ero ucci ari onte ago'), estadio: 'Stadio #',
  },
  ger: {
    raiz: l('Alten Birken Dorn Eichen Falken Grau Hohen Kalten Linden Mühl Neu Ober Rothen Stein Tannen Wald Winter Ziegel'),
    fim: l('bach berg brück dorf feld furt hagen hain heim rode stedt tal'),
    clube: ['SV #', 'FC #', 'TSV #', 'VfL #', 'Sportfreunde #', '# 07'],
    nome: l('Anton Bastian Clemens Dirk Emil Felix Gregor Hannes Jonas Kilian Lukas Moritz Niklas Oskar Paul Ruben Stefan Theo'),
    sobreRaiz: l('Acker Brand Dorn Eber Falk Grün Hart Kess Lang Morg Nied Ott Rein Schell Tann Voll Wink'),
    sobreFim: l('mann ler hart stein wald hofer rich ner brink'), estadio: '#-Stadion',
  },
  fra: {
    raiz: l('Argen Beau Chante Dor Fonte Gran Haute Lor Mont Neuve Orval Pierre Roche Sauve Ternay Vaux Vill'),
    fim: l('court fleur lac mare noix rive sel tour val villiers vigne combe'),
    clube: ['Olympique #', 'Stade #', 'FC #', 'AS #', 'Racing #', 'Union #'],
    nome: l('Adrien Baptiste Cédric Damien Étienne Florian Gaël Hugo Julien Loïc Maël Noé Olivier Quentin Rémi Sacha Théo Yann'),
    sobreRaiz: l('Aub Barr Chal Delm Fauv Garn Hamel Jol Lacr March Noir Perr Rouss Sav Tess Vern'),
    sobreFim: l('ier eau ard in ois elle ot ac illon'), estadio: 'Stade de #',
  },
  hol: {
    raiz: l('Achter Bloem Duin Elzen Goud Heide Kerk Lage Molen Noorder Ooster Polder Riet Schoon Veen Wester Zand'),
    fim: l('beek berg dam dijk huizen kerk laan loo meer veld woude'),
    clube: ['FC #', 'SC #', 'VV #', '# Boys', 'SV #', 'DVS #'],
    nome: l('Bram Cas Daan Evert Floris Gijs Hidde Jelle Koen Lars Mees Niels Pim Ruben Sem Teun Wout'),
    sobreRaiz: l('Aark Bron Hoek Jans Kloos Lind Moll Ooster Post Roel Stee Terp Vaal Wess'),
    sobreFim: l('stra ma man sen berg veld en ers'), estadio: '# Stadion',
  },
  nor: {
    raiz: l('Ask Bjørk Dal Elv Fjell Grøn Hav Isen Kvit Lille Møl Nord Rav Sand Skog Sol Torn Vester Vind'),
    fim: l('bekk borg by fors gård havn heim holm lund nes stad vik'),
    clube: ['# IF', '# BK', '# FK', 'IK #', '# SK', 'FF #'],
    nome: l('Aksel Birk Didrik Eskil Filip Gustav Henrik Isak Jens Kasper Lasse Magnus Nils Oliver Rasmus Sander Tobias Viggo'),
    sobreRaiz: l('Aske Bakk Dahl Engst Fos Grav Halv Iver Knud Lind Mors Nygr Ravn Sten Thor Vest'),
    sobreFim: l('sen lund berg gaard rud dal strøm vik'), estadio: '# Arena',
  },
  esl: {
    raiz: l('Bela Cerno Dobra Gora Horno Jasno Kamen Krasno Lipo Medvo Novo Orlo Podo Rado Slavo Stari Topo Vrano Zelo Zlato'),
    fim: l('brod dol grad hora jarek kovo lovac mir polje slav vice vodna'),
    clube: ['FK #', 'NK #', 'Sokol #', '# 1919', 'Radnik #', 'Jedinstvo #', 'SK #'],
    nome: l('Andrej Bojan Damir Emil Filip Goran Ivan Jakub Karel Luka Marek Nikola Ondrej Pavel Roman Stefan Tomasz Viktor Zoran'),
    sobreRaiz: l('Bar Cern Dvor Gavr Hol Jan Kov Lis Mal Nov Orl Pol Rad Sed Tom Vuk Zel'),
    sobreFim: l('anek ovic ski enko ević ák inec arov ulin'), estadio: 'Stadion #',
  },
  gre: {
    raiz: l('Aeri Chryso Drako Elato Gala Helio Kala Lefko Mavro Neo Petro Psilo Sideri Therma Xero'),
    fim: l('chori kastro limni nisi petra polis poros rema spilia vouni vrysi'),
    clube: ['AO #', 'Athlitikos #', 'AS #', 'Doxa #', 'Ethnikos #', 'Niki #'],
    nome: l('Alexis Christos Dimitris Fotis Giorgos Ilias Kostas Lefteris Manolis Nikos Petros Sotiris Takis Vasilis Yannis'),
    sobreRaiz: l('Andro Chatzi Dela Fotia Gala Kara Lamb Makr Niko Papa Rall Stavr Theo Vlach'),
    sobreFim: l('poulos kis idis nakis lidis tos ras matis'), estadio: 'Stadio #',
  },
  tur: {
    raiz: l('Ak Altın Boz Çınar Demir Gök Gül Kara Kızıl Mavi Sarı Taş Yeşil Yıldız Zeytin'),
    fim: l('bahçe belen çay dağ dere hisar kent köy orman pınar su tepe yurt'),
    clube: ['#spor', '# SK', '# Gücü', '# FK', 'Yeni #', '# İdman'],
    nome: l('Ahmet Barış Cem Deniz Emre Furkan Görkem Halil İlker Kaan Levent Mert Okan Onur Serkan Tolga Umut Yusuf'),
    sobreRaiz: l('Ak Bay Can Dal Er Gün Kay Koç Öz Sarı Soy Tan Uç Yal Yıl'),
    sobreFim: l('demir soylu kaya taş han gil man oğlu er çelik'), estadio: '# Stadı',
  },
  hun: {
    raiz: l('Alsó Bükk Csend Erdő Fehér Galam Hárs Király Lomb Nagy Ormos Piros Szárny Tölgy Vízi Zöld'),
    fim: l('falva háza hegy kút liget mező patak szállás telek vár völgy'),
    clube: ['# FC', '# SE', '# TK', '# SC', 'Haladó #'],
    nome: l('Ádám Balázs Csaba Dániel Ferenc Gergő István János Krisztián László Máté Norbert Péter Tamás Zsolt'),
    sobreRaiz: l('Bar Csik Dob Erd Farag Gál Hor Kis Lak Mol Pál Rác Sáf Tak Var'),
    sobreFim: l('ossy ányi os ári dai ér ics falvi'), estadio: '# Stadion',
  },
  rom: {
    raiz: l('Alba Brădu Câmpu Dealu Fânta Gura Izvo Lunca Măgu Negru Piatra Râu Stejar Valea Zimbru'),
    fim: l('leni neşti rina soara vata lung mare şoiu tina reni'),
    clube: ['FC #', 'CS #', 'Viitorul #', 'AFC #', 'Gloria #'],
    nome: l('Adrian Bogdan Cristian Dragoş Emil Florin George Ionuţ Liviu Marius Nicolae Ovidiu Răzvan Sorin Vlad'),
    sobreRaiz: l('Alb Barb Ciob Dragom Flor Grig Ion Lup Mold Neg Pop Rusn Stan Tud Vas'),
    sobreFim: l('escu eanu aru oiu ache iţă ean'), estadio: 'Stadionul #',
  },
};

/** Trechos (sem acento, minúsculos) de clubes e cidades-sede reais. */
export const PROIBIDOS = l(
  'flamengo palmeiras corinthians santos gremio internacional cruzeiro botafogo fluminense vasco bahia fortaleza ' +
  'vitoria cuiaba goias chapecoense criciuma bragantino mirassol novorizontino boca river independiente ' +
  'velez huracan lanus banfield penarol nacional millonarios junior olimpia libertad colocolo alianza ' +
  'universitario cristal bolivar strongest caracas barcelona madrid sevilla betis valencia villarreal bilbao sociedad ' +
  'girona osasuna getafe alaves mallorca espanyol levante elche oviedo arsenal chelsea liverpool everton manchester ' +
  'tottenham newcastle brighton fulham brentford bournemouth nottingham leicester leeds burnley sunderland southampton ' +
  'wolverhampton westham crystal millwall millfield juventus milan inter roma lazio napoli atalanta fiorentina bologna ' +
  'torino udinese genoa sassuolo verona cagliari parma lecce como cremonese bayern dortmund leverkusen leipzig ' +
  'stuttgart frankfurt freiburg hoffenheim bremen augsburg mainz koln hamburger schalke hertha ' +
  'paris marseille lyon monaco lille rennes nice lens nantes strasbourg toulouse brest benfica porto sporting braga ' +
  'guimaraes ajax eindhoven feyenoord alkmaar twente utrecht waalwijk brugge anderlecht genk gent antwerp galatasaray ' +
  'fenerbahce besiktas trabzon praha plzen ostrava olympiacos panathinaikos rosenborg molde brann legia poznan krakow ' +
  'kobenhavn brondby midtjylland rapid salzburg sturm basel zurich celtic rangers aberdeen hibernian malmo ' +
  'hammarby zagreb split rijeka zvezda partizan shakhtar dynamo ferencvaros ujpest debrecen steaua cluj craiova ' +
  'maribor ljubljana bratislava trnava zilina bohemians shamrock dundalk steinbach rothenburg karagumruk goztepe ' +
  'beauvais northwich cerronacional monterosa bahce sandvik nordstad novigrad beograd'
);
const semAcento = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/ı/g, 'i').toLowerCase();
export const nomePermitido = (nome: string) => {
  const limpo = semAcento(nome);
  const palavras = limpo.split(/[^a-z]+/);
  const junto = palavras.join('');
  return !PROIBIDOS.some((x) => (x.length <= 5 ? palavras.includes(x) : junto.includes(x)));
};

const juntar = (a: string, b: string) => a + (a.at(-1) === b[0] ? b.slice(1) : b);
export function nomeDeLugar(rng: Rng, idioma: Idioma): string {
  const lex = LEXICO[idioma];
  return juntar(rng.escolher(lex.raiz), rng.escolher(lex.fim));
}
export function nomeDePessoa(rng: Rng, idioma: Idioma): string {
  const lex = LEXICO[idioma];
  return `${rng.escolher(lex.nome)} ${juntar(rng.escolher(lex.sobreRaiz), rng.escolher(lex.sobreFim))}`;
}
export function siglaDe(lugar: string): string {
  const s = semAcento(lugar).replace(/[^a-z]/g, '');
  const cons = s.slice(1).replace(/[aeiou]/g, '');
  return (s[0] + (cons[0] ?? s[1]) + (cons.at(-1) ?? s[2])).toUpperCase();
}
