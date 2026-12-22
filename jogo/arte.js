// Pinturas do jogo. Três origens: a página única traz tudo embutido; em desenvolvimento, lê a pasta arte/; a versão privada soma ARTE_PRIVADA.
// Carta pequena sai da folha da classe (fundo CSS). Imagem grande, profundidade, figura e volume saem do pacote só quando alguém pede.
const Arte = (() => {
  const I = typeof ARTE_INDICE === 'object' ? ARTE_INDICE : { g: {}, r: [] }, PRIV = typeof ARTE_PRIVADA === 'object' ? ARTE_PRIVADA : {}, COLS = 5, T = { img: 0, prof: 1, fig: 2, vol: 3 }, onde = {}, pac = {}, urls = new Map();
  const nomes = Object.keys(CLASSE); nomes.forEach((n, k) => { CLASSE[n].deck.slice(0, 19).forEach((id, i) => { onde[id] = [n, i]; }); onde[CLASSE[n].ficha] = ['Fichas', k]; });
  Object.keys(CLIMAS).forEach((id, i) => { onde[id] = ['Climas', i]; }); Object.keys(CAMPOS).forEach((id, i) => { onde[id] = ['Campos', i]; });
  const acha = id => { const [g, i] = onde[id] || [], G = I.g[g]; return G && G.i[i] ? { G, i, d: G.i[i] } : null; };
  const texto = s => document.getElementById(s)?.textContent, blob = (b, tipo = 'image/webp') => URL.createObjectURL(new Blob([b], { type: tipo }));
  const bytes = t => { const s = atob(t), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); return b; };
  // Cada pedaço começa em múltiplo de 3 bytes, então o trecho em base64 pode ser lido sem abrir o pacote inteiro.
  function pedaco(s, ini, n) { const p = pac[s]; if (!p || !n) return null; return typeof p === 'string' ? bytes(p.slice(ini / 3 * 4, Math.ceil((ini + n) / 3) * 4)).subarray(0, n) : p.subarray(ini, ini + n); }
  // tipo: 'img' (grande), 'prof', 'fig' ou 'vol'. Devolve '' quando não existe.
  function url(id, tipo = 'img') {
    if (PRIV[id]) return PRIV[id][tipo] || ''; const k = id + '|' + tipo; if (urls.has(k)) return urls.get(k);
    const a = acha(id); if (!a || !pac[a.G.s]) return ''; let ini = a.d[0]; for (let j = 0; j < T[tipo]; j++) ini += Math.ceil(a.d[1 + j] / 3) * 3;
    const b = pedaco(a.G.s, ini, a.d[1 + T[tipo]]), u = b ? blob(b) : ''; urls.set(k, u); return u;
  }
  const tem = (id, tipo = 'img') => PRIV[id] ? !!PRIV[id][tipo] : !!acha(id)?.d[1 + T[tipo]];
  const cela = (s, i, cols, lin) => `<i class="pin m-${s}" style="background-size:${cols * 100}% ${lin * 100}%;background-position:${i % cols / (cols - 1) * 100}% ${lin > 1 ? Math.floor(i / cols) / (lin - 1) * 100 : 0}%"></i>`;
  const neutro = f => `<i class="pin neutro" style="--tom:${['#3f5a3c', '#2c5563', '#4b4470', '#6a5136', '#5a3a52', '#6e3524', '#5d4b2c'][f] || '#4a4550'}"></i>`;
  function mini(id) { // carta pequena
    if (PRIV[id]) return `<img src="${PRIV[id].img}" alt="">`; const a = acha(id), d = CARTA[id];
    return a && a.d[1] ? cela(a.G.s, a.i, COLS, a.G.l) : neutro(d?.cl ? CLASSE[d.cl].f : FAMILIAS.findIndex(f => f.campo === id || f.clima === id));
  }
  function retrato(cl) { const id = CLASSE[cl].deck[13], k = nomes.indexOf(cl); return PRIV[id] ? mini(id) : I.r.includes(k) ? cela('retratos', k, 7, 3) : neutro(CLASSE[cl].f); }
  const imagem = u => u ? new Promise(r => { const m = new Image(); m.onload = () => r(m); m.onerror = () => r(null); m.src = u; }) : Promise.resolve(null);
  async function carrega() {
    if (document.readyState === 'loading') await new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true }));
    const S = [...Object.values(I.g).map(g => g.s), ...(I.r.length ? ['retratos'] : [])]; let css = '';
    await Promise.all(S.map(async s => {
      const m = texto('mini-' + s), p = texto('pac-' + s); css += `.m-${s}{background-image:url("${m ? blob(bytes(m)) : `arte/mini-${s}.webp`}")}\n`;
      if (p) pac[s] = p; else if (s !== 'retratos' && location.protocol.startsWith('http') && !m) pac[s] = await fetch(`arte/pac-${s}.bin`).then(r => r.ok ? r.arrayBuffer() : null).then(b => b && new Uint8Array(b)).catch(() => null);
    }));
    for (const e of document.querySelectorAll('.arte-dado')) e.remove(); // os textos já estão guardados em pac
    const e = document.createElement('style'); e.textContent = css; document.head.append(e);
  }
  return { mini, retrato, url, tem, imagem, pronta: carrega() };
})();
