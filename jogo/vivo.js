// Cenário vivo: fogo e criaturas voando na capa, e o ar de cada terreno e de cada clima no campo de batalha.
// É só enfeite: as pinturas continuam paradas atrás, e nada aqui toca nas regras. Tudo é desenhado a partir do relógio (sem guardar partículas), em até 30 quadros por segundo.
// Para sozinho com a página oculta ou com uma janela aberta por cima, corta pela metade o que desenha se o aparelho estiver lento e, se continuar lento, para até a próxima abertura.
const Vivo = (() => {
  const CH = 'linhagens-vivo'; let quer = true; try { quer = localStorage.getItem(CH) !== 'nao'; } catch { }
  const calmo = matchMedia('(prefers-reduced-motion:reduce)'), sorte = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }, sen = Math.sin;
  let corte = 1, lentos = 0, vistos = 0, desistiu = false, quadro = 0, ultimo = 0; const palcos = new Map(), manchas = {};
  // Mancha de luz pronta: desenhar imagem é bem mais leve do que criar um degradê por partícula.
  function mancha(cor) { return manchas[cor] ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), d = g.createRadialGradient(16, 16, 0, 16, 16, 16); d.addColorStop(0, `rgba(${cor},1)`); d.addColorStop(.35, `rgba(${cor},.55)`); d.addColorStop(1, `rgba(${cor},0)`); g.fillStyle = d; g.fillRect(0, 0, 32, 32); return c; })(); }
  // n: quantidade; v: subida por segundo, em alturas (negativo desce); x: vento; s: balanço; r: raio em px; o: força; f: forma
  const AR = {
    fogo: { chao: '255,80,20', n: 16, v: .16, x: .01, s: .03, r: [1.6, 4], o: .95, c: ['255,140,40', '255,200,90', '255,80,30'], luz: 1 },
    folhas: { chao: '70,150,50', n: 10, v: -.09, x: .05, s: .07, r: [3, 5.5], o: .95, c: ['150,200,90', '200,190,80', '90,160,80'], f: 'folha' },
    bolhas: { chao: '20,120,190', n: 13, v: .11, x: 0, s: .03, r: [2, 5], o: .8, c: ['170,230,255'], f: 'bolha' },
    estrelas: { chao: '100,80,220', n: 15, v: .015, x: .006, s: .01, r: [2, 4.5], o: 1, c: ['200,190,255', '255,255,255', '140,190,255'], luz: 1, pisca: 3 },
    neve: { chao: '130,170,210', n: 20, v: -.13, x: .03, s: .05, r: [1.6, 3.4], o: .95, c: ['255,255,255'] },
    poeira: { chao: '190,130,60', n: 14, v: .01, x: .14, s: .02, r: [1.5, 3.5], o: .6, c: ['235,205,150', '210,175,120'] },
    almas: { chao: '60,180,140', n: 8, v: .06, x: .01, s: .08, r: [5, 10], o: .6, c: ['150,245,205', '190,160,255'], luz: 1, pisca: 1.2 },
    luzes: { chao: '230,180,90', n: 13, v: .035, x: .01, s: .05, r: [2.4, 5], o: .85, c: ['255,235,160', '255,190,235'], luz: 1, pisca: 2 },
    ambar: { chao: '220,140,20', n: 13, v: .02, x: .03, s: .12, r: [2, 4], o: .9, c: ['255,190,60'], luz: 1, pisca: 6 },
    veneno: { chao: '90,180,40', n: 11, v: .07, x: .01, s: .04, r: [3, 7], o: .55, c: ['150,230,90'], luz: 1 },
    vento: { chao: '110,150,180', n: 12, v: .02, x: .75, s: .02, r: [1, 1.8], o: .5, c: ['220,235,245'], f: 'risco' },
    faiscas: { chao: '90,120,240', n: 12, v: .05, x: .02, s: .1, r: [2, 4], o: 1, c: ['150,210,255', '255,150,60', '140,240,170'], luz: 1, pisca: 7 },
  };
  const LUGAR = {
    'Floresta Ancestral': 'folhas', 'Fossa Abissal': 'bolhas', 'Cratera Estelar': 'estrelas', 'Cidadela de Ferro': 'fogo', 'Catedral do Crepúsculo': 'almas', 'Vulcão Desperto': 'fogo', 'Savana Selvagem': 'poeira', 'Ruínas Silenciosas': 'poeira', 'Olho do Furacão': 'vento', 'Torre dos Ecos': 'almas', 'Pântano Esquecido': 'veneno', 'Trono Vazio': 'almas', 'Abrigo de Pedra': 'poeira', 'Ponte Quebrada': 'vento', 'Arena dos Campeões': 'poeira', 'Espelho d’Água': 'neve', 'Mercado Flutuante': 'luzes', 'Biblioteca Submersa': 'bolhas', 'Portal Instável': 'faiscas', 'Campo de Treino': 'poeira', 'Câmara do Silêncio': 'estrelas', 'Cova Coletiva': 'almas', 'Balança Antiga': 'luzes', 'Nascente Eterna': 'folhas',
    'Cidade de Prata': 'folhas', 'Jardim Encantado': 'luzes', 'Bosque Sagrado': 'folhas', 'Palácio de Coral': 'bolhas', 'Cemitério de Navios': 'bolhas', 'Templo da Serpente': 'veneno', 'Planeta Distante': 'estrelas', 'Fundição Eterna': 'fogo', 'Templo do Tempo': 'estrelas', 'Castelo da União': 'luzes', 'Salão da Forja': 'fogo', 'Pico Gelado': 'neve', 'Palácio das Nuvens': 'luzes', 'Fortaleza Infernal': 'fogo', 'Cemitério sem Paz': 'almas', 'Covil do Tesouro': 'fogo', 'Encontro dos Elementos': 'faiscas', 'Palácio do Oásis': 'poeira', 'Desfiladeiro da Alcateia': 'poeira', 'Laboratório Tomado': 'veneno', 'Colmeia de Âmbar': 'ambar',
  };
  const CEU = { 'Sol Pleno': { ...AR.luzes, n: 14, c: ['255,235,150'], o: .6 }, Nevasca: { ...AR.neve, n: 46, v: -.3, x: .16 }, 'Lua de Sangue': { ...AR.almas, n: 12, c: ['255,70,70'], o: .45 }, 'Calor Abrasador': { ...AR.fogo, n: 24, o: .6 }, Névoa: { n: 9, v: 0, x: .03, s: .02, r: [70, 130], o: .13, c: ['215,225,230'] }, Tempestade: { n: 44, v: -1.9, x: -.22, s: 0, r: [1, 1.5], o: .4, c: ['180,210,240'], f: 'chuva' }, 'Chuva de Meteoros': { n: 5, v: -.5, x: -.4, s: 0, r: [3, 5], o: .95, c: ['255,170,80'], f: 'meteoro', luz: 1 } };
  function ar(g, A, t, X, Y, W, H, k0 = 0) {
    const n = Math.max(2, Math.round(A.n * corte)); g.globalCompositeOperation = A.luz ? 'lighter' : 'source-over';
    for (let k = 0; k < n; k++) {
      const q = k0 + k, a = sorte(q), b = sorte(q + 90), d = .6 + sorte(q + 33) * .8, volta = z => (z % 1.2 + 1.2) % 1.2 - .1, y = volta(b * 1.2 - t * A.v * d), x = volta(a * 1.2 + t * A.x * d) + sen(t * (.5 + d) + q) * A.s, r = A.r[0] + (A.r[1] - A.r[0]) * sorte(q + 21);
      const some = Math.min(1, Math.max(0, Math.min(y, 1 - y) * 6)) * Math.min(1, Math.max(0, Math.min(x, 1 - x) * 8)), o = A.o * some * (A.pisca ? .55 + .45 * sen(t * A.pisca * d + q) : 1); if (o <= .02) continue;
      const px = X + x * W, py = Y + y * H, cor = A.c[q % A.c.length]; g.globalAlpha = o;
      if (A.f === 'folha') { g.fillStyle = `rgb(${cor})`; g.beginPath(); g.ellipse(px, py, r, r * (.25 + .3 * Math.abs(sen(t * 2 * d + q))), t * d + q, 0, 7); g.fill(); }
      else if (A.f === 'bolha') { g.strokeStyle = `rgb(${cor})`; g.lineWidth = 1; g.beginPath(); g.arc(px, py, r, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.fillRect(px - r * .45, py - r * .5, 1.4, 1.4); }
      else if (A.f === 'risco' || A.f === 'chuva' || A.f === 'meteoro') { const c = A.f === 'risco' ? [26, 0] : A.f === 'chuva' ? [3, -17] : [W * .1, -W * .12]; g.strokeStyle = `rgb(${cor})`; g.lineWidth = A.f === 'meteoro' ? 2 : r; g.beginPath(); g.moveTo(px, py); g.lineTo(px + c[0], py + c[1]); g.stroke(); if (A.f === 'meteoro') g.drawImage(mancha(cor), px - r * 2.5, py - r * 2.5, r * 5, r * 5); }
      else { const z = r * (A.luz ? 2.6 : 1.5); g.drawImage(mancha(cor), px - z, py - z, z * 2, z * 2); }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  // ---------- capa ----------
  // Janelas e telhados do castelo na pintura (fração da largura e da altura) e o tamanho de cada fogo.
  const FOGOS = [[.51, .275, 1], [.527, .19, .9], [.447, .3, .8], [.352, .485, 1.1], [.43, .4, .9], [.645, .35, 1.2], [.735, .425, 1.1], [.738, .56, .9], [.775, .47, 1.1], [.862, .475, 1.2], [.225, .465, 1.2]];
  let toque = null; // onde e quando tocaram: solta faíscas e espanta as criaturas
  function criatura(g, x, y, r, bate, lado, o) { // silhueta de um pequeno dragão, com as asas batendo
    g.save(); g.translate(x, y); g.scale(lado * r, r); g.globalAlpha = o; g.fillStyle = '#1a0a0a'; const a = sen(bate) * .75;
    g.beginPath(); g.moveTo(-1.5, .12); g.quadraticCurveTo(-.7, -.1, 0, -.12); g.lineTo(.62, -.2); g.lineTo(.95, -.12); g.lineTo(.62, .02); g.quadraticCurveTo(.1, .26, -.5, .12); g.closePath(); g.fill();
    for (const [s, l] of [[1, 0], [.8, .22]]) { g.beginPath(); g.moveTo(.3 + l, -.08); g.quadraticCurveTo(.1 + l, -.75 * a * s - .3, -.2 + l, -1.35 * a * s - .12); g.quadraticCurveTo(-.35 + l, -.6 * a * s, -.62 + l, -.62 * a * s + .02); g.quadraticCurveTo(-.4 + l, -.2 * a, -.42 + l, .06); g.closePath(); g.fill(); }
    g.restore();
  }
  function capa(g, W, H, t, p) {
    const s = Math.max(W / 900, H / 1600), w = 900 * s, h = 1600 * s, X = (W - w) / 2, Y = (H - h) * (p.larga ? .5 : .08); g.globalCompositeOperation = 'lighter';
    FOGOS.forEach(([fx, fy, z], i) => {
      const bx = X + fx * w, by = Y + fy * h, u = w * .036 * z, treme = .75 + .25 * sen(t * 9 + i * 2) * sen(t * 5.3 + i); g.globalAlpha = .42 * treme; g.drawImage(mancha('255,95,20'), bx - u * 3.6, by - u * 4.6, u * 7.2, u * 7.2); const n = Math.round(22 * corte);
      for (let k = 0; k < n; k++) { // línguas estreitas que sobem, afinam e entortam com o vento
        const f = (t * (.8 + sorte(k + i * 7) * .6) + k / n) % 1, r = u * (.62 - .5 * f) * (.7 + .5 * sorte(k + i)), px = bx + (sorte(k * 3 + i) - .5) * u * 1.7 * (1 - f * .75) + sen(t * 5 + f * 5 + i) * u * .3 * f + f * f * u * .5;
        g.globalAlpha = Math.min(1, f * 8) * (1 - f) * .95; g.drawImage(mancha(f < .25 ? '255,225,130' : f < .55 ? '255,135,35' : '205,45,15'), px - r, by - f * u * 4.6 - r * 2, r * 2, r * 4.4);
      }
    });
    ar(g, { ...AR.fogo, n: 44, r: [.7, 1.9] }, t, X, Y + h * .1, w, h * .75, 500);
    const dt = toque ? t - toque.t : 9, susto = dt < 3 ? Math.max(0, 1 - dt / 3) : 0; g.globalCompositeOperation = 'source-over';
    for (let k = 0; k < 9; k++) { // voam em volta das torres; do lado de trás ficam menores e mais apagadas
      const v = (.22 + sorte(k + 3) * .2) * (k % 3 ? 1 : -1), a = t * v + k * 2.4, raio = .3 + sorte(k + 60) * .17 + susto * .22, fundo = (sen(a) + 1) / 2, x = X + w * (.52 + Math.cos(a) * raio), y = Y + h * (.215 + (k % 5) * .062 + sen(a) * .022 + sen(t * 1.3 + k) * .006 - susto * .05), r = w * (.017 + .019 * fundo) * (k === 4 ? 1.5 : 1);
      criatura(g, x, y, r, t * (7 + (k % 4) + susto * 9) + k, -Math.sign(sen(a) * v) || 1, .5 + .45 * fundo);
    }
    if (dt < 1.1) { g.globalCompositeOperation = 'lighter'; for (let k = 0; k < 26; k++) { const a = sorte(k + 5) * 6.28, d = dt * (60 + sorte(k + 9) * 170), r = 2 + sorte(k) * 4; g.globalAlpha = Math.max(0, 1 - dt / 1.1); g.drawImage(mancha(k % 3 ? '255,170,60' : '255,230,150'), toque.x + Math.cos(a) * d - r, toque.y + sen(a) * d + dt * dt * 120 - r, r * 2, r * 2); } }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  // ---------- mesa e duelo ----------
  function mesa(g, W, H, t, p) {
    p.locais.forEach(([id, x, y, w, h], i) => { const A = AR[LUGAR[id]]; if (!A) return; g.globalCompositeOperation = 'lighter'; // o chão dos dois lados acende na cor do terreno
      for (const [k, fy] of [[0, .16], [1, .84]]) { g.globalAlpha = .3 + .07 * sen(t * 1.4 + i * 1.7 + k); g.drawImage(mancha(A.chao || A.c[0]), x - w * .3, y + h * fy - h * .3, w * 1.6, h * .6); }
      ar(g, { ...A, n: Math.round(A.n * 1.7), r: A.r.map(z => z * 1.35) }, t, x, y, w, h, i * 100); });
    const c = CEU[p.clima]; if (c) ar(g, c, t, 0, 0, W, H, 700); if (p.clima === 'Tempestade') { const r = sen(t * .9) * sen(t * 2.3 + 1); if (r > .86) { g.fillStyle = `rgba(210,225,255,${(r - .86) * 1.3})`; g.fillRect(0, 0, W, H); } }
  }
  function duelo(g, W, H, t, p) { const A = AR[LUGAR[p.lugar]]; if (A) ar(g, { ...A, n: Math.round(A.n * 2.2), r: A.r.map(x => x * 1.5) }, t, 0, 0, W, H, 300); }
  // ---------- laço ----------
  const ligado = () => quer && !calmo.matches && !desistiu;
  function passo(agora) {
    quadro = 0; for (const [c] of palcos) if (!c.isConnected) palcos.delete(c); if (!palcos.size || !ligado() || document.hidden) return; quadro = requestAnimationFrame(passo); if (agora - ultimo < 31) return; ultimo = agora;
    const t0 = performance.now(), aberta = document.querySelector('dialog[open]'); let fez = false;
    for (const [c, p] of palcos) {
      if (p.pausa?.() || (aberta && !p.fora)) continue; const W = c.clientWidth, H = c.clientHeight; if (!W || !H) continue; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; p.mede?.(); }
      const g = c.getContext('2d'); g.clearRect(0, 0, W, H); p.pinta(g, W, H, agora / 1000, p); fez = true;
    }
    if (!fez) return; vistos++; if (performance.now() - t0 > 14) lentos++; if (vistos < 60) return; if (lentos > 25) { if (corte === 1) corte = .5; else { desistiu = true; limpa(); } } vistos = lentos = 0;
  }
  const limpa = () => { for (const [c] of palcos) c.getContext('2d').clearRect(0, 0, c.width, c.height); }, anda = () => { if (!quadro && palcos.size && ligado()) quadro = requestAnimationFrame(passo); };
  function poe(c, p) { palcos.set(c, p); anda(); return c; }
  document.addEventListener('visibilitychange', anda); calmo.addEventListener?.('change', () => { limpa(); anda(); });
  let telaMesa = null; const tela = () => { const c = document.createElement('canvas'); c.className = 'vivo'; c.setAttribute('aria-hidden', 'true'); return c; };
  return {
    LUGAR, AR, CEU, get ligado() { return quer; }, info: () => ({ palcos: palcos.size, corte, desistiu, anda: !!quadro }),
    troca() { quer = !quer; desistiu = false; corte = 1; vistos = lentos = 0; try { localStorage.setItem(CH, quer ? 'sim' : 'nao'); } catch { } if (!quer) limpa(); anda(); return quer; },
    capa(el) { toque = null; const c = tela(); el.append(c); poe(c, { pinta: capa, get larga() { return innerWidth >= 700; } }); el.onpointerdown = e => { const r = c.getBoundingClientRect(); toque = { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() / 1000 }; }; },
    // A mesa é redesenhada a cada jogada, mas o canvas é sempre o mesmo, para a animação não pular.
    mesa(el, locais, clima, pausa) {
      const c = telaMesa ??= tela(); el.append(c); const p = { pinta: mesa, clima, locais: [], pausa, mede: () => { const b = c.getBoundingClientRect(); p.locais = locais.map(([id, e]) => { const r = e.getBoundingClientRect(); return [id, r.left - b.left, r.top - b.top, r.width, r.height]; }); } }; if (ligado()) p.mede(); else c.width = 0; poe(c, p);
    },
    duelo(el, lugar) { let c = el.querySelector('.vivo'); if (!c) { c = tela(); el.append(c); } poe(c, { pinta: duelo, lugar, fora: true, pausa: () => el.hidden }); },
  };
})();
