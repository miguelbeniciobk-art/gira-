// Desenho do grafico na tela e nos arquivos.
const SIMB = '●■▲♥★◆✚▼○□△♡☆◇✖ABCDEFGHJKLMNPRSTUVXYZ23456789abdefghkmnpqrtuyz#@%&?=+<>'.split('');
const cssCor = i => '#' + DMC[i][1];
const claro = i => { const [r, g, b] = hexRgb(DMC[i][1]); return .3 * r + .59 * g + .11 * b > 140; };
const novoCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

function tom(hex, k) { return 'rgb(' + hexRgb(hex).map(v => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))).join() + ')'; }
function cruz(i, c) { // carimbo de um ponto inteiro
  const t = novoCanvas(c, c), x = t.getContext('2d'), m = c * .16;
  x.lineCap = 'round';
  const perna = (inv, e) => {
    const l = (lw, cor) => { x.lineWidth = lw; x.strokeStyle = cor; x.beginPath(); inv ? (x.moveTo(c - m, m), x.lineTo(m, c - m)) : (x.moveTo(m, m), x.lineTo(c - m, c - m)); x.stroke(); };
    l(c * .37, tom(DMC[i][1], -.28)); l(c * .29, tom(DMC[i][1], e)); if (c >= 12) l(c * .07, tom(DMC[i][1], e + .2));
  };
  perna(false, 0.02); perna(true, .06);
  return t;
}
function pano(x, x0, y0, nx, ny, c) { // tecido Aida
  x.fillStyle = '#fbf8f0'; x.fillRect(x0, y0, nx * c, ny * c);
  if (c < 5) return;
  const r = Math.max(1, c * .1); x.fillStyle = '#d3ccba';
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) x.fillRect(x0 + i * c - r, y0 + j * c - r, 2 * r, 2 * r);
}
/** Desenha a parte (ax,ay,nx,ny) do grafico P com quadradinhos de c pixels a partir de (ox,oy). */
function desenhar(x, P, c, modo, ox = 0, oy = 0, ax = 0, ay = 0, nx = P.w, ny = P.h) {
  const cel = (f) => { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const v = P.g[(ay + j) * P.w + ax + i]; if (v >= 0) f(v, ox + i * c, oy + j * c); } };
  if (modo === 'cruz') {
    pano(x, ox, oy, nx, ny, c);
    if (c < 5) { cel((v, a, b) => { x.fillStyle = cssCor(v); x.fillRect(a, b, c, c); }); return; }
    const cache = {};
    cel((v, a, b) => x.drawImage(cache[v] || (cache[v] = cruz(v, c)), a, b));
    return;
  }
  x.fillStyle = '#fff'; x.fillRect(ox, oy, nx * c, ny * c);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${c * .68}px Arial,sans-serif`;
  cel((v, a, b) => {
    if (modo === 'grafico') { x.fillStyle = cssCor(v); x.fillRect(a, b, c, c); }
    if (c >= 9) { x.fillStyle = modo === 'pb' || claro(v) ? '#111' : '#fff'; x.fillText(P.simb.get(v), a + c / 2, b + c * .54); }
    else if (modo === 'pb') { x.fillStyle = claro(v) ? '#aaa' : '#444'; x.fillRect(a, b, c, c); }
  });
  for (const [passo, cor, lw] of [[1, '#0003', 1], [10, '#111', Math.max(1, c * .1)]]) {
    if (passo === 1 && c < 5) continue;
    x.strokeStyle = cor; x.lineWidth = lw; x.beginPath();
    for (let i = 0; i <= nx; i++) if (!((ax + i) % passo) || (passo > 1 && (i === 0 || i === nx))) { x.moveTo(ox + i * c, oy); x.lineTo(ox + i * c, oy + ny * c); }
    for (let j = 0; j <= ny; j++) if (!((ay + j) % passo) || (passo > 1 && (j === 0 || j === ny))) { x.moveTo(ox, oy + j * c); x.lineTo(ox + nx * c, oy + j * c); }
    x.stroke();
  }
}
function reguas(x, c, ox, oy, ax, ay, nx, ny) {
  x.fillStyle = '#111'; x.font = `600 ${Math.max(12, c * .6)}px Arial,sans-serif`; x.textBaseline = 'middle';
  x.textAlign = 'center'; for (let i = 0; i <= nx; i++) if (!((ax + i) % 10)) x.fillText(ax + i, ox + i * c, oy - Math.max(10, c * .6));
  x.textAlign = 'right'; for (let j = 0; j <= ny; j++) if (!((ay + j) % 10)) x.fillText(ay + j, ox - Math.max(5, c * .3), oy + j * c);
}
function listaCores(x, P, X, Y, larg, u, modo = 'grafico') { // devolve altura usada
  const cols = Math.max(1, Math.floor(larg / (u * 15))), lw = larg / cols, lh = u * 1.9;
  P.leg.forEach((l, n) => {
    const a = X + (n % cols) * lw, b = Y + Math.floor(n / cols) * lh;
    x.fillStyle = modo === 'pb' ? '#fff' : cssCor(l.i); x.fillRect(a, b, u * 1.5, u * 1.5); x.strokeStyle = '#111'; x.lineWidth = 1; x.strokeRect(a, b, u * 1.5, u * 1.5);
    x.fillStyle = modo === 'pb' || claro(l.i) ? '#111' : '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${u}px Arial,sans-serif`; x.fillText(P.simb.get(l.i), a + u * .75, b + u * .8);
    x.fillStyle = '#111'; x.textAlign = 'left'; x.fillText('DMC ' + DMC[l.i][0], a + u * 2, b + u * .45, lw - u * 2.5);
    x.font = `400 ${u * .72}px Arial,sans-serif`; x.fillText(`${DMC[l.i][2]} · ${l.n} pontos · ${l.meadas} meada${l.meadas > 1 ? 's' : ''}`, a + u * 2, b + u * 1.3, lw - u * 2.5);
  });
  return Math.ceil(P.leg.length / cols) * lh;
}
const paraBlob = (c, tipo = 'image/jpeg', q = .92) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('imagem grande demais')), tipo, q));

function jpegGrafico(P, resumo) {
  const c = Math.max(8, Math.min(26, Math.floor(4600 / Math.max(P.w, P.h)))), m = Math.max(44, c * 2);
  const W = Math.max(P.w * c + 2 * m, 900), u = Math.max(18, W / 62), topo = u * 3.4;
  const cols = Math.max(1, Math.floor((W - 2 * m) / (u * 15)));
  const cv = novoCanvas(W, topo + m + P.h * c + m + Math.ceil(P.leg.length / cols) * u * 1.9 + m), x = cv.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
  x.fillStyle = '#b0122c'; x.font = `400 ${u * 1.9}px Cookie,cursive`; x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText('Paula Presentes Gráficos', m, u * 1.5);
  x.fillStyle = '#111'; x.font = `600 ${u * .85}px Arial,sans-serif`; x.fillText(resumo, m, u * 3.2, W - 2 * m);
  const ox = (W - P.w * c) / 2, oy = topo + m;
  desenhar(x, P, c, 'grafico', ox, oy); reguas(x, c, ox, oy, 0, 0, P.w, P.h);
  listaCores(x, P, m, oy + P.h * c + m * .7, W - 2 * m, u);
  return paraBlob(cv);
}
function jpegBordado(P) {
  const c = Math.max(5, Math.min(24, Math.floor(4000 / Math.max(P.w, P.h)))), cv = novoCanvas(P.w * c, P.h * c);
  desenhar(cv.getContext('2d'), P, c, 'cruz');
  return paraBlob(cv);
}

async function pdf(P, resumo, avisa) {
  const W = 1654, H = 2339, m = 90, c = 27, nx = 52, ny = 74, folhas = []; // A4 a 200 dpi
  const px = Math.ceil(P.w / nx), py = Math.ceil(P.h / ny), porFolha = 72, total = px * py + Math.max(1, Math.ceil(P.leg.length / porFolha));
  const folha = async (tit, f) => {
    avisa(`Montando folha ${folhas.length + 1} de ${total}…`);
    const cv = novoCanvas(W, H), x = cv.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.textBaseline = 'middle'; x.textAlign = 'left';
    x.fillStyle = '#b0122c'; x.font = '400 54px Cookie,cursive'; x.fillText('Paula Presentes Gráficos', m, 70);
    x.fillStyle = '#111'; x.textAlign = 'right'; x.font = '600 26px Arial,sans-serif'; x.fillText(tit, W - m, 72);
    f(x);
    folhas.push(new Uint8Array(await (await paraBlob(cv, 'image/jpeg', .9)).arrayBuffer()));
  };
  for (let s = 0; s * porFolha < Math.max(1, P.leg.length); s++) await folha(s ? 'Lista de linhas' : 'Resumo', x => {
    let y = 150;
    if (!s) {
      const k = Math.min((W - 2 * m) / P.w, 760 / P.h), t = novoCanvas(P.w * Math.max(6, Math.ceil(k)), P.h * Math.max(6, Math.ceil(k)));
      desenhar(t.getContext('2d'), P, Math.max(6, Math.ceil(k)), 'cruz');
      x.drawImage(t, (W - P.w * k) / 2, y, P.w * k, P.h * k); y += P.h * k + 50;
      x.fillStyle = '#111'; x.textAlign = 'left'; x.font = '600 28px Arial,sans-serif'; x.fillText(resumo, m, y, W - 2 * m); y += 50;
    }
    listaCores(x, { ...P, leg: P.leg.slice(s * porFolha, (s + 1) * porFolha) }, m, y, W - 2 * m, 26);
  });
  for (let j = 0; j < py; j++) for (let i = 0; i < px; i++) {
    const a = i * nx, b = j * ny, n = Math.min(nx, P.w - a), k = Math.min(ny, P.h - b);
    await folha(`Folha ${j * px + i + 1} de ${px * py} · coluna ${i + 1}, linha ${j + 1}`, x => { desenhar(x, P, c, 'grafico', 125, 190, a, b, n, k); reguas(x, c, 125, 190, a, b, n, k); });
  }
  const te = new TextEncoder(), partes = [], pos = []; let tam = 0;
  const poe = d => { d = typeof d === 'string' ? te.encode(d) : d; partes.push(d); tam += d.length; };
  const obj = (n, ...d) => { pos[n] = tam; poe(n + ' 0 obj\n'); d.forEach(poe); poe('\nendobj\n'); };
  poe('%P' + 'DF-1.4\n');
  obj(1, '<</Type/Catalog/Pages 2 0 R>>');
  obj(2, `<</Type/Pages/Count ${folhas.length}/Kids[${folhas.map((_, i) => 3 + i * 3 + ' 0 R').join(' ')}]>>`);
  folhas.forEach((f, i) => {
    const n = 3 + i * 3, d = 'q 595.28 0 0 841.89 0 0 cm /I Do Q';
    obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</I ${n + 1} 0 R>>>>/Contents ${n + 2} 0 R>>`);
    obj(n + 1, `<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${f.length}>>stream\n`, f, '\nendstream');
    obj(n + 2, `<</Length ${d.length}>>stream\n${d}\nendstream`);
  });
  const xr = tam, N = pos.length;
  poe(`xref\n0 ${N}\n0000000000 65535 f \n` + pos.slice(1).map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('') + `trailer<</Size ${N}/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`);
  return new Blob(partes, { type: 'application/pdf' });
}

/** Grava o bordado sendo feito, uma cor por vez. Leva o tempo do proprio video. */
async function video(P, avisa, parou) {
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw new Error('este aparelho não grava vídeo');
  const tipo = ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
  if (!tipo) throw new Error('este aparelho não grava vídeo');
  const L = 1080, H = 1350, area = 1040, c = Math.max(2, Math.floor(area / Math.max(P.w, P.h))), cv = novoCanvas(L, H), x = cv.getContext('2d');
  const ox = Math.floor((L - P.w * c) / 2), oy = Math.floor(120 + (area - P.h * c) / 2);
  const topo = () => { x.fillStyle = '#b0122c'; x.fillRect(0, 0, L, 110); x.fillStyle = '#fff'; x.font = '400 70px Cookie,cursive'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Paula Presentes Gráficos', L / 2, 58); };
  const rodape = (a, b, i) => {
    x.fillStyle = '#b0122c'; x.fillRect(0, 1170, L, H - 1170); x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillStyle = '#fff';
    if (i !== undefined) { x.fillRect(46, 1206, 108, 108); x.fillStyle = cssCor(i); x.fillRect(52, 1212, 96, 96); x.fillStyle = '#fff'; }
    const t = i === undefined ? 50 : 184; x.font = '800 46px "Nunito Sans",Arial,sans-serif'; x.fillText(a, t, 1236, L - t - 40); x.font = '400 36px "Nunito Sans",Arial,sans-serif'; x.fillText(b, t, 1290, L - t - 40);
  };
  x.fillStyle = '#7f0c1f'; x.fillRect(0, 0, L, H); topo(); pano(x, ox, oy, P.w, P.h, c); rodape('Começando o bordado', `${P.leg.length} cores · ${P.total} pontos`);
  const fluxo = cv.captureStream(30), rec = new MediaRecorder(fluxo, { mimeType: tipo, videoBitsPerSecond: 6e6 }), pedac = [];
  rec.ondataavailable = e => e.data.size && pedac.push(e.data);
  const fim = new Promise((ok, no) => { rec.onstop = ok; rec.onerror = () => no(new Error('a gravação falhou')); });
  const espera = ms => new Promise(r => setTimeout(r, ms));
  rec.start(500);
  try {
    await espera(900);
    const dur = Math.min(26000, Math.max(9000, P.leg.length * 1700));
    for (let n = 0; n < P.leg.length && !parou(); n++) {
      const l = P.leg[n], T = Math.max(500, dur * (.5 / P.leg.length + .5 * l.n / P.total)), pts = [], carimbo = cruz(l.i, c);
      for (let j = 0; j < P.h; j++) for (let k = 0; k < P.w; k++) { const i = j % 2 ? P.w - 1 - k : k; if (P.g[j * P.w + i] === l.i) pts.push(i, j); }
      rodape(`Etapa ${n + 1} de ${P.leg.length} · DMC ${DMC[l.i][0]}`, `${DMC[l.i][2]} · ${l.n} pontos`, l.i);
      avisa(`Gravando etapa ${n + 1} de ${P.leg.length}. Deixe esta tela aberta.`);
      const t0 = performance.now(); let q = 0;
      while (q < pts.length && !parou()) {
        const ate = Math.min(pts.length, Math.ceil((performance.now() - t0) / T * pts.length / 2) * 2);
        for (; q < ate; q += 2) { if (c < 5) { x.fillStyle = cssCor(l.i); x.fillRect(ox + pts[q] * c, oy + pts[q + 1] * c, c, c); } else x.drawImage(carimbo, ox + pts[q] * c, oy + pts[q + 1] * c); }
        await espera(33);
      }
      await espera(250);
    }
    rodape('Bordado pronto', `${P.leg.length} cores · ${P.total} pontos`);
    if (!parou()) await espera(2200);
  } finally { rec.stop(); }
  await fim; fluxo.getTracks().forEach(t => t.stop());
  if (parou()) return null;
  return { blob: new Blob(pedac, { type: tipo.split(';')[0] }), ext: tipo.includes('mp4') ? 'mp4' : 'webm' };
}
