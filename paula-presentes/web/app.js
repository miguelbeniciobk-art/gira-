{
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const DMCLAB = DMC.map(d => paraOklab(...hexRgb(d[1]))), porCod = c => DMC.findIndex(d => d[0] === c);
const NIVEIS = [{ cores: 6, juntar: 9, alisar: 5, min: 6 }, { cores: 10, juntar: 6, alisar: 3, min: 4 }, { cores: 20, juntar: 3, alisar: 1, min: 2 }];
const INICIO = { img: 'exemplo', larg: 60, fundo: true, tolFundo: 9, nivel: 0, ...NIVEIS[0], texto: 'Ursinho', fonte: 'Cookie', alt: 14, esp: 0, espaco: 0, corTexto: porCod('321'), pos: 'baixo', dx: 0, dy: 0, tecido: 14, E: {}, troca: {} };
let S = structuredClone(INICIO), volta = [], frente = [], imgs = {}, minhas = [], P = null, cam = {}, cacheImg = {}, cel = 8, modo = 'cruz', ferr = 'ver', lapis = porCod('321'), ajustar = true, nTexto = 0;

/* guardar no aparelho */
const banco = new Promise(r => { try { const q = indexedDB.open('paula-graficos', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => r(q.result); q.onerror = () => r(null); } catch { r(null); } });
const kv = async (modo, f) => { const b = await banco; if (!b) return; return new Promise(r => { try { const t = b.transaction('kv', modo), q = f(t.objectStore('kv')); t.oncomplete = () => r(q?.result); t.onerror = t.onabort = () => r(false); } catch { r(false); } }); };
const guarda = (k, v) => kv('readwrite', s => s.put(v, k)), le = k => kv('readonly', s => s.get(k)), apaga = k => kv('readwrite', s => s.delete(k));
let tGuarda; const salvar = () => { clearTimeout(tGuarda); tGuarda = setTimeout(() => guarda('estado', S), 400); };

/* historico */
const foto = () => JSON.stringify(S);
let base = foto();
function firma() { const n = foto(); if (n === base) return; volta.push(base); if (volta.length > 80) volta.shift(); frente = []; base = n; botoes(); salvar(); }
function anda(de, para) { if (!de.length) return; para.push(base); base = de.pop(); S = JSON.parse(base); campos(); botoes(); salvar(); refaz(true); }
const botoes = () => { $('desfazer').disabled = !volta.length; $('refazer').disabled = !frente.length; };
$('desfazer').onclick = () => anda(volta, frente); $('refazer').onclick = () => anda(frente, volta);
addEventListener('keydown', e => { if (!(e.ctrlKey || e.metaKey) || /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return; const k = e.key.toLowerCase(); if (k === 'z') { e.preventDefault(); e.shiftKey ? anda(frente, volta) : anda(volta, frente); } if (k === 'y') { e.preventDefault(); anda(frente, volta); } });

/* imagem */
function urso() { // exemplo com muita sombra, de proposito
  const c = novoCanvas(600, 640), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 600, 640);
  const bola = (X, Y, a, b, cs, g = 0) => { const q = x.createRadialGradient(X - a * .3, Y - b * .4, a * .05, X, Y, Math.max(a, b) * 1.1); cs.forEach((k, i) => q.addColorStop(i / (cs.length - 1), k)); x.fillStyle = q; x.beginPath(); x.ellipse(X, Y, a, b, g, 0, 7); x.fill(); };
  const M = ['#d9a066', '#b5763c', '#7d4a20'], C = ['#fbe7c4', '#ecca97', '#cfa267'];
  bola(170, 110, 72, 72, M); bola(430, 110, 72, 72, M); bola(170, 112, 40, 40, C); bola(430, 112, 40, 40, C);
  bola(175, 580, 78, 52, M); bola(425, 580, 78, 52, M); bola(300, 470, 170, 140, M); bola(300, 490, 100, 95, C);
  bola(128, 440, 48, 92, M, .5); bola(472, 440, 48, 92, M, -.5); bola(170, 590, 42, 26, C); bola(430, 590, 42, 26, C);
  bola(300, 215, 190, 165, M); bola(300, 270, 92, 68, C);
  bola(222, 190, 21, 25, ['#555', '#1b1210', '#000']); bola(378, 190, 21, 25, ['#555', '#1b1210', '#000']); bola(300, 238, 34, 24, ['#666', '#1b1210', '#000']);
  x.strokeStyle = '#1b1210'; x.lineWidth = 11; x.lineCap = 'round'; x.beginPath(); x.moveTo(300, 260); x.lineTo(300, 284); x.moveTo(258, 288); x.quadraticCurveTo(280, 312, 300, 286); x.quadraticCurveTo(320, 312, 342, 288); x.stroke();
  const L = x.createLinearGradient(0, 360, 0, 430); L.addColorStop(0, '#f0475c'); L.addColorStop(1, '#a50d26'); x.fillStyle = L;
  for (const s of [-1, 1]) { x.beginPath(); x.moveTo(300, 392); x.quadraticCurveTo(300 + s * 50, 335, 300 + s * 105, 350); x.quadraticCurveTo(300 + s * 125, 395, 300 + s * 105, 438); x.quadraticCurveTo(300 + s * 50, 448, 300, 392); x.fill(); }
  bola(300, 392, 26, 28, ['#ff7d8c', '#d01f3c', '#8f0a1f']);
  return c;
}
async function abrirImagem(arq) {
  try {
    const url = URL.createObjectURL(arq), im = new Image(); im.src = url; await im.decode(); URL.revokeObjectURL(url);
    const w0 = im.naturalWidth || 800, h0 = im.naturalHeight || 800, k = Math.min(1, 1400 / Math.max(w0, h0)), c = novoCanvas(w0 * k, h0 * k);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    { const w = Math.min(240, c.width), h = Math.max(1, Math.round(w * c.height / c.width)); S.fundo = fundoLiso(reduz(c, 0, 0, c.width, c.height, w, h), w, h); }
    const id = 'img' + Date.now(); imgs[id] = c; Object.assign(S, { img: id, E: {}, troca: {}, dx: 0, dy: 0 });
    if (S.texto === INICIO.texto) S.texto = ''; // tira o exemplo
    ajustar = true; campos(); firma(); refaz(true);
    for (const v of await kv('readonly', s => s.getAllKeys()) || []) if (String(v).startsWith('img')) apaga(v);
    paraBlob(c, 'image/png').then(b => guarda(id, b));
  } catch { $('infoImagem').textContent = 'Não consegui abrir este arquivo. Tente uma imagem JPG ou PNG.'; }
}
function reduz(src, sx, sy, sw, sh, W, H) { // reduz aos poucos para nao perder detalhe
  let c = novoCanvas(sw, sh); c.getContext('2d').drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
  while (c.width > W * 2 && c.height > H * 2) { const d = novoCanvas(c.width / 2, c.height / 2), x = d.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, d.width, d.height); c = d; }
  const d = novoCanvas(W, H), x = d.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, W, H);
  return x.getImageData(0, 0, W, H).data;
}
function camadaImagem() {
  const src = S.img && imgs[S.img]; if (!src) return null;
  const k = [S.img, S.larg, S.fundo, S.tolFundo, S.cores, S.juntar, S.alisar, S.min].join();
  if (cacheImg.k === k) return cacheImg.v;
  let bx = 0, by = 0, bw = src.width, bh = src.height;
  { // recorta a sobra para a largura escolhida ser a do desenho
    const e = Math.min(1, 320 / Math.max(bw, bh)), w = Math.max(1, Math.round(bw * e)), h = Math.max(1, Math.round(bh * e)), px = reduz(src, 0, 0, bw, bh, w, h);
    const f = S.fundo ? acharFundo(px, w, h, S.tolFundo) : new Uint8Array(w * h).map((_, p) => px[p * 4 + 3] < 128 ? 1 : 0);
    let a = w, b = h, c = -1, d = -1; for (let p = 0; p < f.length; p++) if (!f[p]) { const x = p % w, y = (p - x) / w; a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y); }
    if (c >= a) { bx = a / e; by = b / e; bw = Math.min(src.width - bx, (c - a + 1) / e); bh = Math.min(src.height - by, (d - b + 1) / e); }
  }
  let w = S.larg, h = Math.max(1, Math.round(w * bh / bw)); if (h > 260) { h = 260; w = Math.max(1, Math.round(h * bw / bh)); }
  const v = { w, h, g: converter(reduz(src, bx, by, bw, bh, w * SUB, h * SUB), w, h, S, DMCLAB) };
  cacheImg = { k, v }; return v;
}

/* fontes */
const familia = f => f.startsWith('minha:') ? 'Minha ' + f.slice(6) : f, rotulo = f => f.replace('minha:', ''), pedidas = new Map();
function carregaCss(f) {
  if (f.startsWith('minha:')) return Promise.resolve(true);
  if (!pedidas.has(f)) pedidas.set(f, new Promise(r => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(f).replace(/%20/g, '+') + '&display=swap'; l.onload = () => r(true); l.onerror = () => { l.remove(); pedidas.delete(f); r(false); }; document.head.append(l); }));
  return pedidas.get(f);
}
async function fontePronta(f, t) { if (!await carregaCss(f)) return false; try { return (await document.fonts.load(`40px "${familia(f)}"`, t || 'a')).length > 0; } catch { return false; } }
const medidor = novoCanvas(8, 8).getContext('2d');
function faltam(f, t) { // letras que a fonte nao tem
  const larg = (c, r) => { medidor.font = `200px "${familia(f)}",${r}`; return medidor.measureText(c).width; };
  return [...new Set(t.replace(/\s/g, ''))].filter(c => { const a = larg(c, 'monospace'), b = larg(c, 'serif'); medidor.font = '200px monospace'; const m = medidor.measureText(c).width; medidor.font = '200px serif'; return Math.abs(a - b) > .01 && Math.abs(a - m) < .01 && Math.abs(b - medidor.measureText(c).width) < .01; });
}
function camadaTexto() {
  const linhas = S.texto.replace(/\s+$/, '').split('\n'); if (!linhas.join('').trim()) return null;
  const fam = `"${familia(S.fonte)}",sans-serif`, x = medidor; x.letterSpacing = '0px';
  x.font = `400px ${fam}`; const H = x.measureText('H').actualBoundingBoxAscent || 280;
  let s = 8; const monta = () => {
    const tam = S.alt * s / H * 400; x.font = `${tam}px ${fam}`; if ('letterSpacing' in x) x.letterSpacing = S.espaco * s + 'px';
    const M = linhas.map(l => x.measureText(l || ' ')), sobe = Math.max(...M.map(m => m.actualBoundingBoxAscent)), desce = Math.max(...M.map(m => m.actualBoundingBoxDescent));
    return { tam, M, sobe, desce, larg: Math.max(...M.map(m => m.actualBoundingBoxLeft + m.actualBoundingBoxRight)) };
  };
  let m = monta(); while (s > 2 && (m.larg > 4000 || (m.sobe + m.desce) * linhas.length > 4000)) { s /= 2; m = monta(); }
  const pad = 4 * s, passo = Math.ceil((m.sobe + m.desce) / s + 2) * s, w = Math.ceil((m.larg + 2 * pad) / s), h = Math.ceil((passo * linhas.length + 2 * pad) / s);
  if (w > 700 || h > 500) return { grande: true };
  const cv = novoCanvas(w * s, h * s), c = cv.getContext('2d', { willReadFrequently: true });
  const pinta = t => {
    c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, cv.width, cv.height); c.font = x.font; if ('letterSpacing' in c) c.letterSpacing = S.espaco * s + 'px'; c.lineJoin = c.lineCap = 'round'; c.lineWidth = Math.abs(t) * s;
    const cada = f => linhas.forEach((l, i) => { const q = m.M[i], lw = q.actualBoundingBoxLeft + q.actualBoundingBoxRight; c[f](l, pad + (m.larg - lw) / 2 + q.actualBoundingBoxLeft, Math.round((pad + m.sobe + i * passo) / s) * s); });
    cada('fillText'); if (t > 0) cada('strokeText'); if (t < 0) { c.globalCompositeOperation = 'destination-out'; cada('strokeText'); }
    const d = c.getImageData(0, 0, cv.width, cv.height).data, a = new Uint8Array(cv.width * cv.height); for (let p = 0; p < a.length; p++) a[p] = d[p * 4 + 3]; return a;
  };
  let a = pinta(0), alvo; { const f = new Uint8Array(a.length); for (let p = 0; p < a.length; p++) f[p] = a[p] > 100; alvo = grupos(f, cv.width, cv.height).filter(g => f[g[0]] && g.length > s).length; }
  let auto = 0, r = letrasEmPontos(a, w, h, s); // engrossa ate a letra nao ter falhas
  while (auto < 1.75 && (pedacos(r.m, w, h) > alvo || r.perda > .2)) r = letrasEmPontos(pinta(auto += .25), w, h, s);
  if (S.esp) r = letrasEmPontos(pinta(auto + S.esp / 2), w, h, s);
  let x0 = w, y0 = h, x1 = -1, y1 = -1, area = 0, borda = 0;
  for (let p = 0; p < r.m.length; p++) if (r.m[p]) { const X = p % w, Y = (p - X) / w; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); area++; for (const q of [p - 1, p + 1, p - w, p + w]) if (!r.m[q]) borda++; }
  if (x1 < 0) return null;
  const W = x1 - x0 + 1, HH = y1 - y0 + 1, g = new Uint8Array(W * HH); for (let j = 0; j < HH; j++) for (let i = 0; i < W; i++) g[j * W + i] = r.m[(y0 + j) * w + x0 + i];
  return { w: W, h: HH, g, traco: Math.max(1, 2 * area / borda) };
}

/* junta tudo */
function compor() {
  const I = cam.i, T = cam.t && !cam.t.grande ? cam.t : null, M = 3; let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  const cresce = (x, y, w, h) => { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x + w); d = Math.max(d, y + h); };
  if (I) cresce(0, 0, I.w, I.h);
  let tx = 0, ty = 0;
  if (T) { tx = (I ? Math.round((I.w - T.w) / 2) : 0) + S.dx; ty = (I ? S.pos === 'cima' ? -T.h - 4 : I.h + 4 : 0) + S.dy; cresce(tx, ty, T.w, T.h); }
  const E = Object.entries(S.E).map(([k, v]) => [...k.split(',').map(Number), v]); for (const [x, y, v] of E) if (v >= 0) cresce(x, y, 1, 1);
  if (a === Infinity) { P = null; return; }
  a -= M; b -= M; const w = c + M - a, h = d + M - b, g = new Int16Array(w * h).fill(VAZIO), poe = (x, y, v) => { x -= a; y -= b; if (x >= 0 && y >= 0 && x < w && y < h) g[y * w + x] = v; };
  if (I) for (let p = 0; p < I.g.length; p++) if (I.g[p] >= 0) poe(p % I.w, Math.floor(p / I.w), I.g[p]);
  if (T) for (let p = 0; p < T.g.length; p++) if (T.g[p]) poe(tx + p % T.w, ty + Math.floor(p / T.w), S.corTexto);
  for (const e of E) poe(...e);
  for (let p = 0; p < g.length; p++) if (g[p] >= 0) g[p] = S.troca[g[p]] ?? g[p];
  P = { x0: a, y0: b, w, h, g };
  contar();
}
function contar() {
  const n = new Map(); for (const v of P.g) if (v >= 0) n.set(v, (n.get(v) || 0) + 1);
  // cm de linha por ponto cheio (frente e verso) x fios usados, com 35% de sobra; meada = 8 m de 6 fios
  const lado = 2.54 / S.tecido, porPonto = lado * (2 * Math.SQRT2 + 2) * (S.tecido < 14 ? 3 : 2) * 1.35;
  P.leg = [...n].sort((a, b) => b[1] - a[1]).map(([i, n]) => ({ i, n, meadas: Math.ceil(n * porPonto / 4800) }));
  P.simb = new Map(P.leg.map((l, k) => [l.i, SIMB[k % SIMB.length]])); P.total = P.leg.reduce((s, l) => s + l.n, 0);
  let x0 = P.w, y0 = P.h, x1 = -1, y1 = -1; for (let p = 0; p < P.g.length; p++) if (P.g[p] >= 0) { const x = p % P.w, y = (p - x) / P.w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  P.lw = Math.max(0, x1 - x0 + 1); P.lh = Math.max(0, y1 - y0 + 1);
}
const cm = n => (n * 2.54 / S.tecido).toFixed(1).replace('.', ',');
const resumo = () => `${P.lw} × ${P.lh} pontos · ${cm(P.lw)} × ${cm(P.lh)} cm no Aida ${S.tecido} · ${P.leg.length} cores · ${P.total} pontos`;
async function refaz(texto) {
  cam.i = camadaImagem();
  if (texto) {
    const n = ++nTexto, ok = !S.texto.trim() || await fontePronta(S.fonte, S.texto); if (n !== nTexto) return;
    const f = ok && S.texto.trim() ? faltam(S.fonte, S.texto) : []; cam.t = camadaTexto();
    const av = !ok ? 'Não consegui carregar esta fonte. Confira a internet ou escolha outra.' : f.length ? `Esta fonte não tem: ${f.join(' ')}. Essas letras saíram em outra fonte.` : cam.t?.grande ? 'O texto ficou grande demais. Diminua a altura das letras.' : '';
    $('avisoFonte').textContent = av; $('avisoFonte').hidden = !av;
    $('infoTexto').textContent = cam.t?.w ? `Texto com ${cam.t.w} × ${cam.t.h} pontos, traço de cerca de ${cam.t.traco.toFixed(1).replace('.', ',')} ponto${cam.t.traco >= 1.95 ? 's' : ''}.` : '';
  }
  compor(); if (ajustar && P) { ajustar = false; caber(); } else tela();
  legenda();
}
let tRef, pedeTexto = false; const refazJa = t => { pedeTexto ||= t; clearTimeout(tRef); tRef = setTimeout(() => { const q = pedeTexto; pedeTexto = false; refaz(q); }, 60); };

/* tela */
function tela() {
  const c = $('tela'); $('nada').hidden = !!P; c.hidden = !P; if (!P) { $('medidas').textContent = ''; return; }
  const d = Math.min(window.devicePixelRatio || 1, 2, 5500 / (Math.max(P.w, P.h) * cel)), k = Math.max(1, Math.round(cel * d));
  c.width = P.w * k; c.height = P.h * k; c.style.width = P.w * cel + 'px'; c.style.height = P.h * cel + 'px';
  desenhar(c.getContext('2d'), P, k, modo); $('medidas').textContent = resumo();
}
function caber() { const r = $('rolagem'); if (P) { cel = Math.max(1, Math.min(30, Math.floor(Math.min((r.clientWidth - 24) / P.w, (r.clientHeight - 24) / P.h) * 4) / 4)); tela(); } }
const zoom = k => { const r = $('rolagem'), fx = (r.scrollLeft + r.clientWidth / 2) / r.scrollWidth, fy = (r.scrollTop + r.clientHeight / 2) / r.scrollHeight; cel = Math.max(1, Math.min(40, k > 1 ? Math.max(cel + 1, cel * k) : cel * k)); tela(); r.scrollLeft = fx * r.scrollWidth - r.clientWidth / 2; r.scrollTop = fy * r.scrollHeight - r.clientHeight / 2; };
$('mais').onclick = () => zoom(1.3); $('menos').onclick = () => zoom(1 / 1.3); $('caber').onclick = caber;
$('rolagem').addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15); } }, { passive: false });
let tTam; const olho = new ResizeObserver(() => { clearTimeout(tTam); tTam = setTimeout(caber, 150); }); olho.observe($('rolagem'));
const marca = (id, at, v) => $(id).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset[at] === String(v)));
$('modos').onclick = e => { const m = e.target.dataset.m; if (m) { modo = m; marca('modos', 'm', m); tela(); } };
const usaFerr = f => { ferr = f; marca('ferramentas', 'f', f); $('tela').style.touchAction = f === 'ver' ? 'auto' : 'none'; $('tela').style.cursor = { ver: 'grab', texto: 'move' }[f] || 'crosshair'; };
$('ferramentas').onclick = e => e.target.dataset.f && usaFerr(e.target.dataset.f);
let arr = null;
const ponto = e => { const r = $('tela').getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / cel), Math.floor((e.clientY - r.top) / cel)]; };
function risca(x, y) {
  if (x < 0 || y < 0 || x >= P.w || y >= P.h) return; const v = ferr === 'borracha' ? VAZIO : lapis; P.g[y * P.w + x] = v; pinta(x, y, v);
  const c = $('tela'), k = c.width / P.w, u = c.getContext('2d'); if (!P.simb.has(v) && v >= 0) P.simb.set(v, SIMB[P.simb.size % SIMB.length]); desenhar(u, P, k, modo, x * k, y * k, x, y, 1, 1);
}
// a troca de cor vale por cima dos retoques, entao guarda uma cor que nao esteja trocada
const pinta = (x, y, v) => { if (v >= 0 && S.troca[v] !== undefined) { for (const p of Object.keys(S.troca)) if (+p === v) { congela(v); delete S.troca[p]; } } S.E[(x + P.x0) + ',' + (y + P.y0)] = v; };
function congela(de) { const para = S.troca[de], I = cam.i; if (S.corTexto === de) S.corTexto = para; if (I) for (let p = 0; p < I.g.length; p++) if (I.g[p] === de) { const k = p % I.w + ',' + Math.floor(p / I.w); S.E[k] ??= para; } for (const k in S.E) if (S.E[k] === de) S.E[k] = para; }
$('tela').addEventListener('pointerdown', e => {
  if (!P || e.button) return; const [x, y] = ponto(e);
  if (ferr === 'ver') { if (e.pointerType === 'mouse') arr = { ver: 1, X: e.clientX, Y: e.clientY, l: $('rolagem').scrollLeft, t: $('rolagem').scrollTop }; else return; }
  else if (ferr === 'texto') arr = { X: e.clientX, Y: e.clientY, dx: S.dx, dy: S.dy };
  else if (ferr === 'balde') { if (x < 0 || y < 0 || x >= P.w || y >= P.h) return; const de = P.g[y * P.w + x], f = [y * P.w + x], v = new Uint8Array(P.g.length); v[f[0]] = 1; if (de === lapis) return;
    while (f.length) { const p = f.pop(), X = p % P.w, Y = (p - X) / P.w; pinta(X, Y, lapis); for (const [a, b] of [[X - 1, Y], [X + 1, Y], [X, Y - 1], [X, Y + 1]]) { const q = b * P.w + a; if (a >= 0 && b >= 0 && a < P.w && b < P.h && !v[q] && P.g[q] === de) { v[q] = 1; f.push(q); } } }
    firma(); campos(); compor(); tela(); legenda(); return; }
  else { arr = { x, y }; risca(x, y); }
  $('tela').setPointerCapture(e.pointerId); e.preventDefault();
});
$('tela').addEventListener('pointermove', e => {
  if (!arr) return;
  if (arr.ver) { $('rolagem').scrollLeft = arr.l - e.clientX + arr.X; $('rolagem').scrollTop = arr.t - e.clientY + arr.Y; return; }
  if (ferr === 'texto') { const a = arr.dx + Math.round((e.clientX - arr.X) / cel), b = arr.dy + Math.round((e.clientY - arr.Y) / cel); if (a !== S.dx || b !== S.dy) { S.dx = a; S.dy = b; compor(); tela(); } return; }
  const [x, y] = ponto(e), n = Math.max(Math.abs(x - arr.x), Math.abs(y - arr.y), 1); for (let i = 1; i <= n; i++) risca(Math.round(arr.x + (x - arr.x) * i / n), Math.round(arr.y + (y - arr.y) * i / n)); arr.x = x; arr.y = y;
});
const solta = () => { if (!arr) return; const v = arr.ver; arr = null; if (v) return; firma(); compor(); tela(); legenda(); }; for (const t of ['pointerup', 'pointercancel']) $('tela').addEventListener(t, solta);

/* cores */
const corBtn = (b, i, t) => b.innerHTML = `<i style="background:${cssCor(i)}"></i>${t} ${esc(DMC[i][0])}`;
function legenda() { $('legenda').innerHTML = !P ? '' : P.leg.map(l => `<button data-i="${l.i}"><i style="background:${cssCor(l.i)}"></i><span>${esc(P.simb.get(l.i))}</span><b>${esc(DMC[l.i][0])}</b><div>${esc(DMC[l.i][2])}</div><small>${l.n} pontos<br>${l.meadas} meada${l.meadas > 1 ? 's' : ''}</small></button>`).join(''); }
let aoEscolher; function escolheCor(t, f) { aoEscolher = f; $('tCor').textContent = t; $('buscaCor').value = ''; listaCor(); $('dCor').showModal(); }
const ordem = DMC.map((_, i) => i).sort((a, b) => { const f = i => { const [L, A, B] = DMCLAB[i]; return Math.hypot(A, B) < 2.5 ? -1 : Math.floor((Math.atan2(B, A) + Math.PI) * 3); }; return f(a) - f(b) || DMCLAB[b][0] - DMCLAB[a][0]; });
const limpa = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function listaCor() { const q = limpa($('buscaCor').value.trim()); $('listaCor').innerHTML = ordem.filter(i => !q || limpa(DMC[i][0] + ' ' + DMC[i][2]).includes(q)).map(i => `<button data-i="${i}"><i style="background:${cssCor(i)}"></i><span><b>${esc(DMC[i][0])}</b> ${esc(DMC[i][2])}</span></button>`).join('') || '<p>Nenhuma cor com esse nome.</p>'; }
$('buscaCor').oninput = listaCor;
$('listaCor').onclick = e => { const b = e.target.closest('button'); if (b) { $('dCor').close(); aoEscolher(+b.dataset.i); } };
$('corTexto').onclick = () => escolheCor('Cor do texto', i => { S.corTexto = i; delete S.troca[i]; campos(); firma(); refaz(); });
$('corLapis').onclick = () => escolheCor('Cor do lápis', i => { lapis = i; corBtn($('corLapis'), i, 'Cor'); if (ferr !== 'balde') usaFerr('lapis'); });
$('legenda').onclick = e => { const b = e.target.closest('button'); if (!b) return; const de = +b.dataset.i; escolheCor(`Trocar a linha ${DMC[de][0]}`, para => {
  if (para === de) return; for (const k in S.troca) if (S.troca[k] === de) S.troca[k] = para;
  if (S.troca[de] === undefined) S.troca[de] = para; if (S.troca[para] !== undefined && S.troca[para] !== para) { congela(para); delete S.troca[para]; }
  for (const k in S.E) if (S.E[k] === de) S.E[k] = para; if (S.corTexto === de) S.corTexto = para; campos(); firma(); refaz(); }); };

/* campos */
const faixas = ['larg', 'cores', 'juntar', 'alisar', 'min', 'tolFundo', 'alt', 'esp', 'espaco'];
function rotulos() { for (const f of faixas) { const e = $(f); e.previousElementSibling.textContent = f === 'esp' ? (S.esp ? (S.esp > 0 ? '+' : '−') + Math.abs(S.esp) : 'Automática') : String(S[f]).replace('.', ',') + (e.dataset.u || ''); } }
function campos() {
  for (const f of faixas) $(f).value = S[f]; $('fundo').checked = S.fundo; $('texto').value = S.texto; $('tecido').value = S.tecido; rotulos();
  marca('niveis', 'n', S.nivel); marca('posicao', 'p', S.dx || S.dy ? '' : S.pos); corBtn($('corTexto'), S.troca[S.corTexto] ?? S.corTexto, 'Linha'); corBtn($('corLapis'), lapis, 'Cor');
  $('fonteAtual').textContent = rotulo(S.fonte); $('fonteAtual').style.fontFamily = `"${familia(S.fonte)}",sans-serif`;
  const im = imgs[S.img]; $('opImagem').hidden = $('mini').hidden = !im; $('posicao').hidden = !im;
  $('infoImagem').textContent = S.img === 'exemplo' ? 'Este urso é um exemplo. Coloque a sua imagem.' : im ? 'Imagem original ao lado. Pode trocar quando quiser.' : 'Foto ou desenho. Você também pode arrastar ou colar aqui.';
  if (im) { const k = 96 / Math.max(im.width, im.height), x = $('mini').getContext('2d'); x.clearRect(0, 0, 96, 96); x.drawImage(im, (96 - im.width * k) / 2, (96 - im.height * k) / 2, im.width * k, im.height * k); }
}
for (const f of faixas) { const t = ['alt', 'esp', 'espaco'].includes(f); $(f).oninput = e => { S[f] = +e.target.value; if (f === 'larg') S.E = {}; if (['cores', 'juntar', 'alisar', 'min'].includes(f)) { S.nivel = -1; marca('niveis', 'n', -1); } rotulos(); if (f === 'larg' || f === 'alt') ajustar = true; refazJa(t); }; $(f).onchange = firma; }
if (!('letterSpacing' in medidor)) $('lEspaco').hidden = true;
$('niveis').onclick = e => { const n = e.target.dataset.n; if (n) { Object.assign(S, NIVEIS[n], { nivel: +n }); campos(); firma(); refaz(); } };
$('fundo').onchange = e => { S.fundo = e.target.checked; S.E = {}; ajustar = true; firma(); refaz(); };
$('texto').oninput = e => { S.texto = e.target.value; ajustar = true; refazJa(true); }; $('texto').onchange = firma;
$('posicao').onclick = e => { const p = e.target.dataset.p; if (p) { Object.assign(S, { pos: p, dx: 0, dy: 0 }); ajustar = true; campos(); firma(); refaz(); } };
$('tecido').onchange = e => { S.tecido = +e.target.value; firma(); if (P) { contar(); tela(); legenda(); } };
$('tirarImagem').onclick = () => { Object.assign(S, { img: null, E: {}, troca: {}, dx: 0, dy: 0 }); ajustar = true; campos(); firma(); refaz(); };
$('arqImagem').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) abrirImagem(f); };
addEventListener('dragover', e => { e.preventDefault(); $('solta').classList.add('sobre'); }); addEventListener('dragleave', () => $('solta').classList.remove('sobre'));
addEventListener('drop', e => { e.preventDefault(); $('solta').classList.remove('sobre'); const f = [...e.dataTransfer.files]; const l = f.filter(a => /\.(ttf|otf|woff2?|zip)$/i.test(a.name)); if (l.length) instalar(l); else if (f[0]) abrirImagem(f[0]); });
addEventListener('paste', e => { const f = [...e.clipboardData.files].find(a => a.type.startsWith('image/')); if (f) { e.preventDefault(); abrirImagem(f); } });
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.dataset.fecha !== undefined) d.close(); }));

/* catalogo e instalacao */
const CATS = { bonitas: 'Bonitas', minhas: 'Minhas fontes', manuscritas: 'À mão', decorativas: 'Decorativas', classicas: 'Clássicas', simples: 'Simples', todas: 'Todas' };
let cat = 'bonitas'; const todas = Object.values(FONTES).flat();
const vista = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { vista.unobserve(e.target); const f = e.target.dataset.f; carregaCss(f).then(() => e.target.querySelector('b').style.fontFamily = `"${familia(f)}","Nunito Sans",sans-serif`); } }), { root: $('listaFontes'), rootMargin: '150px' });
function listaFontes() {
  $('cats').innerHTML = Object.entries(CATS).map(([k, v]) => `<button data-c="${k}" aria-pressed="${k === cat}">${v} (${k === 'minhas' ? minhas.length : k === 'todas' ? todas.length + minhas.length : FONTES[k].length})</button>`).join('');
  const q = limpa($('buscaFonte').value.trim()), M = minhas.map(n => 'minha:' + n), L = (q || cat === 'todas' ? [...M, ...todas] : cat === 'minhas' ? M : FONTES[cat]).filter(f => limpa(rotulo(f)).includes(q));
  vista.disconnect(); $('listaFontes').scrollTop = 0;
  $('listaFontes').innerHTML = L.map(f => `<div><button data-f="${esc(f)}" aria-pressed="${f === S.fonte}"><b>${esc(rotulo(f))}</b><small>${esc(rotulo(f))}</small></button>${f.startsWith('minha:') ? `<button class="apaga" data-x="${esc(f.slice(6))}">Apagar</button>` : ''}</div>`).join('') || `<p>${q ? 'Nenhuma fonte com esse nome.' : 'Baixe uma fonte da internet e toque em “Instalar fonte baixada”. Ela fica guardada neste aparelho.'}</p>`;
  $('listaFontes').querySelectorAll('[data-f]').forEach(b => vista.observe(b));
}
$('abrirFontes').onclick = () => { $('dFontes').showModal(); listaFontes(); }; $('buscaFonte').oninput = listaFontes;
$('cats').onclick = e => { if (e.target.dataset.c) { cat = e.target.dataset.c; $('buscaFonte').value = ''; listaFontes(); } };
const usaFonte = f => { S.fonte = f; ajustar = true; campos(); firma(); refaz(true); };
$('listaFontes').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.x) { const n = b.dataset.x; minhas = minhas.filter(m => m !== n); apaga('fonte:' + n); for (const f of document.fonts) if (f.family.replace(/"/g, '') === 'Minha ' + n) document.fonts.delete(f); if (S.fonte === 'minha:' + n) usaFonte('Cookie'); listaFontes(); return; } $('dFontes').close(); usaFonte(b.dataset.f); };
async function abreZip(buf) { // tira as fontes de dentro do ZIP
  const d = new DataView(buf), u = new Uint8Array(buf), r = []; let f = buf.byteLength - 22; while (f >= 0 && d.getUint32(f, true) !== 0x06054b50) f--; if (f < 0) throw new Error('zip');
  let p = d.getUint32(f + 16, true);
  for (let n = d.getUint16(f + 10, true); n-- && d.getUint32(p, true) === 0x02014b50;) {
    const met = d.getUint16(p + 10, true), tam = d.getUint32(p + 20, true), cheio = d.getUint32(p + 24, true), nl = d.getUint16(p + 28, true), nome = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl)), o = d.getUint32(p + 42, true);
    p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
    if (!/\.(ttf|otf|woff2?)$/i.test(nome) || /__MACOSX|(^|\/)\._/.test(nome) || cheio > 4e7) continue;
    const i = o + 30 + d.getUint16(o + 26, true) + d.getUint16(o + 28, true), dados = u.slice(i, i + tam);
    r.push([nome.split('/').pop(), met ? await new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer() : dados.buffer]);
  } return r;
}
async function registra(nome, buf) { const f = new FontFace('Minha ' + nome, buf); await f.load(); for (const v of document.fonts) if (v.family.replace(/"/g, '') === 'Minha ' + nome) document.fonts.delete(v); document.fonts.add(f); if (!minhas.includes(nome)) minhas.unshift(nome); }
async function instalar(arqs) {
  const novas = [], ruins = []; let guardou = true; $('notaFonte').textContent = 'Instalando…';
  for (const a of arqs) { let L; try { const b = await a.arrayBuffer(); L = new Uint8Array(b, 0, 2).join() === '80,75' ? await abreZip(b) : [[a.name, b]]; if (!L.length) ruins.push(a.name); } catch { ruins.push(a.name); continue; }
    for (const [n, b] of L) { const nome = n.replace(/\.\w+$/, '').replace(/["\\_]+/g, ' ').trim() || 'Fonte'; try { await registra(nome, b.slice(0)); novas.push(nome); if (await guarda('fonte:' + nome, b) === false || !await banco) guardou = false; } catch { ruins.push(n); } } }
  $('notaFonte').textContent = [novas.length && `Instalada${novas.length > 1 ? 's' : ''}: ${novas.join(', ')}.`, novas.length && !guardou && 'Este navegador não deixou guardar. Ela vale só até fechar a página.', ruins.length && `Não é uma fonte válida: ${ruins.join(', ')}.`].filter(Boolean).join(' ');
  if (novas.length) { cat = 'minhas'; $('buscaFonte').value = ''; usaFonte('minha:' + novas[0]); } if (!$('dFontes').open) $('dFontes').showModal(); listaFontes();
}
$('arqFonte').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) instalar(f); };

/* baixar */
let baixa = null; try { window.claude?.use?.('downloads').then(d => baixa = d, () => {}); } catch {}
const diz = t => $('andamento').textContent = t;
async function entrega(blob, ext) {
  const nome = ($('nomeArq').value.trim().replace(/[\\/:*?"<>|]+/g, '-') || 'meu-grafico') + '.' + ext;
  if (window.PaulaAndroid) { // aplicativo Android: manda em pedacos
    const id = PaulaAndroid.comeca(nome, blob.type); if (!id) throw new Error('não consegui criar o arquivo');
    for (let p = 0; p < blob.size; p += 393216) { const u = new Uint8Array(await blob.slice(p, p + 393216).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); if (!PaulaAndroid.pedaco(id, btoa(s))) throw new Error('faltou espaço no celular'); }
    if (!PaulaAndroid.termina(id)) throw new Error('não consegui salvar'); diz(`Salvo na pasta Downloads: ${nome}`); return;
  }
  if (baixa) { try { await baixa.save({ filename: nome, data: blob }); diz(`Salvo: ${nome}`); } catch (e) { diz(e.code === 'declined' ? 'Você cancelou o download.' : e.code === 'rate_limited' ? 'Aguarde um pouquinho e tente de novo.' : 'Não foi possível baixar aqui. Abra a página no navegador do computador.'); } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); diz(`Baixando ${nome}`);
}
let filme = null, parar = false, ocupado = false;
$('abrirBaixar').onclick = () => { diz(P ? '' : 'Ainda não há desenho para baixar.'); $('opcoes').hidden = !P; $('pronto').hidden = true; $('dBaixar').showModal(); };
$('dBaixar').addEventListener('close', () => { parar = true; $('filme').pause(); });
$('opcoes').onclick = async e => {
  const b = e.target.closest('button')?.dataset.b; if (!b || ocupado || !P) return; ocupado = true; parar = false; $('pronto').hidden = true; $('opcoes').querySelectorAll('button').forEach(x => x.disabled = true); diz('Preparando…');
  const Q = { ...P, g: P.g.slice() };
  try {
    if (b === 'grafico') await entrega(await jpegGrafico(Q, resumo()), 'jpg');
    if (b === 'bordado') await entrega(await jpegBordado(Q), 'jpg');
    if (b === 'pdf') await entrega(await pdf(Q, resumo(), diz), 'pdf');
    if (b === 'video') { filme = await video(Q, diz, () => parar); if (filme) { if ($('filme').src) URL.revokeObjectURL($('filme').src); $('filme').src = URL.createObjectURL(filme.blob); $('pronto').hidden = false; $('filme').play().catch(() => {}); diz(filme.ext === 'mp4' ? 'Vídeo pronto.' : 'Vídeo pronto, em formato WEBM. Este aparelho não grava MP4.'); } }
  } catch (x) { diz('Não deu certo: ' + x.message + '.'); }
  ocupado = false; $('opcoes').querySelectorAll('button').forEach(x => x.disabled = false);
};
$('salvarVideo').onclick = () => filme && entrega(filme.blob, filme.ext).catch(x => diz('Não deu certo: ' + x.message + '.'));

/* comeco */
(async () => {
  imgs.exemplo = urso();
  try {
    for (const k of await kv('readonly', s => s.getAllKeys()) || []) if (String(k).startsWith('fonte:')) { try { await registra(k.slice(6), (await le(k)).slice(0)); } catch {} }
    const g = await le('estado');
    if (g) { S = { ...S, ...g }; if (S.img && !imgs[S.img]) { const b = await le(S.img); if (b) { const m = await createImageBitmap(b), c = novoCanvas(m.width, m.height); c.getContext('2d').drawImage(m, 0, 0); imgs[S.img] = c; } else S.img = null; } }
  } catch {}
  base = foto(); botoes(); campos(); marca('modos', 'm', modo); usaFerr('ver'); refaz(true);
})();
}
