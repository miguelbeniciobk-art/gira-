// Motor de regras, sem tela. G é JSON puro.
const LOCAIS = 4, EXTRA = LOCAIS + 1; // locais da partida; com empate no turno 6 abre mais um e há um turno de desempate
const INICIAL = 4, TURNOS = 6, VAGAS = 5, MAO_MAX = 9, VANTAGEM = 1;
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
  escudo: () => 'Sua carta mais forte aqui ganha Escudo', escudos: () => 'Todas as suas cartas aqui ganham Escudo',
};
const CONTINUOS = {
  aqui: n => `Suas outras cartas aqui têm +${n}`, viz: n => `Suas cartas nos outros locais têm +${n}`, inis: n => `As cartas inimigas aqui têm -${n}`,
  clima: n => `Tem +${n} enquanto houver um clima ativo`, imune: () => '', so: n => `Tem +${n} se for sua única carta aqui`,
  casa: n => `Tem +${n} se este local for o terreno da sua classe ou o campo da sua família`, fichas: n => `Tem +${n} para cada criatura sua em jogo que foi criada por um efeito`,
  cheio: n => `Tem +${n} se seu lado aqui estiver cheio`,
  aliado: n => `Tem +${n} para cada outra carta sua aqui`, inimigo: n => `Tem +${n} para cada carta inimiga aqui`, morta: n => `Tem +${n} para cada carta sua destruída na partida`, mao: n => `Tem +${n} para cada carta na sua mão`,
};
const CHAVES = {
  'Ao Revelar': 'Acontece uma vez, quando a carta é revelada.', Constante: 'Vale enquanto a carta estiver em jogo.', Ímpeto: 'É revelada antes das cartas sem Ímpeto.',
  Escudo: 'Ignora a primeira vez que seria destruída, movida, tomada, devolvida ou perderia força. Depois, quebra.', Indestrutível: 'Não pode ser destruída, movida, tomada, devolvida nem perder força.',
};
const CONDS = { perde: 'se você estiver perdendo aqui', clima: 'se houver um clima ativo', ini: 'se o oponente também jogou aqui neste turno', tarde: 'se for o turno 5 ou depois', so: 'se for sua única carta aqui' };
const AO_CAIR = {
  volta: n => `volta para sua mão com +${n}`, dor: n => `suas outras cartas aqui recebem +${n}`, compra: n => `compre ${n} carta${n > 1 ? 's' : ''}`,
  fere: n => `a carta inimiga mais forte aqui perde ${n}`, cria: (n, f) => `cria ${n} ${n > 1 ? plural(f) : f} de força 1 aqui`,
};
function lerEfeitos(cod) {
  return (cod || '').split(';').filter(Boolean).map(s => {
    const x = s.trim().split(' '); if (x[1] === 'por') return { q: 'C', op: x[2], n: +x[3] };
    return { q: x[0], op: x[1], n: +(x[2] || 0), se: x[3] };
  }).filter(e => !(e.op === 'fere' && !e.n));
}
function textoDe(ef, ficha, magia) {
  return ef.map(e => {
    if (e.q === 'K') return e.op + '.'; if (e.op === 'imune') return 'Indestrutível.';
    if (e.q === 'R') return (magia ? '' : 'Ao Revelar: ') + (magia ? ESPECIAIS[e.op](e.n, ficha).replace('uas outras cartas', 'uas cartas') : ESPECIAIS[e.op](e.n, ficha).replace(/^(Destrói s|S)ua carta mais fra|^Sua carta mais for/, m => m.replace('ua carta', 'ua outra carta'))) + (e.se ? ' ' + CONDS[e.se] : '') + '.';
    if (e.q === 'C') return 'Constante: ' + CONTINUOS[e.op](e.n) + '.';
    if (e.q === 'F') return `No fim de cada turno, recebe +${e.n}.`;
    return `Ao ser destruída, ${AO_CAIR[e.op](e.n, ficha)}.`;
  }).join(' ');
}
const comForca = t => t.replace(/((?:recebe[m]?|perde[m]?|t[eê]m|Tem|ganha[m]?) [+-]?\d+)(?! de)/g, '$1 de força');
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
const tem = (c, op) => CARTA[c.id].ef.some(e => e.q === 'C' && e.op === op);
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
  for (const e of d.ef) if (e.q === 'C') {
    if (e.op === 'aliado') n += e.n * (meu.length - 1); else if (e.op === 'inimigo') n += e.n * seu.length;
    else if (e.op === 'morta') n += e.n * G.p[p].mortas; else if (e.op === 'mao') n += e.n * G.p[p].mao.length;
    else if (e.op === 'clima' && G.clima) n += e.n; else if (e.op === 'so' && meu.length === 1) n += e.n; else if (e.op === 'casa' && L.rev && (TERRENO[L.id] ? daClasse(G, p, c, TERRENO[L.id].cl) : nativa(G, p, c, famDe(L.id)))) n += e.n; else if (e.op === 'fichas') n += e.n * G.loc.reduce((s, x) => s + x.lado[p].filter(y => CARTA[y.id].ficha).length, 0); else if (e.op === 'cheio' && meu.length >= vagas(L)) n += e.n;
  }
  for (let k = 0; k < G.loc.length; k++) for (const x of G.loc[k].lado[p]) if (x !== c) for (const e of CARTA[x.id].ef) if (e.q === 'C' && (k === l ? e.op === 'aqui' : e.op === 'viz')) n += e.n;
  if (!imune) for (const x of seu) for (const e of CARTA[x.id].ef) if (e.q === 'C' && e.op === 'inis') n -= e.n;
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
  const L = G.loc[l], M = L.lado[p]; let n = M.reduce((s, c) => s + forca(G, l, p, c), 0);
  if (vence(G.cl[p], G.cl[1 - p])) n += VANTAGEM;
  if (tr(G, p, 'Humanos') && M.length >= VAGAS) n += 3;
  if (tr(G, p, 'Elementais') && G.clima && M.length) n++;
  if (L.rev && L.id === 'Trono Vazio' && M.length > L.lado[1 - p].length) n += 3;
  for (const i of combosDe(L, p)) { const c = COMBOS[i]; if (c.op === 'meu') n += c.v; if (c.op === 'cada') n += Math.min(c.v, M.filter(x => CARTA[x.id].rn === i).length); }
  for (const i of combosDe(L, 1 - p)) if (COMBOS[i].op === 'seu') n -= COMBOS[i].v;
  const t = dono(G, L, p); if (t) {
    if (t.op === 'clima' && G.clima || t.op === 'cercado' && L.lado[1 - p].length >= 2 || t.op === 'grupo' && M.length >= 3 || t.op === 'chefe' && M.some(c => CARTA[c.id].cost >= 5) || t.op === 'mistura' && new Set(M.map(c => CARTA[c.id].cost)).size >= 2) n += t.n;
    if (t.op === 'mao' && G.p[p].mao.length >= t.n) n += 2;
    if (t.op === 'mortas') n += Math.min(t.n, 2 * G.p[p].mortas);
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
function protege(G, c) { if (tem(c, 'imune')) return true; if (!c.esc) return false; c.esc = false; anota(G, `O Escudo de ${c.id} quebra.`); return true; }
function compra(G, p, n) { while (n-- > 0) { const J = G.p[p]; if (!J.deck.length || J.mao.length >= MAO_MAX) return; J.mao.push(nova(G, J.deck.shift())); } }
function onde(G, c) { for (let l = 0; l < G.loc.length; l++) for (const p of [0, 1]) if (G.loc[l].lado[p].includes(c)) return { l, p }; return null; }
function da(G, p, c, n) {
  if (!c || n <= 0) return;
  if (tr(G, p, 'Anões') && !G.p[p].forjou) { n++; G.p[p].forjou = true; }
  c.m += n;
}
function tiraF(G, por, c, n) {
  if (!c || n <= 0 || protege(G, c)) return;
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
  for (const e of d.ef) if (e.q === 'D') {
    if (e.op === 'dor') for (const x of L.lado[p]) da(G, p, x, e.n);
    if (e.op === 'compra') compra(G, p, e.n); if (e.op === 'fere' || e.op === 'cria') FAZ[e.op](G, l, p, c, e.n);
    if (e.op === 'volta' && J.mao.length < MAO_MAX) { const n = nova(G, c.id, c.b + e.n); n.c = c.c; J.mao.push(n); voltou = true; }
  }
  if (!d.ficha) {
    if (!voltou && tr(G, p, 'Mortos-Vivos') && !J.insistiu && J.mao.length < MAO_MAX) { J.insistiu = true; const n = nova(G, c.id, c.b + 2); n.c = c.c - 1; J.mao.push(n); voltou = true; }
    if (!voltou) J.cem.push({ id: c.id, b: c.b });
  }
  if (tr(G, p, 'Demônios') && !J.pactuou) { J.pactuou = true; compra(G, p, 1); }
  if (tr(G, p, 'Insetoides')) poe(G, l, p, nova(G, 'Larva'));
  if (L.rev && L.id === 'Catedral do Crepúsculo') for (const x of L.lado[p]) da(G, p, x, 2);
  if (pacto) da(G, p, noJogo(G, p, null, 1), pacto.n);
  if (G.clima === 'Lua de Sangue') da(G, p, noJogo(G, p, null, 1, true), 2);
  return true;
}
function mudaClima(G, w) {
  if (G.clima === w) return; G.clima = w; anota(G, `O clima muda para ${w}.`);
  for (const p of [0, 1]) if (tr(G, p, 'Tritões')) da(G, p, noJogo(G, p, null, -1), 2);
}
const livre = (G, l, p) => G.loc[l].lado[p].length < vagas(G.loc[l]);
function poe(G, l, p, c) { if (!livre(G, l, p)) return false; G.loc[l].lado[p].push(c); return true; }

const reveladas = (G, l, p) => G.revel[1 - p].filter(x => x.l === l).map(x => G.loc[l].lado[1 - p].find(c => c.uid === x.uid)).filter(Boolean);
const ultima = (G, l, p) => reveladas(G, l, p).pop();
const sai = (G, l, q, x) => { G.loc[l].lado[q] = G.loc[l].lado[q].filter(y => y !== x); };
function mover(G, l, q, x) {
  const para = G.loc.map((_, i) => i).filter(k => k !== l && livre(G, k, q)); if (!x || !para.length || protege(G, x)) return;
  sai(G, l, q, x); G.loc[para[sorte(G, para.length)]].lado[q].push(x);
}
function devolver(G, l, q, x) {
  if (!x || protege(G, x)) return; sai(G, l, q, x);
  if (CARTA[x.id].ficha) return; if (G.p[q].mao.length < MAO_MAX) G.p[q].mao.push(nova(G, x.id, x.b)); else { G.p[q].cem.push({ id: x.id, b: x.b }); anota(G, `Mão cheia: ${x.id} vai para o cemitério.`, q); }
}

const FAZ = {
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
  compra(G, l, p, c, n) { compra(G, p, n); },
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
  limpa(G, l, p) { for (const L of G.loc) for (const x of L.lado[p]) if (x.m < 0) x.m = 0; },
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
    const vezes = L.rev && L.id === 'Torre dos Ecos' ? 2 : 1;
    for (let v = 0; v < vezes; v++) for (const e of d.ef) if (e.q === 'R') {
      if (e.se === 'perde' && total(G, l, p) >= total(G, l, q)) continue;
      if (e.se === 'clima' && !G.clima) continue;
      if (e.se === 'ini' && !G.jogadas[q].some(x => x.l === l)) continue;
      if (e.se === 'tarde' && G.turno < 5 || e.se === 'so' && L.lado[p].length > 1) continue;
      FAZ[e.op](G, l, p, c, e.n);
    }
    if (d.magia) { const t = dono(G, L, p, 'magia'); if (t) da(G, p, pior(G, l, p, L.lado[p]), t.n); }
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
const PRECISA_ALVO = ['fereU', 'devolveU', 'moveU', 'mataU', 'copiaU', 'espinho'];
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
    return e.op === 'favoravel' && G.clima !== CLASSE[G.cl[p]].fav;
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
  for (const p of [0, 1]) for (const L of G.loc) for (const c of L.lado[p]) for (const e of CARTA[c.id].ef) if (e.q === 'F') da(G, p, c, e.n);
  for (const L of G.loc) if (L.rev) {
    const l = G.loc.indexOf(L);
    if (L.id === 'Floresta Ancestral') for (const p of [0, 1]) da(G, p, pior(G, l, p, L.lado[p]), 1);
    if (L.id === 'Vulcão Desperto' && G.turno === 5) for (const p of [0, 1]) { const x = pior(G, l, p, L.lado[p]); if (x) destroi(G, x); }
    for (const p of [0, 1]) {
      const t = dono(G, L, p); if (!t) continue; const M = L.lado[p], I = L.lado[1 - p];
      if (t.op === 'cresce') da(G, p, pior(G, l, p, M), t.n);
      if (t.op === 'forja' && G.turno % 2 === 0 || t.op === 'caca' && total(G, l, p) < total(G, l, 1 - p)) da(G, p, melhor(G, l, p, M), t.n);
      if (t.op === 'fereForte') tiraF(G, p, melhor(G, l, 1 - p, I), t.n);
      if (t.op === 'fereFraca') tiraF(G, p, pior(G, l, 1 - p, I), t.n);
      if (t.op === 'escudo') { const x = pior(G, l, p, M.filter(c => !c.esc && !tem(c, 'imune'))); if (x) x.esc = true; }
      if (t.op === 'mana') G.p[p].extra += t.n;
      if (t.op === 'larva' && G.turno === t.n) poe(G, l, p, nova(G, 'Larva'));
    }
  }
  for (const p of [0, 1]) {
    if (tr(G, p, 'Silvanos')) da(G, p, noJogo(G, p, null, -1), 1);
    if (CLASSE[G.cl[p]].chefe && (G.turno === 3 || G.turno === 5)) { tiraF(G, p, noJogo(G, 1 - p, null, 1), 2); da(G, p, noJogo(G, p, null, -1), 2); }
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
  for (const J of G.p) { J.mirou = J.forjou = J.insistiu = J.pactuou = false; J.en = T + MANA_EXTRA + J.extra; J.extra = 0; }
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
const iaDobra = G => !G.dobrou[1] && G.turno >= 3 && G.turno < TURNOS && chance(G, 1) > .8;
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
  salvo.G = null; return G.mudou = Math.abs(salvo.frag - tinha);
}
const inteiro = (n, a = 0, b = 1e9) => Number.isInteger(n) && n >= a && n <= b, temNo = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
function partidaValida(G, terminada) { // uma partida salva só volta se cada campo fizer sentido
  try {
    const bool = x => typeof x === 'boolean', lista = f => x => Array.isArray(x) && x.every(f), par = f => x => lista(f)(x) && x.length === 2, local = x => inteiro(x, 0, G.loc.length - 1), txt = x => typeof x === 'string' && !/[<>&]/.test(x);
    const carta = c => inteiro(c.uid, 1) && temNo(CARTA, c.id) && [c.b, c.m, c.c].every(n => inteiro(n, -999, 9999)) && bool(c.esc);
    return !!(G.v === 3 && (terminada ? inteiro(G.fim, 0, 2) && G.fase === 'fim' && G.pago === true && inteiro(G.mudou) : G.fim === null && !G.pago && ['acao', 'reacao'].includes(G.fase))
      && inteiro(G.turno, 1, G.loc.length > LOCAIS ? TURNOS + 1 : TURNOS) && inteiro(G.seed, 0, 4294967295) && inteiro(G.uid, 1) && par(k => temNo(CLASSE, k))(G.cl) && (G.clima === null || temNo(CLIMAS, G.clima)) && par(w => temNo(CLIMAS, w))(G.prev)
      && par(x => inteiro(x, 0, 1))(G.dobrou) && par(bool)(G.reagiu) && par(lista(x => local(x.l) && inteiro(x.uid, 1)))(G.revel) && par(lista(x => local(x.l)))(G.jogadas)
      && [LOCAIS, EXTRA].includes(G.loc.length) && G.loc.every(L => ehLocal(L.id) && bool(L.rev) && par(lista(c => carta(c) && !CARTA[c.id].magia))(L.lado) && L.lado.every(x => x.length <= VAGAS) && par(x => inteiro(x, 0, 9))(L.tranca) && par(bool)(L.usou) && (L.mag === undefined || par(x => inteiro(x, 0, 7))(L.mag)))
      && par(J => lista(id => temNo(CARTA, id))(J.deck) && lista(carta)(J.mao) && J.mao.length <= MAO_MAX && lista(x => temNo(CARTA, x.id) && inteiro(x.b, -999, 9999))(J.cem) && inteiro(J.en, 0, 99) && inteiro(J.extra, 0, 99) && inteiro(J.mortas))(G.p)
      && lista(h => inteiro(h.t, 0, TURNOS + 1) && [0, 1, null].includes(h.p) && txt(h.txt))(G.hist) && (G.nomeOp === undefined || txt(G.nomeOp)) && (G.saga === undefined || /^\d{1,10}-\d{1,2}$/.test(G.saga)));
  } catch { return false; }
}
// Até a versão 2.4 a jornada tinha 15 batalhas. Uma em andamento continua no ponto equivalente das 9 de agora; uma terminada continua terminada.
function sagaNova9(j, G) {
  if (!j || typeof j !== 'object' || j.v === 2 || !inteiro(j.i, 0, 15)) return j; const i = j.i === 15 ? BATALHAS : Math.round(j.i * (BATALHAS - 1) / 14);
  if (G && G.saga === `${j.sem}-${j.i}`) G.saga = `${j.sem}-${i}`; const { caiu, ...r } = j; return { ...r, i };
}
// Aceita qualquer coisa vinda do navegador e devolve um salvo utilizável. res = última partida terminada ainda na tela.
function limpaSalvo(x) {
  const o = x && typeof x === 'object' ? x : {}, S = { frag: inteiro(o.frag) ? o.frag : 0, vit: {}, cl: temNo(CLASSE, o.cl) ? o.cl : 'Dragões', op: PRONTOS.some(d => d.n === o.op) ? o.op : '', G: partidaValida(o.G) ? o.G : null, res: partidaValida(o.res, true) ? o.res : null, plano: [], pagas: [], sala: null, decks: {}, saga: null, coroas: {} };
  const j = sagaNova9(o.saga, S.G); if (j && typeof j === 'object' && temNo(CLASSE, j.cl) && inteiro(j.sem, 1, 4294967295) && inteiro(j.i, 0, BATALHAS) && inteiro(j.quedas)) S.saga = { v: 2, cl: j.cl, sem: j.sem, i: j.i, dk: ['p', 'a', 'm'].includes(j.dk) ? j.dk : 'p', ...(inteiro(j.t, 0, TENTATIVAS - 1) && j.quedas < CHANCES ? { quedas: j.quedas, t: j.t } : { quedas: j.i === BATALHAS ? j.quedas : 0, t: 0 }), ...(j.caiu && inteiro(j.caiu.de, 1, 4294967295) && inteiro(j.caiu.i, 0, BATALHAS - 1) && inteiro(j.caiu.m, 0, 1) ? { caiu: { de: j.caiu.de, i: j.caiu.i, m: j.caiu.m } } : {}) }; // jornada de versão antiga recebe todas as chances
  if (Array.isArray(o.pagas)) S.pagas = o.pagas.filter(x => x && /^[0-9a-f]{12}$/.test(x.id) && inteiro(x.v)).map(x => ({ id: x.id, v: x.v })).slice(-30);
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
