// O chefe secreto do modo história: o Rei Antigo, dono da Coroa que se partiu. Só aparece na última batalha.
// Joga com as regras de sempre, mas não é uma 22ª classe: entra em CLASSE e CARTA sem aparecer nas listas (não enumerável),
// então galeria, construtor, sorteios e decks misturados não o veem. Ninguém tem vantagem de classe contra ele, nem ele contra ninguém.
const REI = 'Rei Antigo';
// nome|custo|força|efeitos|altura/peso/v|história. A 14ª é a lendária; a última linha é a criatura criada por efeitos.
const CARTAS_REI = `Pajem de Cinzas|1|2|D cria 1|1.4/20|Ainda segura a bandeja do último jantar.
Corvo da Coroa|1|1|R compra 1|0.5/1/v|Contou ao rei quem ficou e quem fugiu naquela noite.
Bobo sem Riso|1|2|R caro 1|1.5/48|A última piada dele parou no meio. Ninguém pediu o final.
Arauto do Silêncio|2|3|R fraca 1|1.8/70|Toca a trombeta, e o som é o de uma porta fechando.
Guarda do Portão Selado|2|3|K Escudo|1.9/130|Recebeu ordem de não deixar ninguém entrar. Ninguém a cancelou.
Escriba dos Mortos|2|2|R barato 1|1.7/55|Anota os nomes antes da batalha, para adiantar o serviço.
Carrasco Real|3|3|R mata 3|2.1/140|Pede desculpas. Sempre depois.
Rainha Velada|3|3|R fere 2|1.75/60|Morreu antes do rei e nunca disse por quê.
Cavaleiro Juramentado|3|4|K Ímpeto;D volta 1|1.95/150|Jurou lutar até a morte. O juramento não dizia qual.
General das Três Bandeiras|4|5|R todos 1|2/160|Comandou os três reinos quando eles eram um só.
Bispo da Última Vela|4|4|R revive|1.8/72|Enquanto a vela dele arder, nenhum enterro vale.
Montaria de Ossos|5|6|R chuva 1|16/9000/v|O dragão do rei. Vermithrax evita falar dele.
Guarda Imortal|5|6|C imune|2.4/400|Nove espadas quebraram nele. A décima é a dele.
Aldamar, o Rei Antigo|6|7|R praga 1;C viz 1|3/310|O último dono da Coroa. Não morreu: foi esperar.
Tributo|1|-|R compra 1;R fraca 1||O rei não pede. O rei recebe.
Decreto Real|2|-|R tranca;R fraca 2||Escrito há séculos, e a tinta ainda está fresca.
A Coroa Partida|4|-|R todos 2||Os três pedaços se reconhecem, e a sala inteira se ajoelha.
Silêncio na Corte|2|r|R fereU 3||Ele levanta um dedo, e ninguém mais respira.
Exílio|3|r|R devolveU||Uma estrada, uma noite sem lua e nenhum nome para voltar.
Sombra da Corte|1|1||1.7/1/v|O que sobrou de quem jurou lealdade.`;
{
  const poe = (o, k, v) => Object.defineProperty(o, k, { value: v, enumerable: false, configurable: true }), L = CARTAS_REI.split('\n').map(l => l.split('|')), ficha = L[19][0];
  const K = { n: REI, f: 4, pos: 3, i: 21, chefe: true, fav: 'Lua de Sangue', hos: '', ficha, estilo: 'O dono da Coroa', traco: 'Reinado', tt: 'No fim dos turnos 3 e 5, a carta inimiga mais forte em jogo perde 2 e a mais fraca dele recebe +2.', novas: [] };
  L.forEach(([n, cost, p, cod, fis, lenda], i) => {
    const magia = p === '-' || p === 'r', ef = lerEfeitos(cod); LENDA[n] = lenda;
    poe(CARTA, n, { n, cl: REI, cost: +cost, p: magia ? 0 : +p, magia, ty: p === 'r' ? 'reação' : magia ? 'feitiço' : i === 13 ? 'lendária' : 'criatura', ef, kw: ef.filter(e => e.q === 'K').map(e => e.op), txt: comForca(textoDe(ef, ficha, magia)), ...(i === 19 ? { ficha: true } : {}) });
  });
  poe(CARTA, 'Trono Vazio', { n: 'Trono Vazio', cl: REI, ty: 'campo', cost: 2, p: 0, magia: true, ef: [], kw: [], txt: `Transforma este local. ${CAMPOS['Trono Vazio']}` });
  K.deck = [...L.slice(0, 19).map(l => l[0]), K.fav, 'Trono Vazio']; K.todas = K.alt = K.deck;
  poe(CLASSE, REI, K); poe(TERRENOS, REI, ['Trono Vazio']); poe(FISICO, REI, L.slice(0, 14).map(l => l[4]).join(' ')); K.fisFicha = L[19][4];
}
