// Filme do final: as pinturas com movimento de câmera, no ritmo da narração. Tudo sai de um só número, o progresso p (0 a 1) da cena, então pausar e voltar é só mudar p.
const Filme = (() => {
  const frases = t => t.match(/[^.!?]+[.!?]+[”"]?\s*/g).map(x => x.trim());
  const nome = cl => CLASSE[cl].deck[13].split(',')[0].split(' ').filter(x => x.length > 2 && /^[A-ZÀ-Ú]/.test(x) && !['Rainha', 'Rei', 'Senhor', 'Colosso'].includes(x))[0] || cl;
  const citado = (f, eu) => f.includes(REI) ? REI : Object.keys(CLASSE).find(k => f.includes(CLASSE[k].deck[13].split(',')[0]) || new RegExp(`(^|[^\\wÀ-ÿ])${nome(k)}([^\\wÀ-ÿ]|$)`).test(f)) || Object.keys(CLASSE).find(k => k !== eu && f.includes(k));
  // Movimentos: posição e aproximação no começo e no fim da tomada. x e y vão de -1 a 1 dentro do que sobra da imagem.
  const LARGOS = [[-.9, 0, 1.06, .7, 0, 1.12], [.8, .2, 1.3, -.2, 0, 1.12], [0, .4, 1.1, 0, -.2, 1.35], [-.6, .3, 1.35, .6, .1, 1.2]], RETRATO = [0, .3, 1.02, 0, -.5, 1.22];
  // Uma tomada por frase. A frase que cita um líder mostra a pintura dele (no máximo duas por cena); as outras mostram a guerra.
  // O final curto tem de 20 a 30 s: o desfile e o trono. O dos Humanos, o principal, conta o final do livro. A história completa passa as quatro cenas narradas.
  const ordem = (cl, longo) => longo ? [0, 1, 2, 3] : cl === 'Humanos' ? ['m', 'b', 3] : ['m', 3];
  // Desfile: as duas guerras e a muralha, com as cartas do deck passando a 1,2 s entre elas.
  function desfile(cl) {
    const D = CLASSE[cl], C = cenasFinais(cl), n = cl === 'Humanos' ? 6 : 3, fila = [...D.deck.slice(0, 13), ...D.novas], L = []; let c = 0, t = 0;
    C.slice(0, 3).forEach((x, k) => {
      L.push({ s: 1.7, im: x.im, mov: LARGOS[k], nome: k < 2 ? x.t.replace(/^.*(contra|sobre) o /, '') : x.t, sub: ['Primeira guerra', 'Segunda guerra', reinoDe(cl).n][k] });
      if (k < 2) for (let q = 0; q < n; q++) { const id = fila[Math.floor(c++ * fila.length / (2 * n))]; L.push({ s: 1.2, im: '=' + id, mov: q % 2 ? [0, -.25, 1.04, 0, -.35, 1.12] : [0, -.35, 1.12, 0, -.25, 1.04], ...ficha(id) }); }
    });
    const dur = L.reduce((a, x) => a + x.s, 0), F = frases(DESFILES[cl]), tot = F.reduce((a, f) => a + f.length + 9, 0); let u = 0; const T = F.map(f => { const ini = u; u += (f.length + 9) / tot; return { f, ini, fim: u }; }); T.at(-1).fim = 1;
    // a legenda troca junto com o corte mais próximo do começo da frase
    const P = L.map(x => { const ini = t / dur, meio = (t + x.s / 2) / dur; t += x.s; return { ...x, ini, fim: t / dur, frase: T.findIndex(y => meio < y.fim) }; }); P.at(-1).fim = 1; return { t: cl, T, P, dur };
  }
  // Final do livro: cada frase tem a sua pintura, com câmera lenta.
  function livro(cl, i) {
    const F = frases(i === 'b' ? LIVRO.txt : FINAIS[cl]), I = i === 'b' ? LIVRO.batalha : LIVRO.paz, tot = F.reduce((a, f) => a + f.length + 9, 0); let t = 0;
    const T = F.map((f, k) => { const ini = t; t += (f.length + 9) / tot; return { f, ini, fim: t, im: I[k], mov: k % 2 ? [0, 0, 1.16, 0, -.3, 1.02] : [0, -.3, 1.02, 0, -.1, 1.16] }; }); T.at(-1).fim = 1;
    return { t: i === 'b' ? LIVRO.t : cl, T, P: T.map((x, k) => ({ ...x, frase: k, ...(i === 3 && !k ? ficha(CLASSE[cl].deck[13]) : {}), fecho: i === 3 && k === T.length - 1 })), dur: Math.max(8, tot / 14) };
  }
  function roteiro(cl, i) {
    if (i === 'm') return desfile(cl); if (cl === 'Humanos' && (i === 'b' || i === 3)) return livro(cl, i);
    const c = cenasFinais(cl)[i], F = i < 3 ? [c.t + '.', ...frases(c.txt)] : frases(c.txt), peso = F.map(f => f.length + 9), tot = peso.reduce((a, b) => a + b); let t = 0, lider = 0, n = 0; const vistos = new Set();
    const T = F.map((f, k) => {
      const ini = t, q = k && i < 3 && (lider < 2 || f.includes(REI)) && citado(f, cl); t += peso[k] / tot; let im = c.im, mov = LARGOS[n % 4];
      if (q && !vistos.has(q)) { vistos.add(q); lider++; im = '@' + q; mov = RETRATO; } else if (i === 3) { const meio = k > 0 && k < F.length - 1 && k === Math.floor(F.length / 2); im = meio ? '#' + cl : c.im; mov = meio ? LARGOS[0] : k ? [0, -.5, 1.22, 0, 0, 1] : [0, -.7, 1.36, 0, -.5, 1.16]; } else n++;
      return { f, ini, fim: t, im, mov };
    });
    T.at(-1).fim = 1; const dur = Math.max(8, tot / 14); return { t: c.t, T, P: planos(cl, i, T, dur), dur };
  }
  // Cada frase vira planos curtos, um corte a cada 2,3 s: a guerra ou o líder citado e depois as cartas do deck, com nome e papel. Na cena do trono, o deck passa em revista a 1,2 s.
  const ficha = id => { const [n, ...r] = id.split(', '); return r.length ? { nome: n, sub: r.join(', ') } : { nome: id, sub: CARTA[id].cl && CLASSE[CARTA[id].cl].deck[13] === id ? 'Líder' : SIMBOLOS[CARTA[id].sim]?.n || CARTA[id].cl }; };
  function planos(cl, i, T, dur) {
    const D = CLASSE[cl], fila = [...D.deck.slice(0, 13), ...D.novas, ...D.deck.slice(14, 19)], P = []; let c = i * 8 % fila.length;
    T.forEach((x, k) => {
      const revista = i === 3 && x.im[0] === '#', calma = i === 3 && !revista, d = (x.fim - x.ini) * dur, n = calma ? 1 : Math.max(1, Math.round(d / (revista ? 1.2 : 2.3))), abre = x.im[0] !== 'f' || i === 3 || k % 2 === 0;
      for (let q = 0; q < n; q++) {
        const a = { ini: x.ini + (x.fim - x.ini) * q / n, fim: x.ini + (x.fim - x.ini) * (q + 1) / n, frase: k };
        if (!q && abre) { P.push({ ...a, im: x.im, mov: x.mov, ...(x.im[0] === '@' ? ficha(CLASSE[x.im.slice(1)].deck[13]) : x.im[0] === '#' ? { nome: TERRENOS[cl][0], sub: 'Terra natal' } : calma && !k ? ficha(D.deck[13]) : {}), fecho: calma && k === T.length - 1 }); continue; }
        const id = fila[c++ % fila.length]; P.push({ ...a, im: '=' + id, mov: P.length % 2 ? [0, -.25, 1.04, 0, -.35, 1.12] : [0, -.35, 1.12, 0, -.25, 1.04], ...ficha(id) });
      }
    });
    P.at(-1).fim = 1; return P;
  }
  const fonte = (im, cl) => im[0] === '=' ? Arte.url(im.slice(1)) : im[0] === '@' ? Arte.url(CLASSE[im.slice(1)].deck[13]) : im[0] === '#' ? Arte.cenario(TERRENOS[im.slice(1)][0]) : Arte.cena(im) || Arte.cenario(TERRENOS[cl][0]);
  const suave = x => x * x * (3 - 2 * x), sorte = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  // Põe a cena no palco e devolve { pinta(p, seg), dur }. Cada corte entra com clarão, desfoque e batida; `parado` desliga câmera, clarão e faíscas.
  function monta(palco, cl, i, parado) {
    const R = roteiro(cl, i), P = R.P; palco.innerHTML = P.map(x => { const u = fonte(x.im, cl); return `<div class="tomada"><img class="borra" src="${u}" alt=""><img class="arte" src="${u}" alt=""></div>`; }).join('') + `<canvas></canvas><div class="clarao"></div>${i === 3 ? `<div class="fecho"><small>Vitória</small><b>${cl}</b></div>` : ''}`;
    const L = [...palco.querySelectorAll('.tomada')], cv = palco.querySelector('canvas'), g = cv.getContext('2d'), luz = palco.querySelector('.clarao'), fecho = palco.querySelector('.fecho'), leg = palco.parentNode.querySelector('.legenda'), cred = palco.parentNode.querySelector('.cred'); let frase = -2, plano = -1, t0 = 0;
    function pinta(p, seg) {
      const W = palco.clientWidth, H = palco.clientHeight; let agora = P.findIndex(x => p < x.fim); if (agora < 0) agora = P.length - 1; const x = P[agora];
      if (agora !== plano) {
        if (plano >= 0) { L[plano].style.visibility = 'hidden'; if (!parado) Som.toca(x.fecho ? 'titulo' : 'corte', 300); } plano = agora; t0 = seg; L[agora].style.visibility = 'visible';
        if (cred) { cred.innerHTML = x.nome ? `<b>${x.nome}</b><i></i><small>${x.sub}</small>` : ''; cred.classList.remove('entra'); void cred.offsetWidth; cred.classList.add('entra'); } if (fecho) fecho.classList.toggle('mostra', !!x.fecho);
      }
      const d = L[agora], a = d.lastChild, nw = a.naturalWidth, nh = a.naturalHeight, k = seg - t0, entra = parado ? 1 : Math.min(1, k / .32);
      if (nw) {
        const alto = nw < nh && W > H * 1.1, base = alto ? H / nh : Math.max(W / nw, H / nh), q = parado ? 1 : suave(Math.min(1, Math.max(0, (p - x.ini) / (x.fim - x.ini)))), v = j => x.mov[j] + (x.mov[j + 3] - x.mov[j]) * q, s = base * (parado ? 1 : v(2) + .1 * (1 - entra) ** 2), ox = Math.max(0, (nw * s - W) / 2), oy = Math.max(0, (nh * s - H) / 2);
        d.classList.toggle('alto', alto); a.style.width = nw + 'px'; a.style.transform = `translate(-50%,-50%) translate(${(alto ? W * .5 - nw * s * .5 : -v(0) * ox).toFixed(1)}px,${(-v(1) * oy).toFixed(1)}px) scale(${s.toFixed(4)})`; a.style.filter = entra < 1 ? `blur(${(12 * (1 - entra)).toFixed(1)}px)` : '';
      }
      luz.style.opacity = agora ? (.62 * (1 - entra) ** 2).toFixed(3) : 0;
      if (x.frase !== frase) { frase = x.frase; if (leg) leg.textContent = !frase && i < 3 && R.T[0].im ? '' : R.T[frase].f; } // o título já está escrito em cima
      if (parado) return; const e = Math.min(1.5, devicePixelRatio || 1); if (cv.width !== Math.round(W * e)) { cv.width = Math.round(W * e); cv.height = Math.round(H * e); } g.setTransform(e, 0, 0, e, 0, 0); g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 46; k++) { const v = .05 + sorte(k) * .1, y = 1.1 - (sorte(k + 90) * 1.2 + seg * v) % 1.2, x = sorte(k + 40) + Math.sin(seg * (.4 + sorte(k + 7)) + k) * .03, r = (.8 + sorte(k + 21) * 1.9) * Math.max(1, W / 900), b = Math.max(0, Math.sin(Math.min(1, Math.max(0, y)) * Math.PI)) * (.45 + .4 * Math.sin(seg * 5 + k)); if (b <= 0) continue; g.fillStyle = i === 3 ? `rgba(255,214,130,${b * .8})` : `rgba(255,${120 + sorte(k) * 80 | 0},50,${b})`; g.beginPath(); g.arc(x * W, y * H, r, 0, 7); g.fill(); }
      if (i !== 3) { const c = Math.max(0, Math.sin(seg * 1.9) * Math.sin(seg * 5.3)) * .1; g.fillStyle = `rgba(255,110,40,${c})`; g.fillRect(0, 0, W, H); } // clarão do fogo
    }
    return { pinta, dur: R.dur };
  }
  return { roteiro, monta, ordem };
})();
