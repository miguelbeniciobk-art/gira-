/** Listas de verificação: nomes reais que o gerador nunca pode produzir. */
const CLUBES = `flamengo,palmeiras,corinthians,santos,sao paulo,gremio,internacional,cruzeiro,atletico mineiro,botafogo,fluminense,vasco,vasco da gama,bahia,vitoria,fortaleza,ceara,sport,sport recife,nautico,santa cruz,goias,coritiba,athletico,athletico paranaense,parana,chapecoense,avai,figueirense,criciuma,joinville,juventude,caxias,ponte preta,guarani,bragantino,red bull,mirassol,novorizontino,ituano,portuguesa,america mineiro,cuiaba,remo,paysandu,abc,america,csa,crb,sampaio correa,moto club,vila nova,operario,londrina,maringa,brusque,tombense,ypiranga,brasil de pelotas,
boca juniors,boca,river plate,river,racing,independiente,san lorenzo,huracan,velez,velez sarsfield,estudiantes,gimnasia,rosario central,newells,newells old boys,talleres,belgrano,instituto,banfield,lanus,argentinos juniors,platense,tigre,union,colon,godoy cruz,sarmiento,defensa y justicia,barracas central,
penarol,nacional,defensor,danubio,wanderers,liverpool,cerro,colo colo,universidad de chile,universidad catolica,cobreloa,palestino,audax italiano,huachipato,ohiggins,everton,millonarios,santa fe,america de cali,deportivo cali,atletico nacional,medellin,junior,once caldas,tolima,bucaramanga,barcelona,emelec,ldu,liga de quito,aucas,delfin,olimpia,cerro porteno,libertad,guarani asuncion,alianza lima,universitario,sporting cristal,melgar,cienciano,bolivar,the strongest,oriente petrolero,blooming,wilstermann,caracas,tachira,zamora,
arsenal,chelsea,tottenham,manchester united,manchester city,manchester,leeds,leicester,aston villa,villa,birmingham,west ham,newcastle,sunderland,middlesbrough,wolverhampton,wolves,crystal palace,fulham,brentford,brighton,southampton,portsmouth,bournemouth,nottingham,nottingham forest,derby,sheffield,burnley,blackburn,bolton,watford,norwich,ipswich,stoke,hull,swansea,cardiff,reading,luton,coventry,millwall,charlton,preston,barnsley,wigan,wrexham,
real madrid,madrid,atletico madrid,athletic bilbao,bilbao,sevilla,betis,valencia,villarreal,real sociedad,celta,celta vigo,vigo,osasuna,getafe,espanyol,mallorca,girona,levante,malaga,granada,cadiz,zaragoza,oviedo,gijon,valladolid,almeria,elche,rayo vallecano,alaves,las palmas,leganes,deportivo la coruna,
juventus,milan,inter,roma,lazio,napoli,fiorentina,torino,atalanta,bologna,udinese,sampdoria,genoa,cagliari,verona,parma,empoli,sassuolo,lecce,salernitana,monza,palermo,bari,como,venezia,spezia,brescia,cremonese,frosinone,pisa,
bayern,bayern munchen,munchen,dortmund,borussia dortmund,leverkusen,leipzig,schalke,hamburg,werder,bremen,stuttgart,frankfurt,koln,wolfsburg,gladbach,monchengladbach,mainz,hoffenheim,augsburg,freiburg,hertha,berlin,union berlin,nurnberg,bochum,hannover,dusseldorf,kaiserslautern,st pauli,
paris saint germain,paris,marseille,lyon,monaco,lille,nice,rennes,lens,nantes,bordeaux,montpellier,strasbourg,saint etienne,toulouse,reims,brest,lorient,metz,nancy,auxerre,le havre,angers,
benfica,porto,sporting,braga,guimaraes,maritimo,belenenses,boavista,rio ave,famalicao,gil vicente,estoril,moreirense,arouca,ajax,psv,eindhoven,feyenoord,rotterdam,amsterdam,az,alkmaar,twente,utrecht,groningen,heerenveen,vitesse,nijmegen,anderlecht,club brugge,brugge,gent,genk,standard,liege,antwerp,charleroi,mechelen,
galatasaray,fenerbahce,besiktas,trabzonspor,basaksehir,istanbul,ankara,bursaspor,konyaspor,celtic,rangers,glasgow,aberdeen,hearts,hibernian,edinburgh,dundee,motherwell,kilmarnock,rapid,rapid wien,austria wien,wien,salzburg,sturm graz,graz,linz,basel,young boys,bern,zurich,grasshopper,luzern,servette,lugano,sion,
olympiacos,panathinaikos,aek,paok,aris,kobenhavn,copenhagen,brondby,midtjylland,nordsjaelland,aarhus,malmo,aik,djurgarden,hammarby,goteborg,elfsborg,hacken,rosenborg,molde,bodo glimt,bodo,brann,viking,lillestrom,legia,warszawa,lech,poznan,wisla,krakow,cracovia,rakow,gdansk,slask,wroclaw,sparta praha,praha,slavia,slavia praha,viktoria plzen,plzen,ostrava,banik,brno,slovan,bratislava,trnava,zilina,kosice,
dinamo zagreb,zagreb,hajduk,split,rijeka,osijek,crvena zvezda,partizan,beograd,vojvodina,novi sad,shakhtar,donetsk,dynamo kyiv,kyiv,dnipro,zorya,lviv,karpaty,steaua,fcsb,dinamo bucuresti,bucuresti,cluj,craiova,ferencvaros,ujpest,honved,budapest,debrecen,mtk,puskas akademia,
shamrock rovers,bohemians,dublin,cork,cork city,dundalk,derry,st patricks,sligo,hjk,helsinki,kups,kuopio,inter turku,turku,tampere,ilves,haka,lahti,oulu`;
const JOGADORES = `pele,neymar,neymar junior,neymar santos,ronaldo nazario,ronaldinho gaucho,romario faria,vinicius junior,rodrygo goes,gabriel jesus,gabriel barbosa,roberto carlos,roberto firmino,thiago silva,david luiz,rafael leao,lucas moura,lucas paqueta,bruno guimaraes,philippe coutinho,endrick felipe,estevao willian,
lionel messi,diego maradona,diego milito,angel di maria,sergio aguero,gonzalo higuain,julian alvarez,lautaro martinez,emiliano martinez,enzo fernandez,juan riquelme,luis suarez,edinson cavani,diego forlan,federico valverde,james rodriguez,radamel falcao,luis diaz,alexis sanchez,arturo vidal,claudio bravo,moises caicedo,paolo guerrero,
harry kane,wayne rooney,david beckham,steven gerrard,frank lampard,jude bellingham,phil foden,jack grealish,declan rice,john terry,john stones,bobby charlton,james milner,michael owen,alan shearer,george best,roy keane,robbie keane,andrew robertson,scott mctominay,
sergio ramos,sergio busquets,xavi hernandez,andres iniesta,iker casillas,fernando torres,david villa,david silva,gerard pique,carles puyol,raul gonzalez,pedro gonzalez,pablo gavi,daniel carvajal,alvaro morata,
cristiano ronaldo,luis figo,bruno fernandes,bernardo silva,joao felix,joao cancelo,ruben dias,ruben neves,rui costa,ricardo carvalho,diogo jota,nuno mendes,eusebio silva,
paolo maldini,roberto baggio,andrea pirlo,francesco totti,alessandro del piero,gianluigi buffon,gianluigi donnarumma,fabio cannavaro,marco verratti,federico chiesa,lorenzo insigne,franco baresi,
thomas muller,manuel neuer,toni kroos,philipp lahm,joshua kimmich,leon goretzka,florian wirtz,jamal musiala,kai havertz,franz beckenbauer,gerd muller,mats hummels,marco reus,
kylian mbappe,zinedine zidane,thierry henry,karim benzema,antoine griezmann,paul pogba,hugo lloris,olivier giroud,michel platini,patrick vieira,franck ribery,
virgil van dijk,johan cruyff,marco van basten,arjen robben,robin van persie,frenkie de jong,ruud gullit,dennis bergkamp,kevin de bruyne,eden hazard,thibaut courtois,romelu lukaku,
hakan calhanoglu,arda guler,hakan sukur,erling haaland,martin odegaard,zlatan ibrahimovic,alexander isak,peter schmeichel,kasper schmeichel,christian eriksen,michael laudrup,viktor gyokeres,
robert lewandowski,piotr zielinski,wojciech szczesny,petr cech,pavel nedved,patrik schick,marek hamsik,milan skriniar,luka modric,ivan perisic,ivan rakitic,mateo kovacic,mario mandzukic,davor suker,dusan vlahovic,dusan tadic,nemanja vidic,sergej milinkovic,
andriy shevchenko,oleksandr zinchenko,mykhailo mudryk,artem dovbyk,gheorghe hagi,adrian mutu,ferenc puskas,dominik szoboszlai,georgios samaras,kostas tsimikas,jari litmanen,teemu pukki,sami hyypia,lukas hradecky`;

export const normalizar = (s: string): string =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/ß/g, 'ss').replace(/ı/g, 'i').replace(/đ/g, 'd').replace(/æ/g, 'ae').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const emConjunto = (t: string): ReadonlySet<string> => new Set(t.split(',').map((x) => normalizar(x)).filter(Boolean));
export const CLUBES_PROIBIDOS = emConjunto(CLUBES);
export const JOGADORES_PROIBIDOS = emConjunto(JOGADORES);

/** Verdadeiro quando a cidade ou o nome completo coincide com um clube ou cidade-clube real. */
export const clubeProibido = (nome: string, cidade: string): boolean =>
  CLUBES_PROIBIDOS.has(normalizar(nome)) || CLUBES_PROIBIDOS.has(normalizar(cidade));
export const jogadorProibido = (nome: string, sobrenome: string): boolean => {
  const n = normalizar(nome), s = normalizar(sobrenome);
  if (JOGADORES_PROIBIDOS.has(`${n} ${s}`)) return true;
  return s.split(' ').some((p) => JOGADORES_PROIBIDOS.has(`${n} ${p}`));
};
