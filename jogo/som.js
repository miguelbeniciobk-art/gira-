// Sons do jogo, todos gerados na hora pelo navegador: nenhum arquivo de áudio.
// criaSons(ctx, efeitos, musica) monta os sons sobre qualquer contexto de áudio, inclusive um de teste; Som é o que o jogo usa.
function criaSons(X, FX, MU) {
  let saida = FX; const com = (v, f) => { const g = X.createGain(); g.gain.value = v; g.connect(FX); saida = g; try { f(); } finally { saida = FX; } }; // f com o volume v
  const branco = X.createBuffer(1, X.sampleRate * 2, X.sampleRate), D = branco.getChannelData(0); for (let i = 0; i < D.length; i++) D[i] = Math.random() * 2 - 1;
  const env = (g, t, dur, vol, at) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, at + .02)); };
  const varre = (p, t, dur, fs) => { p.setValueAtTime(fs[0], t); for (let i = 1; i < fs.length; i++) p.exponentialRampToValueAtTime(fs[i], t + dur * i / (fs.length - 1)); };
  // treme: { f, n } faz o volume pulsar f vezes por segundo (rosnado, zumbido)
  function liga(fonte, t, dur, o) {
    const g = X.createGain(); env(g, t, dur, o.v, o.at ?? .005); let no = fonte;
    if (o.filtro) { const b = X.createBiquadFilter(); b.type = o.filtro; varre(b.frequency, t, dur, o.corte); b.Q.value = o.q ?? .8; no.connect(b); no = b; }
    if (o.treme) { const m = X.createGain(), l = X.createOscillator(), a = X.createGain(); m.gain.value = 1 - o.treme.n / 2; l.frequency.value = o.treme.f; a.gain.value = o.treme.n / 2; l.connect(a).connect(m.gain); l.start(t); l.stop(t + dur + .05); no.connect(m); no = m; }
    no.connect(g).connect(o.para || saida); o.ini === undefined ? fonte.start(t) : fonte.start(t, o.ini); fonte.stop(t + dur + .05);
  }
  const chia = (t, dur, corte, o = {}) => { const s = X.createBufferSource(); s.buffer = branco; s.loop = true; liga(s, t, dur, { v: .3, filtro: 'bandpass', corte, ini: Math.random(), ...o }); };
  const nota = (t, dur, fs, o = {}) => { const s = X.createOscillator(); s.type = o.onda || 'sine'; varre(s.frequency, t, dur, [].concat(fs)); if (o.vib) { const l = X.createOscillator(), a = X.createGain(); l.frequency.value = o.vib[0]; a.gain.value = o.vib[1]; l.connect(a).connect(s.frequency); l.start(t); l.stop(t + dur + .05); } liga(s, t, dur, { v: .2, ...o }); };
  const metal = (t, f, dur, v) => { for (const [k, a] of [[1, 1], [2.76, .6], [5.4, .4], [8.93, .22]]) nota(t, dur / Math.sqrt(k), f * k, { v: v * a, at: .002 }); };
  const baque = (t, v = .6, f = 110) => { nota(t, .32, [f, 38], { v, at: .003 }); chia(t, .1, [900, 200], { v: v * .5, filtro: 'lowpass' }); };
  const sino = (t, f, v = .12, dur = 1.6) => { nota(t, dur, f, { v }); nota(t, dur * .6, f * 2.01, { v: v * .4 }); nota(t, dur * .3, f * 3.9, { v: v * .16 }); };
  const corta = (t, v = .35) => chia(t, .2, [900, 4200, 1300], { v, q: 1.4, at: .05 });
  const rosna = (t, dur, f, v = .3) => nota(t, dur, [f, f * 1.35, f * .7], { onda: 'sawtooth', v, at: .06, filtro: 'lowpass', corte: [500, 1100, 300], treme: { f: 27, n: .9 } });
  const fogo = (t, dur, v = .4) => { chia(t, dur, [250, 1500, 350], { v, filtro: 'lowpass', at: .1, treme: { f: 13, n: .45 } }); chia(t, dur, [1800, 3600, 1500], { v: v * .25, at: .12, treme: { f: 19, n: .8 } }); nota(t, dur, [62, 48], { v: v * .6, at: .1 }); };
  const trovao = (t, v = .5) => { chia(t, .12, [6000, 1500], { v, filtro: 'highpass', at: .001 }); chia(t + .04, 1.6, [420, 70], { v, filtro: 'lowpass', at: .02, treme: { f: 9, n: .7 } }); };
  const bolha = (t, f = 300, v = .16) => nota(t, .12, [f, f * 2.4], { v, at: .01 });

  // Golpe próprio de cada classe. O impacto vem à parte, no instante em que acerta.
  const GOLPE = {
    Elfos(t) { nota(t, .3, [150, 95], { onda: 'triangle', v: .35, at: .002, vib: [38, 12] }); chia(t + .06, .4, [2200, 5200, 2600], { v: .22, q: 6 }); },
    Fadas(t) { [1319, 1568, 1976, 2349, 2637, 3136].forEach((f, i) => sino(t + i * .075, f, .07, .8)); chia(t, .8, [6000, 9500], { v: .06, at: .2 }); },
    Silvanos(t) { for (let i = 0; i < 5; i++) nota(t + i * .11 + Math.random() * .04, .1, [220 + Math.random() * 120, 130], { onda: 'sawtooth', v: .13, filtro: 'bandpass', corte: [700, 420], q: 5 }); chia(t, 1, [90, 240, 80], { v: .55, filtro: 'lowpass', at: .15, treme: { f: 11, n: .6 } }); },
    'Tritões'(t) { chia(t, 1.2, [280, 1900, 420], { v: .45, filtro: 'lowpass', at: .4 }); for (let i = 0; i < 4; i++) bolha(t + .15 + i * .13, 260 + i * 70, .1); },
    Krakens(t) { nota(t, .95, [58, 92, 44], { v: .5, at: .15, vib: [6, 7] }); chia(t, .8, [220, 700, 180], { v: .35, filtro: 'lowpass', at: .2 }); for (let i = 0; i < 6; i++) bolha(t + i * .12, 120 + Math.random() * 160, .16); },
    Nagas(t) { chia(t, .95, [4200, 7500, 5200], { v: .22, q: 1.2, at: .12, treme: { f: 24, n: .4 } }); for (let i = 0; i < 4; i++) bolha(t + .3 + i * .1, 420, .08); },
    'Alienígenas'(t) { for (let i = 0; i < 3; i++) nota(t + i * .16, .26, [1700, 210], { onda: 'square', v: .11, filtro: 'lowpass', corte: [3800, 700] }); nota(t, .7, [180, 420], { v: .16, vib: [31, 60], at: .1 }); },
    'Autômatos'(t) { for (let i = 0; i < 4; i++) metal(t + i * .07, 620 + i * 40, .07, .07); chia(t + .26, .8, [500, 2300, 700], { v: .42, at: .04 }); nota(t + .26, .8, [90, 160], { onda: 'sawtooth', v: .14, filtro: 'lowpass', corte: [500, 900] }); },
    Cronomantes(t) { for (let i = 0; i < 6; i++) metal(t + i * .13, i % 2 ? 1500 : 1150, .06, .09); nota(t + .1, .9, [160, 640], { v: .15, at: .75 }); sino(t + .85, 392, .14, 1.4); },
    Humanos(t) { metal(t, 1900, .25, .05); corta(t + .16); corta(t + .5, .42); },
    'Anões'(t) { chia(t, .3, [300, 1100, 400], { v: .3, at: .16 }); metal(t + .34, 330, .9, .13); baque(t + .34, .45, 95); },
    Gigantes(t) { for (let i = 0; i < 5; i++) baque(t + i * .13 + Math.random() * .04, .3, 70 + Math.random() * 45); chia(t, 1.1, [150, 420, 90], { v: .6, filtro: 'lowpass', at: .1, treme: { f: 16, n: .8 } }); },
    Anjos(t) { [523, 659, 784, 1047].forEach((f, i) => { sino(t + i * .06, f, .1, 1.5); nota(t, 1.2, f / 2, { v: .05, at: .4, vib: [5, 3] }); }); chia(t + .2, .9, [3000, 8000], { v: .05, at: .5 }); },
    'Demônios'(t) { [73, 87, 110].forEach(f => nota(t, 1.2, [f, f * .94], { onda: 'sawtooth', v: .13, at: .25, filtro: 'lowpass', corte: [350, 900, 250], vib: [4, 2] })); fogo(t + .2, 1, .32); },
    'Mortos-Vivos'(t) { for (const k of [1, 1.19]) nota(t, 1.2, [250 * k, 480 * k, 190 * k], { v: .13, at: .3, vib: [6, 16] }); chia(t, 1.1, [500, 1300, 380], { v: .2, q: 5, at: .35 }); },
    'Dragões'(t) { rosna(t, .5, 78, .34); fogo(t + .3, 1.15, .5); },
    Elementais(t) { nota(t, .3, [90, 1400], { onda: 'sawtooth', v: .1, at: .25, filtro: 'highpass', corte: [300, 900] }); trovao(t + .3, .5); },
    'Gênios'(t) { chia(t, 1, [2600, 5200, 2100], { v: .16, at: .3, treme: { f: 7, n: .5 } }); [294, 311, 370, 392, 440, 466, 587].forEach((f, i) => nota(t + i * .085, .5, f * 2, { onda: 'triangle', v: .09 })); },
    Animalescos(t) { rosna(t, .6, 95); corta(t + .4, .32); corta(t + .54, .36); },
    'Híbridos'(t) { rosna(t, .65, 68, .34); nota(t, .5, [420, 760, 380], { onda: 'sawtooth', v: .08, at: .1, filtro: 'bandpass', corte: [1200, 1900], q: 3 }); corta(t + .45, .4); },
    Insetoides(t) { for (const f of [176, 183, 231]) nota(t, 1, [f, f * 1.3, f], { onda: 'sawtooth', v: .09, at: .15, filtro: 'bandpass', corte: [900, 2400, 1000], treme: { f: 43, n: .8 } }); for (let i = 0; i < 5; i++) chia(t + .2 + i * .1, .025, [3500, 2500], { v: .25 }); },
  };
  const DURO = ['Humanos', 'Anões', 'Autômatos'];
  const CLIMA = {
    'Sol Pleno': t => [392, 494, 587, 784].forEach((f, i) => sino(t + i * .12, f, .09, 2)), 'Tempestade': t => { chia(t, 2.4, [2500, 4000, 2500], { v: .1, at: .5 }); trovao(t + .4, .5); }, 'Nevasca': t => chia(t, 2.4, [500, 1500, 420], { v: .34, q: 4, at: .8 }),
    'Névoa': t => { chia(t, 2.4, [260, 420, 240], { v: .3, q: 2, at: 1 }); nota(t, 2.2, [147, 139], { v: .12, at: .9 }); }, 'Lua de Sangue': t => [110, 131, 156].forEach(f => nota(t, 2.4, f, { onda: 'triangle', v: .13, at: .8, vib: [4, 2] })), 'Calor Abrasador': t => fogo(t, 2, .32), 'Chuva de Meteoros': t => { for (let i = 0; i < 3; i++) { nota(t + i * .45, .5, [1900 - i * 300, 170], { v: .1, at: .1 }); baque(t + .48 + i * .45, .42, 80); } },
  };
  const EF = {
    toque: t => { nota(t, .05, [900, 620], { v: .07, at: .002 }); }, vira: t => chia(t, .13, [1500, 3800], { v: .14, at: .03 }),
    poe: t => { chia(t, .12, [2200, 900], { v: .2, at: .01 }); baque(t + .06, .3, 130); }, volta: t => chia(t, .2, [3200, 1100], { v: .16, at: .06 }),
    revela: t => { chia(t, .26, [900, 4200], { v: .16, at: .14 }); sino(t + .13, 587, .09, .8); }, lendaria: t => { chia(t, .5, [400, 4500], { v: .16, at: .35 }); [294, 440, 587, 880].forEach((f, i) => sino(t + .25 + i * .06, f, .12, 1.8)); baque(t + .25, .4, 75); },
    feitico: t => { nota(t, .5, [330, 990], { v: .1, at: .2 }); [784, 988, 1175].forEach((f, i) => sino(t + .15 + i * .06, f, .06, .7)); },
    sobe: t => { nota(t, .16, [523, 784], { onda: 'triangle', v: .12 }); }, desce: t => { nota(t, .22, [330, 196], { onda: 'triangle', v: .15 }); }, morre: t => { chia(t, .6, [1600, 150], { v: .3, filtro: 'lowpass' }); nota(t, .6, [220, 60], { v: .22 }); },
    turno: t => { baque(t, .3, 85); sino(t + .04, 294, .12, 1.6); sino(t + .04, 440, .07, 1.4); }, desempate: t => { for (let i = 0; i < 6; i++) baque(t + i * .13, .25 + i * .06, 80); [220, 294, 349, 440].forEach(f => nota(t + .8, 1.4, f, { onda: 'sawtooth', v: .07, at: .05, filtro: 'lowpass', corte: [1800, 600] })); },
    inicio: t => { [147, 220, 294].forEach(f => nota(t, 1.5, f, { onda: 'sawtooth', v: .1, at: .12, filtro: 'lowpass', corte: [500, 1700, 500] })); baque(t, .45, 75); baque(t + .5, .45, 75); }, reacao: t => { sino(t, 880, .13, .7); sino(t + .14, 1175, .13, .9); }, dobra: t => { for (let i = 0; i < 4; i++) metal(t + i * .07, 2100 + i * 260, .18, .07); },
    tique: t => metal(t, 1250, .05, .13), fimtempo: t => { metal(t, 420, 1.2, .16); metal(t + .22, 420, 1.2, .16); },
    impacto: t => { baque(t, .7, 120); chia(t, .16, [2600, 500], { v: .3 }); }, leve: t => { baque(t, .3, 150); chia(t, .08, [2600, 900], { v: .16 }); }, espada: t => { metal(t, 1050, .5, .16); baque(t, .5, 130); }, bloqueio: t => { metal(t, 540, 1.1, .2); chia(t, .1, [4000, 1500], { v: .25 }); }, queda: t => { baque(t, .5, 90); chia(t, .3, [500, 150], { v: .25, filtro: 'lowpass' }); },
    vitoria: t => { [[0, 294], [.2, 370], [.4, 440], [.62, 587], [1.05, 494], [1.3, 587], [1.55, 740]].forEach(([d, f], i) => { for (const k of [1, .5, 1.498]) nota(t + d, i > 2 && i !== 4 && i !== 5 ? 1.5 : .32, f * k, { onda: 'sawtooth', v: .075, at: .03, filtro: 'lowpass', corte: [900, 2600, 900] }); }); [0, .62, 1.55].forEach(d => baque(t + d, .45, 80)); [1175, 1480, 1760, 2349].forEach((f, i) => sino(t + 1.6 + i * .1, f, .07, 2)); },
    derrota: t => { [[0, 294], [.5, 262], [1, 233], [1.55, 220]].forEach(([d, f], i) => { for (const k of [1, .5, 1.189]) nota(t + d, i === 3 ? 2.2 : .7, f * k, { onda: 'sawtooth', v: .07, at: .1, filtro: 'lowpass', corte: [900, 350] }); }); baque(t + 1.55, .5, 60); },
    empate: t => [294, 392, 440].forEach((f, i) => sino(t + i * .25, f, .14, 2)),
  };

  /* música: harpa, coro grave e tambor, em ré menor. Um compasso por vez, com a melodia sorteada dentro do acorde. */
  const AC = [[146.8, 174.6, 220], [116.5, 146.8, 174.6], [174.6, 220, 261.6], [130.8, 164.8, 196], [146.8, 174.6, 220], [98, 116.5, 146.8], [116.5, 146.8, 174.6], [110, 138.6, 164.8]], ESC = [293.7, 329.6, 349.2, 392, 440, 466.2, 523.3, 587.3];
  let grau = 4;
  function compasso(t, n, partida) { // devolve a duração, em segundos
    const b = partida ? .6 : .78, a = AC[n % 8], fase = n % 16, m = { para: MU }, harpa = (d, f, v) => { nota(t + d, 1.5, f, { ...m, onda: 'triangle', v, at: .004 }); nota(t + d, .5, f * 2, { ...m, v: v * .35, at: .003 }); };
    for (const f of a) for (const k of [.997, 1.004]) nota(t, b * 4 + .9, f * k, { ...m, onda: 'sawtooth', v: .035, at: b * 1.3, filtro: 'lowpass', corte: [260, 620, 260] }); nota(t, b * 4 + .3, a[0] / 2, { ...m, v: .13, at: .3 });
    [0, 1, 2, 1, 2, 1, 2, 1].forEach((i, k) => { if (fase < 12 || k % 2 === 0) harpa(k * b / 2, a[i] * (k > 3 ? 4 : 2), k % 4 ? .05 : .075); });
    if (fase >= 4) for (const d of [[0, 1.5, 2, 3], [0, 1, 2.5], [0, 2, 3, 3.5], [0, 2]][n % 4]) { let g = grau + Math.floor(Math.random() * 5) - 2; g = Math.max(0, Math.min(7, g)); if (d === 0) { const c = a.map(x => { while (x < 290) x *= 2; return x; }); g = ESC.reduce((r, f, i) => c.some(x => Math.abs(x / f - 1) < .01) && Math.abs(i - grau) < Math.abs(r - grau) ? i : r, c.some(x => Math.abs(x / ESC[grau] - 1) < .01) ? grau : 99); if (g === 99) g = 4; } grau = g; nota(t + d * b, b * 1.7, ESC[g], { ...m, v: .07, at: .07, vib: [5, 2.5] }); nota(t + d * b, b * 1.4, ESC[g] * 2, { ...m, v: .013, at: .09 }); }
    if (partida) for (const [d, v] of [[0, .3], [1.5, .13], [2, .22], [3, .13], [3.5, .16]]) { nota(t + d * b, .3, [92, 46], { ...m, v, at: .004 }); chia(t + d * b, .06, [500, 200], { ...m, v: v * .3, filtro: 'lowpass' }); }
    return b * 4;
  }
  // Volumes medidos para todos soarem parecidos.
  const VOL = { Elfos: 1.2, Fadas: 1.9, Silvanos: 5, 'Tritões': 1.6, Krakens: .5, Nagas: 2.6, 'Alienígenas': 1.2, 'Autômatos': 1.7, Humanos: 2.6, 'Anões': .8, 'Demônios': .85, 'Mortos-Vivos': .9, 'Dragões': .85, Elementais: .9, 'Gênios': 2, Animalescos: 1.8, 'Híbridos': 1.7, Insetoides: 3.6, vira: 1.8, volta: 2, revela: 1.5, sobe: 1.6, dobra: 2, tique: 1.4, espada: .8, impacto: .75, Nevasca: 3, 'Calor Abrasador': .9, 'Lua de Sangue': .8 };
  for (const g of [EF, CLIMA, GOLPE]) for (const k of Object.keys(g)) { const f = g[k]; if (VOL[k]) g[k] = t => com(VOL[k], () => f(t)); }
  return { EF, CLIMA, GOLPE, compasso, impacto: (t, cl, final, bloq) => EF[bloq ? 'bloqueio' : !final ? 'leve' : DURO.includes(cl) ? 'espada' : 'impacto'](t) };
}
const Som = (() => {
  const CHS = 'linhagens-som', MODOS = ['tudo', 'efeitos', 'mudo']; let modo = 'tudo', X = null, S = null, fx, mu, mestre, silencio = 0, partida = false, prox = 0, n = 0, fora = false; const ult = {};
  try { const v = localStorage.getItem(CHS); if (MODOS.includes(v)) modo = v; } catch { }
  function abre() { // o navegador só libera o som depois de um toque
    if (modo === 'mudo') return; if (X) { if (X.state !== 'running' && !fora) X.resume().catch(() => { }); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try {
      X = new C(); mestre = X.createDynamicsCompressor(); mestre.threshold.value = -14; mestre.ratio.value = 5; mestre.connect(X.destination); fx = X.createGain(); fx.gain.value = .8; mu = X.createGain(); mu.gain.value = modo === 'tudo' ? .42 : 0;
      const eco = X.createConvolver(), I = X.createBuffer(2, X.sampleRate * 1.8, X.sampleRate), ge = X.createGain(); for (const c of [0, 1]) { const d = I.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2; } eco.buffer = I; ge.gain.value = .3;
      fx.connect(mestre); mu.connect(mestre); fx.connect(eco); mu.connect(eco); eco.connect(ge).connect(mestre); S = criaSons(X, fx, mu); X.resume().catch(() => { });
    } catch { X = S = null; }
  }
  // Voz que narra a história: toca os arquivos em fila e abaixa a música enquanto fala.
  let voz = null, fila = [], aoFim = null; const endVoz = {};
  const urlVoz = k => endVoz[k] ??= (s => s ? URL.createObjectURL(new Blob([Uint8Array.from(atob(s.textContent), c => c.charCodeAt(0))], { type: 'audio/mpeg' })) : document.querySelector('[id^="voz-"]') ? '' : `vozes/${k}.mp3`)(document.getElementById('voz-' + k));
  const volume = () => mu && mu.gain.setTargetAtTime(modo === 'tudo' ? (voz ? .1 : .42) : 0, X.currentTime, .25);
  function proxima() { const k = fila.shift(), u = k && urlVoz(k); if (k && !u) return proxima(); if (!k) { voz = null; volume(); const f = aoFim; aoFim = null; f?.(); return; } const a = voz = new Audio(u); a.onended = a.onerror = () => { if (voz === a) proxima(); }; volume(); if (!fora) a.play().catch(() => { if (voz === a) cala(); }); }
  function cala() { const f = aoFim; fila = []; aoFim = null; if (voz) { voz.onended = voz.onerror = null; voz.pause(); voz = null; } volume(); f?.(); }
  const vivo = () => S && X.state === 'running' && modo !== 'mudo' && !fora && performance.now() > silencio;
  function faz(k, f, min = 70) { if (!vivo() || performance.now() - (ult[k] || -1e9) < min) return; ult[k] = performance.now(); try { f(X.currentTime + .01); } catch { } }
  setInterval(() => { // agenda a música com um pouco de folga
    if (!S || X.state !== 'running' || modo !== 'tudo' || fora) return; if (prox < X.currentTime) prox = X.currentTime + .15; if (prox < X.currentTime + 1.2) prox += S.compasso(prox, n++, partida);
  }, 300);
  const acerta = () => { if (!X) return; if (fora || modo === 'mudo') X.suspend().catch(() => { }); else X.resume().catch(() => { }); volume(); };
  const some = f => { fora = f; if (voz) { if (f) voz.pause(); else voz.play().catch(() => { }); } acerta(); };
  document.addEventListener('visibilitychange', () => some(document.hidden)); for (const e of ['pointerup', 'keydown', 'click']) document.addEventListener(e, abre, true);
  return {
    toca: (k, min) => faz(k, t => S.EF[k](t), min), golpe: cl => faz('golpe', t => S.GOLPE[cl]?.(t)), clima: c => faz('clima', t => S.CLIMA[c]?.(t)), impacto: (cl, final, bloq) => faz(final ? 'imp' : 'imp2', t => S.impacto(t, cl, final, bloq)),
    narra(ks, fim) { cala(); if (modo === 'mudo') return false; abre(); fila = [...ks]; aoFim = fim; proxima(); return !!voz; }, cala, narrando: () => !!voz,
    partida: p => { partida = p; }, some, get modo() { return modo; }, info: () => X && X.state,
    corta() { if (!X) return; silencio = performance.now() + 350; const t = X.currentTime; fx.gain.cancelScheduledValues(t); fx.gain.setTargetAtTime(0, t, .04); fx.gain.setTargetAtTime(.8, t + .4, .05); }, // cena pulada: cala o que ficou no meio
    troca() { modo = MODOS[(MODOS.indexOf(modo) + 1) % 3]; try { localStorage.setItem(CHS, modo); } catch { } if (modo === 'mudo') cala(); abre(); acerta(); return modo; },
  };
})();
window.somFora = Som.some; // o aplicativo avisa quando sai da frente
