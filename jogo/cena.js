// Cena de duelo por cima da mesa: uma única instância do motor 3D, criada na primeira vez e reaproveitada na partida.
// O motor é o objeto global Duelo3D (veja DUELO em ferramentas/gerar.js); sem ele, nada disto aparece. Cada classe tem um corpo com esqueleto em corpos/.
// Duelo3D.cria(el, { calmo, ritmo, nitidez, aoCair }) devolve: poe(lado, carta, { pronto }), golpe(lado, { perda, bloqueou, morreu }) e tira(lado),
// fim(), pausa(sim), pula(promessa) (corre até o fim sem desenhar), zera(), quadros() (desenhados até agora), nitidez(n) e info().
// Sem WebGL, com a aba oculta, sem figura ou em aparelho lento demais, a cena é pulada e a partida segue na mesa.
const Cena = (() => {
  let D = null, noLugar, falhou = false, caiu = false, quedas = 0, pulo = null, lentas = 0; const el = () => document.getElementById('cena'), LIMITE = 7000, calmo = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  const temMotor = typeof Duelo3D === 'object' && !!window.THREE;
  const CORPO = { Dragões: 'dragao', Humanos: 'rainha', Demônios: 'cavaleiro', Anões: 'anao', Animalescos: 'lobo', 'Mortos-Vivos': 'rei', Anjos: 'serafim', Elfos: 'elfo', Fadas: 'fada', Silvanos: 'silvano', Tritões: 'tritao', Krakens: 'kraken', Nagas: 'naga', Alienígenas: 'alien', Autômatos: 'automato', Cronomantes: 'crono', Gigantes: 'gigante', Elementais: 'elemental', Gênios: 'genio', Híbridos: 'hibrido', Insetoides: 'inseto' }, lidos = {};
  // no arquivo único os corpos vêm como texto na página; no projeto aberto, da pasta corpos/
  const le = k => lidos[k] ??= (async () => { const s = document.getElementById('corpo-' + k); return s ? JSON.parse(s.textContent) : (await fetch(`corpos/${k}.json`)).json(); })().catch(() => { delete lidos[k]; return null; });
  const proprio = q => typeof ARTE_PRIVADA === 'object' && !!ARTE_PRIVADA[q]?.fig; // carta com figura própria usa a figura, não o corpo da classe
  let movs = null; const movimentos = () => movs ??= le('clipes').then(m => { if (!m) { movs = null; throw Error('sem movimentos'); } Boneco3D.movimentos(m); });
  function motor() {
    if (falhou || D) return D;
    try { const g = temMotor && document.createElement('canvas').getContext('webgl'); if (!g) throw 0; g.getExtension('WEBGL_lose_context')?.loseContext(); const eu = D = Duelo3D.cria(el().querySelector('.palco3d'), { calmo: calmo(), ritmo: 1.35, nitidez: 1.5, aoCair: () => { if (D !== eu) return; caiu = true; if (++quedas > 2) falhou = true; if (pulo) pulo(); else encerra(); } }); D.pausa(true); } catch { D = null; falhou = true; }
    return D;
  }
  const vira = im => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(im, 0, 0); return c; };
  // Quem aparece em pé: a própria criatura ou, no caso de uma magia, a lendária da classe com a carta da magia aos pés.
  const quem = id => CARTA[id].magia ? CARTA[id].cl && CLASSE[CARTA[id].cl].deck[13] : id;
  const pode = id => { const q = quem(id); return temMotor && !!q && !falhou && !document.hidden && (!!CORPO[CARTA[q].cl] || Arte.tem(q, 'fig')); };
  async function carta({ id, f }) {
    const d = CARTA[id], q = quem(id), fis = fisicoDe(q), po = porteDe(q), chave = !proprio(q) && CORPO[CARTA[q].cl], corpo = chave ? (await movimentos(), await le(chave)) : null; let [art, fig, vol] = await Promise.all([Arte.imagem(Arte.url(id)), corpo ? null : Arte.imagem(Arte.url(q, 'fig')), corpo ? null : Arte.imagem(Arte.url(q, 'vol'))]); if (!fig && !corpo) return null;
    if (!vol) { vol = document.createElement('canvas'); vol.width = vol.height = 4; const g = vol.getContext('2d'); g.fillStyle = '#777'; g.fillRect(0, 0, 4, 4); } if (!art) { art = document.createElement('canvas'); art.width = 4; art.height = 5; }
    if (po.vira && fig) { fig = vira(fig); vol = vira(vol); po.braco = -po.braco; po.boca = [1 - po.boca[0], po.boca[1]]; }
    const mold = await Arte.imagem('data:image/svg+xml,' + encodeURIComponent(Moldura.svg(Moldura.corDe(d), Moldura.tipo(d), 540, 720, true).replace('viewBox', 'width="540" height="720" viewBox'))); return { mold, corpo, n: id, cl: CARTA[q].cl, c: d.cost, p: d.magia ? '' : f, esc: fis.esc, voa: fis.voa, imp: Math.min(.13, Math.max(.006, Math.log10(fis.peso + 1) * .03 - .03)), alt: txtAlt(fis.alt), peso: txtPeso(fis.peso), m: fis.alt, art, fig, vol, ...po };
  }
  // atacante e alvo: { id, p, f }. p 0 (você) fica à esquerda e p 1 (inimigo) à direita, um de frente para o outro. golpe: null ou { perda, bloqueou, morreu }. lugar: nome do local, que vira o campo de batalha.
  async function mostra(atacante, alvo, golpe, titulo, lugar) {
    if (pulo || !pode(atacante.id) || !motor()) return; const c = el(); let pulou = false; const solta = new Promise(r => { pulo = () => { pulou = true; r(); }; });
    const vigia = setTimeout(() => pulo?.(), LIMITE), oculta = () => { if (document.hidden) pulo?.(); }; document.addEventListener('visibilitychange', oculta); c.onclick = () => pulo?.();
    try {
      const [a, b, fundo, chao] = await Promise.all([carta(atacante), alvo && pode(alvo.id) ? carta(alvo) : null, Arte.imagem(Arte.cenario(lugar)), Arte.imagem(Arte.cenario(lugar, 'chao'))]); if (!a || pulou || falhou) return;
      c.querySelector('p').innerHTML = titulo; if (lugar !== noLugar) { D.cenario(fundo && { fundo, chao }); noLugar = lugar; } c.hidden = false; const L = atacante.p, q0 = D.quadros(), ini = performance.now(); D.pausa(false); if (b) D.poe(1 - L, b, { pronto: true });
      const roteiro = (async () => { await D.poe(L, a); if (pulou) return; if (golpe && b) await D.golpe(L, golpe); else await new Promise(r => setTimeout(r, calmo() ? 900 : 350)); })();
      await Promise.race([roteiro, solta]); const s = (performance.now() - ini) / 1000, fps = (D.quadros() - q0) / s; if (s > 1 && !document.hidden) { if (fps < 14) { lentas++; D.nitidez(1); if (lentas > 2) falhou = true; } else lentas = 0; }
      if (pulou) await D.pula(roteiro);
    } catch (e) { console.warn('cena pulada', e); falhou = true; }
    finally { clearTimeout(vigia); document.removeEventListener('visibilitychange', oculta); pulo = null; c.hidden = true; if (D) { D.pausa(true); D.zera(); D.tira(0); D.tira(1); if (falhou || caiu) encerra(); } }
  }
  function encerra() { const d = D; D = null; caiu = false; noLugar = undefined; pulo?.(); d?.fim(); }
  return { mostra, pode, encerra, pula: () => pulo?.(), info: () => D?.info(), ligada: () => !!pulo };
})();
