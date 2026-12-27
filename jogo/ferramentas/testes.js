// Testes de regras. Uso: node testes.js
const test = require('node:test'), A = require('node:assert/strict'), fs = require('fs'), R = require('./carrega.js');
const K = Object.keys(R.CLASSE), nomes = Object.keys(R.CARTA);
// Mesa controlada: locais neutros, sem clima, classes sem vantagem que atrapalhe as contas.
function mesa({ a = 'Humanos', b = 'Humanos', turno = 4, locais = ['Ruínas Silenciosas', 'Ruínas Silenciosas', 'Ruínas Silenciosas'] } = {}) {
  const G = R.novaPartida(a, b, 7); G.turno = turno; G.clima = null; G.prev = ['Névoa', 'Névoa'];
  G.loc = locais.map(id => ({ id, rev: true, lado: [[], []], tranca: [0, 0], usou: [false, false] }));
  for (const J of G.p) { J.mao = []; J.en = 20; } return G;
}
const mao = (G, p, id) => { const c = R.nova(G, id); G.p[p].mao.push(c); return c; };
const poe = (G, l, p, id, b) => { const c = R.nova(G, id, b); G.loc[l].lado[p].push(c); return c; };
const joga = (G, p, ...x) => { const pl = [[], []]; pl[p] = x.map(([id, l]) => ({ uid: mao(G, p, id).uid, l })); R.revelar(G, pl); };
const f = (G, l, p, c) => R.forca(G, l, p, c);
const VAZIA = 'Cavaleiro Errante', FRACA = 'Vendedor de Areia'; // criaturas sem efeito ao revelar

test('história: 3 reinos com 7 classes, sem repetir nem esquecer nenhuma', () => {
  const H = new Function(R.le('historia.js') + ';return HISTORIA')(); A.equal(H.reinos.length, 3); for (const r of H.reinos) { A.equal(Object.keys(r.classes).length, 7, r.n); A.ok(R.TERRENO[r.lugar]); }
  A.deepEqual(H.reinos.flatMap(r => Object.keys(r.classes)).sort(), [...K].sort());
});
test('terrenos: um por classe, no deck, com +1 para a classe e efeito só para quem tem carta dela', () => {
  A.equal(Object.keys(R.TERRENO).length, 21); for (const k of K) A.ok(R.CLASSE[k].deck[20] === R.TERRENOS[k][0] && R.TERRENO[R.CLASSE[k].deck[20]].cl === k, k);
  const cena = (cl, ini = 'Gigantes', turno = 4) => { const G = R.novaPartida(cl, ini, 5); G.turno = turno; G.clima = null; G.fase = 'reacao'; G.loc.forEach((L, i) => { L.id = i ? 'Ruínas Silenciosas' : R.TERRENOS[cl][0]; L.rev = true; L.lado = [[], []]; }); return G; };
  const poe = (G, p, id, b = 5, l = 0) => { const c = R.nova(G, id, b); G.loc[l].lado[p].push(c); return c; }, simples = (cl, min = 1, max = 9) => R.CLASSE[cl].deck.slice(0, 14).find(id => { const c = R.CARTA[id]; return !c.ef.length && c.cost >= min && c.cost <= max; }) || R.CLASSE[cl].deck.slice(0, 14).find(id => R.CARTA[id].cost >= min && R.CARTA[id].cost <= max);
  for (const cl of K) { // +1 a mais do que no local neutro, e nada para carta de outra classe
    const G = cena(cl), id = simples(cl, 1, 3), a = poe(G, 0, id), f0 = R.forca(G, 0, 0, a); G.loc[0].id = 'Ruínas Silenciosas'; A.equal(f0 - R.forca(G, 0, 0, a), 1, cl);
    const outra = K.find(k => k !== cl), H = cena(cl, outra), x = poe(H, 1, simples(outra, 1, 3)), g = R.forca(H, 0, 1, x), t = R.total(H, 0, 1); H.loc[0].id = 'Ruínas Silenciosas'; A.deepEqual([g, t], [R.forca(H, 0, 1, x), R.total(H, 0, 1)], cl);
  }
  const extra = (cl, prepara) => { const G = cena(cl); prepara(G); const v = R.total(G, 0, 0), n = G.loc[0].lado[0].filter(c => R.CARTA[c.id].cl === cl).length; G.loc[0].id = 'Ruínas Silenciosas'; return v - R.total(G, 0, 0) - n; };
  const um = (cl, a, b) => G => poe(G, 0, simples(cl, a, b)); const bota = (cl, n) => G => { for (let i = 0; i < n; i++) um(cl, 1, 3)(G); };
  A.equal(extra('Elementais', bota('Elementais', 1)), 0); A.equal(extra('Elementais', G => { bota('Elementais', 1)(G); G.mud = 3; }), 3); A.equal(extra('Elementais', G => { bota('Elementais', 1)(G); G.mud = 9; }), 4);
  A.equal(extra('Gigantes', um('Gigantes', 4)), 2); A.equal(extra('Gigantes', um('Gigantes', 1, 3)), 0);
  A.equal(extra('Humanos', bota('Humanos', 2)), 0); A.equal(extra('Humanos', bota('Humanos', 3)), 3);
  A.equal(extra('Gênios', G => { bota('Gênios', 1)(G); G.p[0].mao = G.p[0].mao.slice(0, 3); }), 0); A.equal(extra('Gênios', G => { bota('Gênios', 1)(G); while (G.p[0].mao.length < 4) G.p[0].mao.push(R.nova(G, VAZIA)); }), 2);
  A.equal(extra('Híbridos', G => { um('Híbridos', 1, 1)(G); um('Híbridos', 2, 2)(G); }), 4); A.equal(extra('Híbridos', bota('Híbridos', 1)), 0);
  const fim = (cl, op = {}) => { const G = cena(cl, op.ini, op.turno), a = poe(G, 0, simples(cl, 1, 3), op.a ?? 3), z = poe(G, 1, VAZIA, op.z ?? 5), y = poe(G, 1, VAZIA, 9), w = poe(G, 1, VAZIA, 30, 1); const r = { G, a, z, y, w }; r.G.cl[0] = 'Humanos'; R.fimTurno(G); return r; }; // cl trocada para isolar o efeito do terreno
  A.equal(fim('Silvanos').a.m, 1); A.ok(fim('Anjos').a.esc); A.equal(fim('Cronomantes').G.p[0].extra, 1); A.equal(fim('Cronomantes', { turno: 6 }).G.p[0].extra, 1, 'vale para o turno de desempate');
  { const o = (cl, prep, turno = 4) => { const G = cena(cl, 'Gigantes', turno), a = poe(G, 0, simples(cl, 1, 3), 3), z = poe(G, 1, VAZIA, 5, 1); G.cl[0] = 'Humanos'; prep(G, a, z); return { G, a, z }; };
    const ini = G => { const c = R.nova(G, VAZIA, 5); R.revela(G, 1, c, 0); return c; };
    let c; o('Elfos', G => { c = ini(G); }); A.equal(c.marca, true); R.FAZ.fere({ ...R.novaPartida('Humanos', 'Humanos', 1), loc: [{ id: 'x', rev: false, lado: [[], [c]] }], clima: null }, 0, 0, null, 1); A.equal(c.m, -2, 'marca tira 1 a mais');
    let r = o('Nagas', G => { c = ini(G); R.fimTurno(G); }); A.deepEqual([c.ven, c.m], [1, -1]);
    r = o('Alienígenas', G => { G.p[0].mao = []; ini(G); ini(G); }); A.deepEqual([...r.G.p[0].mao.map(x => x.id)], [VAZIA]);
    r = o('Tritões', G => R.mudaClima(G, 'Névoa')); A.equal(r.a.m, 1); r = o('Anões', (G, a) => R.FAZ.aqui(G, 0, 0, null, 1)); A.equal(r.a.m, 2);
    r = o('Krakens', G => R.fimTurno(G)); A.ok(r.G.loc[0].lado[1].includes(r.z)); A.equal(r.z.m, -2);
    r = o('Mortos-Vivos', G => { G.p[0].cem = [{ id: VAZIA, b: 4 }]; R.fimTurno(G); }, 5); A.equal(r.G.loc[0].lado[0].length, 2);
    r = o('Dragões', G => { G.p[0].en = 5; R.fimTurno(G); }); A.equal(r.a.m, 2); r = o('Animalescos', G => { ini(G); R.revela(G, 0, R.nova(G, VAZIA, 9), 0); G.revel[0].push({ l: 0, uid: 1 }); R.fimTurno(G); }); A.equal(r.G.loc[0].lado[0].find(x => x.b === 9).m, 2);
  }
  A.equal(fim('Insetoides', { turno: 3 }).G.loc[0].lado[0].filter(c => c.id === 'Larva').length, 1); A.equal(fim('Insetoides').G.loc[0].lado[0].length, 1); A.equal(fim('Insetoides', { turno: 5 }).G.loc[0].lado[0].length, 2);
  { const G = cena('Demônios'); G.cl[0] = 'Humanos'; const a = poe(G, 0, simples('Demônios', 1, 3), 2), b = poe(G, 0, VAZIA, 8); A.ok(R.destroi(G, a)); A.equal(b.m, 2); }
  { const G = cena('Autômatos'); G.cl[0] = 'Humanos'; poe(G, 0, simples('Autômatos', 1, 3)); const c = R.nova(G, VAZIA); R.revela(G, 0, c, 0); A.equal(c.m, 2); }
  { const G = cena('Fadas'); G.cl[0] = 'Humanos'; const a = poe(G, 0, simples('Fadas', 1, 3), 1), d = 'Correnteza Fria', H = structuredClone(G); H.loc[0].id = 'Ruínas Silenciosas'; for (const S of [G, H]) { S.p[0].mao = []; S.p[0].deck = [VAZIA, VAZIA]; R.revela(S, 0, R.nova(S, d), 0); } A.equal(G.p[0].mao.length - H.p[0].mao.length, 1); A.ok(a); }
});
test('terreno e campo de família valem para o deck inteiro de quem é da classe ou da família', () => {
  const G = mesa({ a: 'Elfos', b: 'Humanos', locais: ['Cidade de Prata', 'Floresta Ancestral', 'Ruínas Silenciosas'] }), v = l => [0, 1].map(p => { const c = poe(G, l, p, 'Filhote de Brasa', 5), a = f(G, l, p, c), id = G.loc[l].id; G.loc[l].id = 'Ruínas Silenciosas'; const n = a - f(G, l, p, c); G.loc[l].id = id; return n; });
  A.deepEqual(v(0), [1, 0]); A.deepEqual(v(1), [1, 0]);
});
test('símbolos: toda carta tem o seu, e cada deck pronto tem ataque, defesa e magia', () => {
  for (const c of Object.values(R.CARTA)) A.equal(c.sim !== undefined, !c.ficha && c.ty !== 'campo', c.n);
  for (const k of K) { A.equal(R.SIMB[k].length, 20, k); for (const D of [R.CLASSE[k].deck, R.CLASSE[k].alt]) for (const s of [0, 1, 2]) A.ok(D.filter(id => R.CARTA[id].sim === s).length >= 3, k + s); }
  for (const c of R.COMBOS) A.deepEqual([...c.classes].sort(), Object.keys(R.HISTORIA.reinos.find(r => r.n.includes(c.reino)).classes).sort());
});
test('combos de reino desligados: nenhuma soma', { skip: R.COMBOS_LIGADOS }, () => { const G = mesa(); for (const id of R.CLASSE.Humanos.deck.slice(0, 5)) poe(G, 0, 0, id); A.equal(R.combosDe(G.loc[0], 0).length, 0); });
test('combo de reino: dois símbolos do mesmo reino no local, mesmo de classes diferentes', { skip: !R.COMBOS_LIGADOS && 'combos de reino desligados por enquanto' }, () => {
  const carta = (rn, s, n = 0) => Object.values(R.CARTA).filter(c => !c.magia && c.rn === rn && c.sim === s && !c.ef.length)[n].n, dif = (G, l) => R.total(G, l, 0) - R.total(G, l, 1) - G.loc[l].lado[0].reduce((s, c) => s + f(G, l, 0, c), 0) + G.loc[l].lado[1].reduce((s, c) => s + f(G, l, 1, c), 0);
  R.COMBOS.forEach((c, rn) => {
    const G = mesa(); poe(G, 0, 0, carta(rn, c.s[0])); A.equal(dif(G, 0), 0); poe(G, 1, 0, carta(rn, c.s[1])); A.equal(dif(G, 0), 0, 'locais diferentes');
    poe(G, 0, 1, carta(rn, c.s[1])); A.equal(dif(G, 0), 0, 'lados diferentes'); poe(G, 0, 0, carta((rn + 1) % 3, c.s[1])); A.equal(R.combosDe(G.loc[0], 0).includes(rn), false, 'outro reino');
    const H = mesa(); poe(H, 0, 0, carta(rn, c.s[0])); poe(H, 0, 0, carta(rn, c.s[1])); A.deepEqual([...R.combosDe(H.loc[0], 0)], [rn]); A.equal(dif(H, 0), c.op === 'cada' ? Math.min(2, c.v) : c.v, c.n);
  });
  const G = mesa({ a: 'Dragões' }), g = Object.values(R.CARTA).find(c => c.cl === 'Nagas' && c.sim === 0 && !c.magia).n; poe(G, 0, 0, g); const t = mao(G, 0, 'Tesouro Escondido'); R.revelar(G, [[{ uid: t.uid, l: 0 }], []]); A.deepEqual([...R.combosDe(G.loc[0], 0)], [1]); A.ok(G.hist.some(h => /Pacto do Abismo/.test(h.txt)));
  const V = R.novaPartida('Elfos', 'Fadas', 3); A.ok(R.partidaValida(V)); V.loc[0].mag = [9, 0]; A.ok(!R.partidaValida(V)); delete V.loc[0].mag; A.ok(R.partidaValida(V), 'partida salva antes da 2.2');
});
test('21 classes com 21 cartas: 14 criaturas, 3 feitiços, 2 reações, 1 clima, 1 terreno', () => {
  A.equal(K.length, 21);
  for (const k of K) {
    const D = R.CLASSE[k].deck, n = t => D.filter(id => R.CARTA[id].ty === t).length; A.equal(new Set(D).size, 21, k);
    A.deepEqual([n('criatura') + n('lendária'), n('lendária'), n('feitiço'), n('reação'), n('clima'), n('campo')], [14, 1, 3, 2, 1, 1], k);
    for (const id of D) { const c = R.CARTA[id]; if (c.par) A.ok(D.includes(c.par) && !R.CARTA[c.par].magia, id); }
  }
  A.equal(nomes.filter(n => !R.CARTA[n].ficha).length, 434 + 168);
});
test('8 cartas extras por classe e um segundo deck válido de 21, com as 8 dentro', () => {
  for (const k of K) {
    const C = R.CLASSE[k], n = t => C.novas.filter(id => R.CARTA[id].ty === t).length; A.equal(C.todas.length, 29, k); A.equal(new Set(C.todas).size, 29, k);
    A.deepEqual([n('criatura'), n('feitiço'), n('reação')], [5, 2, 1], k); A.equal(R.erroDeck(k, '', C.alt), '', k);
    A.ok(C.novas.every(id => C.alt.includes(id)), k); A.ok(C.alt.includes(C.deck[13]), k); A.equal(C.alt.filter(id => !R.CARTA[id].magia).length, 14, k);
    for (const id of C.todas) { const q = R.CARTA[id].par; if (q) { A.ok(C.todas.includes(q), id); if (C.alt.includes(id)) A.ok(C.alt.includes(q), id); } }
    for (const id of C.novas.slice(0, 5)) { const f = R.fisicoDe(id); A.ok(f.alt > 0 && f.peso > 0, id); A.ok(R.porteDe(id), id); }
  }
});
test('efeitos novos: ao ser destruída compra, fere e cria; terreno da classe, fichas, turno 5 e carta sozinha', () => {
  const lado = (G, l, p) => G.loc[l].lado[p];
  let G = mesa({ a: 'Humanos' }), c = poe(G, 0, 0, 'Fogo-Fátuo'), n = G.p[0].mao.length; G.p[0].deck = [VAZIA, VAZIA]; R.destroi(G, c); A.equal(G.p[0].mao.length, n + 1);
  G = mesa({ a: 'Humanos' }); c = poe(G, 0, 0, 'Bode Expiatório'); const x = poe(G, 0, 1, VAZIA, 9); R.destroi(G, c); A.equal(x.m, -4);
  G = mesa({ a: 'Insetoides' }); for (let i = 0; i < R.VAGAS - 1; i++) poe(G, 0, 0, VAZIA); c = poe(G, 0, 0, 'Legião Acorrentada'); R.destroi(G, c); A.equal(lado(G, 0, 0).length, R.VAGAS);
  G = mesa({ a: 'Humanos' }); c = poe(G, 0, 0, 'Lince da Névoa', 1); let b = R.forca(G, 0, 0, c); G.loc[0].id = 'Cidade de Prata'; A.equal(R.forca(G, 0, 0, c), b + 3); G.loc[0].rev = false; A.equal(R.forca(G, 0, 0, c), b);
  G = mesa({ a: 'Humanos' }); c = poe(G, 0, 0, 'Lanceiros da Ponte'); b = R.forca(G, 0, 0, c); poe(G, 1, 0, 'Soldado'); poe(G, 2, 0, 'Soldado'); poe(G, 2, 1, 'Soldado'); A.equal(R.forca(G, 0, 0, c), b + 2);
  for (const [t, m] of [[4, 0], [5, 3], [6, 3]]) { G = mesa({ a: 'Humanos', turno: t }); c = R.nova(G, 'Guardião do Calendário'); R.revela(G, 0, c, 0); A.equal(c.m, m, 'turno ' + t); }
  G = mesa({ a: 'Humanos' }); c = R.nova(G, 'Ursoruja'); R.revela(G, 0, c, 0); A.equal(c.m, 2); c = R.nova(G, 'Ursoruja'); R.revela(G, 0, c, 0); A.equal(c.m, 0);
});
test('plano salvo guarda jogadas em todos os locais, inclusive o quarto', () => { const G = R.novaPartida('Humanos', 'Anões', 3), c = mao(G, 0, 'Recruta da Muralha'); A.equal(JSON.stringify(R.limpaSalvo({ G: JSON.parse(JSON.stringify(G)), plano: [{ uid: c.uid, l: 3 }] }).plano), JSON.stringify([{ uid: c.uid, l: 3 }])); });
test('vantagem: cada classe vence 10 e perde para 10, e vale +1 por local', () => {
  for (const a of K) { A.equal(K.filter(b => R.vence(a, b)).length, 10); for (const b of K) if (a !== b) A.notEqual(R.vence(a, b), R.vence(b, a)); }
  const G = mesa({ a: 'Elfos', b: 'Fadas' }); A.equal(R.total(G, 0, 0), 1); A.equal(R.total(G, 0, 1), 0);
});
test('todo efeito tem texto e código, sem termos antigos', () => {
  for (const id of nomes) { const c = R.CARTA[id]; A.doesNotMatch(c.txt, /undefined|NaN|energia|[Mm]agia|Contínuo/, id); for (const e of c.ef) if (e.q === 'R') A.equal(typeof R.FAZ[e.op], 'function', id + e.op); }
});
test('todos os efeitos rodam em mesa vazia e em mesa cheia sem quebrar', () => {
  for (const id of nomes) if (!R.CARTA[id].ficha) for (const cheia of [0, 1]) {
    const G = mesa({ a: R.CARTA[id].cl || 'Humanos' });
    if (cheia) for (let l = 0; l < 3; l++) { poe(G, l, 0, VAZIA); for (let i = 0; i < 3; i++) G.revel[1].push({ l, uid: poe(G, l, 1, VAZIA).uid }); mao(G, 0, VAZIA); mao(G, 1, VAZIA); }
    R.revela(G, 0, R.nova(G, id), 0); R.fimTurno(G);
    for (const L of G.loc) for (const p of [0, 1]) { A.ok(L.lado[p].length <= R.VAGAS, id); for (const c of L.lado[p]) A.ok(Number.isFinite(f(G, G.loc.indexOf(L), p, c)), id); }
  }
});
test('mana: turno mais 2, não acumula e limita as jogadas', () => {
  const G = R.novaPartida('Humanos', 'Anões', 3); A.equal(G.p[0].en, 3); A.equal(G.p[0].mao.length, 4);
  R.revelar(G, [[], []]); R.encerrar(G); A.equal(G.turno, 2); A.equal(G.p[0].en, 4); A.equal(G.p[0].mao.length, 6);
  G.p[0].en = 2; const c = mao(G, 0, VAZIA); A.match(R.impede(G, 0, c, 0), /mana/); R.revelar(G, [[{ uid: c.uid, l: 0 }], []]); A.equal(G.loc[0].lado[0].length, 0);
  const M = mesa(); M.p[0].en = 4; joga(M, 0, [VAZIA, 0]); A.equal(M.p[0].en, 1);
});
test('a mesma carta não pode ser jogada duas vezes no plano', () => {
  const G = mesa(), c = mao(G, 0, VAZIA); R.revelar(G, [[{ uid: c.uid, l: 0 }, { uid: c.uid, l: 1 }], []]); A.equal(G.loc[0].lado[0].length + G.loc[1].lado[0].length, 1);
});
test('Ao Revelar: acontece uma vez', () => { const G = mesa(); const e = poe(G, 0, 1, VAZIA, 5); joga(G, 0, ['Arqueiro da Torre', 0]); A.equal(f(G, 0, 1, e), 4); R.encerrar(G); A.equal(f(G, 0, 1, e), 4); });
test('Constante: vale só enquanto a carta está em jogo', () => {
  const G = mesa(), a = poe(G, 0, 0, VAZIA, 5), s = poe(G, 0, 0, 'Estandarte Real'); A.equal(f(G, 0, 0, a), 6); R.destroi(G, s); A.equal(f(G, 0, 0, a), 5);
});
test('Ímpeto: revela antes, mesmo de quem está ganhando', () => {
  const G = mesa({ a: 'Animalescos' }); poe(G, 2, 1, VAZIA, 50); const x = mao(G, 0, 'Caçador da Matilha'), y = mao(G, 1, FRACA), ord = [];
  A.ok(R.CARTA['Caçador da Matilha'].kw.includes('Ímpeto')); R.revelar(G, [[{ uid: x.uid, l: 0 }], [{ uid: y.uid, l: 0 }]], (_, i) => ord.push(i.id)); A.deepEqual(ord, ['Caçador da Matilha', FRACA]);
});
test('Escudo: ignora um efeito e quebra', () => {
  const G = mesa(), e = poe(G, 0, 1, 'Capitã da Guarda', 9); A.equal(e.esc, true);
  R.FAZ.fere(G, 0, 0, null, 2); A.equal(e.m, 0); A.equal(e.esc, false); R.FAZ.fere(G, 0, 0, null, 2); A.equal(e.m, -2);
  for (const op of ['abate', 'devolve', 'empurra', 'rouba']) { const H = mesa(), c = poe(H, 0, 1, 'Capitã da Guarda', 5); H.revel[1].push({ l: 0, uid: c.uid }); R.FAZ[op](H, 0, 0, null, 99); A.ok(H.loc[0].lado[1].includes(c), op); A.equal(c.esc, false, op); R.FAZ[op](H, 0, 0, null, 99); A.ok(!H.loc[0].lado[1].includes(c), op); }
});
test('Indestrutível: nada tira de jogo nem enfraquece', () => {
  for (const op of ['abate', 'devolve', 'empurra', 'rouba', 'fere', 'chuva', 'praga', 'fereU', 'espinho', 'moveU', 'devolveU', 'mataU']) {
    const G = mesa(), c = poe(G, 0, 1, 'Paladina da Alvorada'); G.revel[1].push({ l: 0, uid: c.uid }); R.FAZ[op](G, 0, 0, null, 99); A.ok(G.loc[0].lado[1].includes(c), op); A.equal(c.m, 0, op);
  }
});
test('reação: só na janela, onde o oponente revelou, 1 por turno e com mana', () => {
  const G = mesa({ a: 'Gigantes' }), r = mao(G, 0, 'Arremesso de Rocha'), r2 = mao(G, 0, 'Arremesso de Rocha');
  A.match(R.impede(G, 0, r, 0), /Reações/); R.revelar(G, [[{ uid: r.uid, l: 0 }], []]); A.equal(G.p[0].mao.length, 2); A.equal(R.reacoes(G, 0).length, 0);
  const H = mesa({ a: 'Gigantes' }), h = mao(H, 0, 'Arremesso de Rocha'), h2 = mao(H, 0, 'Arremesso de Rocha'); H.p[0].en = 3; joga(H, 1, [VAZIA, 1]);
  A.deepEqual(R.reacoes(H, 0).map(x => x.l), [1, 1]); A.equal(R.reagir(H, 0, { uid: h.uid, l: 0 }), false); A.equal(R.reagir(H, 0, { uid: h.uid, l: 1 }), true);
  A.equal(H.loc[1].lado[1][0].m, -3); A.equal(H.p[0].en, 1); A.equal(R.reagir(H, 0, { uid: h2.uid, l: 1 }), false);
  const P = mesa({ a: 'Gigantes' }); mao(P, 0, 'Arremesso de Rocha'); P.p[0].en = 1; joga(P, 1, [VAZIA, 1]); A.equal(R.reacoes(P, 0).length, 0);
});
test('reações: devolver, mover, destruir, copiar e Escudo', () => {
  const caso = (cl, id, ini = VAZIA) => { const G = mesa({ a: cl }), r = mao(G, 0, id); poe(G, 0, 0, VAZIA); joga(G, 1, [ini, 0]); A.ok(R.reagir(G, 0, { uid: r.uid, l: 0 }), id); return G; };
  let G = caso('Cronomantes', 'Rebobinar'); A.equal(G.loc[0].lado[1].length, 0); A.equal(G.p[1].mao[0].id, VAZIA);
  G = caso('Tritões', 'Correnteza Fria'); A.equal(G.loc[1].lado[1].length + G.loc[2].lado[1].length, 1);
  G = caso('Mortos-Vivos', 'Sussurro da Tumba', FRACA); A.equal(G.loc[0].lado[1].length, 0);
  G = caso('Híbridos', 'Laboratório Secreto'); A.ok(G.p[0].mao.some(c => c.id === VAZIA));
  G = caso('Krakens', 'Tinta Negra'); A.ok(G.loc[0].lado[0].every(c => c.esc));
});
test('etapas: turno revelado não pode ser refeito', () => {
  const G = mesa(); joga(G, 0, [VAZIA, 0]); const S = structuredClone(G); mao(S, 0, VAZIA); R.revelar(S, [[{ uid: S.p[0].mao[0].uid, l: 1 }], []]);
  A.equal(S.loc[1].lado[0].length, 0); A.equal(S.fase, 'reacao'); R.encerrar(S); A.equal(S.turno, 5); R.encerrar(S); A.equal(S.turno, 5);
});
test('feitiço nenhum exige outra carta: basta mana e local aberto', () => {
  for (const c of Object.values(R.CARTA)) if (c.ty === 'feitiço') { const G = mesa({ a: c.cl }); G.p[0].en = 9; const x = mao(G, 0, c.n); A.equal(R.impede(G, 0, x, 0), '', c.n); R.revelar(G, [[{ uid: x.uid, l: 0 }], []]); }
  A.ok(!Object.values(R.CARTA).some(c => c.ty === 'combo' || /combo/i.test(c.txt)));
  const G = mesa({ a: 'Elfos' }), c = mao(G, 0, 'Tiro Perfeito'), e = poe(G, 0, 1, VAZIA); G.p[0].en = 9; R.revelar(G, [[{ uid: c.uid, l: 0 }], []]); A.ok(!G.loc[0].lado[1].includes(e));
});
test('clima: favorável +1, hostil -1, e previsão nos turnos 3 e 5', () => {
  const G = mesa({ a: 'Elfos', b: 'Elfos' }), c = poe(G, 0, 0, 'Cavaleira do Cervo', 5); G.clima = 'Névoa'; A.equal(f(G, 0, 0, c), 6); G.clima = 'Calor Abrasador'; A.equal(f(G, 0, 0, c), 4);
  const H = R.novaPartida('Humanos', 'Anões', 11); for (const [t, w] of [[3, 0], [5, 1]]) { while (H.turno < t) { R.revelar(H, [[], []]); R.encerrar(H); } A.equal(H.clima, H.prev[w]); }
});
test('campo de família +1 e Fenômeno +3', () => {
  const G = mesa({ a: 'Elfos', b: 'Elfos', locais: ['Floresta Ancestral', 'Ruínas Silenciosas', 'Ruínas Silenciosas'] }), c = poe(G, 0, 0, 'Cavaleira do Cervo', 5); A.equal(f(G, 0, 0, c), 6); G.clima = 'Névoa'; A.equal(R.total(G, 0, 0), 5 + 1 + 1 + 3);
});
test('locais aparecem nos turnos 1 a 4', () => { const G = R.novaPartida('Humanos', 'Anões', 5); for (let t = 1; t <= 4; t++) { A.deepEqual([...G.loc.map(L => L.rev)], [true, t > 1, t > 2, t > 3]); R.revelar(G, [[], []]); R.encerrar(G); } });
test('fim no turno 6: locais, desempate por força total e empate', () => {
  const fim = (...x) => { const G = mesa({ turno: 6 }); for (const [l, p, b] of x) poe(G, l, p, VAZIA, b); joga(G, 0); R.encerrar(G); return G.fim; };
  A.equal(fim([0, 0, 1], [1, 0, 1], [2, 1, 50]), 0); A.equal(fim([0, 0, 3], [1, 1, 9]), 1); A.equal(fim([0, 0, 3], [1, 1, 3]), 2); A.equal(fim(), 2);
});
test('construtor: exatamente 21, sem repetir e só das duas classes', () => {
  for (const o of R.PRONTOS) A.equal(R.erroDeck(o.cl, o.al, o.deck), '', o.n);
  const D = [...R.CLASSE.Elfos.deck]; A.ok(R.erroDeck('Elfos', '', D.slice(1))); A.ok(R.erroDeck('Elfos', '', [...D, VAZIA])); A.ok(R.erroDeck('Elfos', '', [...D.slice(1), D[1]])); A.ok(R.erroDeck('Elfos', '', [...D.slice(1), VAZIA])); A.equal(R.erroDeck('Elfos', 'Humanos', [...D.slice(1), VAZIA]), '');
});
test('partida aleatória: dois decks válidos, nunca iguais, e todos podem sair', () => {
  const vi = [new Set, new Set]; A.equal(R.PRONTOS.length, 44);
  for (let i = 0; i < 4000; i++) { const [a, b] = R.sorteiaDois(); A.notEqual(a.n, b.n); vi[0].add(a.n); vi[1].add(b.n); } A.deepEqual(vi.map(s => s.size), [44, 44]);
  const [a, b] = R.sorteiaDois(), G = R.novaPartida(a.cl, b.cl, 9, a.deck, b.deck); A.deepEqual([...G.p[0].deck, ...G.p[0].mao.map(c => c.id)].sort(), [...a.deck].sort());
});
test('IA: joga e reage dentro das regras, sem ver a mão do oponente', () => {
  for (let i = 0; i < 25; i++) { const [a, b] = R.sorteiaDois(), G = R.novaPartida(a.cl, b.cl, i, a.deck, b.deck); while (G.fim === null) { R.turnoIA(G, 6); for (const J of G.p) A.ok(J.en >= 0 && J.mao.length <= R.MAO_MAX); } A.equal(G.turno, G.loc.length === 5 ? 7 : 6); }
});

/* ---------- traços, climas, locais ---------- */
const boba = (custo, fam) => nomes.find(n => { const c = R.CARTA[n]; return !c.ficha && !c.magia && c.cost === custo && !c.kw.length && (fam === undefined || R.CLASSE[c.cl].f === fam) && !c.ef.some(e => e.q !== 'R'); });
const vira = G => { G.fase = 'reacao'; R.encerrar(G); }, limpaDeck = G => { for (const J of G.p) J.deck = []; };
const TRACO = {
  Elfos() { const G = mesa({ a: 'Elfos' }), x = poe(G, 0, 1, VAZIA, 9), y = poe(G, 1, 1, VAZIA, 9); R.FAZ.fere(G, 0, 0, null, 1); A.equal(x.m, -2); R.FAZ.fere(G, 1, 0, null, 1); A.equal(y.m, -1); },
  Fadas() { const G = mesa({ a: 'Fadas' }), d = id => R.custo(G, 0, R.nova(G, id)) - R.CARTA[id].cost, D = R.CLASSE.Fadas.deck, de = t => D.find(n => R.CARTA[n].ty === t); A.equal(d(de('feitiço')), -1); A.equal(d(de('reação')), -1); A.equal(d(VAZIA), 0); },
  Silvanos() { const G = mesa({ a: 'Silvanos' }), x = poe(G, 0, 0, VAZIA, 2), y = poe(G, 1, 0, VAZIA, 5); R.fimTurno(G); A.deepEqual([x.m, y.m], [1, 0]); },
  Tritões() { const G = mesa({ a: 'Tritões' }), x = poe(G, 0, 0, VAZIA, 2), y = poe(G, 1, 0, VAZIA, 5); R.mudaClima(G, 'Névoa'); A.deepEqual([x.m, y.m], [2, 0]); R.mudaClima(G, 'Névoa'); A.equal(x.m, 2); },
  Krakens() { const G = mesa({ a: 'Krakens' }), g = R.nova(G, boba(5)), h = R.nova(G, boba(4)); A.equal(R.custo(G, 0, g), 4); A.equal(R.custo(G, 0, h), 4); A.equal(f(G, 0, 0, poe(G, 0, 0, g.id, 5)), 6); A.equal(f(G, 1, 0, poe(G, 1, 0, h.id, 5)), 5); },
  Nagas() { const G = mesa({ a: 'Nagas' }), x = poe(G, 0, 1, VAZIA, 9), y = poe(G, 1, 1, VAZIA, 5); R.fimTurno(G); A.deepEqual([x.m, y.m], [-1, 0]); },
  Alienígenas() {
    const G = mesa({ a: 'Alienígenas', turno: 3 }); limpaDeck(G); mao(G, 1, VAZIA).b = 1; const id = boba(5); mao(G, 1, id).b = 30; vira(G); A.equal(G.p[0].mao.length, 1); A.equal(G.p[0].mao[0].id, id); A.equal(G.p[0].mao[0].c, -1);
    // os dois compram antes da cópia: a carta comprada agora também conta
    const H = mesa({ a: 'Alienígenas', turno: 3 }); limpaDeck(H); H.p[1].deck = [id]; vira(H); A.equal(H.p[0].mao[0]?.id, id);
    const I = mesa({ a: 'Alienígenas', turno: 4 }); limpaDeck(I); mao(I, 1, id); vira(I); A.equal(I.p[0].mao.length, 0);
  },
  Autômatos() { const G = mesa({ a: 'Autômatos' }); joga(G, 0, [VAZIA, 0], [VAZIA, 0], [VAZIA, 1]); A.deepEqual([...G.loc[0].lado[0].map(c => c.m), G.loc[1].lado[0][0].m], [0, 1, 0]); },
  Cronomantes() { for (const [t, e] of [[1, 4], [2, 6], [4, 8]]) { const G = mesa({ a: 'Cronomantes', turno: t }); vira(G); A.equal(G.p[0].en, e); A.equal(G.p[1].en, t + 3); } },
  Humanos() { const G = mesa(); for (let i = 0; i < 4; i++) poe(G, 0, 0, VAZIA, 1); A.equal(R.total(G, 0, 0), 4); poe(G, 0, 0, VAZIA, 1); A.equal(R.total(G, 0, 0), 8); },
  Anões() { const G = mesa({ a: 'Anões' }), x = poe(G, 0, 0, VAZIA, 5); R.FAZ.aqui(G, 0, 0, null, 1); A.equal(x.m, 2); R.FAZ.aqui(G, 0, 0, null, 1); A.equal(x.m, 3); },
  Gigantes() { const G = mesa({ a: 'Gigantes' }); A.equal(f(G, 0, 0, poe(G, 0, 0, boba(4), 5)), 6); A.equal(f(G, 1, 0, poe(G, 1, 0, boba(3), 5)), 5); },
  Anjos() { const G = mesa({ a: 'Anjos' }), x = poe(G, 0, 0, VAZIA, 9), y = poe(G, 1, 0, VAZIA, 9); x.m = -3; y.m = -1; R.fimTurno(G); A.deepEqual([x.m, y.m], [0, -1]); },
  Demônios() { const G = mesa({ a: 'Demônios' }); G.p[0].deck = [VAZIA, VAZIA, VAZIA]; for (let i = 0; i < 2; i++) R.destroi(G, poe(G, 0, 0, VAZIA)); A.equal(G.p[0].mao.length, 1); },
  'Mortos-Vivos'() {
    const G = mesa({ a: 'Mortos-Vivos' }); R.destroi(G, poe(G, 0, 0, 'Ossinho')); A.equal(G.p[0].mao.length, 0); R.destroi(G, poe(G, 0, 0, VAZIA, 3)); A.deepEqual(G.p[0].mao.map(c => [c.id, c.b, c.c].join()).join(), `${VAZIA},5,-1`); R.destroi(G, poe(G, 0, 0, VAZIA)); A.equal(G.p[0].mao.length, 1); A.equal(G.p[0].cem.length, 1);
  },
  Dragões() { for (const [c, m] of [[4, -2], [2, 0]]) { const G = mesa({ a: 'Dragões' }), id = nomes.find(n => R.CARTA[n].cost === c && !R.CARTA[n].magia && !R.CARTA[n].ficha && !R.CARTA[n].ef.length), x = poe(G, 0, 1, VAZIA, 3), y = poe(G, 0, 1, VAZIA, 8); R.revela(G, 0, R.nova(G, id || boba(c)), 0); if (id) A.deepEqual([x.m, y.m], [m, 0], id); else A.equal(c, 0, 'sem carta simples de custo ' + c); } },
  Elementais() { const G = mesa({ a: 'Elementais' }); poe(G, 0, 0, VAZIA, 5); A.equal(R.total(G, 0, 0), 5); G.clima = 'Lua de Sangue'; A.equal(R.total(G, 0, 0), 6); A.equal(R.total(G, 1, 0), 0); },
  Gênios() { for (const [t, n] of [[1, 2], [2, 3], [3, 2], [5, 2]]) { const G = mesa({ a: 'Gênios', turno: t }); G.p[0].deck = [VAZIA, VAZIA, VAZIA]; vira(G); A.equal(G.p[0].mao.length, n, 'turno ' + (t + 1)); } },
  Animalescos() { const G = mesa({ a: 'Animalescos' }), x = poe(G, 0, 0, VAZIA, 5), y = poe(G, 0, 0, VAZIA, 2), z = poe(G, 1, 0, VAZIA, 5); poe(G, 0, 1, VAZIA, 20); R.fimTurno(G); A.deepEqual([x.m, y.m, z.m], [1, 0, 0]); },
  Híbridos() { const G = mesa({ a: 'Híbridos', b: 'Híbridos', locais: ['Fossa Abissal', 'Ruínas Silenciosas', 'Ruínas Silenciosas'] }); A.equal(f(G, 0, 0, poe(G, 0, 0, VAZIA, 5)), 6); G.clima = 'Tempestade'; A.equal(R.total(G, 0, 0), 9); },
  Insetoides() { const G = mesa({ a: 'Insetoides' }); R.destroi(G, poe(G, 0, 0, VAZIA)); const L = G.loc[0].lado[0]; A.equal(L.length, 1); A.equal(L[0].id, 'Larva'); A.equal(f(G, 0, 0, L[0]), L[0].b + 1); A.equal(f(G, 1, 0, poe(G, 1, 0, 'Soldado', 1)), 1, 'só Larva ganha +1'); },
};
A.deepEqual(Object.keys(TRACO).sort(), [...K].sort());
for (const k of K) test(`traço de ${k}: ${R.CLASSE[k].traco}`, TRACO[k]);

test('climas: Sol Pleno, Tempestade, Nevasca, Névoa, Lua, Calor e Meteoros', () => {
  const m = w => { const G = mesa({ a: 'Autômatos', b: 'Autômatos' }); G.clima = w; return G; };
  let G = m('Sol Pleno'), x = poe(G, 0, 0, VAZIA, 2), y = poe(G, 1, 0, VAZIA, 6), z = poe(G, 1, 1, VAZIA, 4); R.fimTurno(G); A.deepEqual([x.m, y.m, z.m], [1, 0, 1]);
  G = m('Tempestade'); x = poe(G, 0, 0, VAZIA, 2); y = poe(G, 1, 1, VAZIA, 6); R.fimTurno(G); A.deepEqual([x.m, y.m], [0, -1]);
  G = m('Nevasca'); G.cl = ['Anjos', 'Anjos']; A.equal(f(G, 0, 0, poe(G, 0, 0, boba(1), 5)), 4); A.equal(f(G, 0, 0, poe(G, 0, 0, boba(2), 5)), 5);
  G = m('Névoa'); x = poe(G, 0, 0, VAZIA); A.equal(R.destroi(G, x), false); A.ok(G.loc[0].lado[0].includes(x));
  G = m('Lua de Sangue'); x = poe(G, 0, 0, VAZIA, 9); y = poe(G, 1, 0, VAZIA, 2); z = poe(G, 1, 1, VAZIA, 9); R.destroi(G, y); A.deepEqual([x.m, z.m], [2, 0]);
  G = m('Calor Abrasador'); x = poe(G, 0, 1, VAZIA, 9); R.FAZ.fere(G, 0, 0, null, 2); A.equal(x.m, -3);
  G = m('Chuva de Meteoros'); x = poe(G, 0, 0, VAZIA, 9); R.fimTurno(G); A.equal(x.m, -2);
});
test('raio: no empate, sorteia entre as mais fortes', () => {
  const vi = new Set(); for (let i = 0; i < 40; i++) { const G = mesa({ a: 'Autômatos', b: 'Autômatos' }); G.seed = i * 99991; G.clima = 'Tempestade'; const x = [poe(G, 0, 0, VAZIA, 5), poe(G, 2, 1, VAZIA, 5)]; R.fimTurno(G); A.equal(x[0].m + x[1].m, -1); vi.add(x[0].m); } A.equal(vi.size, 2);
});
test('locais: Fossa, Cidadela, Savana, Pântano, Olho, Trono, Torre, Cratera, Catedral, Ponte, Floresta e Vulcão', () => {
  const m = (id, o = {}) => mesa({ a: 'Anjos', b: 'Anjos', locais: [id, 'Ruínas Silenciosas', 'Ruínas Silenciosas'], ...o }), fo = (G, id, b = 5) => f(G, 0, 0, poe(G, 0, 0, id, b));
  let G = m('Fossa Abissal'), v = n => boba(n, 4); A.equal(fo(G, v(5)), 7); A.equal(fo(G, v(4)), 5);
  G = m('Cidadela de Ferro'); A.equal(fo(G, v(2)), 6); A.equal(fo(G, v(4)), 5);
  G = m('Savana Selvagem'); const s = poe(G, 0, 0, v(3), 5); A.equal(f(G, 0, 0, s), 8); poe(G, 0, 0, v(3)); A.equal(f(G, 0, 0, s), 5);
  G = m('Pântano Esquecido'); A.equal(fo(G, v(3)), 4); A.equal(fo(G, 'Paladina da Alvorada'), 5);
  G = m('Olho do Furacão'); const o = poe(G, 0, 0, v(3), 5); G.clima = 'Sol Pleno'; A.equal(f(G, 0, 0, o), 7); G.clima = 'Lua de Sangue'; A.equal(f(G, 0, 0, o), 3);
  G = m('Trono Vazio'); poe(G, 0, 0, v(3), 5); A.equal(R.total(G, 0, 0), 8); poe(G, 0, 1, v(3), 5); A.equal(R.total(G, 0, 0), 5);
  G = m('Torre dos Ecos'); const e = poe(G, 0, 1, VAZIA, 9); joga(G, 0, ['Arqueiro da Torre', 0]); A.equal(e.m, 2 * -R.CARTA['Arqueiro da Torre'].ef[0].n);
  G = m('Cratera Estelar'); G.p[0].deck = [VAZIA, VAZIA, VAZIA]; joga(G, 0, [VAZIA, 0], [VAZIA, 0]); A.equal(G.p[0].mao.length, 1);
  G = m('Catedral do Crepúsculo'); const c = poe(G, 0, 0, VAZIA, 5), d = poe(G, 0, 1, VAZIA, 5); R.destroi(G, poe(G, 0, 0, VAZIA)); A.deepEqual([c.m, d.m], [2, 0]);
  G = m('Ponte Quebrada'); joga(G, 0, [VAZIA, 0], [VAZIA, 0], [VAZIA, 0]); A.equal(G.loc[0].lado[0].length, 2);
  G = m('Floresta Ancestral'); const a = poe(G, 0, 0, VAZIA, 2), b = poe(G, 0, 0, VAZIA, 5); R.fimTurno(G); A.deepEqual([a.m, b.m], [1, 0]);
  for (const t of [4, 5]) { G = m('Vulcão Desperto', { turno: t }); poe(G, 0, 0, VAZIA, 2); const g = poe(G, 0, 0, VAZIA, 5); R.fimTurno(G); A.equal(G.loc[0].lado[0].length, t === 5 ? 1 : 2); A.ok(G.loc[0].lado[0].includes(g)); }
});
test('locais novos: arena, espelho, mercado, biblioteca, portal, treino, silêncio, cova, balança e nascente', () => {
  const m = (id, o = {}) => mesa({ a: 'Anjos', b: 'Anjos', locais: [id, 'Ruínas Silenciosas', 'Ruínas Silenciosas'], ...o }), v = R.VAGAS;
  let G = m('Arena dos Campeões'); poe(G, 0, 0, VAZIA, 5); poe(G, 0, 0, VAZIA, 3); A.equal(R.total(G, 0, 0), 10);
  for (const t of [3, 4]) { G = m('Espelho d’Água', { turno: t }); const c = poe(G, 0, 0, VAZIA, 5); R.fimTurno(G); A.equal(G.loc[0].lado[1].includes(c), t === 4); }
  G = m('Mercado Flutuante'); joga(G, 0, [VAZIA, 0]); R.fimTurno(G); A.deepEqual([...G.p.map(J => J.extra)], [1, 0]);
  G = m('Biblioteca Submersa'); G.p[0].deck = [VAZIA, VAZIA]; R.revela(G, 0, R.nova(G, 'Canto da Seiva'), 1); A.equal(G.p[0].mao.length, 2); G.p[0].deck = [VAZIA, VAZIA, VAZIA]; R.revela(G, 0, R.nova(G, 'Tesouro Escondido'), 0); A.equal(G.p[0].mao.length, 3);
  G = m('Portal Instável'); joga(G, 0, [VAZIA, 0], [VAZIA, 0]); R.fimTurno(G); A.equal(G.loc[0].lado[0].length, 1);
  G = m('Campo de Treino'); const a = poe(G, 0, 0, VAZIA, 5), b = poe(G, 0, 0, VAZIA, 1); R.fimTurno(G); A.deepEqual([a.m, b.m], [1, 0]);
  G = m('Câmara do Silêncio'); const e = poe(G, 0, 1, VAZIA, 5); joga(G, 0, ['Arqueiro da Torre', 0]); A.equal(e.m, 0);
  G = m('Cova Coletiva'); G.p[0].deck = [VAZIA]; R.destroi(G, poe(G, 0, 0, VAZIA)); A.equal(G.p[0].mao.length, 1);
  G = m('Balança Antiga'); poe(G, 0, 0, VAZIA, 5); A.equal(R.total(G, 0, 1), 3); G = m('Nascente Eterna'); const n = poe(G, 0, 1, VAZIA, 5); R.FAZ.fere(G, 0, 0, null, 3); A.equal(n.m, 0); A.ok(v);
});
test('variedade: pouca carta sem poder e nenhum texto repetido demais', () => {
  const n = {}; for (const c of Object.values(R.CARTA)) if (c.cl && !c.ficha && c.ty !== 'campo') { const t = c.txt.replace(/\d+/g, 'N'); n[t] = (n[t] || 0) + 1; } const v = n['']; delete n['']; A.ok(v <= 21, v + ' sem poder'); A.ok(Math.max(...Object.values(n)) <= 8, 'texto repetido'); A.ok(Object.keys(n).length >= 380, Object.keys(n).length + ' textos');
});
test('mecânicas de classe: veneno, sapo, troca, luta, repetição, evolução e gatilhos', () => {
  let G = mesa(), x = poe(G, 0, 1, VAZIA, 9), c = poe(G, 0, 0, VAZIA, 4); R.FAZ.ven(G, 0, 0, c, 9); A.equal(x.ven, 3); R.fimTurno(G); A.equal(x.m, -3); R.FAZ.limpa(G, 0, 1); A.equal(x.ven, undefined);
  R.FAZ.troca(G, 0, 0, c); A.deepEqual([f(G, 0, 0, c), f(G, 0, 1, x)], [9, 4]); G = mesa(); x = poe(G, 0, 1, 'Paladina da Alvorada', 9); c = poe(G, 0, 1, 'Estandarte Real', 3); R.FAZ.sapo(G, 0, 0, null, 3); A.equal(x.b, 9); A.ok(c.mudo); A.equal(f(G, 0, 1, x), 9);
  for (const [a, b, r] of [[5, 3, [1, 0]], [3, 5, [0, 1]], [4, 4, [0, 0]]]) { G = mesa({ a: 'Elfos', b: 'Fadas' }); c = poe(G, 0, 0, VAZIA, a); poe(G, 0, 1, VAZIA, b); R.FAZ.luta(G, 0, 0, c); A.deepEqual(G.loc[0].lado.map(L => L.length), r); }
  G = mesa(); x = poe(G, 0, 1, VAZIA, 9); poe(G, 0, 0, 'Arqueiro da Torre'); R.revela(G, 0, R.nova(G, 'Eco do Futuro'), 0); A.equal(x.m, -1);
  G = mesa(); poe(G, 0, 0, VAZIA, 1); R.FAZ.evolui(G, 0, 0, null); A.equal(R.CARTA[G.loc[0].lado[0][0].id].cost, R.CARTA[VAZIA].cost + 1);
  G = mesa(); c = poe(G, 0, 0, 'Aranha de Engrenagens'); joga(G, 0, [VAZIA, 0], [VAZIA, 1]); A.equal(c.m, 1); G = mesa(); c = poe(G, 0, 0, 'Cavalo-Marinho'); R.mudaClima(G, 'Névoa'); A.equal(c.m, 1);
  G = mesa(); c = R.nova(G, 'Duelista do Amanhã'); R.revela(G, 0, c, 0); vira(G); A.equal(c.m, 0); vira(G); A.equal(c.m, 3); vira(G); A.equal(c.m, 3);
  G = mesa(); c = mao(G, 0, 'Larva Estelar'); const b0 = c.b; vira(G); A.equal(c.b, b0 + 1); G = mesa(); G.p[0].en = 3; c = R.nova(G, 'Salamandra'); R.revela(G, 0, c, 0); A.deepEqual([c.m, G.p[0].en], [3, 0]);
});
test('Abrigo de Pedra: protege de destruição e de todo efeito de clima', () => {
  const m = w => { const G = mesa({ a: 'Anjos', b: 'Anjos', locais: ['Abrigo de Pedra', 'Ruínas Silenciosas', 'Ruínas Silenciosas'] }); G.clima = w; return G; };
  let G = m(null), x = poe(G, 0, 0, VAZIA); A.equal(R.destroi(G, x), false);
  for (const w of ['Tempestade', 'Chuva de Meteoros', 'Sol Pleno']) { G = m(w); x = poe(G, 0, 0, VAZIA, w === 'Sol Pleno' ? 1 : 30); const y = poe(G, 1, 0, VAZIA, 5); R.fimTurno(G); A.equal(x.m, 0, w); A.notEqual(y.m, 0, w); A.equal(f(G, 0, 0, x), x.b, w); }
  G = m('Calor Abrasador'); x = poe(G, 0, 1, VAZIA, 9); R.FAZ.fere(G, 0, 0, null, 2); A.equal(x.m, -2);
  G = m('Lua de Sangue'); x = poe(G, 0, 0, VAZIA, 30); R.destroi(G, poe(G, 1, 0, VAZIA)); A.equal(x.m, 0);
});
test('local oculto não age, e a Ponte não expulsa quem já estava', () => {
  for (const id of ['Ponte Quebrada', 'Olho do Furacão', 'Abrigo de Pedra', 'Savana Selvagem', 'Trono Vazio', 'Pântano Esquecido']) {
    const G = mesa({ a: 'Anjos', b: 'Anjos', locais: [id, 'Ruínas Silenciosas', 'Ruínas Silenciosas'] }); G.loc[0].rev = false; G.clima = 'Sol Pleno'; const x = poe(G, 0, 0, VAZIA, 5); A.equal(R.total(G, 0, 0), 6, id); A.equal(R.destroi(G, x), true, id);
  }
  const G = mesa({ locais: ['Ponte Quebrada', 'Ruínas Silenciosas', 'Ruínas Silenciosas'] }); G.loc[0].rev = false; joga(G, 0, [VAZIA, 0], [VAZIA, 0], [VAZIA, 0]); A.equal(G.loc[0].lado[0].length, 3);
  G.loc[0].rev = true; R.encerrar(G); A.equal(G.loc[0].lado[0].length, 3); G.p[0].en = 20; A.match(R.impede(G, 0, mao(G, 0, VAZIA), 0), /Não cabe/);
});
test('família: vale a da carta, inclusive da aliada; Fenômeno pede uma carta da família ali', () => {
  const G = mesa({ a: 'Humanos', b: 'Elfos', locais: ['Floresta Ancestral', 'Ruínas Silenciosas', 'Ruínas Silenciosas'] }); G.clima = 'Névoa';
  const h = poe(G, 0, 0, VAZIA, 5); A.equal(f(G, 0, 0, h), 5); const t0 = R.total(G, 0, 0); const e = poe(G, 0, 0, 'Cavaleira do Cervo', 5); A.equal(f(G, 0, 0, e), 6); A.equal(R.total(G, 0, 0), t0 + 6 + 3 + (R.COMBOS_LIGADOS ? R.COMBOS[0].v : 0)); // Fenômeno e combo da Aurora
});
test('sem vaga ao revelar: volta para a mão, ou cemitério com a mão cheia, com aviso', () => {
  for (const cheia of [0, 1]) { const G = mesa(), c = R.nova(G, VAZIA); for (let i = 0; i < R.VAGAS; i++) poe(G, 0, 0, VAZIA); if (cheia) while (G.p[0].mao.length < R.MAO_MAX) mao(G, 0, VAZIA); R.revela(G, 0, c, 0); A.equal(G.p[0].mao.includes(c), !cheia); A.equal(G.p[0].cem.length, cheia); A.match(G.hist.at(-1).txt, /Sem vaga/); A.equal(G.revel[0].length, 0); }
});
test('campo: não repete local em jogo', () => {
  const G = mesa({ a: 'Elfos', locais: ['Floresta Ancestral', 'Ruínas Silenciosas', 'Fossa Abissal'] }), c = mao(G, 0, 'Floresta Ancestral'); A.match(R.impede(G, 0, c, 1), /já está em jogo/);
  G.loc[0].rev = false; A.equal(R.impede(G, 0, c, 1), ''); R.revela(G, 0, c, 1); A.equal(new Set(G.loc.map(L => L.id)).size, 3); A.equal(G.loc[1].id, 'Floresta Ancestral');
});
test('Indestrutível: mantém o bônus do clima e ignora a perda', () => { const G = mesa({ a: 'Anjos', b: 'Anjos' }), c = poe(G, 0, 0, 'Paladina da Alvorada', 5); G.clima = 'Sol Pleno'; A.equal(f(G, 0, 0, c), 6); G.clima = 'Lua de Sangue'; A.equal(f(G, 0, 0, c), 5); });
test('reação: 1 por turno mesmo com mana de sobra', () => { const G = mesa({ a: 'Gigantes' }), r = [0, 1].map(() => mao(G, 0, 'Arremesso de Rocha')); joga(G, 1, [VAZIA, 1]); A.ok(R.reagir(G, 0, { uid: r[0].uid, l: 1 })); A.ok(G.p[0].en >= 10); A.equal(R.reacoes(G, 0).length, 0); A.equal(R.reagir(G, 0, { uid: r[1].uid, l: 1 }), false); });
test('toda reação oferecida muda a mesa, a mana, a mão ou o clima', () => {
  let n = 0; for (const id of nomes.filter(x => R.CARTA[x].ty === 'reação')) for (const v of [0, 1, 2]) for (const turno of [4, 6]) {
    const G = mesa({ a: R.CARTA[id].cl, turno }); mao(G, 0, id); if (v) poe(G, 0, 0, VAZIA); if (v === 2) G.loc[0].lado[0][0].esc = true; joga(G, 1, [FRACA, 0]); const r = R.reacoes(G, 0)[0]; if (!r) continue; n++;
    const foto = H => JSON.stringify([H.clima, H.loc, H.p.map(J => [J.mao.filter(c => c.id !== id), J.deck.length, J.extra]), [0, 1, 2].map(l => [R.total(H, l, 0), R.total(H, l, 1)])]), a = foto(G); R.reagir(G, 0, r); A.notEqual(foto(G), a, id);
  } A.ok(n > 60);
  const G = mesa({ a: 'Krakens' }); mao(G, 0, 'Tinta Negra'); poe(G, 0, 0, VAZIA).esc = true; joga(G, 1, [VAZIA, 0]); const so = R.CARTA['Tinta Negra'].ef.every(e => e.op === 'escudos'); if (so) A.equal(R.reacoes(G, 0).length, 0);
});
test('IA: decide igual com outra mão, outro baralho e outra semente do oponente', () => {
  let reag = 0; for (let i = 0; i < 12; i++) {
    const G = R.novaPartida(K[i], K[20 - i], i + 40); while (G.turno < 4) R.turnoIA(G, 4);
    const outra = H => { const S = structuredClone(H); S.p[0].mao = S.p[0].mao.map(() => R.nova({ uid: 900 }, 'Paladina da Alvorada', 40)); S.p[0].deck = S.p[0].deck.map(() => VAZIA); S.seed = 123456; return S; };
    const p = R.planoIA(G, 1, 10); A.deepEqual(JSON.stringify(R.planoIA(outra(G), 1, 10)), JSON.stringify(p)); R.revelar(G, [R.planoIA(G, 0, 10), []]); const r = R.reacaoIA(G, 1); if (r) reag++; A.equal(JSON.stringify(R.reacaoIA(outra(G), 1)), JSON.stringify(r));
  } A.ok(reag > 0);
  const G = R.novaPartida('Elfos', 'Nagas', 5), S = R.vista(G, 1, 1); A.equal(S.p[0].mao.length, G.p[0].mao.length); A.ok(S.p[0].mao.every(c => c.id === 'Broto')); A.equal(S.p[0].deck.length, 0);
});

/* ---------- aposta, fuga e progresso salvo ---------- */
test('aposta: dobra por jogador e no turno final; empate não muda nada', () => {
  const G = mesa({ turno: 4 }); A.equal(R.valor(G), 1); G.dobrou = [1, 0]; A.equal(R.valor(G), 2); G.dobrou = [1, 1]; A.equal(R.valor(G), 4); G.turno = 6; A.equal(R.valor(G), 8);
  for (const [fim, frag, vit] of [[0, 18, 1], [1, 2, undefined], [2, 10, undefined]]) { const H = structuredClone(G), s = { frag: 10, vit: {}, G: 1 }; H.fim = fim; R.acerta(s, H); A.equal(s.frag, frag); A.equal(s.vit.Humanos, vit); A.equal(s.G, null); A.equal(H.mudou, Math.abs(frag - 10)); R.acerta(s, H); A.equal(s.frag, frag, 'não credita duas vezes'); }
});
test('fuga: cobra uma vez, encerra a partida e não passa de zero', () => {
  const G = mesa({ turno: 4 }), s = { frag: 5, vit: {}, G: 1 }; G.dobrou = [1, 0]; R.acerta(s, G, true); A.equal(s.frag, 3); A.equal(G.fim, 1); A.equal(G.fase, 'fim'); R.acerta(s, G, true); A.equal(s.frag, 3);
  const c = mao(G, 0, VAZIA); R.revelar(G, [[{ uid: c.uid, l: 0 }], []]); A.equal(G.loc[0].lado[0].length, 0);
  const H = mesa(), z = { frag: 0, vit: {} }; R.acerta(z, H, true); A.equal(z.frag, 0); A.equal(H.mudou, 0);
});
test('IA dobra só quando está na frente, dos turnos 3 a 5, e uma vez', () => {
  const G = mesa({ turno: 4 }); A.equal(R.iaDobra(G), false); for (const l of [0, 1, 2]) poe(G, l, 1, VAZIA, 40); A.equal(R.iaDobra(G), true); for (const t of [2, 6]) A.equal(R.iaDobra({ ...G, turno: t }), false); G.dobrou[1] = 1; A.equal(R.iaDobra(G), false);
});
test('progresso salvo: aproveita o que é válido e descarta o que está corrompido', () => {
  const base = R.limpaSalvo(null); A.equal(base.cl, 'Dragões'); A.equal(base.frag, 0); A.equal(base.G, null);
  for (const x of [undefined, 3, 'x', [], { frag: 'a', vit: 5, decks: [], G: {} }, { frag: -2, cl: '__proto__', op: 7, G: { v: 3 }, decks: { Elfos: null } }]) A.equal(JSON.stringify(R.limpaSalvo(x)), JSON.stringify(base));
  const D = R.CLASSE.Elfos.deck, S = R.limpaSalvo({ frag: 7, cl: 'Elfos', vit: { Elfos: 2, X: 9 }, decks: { Elfos: { al: 'Nada', ids: [D[0], D[0], 5, 'x', VAZIA] } } });
  A.equal(S.frag, 7); A.equal(JSON.stringify(S.vit), '{"Elfos":2}'); A.equal(JSON.stringify(S.decks), JSON.stringify({ Elfos: { al: '', ids: [D[0]] } }));
  const G = R.novaPartida('Elfos', 'Nagas', 5); while (G.turno < 4) R.turnoIA(G, 4); A.ok(R.partidaValida(JSON.parse(JSON.stringify(G))));
  const quebra = { fase: 'x', turno: 9, clima: 'Chuva', cl: ['Elfos'], loc: [], p: [null, null], hist: null, dobrou: [5, 0], revel: 1, seed: 'a', uid: null, reagiu: 0, jogadas: {}, prev: [], v: 2, fim: 0 }; for (const k in quebra) A.equal(R.partidaValida({ ...structuredClone(G), [k]: quebra[k] }), false, k);
  for (const estraga of [H => { H.p[0].mao[0].id = 'Nada'; }, H => { H.p[1].deck.push('Nada'); }, H => { H.loc[0].id = 'Nada'; }, H => { H.hist[0].txt = '<img>'; }, H => { H.p[0].mao[0].b = null; }]) { const H = structuredClone(G); estraga(H); A.equal(R.partidaValida(H), false); }
});
test('cartas posicionadas: o plano salvo volta, e o que não vale mais é descartado', () => {
  const G = R.novaPartida('Humanos', 'Nagas', 5), c = mao(G, 0, boba(1)); const S = R.limpaSalvo({ G, plano: [{ uid: c.uid, l: 1 }, { uid: c.uid, l: 0 }, { uid: 999, l: 0 }, null, { uid: c.uid, l: 7 }] }); A.equal(JSON.stringify(S.plano), JSON.stringify([{ uid: c.uid, l: 1 }]));
});
test('textos: plural das 21 fichas, "Falta 1" e "outra carta"', () => {
  A.equal(R.plural('Filhote de Víbora'), 'Filhotes de Víbora'); A.equal(R.plural('Pena de Luz'), 'Penas de Luz'); A.equal(R.plural('Larva'), 'Larvas'); A.equal(K.map(k => R.CLASSE[k].ficha).filter(x => /s$/.test(x.split(' ')[0])).length, 0);
  const D = R.CLASSE.Elfos.deck; A.match(R.erroDeck('Elfos', '', D.slice(1)), /^Falta 1/); A.match(R.erroDeck('Elfos', '', D.slice(2)), /^Faltam 2/);
  for (const id of nomes) if (!R.CARTA[id].magia && R.CARTA[id].ef.some(e => e.q === 'R' && ['fraca', 'forte'].includes(e.op))) A.match(R.CARTA[id].txt, /ua outra carta mais/, id);
});

/* ---------- dois jogadores ---------- */
// Dois robôs jogam só com o que o anfitrião manda a cada um.
function salaDeTeste(decks = [{ t: 'deck', aleatorio: true }, { t: 'deck', aleatorio: true }]) {
  const cx = [[], []], brutas = [[], []], S = { cx, brutas, A: null, manda: (p, m) => S.A.recebe(p, JSON.stringify(m)) }, rec = p => t => { brutas[p].push(t); const m = R.Rede.leEstado(t); A.ok(m, 'estado ilegível: ' + t.slice(0, 200)); cx[p].push(m); };
  S.A = R.Rede.Anfitriao({ paraMim: rec(0), paraOutro: rec(1) }); S.manda(0, decks[0]); S.A.ligou(); S.manda(1, decks[1]); return S;
}
const ult = (S, p) => S.cx[p].filter(m => m.t === 'estado').at(-1);
function passoRobo(S, p) { const m = ult(S, p); if (m.feito || m.pede === 'espera' || m.pede === 'fim') return; S.manda(p, m.pede === 'acao' ? { t: 'plano', passo: m.passo, plano: R.planoIA(m.G, 0, 4) } : { t: 'reacao', passo: m.passo, r: R.reacoes(m.G, 0)[0] || null }); }
const ateOFim = S => { for (let i = 0; i < 60 && ult(S, 0).pede !== 'fim'; i++) { passoRobo(S, 0); passoRobo(S, 1); } A.equal(ult(S, 0).pede, 'fim'); A.equal(ult(S, 1).pede, 'fim'); };
test('rede: partidas inteiras, com placar igual e espelhado dos dois lados', () => {
  let reag = 0; for (let i = 0; i < 12; i++) {
    const S = salaDeTeste(); ateOFim(S); const G = S.A.partida(), a = ult(S, 0).G, b = ult(S, 1).G; A.equal(G.turno, G.loc.length === 5 ? 7 : 6); A.equal(a.fim, G.fim); A.equal(b.fim, G.fim === 2 ? 2 : 1 - G.fim);
    for (let l = 0; l < 3; l++) { A.equal(R.total(a, l, 0), R.total(G, l, 0)); A.equal(R.total(b, l, 0), R.total(G, l, 1)); A.equal(R.total(b, l, 1), R.total(G, l, 0)); } A.equal(R.valor(b), R.valor(G)); reag += G.hist.filter(h => /reage/.test(h.txt)).length;
  } A.ok(reag > 0);
});
test('rede: a visão não muda quando só muda o que está escondido', () => {
  for (let i = 0; i < 15; i++) {
    const G = R.novaPartida(K[i], K[20 - i], i + 9); G.id = 'a'.repeat(12); const pl = 1 + i % 5; while (G.turno < pl) R.turnoIA(G, 3); if (i % 2) R.revelar(G, [R.planoIA(G, 0, 3), R.planoIA(G, 1, 3)]);
    for (const p of [0, 1]) {
      const H = structuredClone(G), q = 1 - p; H.seed = 99; H.uid += 5; H.p[q].mao = H.p[q].mao.map((c, j) => ({ ...c, uid: 8000 + j, id: 'Paladina da Alvorada', b: 77, c: -3 })); H.p[q].en += 7; H.p[q].extra += 2; for (const x of [0, 1]) H.p[x].deck = H.p[x].deck.map(() => VAZIA);
      H.jogadas = [[{ l: 1 }], [{ l: 2 }]]; H.reagiu[q] = !H.reagiu[q]; for (const L of H.loc) { if (!L.rev) L.id = 'Vulcão Desperto'; for (const c of L.lado[q]) c.c += 1; } if (H.turno < 3) H.prev[1] = 'Névoa';
      A.equal(JSON.stringify(R.Rede.visao(H, p)), JSON.stringify(R.Rede.visao(G, p)));
      const V = R.Rede.visao(G, p); A.equal(typeof V.p[1].mao, 'number'); A.equal(typeof V.p[0].deck, 'number'); A.equal(typeof V.p[1].deck, 'number'); A.ok(!/seed|jogadas/.test(JSON.stringify(V)));
    }
  }
});
test('rede: ninguém descobre a escolha do outro antes da hora', () => {
  const S = salaDeTeste(), n = S.cx[1].length, m = ult(S, 0); S.manda(0, { t: 'plano', passo: m.passo, plano: R.planoIA(m.G, 0, 4) }); const v = S.cx[1].slice(n); A.equal(v.length, 1); A.equal(v[0].opFeito, true); A.equal(v[0].q.length, 0); A.equal(JSON.stringify(v[0].G), JSON.stringify(S.cx[1][n - 1].G));
  // as duas janelas de reação abertas ao mesmo tempo
  const T = salaDeTeste(), G = T.A.partida(), c = [0, 1].map(p => { G.p[p].en = 9; G.p[p].mao = []; const r = mao(G, p, 'Arremesso de Rocha'); return { r, v: mao(G, p, VAZIA) }; });
  for (const p of [0, 1]) T.manda(p, { t: 'plano', passo: ult(T, p).passo, plano: [{ uid: c[p].v.uid, l: 0 }] });
  A.deepEqual([ult(T, 0).pede, ult(T, 1).pede], ['reacao', 'reacao']); const k = T.brutas[1].length, foto = JSON.stringify(G.loc); T.manda(0, { t: 'reacao', passo: ult(T, 0).passo, r: { uid: c[0].r.uid, l: 0 } });
  A.equal(T.brutas[1].length, k, 'o convidado não recebe nada enquanto não decide'); A.equal(JSON.stringify(G.loc), foto, 'a reação espera a decisão do outro'); A.equal(ult(T, 0).pede, 'espera');
  T.manda(1, { t: 'reacao', passo: ult(T, 1).passo, r: { uid: c[1].r.uid, l: 0 } }); A.equal(G.turno, 2); A.equal(G.hist.filter(h => /reage/.test(h.txt)).length, 2);
});
test('rede: deck do convidado é conferido pelo anfitrião', () => {
  const D = R.CLASSE.Elfos.deck, ruim = d => { const S = salaDeTeste([{ t: 'deck', aleatorio: true }, { t: 'deck', ...d }]); A.equal(S.A.partida(), null, JSON.stringify(d).slice(0, 80)); A.equal(S.cx[1].at(-1).erro, true); };
  for (const d of [{ cl: 'Elfos', al: '', ids: D.slice(1) }, { cl: 'Elfos', al: '', ids: [...D.slice(1), D[1]] }, { cl: 'Elfos', al: '', ids: [...D.slice(1), VAZIA] }, { cl: 'Elfos', al: '', ids: [...D.slice(1), 'Broto'] }, { cl: '__proto__', al: '', ids: D }, { cl: 'Elfos', al: 'Elfos', ids: D }, { cl: 'Elfos', al: 7, ids: D }, {}]) ruim(d);
  const S = salaDeTeste([{ t: 'deck', aleatorio: true }, { t: 'deck', cl: 'Elfos', al: 'Humanos', ids: [...D.slice(1), VAZIA] }]); A.equal(S.A.partida().cl[1], 'Elfos'); A.notEqual(S.A.partida().cl[0], undefined);
});
test('rede: pedidos malformados, ilegais ou atrasados não mudam a partida', () => {
  const S = salaDeTeste(), G = S.A.partida(), foto = () => JSON.stringify(G), a = foto(), passo = ult(S, 1).passo, uidDele = G.p[0].mao[0].uid;
  for (const t of ['', '{', '[]', 'null', '5', '"x"', '{"t":"xx"}', '{"t":"plano"}', '{"t":"plano","passo":1,"plano":[{"uid":1,"l":9}]}', '{"t":"plano","passo":1,"plano":[{"uid":"1","l":0}]}', '{"t":"plano","passo":1,"plano":' + JSON.stringify(Array(50).fill({ uid: 1, l: 0 })) + '}', '{"t":"reacao","passo":1,"r":{}}', 'x'.repeat(9000), '{"t":"deck","ids":' + '['.repeat(500) + ']'.repeat(500) + '}']) { S.A.recebe(1, t); A.equal(foto(), a, t.slice(0, 60)); }
  S.manda(1, { t: 'plano', passo: passo + 1, plano: [] }); S.manda(1, { t: 'reacao', passo, r: null }); S.manda(1, { t: 'anula' }); A.equal(foto(), a); A.equal(ult(S, 1).feito, false);
  S.manda(1, { t: 'plano', passo, plano: [{ uid: uidDele, l: 0 }] }); A.equal(foto(), a); S.manda(0, { t: 'plano', passo, plano: [] }); A.equal(G.turno, 2); A.ok(G.loc.every(L => !L.lado[1].length), 'carta da mão do outro não entra');
  const antes = foto(); S.manda(1, { t: 'plano', passo, plano: [] }); A.equal(foto(), antes, 'repetido');
});
test('rede: dobrar, fugir, revanche, anular e reconectar', () => {
  const S = salaDeTeste(); S.manda(1, { t: 'dobra' }); S.manda(1, { t: 'dobra' }); A.deepEqual([...S.A.partida().dobrou], [0, 1]); A.deepEqual([...ult(S, 1).G.dobrou], [1, 0]); A.equal(ult(S, 0).novo, 'opDobrou'); S.manda(1, { t: 'foge' });
  const a = ult(S, 0).G, b = ult(S, 1).G; A.deepEqual([a.fim, b.fim, a.opFugiu, b.fugiu], [0, 1, true, true]);
  const s = [{ frag: 5, vit: {}, G: 'ia', pagas: [] }, { frag: 5, vit: {}, G: 'ia', pagas: [] }]; for (let i = 0; i < 3; i++) { R.Rede.acertaRede(s[0], structuredClone(a)); R.Rede.acertaRede(s[1], structuredClone(b)); } A.deepEqual(s.map(x => x.frag), [7, 3]); A.deepEqual(s.map(x => x.G), ['ia', 'ia']); A.deepEqual(s.map(x => x.pagas.length), [1, 1]);
  const id = S.A.partida().id; S.manda(0, { t: 'revanche' }); A.equal(S.A.partida().id, id); A.equal(ult(S, 1).rev[1], true); S.manda(1, { t: 'revanche' }); A.notEqual(S.A.partida().id, id); A.equal(S.A.partida().fim, null);
  const e = ult(S, 1); S.manda(1, { t: 'plano', passo: e.passo, plano: [] }); S.manda(0, { t: 'anula' }); A.equal(S.A.partida().fim, null, 'não anula com o outro ligado'); S.A.caiu(); A.equal(S.cx[0].at(-1).ligado, false); const n = S.cx[1].length; S.A.ligou(); const v = S.cx[1].slice(n).at(-1); A.equal(v.feito, true); A.equal(v.G.id, S.A.partida().id);
  S.A.caiu(); S.manda(0, { t: 'anula' }); const z = ult(S, 0).G; A.equal(z.nula, true); const w = { frag: 5, vit: {}, G: null, pagas: [] }; R.Rede.acertaRede(w, z); A.equal(w.frag, 5);
});
test('mana do turno mais 2, 4 cartas no início e 2 por turno, mão de 9, e a rede aceita um plano de 9 cartas', () => {
  const G = R.novaPartida('Dragões', 'Humanos', 3); for (let t = 1; t <= 6; t++) { A.equal(G.p[0].en, t + 2); A.equal(G.p[0].mao.length, Math.min(9, 2 + 2 * t)); R.revelar(G, [[], []]); R.encerrar(G); }
  const S = salaDeTeste(), P = S.A.partida(); for (const L of P.loc) L.id = 'Ruínas Silenciosas'; P.p[1].mao = Array.from({ length: 9 }, () => R.nova(P, VAZIA)); P.p[1].en = 99; const e = ult(S, 1); S.manda(1, { t: 'cheguei' }); A.equal(ult(S, 1).G.p[0].mao.length, 9);
  S.manda(1, { t: 'plano', passo: e.passo, plano: P.p[1].mao.map((c, i) => ({ uid: c.uid, l: i % 3 })) }); S.manda(0, { t: 'plano', passo: e.passo, plano: [] }); A.equal(P.loc.reduce((s, L) => s + L.lado[1].length, 0), 9);
});
test('rede: o convidado também desconfia do anfitrião', () => {
  const S = salaDeTeste(), t = S.brutas[1].find(x => x.includes('"estado"')); A.ok(R.Rede.leEstado(t));
  for (const f of [m => { m.G.clima = '<img src=x>'; }, m => { m.G.p[0].mao[0].id = '<b>'; }, m => { m.hist[0].txt = '<script>'; }, m => { m.G.p[0].mao[0].b = '<b>'; }, m => { m.G.turno = 99; }, m => { m.G.p[1].mao = 1e9; }, m => { m.G.p[0].deck = -1; }, m => { m.q = [{ i: { p: 0, id: 'x', l: 0 }, n: 0, G: m.G }]; }, m => { m.G.id = '"><'; }, m => { m.G.cl = ['constructor', 'Elfos']; }, m => { m.pede = 'x'; }, m => { m.G.loc.pop(); }]) { const m = JSON.parse(t); f(m); A.equal(R.Rede.leEstado(JSON.stringify(m)), null, f.toString()); }
  A.equal(R.Rede.leEstado('x'.repeat(700000)), null);
});
test('versão pública não leva nada da pasta privada', () => { const h = require('./gerar.js')[0][1]; A.ok(!/<script>const ARTE_PRIVADA/.test(h)); 
  // as únicas imagens soltas permitidas são as texturas dos corpos 3D, idênticas às versionadas em corpos/
  const re = /<script type="text\/plain" id="corpo-(\w+)">([\s\S]*?)<\/script>/g; for (const [, k, t] of h.matchAll(re)) A.deepEqual(JSON.parse(t), JSON.parse(R.le(`corpos/${k}.json`)), k); A.doesNotMatch(h.replace(re, ''), /data:image\/(png|jpeg|webp)/);
  const P = R.dir + '/privado'; if (fs.existsSync(P)) for (const f of fs.readdirSync(P)) if (/\.(webp|png|jpe?g)$/.test(f)) A.ok(!h.includes(fs.readFileSync(`${P}/${f}`).toString('base64').slice(0, 400)), f); A.match(R.le('../.gitignore'), /^\/jogo\/privado\/$/m); });
test('ficha física: toda criatura e toda ficha tem altura, peso e porte', () => {
  for (const c of Object.values(R.CARTA)) { const f = R.fisicoDe(c.n); if (c.magia) { A.equal(f, null, c.n); continue; } A.ok(f.alt > 0 && f.peso > 0 && f.esc >= .5 && f.esc <= 1.85, c.n); const p = R.porteDe(c.n); A.ok([-1, 0, 1].includes(p.braco) && p.boca.length === 2 && p.boca.every(x => x >= 0 && x <= 1), c.n); }
});
test('índice da arte aponta para imagens inteiras', () => {
  const D = R.dir + '/arte/', I = new Function(R.le('arte/indice.js') + ';return ARTE_INDICE')(); A.equal(Object.keys(I.g).length, 25);
  for (const [g, x] of Object.entries(I.g)) { const b = fs.readFileSync(`${D}pac-${x.s}.bin`); for (const [i, [ini, ...r]] of Object.entries(x.i)) { let o = ini; for (const n of r.slice(0, 4)) if (n) { A.equal(o % 3, 0); A.equal(b.toString('latin1', o, o + 4), 'RIFF', g + i); A.ok(o + n <= b.length); o += Math.ceil(n / 3) * 3; } } }
});
test('a tela não redefine funções das regras', () => {
  const nomesDe = s => [...s.matchAll(/^(?:async )?function (\w+)|^const (\w+) =/gm)].map(m => m[1] || m[2]), regras = new Set([...nomesDe(R.le('regras.js')), ...nomesDe(R.le('arte.js')), ...nomesDe(R.le('dados.js')), ...nomesDe(R.le('rede.js')), ...nomesDe(R.le('nativo.js'))]);
  A.deepEqual(nomesDe(R.le('tela.js')).filter(n => regras.has(n)), []); A.match(R.le('tela.js'), /^'use strict'/);
});
test('ficha nunca prende a vaga: sai para dar lugar a uma carta', () => {
  const G = mesa(); poe(G, 0, 0, VAZIA); for (let i = 0; i < R.VAGAS - 1; i++) poe(G, 0, 0, 'Larva', 5 + i); const c = mao(G, 0, VAZIA); A.equal(R.impede(G, 0, c, 0), '');
  R.revelar(G, [[{ uid: c.uid, l: 0 }], []]); const L = G.loc[0].lado[0]; A.equal(L.length, R.VAGAS); A.ok(L.some(x => x.uid === c.uid)); A.deepEqual(L.filter(x => x.id === 'Larva').map(x => x.b).sort(), [6, 7, 8]);
});
test('histórico diz quanto cada carta ganhou ou perdeu', () => {
  const G = mesa({ a: 'Gigantes' }); G.hist = []; const alvo = poe(G, 1, 1, VAZIA, 9), n = G.hist.length, f0 = R.forca(G, 1, 1, alvo); joga(G, 0, [nomes.find(id => R.CARTA[id].ef.length === 1 && R.CARTA[id].ef[0].op === 'fere' && R.CARTA[id].ef[0].q === 'R' && !R.CARTA[id].magia && !R.CARTA[id].ef[0].se && !R.CARTA[id].ef[0].por), 1]);
  const d = R.forca(G, 1, 1, alvo) - f0; A.ok(d < 0); A.ok(G.hist.slice(n).some(h => h.p === 1 && h.txt.startsWith('Força: ') && h.txt.includes(`${VAZIA} ${d}`)));
});
test('arquivo único e lista de cartas estão em dia', () => { for (const [arq, t] of require('./gerar.js')) A.equal(fs.readFileSync(arq, 'utf8') === t, true, `rode gerar.js: ${arq}`); });

test('deck misturado: 21 cartas diferentes, várias classes e o terreno do líder', () => {
  for (let i = 0; i < 400; i++) {
    const D = R.deckMisto(), C = D.deck.map(n => R.CARTA[n]); A.equal(new Set(D.deck).size, 21); A.ok(C.every(Boolean)); A.equal(C.filter(c => !c.magia).length, 14);
    A.equal(D.deck[20], R.TERRENOS[D.cl][0]); A.ok(new Set(C.map(c => c.cl).filter(Boolean)).size >= 5); A.ok(R.CLASSE[D.cl]);
  }
});
test('toda carta de classe tem a sua história', () => { for (const c of Object.values(R.CARTA)) if (c.cl && c.ty !== 'campo') A.ok(R.LENDA[c.n]?.length > 10, c.n); });

test('empate em locais no turno 6: abre o quinto local e há um só turno de desempate', () => {
  const nova = () => { const G = R.novaPartida('Humanos', 'Humanos', 9); while (G.turno < 6) { R.revelar(G, [[], []]); R.encerrar(G); } for (const L of G.loc) { L.id = 'Ruínas Silenciosas'; L.lado = [[], []]; } G.clima = null; return G; }, passa = G => { R.revelar(G, [[], []]); R.encerrar(G); };
  let G = nova(); poe(G, 0, 0, VAZIA, 9); poe(G, 1, 1, VAZIA, 3); passa(G); A.equal(G.fim, null); A.equal(G.turno, 7); A.equal(G.loc.length, 5); A.ok(G.loc[4].rev); A.equal(new Set(G.loc.map(L => L.id)).has(G.loc[4].id), true); A.equal(G.fase, 'acao'); A.equal(R.valor(G), 2);
  A.ok(R.partidaValida(JSON.parse(JSON.stringify(G)))); A.equal(R.iaDobra(G), false); const c = mao(G, 0, VAZIA); G.p[0].en = 9; A.equal(R.impede(G, 0, c, 4), ''); passa(G); A.notEqual(G.fim, null); A.equal(G.turno, 7);
  G = nova(); poe(G, 0, 0, VAZIA, 9); passa(G); A.equal(G.fim, 0); A.equal(G.turno, 6); A.equal(G.loc.length, 4);
});

test('modo história: 9 batalhas, 4 classes sorteadas de cada reino rival e o Rei Antigo no fim', () => {
  const sorteios = new Set();
  for (const cl of Object.keys(R.CLASSE)) for (const sem of [1, 77, 4000000000]) {
    const L = R.batalhas({ cl, sem }), meu = R.reinoDe(cl), rivais = R.HISTORIA.reinos.filter(r => r !== meu); A.equal(L.length, 9); A.equal(R.BATALHAS, 9);
    rivais.forEach((r, a) => { const Q = L.slice(a * 4, a * 4 + 4); A.equal(new Set(Q.map(b => b.cl)).size, 4); for (const b of Q) { A.ok(r.classes[b.cl], b.cl); A.equal(R.erroDeck(b.cl, '', b.deck), '', b.n); } });
    A.ok(!L.some(b => meu.classes[b.cl])); A.equal(L[8].cl, R.REI); if (cl === 'Humanos') sorteios.add(L.map(b => b.cl).sort().join());
    A.deepEqual(R.batalhas({ cl, sem }).map(b => b.cl), L.map(b => b.cl)); // perder e tentar de novo encontra os mesmos rivais
  }
  A.equal(sorteios.size, 3); for (const k of [...Object.keys(R.CLASSE), R.REI]) A.ok(R.FALAS[k], k); for (const k of Object.keys(R.CLASSE)) A.ok(R.FINAIS[k], k);
});
test('Rei Antigo: deck de 21 cartas próprias, secreto, sem vantagem de classe e com o Reinado', () => {
  const K = R.CLASSE[R.REI], C = K.deck.map(n => R.CARTA[n]); A.equal(new Set(K.deck).size, 21); A.ok(C.every(Boolean)); A.equal(C.filter(c => !c.magia).length, 14); A.equal(R.CARTA[K.deck[13]].ty, 'lendária');
  A.ok(!Object.keys(R.CLASSE).includes(R.REI)); for (const c of C) { if (c.cl === R.REI) A.ok(!Object.keys(R.CARTA).includes(c.n), c.n); if (!c.magia) A.ok(R.fisicoDe(c.n).alt > 0, c.n); if (c.ty !== 'clima' && c.ty !== 'campo') A.ok(R.LENDA[c.n], c.n); }
  for (let s = 1; s < 40; s++) A.ok(!R.deckMisto().deck.some(n => R.CARTA[n].cl === R.REI)); for (const k of Object.keys(R.CLASSE)) A.ok(!R.vence(k, R.REI) && !R.vence(R.REI, k), k);
  for (const [turno, muda] of [[2, 0], [3, 1], [4, 0], [5, 1]]) { const G = R.novaPartida('Humanos', R.REI, 9); while (G.turno < turno) { R.revelar(G, [[], []]); R.encerrar(G); } for (const L of G.loc) { L.id = 'Ruínas Silenciosas'; L.lado = [[], []]; } G.clima = null; const a = poe(G, 0, 0, VAZIA, 7), b = poe(G, 1, 0, VAZIA, 3), r = poe(G, 2, 1, VAZIA, 2); R.revelar(G, [[], []]); R.encerrar(G); A.deepEqual([a.m, b.m, r.m], [-muda || 0, 0, muda], `turno ${turno}`); }
  const G = R.novaPartida('Elfos', R.REI, 4, R.CLASSE.Elfos.deck, K.deck); while (G.fim === null) { A.ok(R.partidaValida(JSON.parse(JSON.stringify(G)))); const pl = [R.planoIA(G, 0, 4), R.planoIA(G, 1, 4)]; R.revelar(G, pl); for (const p of [0, 1]) R.reagir(G, p, R.reacaoIA(G, p)); R.encerrar(G); }
});
test('modo história: 5 tentativas por batalha e 15 chances na jornada; depois volta ao início', () => {
  const novo = () => R.limpaSalvo({ saga: { cl: 'Elfos', sem: 5, i: 0, dk: 'a', quedas: 0, t: 0 } }), joga = (s, fim, fuga) => { const G = R.novaPartida('Elfos', 'Nagas', 3); G.saga = R.idSaga(s.saga); if (!fuga) { G.fim = fim; G.fase = 'fim'; } R.acerta(s, G, fuga); R.acerta(s, G, fuga); };
  let s = novo(); joga(s, 0); for (let k = 0; k < 4; k++) joga(s, 1, k === 2); joga(s, 2); A.deepEqual([s.saga.i, s.saga.t, s.saga.quedas], [1, 4, 4]); A.match(R.txtChances(s.saga), /Tentativa 5 de 5.*Restam 11 de 15/);
  const v = JSON.parse(JSON.stringify(s)); joga(v, 0); A.deepEqual([v.saga.i, v.saga.t, v.saga.quedas], [2, 0, 4]); // vencer renova as tentativas, não as chances
  joga(s, 1); A.deepEqual([s.saga.i, s.saga.t, s.saga.quedas, s.saga.cl, s.saga.dk, s.saga.sem], [0, 0, 0, 'Elfos', 'a', 6]); A.match(R.txtCaiu(s.saga.caiu), /5 derrotas na batalha 2/);
  A.deepEqual(JSON.parse(JSON.stringify(R.limpaSalvo(JSON.parse(JSON.stringify(s))).saga)), JSON.parse(JSON.stringify(s.saga)));
  s = novo(); for (let k = 0; k < 14; k++) { joga(s, 1); if (k % 4 === 3) joga(s, 0); } A.deepEqual([s.saga.i, s.saga.quedas], [3, 14]); A.match(R.txtChances(s.saga), /Resta 1 chance/); joga(s, 1); A.deepEqual([s.saga.i, s.saga.quedas], [0, 0]); A.match(R.txtCaiu(s.saga.caiu), /15 chances/);
  A.equal(R.limpaSalvo({ saga: { cl: 'Elfos', sem: 5, i: 9, dk: 'p', quedas: 22 } }).saga.quedas, 0); // jornada antiga
  for (const [i, n] of [[0, 0], [1, 1], [7, 4], [14, 8], [15, 9]]) { const S = R.limpaSalvo({ saga: { cl: 'Elfos', sem: 5, i, dk: 'p', quedas: 3, t: 0 } }).saga; A.deepEqual([S.i, S.quedas], [n, 3]); A.equal(R.limpaSalvo(JSON.parse(JSON.stringify({ saga: S }))).saga.i, n); } // de 15 para 9 batalhas, uma vez só
});
test('modo história: só a vitória avança, uma vez, e o progresso salvo volta', () => {
  const s = R.limpaSalvo({ saga: { cl: 'Elfos', sem: 5, i: 0, dk: 'a', quedas: 0 } }), luta = fim => { const G = R.novaPartida('Elfos', 'Nagas', 3); G.saga = R.idSaga(s.saga); G.fim = fim; G.fase = 'fim'; return G; };
  R.acerta(s, luta(1)); A.deepEqual([s.saga.i, s.saga.quedas], [0, 1]); R.acerta(s, luta(2)); A.deepEqual([s.saga.i, s.saga.quedas], [0, 1]);
  const G = luta(0); R.acerta(s, G); R.acerta(s, G); A.equal(s.saga.i, 1); const velha = luta(0); velha.saga = '5-0'; R.acerta(s, velha); A.equal(s.saga.i, 1);
  const solta = luta(0); delete solta.saga; R.acerta(s, solta); A.equal(s.saga.i, 1);
  s.saga.i = 8; R.acerta(s, luta(0)); A.equal(s.saga.i, 9); A.equal(s.coroas.Elfos, 1); const v = R.limpaSalvo(JSON.parse(JSON.stringify(s))); A.deepEqual({ ...v.saga }, { ...s.saga }); A.equal(v.coroas.Elfos, 1);
  for (const x of [{ cl: 'X', sem: 5, i: 0, quedas: 0 }, { cl: 'Elfos', sem: 5, i: 16, quedas: 0 }, { cl: 'Elfos', sem: 0, i: 1, quedas: 0 }, 7]) A.equal(R.limpaSalvo({ saga: x }).saga, null);
  const P = R.novaPartida('Elfos', 'Nagas', 3); P.saga = '5-3'; A.ok(R.partidaValida(P)); P.saga = '<b>'; A.ok(!R.partidaValida(P));
});
test('modo história: cada classe tem quatro cenas no final, com texto e pintura próprios', () => {
  const vistos = new Set(); for (const cl of Object.keys(R.CLASSE)) { const L = R.cenasFinais(cl); A.equal(L.length, 4); for (const c of L) { A.ok(c.txt.length > 80, cl); A.ok(!vistos.has(c.txt)); vistos.add(c.txt); A.ok(fs.existsSync(`${__dirname}/../cenarios/${c.im}.webp`), c.im); } }
});
test('narração: cada texto tem a sua gravação em dia', () => {
  const T = R.narracoes(), I = JSON.parse(fs.readFileSync(`${__dirname}/../vozes/indice.json`, 'utf8')); A.deepEqual(Object.keys(I).sort(), Object.keys(T).sort());
  for (const [k, t] of Object.entries(T)) { A.equal(I[k], require('crypto').createHash('sha1').update(t).digest('hex').slice(0, 12), `rode vozes.py: ${k}`); A.ok(fs.statSync(`${__dirname}/../vozes/${k}.mp3`).size > 5000, k); }
});
test('filme do final: as tomadas cobrem a cena inteira e mostram os líderes citados', () => {
  let lideres = 0; for (const cl of Object.keys(R.CLASSE)) for (let i = 0; i < 4; i++) { const { T } = R.Filme.roteiro(cl, i), c = R.cenasFinais(cl)[i]; A.equal(T[0].ini, 0); A.equal(T.at(-1).fim, 1); T.forEach((x, k) => { A.ok(x.fim > x.ini); if (k) A.equal(x.ini, T[k - 1].fim); }); A.equal(T.map(x => x.f).slice(i < 3 ? 1 : 0).join(' '), c.txt); A.ok(T.some(x => x.im === c.im)); lideres += T.filter(x => x.im[0] === '@').length; }
  A.ok(lideres > 60, String(lideres));
});

test('filme do final: os planos seguem as frases e mostram as cartas do próprio deck', () => {
  for (const cl of Object.keys(R.CLASSE)) { const vistas = new Set(), D = [...R.CLASSE[cl].deck, ...R.CLASSE[cl].novas]; for (let i = 0; i < 4; i++) { const { T, P, dur } = R.Filme.roteiro(cl, i); A.equal(P[0].ini, 0); A.equal(P.at(-1).fim, 1);
    P.forEach((x, k) => { if (k) A.ok(Math.abs(x.ini - P[k - 1].fim) < 1e-9); A.ok((x.fim - x.ini) * dur > .8, cl + i); const f = T[x.frase]; A.ok(x.ini >= f.ini - 1e-9 && x.fim <= f.fim + 1e-9); if (x.im[0] === '=') { A.ok(D.includes(x.im.slice(1)), x.im); A.ok(x.nome && x.sub, x.im); vistas.add(x.im); } }); A.equal(P.filter(x => x.fecho).length, i === 3 ? 1 : 0); } A.ok(vistas.size >= 12, cl + ' ' + vistas.size); }
});
test('filme do final: o desfile é curto, e o dos Humanos é maior', () => {
  for (const cl of Object.keys(R.CLASSE)) { const { P, dur } = R.Filme.roteiro(cl, 'm'), h = cl === 'Humanos'; A.ok(h ? dur > 18 : dur > 10 && dur < 14, cl + dur); A.equal(new Set(P.map(x => x.im)).size, P.length, cl); A.equal(P.at(-1).fim, 1); P.forEach(x => A.ok(x.nome && x.sub)); A.equal(R.Filme.ordem(cl).join(), h ? 'm,b,3' : 'm,3'); }
});
test('filme do final: o dos Humanos conta o final do livro, uma pintura por frase', () => {
  for (const i of ['b', 3]) { const { T, P } = R.Filme.roteiro('Humanos', i); A.equal(T.length, 5); T.forEach(x => A.ok(fs.existsSync(`${__dirname}/../cenarios/${x.im}.webp`), x.im)); A.equal(P.at(-1).fim, 1); A.equal(P.filter(x => x.fecho).length, i === 3 ? 1 : 0); }
});
test('vantagem de classe: +1 só nos dois primeiros locais', () => {
  const G = mesa({ a: 'Humanos', b: R.CLASSE ? Object.keys(R.CLASSE).find(k => R.vence('Humanos', k)) : '' }); A.deepEqual(G.loc.map((_, l) => R.total(G, l, 0)).slice(0, 3), [1, 1, 0]);
});
test('dificuldade: cada nível joga dentro das regras e a história começa mais fácil', () => {
  for (const k of Object.keys(R.NIVEIS)) { const G = R.novaPartida('Elfos', 'Anões', 5); while (G.fim === null) { const p = [R.planoNivel(G, 0, k), R.planoNivel(G, 1, k)]; for (const i of [0, 1]) A.deepEqual(R.planoValido(G, p[i], i).length, p[i].length); R.revelar(G, p); for (const i of [0, 1]) R.reagir(G, i, R.reacaoNivel(G, i, k)); R.encerrar(G); } }
  A.equal(R.nivelSaga({ i: 0, t: 0 }, 'normal'), 'facil'); A.equal(R.nivelSaga({ i: 5, t: 0 }, 'normal'), 'normal'); A.equal(R.nivelSaga({ i: 5, t: 2 }, 'normal'), 'facil'); A.equal(R.nivelSaga({ i: 0, t: 0 }, 'facil'), 'facil');
});
test('compra e mão inicial são iguais para os dois lados', () => {
  for (let s = 1; s < 60; s++) { const G = R.novaPartida('Elfos', 'Anões', s); A.equal(G.p[0].mao.length, G.p[1].mao.length); A.equal(G.p[0].deck.length, G.p[1].deck.length); A.equal(G.p[0].en, G.p[1].en); }
});
test('histórico: conta por nome, limpa o que vem de fora e sobrevive ao salvamento', () => {
  const S = R.limpaSalvo({}), j = (fim, extra = {}) => ({ ...R.novaPartida('Elfos', 'Anões', 3), fim, ...extra });
  R.registra(S, j(0, { nivel: 'normal' })); R.registra(S, j(1, { modo: 'rede', nomes: ['Pai', 'Léo'] })); R.registra(S, j(0, { modo: 'rede', nomes: ['Pai', 'LÉO'] })); R.registra(S, j(2, { modo: 'rede', nomes: ['Pai', '<b>'] }));
  A.deepEqual([...S.rivais.map(x => [x.n, ...x.t].join())], ['Computador,1,0,0', 'LÉO,1,1,0', 'b,0,0,1']); A.equal(S.partidas.length, 4);
  const T = R.limpaSalvo(JSON.parse(JSON.stringify({ ...S, nome: ' <i>Pai do Léo muito comprido ', nivel: 'dificil' }))); A.equal(T.partidas.length, 4); A.equal(T.rivais.length, 3); A.equal(T.nivel, 'dificil'); A.equal(T.nome, 'iPai do Léo mu'); for (let i = 0; i < 150; i++) R.registra(T, j(0)); A.equal(T.partidas.length, 100);
  A.equal(R.limpaSalvo({ partidas: [{ em: 'x' }], rivais: [{}], nivel: 'zzz' }).nivel, 'normal');
});
test('dicas: a dupla sugerida cabe na mana e os pares são da mesma classe', () => {
  let n = 0; for (let s = 1; s < 40; s++) { const K = Object.keys(R.CLASSE).slice(0, 21), G = R.novaPartida(K[s % 21], K[(s * 5 + 1) % 21], s); for (let t = 0; t < 3; t++) { const d = R.Dicas.melhorPar(G, []); if (d) { n++; if (d.b) A.equal(R.planoValido(G, [{ uid: d.a, l: d.l }, { uid: d.b, l: d.l }]).length, 2); } R.revelar(G, [R.planoIA(G, 0, 2), R.planoIA(G, 1, 2)]); R.encerrar(G); } } A.ok(n > 5, 'poucas dicas: ' + n);
  let com = 0, tot = 0; for (const c of Object.values(R.CARTA)) if (c.cl && !c.ficha && R.CLASSE[c.cl]) { tot++; const P = R.Dicas.pares(c.n); if (P.length) com++; for (const x of P) { A.ok(R.CLASSE[c.cl].todas.includes(x.id)); A.ok(x.por); } } A.ok(com > tot * .4, com + ' de ' + tot);
});

test('rede: os nomes chegam limpos e espelhados, e o placar conta uma vez só', () => {
  const S = salaDeTeste([{ t: 'deck', aleatorio: true, nome: 'Pai' }, { t: 'deck', aleatorio: true, nome: '<Léo>' }]); A.deepEqual([...ult(S, 0).G.nomes], ['Pai', 'Léo']); A.deepEqual([...ult(S, 1).G.nomes], ['Léo', 'Pai']); ateOFim(S);
  const a = R.limpaSalvo({}), b = R.limpaSalvo({}), Ga = ult(S, 0).G, Gb = ult(S, 1).G; for (let i = 0; i < 2; i++) { R.Rede.acertaRede(a, structuredClone(Ga)); R.Rede.acertaRede(b, structuredClone(Gb)); }
  A.equal(a.partidas.length, 1); const [x, y] = [a.rivais[0], b.rivais[0]]; A.deepEqual([x.n, y.n], ['Léo', 'Pai']); A.deepEqual([...x.t], [y.t[1], y.t[0], y.t[2]]);
});

test('feitiço que repete habilidade nunca vira carta na mesa', () => {
  for (const id of ['Paradoxo', 'Laço Temporal']) { const G = mesa({ a: 'Cronomantes' }), c = R.nova(G, 'Gêmea de Amanhã'); G.loc[0].lado[0].push(c); R.revela(G, 0, R.nova(G, id), 0); const T = G.loc.flatMap(L => L.lado[0]); A.ok(T.every(x => !R.CARTA[x.id].magia)); A.equal(T.filter(x => x.id === c.id).length, 2); }
});
