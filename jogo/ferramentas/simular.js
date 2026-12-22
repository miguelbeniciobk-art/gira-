// Equilíbrio, IA contra IA. Uso: node simular.js [semente] [rodadas]   (1 rodada = 420 partidas; imprime JSON na última linha)
const R = require('./carrega.js'), K = Object.keys(R.CLASSE), sem = +process.argv[2] || 1, N = +process.argv[3] || 5;
const T = {}, W = {}, P = {}, usadas = new Set(), arq = {}; let van = 0, dec = 0, emp = 0, reag = 0, jogos = 0, s = sem * 1000003, t0 = Date.now();
K.forEach(k => { W[k] = P[k] = 0; });
function joga(G) {
  while (G.fim === null) {
    const pl = [R.planoIA(G, 0, 12), R.planoIA(G, 1, 12)];
    for (const p of [0, 1]) for (const x of pl[p]) { const id = G.p[p].mao.find(c => c.uid === x.uid).id; usadas.add(id); if (R.TERRENO[id]) (G.jogou ??= []).push([p, id]); }
    R.revelar(G, pl);
    for (const p of [0, 1]) { const x = R.reacaoIA(G, p); if (x) { usadas.add(G.p[p].mao.find(c => c.uid === x.uid).id); if (R.reagir(G, p, x)) reag++; } }
    R.encerrar(G);
  }
  for (const [p, id] of G.jogou || []) { const o = T[id] ??= [0, 0]; o[1]++; o[0] += G.fim === p ? 1 : G.fim === 2 ? .5 : 0; }
  jogos++; if (G.turno > 6) globalThis.desemp = (globalThis.desemp || 0) + 1; return G.fim;
}
for (let r = 0; r < N; r++) for (const a of K) for (const b of K) {
  if (a === b) continue; const w = joga(R.novaPartida(a, b, s += 7919)); P[a]++; P[b]++;
  if (w === 2) { emp++; W[a] += .5; W[b] += .5; continue; }
  const g = w ? b : a, d = w ? a : b; W[g]++; dec++; van += R.vence(g, d);
}
for (const A of R.ARQUETIPOS) { let v = 0, n = 0; for (let i = 0; i < 6; i++) for (const k of K) { const w = joga(R.novaPartida(A.cl, k, s += 7919, A.deck)); v += w === 0 ? 1 : w === 2 ? .5 : 0; n++; } arq[A.n] = [v, n]; }
// Terreno: quanto vence quem o jogou, comparado à média da própria classe
const pct = k => (W[k] / P[k] * 100).toFixed(1);
console.log(K.map(k => [k, pct(k)]).sort((x, y) => y[1] - x[1]).map(x => x.join(' ')).join(', '));
console.log(`${jogos} partidas em ${((Date.now() - t0) / 1000).toFixed(0)} s; vantagem vence ${(van / dec * 100).toFixed(1)}%; ${emp} empates; ${((globalThis.desemp || 0) / jogos * 100).toFixed(1)}% com desempate; ${(reag / jogos).toFixed(2)} reações por partida; nunca usadas: ${Object.keys(R.CARTA).filter(k => !R.CARTA[k].ficha && !usadas.has(k)).join(', ') || 'nenhuma'}`);
console.log(JSON.stringify({ W, P, van, dec, arq, T }));
