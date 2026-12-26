// Motor de regras, sem tela. G é JSON puro.
const LOCAIS = 4, EXTRA = LOCAIS + 1; // locais da partida; com empate no turno 6 abre mais um e há um turno de desempate
const INICIAL = 4, TURNOS = 6, VAGAS = 5, MAO_MAX = 9, VANTAGEM = 1, LOCAIS_VANT = 2; // a vantagem de classe vale só nos dois primeiros locais
const MANA_EXTRA = 2, COMPRA = 2; // mana do turno = turno + MANA_EXTRA; cartas compradas por turno
const CLASSE = {}, CARTA = {};
const plural = s => s.replace(/^\S+/, w => w.endsWith('m') ? w.slice(0, -1) + 'ns' : w + 's'); // Filhote de Víbora -> Filhotes de Víbora
const ESPECIAIS = { // efeito -> texto; n é o número do efeito
  eu: n => `Recebe +${n}`, aqui: n => `Suas outras cartas aqui recebem +${n}`, todos: n => `Suas outras cartas em jogo recebem +${n}`,
  fraca: n => `Sua carta mais fraca em jogo recebe +${n}`, forte: n => `Sua carta mais forte em jogo recebe +${n}`, mao: n => `As criaturas na sua mão recebem +${n}`,
  fere: n => `A carta inimiga mais forte aqui perde ${n}`, chuva: n => `Todas as cartas inimigas aqui perdem ${n}`, praga: n => `Todas as cartas inimigas em jogo perdem ${n}`,
  mata: n => `Destrói a carta inimiga mais forte aqui com força ${n} ou menos`, abate: () => 'Destrói a carta inimiga mais forte aqui',
  sac: n => 'Destrói sua carta mais fraca aqui' + (n ? `. Se destruir, recebe +${n}` : ''), compra: n => `Compre ${n} carta${n > 1 ? 's' : ''}`,
  cria: (n, f) => `Cria ${n} ${n > 1 ? plural(f) : f} de força 1 aqui`, criaL: (n, f) => `Cria 1 ${f} de força ${n} em cada um dos outros locais`,
  tranca: () => 'O oponente não pode jogar aqui no próximo turno', empurra: () => 'Move a carta inimiga mais forte daqui para outro local',
  devolve: () => 'Devolve a carta inimiga mais fraca daqui para a mão do dono', energia: n => `Dá +${n} de mana no próximo turno a quem jogou`,
  barato: n => `Uma carta sorteada da sua mão custa ${n} a menos`, caro: n => `Uma carta sorteada da mão inimiga custa ${n} a mais`,
  revive: () => 'Traz de volta para cá sua criatura destruída mais forte', espelho: () => 'Fica com a força da carta inimiga mais forte aqui, se for maior',
  rouba: n => `Toma a carta inimiga mais forte aqui com força ${n} ou menos`, clona: () => 'Coloca na sua mão uma cópia da carta inimiga mais forte aqui',
  limpa: () => 'Suas cartas enfraquecidas voltam à força normal', dobra: () => 'Dobra a força da sua carta mais forte aqui', favoravel: () => 'Muda o clima para o que favorece sua classe',
  // Reações: "a última carta" é a última criatura que o oponente revelou aqui neste turno.
  fereU: n => `A última carta revelada aqui pelo oponente perde ${n}`, espinho: n => `Cada carta que o oponente revelou aqui neste turno perde ${n}`,
  devolveU: () => 'Devolve à mão do dono a última carta revelada aqui pelo oponente', moveU: () => 'Move para outro local a última carta revelada aqui pelo oponente',
  mataU: n => `Destrói a última carta revelada aqui pelo oponente, se tiver força ${n} ou menos`, copiaU: () => 'Coloca na sua mão uma cópia da última carta revelada aqui pelo oponente',
  // Mecânicas próprias das classes
  marca: () => 'Marca a carta inimiga mais forte aqui', marcaT: () => 'Marca todas as cartas inimigas aqui', marcaU: () => 'Marca a última carta revelada aqui pelo oponente',
  cacaM: n => `As cartas inimigas marcadas em jogo perdem ${n}`, zera: () => 'A carta inimiga mais forte aqui perde os bônus de força que ganhou',
  cala: () => 'Apaga a habilidade da carta inimiga mais forte aqui', calaU: () => 'Apaga a habilidade da última carta revelada aqui pelo oponente',
  sapo: n => `A carta inimiga mais forte aqui vira um sapo: fica com ${n} de força e sem habilidade`, troca: () => 'Troca de força com a carta inimiga mais forte aqui, se ela for maior',
  ven: n => `Envenena a carta inimiga mais forte aqui${vezes(n)}`, venT: n => `Envenena todas as cartas inimigas aqui${vezes(n)}`, venU: n => `Envenena a última carta revelada aqui pelo oponente${vezes(n)}`, agonia: n => `As cartas inimigas envenenadas em jogo perdem ${n}`,
  puxa: n => `Puxa para cá a carta inimiga mais fraca dos outros locais, e ela perde ${n}`, chama: n => `Traz para cá sua carta mais forte dos outros locais, e ela recebe +${n}`,
  salta: () => 'Vai para o local onde você está perdendo por mais', surfa: n => `Move sua carta mais fraca daqui para outro local, e ela recebe +${n}`,
  devora: n => `Destrói a carta inimiga mais fraca aqui com força ${n} ou menos e recebe a força dela`, devoraA: () => 'Destrói sua carta mais fraca aqui e recebe a força dela', suga: n => `Passa ${n} de força da carta inimiga mais forte aqui para si`,
  luta: () => 'Luta com a carta inimiga mais forte aqui: a mais fraca das duas é destruída', esmaga: n => `Destrói todas as cartas inimigas aqui com força ${n} ou menos`,
  queima: n => `A carta inimiga mais fraca aqui perde ${n}`, sopro: n => `A carta inimiga mais forte aqui perde ${n}, e as outras daqui perdem 1`, longe: n => `A carta inimiga mais forte em jogo perde ${n}`, quebra: () => 'Quebra os Escudos inimigos aqui',
  abduz: () => 'Copia para sua mão uma carta sorteada da mão inimiga', abduzT: () => 'Toma a carta do topo do deck inimigo', descarta: () => 'O oponente descarta uma carta sorteada', descarte: () => 'Descarta a criatura mais fraca da sua mão',
  gemeo: n => `Cria uma cópia sua com ${n} de força em outro local`, repete: () => 'Repete o efeito “Ao Revelar” da sua carta mais forte aqui', absorve: () => 'Usa também o efeito “Ao Revelar” da carta inimiga mais forte aqui',
  adianta: n => `A carta mais cara da sua mão custa ${n} a menos`, maoF: n => `A criatura mais forte da sua mão recebe +${n}`, lapida: () => 'Dobra o bônus de força da sua carta que mais ganhou força, até +6',
  consagra: n => `Suas cartas com Escudo em jogo recebem +${n}`, escT: () => 'Sua carta mais fraca em jogo ganha Escudo', tropa: n => `Suas criaturas criadas por efeitos recebem +${n}`,
  enche: (n, f) => `Enche seu lado aqui com ${plural(f)} de força 1`, funde: n => `Junta a si suas criaturas criadas daqui e recebe +${n} por cada uma`,
  enterra: n => `Manda ${n} cartas do topo do seu deck para o cemitério`, desenterra: () => 'Põe na sua mão sua criatura mais forte do cemitério',
  divida: n => `Você terá ${n} de mana a menos no próximo turno`, taxa: n => `O oponente terá ${n} de mana a menos no próximo turno`, tesouro: n => `Gasta a mana que sobrou, até 4, e recebe +${n} para cada`,
  climaR: () => 'Sorteia outro clima', sint: n => `Com Sol Pleno ou Calor Abrasador, recebe +${n}; senão, a carta inimiga mais forte aqui perde ${n}`,
  desejo: n => `Realiza ${n > 1 ? n + ' desejos sorteados' : '1 desejo sorteado'} entre três: comprar 1 carta, dar +3 à sua carta mais fraca em jogo ou tirar 3 da inimiga mais forte aqui`,
  muta: () => 'Sua carta mais fraca aqui sofre uma mutação sorteada: +3, Escudo com +1 ou uma cópia na sua mão', evolui: () => 'Sua carta mais fraca aqui vira uma criatura sorteada que custa 1 a mais',
  cresce: n => `Recebe +${n}`,
  escudo: () => 'Sua carta mais forte aqui ganha Escudo', escudos: () => 'Todas as suas cartas aqui ganham Escudo',
};
const vezes = n => n > 1 ? ` ${n} vezes` : '';
// Contagens usadas em "para cada". Nenhuma passa de 4, para não virar bola de neve.
const MAX_CONTA = 4, CONTA = {
  aliado: ['outra carta sua aqui', (G, l, p, c) => G.loc[l].lado[p].filter(x => x !== c).length], inimigo: ['carta inimiga aqui', (G, l, p) => G.loc[l].lado[1 - p].length],
  morta: ['carta sua destruída na partida', (G, l, p) => G.p[p].mortas], cem: ['carta no seu cemitério', (G, l, p) => G.p[p].cem.length], mao: ['carta na sua mão', (G, l, p) => G.p[p].mao.length],
  fichas: ['criatura sua em jogo que foi criada por um efeito', (G, l, p) => emJogo(G, p).filter(x => CARTA[x.id].ficha).length], marca: ['carta inimiga marcada em jogo', (G, l, p) => emJogo(G, 1 - p).filter(x => x.marca).length],
  ven: ['carta inimiga envenenada em jogo', (G, l, p) => emJogo(G, 1 - p).filter(x => x.ven).length], ferida: ['carta inimiga enfraquecida em jogo', (G, l, p) => emJogo(G, 1 - p).filter(x => x.m < 0).length],
  esc: ['carta sua com Escudo em jogo', (G, l, p) => emJogo(G, p).filter(x => x.esc).length], locais: ['local onde você tem cartas', (G, l, p) => G.loc.filter(L => L.lado[p].length).length], mudou: ['mudança de clima na partida', G => G.mud || 0],
};
const conta = (k, G, l, p, c) => Math.min(MAX_CONTA, CONTA[k][1](G, l, p, c)), porCada = k => ` para cada ${CONTA[k][0]}, até ${MAX_CONTA}`, emJogo = (G, p) => G.loc.flatMap(L => L.lado[p]);
const CONTINUOS = {
  form: n => `Tem +${n} se você tiver 3 ou mais cartas aqui`, esq: n => `Tem +${n} enquanto estiver com Escudo`, tarde: n => `Tem +${n} a partir do turno 5`,
  tropa: n => `Suas criaturas criadas por efeitos têm +${n}`, miudos: n => `Suas outras cartas de custo 1 e 2 têm +${n}`, grandes: n => `Suas outras cartas de custo 4 ou mais têm +${n}`, escA: n => `Suas outras cartas com Escudo têm +${n}`,
  aqui: n => `Suas outras cartas aqui têm +${n}`, viz: n => `Suas cartas nos outros locais têm +${n}`, inis: n => `As cartas inimigas aqui têm -${n}`,
  clima: n => `Tem +${n} enquanto houver um clima ativo`, imune: () => '', so: n => `Tem +${n} se for sua única carta aqui`,
  casa: n => `Tem +${n} se este local for o terreno da sua classe ou o campo da sua família`, 
  cheio: n => `Tem +${n} se seu lado aqui estiver cheio`,
};
const CHAVES = {
  'Ao Revelar': 'Acontece uma vez, quando a carta é revelada.', Constante: 'Vale enquanto a carta estiver em jogo.', Ímpeto: 'É revelada antes das cartas sem Ímpeto.',
  Escudo: 'Ignora a primeira vez que seria destruída, movida, tomada, devolvida ou perderia força. Depois, quebra.', Indestrutível: 'Não pode ser destruída, movida, tomada, devolvida nem perder força.',
  Marca: 'A carta marcada perde 1 a mais toda vez que perder força.', Veneno: 'A carta envenenada perde 1 no fim de cada turno para cada dose, até 3 doses.',
};
const CONDS = { perde: 'se você estiver perdendo aqui', clima: 'se houver um clima ativo', ini: 'se o oponente também jogou aqui neste turno', tarde: 'se for o turno 5 ou depois', so: 'se for sua única carta aqui', form: 'se você tiver 3 ou mais cartas aqui', marca: 'se houver uma carta inimiga marcada aqui', cheia: 'se você tiver 4 ou mais cartas na mão' };
const GATILHO = { A: 'Quando você revela outra carta aqui, ', I: 'Quando o oponente revela uma carta aqui, ', G: 'Quando você usa um feitiço ou reação, ', W: 'Quando o clima muda, ', X: 'Quando outra carta sua é destruída, ', V: 'Quando muda de local, ', E: 'Quando um Escudo seu quebra, ', B: 'Quando um efeito seu compra carta, ', F: 'No fim de cada turno, ', P: 'No fim do próximo turno (ou já, no turno 6), ', D: 'Ao ser destruída, ' };
const AO_CAIR = {
  volta: n => `volta para sua mão com +${n}`, dor: n => `suas outras cartas aqui recebem +${n}`, compra: n => `compre ${n} carta${n > 1 ? 's' : ''}`,
  fere: n => `a carta inimiga mais forte aqui perde ${n}`, cria: (n, f) => `cria ${n} ${n > 1 ? plural(f) : f} de força 1 aqui`,
};
function lerEfeitos(cod) {
  return (cod || '').split(';').filter(Boolean).map(s => {
    const x = s.trim().split(' '); if (x[1] === 'por') return { q: 'C', op: x[2], n: +x[3] };
    const y = x.slice(3); return { q: x[0], op: x[1], n: +(x[2] || 0) || (/^[a-z]/.test(x[2] || '') ? 1 : 0), se: [x[2], ...y].find(z => z && Object.hasOwn(CONDS, z)), por: y.find(z => z[0] === '*')?.slice(1) };
  }).filter(e => !(e.op === 'fere' && !e.n));
}
function textoDe(ef, ficha, magia) {
  return ef.map(e => {
    if (e.q === 'K') return e.op + '.'; if (e.op === 'imune') return 'Indestrutível.';
    if (e.q === 'C') return CONTA[e.op] ? `Constante: Tem +${e.n}${porCada(e.op)}.` : 'Constante: ' + CONTINUOS[e.op](e.n) + '.';
    if (e.q === 'M') return `Enquanto está na sua mão, recebe +${e.n} no início de cada turno.`;
    const fim = (e.por ? magia ? porCada(e.por).replace('outra carta sua', 'carta sua') : porCada(e.por) : '') + (e.se ? ' ' + CONDS[e.se] : '') + '.', cai = e.q === 'D' && AO_CAIR[e.op];
    const t = cai ? cai(e.n, ficha) : magia ? ESPECIAIS[e.op](e.n, ficha).replace('uas outras cartas', 'uas cartas') : ESPECIAIS[e.op](e.n, ficha).replace(/\b([Ss])ua carta mais f|\b([Ss])ua carta que/g, m => m.replace('ua carta', 'ua outra carta'));
    if (e.q === 'R') return (magia ? '' : 'Ao Revelar: ') + t + fim;
    return GATILHO[e.q] + t[0].toLowerCase() + t.slice(1) + fim;
  }).join(' ');
}
const comForca = t => t.replace(/((?:recebe[m]?|perde[m]?|t[eê]m|Tem|ganha[m]?|dar) [+-]?\d+)(?! de|\d)/g, '$1 de força');
// Segundo deck da classe: as 8 extras no lugar de 2 feitiços, de 1 reação e de 5 criaturas de custo parecido. A lendária e as criaturas que combinam melhor com os feitiços (campo par) ficam.
function segundoDeck(K) {
  const D = [...K.deck], C = D.slice(0, 14), tira = id => D.splice(D.indexOf(id), 1), de = t => D.filter(id => CARTA[id]?.ty === t), P = D.filter(id => CARTA[id]?.par);
  const nova = K.novas.find(id => CARTA[id].par), fixas = [C[13], CARTA[P[1]].par, CARTA[nova].par];
  tira(de('feitiço').find(id => !CARTA[id].par)); tira(de('reação')[1]); tira(P[0]);
  for (const id of K.novas.slice(0, 5)) { const L = C.filter(x => D.includes(x) && !fixas.includes(x)), d = x => Math.abs(CARTA[x].cost - CARTA[id].cost) + (CARTA[x].ef.length ? .5 : 0); tira(L.reduce((a, x) => d(x) < d(a) ? x : a)); }
  return [...K.novas, ...D];
}
DECKS.forEach((d, i) => {
  const [cab, ...extra] = NOVAS[d.n].split('\n'), [altN, altD] = cab.split('|'), K = CLASSE[d.n] = { ...d, i, pos: i % 3, deck: [], novas: extra.map(l => l.split('|')[0]), altN, altD }; delete K.c;
  [...d.c.trim().split('\n'), ...extra].forEach((l, j) => {
    const [n, cost, p, cod, par] = l.split('|'), magia = p === '-' || p === 'r', ef = lerEfeitos(cod);
    CARTA[n] = { n, cl: d.n, cost: +cost, p: magia ? 0 : +p, magia, ty: p === 'r' ? 'reação' : magia ? 'feitiço' : j === 13 ? 'lendária' : 'criatura', par, ef, kw: ef.filter(e => e.q === 'K').map(e => e.op), txt: comForca(textoDe(ef, d.ficha, magia)) };
    if (j < 19) K.deck.push(n);
  });
  CARTA[d.ficha] = { n: d.ficha, cl: d.n, cost: 1, p: 1, ef: [], kw: [], ty: 'criatura', ficha: true, txt: '' };
  K.deck.push(d.fav, TERRENOS[d.n][0]); K.todas = [...K.deck, ...K.novas]; K.alt = segundoDeck(K);
});
for (const n in CLIMAS) CARTA[n] = { n, ty: 'clima', cost: 1, p: 0, magia: true, ef: [], kw: [], txt: `Muda o clima. ${CLIMAS[n]}` };
FAMILIAS.forEach((f, i) => { CARTA[f.campo] = { n: f.campo, ty: 'campo', fam: i, cost: 2, p: 0, magia: true, ef: [], kw: [], txt: `Transforma este local. Família ${f.n}: +1 por carta. ${CAMPOS[f.campo]}` }; });

const TERRENO = {}; // nome do terreno -> { cl, op, n, txt, curto }
for (const cl in TERRENOS) { const [n, op, v, txt, curto] = TERRENOS[cl]; TERRENO[n] = { cl, op, n: v, txt: `No deck ${cl}, qualquer carta sua tem +1 aqui; em outro deck, só as da classe ${cl}. ${txt} O efeito só vale para quem tiver uma dessas cartas aqui.`, curto }; CARTA[n] = { n, cl, ty: 'campo', cost: 2, p: 0, magia: true, ef: [], kw: [], txt: `Transforma este local. ${TERRENO[n].txt}` }; }
// Símbolo e reino de cada carta (simbolos.js).
for (const cl in SIMB) { const rn = COMBOS.findIndex(c => c.classes.includes(cl)), L = SIMB[cl].replace(' ', ''), K = CLASSE[cl]; [...K.deck.slice(0, 14), ...K.novas.slice(0, 5)].forEach((id, i) => { CARTA[id].sim = SIMBOLOS.findIndex(s => s.l === L[i]); }); for (const id of K.todas) { const d = CARTA[id]; if (!d.cl || d.ty === 'campo') continue; d.rn = rn; if (d.magia) d.sim = 2; } }
for (const n in CLIMAS) CARTA[n].sim = 2;
// Combos de reino valendo no local L para o lado p: índices de COMBOS. mais = carta que ainda vai entrar.
const PEDE = COMBOS.map(c => c.s.reduce((m, i) => m | 1 << i, 0));
function combosDe(L, p, mais) {
  if (!COMBOS_LIGADOS) return [];
  const m = [0, 0, 0], g = L.mag ? L.mag[p] : 0, poe = c => { const d = CARTA[c.id]; if (d.rn !== undefined) m[d.rn] |= 1 << d.sim; };
  for (const c of L.lado[p]) poe(c); if (mais) poe(mais); const R = []; for (let i = 0; i < 3; i++) { if (g >> i & 1) m[i] |= 4; if ((m[i] & PEDE[i]) === PEDE[i]) R.push(i); } return R;
}
const ehLocal = id => Object.hasOwn(CAMPOS, id) || Object.hasOwn(TERRENO, id);

// Cartas que um deck pode usar: as da classe principal, as da aliada e o campo da família de cada uma.
const reserva = (cl, al) => [...new Set([cl, ...(al && al !== cl ? [al] : [])].flatMap(k => [...CLASSE[k].todas, FAMILIAS[CLASSE[k].f].campo]))];
const DECK_N = 21;
function erroDeck(cl, al, deck) {
  if (deck.length !== DECK_N) return deck.length < DECK_N ? `${DECK_N - deck.length > 1 ? 'Faltam' : 'Falta'} ${DECK_N - deck.length}` : `Tire ${deck.length - DECK_N}`;
  const R = reserva(cl, al); return new Set(deck).size !== DECK_N ? 'Há cartas repetidas' : deck.some(id => !R.includes(id)) ? 'Há cartas de outra classe' : '';
}

function vence(a, b) {
  const x = CLASSE[a], y = CLASSE[b]; if (x.chefe || y.chefe) return false;
  return x.f === y.f ? (y.pos - x.pos + 3) % 3 === 1 : [1, 2, 4].includes((y.f - x.f + 7) % 7);
}
const tr = (G, p, cl) => G.cl[p] === cl;
const efs = c => c.mudo ? [] : CARTA[c.id].ef; // carta sem habilidade não tem efeito nenhum
const tem = (c, op) => efs(c).some(e => e.q === 'C' && e.op === op);
const famDe = n => FAMILIAS.findIndex(f => f.campo === n);
function sorte(G, n) { G.seed = (Math.imul(G.seed, 1664525) + 1013904223) >>> 0; return Math.floor(G.seed / 4294967296 * n); }
const vagas = L => L.rev && L.id === 'Ponte Quebrada' ? 2 : VAGAS;
const abrigada = L => L.rev && L.id === 'Abrigo de Pedra'; // cartas aqui ignoram todo efeito de clima e não são destruídas
// O terreno e o campo de família valem para o deck inteiro de quem joga com aquela classe ou família. Em outro deck, só para as cartas dela. No deck dos Híbridos, toda carta é nativa.
const daClasse = (G, p, c, cl) => tr(G, p, cl) || CARTA[c.id].cl === cl;
const nativa = (G, p, c, f) => CLASSE[G.cl[p]].f === f || CLASSE[CARTA[c.id].cl].f === f || tr(G, p, 'Híbridos');
// Terreno de classe: devolve o terreno se o efeito extra dele vale para o jogador p; op filtra o efeito.
function dono(G, L, p, op) { const t = L.rev && Object.hasOwn(TERRENO, L.id) ? TERRENO[L.id] : null; return t && (!op || t.op === op) && L.lado[p].some(c => daClasse(G, p, c, t.cl)) ? t : null; }
const climaCl = (cl, w) => (CLASSE[cl].fav === w ? 1 : 0) - (CLASSE[cl].hos === w ? 1 : 0);

// Força de uma carta em jogo, com tudo o que está valendo agora.
function forca(G, l, p, c) {
  const L = G.loc[l], d = CARTA[c.id], meu = L.lado[p], seu = L.lado[1 - p]; let n = c.b + c.m;
  const imune = tem(c, 'imune');
  for (const e of efs(c)) if (e.q === 'C') {
    if (CONTA[e.op]) n += e.n * conta(e.op, G, l, p, c);
    else if (e.op === 'clima' && G.clima || e.op === 'so' && meu.length === 1 || e.op === 'cheio' && meu.length >= vagas(L) || e.op === 'form' && meu.length >= 3 || e.op === 'esq' && c.esc || e.op === 'tarde' && G.turno >= 5) n += e.n;
    else if (e.op === 'casa' && L.rev && (TERRENO[L.id] ? daClasse(G, p, c, TERRENO[L.id].cl) : nativa(G, p, c, famDe(L.id)))) n += e.n;
  }
  for (let k = 0; k < G.loc.length; k++) for (const x of G.loc[k].lado[p]) if (x !== c) for (const e of efs(x)) if (e.q === 'C' && ((k === l ? e.op === 'aqui' : e.op === 'viz') || e.op === 'tropa' && d.ficha || e.op === 'miudos' && d.cost <= 2 || e.op === 'grandes' && d.cost >= 4 || e.op === 'escA' && c.esc)) n += e.n;
  if (!imune) for (const x of seu) for (const e of efs(x)) if (e.q === 'C' && e.op === 'inis') n -= e.n;
  if (G.clima && !abrigada(L)) {
    const k = climaCl(G.cl[p], G.clima), ganha = Math.max(0, k); let perde = Math.max(0, -k);
    if (G.clima === 'Nevasca' && d.cost === 1) perde++;
    n += (ganha - (imune ? 0 : perde)) * (L.rev && L.id === 'Olho do Furacão' ? 2 : 1);
  }
  if (tr(G, p, 'Gigantes') && d.cost >= 4) n++;
  if (tr(G, p, 'Krakens') && d.cost >= 5) n++;
  if (tr(G, p, 'Insetoides') && c.id === CLASSE.Insetoides.ficha) n++;
  if (L.rev) {
    const f = famDe(L.id);
    if (f >= 0 && nativa(G, p, c, f)) n++;
    const t = Object.hasOwn(TERRENO, L.id) ? TERRENO[L.id] : null; if (t && daClasse(G, p, c, t.cl)) { n++; if (t.op === 'pesado' && d.cost >= t.n) n += 2; }
    if (L.id === 'Fossa Abissal' && d.cost >= 5) n += 2;
    if (L.id === 'Cidadela de Ferro' && d.cost <= 2) n++;
    if (L.id === 'Savana Selvagem' && meu.length === 1) n += 3;
    if (L.id === 'Pântano Esquecido' && !imune) n--;
  }
  return n;
}
const fenomeno = (G, L) => { const f = L.rev ? famDe(L.id) : -1; return f >= 0 && FAMILIAS[f].clima === G.clima ? FAMILIAS[f].fen : null; };
function total(G, l, p) {
  const L = G.loc[l], M = L.lado[p]; const V = M.map(c => forca(G, l, p, c)); let n = L.rev && L.id === 'Arena dos Campeões' ? (V.length ? 2 * Math.max(...V) : 0) : V.reduce((s, v) => s + v, 0);
  if (l < LOCAIS_VANT && vence(G.cl[p], G.cl[1 - p])) n += VANTAGEM;
  if (tr(G, p, 'Humanos') && M.length >= VAGAS) n += 3;
  if (tr(G, p, 'Elementais') && G.clima && M.length) n++;
  if (L.rev && L.id === 'Trono Vazio' && M.length > L.lado[1 - p].length) n += 3;
  if (L.rev && L.id === 'Balança Antiga' && M.length < L.lado[1 - p].length) n += 3;
  for (const i of combosDe(L, p)) { const c = COMBOS[i]; if (c.op === 'meu') n += c.v; if (c.op === 'cada') n += Math.min(c.v, M.filter(x => CARTA[x.id].rn === i).length); }
  for (const i of combosDe(L, 1 - p)) if (COMBOS[i].op === 'seu') n -= COMBOS[i].v;
  const t = dono(G, L, p); if (t) {
    if (t.op === 'grupo' && M.length >= 3 || t.op === 'mistura' && new Set(M.map(c => CARTA[c.id].cost)).size >= 2) n += t.n;
    if (t.op === 'mao' && G.p[p].mao.length >= t.n) n += 2;
    if (t.op === 'ciclo') n += Math.min(t.n, G.mud || 0);
  }
  if (fenomeno(G, L) && M.some(c => nativa(G, p, c, famDe(L.id)))) n += 3;
  return n;
}
function placar(G) {
  let v = [0, 0], t = [0, 0];
  for (let l = 0; l < G.loc.length; l++) { const a = total(G, l, 0), b = total(G, l, 1); t[0] += a; t[1] += b; if (a > b) v[0]++; if (b > a) v[1]++; }
  const d = v[0] - v[1] || t[0] - t[1];
  return { v, t, lider: d > 0 ? 0 : d < 0 ? 1 : 2 };
}
function custo(G, p, c) {
  const d = CARTA[c.id]; let n = d.cost + (c.c || 0);
  if (tr(G, p, 'Krakens') && d.cost >= 5) n--;
  if (tr(G, p, 'Fadas') && d.magia) n--;
  return Math.max(0, n);
}

/* ---------- operações ---------- */
const nova = (G, id, b = CARTA[id].p) => ({ uid: G.uid++, id, b, m: 0, c: 0, esc: CARTA[id].kw.includes('Escudo') });
const anota = (G, txt, p = null) => { if (G.hist) G.hist.push({ t: G.turno, p, txt }); };
// Faz uma etapa e anota no histórico quanto cada carta que já estava na mesa ganhou ou perdeu de força.
function comForcas(G, faz) {
  const mede = () => new Map(G.loc.flatMap((L, l) => [0, 1].flatMap(p => L.lado[p].map(c => [c.uid, { p, id: c.id, f: forca(G, l, p, c) }]))));
  const A = G.hist && mede(); faz(); if (!A) return; const B = mede();
  for (const p of [0, 1]) {
    const v = []; for (const [u, b] of B) { const a = A.get(u); if (a && b.p === p && a.f !== b.f) v.push(`${b.id} ${b.f > a.f ? '+' : ''}${b.f - a.f}`); }
    if (v.length) { let t = v.slice(0, 6).join(', '); if (v.length > 6) t += ` e mais ${v.length - 6}`; anota(G, `Força: ${t.slice(0, 180)}.`, p); }
  }
}
// true se a carta ignora o efeito; um Escudo quebra ao ser usado.
function protege(G, c) { if (tem(c, 'imune')) return true; if (!c.esc) return false; c.esc = false; anota(G, `O Escudo de ${c.id} quebra.`); const o = onde(G, c); if (o) dispara(G, 'E', o.p); return true; }
function compra(G, p, n) { while (n-- > 0) { const J = G.p[p]; if (!J.deck.length || J.mao.length >= MAO_MAX) return; J.mao.push(nova(G, J.deck.shift())); } }
// Gatilhos: avisa cada carta do jogador p que tem um efeito desse tipo. O limite de encadeamento impede ciclos.
let fundo = 0;
function dispara(G, q, p, so) {
  if (fundo > 2) return; fundo++;
  try { for (let l = 0; l < G.loc.length; l++) for (const c of [...G.loc[l].lado[p]]) if (G.loc[l].lado[p].includes(c) && (!so || so(c, l))) for (const e of efs(c)) if (e.q === q) faz(G, l, p, c, e); } finally { fundo--; }
}
function valeCond(G, l, p, se) {
  const L = G.loc[l], q = 1 - p; if (!se) return true;
  return se === 'perde' ? total(G, l, p) < total(G, l, q) : se === 'clima' ? !!G.clima : se === 'ini' ? G.jogadas[q].some(x => x.l === l) : se === 'tarde' ? G.turno >= 5 : se === 'so' ? L.lado[p].length <= 1 : se === 'form' ? L.lado[p].length >= 3 : se === 'marca' ? L.lado[q].some(x => x.marca) : se === 'cheia' ? G.p[p].mao.length >= 4 : true;
}
function faz(G, l, p, c, e) { if (!valeCond(G, l, p, e.se)) return; const n = e.por ? e.n * conta(e.por, G, l, p, c) : e.n; if (e.por && !n) return; FAZ[e.op](G, l, p, c, n); }
function onde(G, c) { for (let l = 0; l < G.loc.length; l++) for (const p of [0, 1]) if (G.loc[l].lado[p].includes(c)) return { l, p }; return null; }
function da(G, p, c, n) {
  if (!c || n <= 0) return;
  if (tr(G, p, 'Anões') && !G.p[p].forjou) { n++; G.p[p].forjou = true; }
  const o = onde(G, c); if (o && dono(G, G.loc[o.l], p, 'runa')) n++;
  c.m += n;
}
function tiraF(G, por, c, n) {
  if (!c || n <= 0) return; { const o = onde(G, c); if (o && G.loc[o.l].rev && G.loc[o.l].id === 'Nascente Eterna') return; } if (protege(G, c)) return; if (c.marca) n++;
  if (por !== null && tr(G, por, 'Elfos') && !G.p[por].mirou) { n++; G.p[por].mirou = true; }
  const o = onde(G, c);
  if (G.clima === 'Calor Abrasador' && !(o && abrigada(G.loc[o.l]))) n++;
  c.m -= n;
}
const pior = (G, l, p, L) => L.reduce((a, c) => !a || forca(G, l, p, c) < forca(G, l, p, a) ? c : a, null);
const melhor = (G, l, p, L) => L.reduce((a, c) => !a || forca(G, l, p, c) > forca(G, l, p, a) ? c : a, null);
function noJogo(G, p, menos, sinal, clima) { // a mais forte (1) ou mais fraca (-1) em jogo; efeitos de clima pulam o Abrigo
  let r = null, v = 0;
  for (let l = 0; l < G.loc.length; l++) for (const c of G.loc[l].lado[p]) { if (c === menos || (clima && abrigada(G.loc[l]))) continue; const f = forca(G, l, p, c) * sinal; if (!r || f > v) { r = c; v = f; } }
  return r;
}
function destroi(G, c) {
  const o = onde(G, c); if (!o) return false; const { l, p } = o, L = G.loc[l], J = G.p[p];
  if (G.clima === 'Névoa' || abrigada(L) || protege(G, c)) return false;
  const pacto = dono(G, L, p, 'pacto'); L.lado[p] = L.lado[p].filter(x => x !== c); J.mortas++; anota(G, `${c.id} é destruída.`, p);
  const d = CARTA[c.id]; let voltou = false;
  for (const e of efs(c)) if (e.q === 'D') {
    if (e.op === 'dor') for (const x of L.lado[p]) da(G, p, x, e.n);
    if (e.op !== 'dor' && e.op !== 'volta') faz(G, l, p, c, e);
    if (e.op === 'volta' && J.mao.length < MAO_MAX) { const n = nova(G, c.id, c.b + e.n); n.c = c.c; J.mao.push(n); voltou = true; }
  }
  if (!d.ficha) {
    if (!voltou && tr(G, p, 'Mortos-Vivos') && !J.insistiu && J.mao.length < MAO_MAX) { J.insistiu = true; const n = nova(G, c.id, c.b + 2); n.c = c.c - 1; J.mao.push(n); voltou = true; }
    if (!voltou) J.cem.push({ id: c.id, b: c.b });
  }
  if (tr(G, p, 'Demônios') && !J.pactuou) { J.pactuou = true; compra(G, p, 1); }
  if (tr(G, p, 'Insetoides')) poe(G, l, p, nova(G, 'Larva'));
  dispara(G, 'X', p, x => x !== c);
  if (L.rev && L.id === 'Cova Coletiva') compra(G, p, 1);
  if (L.rev && L.id === 'Catedral do Crepúsculo') for (const x of L.lado[p]) da(G, p, x, 2);
  if (pacto) da(G, p, noJogo(G, p, null, 1), pacto.n);
  if (G.clima === 'Lua de Sangue') da(G, p, noJogo(G, p, null, 1, true), 2);
  return true;
}
function mudaClima(G, w) {
  if (G.clima === w) return; G.clima = w; G.mud = (G.mud || 0) + 1; anota(G, `O clima muda para ${w}.`);
  for (const p of [0, 1]) { if (tr(G, p, 'Tritões')) da(G, p, noJogo(G, p, null, -1), 2); for (const L of G.loc) if (dono(G, L, p, 'mare')) for (const x of L.lado[p]) da(G, p, x, 1); dispara(G, 'W', p); }
}
const livre = (G, l, p) => G.loc[l].lado[p].length < vagas(G.loc[l]);
function poe(G, l, p, c) { if (!livre(G, l, p)) return false; G.loc[l].lado[p].push(c); return true; }

const reveladas = (G, l, p) => G.revel[1 - p].filter(x => x.l === l).map(x => G.loc[l].lado[1 - p].find(c => c.uid === x.uid)).filter(Boolean);
const ultima = (G, l, p) => reveladas(G, l, p).pop();
const sai = (G, l, q, x) => { G.loc[l].lado[q] = G.loc[l].lado[q].filter(y => y !== x); };
function mover(G, l, q, x) {
  const para = G.loc.map((_, i) => i).filter(k => k !== l && livre(G, k, q)); if (!x || !para.length || protege(G, x)) return;
  leva(G, l, q, x, para[sorte(G, para.length)]);
}
function leva(G, l, q, x, k) { sai(G, l, q, x); G.loc[k].lado[q].push(x); dispara(G, 'V', q, c => c === x); }
const alvos = (G, l, q) => G.loc[l].lado[q].filter(x => !tem(x, 'imune')), topo = (G, l, p) => melhor(G, l, 1 - p, alvos(G, l, 1 - p)), base = (G, l, p, c) => pior(G, l, p, G.loc[l].lado[p].filter(x => x !== c));
function envenena(G, x, n) { if (x && !protege(G, x)) x.ven = Math.min(3, (x.ven || 0) + n); }
function calar(G, x) { if (x && !protege(G, x)) { x.mudo = true; x.esc = false; } }
const dono1 = (G, l, p, x) => x && forca(G, l, p, x);
// Repete os "Ao Revelar" de outra carta como se fossem de c. Quem copia não copia outro copiador.
function ecoa(G, l, p, c, x) { if (x && fundo < 3) { fundo++; try { for (const e of efs(x)) if (e.q === 'R' && !['repete', 'absorve'].includes(e.op)) faz(G, l, p, c, e); } finally { fundo--; } } }
const comR = x => efs(x).some(e => e.q === 'R' && !['repete', 'absorve'].includes(e.op));
const vaiMao = (G, p, n) => { if (G.p[p].mao.length < MAO_MAX) G.p[p].mao.push(n); };
function devolver(G, l, q, x) {
  if (!x || protege(G, x)) return; sai(G, l, q, x);
  if (CARTA[x.id].ficha) return; if (G.p[q].mao.length < MAO_MAX) G.p[q].mao.push(nova(G, x.id, x.b)); else { G.p[q].cem.push({ id: x.id, b: x.b }); anota(G, `Mão cheia: ${x.id} vai para o cemitério.`, q); }
}

const FAZ = {
  cresce(G, l, p, c, n) { da(G, p, c, n); },
  marca(G, l, p) { const x = topo(G, l, p); if (x && !protege(G, x)) x.marca = true; }, marcaU(G, l, p) { const x = ultima(G, l, p); if (x && !protege(G, x)) x.marca = true; },
  marcaT(G, l, p) { for (const x of G.loc[l].lado[1 - p]) if (!protege(G, x)) x.marca = true; }, cacaM(G, l, p, c, n) { for (const x of emJogo(G, 1 - p)) if (x.marca) tiraF(G, p, x, n); },
  zera(G, l, p) { const x = topo(G, l, p); if (x && x.m > 0 && !protege(G, x)) x.m = 0; }, cala(G, l, p) { calar(G, topo(G, l, p)); }, calaU(G, l, p) { calar(G, ultima(G, l, p)); },
  sapo(G, l, p, c, n) { const x = topo(G, l, p); if (x && !protege(G, x)) { x.b = n; x.m = 0; x.mudo = true; delete x.ven; delete x.marca; } },
  troca(G, l, p, c) { const x = topo(G, l, p); if (!x) return; const d = forca(G, l, 1 - p, x) - forca(G, l, p, c); if (d > 0 && !protege(G, x)) { c.m += d; x.m -= d; } },
  ven(G, l, p, c, n) { envenena(G, topo(G, l, p), n); }, venT(G, l, p, c, n) { for (const x of G.loc[l].lado[1 - p]) envenena(G, x, n); }, venU(G, l, p, c, n) { envenena(G, ultima(G, l, p), n); }, agonia(G, l, p, c, n) { for (const x of emJogo(G, 1 - p)) if (x.ven) tiraF(G, p, x, n); },
  puxa(G, l, p, c, n) { const q = 1 - p; if (!livre(G, l, q)) return; let r = null; for (let k = 0; k < G.loc.length; k++) if (k !== l) for (const x of alvos(G, k, q)) { const v = forca(G, k, q, x); if (!r || v < r.v) r = { x, k, v }; } if (r && !protege(G, r.x)) { leva(G, r.k, q, r.x, l); tiraF(G, p, r.x, n); } },
  chama(G, l, p, c, n) { if (!livre(G, l, p)) return; let r = null; for (let k = 0; k < G.loc.length; k++) if (k !== l) for (const x of G.loc[k].lado[p]) { const v = forca(G, k, p, x); if (x !== c && (!r || v > r.v)) r = { x, k, v }; } if (r) { leva(G, r.k, p, r.x, l); da(G, p, r.x, n); } },
  salta(G, l, p, c) { if (!G.loc[l].lado[p].includes(c)) return; let k = -1, d = 0; for (let i = 0; i < G.loc.length; i++) { const v = total(G, i, 1 - p) - total(G, i, p); if (v > d && (i === l || livre(G, i, p))) { d = v; k = i; } } if (k >= 0 && k !== l) leva(G, l, p, c, k); },
  surfa(G, l, p, c, n) { const x = base(G, l, p, c), T = G.loc.map((_, k) => k).filter(k => k !== l && livre(G, k, p)); if (x && T.length) { leva(G, l, p, x, T[sorte(G, T.length)]); da(G, p, x, n); } },
  devora(G, l, p, c, n) { const x = pior(G, l, 1 - p, alvos(G, l, 1 - p)), v = dono1(G, l, 1 - p, x); if (x && v <= n && destroi(G, x)) da(G, p, c, v); },
  devoraA(G, l, p, c) { const x = pior(G, l, p, alvos(G, l, p).filter(x => x !== c && !x.esc)), v = dono1(G, l, p, x); if (x && destroi(G, x)) da(G, p, c, v); },
  suga(G, l, p, c, n) { const x = topo(G, l, p); if (!x) return; const a = x.m; tiraF(G, p, x, n); if (x.m < a) da(G, p, c, n); },
  luta(G, l, p, c) { const x = topo(G, l, p); if (!x || !G.loc[l].lado[p].includes(c)) return; const a = forca(G, l, p, c), b = forca(G, l, 1 - p, x); if (a >= b) destroi(G, x); if (b >= a) destroi(G, c); },
  esmaga(G, l, p, c, n) { for (const x of alvos(G, l, 1 - p).filter(x => forca(G, l, 1 - p, x) <= n)) destroi(G, x); }, queima(G, l, p, c, n) { tiraF(G, p, pior(G, l, 1 - p, alvos(G, l, 1 - p)), n); },
  sopro(G, l, p, c, n) { const x = topo(G, l, p); for (const y of [...G.loc[l].lado[1 - p]]) tiraF(G, p, y, y === x ? n : 1); }, longe(G, l, p, c, n) { tiraF(G, p, noJogo(G, 1 - p, null, 1), n); }, quebra(G, l, p) { for (const x of G.loc[l].lado[1 - p]) x.esc = false; },
  abduz(G, l, p) { const M = G.p[1 - p].mao; if (M.length) vaiMao(G, p, nova(G, M[sorte(G, M.length)].id)); }, abduzT(G, l, p) { const D = G.p[1 - p].deck; if (D.length && G.p[p].mao.length < MAO_MAX) vaiMao(G, p, nova(G, D.shift())); },
  descarta(G, l, p) { const J = G.p[1 - p]; if (J.mao.length) { const [x] = J.mao.splice(sorte(G, J.mao.length), 1); if (!CARTA[x.id].magia) J.cem.push({ id: x.id, b: x.b }); anota(G, `Descarta ${x.id}.`, 1 - p); } },
  descarte(G, l, p) { const J = G.p[p], M = J.mao.filter(x => !CARTA[x.id].magia); if (M.length) { const x = M.reduce((a, y) => y.b < a.b ? y : a); J.mao = J.mao.filter(y => y !== x); J.cem.push({ id: x.id, b: x.b }); } },
  gemeo(G, l, p, c, n) { const T = G.loc.map((_, k) => k).filter(k => k !== l && livre(G, k, p)); if (T.length) poe(G, T[sorte(G, T.length)], p, nova(G, c.id, n)); },
  repete(G, l, p, c) { const o = melhor(G, l, p, G.loc[l].lado[p].filter(x => x !== c && comR(x))); ecoa(G, l, p, CARTA[c.id].magia && o ? o : c, o); }, absorve(G, l, p, c) { ecoa(G, l, p, c, melhor(G, l, 1 - p, G.loc[l].lado[1 - p].filter(comR))); },
  adianta(G, l, p, c, n) { const M = G.p[p].mao; if (M.length) M.reduce((a, x) => custo(G, p, x) > custo(G, p, a) ? x : a).c -= n; }, maoF(G, l, p, c, n) { const M = G.p[p].mao.filter(x => !CARTA[x.id].magia); if (M.length) M.reduce((a, x) => x.b > a.b ? x : a).b += n; },
  lapida(G, l, p, c) { const x = emJogo(G, p).filter(x => x !== c && x.m > 0).sort((a, b) => b.m - a.m)[0]; if (x) da(G, p, x, Math.min(6, x.m)); }, consagra(G, l, p, c, n) { for (const x of emJogo(G, p)) if (x.esc) da(G, p, x, n); },
  escT(G, l, p, c) { let r = null, v = 0; for (let k = 0; k < G.loc.length; k++) for (const x of G.loc[k].lado[p]) if (x !== c && !x.esc && !tem(x, 'imune')) { const f = forca(G, k, p, x); if (!r || f < v) { r = x; v = f; } } if (r) r.esc = true; },
  tropa(G, l, p, c, n) { for (const x of emJogo(G, p)) if (CARTA[x.id].ficha) da(G, p, x, n); }, enche(G, l, p, c) { FAZ.cria(G, l, p, c, VAGAS); },
  funde(G, l, p, c, n) { const F = G.loc[l].lado[p].filter(x => CARTA[x.id].ficha); for (const x of F) sai(G, l, p, x); da(G, p, c, n * F.length); },
  enterra(G, l, p, c, n) { const J = G.p[p]; while (n-- > 0 && J.deck.length) { const id = J.deck.shift(); if (!CARTA[id].magia) J.cem.push({ id, b: CARTA[id].p }); } }, desenterra(G, l, p) { const C = G.p[p].cem; if (!C.length || G.p[p].mao.length >= MAO_MAX) return; const i = C.reduce((a, x, j) => x.b > C[a].b ? j : a, 0), [x] = C.splice(i, 1); vaiMao(G, p, nova(G, x.id, x.b)); },
  divida(G, l, p, c, n) { G.p[p].extra -= n; }, taxa(G, l, p, c, n) { G.p[1 - p].extra -= n; }, tesouro(G, l, p, c, n) { const J = G.p[p], v = Math.min(4, J.en); J.en -= v; da(G, p, c, n * v); },
  climaR(G) { const T = Object.keys(CLIMAS).filter(w => w !== G.clima); mudaClima(G, T[sorte(G, T.length)]); }, sint(G, l, p, c, n) { if (['Sol Pleno', 'Calor Abrasador'].includes(G.clima)) da(G, p, c, n); else FAZ.fere(G, l, p, c, n); },
  desejo(G, l, p, c, n) { while (n-- > 0) { const k = sorte(G, 3); if (k === 0) FAZ.compra(G, l, p, c, 1); else if (k === 1) da(G, p, noJogo(G, p, c, -1) || c, 3); else FAZ.fere(G, l, p, c, 3); } },
  muta(G, l, p, c) { const x = base(G, l, p, c); if (!x) return; const k = sorte(G, 3); if (k === 0) da(G, p, x, 3); else if (k === 1) { x.esc = true; da(G, p, x, 1); } else vaiMao(G, p, nova(G, x.id)); },
  evolui(G, l, p, c) { const x = base(G, l, p, c); if (!x) return; const k = Math.min(6, CARTA[x.id].cost + 1), T = Object.values(CARTA).filter(d => d.cl && !d.magia && !d.ficha && d.cost === k), n = nova(G, T[sorte(G, T.length)].n); n.m = Math.max(0, x.m); G.loc[l].lado[p] = G.loc[l].lado[p].map(y => y === x ? n : y); },
  eu(G, l, p, c, n) { da(G, p, c, n); },
  aqui(G, l, p, c, n) { for (const x of G.loc[l].lado[p]) if (x !== c) da(G, p, x, n); },
  todos(G, l, p, c, n) { for (const L of G.loc) for (const x of L.lado[p]) if (x !== c) da(G, p, x, n); },
  fraca(G, l, p, c, n) { da(G, p, noJogo(G, p, c, -1), n); },
  forte(G, l, p, c, n) { da(G, p, noJogo(G, p, c, 1), n); },
  mao(G, l, p, c, n) { for (const x of G.p[p].mao) if (!CARTA[x.id].magia) x.b += n; },
  fere(G, l, p, c, n) { tiraF(G, p, melhor(G, l, 1 - p, G.loc[l].lado[1 - p].filter(x => !tem(x, 'imune'))), n); },
  chuva(G, l, p, c, n) { for (const x of G.loc[l].lado[1 - p]) tiraF(G, p, x, n); },
  praga(G, l, p, c, n) { for (const L of G.loc) for (const x of L.lado[1 - p]) tiraF(G, p, x, n); },
  mata(G, l, p, c, n) { const x = melhor(G, l, 1 - p, G.loc[l].lado[1 - p].filter(x => forca(G, l, 1 - p, x) <= n && !tem(x, 'imune'))); if (x) destroi(G, x); },
  abate(G, l, p) { FAZ.mata(G, l, p, null, 999); },
  sac(G, l, p, c, n) { const x = pior(G, l, p, G.loc[l].lado[p].filter(x => x !== c && !tem(x, 'imune') && !x.esc)); if (x && destroi(G, x) && n) da(G, p, c, n); },
  compra(G, l, p, c, n) { const a = G.p[p].mao.length; compra(G, p, n); if (G.p[p].mao.length > a) dispara(G, 'B', p, x => x !== c); },
  cria(G, l, p, c, n) { while (n--) poe(G, l, p, nova(G, CLASSE[CARTA[c.id].cl].ficha)); },
  criaL(G, l, p, c, n) { for (let k = 0; k < G.loc.length; k++) if (k !== l) poe(G, k, p, nova(G, CLASSE[CARTA[c.id].cl].ficha, n)); },
  tranca(G, l, p) { G.loc[l].tranca[1 - p] = G.turno + 1; },
  empurra(G, l, p) { mover(G, l, 1 - p, melhor(G, l, 1 - p, G.loc[l].lado[1 - p].filter(x => !tem(x, 'imune')))); },
  devolve(G, l, p) { devolver(G, l, 1 - p, pior(G, l, 1 - p, G.loc[l].lado[1 - p].filter(x => !tem(x, 'imune')))); },
  fereU(G, l, p, c, n) { tiraF(G, p, ultima(G, l, p), n); },
  espinho(G, l, p, c, n) { for (const x of reveladas(G, l, p)) tiraF(G, p, x, n); },
  devolveU(G, l, p) { devolver(G, l, 1 - p, ultima(G, l, p)); },
  moveU(G, l, p) { mover(G, l, 1 - p, ultima(G, l, p)); },
  mataU(G, l, p, c, n) { const x = ultima(G, l, p); if (x && forca(G, l, 1 - p, x) <= n) destroi(G, x); },
  copiaU(G, l, p) { const x = ultima(G, l, p); if (x && G.p[p].mao.length < MAO_MAX) G.p[p].mao.push(nova(G, x.id)); },
  escudo(G, l, p, c) { const x = melhor(G, l, p, G.loc[l].lado[p].filter(x => x !== c && !x.esc && !tem(x, 'imune'))); if (x) x.esc = true; },
  escudos(G, l, p) { for (const x of G.loc[l].lado[p]) if (!tem(x, 'imune')) x.esc = true; },
  energia(G, l, p, c, n) { G.p[p].extra += n; },
  barato(G, l, p, c, n) { const M = G.p[p].mao; if (M.length) M[sorte(G, M.length)].c -= n; },
  caro(G, l, p, c, n) { const M = G.p[1 - p].mao; if (M.length) M[sorte(G, M.length)].c += n; },
  revive(G, l, p) { const C = G.p[p].cem; if (!C.length || !livre(G, l, p)) return; const i = C.reduce((a, x, j) => x.b > C[a].b ? j : a, 0), [x] = C.splice(i, 1); poe(G, l, p, nova(G, x.id, x.b)); },
  espelho(G, l, p, c) { const x = melhor(G, l, 1 - p, G.loc[l].lado[1 - p]); if (x) c.m += Math.max(0, forca(G, l, 1 - p, x) - forca(G, l, p, c)); },
  rouba(G, l, p, c, n) {
    const q = 1 - p; if (!livre(G, l, p)) return;
    const x = melhor(G, l, q, G.loc[l].lado[q].filter(x => forca(G, l, q, x) <= n && !tem(x, 'imune'))); if (!x || protege(G, x)) return;
    sai(G, l, q, x); G.loc[l].lado[p].push(x);
  },
  clona(G, l, p) { const x = melhor(G, l, 1 - p, G.loc[l].lado[1 - p].filter(x => !CARTA[x.id].ficha)); if (x && G.p[p].mao.length < MAO_MAX) G.p[p].mao.push(nova(G, x.id)); },
  limpa(G, l, p) { for (const L of G.loc) for (const x of L.lado[p]) { if (x.m < 0) x.m = 0; delete x.ven; delete x.marca; } },
  dobra(G, l, p) { const x = melhor(G, l, p, G.loc[l].lado[p]); if (x) da(G, p, x, forca(G, l, p, x)); },
  favoravel(G, l, p) { mudaClima(G, CLASSE[G.cl[p]].fav); },
};

/* ---------- jogadas ---------- */
const campoEmJogo = (G, id) => G.loc.some(L => L.rev && L.id === id);
// plano: [{uid,l}] já colocado neste turno. Devolve '' se a carta pode ir para o local l.
function impede(G, p, c, l, plano = []) {
  const d = CARTA[c.id], mao = G.p[p].mao, outros = plano.filter(x => x.uid !== c.uid).map(x => ({ c: mao.find(y => y.uid === x.uid), l: x.l })).filter(x => x.c);
  if (d.ty === 'reação') return 'Reações só entram depois da revelação, se sobrar mana.';
  if (custo(G, p, c) > G.p[p].en - gasto(G, p, plano.filter(x => x.uid !== c.uid))) return 'Falta mana para esta carta.';
  if (d.ty === 'campo' && campoEmJogo(G, d.n)) return 'Este campo já está em jogo.';
  if (l === undefined) return '';
  const L = G.loc[l];
  if (L.tranca[p] === G.turno) return 'Este local está trancado para você neste turno.';
  if (!d.magia && L.lado[p].filter(x => !CARTA[x.id].ficha).length + outros.filter(x => x.l === l && !CARTA[x.c.id].magia).length >= vagas(L)) return 'Não cabe mais nenhuma carta sua aqui.';
  return '';
}
function gasto(G, p, plano) {
  let n = 0;
  for (const x of plano) { const c = G.p[p].mao.find(y => y.uid === x.uid); if (c) n += custo(G, p, c); }
  return n;
}
function revela(G, p, c, l) {
  const L = G.loc[l], d = CARTA[c.id], q = 1 - p, antes = combosDe(L, p);
  if (d.magia && d.rn !== undefined) (L.mag ||= [0, 0])[p] |= 1 << d.rn; // a magia fica marcada no local para o combo do reino
  anota(G, `${d.ty === 'reação' ? 'reage com' : 'revela'} ${d.n} em ${L.rev ? L.id : `local ${l + 1}`}.`, p);
  if (d.magia && d.ty !== 'reação') G.revel[p].push({ l, uid: c.uid });
  if (d.ty === 'clima') mudaClima(G, d.n);
  else if (d.ty === 'campo') {
    if (campoEmJogo(G, d.n)) return anota(G, `${d.n} já está em jogo: sem efeito.`);
    const igual = G.loc.find(x => x.id === d.n); // ainda oculto: sorteia outro para não repetir local
    if (igual) { const T = Object.keys(CAMPOS).filter(n => !G.loc.some(x => x.id === n)); igual.id = T[sorte(G, T.length)]; }
    L.id = d.n; L.rev = true;
  } else {
    if (!d.magia) {
      if (!livre(G, l, p)) { const f = pior(G, l, p, L.lado[p].filter(x => CARTA[x.id].ficha)); if (f) { sai(G, l, p, f); anota(G, `${f.id} sai para dar lugar a ${c.id}.`, p); } } // ficha nunca prende a vaga
      const tinha = L.lado[p].length;
      if (!poe(G, l, p, c)) { // o lado encheu durante a revelação
        const J = G.p[p]; if (J.mao.length < MAO_MAX) { J.mao.push(c); anota(G, `Sem vaga: ${c.id} volta para a mão.`, p); } else { J.cem.push({ id: c.id, b: c.b }); anota(G, `Sem vaga e mão cheia: ${c.id} vai para o cemitério.`, p); }
        return;
      }
      G.revel[p].push({ l, uid: c.uid });
      if (tr(G, p, 'Autômatos') && tinha) da(G, p, c, 1);
      if (dono(G, L, p, 'monta')) da(G, p, c, dono(G, L, p, 'monta').n);
    }
    const vz = L.rev && L.id === 'Torre dos Ecos' ? 2 : L.rev && L.id === 'Câmara do Silêncio' && !d.magia ? 0 : 1;
    if (!d.magia) c.tr = G.turno;
    for (let v = 0; v < vz; v++) for (const e of efs(c)) if (e.q === 'R') faz(G, l, p, c, e);
    if (d.magia) { const t = dono(G, L, p, 'magia'); if (t) compra(G, p, t.n); if (L.rev && L.id === 'Biblioteca Submersa') compra(G, p, 1); dispara(G, 'G', p); }
    else {
      dispara(G, 'A', p, (x, k) => k === l && x !== c); dispara(G, 'I', q, (x, k) => k === l);
      if (G.revel[p].filter(x => x.l === l).length === 1) { // primeira carta do turno neste local
        const t = dono(G, L, q); if (t && L.lado[p].includes(c)) { if (t.op === 'marca' && !protege(G, c)) c.marca = true; if (t.op === 'veneno') envenena(G, c, 1); if (t.op === 'abduz' && !L.abd) { L.abd = true; vaiMao(G, q, nova(G, c.id)); } }
      }
    }
    if (tr(G, p, 'Dragões') && d.cost >= 4) tiraF(G, p, pior(G, l, q, L.lado[q]), 2);
  }
  for (const i of combosDe(L, p)) if (!antes.includes(i)) anota(G, `Combo! ${COMBOS[i].n}: ${txtCombo(COMBOS[i])}.`, p);
  if (d.ty !== 'reação' && L.rev && L.id === 'Cratera Estelar' && !L.usou[p]) { L.usou[p] = true; compra(G, p, 1); }
}
/* O turno tem três etapas, para a tela poder perguntar no meio:
   1. revelar(G, planos): as jogadas saem da mão e são reveladas. G.fase vira 'reacao'.
   2. reagir(G, p, {uid, l}): no máximo 1 por jogador; primeiro o jogador 0, depois a IA.
   3. encerrar(G): fim de turno e início do próximo, ou fim da partida.
   quadro(G, info) é chamado a cada passo, para a tela animar. */
const semQuadro = () => {};
function revelar(G, planos, quadro = semQuadro) {
  if (G.fase !== 'acao') return;
  const usa = [0, 1].map(p => {
    const v = [];
    for (const x of planos[p]) { const c = G.p[p].mao.find(y => y.uid === x.uid); if (c && !v.some(y => y.uid === x.uid) && !impede(G, p, c, x.l, v)) v.push({ uid: x.uid, l: x.l }); }
    G.p[p].en -= gasto(G, p, v);
    return v.map(x => ({ p, c: G.p[p].mao.find(y => y.uid === x.uid), l: x.l }));
  });
  for (const p of [0, 1]) { const u = usa[p].map(x => x.c.uid); G.p[p].mao = G.p[p].mao.filter(c => !u.includes(c.uid)); }
  G.jogadas = usa.map(u => u.map(x => ({ l: x.l })));
  const pl = placar(G).lider, prim = pl === 2 ? sorte(G, 2) : pl, ordem = [...usa[prim], ...usa[1 - prim]], imp = x => CARTA[x.c.id].kw.includes('Ímpeto');
  G.fase = 'reacao'; G.prim = prim;
  for (const x of [...ordem.filter(imp), ...ordem.filter(x => !imp(x))]) { comForcas(G, () => revela(G, x.p, x.c, x.l)); quadro(G, { p: x.p, id: x.c.id, l: x.l, uid: x.c.uid }); }
}
const PRECISA_ALVO = ['marcaU', 'calaU', 'venU', 'fereU', 'devolveU', 'moveU', 'mataU', 'copiaU', 'espinho'];
function podeReagir(G, p, c, l) {
  const d = CARTA[c.id], L = G.loc[l], tf = f => f && !tem(f, 'imune');
  if (G.fase !== 'reacao' || G.reagiu[p] || d.ty !== 'reação' || custo(G, p, c) > G.p[p].en) return false;
  if (!G.revel[1 - p].some(x => x.l === l) || L.tranca[p] === G.turno) return false;
  const u = ultima(G, l, p), meus = L.lado[p];
  return d.ef.some(e => { // ao menos um efeito precisa ter alvo; se há efeito contra a última carta, ela precisa existir
    if (e.op === 'mataU') return tf(u) && forca(G, l, 1 - p, u) <= e.n;
    if (e.op === 'copiaU') return !!u;
    if (e.op === 'espinho') return reveladas(G, l, p).some(tf);
    if (e.op === 'tranca') return !!u;
    if (PRECISA_ALVO.includes(e.op)) return tf(u);
    if (d.ef.some(x => PRECISA_ALVO.includes(x.op))) return false;
    if (e.op === 'cria') return livre(G, l, p);
    if (e.op === 'escudo' || e.op === 'escudos' || e.op === 'aqui') return meus.length > 0;
    if (e.op === 'fraca' || e.op === 'forte') return G.loc.some(L => L.lado[p].length);
    return e.op !== 'favoravel' || G.clima !== CLASSE[G.cl[p]].fav; // se não mudar nada, muda() recusa
  }) && muda(G, p, c, l);
}
// A reação só é oferecida se mudar algo que ainda importe. Testa numa cópia, sem ver a mão inimiga.
function muda(G, p, c, l) {
  const S = vista(G, p, 1), J = S.p[p], fim = S.turno >= TURNOS; J.mao = J.mao.filter(x => x.uid !== c.uid);
  const foto = () => JSON.stringify([S.clima, S.loc.map((L, k) => [L.lado, total(S, k, 0), total(S, k, 1), fim ? 0 : L.tranca]), fim ? 0 : [S.p.map(x => [x.mao, x.extra]), J.deck.length]]);
  const a = foto(); revela(S, p, structuredClone(c), l); return foto() !== a;
}
const reacoes = (G, p) => G.p[p].mao.flatMap(c => G.loc.map((_, i) => i).filter(l => podeReagir(G, p, c, l)).map(l => ({ uid: c.uid, l })));
function reagir(G, p, r, quadro = semQuadro) {
  const c = r && G.p[p].mao.find(x => x.uid === r.uid); if (!c || !podeReagir(G, p, c, r.l)) return false;
  G.p[p].en -= custo(G, p, c); G.p[p].mao = G.p[p].mao.filter(x => x !== c); G.reagiu[p] = true;
  comForcas(G, () => revela(G, p, c, r.l)); quadro(G, { p, id: c.id, l: r.l, uid: c.uid, reacao: true }); return true;
}
function encerrar(G, quadro = semQuadro) {
  if (G.fase !== 'reacao') return;
  comForcas(G, () => fimTurno(G)); quadro(G, { fim: true });
  if (G.turno === TURNOS && G.loc.length === LOCAIS) { const s = placar(G); if (s.v[0] === s.v[1]) { // empate em locais: abre o quinto e joga-se mais um turno
    const T = embaralha(G, Object.keys(CAMPOS).filter(n => !G.loc.some(x => x.id === n))); G.loc.push(novoLocal(T[0])); anota(G, `Empate de ${s.v[0]} a ${s.v[1]} em locais: abre o quinto local e há um turno de desempate.`); return comForcas(G, () => inicio(G));
  } }
  if (G.turno >= TURNOS) { const s = placar(G); G.fim = s.lider; G.fase = 'fim'; anota(G, `Fim da partida: ${s.v[0]} a ${s.v[1]} em locais, ${s.t[0]} a ${s.t[1]} em força.`); return; }
  comForcas(G, () => inicio(G));
}
function fimTurno(G) {
  for (const p of [0, 1]) { dispara(G, 'F', p); const pronta = c => c.tr === G.turno - 1 || G.turno >= TURNOS && c.tr === G.turno, P = emJogo(G, p).filter(pronta); dispara(G, 'P', p, pronta); for (const c of P) delete c.tr; }
  for (const p of [0, 1]) for (const c of emJogo(G, p)) if (c.ven) tiraF(G, null, c, c.ven);
  for (const L of G.loc) if (L.rev) {
    const l = G.loc.indexOf(L);
    if (L.id === 'Floresta Ancestral') for (const p of [0, 1]) da(G, p, pior(G, l, p, L.lado[p]), 1);
    if (L.id === 'Vulcão Desperto' && G.turno === 5) for (const p of [0, 1]) { const x = pior(G, l, p, L.lado[p]); if (x) destroi(G, x); }
    if (L.id === 'Espelho d’Água' && G.turno === 4) { L.lado.reverse(); anota(G, 'Espelho d’Água: as cartas dos dois lados trocam de dono.'); }
    for (const p of [0, 1]) {
      if (L.id === 'Mercado Flutuante' && G.revel[p].some(x => x.l === l)) G.p[p].extra++;
      if (L.id === 'Campo de Treino' && L.lado[p].length) da(G, p, L.lado[p][0], 1);
      if (L.id === 'Portal Instável') { const x = ultima(G, l, 1 - p); if (x) mover(G, l, p, x); }
    }
    for (const p of [0, 1]) {
      const t = dono(G, L, p); if (!t) continue; const M = L.lado[p];
      if (t.op === 'cresce') da(G, p, pior(G, l, p, M), t.n);
      if (t.op === 'duelo' && G.revel[p].some(x => x.l === l) && G.revel[1 - p].some(x => x.l === l)) da(G, p, melhor(G, l, p, M), t.n);
      if (t.op === 'tesouro') da(G, p, melhor(G, l, p, M), Math.min(t.n, G.p[p].en));
      if (t.op === 'arrasta' && G.turno === t.n) FAZ.puxa(G, l, p, null, 2);
      if (t.op === 'levanta' && G.turno === t.n) FAZ.revive(G, l, p);
      if (t.op === 'escudo') { const x = pior(G, l, p, M.filter(c => !c.esc && !tem(c, 'imune'))); if (x) x.esc = true; }
      if (t.op === 'mana') G.p[p].extra += t.n;
      if (t.op === 'larva' && (G.turno === 3 || G.turno === 5)) poe(G, l, p, nova(G, 'Larva'));
    }
  }
  for (const p of [0, 1]) {
    if (tr(G, p, 'Silvanos')) da(G, p, noJogo(G, p, null, -1), 1);
    if (CLASSE[G.cl[p]].chefe && (G.turno === 3 || G.turno === 5)) { tiraF(G, p, noJogo(G, 1 - p, null, 1), 1); da(G, p, noJogo(G, p, null, -1), 1); }
    if (tr(G, p, 'Nagas')) tiraF(G, p, noJogo(G, 1 - p, null, 1), 1);
    if (tr(G, p, 'Anjos')) { const x = G.loc.flatMap(L => L.lado[p]).filter(c => c.m < 0).sort((a, b) => a.m - b.m)[0]; if (x) x.m = 0; }
    if (tr(G, p, 'Animalescos')) for (let l = 0; l < G.loc.length; l++) if (total(G, l, p) < total(G, l, 1 - p)) da(G, p, melhor(G, l, p, G.loc[l].lado[p]), 1);
  }
  if (G.clima === 'Sol Pleno') for (const p of [0, 1]) da(G, p, noJogo(G, p, null, -1, true), 1);
  const expostas = G.loc.map((_, i) => i).filter(l => !abrigada(G.loc[l])).flatMap(l => [0, 1].flatMap(p => G.loc[l].lado[p].map(c => ({ c, f: forca(G, l, p, c) }))));
  if (G.clima === 'Tempestade' && expostas.length) { const v = Math.max(...expostas.map(x => x.f)), T = expostas.filter(x => x.f === v); tiraF(G, null, T[sorte(G, T.length)].c, 1); }
  if (G.clima === 'Chuva de Meteoros' && expostas.length) tiraF(G, null, expostas[sorte(G, expostas.length)].c, 2);
}
function inicio(G) {
  const T = ++G.turno;
  for (const J of G.p) { J.mirou = J.forjou = J.insistiu = J.pactuou = false; J.en = Math.max(0, T + MANA_EXTRA + J.extra); J.extra = 0; if (T > 1) for (const c of J.mao) for (const e of CARTA[c.id].ef) if (e.q === 'M') c.b += e.n; }
  G.fase = 'acao'; G.revel = [[], []]; G.reagiu = [false, false]; G.jogadas = [[], []];
  const novo = T > TURNOS ? LOCAIS : T - 1; if (G.loc[novo] && !G.loc[novo].rev) { G.loc[novo].rev = true; anota(G, `Local revelado: ${G.loc[novo].id}.`); }
  if (T === 3 || T === 5) mudaClima(G, G.prev[T === 3 ? 0 : 1]);
  for (const p of [0, 1]) {
    if (tr(G, p, 'Cronomantes') && T >= 3) G.p[p].en++;
    compra(G, p, COMPRA); if (tr(G, p, 'Gênios') && T === 3) compra(G, p, 1);
  }
  for (const p of [0, 1]) { // só depois que os dois compraram
    if (tr(G, p, 'Alienígenas') && T === 4 && G.p[p].mao.length < MAO_MAX) {
      const M = G.p[1 - p].mao.filter(c => !CARTA[c.id].magia); if (M.length) { const n = nova(G, M.reduce((a, c) => c.b > a.b ? c : a).id); n.c = -1; G.p[p].mao.push(n); }
    }
  }
}
function embaralha(G, D) { for (let i = D.length - 1; i > 0; i--) { const j = sorte(G, i + 1); [D[i], D[j]] = [D[j], D[i]]; } return D; }
const novoLocal = id => ({ id, rev: false, lado: [[], []], tranca: [0, 0], usou: [false, false], mag: [0, 0] });
// da e db são os decks (listas de 21 nomes); sem eles, vale o deck padrão da classe.
function novaPartida(a, b, seed, da = CLASSE[a].deck, db = CLASSE[b].deck) {
  const G = { v: 3, hist: [], seed: seed >>> 0, uid: 1, turno: 0, cl: [a, b], clima: null, prev: [], loc: [], p: [], jogadas: [[], []], fim: null, aposta: 1, dobrou: [0, 0] };
  for (let i = 0; i < 5; i++) sorte(G, 2);
  const w = embaralha(G, Object.keys(CLIMAS)); G.prev = [w[0], w[1]];
  G.loc = embaralha(G, Object.keys(CAMPOS)).slice(0, LOCAIS).map(novoLocal);
  for (const d of [da, db]) G.p.push({ deck: embaralha(G, [...d]), mao: [], en: 0, extra: 0, cem: [], mortas: 0 });
  compra(G, 0, INICIAL - COMPRA); compra(G, 1, INICIAL - COMPRA); inicio(G); return G;
}

/* ---------- oponente ---------- */
function chance(G, p) { // estimativa de vitória, de 0 a 1
  if (G.fim !== null) return G.fim === p ? 1 : G.fim === 2 ? .5 : 0;
  const k = 1.5 + Math.max(0, TURNOS - G.turno) * 1.3, w = G.loc.map((_, l) => 1 / (1 + Math.exp((total(G, l, 1 - p) - total(G, l, p)) / k)));
  let D = [1]; for (const x of w) { const N = Array(D.length + 1).fill(0); D.forEach((q, i) => { N[i] += q * (1 - x); N[i + 1] += q * x; }); D = N; } // chance de vencer 0, 1, 2… locais; empate vale metade
  return D.reduce((s, q, i) => s + q * (i * 2 > w.length ? 1 : i * 2 === w.length ? .5 : 0), 0);
}
// Cópia da partida com só o que o jogador p pode saber: da mão inimiga fica o tamanho, e o acaso usa outra semente.
function vista(G, p, seed) {
  const { hist, ...r } = G, q = 1 - p, P = [...G.p];
  P[q] = { ...G.p[q], deck: [], mao: G.p[q].mao.map((_, i) => ({ uid: -1 - i, id: 'Broto', b: 1, m: 0, c: 0, esc: false })) };
  const S = structuredClone({ ...r, p: P }); S.seed = seed >>> 0; embaralha(S, S.p[p].deck); return S;
}
// Dificuldade do computador: quantos planos ele testa, com que frequência joga sem pensar, com que frequência reage e com que certeza dobra a aposta.
const NIVEIS = { facil: { n: 'Fácil', am: 1, erro: 0, reage: 0, dobra: 2 }, normal: { n: 'Normal', am: 3, erro: .4, reage: .25, dobra: .9 }, dificil: { n: 'Difícil', am: 12, erro: .1, reage: .7, dobra: .85 }, lenda: { n: 'Lenda', am: 45, erro: 0, reage: 1, dobra: .8 } };
const planoNivel = (G, p, k, r = Math.random) => planoIA(G, p, r() < NIVEIS[k].erro ? 1 : NIVEIS[k].am), reacaoNivel = (G, p, k, r = Math.random) => r() < NIVEIS[k].reage ? reacaoIA(G, p) : null;
// Efeitos que ainda vão render nos próximos turnos, em pontos de força. A IA soma isso à posição para saber usar veneno, crescimento e gatilhos.
const RENDE = { F: 1, P: 1, A: .6, I: .6, G: .4, W: .4, X: .3, B: .4, V: .3, E: .3 };
function futuro(G, p) {
  const R = Math.min(3, TURNOS - G.turno); if (R <= 0) return 0; let s = 0;
  for (const c of emJogo(G, p)) for (const e of efs(c)) if (RENDE[e.q]) s += Math.min(4, e.n || 1) * RENDE[e.q] * (e.q === 'P' ? c.tr === G.turno ? 1 : 0 : R);
  for (const c of emJogo(G, 1 - p)) { s += (c.ven || 0) * R; if (c.marca) s++; } return s;
}
const iaDobra = (G, k = 'lenda') => !G.dobrou[1] && G.turno >= 3 && G.turno < TURNOS && chance(G, 1) > NIVEIS[k].dobra;
function planoIA(G, p, amostras = 45) {
  const semente = G.uid * 7919 + G.turno * 104729 + p, base = vista(G, p, semente);
  const nota = plano => {
    const S = structuredClone(base), J = S.p[p]; S.seed = semente; let c0 = 0;
    const u = plano.map(x => ({ c: J.mao.find(y => y.uid === x.uid), l: x.l })); J.mao = J.mao.filter(c => !plano.some(x => x.uid === c.uid)); S.jogadas = [[], []];
    S.p[p].en -= gasto(G, p, plano); const guardada = J.mao.some(c => CARTA[c.id].ty === 'reação' && custo(S, p, c) <= S.p[p].en) ? .025 : 0;
    for (const x of u) revela(S, p, x.c, x.l);
    fimTurno(S);
    for (let l = 0; l < G.loc.length; l++) { c0 += (total(S, l, p) - total(S, l, 1 - p)) * .006; if (S.turno < 5 && S.loc[l].tranca[1 - p]) c0 += .02; }
    if (S.prev && (S.turno === 2 || S.turno === 4) && plano.some(x => CARTA[G.p[p].mao.find(y => y.uid === x.uid).id].ty === 'clima')) c0 -= .05; // o clima previsto já vai trocar no próximo turno
    c0 += (futuro(S, p) - futuro(S, 1 - p)) * .008;
    return chance(S, p) + c0 + guardada + (S.turno < TURNOS ? J.mao.length * .012 + J.extra * .025 + J.mao.reduce((s, c) => s + c.b * .002 - c.c * .01, 0) - S.p[1 - p].mao.length * .01 : 0);
  };
  let best = [], bn = nota([]);
  for (let i = 0; i < amostras; i++) {
    const plano = [];
    for (let k = 0; k < 6; k++) {
      const op = []; for (const c of G.p[p].mao) if (!plano.some(x => x.uid === c.uid)) for (let l = 0; l < G.loc.length; l++) if (!impede(G, p, c, l, plano)) op.push({ uid: c.uid, l, w: 1 + CARTA[c.id].cost });
      if (!op.length) break;
      let r = sorte(base, op.reduce((s, o) => s + o.w, 0)); const o = op.find(o => (r -= o.w) < 0) || op[0]; plano.push({ uid: o.uid, l: o.l });
      const n = nota(plano); if (n > bn) { bn = n; best = [...plano]; }
    }
  }
  return best;
}
// Reação da IA: usa se melhorar a posição o bastante para valer a carta. null = não reage.
function reacaoIA(G, p) {
  const op = reacoes(G, p); if (!op.length) return null;
  const nota = x => [11, 5003, 90001, 700027].reduce((s, seed) => { // média de alguns acasos possíveis
    const S = vista(G, p, seed); if (x) reagir(S, p, x); fimTurno(S); let d = 0; for (let l = 0; l < G.loc.length; l++) d += total(S, l, p) - total(S, l, 1 - p); return s + chance(S, p) + d * .006;
  }, 0) / 4;
  let best = null, bn = nota(null) + (G.turno < TURNOS ? .02 : 1e-9);
  for (const x of op) { const n = nota(x); if (n > bn) { bn = n; best = x; } }
  return best;
}
// Turno inteiro de IA contra IA, para testes e simulação.
function turnoIA(G, amostras) { revelar(G, [planoIA(G, 0, amostras), planoIA(G, 1, amostras)]); for (const p of [0, 1]) reagir(G, p, reacaoIA(G, p)); encerrar(G); }
// Todos os decks que o jogo sorteia: os 2 arquétipos e 2 por classe.
const PRONTOS = [...ARQUETIPOS.map(a => ({ n: a.n, cl: a.cl, al: a.al, deck: a.deck, d: a.d })), ...Object.values(CLASSE).map(k => ({ n: k.n, cl: k.n, al: '', deck: k.deck, d: k.estilo })), ...Object.values(CLASSE).map(k => ({ n: `${k.n}: ${k.altN}`, cl: k.n, al: '', deck: k.alt, d: k.altD }))];
function sorteiaDeck(menos, rnd = Math.random) { const L = PRONTOS.filter(o => o.n !== menos); return L[Math.floor(rnd() * L.length)]; }
// Deck com cartas de todas as classes: 14 criaturas em curva, 5 magias, 1 clima e o terreno do líder, que vale para o deck todo.
// A classe sorteada como líder dá o traço, a vantagem e o clima bom.
function deckMisto(rnd = Math.random) {
  const tira = L => L.splice(Math.floor(rnd() * L.length), 1)[0], cl = tira(Object.keys(CLASSE)), T = Object.values(CARTA).filter(c => c.cl && !c.ficha && c.ty !== 'campo');
  const ids = [], falta = [4, 3, 3, 2, 1, 1];
  falta.forEach((n, i) => { const L = T.filter(c => !c.magia && c.cost === i + 1 && !ids.includes(c.n)); while (n-- > 0) ids.push(tira(L).n); });
  const M = T.filter(c => c.magia); while (ids.length < 19) ids.push(tira(M).n);
  return { n: 'Misturado', cl, deck: [...ids, CLASSE[cl].fav, TERRENOS[cl][0]], d: 'Cartas de todas as classes, sorteadas', misto: true };
}
function sorteiaDois(rnd = Math.random) { const a = sorteiaDeck(null, rnd); return [a, sorteiaDeck(a.n, rnd)]; }

/* ---------- aposta e progresso salvo ---------- */
// Aposta: 1 fragmento; dobra para cada jogador que dobrou e dobra de novo no turno final.
const valor = G => (1 << G.dobrou[0] + G.dobrou[1]) * (G.turno >= TURNOS ? 2 : 1);
// Acerta os fragmentos de uma partida, uma única vez. fuga = true: conta como derrota pelo valor atual. Devolve quanto mudou.
function acerta(salvo, G, fuga) {
  if (G.pago || (!fuga && G.fim === null)) return 0;
  const v = valor(G), tinha = salvo.frag; G.pago = true; if (fuga) { G.fim = 1; G.fase = 'fim'; G.fugiu = true; }
  if (G.fim === 0) { salvo.frag += v; salvo.vit[G.cl[0]] = (salvo.vit[G.cl[0]] || 0) + 1; } else if (G.fim === 1) salvo.frag = Math.max(0, tinha - v);
  const s = salvo.saga; if (s && G.saga === `${s.sem}-${s.i}`) { contaSaga(s, G.fim); if (s.i === BATALHAS) salvo.coroas[s.cl] = 1; } // modo história: só a vitória avança
  registra(salvo, G); salvo.G = null; return G.mudou = Math.abs(salvo.frag - tinha);
}
// Histórico de partidas: as últimas 100 e o total contra cada adversário. r: 0 = eu venci, 1 = perdi, 2 = empate.
const PARTIDAS = 100, RIVAIS = 60, limpaNome = n => typeof n === 'string' ? n.replace(/[^\p{L}\p{N} .'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14) : '';
function registra(salvo, G) {
  const rede = G.modo === 'rede', r = [0, 1].includes(G.fim) ? G.fim : 2, op = rede ? limpaNome(G.nomes?.[1]) || 'Sem nome' : 'Computador';
  salvo.partidas = [...(salvo.partidas || []), { em: Date.now(), op, rede, eu: G.cl[0], ele: G.cl[1], r, ...(!rede && G.nivel && { nv: G.nivel }), ...(G.saga && { saga: true }) }].slice(-PARTIDAS);
  const k = rede ? op.toLocaleLowerCase('pt-BR') : '', L = salvo.rivais || (salvo.rivais = []); let x = L.find(y => y.k === k); if (!x) { x = { k, n: op, t: [0, 0, 0] }; L.push(x); if (L.length > RIVAIS) L.splice(L.findIndex(y => y.k), 1); }
  x.n = op; x.t[r]++;
}
// Nível de uma batalha do modo história: as três primeiras são um degrau mais fáceis, e duas derrotas seguidas também baixam um degrau.
const ORDEM = Object.keys(NIVEIS), nivelSaga = (s, nivel) => ORDEM[Math.max(0, ORDEM.indexOf(nivel) - (s.i < 3 || s.t >= 2 ? 1 : 0))];
const sinaisOk = c => [undefined, true].includes(c.marca) && [undefined, true].includes(c.mudo) && (c.ven === undefined || inteiro(c.ven, 1, 3)) && (c.tr === undefined || inteiro(c.tr, 1, 9));
const inteiro = (n, a = 0, b = 1e9) => Number.isInteger(n) && n >= a && n <= b, temNo = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
function partidaValida(G, terminada) { // uma partida salva só volta se cada campo fizer sentido
  try {
    const bool = x => typeof x === 'boolean', lista = f => x => Array.isArray(x) && x.every(f), par = f => x => lista(f)(x) && x.length === 2, local = x => inteiro(x, 0, G.loc.length - 1), txt = x => typeof x === 'string' && !/[<>&]/.test(x);
    const carta = c => inteiro(c.uid, 1) && temNo(CARTA, c.id) && [c.b, c.m, c.c].every(n => inteiro(n, -999, 9999)) && bool(c.esc) && sinaisOk(c);
    return !!(G.v === 3 && (terminada ? inteiro(G.fim, 0, 2) && G.fase === 'fim' && G.pago === true && inteiro(G.mudou) : G.fim === null && !G.pago && ['acao', 'reacao'].includes(G.fase))
      && inteiro(G.turno, 1, G.loc.length > LOCAIS ? TURNOS + 1 : TURNOS) && inteiro(G.seed, 0, 4294967295) && inteiro(G.uid, 1) && par(k => temNo(CLASSE, k))(G.cl) && (G.clima === null || temNo(CLIMAS, G.clima)) && par(w => temNo(CLIMAS, w))(G.prev)
      && par(x => inteiro(x, 0, 1))(G.dobrou) && par(bool)(G.reagiu) && par(lista(x => local(x.l) && inteiro(x.uid, 1)))(G.revel) && par(lista(x => local(x.l)))(G.jogadas)
      && [LOCAIS, EXTRA].includes(G.loc.length) && G.loc.every(L => ehLocal(L.id) && bool(L.rev) && par(lista(c => carta(c) && !CARTA[c.id].magia))(L.lado) && L.lado.every(x => x.length <= VAGAS) && par(x => inteiro(x, 0, 9))(L.tranca) && par(bool)(L.usou) && (L.mag === undefined || par(x => inteiro(x, 0, 7))(L.mag)))
      && par(J => lista(id => temNo(CARTA, id))(J.deck) && lista(carta)(J.mao) && J.mao.length <= MAO_MAX && lista(x => temNo(CARTA, x.id) && inteiro(x.b, -999, 9999))(J.cem) && inteiro(J.en, 0, 99) && inteiro(J.extra, -99, 99) && inteiro(J.mortas))(G.p)
      && lista(h => inteiro(h.t, 0, TURNOS + 1) && [0, 1, null].includes(h.p) && txt(h.txt))(G.hist) && (G.nomeOp === undefined || txt(G.nomeOp)) && (G.mud === undefined || inteiro(G.mud, 0, 999)) && (G.saga === undefined || /^\d{1,10}-\d{1,2}$/.test(G.saga)));
  } catch { return false; }
}
// Até a versão 2.4 a jornada tinha 15 batalhas. Uma em andamento continua no ponto equivalente das 9 de agora; uma terminada continua terminada.
function sagaNova9(j, G) {
  if (!j || typeof j !== 'object' || j.v === 2 || !inteiro(j.i, 0, 15)) return j; const i = j.i === 15 ? BATALHAS : Math.round(j.i * (BATALHAS - 1) / 14);
  if (G && G.saga === `${j.sem}-${j.i}`) G.saga = `${j.sem}-${i}`; const { caiu, ...r } = j; return { ...r, i };
}
// Aceita qualquer coisa vinda do navegador e devolve um salvo utilizável. res = última partida terminada ainda na tela.
function limpaSalvo(x) {
  const o = x && typeof x === 'object' ? x : {}, S = { frag: inteiro(o.frag) ? o.frag : 0, vit: {}, cl: temNo(CLASSE, o.cl) ? o.cl : 'Dragões', op: PRONTOS.some(d => d.n === o.op) ? o.op : '', G: partidaValida(o.G) ? o.G : null, res: partidaValida(o.res, true) ? o.res : null, plano: [], pagas: [], sala: null, nome: limpaNome(o.nome), nivel: temNo(NIVEIS, o.nivel) ? o.nivel : 'normal', partidas: [], rivais: [], decks: {}, saga: null, coroas: {} };
  const j = sagaNova9(o.saga, S.G); if (j && typeof j === 'object' && temNo(CLASSE, j.cl) && inteiro(j.sem, 1, 4294967295) && inteiro(j.i, 0, BATALHAS) && inteiro(j.quedas)) S.saga = { v: 2, cl: j.cl, sem: j.sem, i: j.i, dk: ['p', 'a', 'm'].includes(j.dk) ? j.dk : 'p', ...(inteiro(j.t, 0, TENTATIVAS - 1) && j.quedas < CHANCES ? { quedas: j.quedas, t: j.t } : { quedas: j.i === BATALHAS ? j.quedas : 0, t: 0 }), ...(j.caiu && inteiro(j.caiu.de, 1, 4294967295) && inteiro(j.caiu.i, 0, BATALHAS - 1) && inteiro(j.caiu.m, 0, 1) ? { caiu: { de: j.caiu.de, i: j.caiu.i, m: j.caiu.m } } : {}) }; // jornada de versão antiga recebe todas as chances
  if (Array.isArray(o.pagas)) S.pagas = o.pagas.filter(x => x && /^[0-9a-f]{12}$/.test(x.id) && inteiro(x.v)).map(x => ({ id: x.id, v: x.v })).slice(-30);
  const cor = k => k === REI || temNo(CLASSE, k);
  if (Array.isArray(o.partidas)) S.partidas = o.partidas.filter(x => x && inteiro(x.em, 0, 1e14) && limpaNome(x.op) && cor(x.eu) && cor(x.ele) && inteiro(x.r, 0, 2)).map(x => ({ em: x.em, op: limpaNome(x.op), rede: x.rede === true, eu: x.eu, ele: x.ele, r: x.r, ...(temNo(NIVEIS, x.nv) && { nv: x.nv }), ...(x.saga === true && { saga: true }) })).slice(-PARTIDAS);
  if (Array.isArray(o.rivais)) S.rivais = o.rivais.filter(x => x && typeof x.k === 'string' && limpaNome(x.n) && Array.isArray(x.t) && x.t.length === 3 && x.t.every(n => inteiro(n))).map(x => ({ k: x.k.slice(0, 14), n: limpaNome(x.n), t: [...x.t] })).slice(-RIVAIS);
  const s = o.sala; if (s && typeof s === 'object' && /^\d{4}$/.test(s.cod) && /^[0-9a-f]{32}$/.test(s.ficha) && inteiro(s.em, 0, 1e14) && ['web', 'wifi', 'bt'].includes(s.via) && /^[\w.:-]{1,64}$/.test(s.ip) && inteiro(s.porta, 0, 65535)) S.sala = { via: s.via, ip: s.ip, porta: s.porta, cod: s.cod, ficha: s.ficha, em: s.em };
  if (S.G && Array.isArray(o.plano)) S.plano = planoValido(S.G, o.plano);
  for (const k of Object.keys(CLASSE)) {
    if (o.vit && inteiro(o.vit[k], 1)) S.vit[k] = o.vit[k]; if (o.coroas && o.coroas[k] === 1) S.coroas[k] = 1;
    const d = o.decks && o.decks[k]; if (!d || !Array.isArray(d.ids)) continue;
    const al = temNo(CLASSE, d.al) && d.al !== k ? d.al : '', R = reserva(k, al); S.decks[k] = { al, ids: [...new Set(d.ids)].filter(id => R.includes(id)) };
  }
  return S;
}
// Refaz um plano jogada a jogada e descarta o que não vale mais (sem mana, sem vaga).
function planoValido(G, plano, p = 0) {
  const ok = []; if (G.fase !== 'acao') return ok;
  for (const x of plano) { const c = x && inteiro(x.l, 0, G.loc.length - 1) && !ok.some(y => y.uid === x.uid) && G.p[p].mao.find(y => y.uid === x.uid); if (c && !impede(G, p, c, x.l, ok)) ok.push({ uid: x.uid, l: x.l }); }
  return ok;
}
