// Motor de conversao: transforma pixels em pontos inteiros. Nao usa o DOM.
const VAZIO = -1;
const SUB = 4; // cada ponto e analisado em SUB x SUB pedacinhos

function paraOklab(r, g, b) {
  const f = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  r = f(r); g = f(g); b = f(b);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459945 * b);
  const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
  const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [100 * (.2104542553 * l + .793617785 * m - .0040720468 * s),
    100 * (1.9779984951 * l - 2.428592205 * m + .4505937099 * s),
    100 * (.0259040371 * l + .7827717662 * m - .808675766 * s)];
}
const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
// Sombra pesa menos que mudanca de cor: e isso que evita o degrade.
const LUZ = .55;
const semSombra = c => [c[0] * LUZ, c[1] * 1.3, c[2] * 1.3];

const hexRgb = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));

function dmcMaisProximo(lab, dmcLab) {
  let m = 0, md = Infinity;
  for (let i = 0; i < dmcLab.length; i++) {
    const d = dist2(lab, dmcLab[i]);
    if (d < md) { md = d; m = i; }
  }
  return m;
}

// Marca o fundo: parte das bordas e avanca enquanto a cor parecer a da borda.
function acharFundo(px, w, h, tol) {
  const n = w * h, fundo = new Uint8Array(n), cont = new Map();
  const borda = [];
  for (let x = 0; x < w; x++) borda.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) borda.push(y * w, y * w + w - 1);
  for (const p of borda) {
    if (px[p * 4 + 3] < 128) continue;
    const k = (px[p * 4] >> 4) << 8 | (px[p * 4 + 1] >> 4) << 4 | px[p * 4 + 2] >> 4;
    const e = cont.get(k) || [0, 0, 0, 0];
    e[0]++; e[1] += px[p * 4]; e[2] += px[p * 4 + 1]; e[3] += px[p * 4 + 2];
    cont.set(k, e);
  }
  for (let p = 0; p < n; p++) if (px[p * 4 + 3] < 128) fundo[p] = 1;
  if (!cont.size) return fundo;
  const top = [...cont.values()].sort((a, b) => b[0] - a[0])[0];
  const ref = paraOklab(top[1] / top[0], top[2] / top[0], top[3] / top[0]), t2 = tol * tol;
  const igual = p => dist2(paraOklab(px[p * 4], px[p * 4 + 1], px[p * 4 + 2]), ref) < t2;
  const visto = new Uint8Array(n), pilha = [];
  const tenta = p => { if (!visto[p]) { visto[p] = 1; if (fundo[p] || igual(p)) { fundo[p] = 1; pilha.push(p); } } };
  borda.forEach(tenta);
  while (pilha.length) {
    const p = pilha.pop(), x = p % w;
    if (x) tenta(p - 1);
    if (x < w - 1) tenta(p + 1);
    if (p >= w) tenta(p - w);
    if (p < n - w) tenta(p + w);
  }
  return fundo;
}

// Fundo liso? Diz se a maior parte da borda tem a mesma cor (ou e transparente).
function fundoLiso(px, w, h) {
  const f = acharFundo(px, w, h, 9); let n = 0, t = 0;
  for (let x = 0; x < w; x++) { n += f[x] + f[(h - 1) * w + x]; t += 2; }
  for (let y = 0; y < h; y++) { n += f[y * w] + f[y * w + w - 1]; t += 2; }
  return n / t > .7;
}

// Filtro de Kuwahara: alisa textura e sombra sem borrar os contornos.
function alisar(px, fundo, w, h, r) {
  if (!r) return px;
  const W = w + 1, S = [0, 1, 2, 3, 4].map(() => new Float64Array(W * (h + 1)));
  for (let y = 0; y < h; y++) {
    const l = [0, 0, 0, 0, 0];
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (!fundo[p]) {
        const a = px[p * 4], b = px[p * 4 + 1], c = px[p * 4 + 2], lum = .3 * a + .59 * b + .11 * c;
        l[0]++; l[1] += a; l[2] += b; l[3] += c; l[4] += lum * lum;
      }
      const q = (y + 1) * W + x + 1;
      for (let k = 0; k < 5; k++) S[k][q] = S[k][q - W] + l[k];
    }
  }
  const out = new Uint8ClampedArray(px);
  const soma = (k, x0, y0, x1, y1) => S[k][y1 * W + x1] - S[k][y0 * W + x1] - S[k][y1 * W + x0] + S[k][y0 * W + x0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x;
    if (fundo[p]) continue;
    let mv = Infinity;
    for (let q = 0; q < 4; q++) {
      const x0 = Math.max(0, q & 1 ? x : x - r), x1 = Math.min(w, (q & 1 ? x + r : x) + 1);
      const y0 = Math.max(0, q & 2 ? y : y - r), y1 = Math.min(h, (q & 2 ? y + r : y) + 1);
      const n = soma(0, x0, y0, x1, y1);
      if (!n) continue;
      const a = soma(1, x0, y0, x1, y1) / n, b = soma(2, x0, y0, x1, y1) / n, c = soma(3, x0, y0, x1, y1) / n;
      const lum = .3 * a + .59 * b + .11 * c, v = soma(4, x0, y0, x1, y1) / n - lum * lum;
      if (v < mv) { mv = v; out[p * 4] = a; out[p * 4 + 1] = b; out[p * 4 + 2] = c; }
    }
  }
  return out;
}

// Escolhe as poucas cores do desenho e junta as que forem parecidas demais.
function escolherCores(px, fundo, k, juntar) {
  const piso = Math.min(k, 3 + Math.floor(k / 4)); // foto de um tom so ainda precisa de algumas cores
  const H = new Map();
  for (let p = 0; p < fundo.length; p++) {
    if (fundo[p]) continue;
    const i = p * 4, key = (px[i] >> 3) << 10 | (px[i + 1] >> 3) << 5 | px[i + 2] >> 3;
    let e = H.get(key);
    if (!e) H.set(key, e = { n: 0, r: 0, g: 0, b: 0 });
    e.n++; e.r += px[i]; e.g += px[i + 1]; e.b += px[i + 2];
  }
  const E = [...H.values()];
  if (!E.length) return [];
  let max = E[0];
  for (const e of E) {
    e.lab = paraOklab(e.r / e.n, e.g / e.n, e.b / e.n); e.v = semSombra(e.lab);
    e.d = Infinity;
    if (e.n > max.n) max = e;
  }
  const C = [max.v];
  while (C.length < k) {
    let m = null, ms = 0;
    for (const e of E) {
      e.d = Math.min(e.d, dist2(e.v, C[C.length - 1]));
      const s = e.d * Math.sqrt(e.n);
      if (s > ms) { ms = s; m = e; }
    }
    if (!m) break;
    C.push(m.v);
  }
  let G = [];
  for (let it = 0; it < 14; it++) {
    G = C.map(() => ({ n: 0, v: [0, 0, 0], lab: [0, 0, 0] }));
    for (const e of E) {
      let m = 0, md = Infinity;
      for (let j = 0; j < C.length; j++) { const d = dist2(e.v, C[j]); if (d < md) { md = d; m = j; } }
      const g = G[m]; g.n += e.n;
      for (let c = 0; c < 3; c++) { g.v[c] += e.v[c] * e.n; g.lab[c] += e.lab[c] * e.n; }
    }
    G.forEach((g, j) => { if (g.n) { g.v = g.v.map(x => x / g.n); g.lab = g.lab.map(x => x / g.n); C[j] = g.v; } });
  }
  G = G.filter(g => g.n);
  for (;;) {
    let a = -1, b = -1, md = (G.length > piso ? juntar : juntar * .45) ** 2;
    for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) {
      const d = dist2(G[i].v, G[j].v);
      if (d < md) { md = d; a = i; b = j; }
    }
    if (a < 0) return G;
    const A = G[a], B = G[b], n = A.n + B.n, mix = q => A[q].map((x, c) => (x * A.n + B[q][c] * B.n) / n);
    G[a] = { n, v: mix('v'), lab: mix('lab') };
    G.splice(b, 1);
  }
}

// Grupos de pontos vizinhos da mesma cor (diagonal conta como vizinho).
function grupos(g, w, h) {
  const id = new Int32Array(w * h).fill(-1), L = [];
  for (let s = 0; s < g.length; s++) {
    if (id[s] >= 0) continue;
    const c = [s]; id[s] = L.length;
    for (let i = 0; i < c.length; i++) {
      const p = c[i], x = p % w, y = (p - x) / w;
      for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) {
        const X = x + dx, Y = y + dy, q = Y * w + X;
        if (X >= 0 && Y >= 0 && X < w && Y < h && id[q] < 0 && g[q] === g[s]) { id[q] = L.length; c.push(q); }
      }
    }
    L.push(c);
  }
  return L;
}

// Tira pontinhos perdidos, mas guarda detalhes de muito contraste (olhos, boca).
function limpar(g, w, h, min, dmcLab) {
  const contraste = (a, b) => a < 0 || b < 0 ? 100 : Math.sqrt(dist2(dmcLab[a], dmcLab[b]));
  const viz = p => { const x = p % w, r = []; if (x) r.push(p - 1); if (x < w - 1) r.push(p + 1); if (p >= w) r.push(p - w); if (p < g.length - w) r.push(p + w); return r; };
  for (let volta = 0; volta < 4 && min > 1; volta++) {
    let mudou = false;
    for (const c of grupos(g, w, h).filter(c => c.length < min).sort((a, b) => a.length - b.length)) {
      const cor = g[c[0]], v = new Map();
      for (const p of c) for (const q of viz(p)) if (g[q] !== cor) v.set(g[q], (v.get(g[q]) || 0) + 1);
      if (!v.size) continue;
      const novo = [...v].sort((a, b) => b[1] - a[1])[0][0];
      if (cor >= 0 && novo >= 0 && c.length > 1 && contraste(cor, novo) > 38) continue;
      for (const p of c) g[p] = novo;
      mudou = true;
    }
    if (!mudou) break;
  }
  if (min > 1) { // arredonda dentes na divisa de tons parecidos
    const a = g.slice();
    for (let p = 0; p < g.length; p++) {
      const n = viz(p).map(q => a[q]);
      for (const c of new Set(n)) if (c !== a[p] && n.filter(z => z === c).length >= 3 && contraste(c, a[p]) < 18) g[p] = c;
    }
  }
  return g;
}

/** px: RGBA de (w*SUB) x (h*SUB). Devolve Int16Array w*h com indice DMC ou VAZIO. */
function converter(px, w, h, o, dmcLab) {
  const W = w * SUB, H = h * SUB;
  const fundo = o.fundo ? acharFundo(px, W, H, o.tolFundo) : new Uint8Array(W * H).map((_, p) => px[p * 4 + 3] < 128 ? 1 : 0);
  const liso = alisar(px, fundo, W, H, o.alisar);
  const G = escolherCores(liso, fundo, o.cores, o.juntar);
  const idx = G.map(c => dmcMaisProximo(c.lab, dmcLab));
  const peso = G.map(c => c.lab[0] < 42 ? 1.5 : 1); // contornos escuros nao somem
  const cache = new Map(), g = new Int16Array(w * h).fill(VAZIO), voto = new Float64Array(G.length + 1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    voto.fill(0);
    for (let j = 0; j < SUB; j++) for (let i = 0; i < SUB; i++) {
      const p = (y * SUB + j) * W + x * SUB + i;
      if (fundo[p]) { voto[G.length]++; continue; }
      const q = p * 4, key = liso[q] << 16 | liso[q + 1] << 8 | liso[q + 2];
      let c = cache.get(key);
      if (c === undefined) {
        const v = semSombra(paraOklab(liso[q], liso[q + 1], liso[q + 2]));
        let md = Infinity;
        G.forEach((e, n) => { const d = dist2(e.v, v); if (d < md) { md = d; c = n; } });
        cache.set(key, c);
      }
      voto[c] += peso[c];
    }
    let m = 0;
    for (let c = 1; c <= G.length; c++) if (voto[c] > voto[m]) m = c;
    const cheio = voto[G.length] <= SUB * SUB / 2;
    if (cheio && m === G.length) { m = 0; for (let c = 1; c < G.length; c++) if (voto[c] > voto[m]) m = c; }
    g[y * w + x] = cheio && G.length ? idx[m] : VAZIO;
  }
  return limpar(g, w, h, o.min, dmcLab);
}

/** alfa: cobertura do texto em (w*s) x (h*s). Diz quais pontos ficam cheios e quanto do traco se perdeu. */
function letrasEmPontos(alfa, w, h, s) {
  const m = new Uint8Array(w * h), W = w * s;
  let tinta = 0, fora = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let a = 0;
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) a += alfa[(y * s + j) * W + x * s + i];
    a /= 255 * s * s;
    m[y * w + x] = a >= .45 ? 1 : 0;
    tinta += a; if (a < .45) fora += a;
  }
  return { m, perda: tinta ? fora / tinta : 0 };
}
const pedacos = (m, w, h) => grupos(m, w, h).filter(c => m[c[0]]).length;

if (typeof module !== 'undefined') module.exports = { SUB, VAZIO, paraOklab, hexRgb, converter, letrasEmPontos, pedacos, grupos };
