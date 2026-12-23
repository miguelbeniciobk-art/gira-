// Filme do final: as pinturas com movimento de câmera, no ritmo da narração. Tudo sai de um só número, o progresso p (0 a 1) da cena, então pausar e voltar é só mudar p.
const Filme = (() => {
  const frases = t => t.match(/[^.!?]+[.!?]+[”"]?\s*/g).map(x => x.trim());
  const nome = cl => CLASSE[cl].deck[13].split(',')[0].split(' ').filter(x => x.length > 2 && /^[A-ZÀ-Ú]/.test(x) && !['Rainha', 'Rei', 'Senhor', 'Colosso'].includes(x))[0] || cl;
  const citado = (f, eu) => f.includes(REI) ? REI : Object.keys(CLASSE).find(k => f.includes(CLASSE[k].deck[13].split(',')[0]) || new RegExp(`(^|[^\\wÀ-ÿ])${nome(k)}([^\\wÀ-ÿ]|$)`).test(f)) || Object.keys(CLASSE).find(k => k !== eu && f.includes(k));
  // Movimentos: posição e aproximação no começo e no fim da tomada. x e y vão de -1 a 1 dentro do que sobra da imagem.
  const LARGOS = [[-.9, 0, 1.06, .7, 0, 1.12], [.8, .2, 1.3, -.2, 0, 1.12], [0, .4, 1.1, 0, -.2, 1.35], [-.6, .3, 1.35, .6, .1, 1.2]], RETRATO = [0, .3, 1.02, 0, -.5, 1.22];
  // Uma tomada por frase. A frase que cita um líder mostra a pintura dele (no máximo duas por cena); as outras mostram a guerra.
  function roteiro(cl, i) {
    const c = cenasFinais(cl)[i], F = i < 3 ? [c.t + '.', ...frases(c.txt)] : frases(c.txt), peso = F.map(f => f.length + 9), tot = peso.reduce((a, b) => a + b); let t = 0, lider = 0, n = 0; const vistos = new Set();
    const T = F.map((f, k) => {
      const ini = t, q = k && i < 3 && (lider < 2 || f.includes(REI)) && citado(f, cl); t += peso[k] / tot; let im = c.im, mov = LARGOS[n % 4];
      if (q && !vistos.has(q)) { vistos.add(q); lider++; im = '@' + q; mov = RETRATO; } else if (i === 3) { const meio = k > 0 && k < F.length - 1 && k === Math.floor(F.length / 2); im = meio ? '#' + cl : c.im; mov = meio ? LARGOS[0] : k ? [0, -.5, 1.22, 0, 0, 1] : [0, -.7, 1.36, 0, -.5, 1.16]; } else n++;
      return { f, ini, fim: t, im, mov };
    });
    T.at(-1).fim = 1; return { t: c.t, T, dur: Math.max(8, tot / 14) };
  }
  const fonte = (im, cl) => im[0] === '@' ? Arte.url(CLASSE[im.slice(1)].deck[13]) : im[0] === '#' ? Arte.cenario(TERRENOS[im.slice(1)][0]) : Arte.cena(im) || Arte.cenario(TERRENOS[cl][0]);
  const suave = x => x * x * (3 - 2 * x), sorte = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  // Põe a cena no palco e devolve { pinta(p, seg), dur }. `parado` desliga câmera e faíscas.
  function monta(palco, cl, i, parado) {
    const R = roteiro(cl, i), M = 0.045; palco.innerHTML = R.T.map(x => { const u = fonte(x.im, cl); return `<div class="tomada"><img class="borra" src="${u}" alt=""><img class="arte" src="${u}" alt=""></div>`; }).join('') + '<canvas></canvas>';
    const L = [...palco.querySelectorAll('.tomada')], cv = palco.querySelector('canvas'), g = cv.getContext('2d'), leg = palco.parentNode.querySelector('.legenda'); let frase = -1;
    function pinta(p, seg) {
      const W = palco.clientWidth, H = palco.clientHeight; let agora = R.T.findIndex(x => p < x.fim); if (agora < 0) agora = R.T.length - 1;
      R.T.forEach((x, k) => {
        const op = k > agora ? 0 : k < agora ? (p < R.T[agora].ini + M ? 1 : 0) : k ? Math.min(1, (p - x.ini) / M) : 1, d = L[k]; d.style.opacity = op; d.style.visibility = op ? '' : 'hidden'; if (!op) return; const a = d.lastChild, nw = a.naturalWidth, nh = a.naturalHeight; if (!nw) return;
        const alto = nw < nh && W > H * 1.1, base = alto ? H / nh : Math.max(W / nw, H / nh), q = parado ? 1 : suave(Math.min(1, Math.max(0, (p - x.ini) / (x.fim + M - x.ini)))), v = j => x.mov[j] + (x.mov[j + 3] - x.mov[j]) * q, s = base * (parado ? 1 : v(2)), ox = Math.max(0, (nw * s - W) / 2), oy = Math.max(0, (nh * s - H) / 2);
        d.classList.toggle('alto', alto); a.style.width = nw + 'px'; a.style.transform = `translate(-50%,-50%) translate(${(-v(0) * ox).toFixed(1)}px,${(-v(1) * oy).toFixed(1)}px) scale(${s.toFixed(4)})`;
      });
      if (agora !== frase) { frase = agora; if (leg) leg.textContent = !agora && i < 3 ? '' : R.T[agora].f; } // o título já está escrito em cima
      if (parado) return; const e = Math.min(1.5, devicePixelRatio || 1); if (cv.width !== Math.round(W * e)) { cv.width = Math.round(W * e); cv.height = Math.round(H * e); } g.setTransform(e, 0, 0, e, 0, 0); g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 46; k++) { const v = .05 + sorte(k) * .1, y = 1.1 - (sorte(k + 90) * 1.2 + seg * v) % 1.2, x = sorte(k + 40) + Math.sin(seg * (.4 + sorte(k + 7)) + k) * .03, r = (.8 + sorte(k + 21) * 1.9) * Math.max(1, W / 900), b = Math.max(0, Math.sin(Math.min(1, Math.max(0, y)) * Math.PI)) * (.45 + .4 * Math.sin(seg * 5 + k)); if (b <= 0) continue; g.fillStyle = i === 3 ? `rgba(255,214,130,${b * .8})` : `rgba(255,${120 + sorte(k) * 80 | 0},50,${b})`; g.beginPath(); g.arc(x * W, y * H, r, 0, 7); g.fill(); }
      if (i < 3) { const c = Math.max(0, Math.sin(seg * 1.9) * Math.sin(seg * 5.3)) * .1; g.fillStyle = `rgba(255,110,40,${c})`; g.fillRect(0, 0, W, H); } // clarão do fogo
    }
    return { pinta, dur: R.dur };
  }
  return { roteiro, monta };
})();
