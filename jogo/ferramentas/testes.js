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
const VAZIA = 'Cavaleiro Errante', FRACA = 'Ferreira da Vila'; // criaturas sem efeito ao revelar

test('21 classes com 21 cartas: 14 criaturas, 1 feitiço, 2 reações, 2 combos, 1 clima, 1 campo', () => {
  A.equal(K.length, 21);
  for (const k of K) {
    const D = R.CLASSE[k].deck, n = t => D.filter(id => R.CARTA[id].ty === t).length; A.equal(new Set(D).size, 21, k);
    A.deepEqual([n('criatura') + n('lendária'), n('lendária'), n('feitiço'), n('reação'), n('combo'), n('clima'), n('campo')], [14, 1, 1, 2, 2, 1, 1], k);
    for (const id of D) { const c = R.CARTA[id]; if (c.req) A.ok(D.includes(c.req) && !R.CARTA[c.req].magia, id); }
  }
  A.equal(nomes.filter(n => !R.CARTA[n].ficha).length, 413);
});
test('vantagem: cada classe vence 10 e perde para 10, e vale +1 por local', () => {
  for (const a of K) { A.equal(K.filter(b => R.vence(a, b)).length, 10); for (const b of K) if (a !== b) A.notEqual(R.vence(a, b), R.vence(b, a)); }
  const G = mesa({ a: 'Elfos', b: 'Fadas' }); A.equal(R.total(G, 0, 0), 1); A.equal(R.total(G, 0, 1), 0);
});
test('todo efeito tem texto e código, sem termos antigos', () => {
  for (const id of nomes) { const c = R.CARTA[id]; A.doesNotMatch(c.txt, /undefined|NaN|energia|[Mm]agia|Contínuo/, id); for (const e of c.ef) if (e.q === 'R') A.equal(typeof R.FAZ[e.op], 'function', id + e.op); }
});
test('todos os efeitos rodam em mesa vazia e em mesa cheia sem quebrar', () => {
  for (const id of nomes) if (!R.CARTA[id].ficha) for (const cheia of [0, 1]) {
    const G = mesa({ a: R.CARTA[id].cl || 'Humanos' }); if (R.CARTA[id].req) poe(G, 0, 0, R.CARTA[id].req);
    if (cheia) for (let l = 0; l < 3; l++) { poe(G, l, 0, VAZIA); for (let i = 0; i < 3; i++) G.revel[1].push({ l, uid: poe(G, l, 1, VAZIA).uid }); mao(G, 0, VAZIA); mao(G, 1, VAZIA); }
    R.revela(G, 0, R.nova(G, id), 0); R.fimTurno(G);
    for (const L of G.loc) for (const p of [0, 1]) { A.ok(L.lado[p].length <= 4, id); for (const c of L.lado[p]) A.ok(Number.isFinite(f(G, G.loc.indexOf(L), p, c)), id); }
  }
});
test('mana: igual ao turno, não acumula e limita as jogadas', () => {
  const G = R.novaPartida('Humanos', 'Anões', 3); A.equal(G.p[0].en, 1); A.equal(G.p[0].mao.length, 4);
  R.revelar(G, [[], []]); R.encerrar(G); A.equal(G.turno, 2); A.equal(G.p[0].en, 2); A.equal(G.p[0].mao.length, 5);
  const c = mao(G, 0, VAZIA); A.match(R.impede(G, 0, c, 0), /mana/); R.revelar(G, [[{ uid: c.uid, l: 0 }], []]); A.equal(G.loc[0].lado[0].length, 0);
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
test('combo exige a criatura em jogo', () => {
  const G = mesa({ a: 'Elfos' }), c = mao(G, 0, 'Tiro Perfeito'); A.match(R.impede(G, 0, c, 0), /Mestra dos Arcos/);
  const e = poe(G, 0, 1, VAZIA); poe(G, 1, 0, 'Mestra dos Arcos'); A.equal(R.impede(G, 0, c, 0), ''); R.revelar(G, [[{ uid: c.uid, l: 0 }], []]); A.ok(!G.loc[0].lado[1].includes(e));
});
test('clima: favorável +1, hostil -1, e previsão nos turnos 3 e 5', () => {
  const G = mesa({ a: 'Elfos', b: 'Elfos' }), c = poe(G, 0, 0, 'Cavaleira do Cervo', 5); G.clima = 'Névoa'; A.equal(f(G, 0, 0, c), 6); G.clima = 'Calor Abrasador'; A.equal(f(G, 0, 0, c), 4);
  const H = R.novaPartida('Humanos', 'Anões', 11); for (const [t, w] of [[3, 0], [5, 1]]) { while (H.turno < t) { R.revelar(H, [[], []]); R.encerrar(H); } A.equal(H.clima, H.prev[w]); }
});
test('campo de família +1 e Fenômeno +3', () => {
  const G = mesa({ a: 'Elfos', b: 'Elfos', locais: ['Floresta Ancestral', 'Ruínas Silenciosas', 'Ruínas Silenciosas'] }), c = poe(G, 0, 0, 'Cavaleira do Cervo', 5); A.equal(f(G, 0, 0, c), 6); G.clima = 'Névoa'; A.equal(R.total(G, 0, 0), 5 + 1 + 1 + 3);
});
test('locais aparecem nos turnos 1, 2 e 3', () => { const G = R.novaPartida('Humanos', 'Anões', 5); for (let t = 1; t <= 3; t++) { A.deepEqual([...G.loc.map(L => L.rev)], [true, t > 1, t > 2]); R.revelar(G, [[], []]); R.encerrar(G); } });
test('fim no turno 6: locais, desempate por força total e empate', () => {
  const fim = (...x) => { const G = mesa({ turno: 6 }); for (const [l, p, b] of x) poe(G, l, p, VAZIA, b); joga(G, 0); R.encerrar(G); return G.fim; };
  A.equal(fim([0, 0, 1], [1, 0, 1], [2, 1, 50]), 0); A.equal(fim([0, 0, 3], [1, 1, 9]), 1); A.equal(fim([0, 0, 3], [1, 1, 3]), 2); A.equal(fim(), 2);
});
test('construtor: exatamente 21, sem repetir e só das duas classes', () => {
  for (const o of R.PRONTOS) A.equal(R.erroDeck(o.cl, o.al, o.deck), '', o.n);
  const D = [...R.CLASSE.Elfos.deck]; A.ok(R.erroDeck('Elfos', '', D.slice(1))); A.ok(R.erroDeck('Elfos', '', [...D, VAZIA])); A.ok(R.erroDeck('Elfos', '', [...D.slice(1), D[1]])); A.ok(R.erroDeck('Elfos', '', [...D.slice(1), VAZIA])); A.equal(R.erroDeck('Elfos', 'Humanos', [...D.slice(1), VAZIA]), '');
});
test('partida aleatória: dois decks válidos, nunca iguais, e todos podem sair', () => {
  const vi = [new Set, new Set]; A.equal(R.PRONTOS.length, 23);
  for (let i = 0; i < 4000; i++) { const [a, b] = R.sorteiaDois(); A.notEqual(a.n, b.n); vi[0].add(a.n); vi[1].add(b.n); } A.deepEqual(vi.map(s => s.size), [23, 23]);
  const [a, b] = R.sorteiaDois(), G = R.novaPartida(a.cl, b.cl, 9, a.deck, b.deck); A.deepEqual([...G.p[0].deck, ...G.p[0].mao.map(c => c.id)].sort(), [...a.deck].sort());
});
test('IA: joga e reage dentro das regras, sem ver a mão do oponente', () => {
  for (let i = 0; i < 25; i++) { const [a, b] = R.sorteiaDois(), G = R.novaPartida(a.cl, b.cl, i, a.deck, b.deck); while (G.fim === null) { R.turnoIA(G, 6); for (const J of G.p) A.ok(J.en >= 0 && J.mao.length <= R.MAO_MAX); } A.equal(G.turno, 6); }
});
test('a tela não redefine funções das regras', () => {
  const nomesDe = s => [...s.matchAll(/^(?:async )?function (\w+)|^const (\w+) =/gm)].map(m => m[1] || m[2]), regras = new Set([...nomesDe(R.le('regras.js')), ...nomesDe(R.le('arte.js')), ...nomesDe(R.le('dados.js'))]);
  A.deepEqual(nomesDe(R.le('tela.js')).filter(n => regras.has(n)), []); A.match(R.le('tela.js'), /^'use strict'/);
});
test('arquivo único e lista de cartas estão em dia', () => { for (const [arq, t] of require('./gerar.js')) A.equal(fs.readFileSync(arq, 'utf8') === t, true, `rode gerar.js: ${arq}`); });
