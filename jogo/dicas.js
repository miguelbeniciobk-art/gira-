// Dicas de jogo: quais cartas combinam. Só ajudam a escolher; nenhuma regra muda aqui.
// Etiquetas: o que cada carta oferece (da) e o que ela aproveita (quer), tiradas dos próprios efeitos.
const Dicas = (() => {
  const DA = { cria: 'ficha', criaL: 'ficha', enche: 'ficha', gemeo: 'cheio', marca: 'marca', marcaT: 'marca', marcaU: 'marca', ven: 'veneno', venT: 'veneno', venU: 'veneno', climaR: 'clima', favoravel: 'clima', escudo: 'escudo', escudos: 'escudo', escT: 'escudo', compra: 'mao', desejo: 'mao', abduz: 'mao', abduzT: 'mao', muta: 'mao', devoraA: 'morte', descarte: 'cemiterio', enterra: 'cemiterio', energia: 'mana', surfa: 'move', salta: 'move', chama: 'move', aqui: 'bonus', forte: 'bonus', fraca: 'bonus', todos: 'bonus', fere: 'ferida', queima: 'ferida', chuva: 'ferida', sopro: 'ferida' };
  const QUER = { tropa: 'ficha', funde: 'ficha', fichas: 'ficha', cacaM: 'marca', marca: 'marca', agonia: 'veneno', ven: 'veneno', consagra: 'escudo', escA: 'escudo', esq: 'escudo', esc: 'escudo', mao: 'mao', cheia: 'mao', morta: 'morte', cem: 'cemiterio', revive: 'cemiterio', desenterra: 'cemiterio', tesouro: 'mana', lapida: 'bonus', ferida: 'ferida', form: 'cheio', aliado: 'cheio', mudou: 'clima', clima: 'clima', sint: 'clima', dobra: 'bonus' };
  const GAT = { W: 'clima', G: 'magia', X: 'morte', B: 'mao', E: 'escudo', V: 'move', D: 'morte' };
  const FRASE = { ficha: 'mais tropas criadas, mais força', marca: 'uma marca o alvo e a outra aproveita', veneno: 'uma envenena e a outra faz o veneno doer', escudo: 'uma dá Escudo e a outra lucra com ele', mao: 'mão cheia deixa a outra mais forte', morte: 'uma destrói a própria carta e a outra ganha com isso', cemiterio: 'uma enche o cemitério e a outra usa', mana: 'sobra mana para a outra gastar', move: 'uma muda cartas de lugar e a outra cresce', bonus: 'uma dá força e a outra aumenta o ganho', ferida: 'uma enfraquece o inimigo e a outra lucra', cheio: 'o exército se une e fica mais forte', clima: 'uma muda o clima e a outra reage', magia: 'cada feitiço ou reação ativa a outra' };
  const memo = new Map();
  function etiquetas(id) {
    if (memo.has(id)) return memo.get(id); const d = CARTA[id], da = new Set(), quer = new Set();
    for (const e of d.ef) { if (e.q !== 'C' && DA[e.op]) da.add(DA[e.op]); if (GAT[e.q]) quer.add(GAT[e.q]); for (const k of e.q === 'C' || QUER[e.op] && !DA[e.op] ? [e.op, e.por, e.se] : [e.por, e.se]) if (QUER[k]) quer.add(QUER[k]); }
    if (d.ty === 'clima') da.add('clima'); if (d.magia && d.ty !== 'clima' && d.ty !== 'campo') da.add('magia'); if (d.kw.includes('Escudo')) da.add('escudo'); if (!d.magia && d.cost <= 2) da.add('cheio');
    memo.set(id, { da, quer }); return memo.get(id);
  }
  const liga = (a, b) => [...etiquetas(a).da].find(k => etiquetas(b).quer.has(k)) || [...etiquetas(b).da].find(k => etiquetas(a).quer.has(k)) || '';
  // Até 3 cartas da mesma classe que combinam com esta: { id, por }. Duas frases diferentes valem mais que duas iguais.
  function pares(id) {
    const d = CARTA[id]; if (!d.cl || !CLASSE[d.cl]) return []; const L = CLASSE[d.cl].todas.filter(x => x !== id).map(x => ({ id: x, k: liga(id, x) })).filter(x => x.k), R = [];
    for (const x of L) if (!R.some(y => y.k === x.k)) R.push(x); for (const x of L) if (R.length < 3 && !R.includes(x)) R.push(x);
    return R.slice(0, 3).map(x => ({ id: x.id, por: FRASE[x.k] }));
  }
  // Testa de verdade, numa cópia da partida, se duas cartas da mão valem mais juntas do que separadas. Usa só o que o jogador já sabe.
  function melhorPar(G, plano) {
    if (G.fase !== 'acao' || G.fim !== null) return null;
    const mao = G.p[0].mao.filter(c => !plano.some(x => x.uid === c.uid) && CARTA[c.id].ty !== 'reação'), base = vista(G, 0, 7);
    const mede = J => { const S = structuredClone(base), M = S.p[0], u = J.map(x => ({ c: M.mao.find(y => y.uid === x.uid), l: x.l })); M.mao = M.mao.filter(c => !J.some(x => x.uid === c.uid)); M.en -= gasto(G, 0, J); S.jogadas = [[], []]; for (const x of u) if (x.c) revela(S, 0, x.c, x.l); S.seed = 7; fimTurno(S); return S.loc.reduce((s, L, l) => s + (L.rev ? total(S, l, 0) - total(S, l, 1) : L.lado[0].reduce((a, c) => a + forca(S, l, 0, c), 0)), 0); };
    const v0 = mede(plano), um = new Map(), so = x => { const k = x.uid + '|' + x.l; if (!um.has(k)) um.set(k, mede([...plano, x]) - v0); return um.get(k); }; let best = null, n = 0;
    for (const a of mao) for (const b of mao) { if (a === b || !liga(a.id, b.id)) continue;
      for (let l = 0; l < G.loc.length && n < 60; l++) { if (!G.loc[l].rev) continue; const A = { uid: a.uid, l }, B = { uid: b.uid, l }; if (impede(G, 0, a, l, plano) || impede(G, 0, b, l, [...plano, A])) continue; n++; const g = mede([...plano, A, B]) - v0 - so(A) - so(B); if (g >= 2 && (!best || g > best.g)) best = { g, l, a: a.uid, b: b.uid, na: a.id, nb: b.id }; } }
    if (best) return { ...best, uids: [best.a, best.b] };
    for (const a of mao) for (let l = 0; l < G.loc.length; l++) { // carta da mão com uma que já está na mesa: só avisa que combinam
      if (!G.loc[l].rev || impede(G, 0, a, l, plano)) continue; const x = G.loc[l].lado[0].find(c => liga(c.id, a.id)); if (x) return { l, a: a.uid, na: a.id, nb: x.id, por: FRASE[liga(x.id, a.id)], uids: [a.uid] }; }
    return null;
  }
  return { pares, melhorPar, etiquetas, liga };
})();
