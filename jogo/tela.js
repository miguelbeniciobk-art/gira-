'use strict'; // as funções deste bloco não podem vazar e cobrir as de regras.js
{
const $ = s => document.querySelector(s), app = $('#app'), dlg = $('#dlg'), CH = 'linhagens-v3';
let lido = null; try { lido = JSON.parse(localStorage.getItem(CH)); } catch { }
const salvo = limpaSalvo(lido);
const guarda = () => { try { localStorage.setItem(CH, JSON.stringify(salvo)); } catch { } };
let G = null, plano = [], sel = null, info = null, ocupado = false, antes = {}, rodada = 0, hist = false, vista = 'inicio', filtro = { cl: '', ty: '', sb: '' }, par2 = null;
const espera = ms => new Promise(r => setTimeout(r, ms));
const nomes = Object.keys(CLASSE);
// Deck salvo de cada classe principal: { al: aliada, ids: [nomes] }
const deckDe = cl => salvo.decks[cl] || { al: '', ids: [...CLASSE[cl].deck] };
const img = Arte.mini, retrato = Arte.retrato;
// Preferência deste aparelho. Completas: cena em 3D nas jogadas; rápidas: só lendárias e destruições; desligadas: tudo na mesa.
const CHA = 'linhagens-anim', ANIM = ['completas', 'rápidas', 'desligadas']; let anim = ANIM[0]; try { anim = ANIM.find(x => x === localStorage.getItem(CHA)) || anim; } catch { }
const botaoAnim = () => `<button class="sec" data-a="anim">Animações: ${anim}</button><button class="sec" data-a="vivo">Cenário animado: ${Vivo.ligado ? 'ligado' : 'desligado'}</button>`;

// Relógio de cada turno, em segundos, e da janela de reação. Entre duas pessoas ele vale sempre; contra o computador dá para desligar.
const TEMPO = 40, CHR = 'linhagens-relogio'; let comRelogio = true; try { comRelogio = localStorage.getItem(CHR) !== 'nao'; } catch { }
const NOMESOM = { tudo: 'ligado', efeitos: 'sem música', mudo: 'desligado' }, botaoSom = () => `<button class="sec" data-a="som">Som: ${NOMESOM[Som.modo]}</button>`;
const iconeSom = () => `<button class="isom" data-a="som" aria-label="Som: ${NOMESOM[Som.modo]}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>${Som.modo === 'mudo' ? '<path d="M16 9l5 6m0-6l-5 6"/>' : `<path d="M16 9.5q2 2.5 0 5"/>${Som.modo === 'tudo' ? '<path d="M18.5 7q4 5 0 10"/>' : ''}`}</svg></button>`;
const CHD = 'linhagens-dicas'; let comDicas = true; try { comDicas = localStorage.getItem(CHD) !== 'nao'; } catch { }
const botaoDicas = () => `<button class="sec" data-a="dicas">Dicas: ${comDicas ? 'ligadas' : 'desligadas'}</button>`;
// A conta da dica só é refeita quando a mão, o plano ou o turno mudam.
let dicaMemo = { k: '', v: null };
function dicaAgora(S, plano) {
  if (!comDicas || S.turno > TURNOS) return null; const k = [S.uid, S.id, S.turno, S.p[0].mao.map(c => c.uid), plano.map(x => x.uid + '.' + x.l)].join('|');
  if (dicaMemo.k !== k) { let v = null; try { v = Dicas.melhorPar(S, plano); } catch (e) { console.error(e); } dicaMemo = { k, v }; } return dicaMemo.v;
}
const txtDica = (S, d) => `<b class="cb">Combina:</b> ${d.por ? `<b>${d.na}</b> com <b>${d.nb}</b>, que já está em ${S.loc[d.l].id}: ${d.por}.` : `jogue <b>${d.na}</b> e depois <b>${d.nb}</b> em ${S.loc[d.l].id}. Juntas valem ${d.g} a mais.`} `;
const botaoRel = () => `<button class="sec" data-a="rel">Relógio: ${comRelogio ? 'ligado' : 'desligado'}</button>`;

const chipCombo = (v, lado) => v.length ? `<span class="cbz ${lado}" aria-label="${v.map(i => COMBOS[i].n).join(' e ')}">${v.map(i => doisSimb(COMBOS[i])).join('')}</span>` : '';
// Símbolo da carta (Guerreiro, Guardião ou Magia) na cor do reino dela.
const svgSimb = i => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${SIMBOLOS[i].d}"/></svg>`;
const corReino = d => d.rn === undefined ? '#d8cfae' : COMBOS[d.rn].cor;
const simb = d => d.sim === undefined ? '' : `<span class="sb" style="--r:${corReino(d)}">${svgSimb(d.sim)}</span>`;
const doisSimb = c => c.s.map(i => `<span class="sb" style="--r:${c.cor}">${svgSimb(i)}</span>`).join('');
const nomeSimb = d => d.sim === undefined ? '' : `, ${SIMBOLOS[d.sim].n}`;
const explicaCombo = c => `<b>${c.n}</b> (Reino ${c.reino === 'Bravio' ? 'Bravio' : c.reino === 'Aurora' ? 'da Aurora' : 'do Abismo'}): ${pedeCombo(c)} do reino no mesmo local. Resultado: ${txtCombo(c)}.`;
// O local como fica com as cartas que você já pôs neste turno.
function comPlano(S, l, plano) {
  const L = S.loc[l], P = plano.filter(x => x.l === l).map(x => S.p[0].mao.find(c => c.uid === x.uid)).filter(Boolean), M = L.mag || [0, 0];
  return { lado: [[...L.lado[0], ...P.filter(c => !CARTA[c.id].magia)], L.lado[1]], mag: [P.reduce((m, c) => { const d = CARTA[c.id]; return d.magia && d.rn !== undefined ? m | 1 << d.rn : m; }, M[0]), M[1]] };
}
const maiorPal = id => Math.max(...id.split(/[ -]/).map(p => p.length));
function cartaH(id, o = {}) {
  const d = CARTA[id], base = o.base ?? d.p, f = o.f ?? base, cu = o.custo ?? d.cost;
  return `<button class="carta ${Moldura.classe(d)} ${d.ty} ${(o.cls || '') + (o.esc ? ' esc' : '')}" ${o.at || ''} aria-label="${id}, custo ${cu}${d.magia ? ', ' + d.ty : ', força ' + f}${nomeSimb(d)}${o.esc ? ', com Escudo' : ''}"><span class="im">${img(id)}</span><span class="c">${cu}</span>${simb(d)}${d.magia ? '' : `<span class="f ${f > d.p ? 'mais' : f < d.p ? 'menos' : ''}">${f}</span>`}<span class="n" style="--l:${maiorPal(id)}">${id}</span></button>`;
}
// Criatura na mesa: a própria carta, com a força e os sinais do que está acontecendo com ela.
function peca(x, f, o = {}) {
  const d = CARTA[x.id], sn = [x.ven && ['ven', x.ven, `, envenenada ${x.ven}`], x.marca && ['mar', '◎', ', marcada'], x.mudo && ['mud', '✕', ', sem habilidade']].filter(Boolean);
  return `<button class="peca ${Moldura.classe(d)} ${d.ty} ${x.esc ? 'esc' : ''} ${o.cls || ''}" ${o.at || ''} data-uid="${x.uid}" aria-label="${x.id}, força ${f}${nomeSimb(d)}${x.esc ? ', com Escudo' : ''}${sn.map(s => s[2]).join('')}"><span class="im">${img(x.id)}</span>${simb(d)}<span class="nome">${x.id}</span><span class="f ${f > d.p ? 'mais' : f < d.p ? 'menos' : ''}">${f}</span>${sn.length ? `<span class="sinais" aria-hidden="true">${sn.map(s => `<i class="${s[0]}">${s[1]}</i>`).join('')}</span>` : ''}${o.custo === undefined ? '' : `<span class="c">${o.custo}</span><span class="volta" aria-hidden="true">✕</span>`}${o.dif ? `<span class="dif ${o.dif > 0 ? 'mais' : 'menos'}">${o.dif > 0 ? '+' : ''}${o.dif}</span>` : ''}</button>`;
}
// Escolhe colunas e tamanho para as cartas ocuparem o espaço que existir, na mesa e na mão.
function arruma() {
  if (!$('.mesa')) return; const lug = [...app.querySelectorAll('.lugar')], L = $('.locais'); L.style.removeProperty('--hl'); L.style.setProperty('--hl', Math.max(...lug.map(e => e.offsetHeight)) + 'px');
  const lados = [...app.querySelectorAll('.lado')]; for (const e of lados) { e.style.removeProperty('--larg'); e.classList.remove('sobre'); } const W = lados[0].clientWidth - 2, alt = [0, 1].map(k => Math.min(...lados.filter(e => e.classList.contains('ini') == k).map(e => e.clientHeight - (k ? 0 : 9))));
  for (const e of lados) { // vale o formato em que as cartas ficam maiores; as fileiras podem se sobrepor um pouco, sem cobrir a força
    const H = alt[+e.classList.contains('ini')], n = Math.max(2, e.children.length); let m = { w: 0 }; for (let c = 1; c <= 4; c++) { const q = Math.ceil(n / c), w = Math.min(W / c, H / (1 + (q - 1) * .58) / 1.2, 150); if (w > m.w + 1) m = { w, c, q }; } if (e.children.length === 1) m = { w: Math.min(W * .92, H / 1.2, 150, m.w * 1.7), c: 1, q: 1 }; const junto = m.w * 1.2 * m.q > H + 1; e.classList.toggle('sobre', junto); e.style.setProperty('--sob', junto ? Math.ceil((m.w * 1.2 * m.q - H) / (m.q - 1)) + 'px' : '0px'); [...e.children].forEach((x, i) => { x.style.zIndex = junto ? e.classList.contains('ini') ? 1 + i : 20 - i : ''; });
    e.style.setProperty('--w', Math.floor(m.w - 4) + 'px'); e.classList.toggle('comnome', m.w >= 104); e.classList.toggle('mini', m.w < 54); e.style.setProperty('--larg', Math.floor(m.w) * m.c + 2 + 'px');
  }
  const M = $('.mao'), C = [...M.children], w = Math.min(M.clientHeight / 1.2 - 8, 124), passo = C.length > 1 ? Math.min(w + 8, (M.clientWidth - w - 8) / (C.length - 1)) : 0, x0 = (M.clientWidth - w - passo * (C.length - 1)) / 2;
  C.forEach((e, i) => { e.style.width = w + 'px'; e.style.left = x0 + i * passo + 'px'; e.style.setProperty('--z', i + 1); }); M.classList.toggle('junta', C.length > 1 && passo < w * .8);
}
addEventListener('resize', arruma); document.fonts?.ready.then(arruma);
const descreve = id => { const d = CARTA[id]; return `${d.txt || 'Sem efeito, só força.'}`; };

/* ---------- início, construtor de decks e galeria ---------- */
// Ficha curta: tipo, classe, custo e força, em palavras.
const fichaCurta = id => { const d = CARTA[id]; return `${TERRENO[id] ? 'Terreno' : maius(d.ty)}${d.cl ? ', ' + d.cl : ''}, custo ${d.cost}${d.magia ? '' : `, força ${d.p}`}`; };
const maius = s => s[0].toUpperCase() + s.slice(1);
const cabeca = (tit, sub, volta) => `<div class="topo"><div><h1>${tit}</h1><p>${sub}</p></div><div class="acoes"><span class="frag">${frags(salvo.frag)}</span>${volta ? '<button class="sec" data-v="inicio">Voltar</button>' : ''}${volta ? '' : botaoAnim() + botaoRel() + botaoDicas() + botaoSom()}<button class="sec" data-a="regras">Como jogar</button></div></div>`;
function menu() { G = null; if (vista !== 'final' && vista !== 'jornada') Som.cala(); if (vista !== 'final' && vista !== 'jornada') Som.musica('menu'); ({ inicio: telaInicial, construtor, galeria, historia, jornada, final, sobre, placar: telaPlacar, dois: telaDois })[vista](); }
const TXTNIVEL = { facil: 'O computador joga simples e não usa reações.', normal: 'O computador joga como uma pessoa que está se divertindo.', dificil: 'O computador pensa bem e reage bastante.', lenda: 'O computador testa centenas de jogadas por turno. Era o único nível antes.' };
const escolheNivel = () => `<fieldset class="niv"><legend>Dificuldade</legend><div>${Object.entries(NIVEIS).map(([k, v]) => `<button class="sec" data-a="nivel" data-n="${k}" aria-pressed="${k === salvo.nivel}">${v.n}</button>`).join('')}</div><p class="nivt" aria-live="polite">${TXTNIVEL[salvo.nivel]}</p></fieldset>`;
function telaInicial() {
  app.innerHTML = `<div class="abertura">${cabeca('O Reino da Conquista', 'Quatro locais, seis turnos e um clima que muda tudo.')}<div class="capa" aria-hidden="true"></div><div class="inicio">
  <div class="modos">${salvo.G ? '<button class="ouro" data-a="voltar"><b>Continuar partida</b><span>Volta ao turno em que você parou</span></button>' : ''}
  ${escolheNivel()}
  <button data-v="jornada"><b>Modo história</b><span>${!salvo.saga ? 'Escolha um deck e vença 9 batalhas pela Coroa' : salvo.saga.i >= BATALHAS ? `${salvo.saga.cl}: jornada concluída` : `${salvo.saga.cl}: batalha ${salvo.saga.i + 1} de ${BATALHAS}`}</span></button>
  <button data-a="aleatoria"><b>Partida aleatória</b><span>O jogo sorteia o seu deck e o do oponente</span></button>
  <button data-a="misto"><b>Cartas misturadas</b><span>Os dois decks vêm com cartas de todas as classes, sorteadas</span></button>
  <button data-v="construtor"><b>Escolher meu deck</b><span>Escolha uma das 21 classes ou monte suas 21 cartas</span></button>
  <button data-a="dois"><b>Dois jogadores</b><span>Jogue com alguém perto, por Wi-Fi, IP ou Bluetooth</span></button>
  <button class="sec" data-v="placar"><b>Histórico de partidas</b><span>${salvo.partidas.length ? 'Quem ganhou, quem perdeu e contra quem' : 'Aqui ficam as suas vitórias e derrotas'}</span></button>
  <button class="sec" data-v="galeria"><b>Ver todas as cartas</b><span>${Object.values(CARTA).filter(c => !c.ficha).length} cartas, com filtro por classe e tipo</span></button>
  <button class="sec" data-v="historia"><b>Os três reinos</b><span>A história do mundo e das 21 classes</span></button>
  <button class="sec" data-v="sobre"><b>Sobre o jogo</b><span>Privacidade, créditos e licenças</span></button></div></div></div>`;
  Vivo.capa($('.capa'));
}
const linhaCarta = (id, at) => { const d = CARTA[id]; return `<button ${at}><span class="mini">${img(id)}</span><span class="custo">${d.cost}</span><span class="txt"><b>${id}</b><small>${simb(d)}${maius(d.ty)}${nomeSimb(d)}</small><span>${descreve(id)}</span></span>${d.magia ? '<span></span>' : `<span class="forca">${d.p}</span>`}</button>`; };
const porCusto = (a, b) => CARTA[a].cost - CARTA[b].cost || a.localeCompare(b);
function construtor() {
  const cl = salvo.cl, k = CLASSE[cl], F = FAMILIAS[k.f], D = deckDe(cl), erro = erroDeck(cl, D.al, D.ids);
  const R = reserva(cl, D.al).sort(porCusto), curva = [1, 2, 3, 4, 5, 6].map(c => D.ids.filter(id => CARTA[id].cost === c).length), topo = Math.max(1, ...curva);
  app.innerHTML = cabeca('Escolher meu deck', 'Escolha a classe e use um dos dois decks prontos, ou monte o seu: são 29 cartas por classe, e você leva 21.', true) + `<div class="sel"><div class="classes">${nomes.map(n => `<button data-cl="${n}" aria-pressed="${n === cl}">${retrato(n)}<b>${n}</b></button>`).join('')}</div>
  <section class="ficha" id="ficha"><header><div class="ret">${retrato(cl)}</div><div><h2>${cl}</h2><p>${k.estilo}. Família ${F.n}.</p><p><b>${k.traco}:</b> ${k.tt}</p></div></header>
  <dl><dt>Vence</dt><dd>${nomes.filter(n => vence(cl, n)).join(', ')}</dd><dt>Perde para</dt><dd>${nomes.filter(n => vence(n, cl)).join(', ')}</dd><dt>Clima bom</dt><dd>${k.fav}</dd><dt>Clima ruim</dt><dd>${k.hos}</dd><dt>Vitórias</dt><dd>${salvo.vit[cl] || 0}</dd></dl>
  <div class="jogar"><label for="op">Oponente<select id="op"><option value="">Sortear deck</option>${PRONTOS.map(({ n }) => `<option ${n === salvo.op ? 'selected' : ''}>${n}</option>`).join('')}</select></label><button data-a="jogar" ${erro ? 'disabled' : ''}>Jogar com este deck</button></div>
  ${salvo.saga?.cl === cl && salvo.saga.i < BATALHAS ? '<p><button class="sec" data-v="jornada">Voltar ao modo história</button></p>' : ''}<h3>Seu deck</h3>
  <p class="psb csimb">${SIMBOLOS.map((s, i) => `<span class="nq"><span class="sb" style="--r:${COMBOS[CARTA[k.deck[0]].rn].cor}">${svgSimb(i)}</span>${s.n}: ${D.ids.filter(id => CARTA[id].sim === i).length}</span>`).join(' ')}</p>${COMBOS_LIGADOS ? `<p>${explicaCombo(COMBOS[CARTA[k.deck[0]].rn])}</p>` : ''}
  <div class="monta"><label for="al">Classe aliada<select id="al"><option value="">Nenhuma</option>${nomes.filter(n => n !== cl).map(n => `<option ${n === D.al ? 'selected' : ''}>${n}</option>`).join('')}</select></label><button class="sec" data-a="padrao">Deck padrão</button><button class="sec" data-a="segundo" title="${k.altD}">${k.altN}</button><button class="sec" data-a="limpar">Limpar</button></div>
  <div class="monta"><span>Decks mistos:</span>${ARQUETIPOS.map((a, i) => `<button class="sec" data-arq="${i}" title="${a.d}">${a.n} <small>${a.cl} e ${a.al}</small></button>`).join('')}</div>
  <div class="resumo"><p class="conta ${erro ? 'falta' : ''}" aria-live="polite"><b>${D.ids.length}/${DECK_N}</b> ${erro || 'Pronto para jogar'}</p>
  <div class="curva" role="img" aria-label="Curva de mana: ${curva.map((n, i) => `custo ${i + 1}, ${n}`).join('; ')}">${curva.map((n, i) => `<div><span>${n}</span><i style="height:${n / topo * 100}%"></i><b>${i + 1}</b></div>`).join('')}</div></div>
  <div class="lista">${R.map(id => linhaCarta(id, `data-pega="${id}" aria-pressed="${D.ids.includes(id)}"`)).join('')}</div></section></div>`;
}
// História: um reino por vez na capa e as sete classes dele logo abaixo.
function historia() {
  app.innerHTML = cabeca('Os três reinos', 'Três reinos divididos e um trono vazio.', true) + `<div class="lenda"><div class="abre">${HISTORIA.abre.map(t => `<p>${t}</p>`).join('')}</div>${HISTORIA.reinos.map(r => `<section style="--r:${r.cor}"><header><img src="${Arte.cenario(r.lugar)}" alt=""><div><h2>${r.n}</h2><i>“${r.lema}”</i><p>${r.t}</p></div></header>
    <div class="povos">${Object.entries(r.classes).map(([k, t]) => `<article><button data-ver="${CLASSE[k].deck[13]}" aria-label="Ver a carta ${CLASSE[k].deck[13]}">${retrato(k)}</button><div><h3>${k}</h3><small>${CLASSE[k].deck[13]}. Terreno: ${TERRENOS[k][0]}</small><p>${t}</p></div></article>`).join('')}</div></section>`).join('')}<p class="fecha">${HISTORIA.fecha}</p></div>`;
}
// Modo história: escolha da classe, mapa das 9 batalhas e o final. As regras da jornada estão em jornada.js.
let dkNovo = 'p';
const meuValido = cl => salvo.decks[cl] && !erroDeck(cl, salvo.decks[cl].al, salvo.decks[cl].ids);
const deckSaga = (cl, dk) => dk === 'a' ? CLASSE[cl].alt : dk === 'm' && meuValido(cl) ? salvo.decks[cl].ids : CLASSE[cl].deck;
const escolheDk = (cl, dk) => `<label for="dk">Seu deck<select id="dk">${[['p', 'Deck padrão'], ['a', CLASSE[cl].altN], ...(meuValido(cl) ? [['m', 'Deck que eu montei']] : [])].map(([v, n]) => `<option value="${v}" ${v === dk ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
const quadro = id => `<div class="quadro">${Arte.url(id) ? `<img src="${Arte.url(id)}" alt="">` : img(id)}<b>${id}</b></div>`;
const chefe = cl => CLASSE[cl].deck[13];
// Botão da narração: a mesma tecla ouve e para.
const botaoVoz = () => `<button class="sec" data-a="narra">${Som.narrando() ? 'Parar narração' : 'Ouvir narração'}</button>`;
let narraAgora = () => [], ultNarra = '';
const pintaVoz = () => { const b = document.querySelector('[data-a=narra]'); if (b) b.textContent = Som.narrando() ? 'Parar narração' : 'Ouvir narração'; };
const fala = () => { Som.narra(narraAgora(), () => setTimeout(pintaVoz)); pintaVoz(); };
function autoNarra(chave, ks) { narraAgora = () => ks; if (ultNarra === chave) return; ultNarra = chave; fala(); } // cada trecho começa sozinho só uma vez
function jornada() {
  const s = salvo.saga; if (!s) { Som.musica('menu'); return escolheJornada(); } const L = batalhas(s), b = L[s.i], meu = reinoDe(s.cl), acabou = !b;
  const atos = [0, 1, 2].map(a => L.filter(x => x.ato === a)), nomesAto = atos.map(x => x[0].r.n);
  Som.musica('menu'); const intro = introDe(s.cl, s.i);
  const topo = acabou ? `<section class="duelo fimj" style="--r:${meu.cor}"><img class="fdj" src="${Arte.cenario(TERRENOS[s.cl][0])}" alt="">${quadro(chefe(s.cl))}<div><h2>A Coroa é sua</h2><p class="fala">${FINAIS[s.cl]}</p><p>${s.quedas ? `${BATALHAS} vitórias e ${s.quedas} ${s.quedas === 1 ? 'derrota' : 'derrotas'} no caminho.` : `${BATALHAS} vitórias, sem nenhuma derrota.`}</p><div class="ac"><button data-a="verFinal">Ver o final</button><button class="sec" data-a="sagaNova">Nova jornada</button></div></div></section>`
    : `<section class="duelo" style="--r:${b.r.cor}"><img class="fdj" src="${Arte.cenario(TERRENOS[b.cl][0])}" alt="">${quadro(chefe(b.cl))}<div><h2>${b.cl}</h2>${intro ? `<p>${intro}</p>` : ''}<p class="fala">“${FALAS[b.cl]}”</p>
    ${s.caiu && !s.i && !s.quedas ? `<p class="chan">${txtCaiu(s.caiu)}</p>` : ''}<p class="chan">${txtChances(s)}</p>
    <p>${b.chefe ? `Batalha final, contra um deck que ninguém mais usa. <b>${CLASSE[REI].traco}:</b> ${CLASSE[REI].tt} ` : ''}${vence(s.cl, b.cl) ? 'Sua classe tem vantagem.' : vence(b.cl, s.cl) ? 'O oponente tem vantagem de classe.' : 'Ninguém tem vantagem de classe.'}</p>
    <div class="ac"><button data-a="${salvo.G?.saga === idSaga(s) ? 'voltar' : 'sagaLuta'}">${salvo.G?.saga === idSaga(s) ? 'Continuar batalha' : 'Lutar'}</button>${escolheDk(s.cl, s.dk)}<button class="sec" data-a="sagaDeck">Montar deck</button>${botaoVoz()}</div></div></section>`;
  app.innerHTML = cabeca('Modo história', acabou ? `${s.cl}: três reinos conquistados.` : `${s.cl}, batalha ${s.i + 1} de ${BATALHAS}.`, true) + `<div class="jorn">${topo}
  ${atos.map((x, a) => `<section class="ato" style="--r:${x[0].r.cor}"><h3>${nomesAto[a]}</h3><ol>${x.map(y => { const n = L.indexOf(y), est = n < s.i ? 'venc' : n === s.i ? 'agora' : ''; return `<li class="${est}" ${n === s.i ? 'aria-current="step"' : ''}>${y.chefe && n > s.i ? '<span class="rs segr" aria-hidden="true">?</span>' : retrato(y.cl)}<b>${y.chefe && n > s.i ? 'Alguém espera' : y.cl}</b><small>${est === 'venc' ? 'Vencida' : est ? 'Agora' : `Batalha ${n + 1}`}</small></li>`; }).join('')}</ol></section>`).join('')}
  ${acabou ? '' : '<p><button class="sec" data-a="sagaNova">Recomeçar com outra classe</button></p>'}</div>`;
  if (acabou) Som.cala(); else autoNarra(idSaga(s), [...(introDe(s.cl, s.i) ? [`intro-${semAcento(meu.n.split(' ').at(-1))}-${s.i}`] : []), `fala-${semAcento(b.cl)}`]);
}
// Privacidade, créditos e licenças. O texto completo das licenças vem de lib/ e fontes/, posto na página por gerar.js.
function sobre() {
  const l = document.getElementById('licencas');
  app.innerHTML = cabeca('Sobre o jogo', 'O Reino da Conquista. Jogo gratuito, sem anúncios e sem compras.', true) + `<div class="lenda sobre"><h2>Privacidade</h2>
  <p>O jogo não pede cadastro, não coleta dados pessoais e não envia nada para a internet. Não há anúncios nem rastreadores.</p><p>Seu progresso, seus decks e suas preferências ficam só neste aparelho. Para apagar tudo, limpe os dados do aplicativo ou desinstale o jogo.</p>
  <p>No modo de dois jogadores, os aparelhos conversam direto entre si, por Wi-Fi ou Bluetooth. O outro jogador recebe só o seu deck e as suas jogadas; no Bluetooth, o Android também mostra a ele o nome do seu aparelho. Se você escrever um nome, ele também aparece para o outro jogador. Cada aparelho guarda só o próprio histórico: nomes, classes, resultado e data. Dá para apagar em Histórico de partidas.</p>
  <p>A vibração é usada uma vez, quando você vence o modo história.</p><p>O Bluetooth e, no Android 11 ou anterior, a localização são pedidos só para achar o outro aparelho. Sua posição não é lida nem guardada. O sensor de movimento serve só para inclinar as cartas.</p>
  <h2>Créditos</h2><p><b>Desenvolvedor: Corel BK</b><br>Feito com ajuda do Claude, a inteligência artificial da Anthropic.</p><p>Nomes, regras, histórias, sons e músicas foram criados para este jogo. As pinturas e os modelos 3D foram feitos com ajuda de inteligência artificial.</p>
  <ul><li>Movimentos dos personagens: parte dos dados veio de mocap.cs.cmu.edu, da Universidade Carnegie Mellon, base criada com apoio da NSF EIA-0196217.</li><li>Narração: voz “cadu” do Piper, treinada com gravações em domínio público (CC0).</li><li>Imagens e modelos: FLUX.2 klein 4B (licença Apache 2.0), LCM Dreamshaper v7, TripoSR, ControlNet, Depth Anything V2 e BiRefNet.</li><li>Cenas em 3D: three.js, licença MIT.</li><li>Letras: Cormorant, Alegreya Sans e as fontes das 21 classes, licença SIL Open Font.</li></ul>
  <p>Este jogo é independente e não tem ligação com nenhum outro jogo de cartas. As empresas e ferramentas citadas acima não são parceiras nem patrocinadoras.</p>
  <details><summary>Texto completo das licenças</summary><pre></pre></details></div>`;
  $('.sobre pre').textContent = l ? l.textContent : 'Veja lib/LICENCA-three.txt e fontes/LICENCA-OFL.txt.';
}
// O final é um filme (filme.js): curto, ou a história completa em quatro cenas. Passa sozinho no tempo da voz; sem som, no tempo de leitura.
let filme = null; // { cl, i, p, pausa, fim }
function final() {
  if (!filme) { vista = 'jornada'; return menu(); } const f = filme, L = cenasFinais(f.cl), O = Filme.ordem(f.cl, f.longo), cena = O[f.i], ult = f.i === O.length - 1, parado = document.documentElement.classList.contains('semanim') || matchMedia('(prefers-reduced-motion:reduce)').matches; f.p = 0; f.fim = f.pausa = false;
  app.innerHTML = `<div class="final" style="--r:${reinoDe(f.cl).cor}"><div class="palco" aria-hidden="true"></div><div class="barras" aria-hidden="true">${O.map((_, k) => `<i><b style="width:${k < f.i ? 100 : 0}%"></b></i>`).join('')}</div>
  <h1 tabindex="-1" id="ftit">${ult ? chefe(f.cl) : cena === 'm' ? f.cl : cena === 'b' ? LIVRO.t : L[cena].t}</h1><div class="ftx"><div class="cred" aria-hidden="true"></div><p class="legenda" aria-live="polite"></p><div class="ac"><button class="sec" data-a="cenaPausa">Pausar</button>${f.i ? '<button class="sec" data-a="cenaVolta">Voltar</button>' : ''}${ult ? '' : '<button class="sec" data-a="cenaVai">Avançar</button>'}<button class="${ult ? '' : 'sec'}" data-a="fimFilme">${ult ? 'Fim' : 'Pular'}</button>${ult && !f.longo ? '<button class="sec" data-a="filmeLongo">História completa</button>' : ''}</div></div></div>`;
  L.forEach(x => Arte.imagem(Arte.cena(x.im))); scrollTo(0, 0); $('#ftit').focus({ preventScroll: true }); Som.musica(ult ? 'gloria' : 'guerra');
  const M = Filme.monta($('.palco'), f.cl, cena, parado), barra = document.querySelectorAll('.barras b')[f.i]; let ant = 0, seg = 0, falou = false, comeco = 0;
  const fala = () => { falou = true; Som.narra([`final-${semAcento(f.cl)}-${cena}`], () => { if (filme === f && f.vez === vez && Som.modo !== 'mudo') f.p = 1; }); }, vez = f.vez = {};
  (function quadro(t) {
    if (filme !== f || f.vez !== vez || !barra.isConnected) return; const dt = ant ? Math.min(.1, (t - ant) / 1000) : 0; ant = t;
    if (!f.pausa) { seg += dt; comeco += dt; if (!falou && comeco > .7) fala(); const v = Som.voz(); if (v) f.p = Math.max(f.p, Math.min(.999, v.t / v.d)); else if (falou && !Som.narrando()) f.p = Math.min(1, f.p + dt / M.dur); }
    M.pinta(f.p, seg); barra.style.width = f.p * 100 + '%';
    if (f.p >= 1 && !f.fim) { f.fim = true; if (ult) { const b = $('[data-a=cenaPausa]'); b.textContent = 'Ver de novo'; b.dataset.a = 'cenaDeNovo'; } else setTimeout(() => { if (filme === f && f.vez === vez && !f.pausa) passaCena(1); }, cena === 'm' ? 0 : 700); }
    requestAnimationFrame(quadro);
  })(performance.now());
}
const passaCena = d => { if (!filme) return; Som.cala(); filme.i = Math.max(0, Math.min(Filme.ordem(filme.cl, filme.longo).length - 1, filme.i + d)); menu(); };
function escolheJornada() {
  Som.cala(); ultNarra = '';
  const cl = salvo.cl, meu = reinoDe(cl), k = CLASSE[cl], rivais = HISTORIA.reinos.filter(r => r !== meu); if (dkNovo === 'm' && !meuValido(cl)) dkNovo = 'p';
  app.innerHTML = cabeca('Modo história', 'Escolha a classe que vai atrás da Coroa.', true) + `<div class="jorn"><section class="ficha" id="ficha" style="--r:${meu.cor}"><header><div class="ret">${retrato(cl)}</div><div><h2>${cl}</h2><p>${meu.n}. ${k.estilo}.${salvo.coroas[cl] ? ' <b class="coroa">Jornada já concluída</b>' : ''}</p></div></header>
  <p class="motivo">${meu.classes[cl]}</p><p>São 9 batalhas: 4 classes sorteadas do ${rivais[0].n}, 4 do ${rivais[1].n} e, no fim, alguém que espera pela Coroa há muito tempo.</p><p>Você tem ${TENTATIVAS} tentativas por batalha e ${CHANCES} chances na jornada inteira. Cada derrota gasta uma. Se acabarem, você volta à primeira batalha.</p><div class="jogar">${escolheDk(cl, dkNovo)}<button data-a="sagaComeca">Começar jornada</button>${salvo.coroas[cl] ? '<button class="sec" data-a="reverFinal">Rever o final</button>' : ''}</div></section>
  ${HISTORIA.reinos.map(r => `<section class="ato" style="--r:${r.cor}"><h3>${r.n}</h3><div class="classes">${Object.keys(r.classes).map(n => `<button data-cl="${n}" aria-pressed="${n === cl}">${retrato(n)}<b>${n}${salvo.coroas[n] ? '<small>Concluída</small>' : ''}</b></button>`).join('')}</div></section>`).join('')}</div>`;
}
function lutaSaga() {
  Som.cala();
  const s = salvo.saga, b = s && batalhas(s)[s.i]; if (!b) { vista = 'jornada'; return menu(); }
  comecaCom({ n: s.cl, cl: s.cl, deck: deckSaga(s.cl, s.dk) }, { n: b.n, cl: b.cl, deck: b.deck }, 'saga');
}
// Histórico de partidas: total contra cada adversário e as últimas partidas.
const RES = ['Vitória', 'Derrota', 'Empate'], quando = ms => new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const campoNome = () => `<label for="nome">Seu nome<input id="nome" maxlength="14" autocomplete="off" placeholder="Como quer aparecer" value="${esc(salvo.nome)}"></label>`;
function telaPlacar() {
  const R = [...salvo.rivais].sort((a, b) => !a.k - !b.k || b.t.reduce((x, y) => x + y) - a.t.reduce((x, y) => x + y)), P = [...salvo.partidas].reverse(), eu = esc(salvo.nome || 'Você');
  app.innerHTML = cabeca('Histórico de partidas', 'O placar fica só neste aparelho.', true) + `<div class="dois"><section class="cx"><div class="monta">${campoNome()}</div><p>No modo de dois jogadores, o outro aparelho vê esse nome e guarda o placar com ele.</p></section>
  ${R.length ? R.map(x => { const n = x.t[0] + x.t[1]; return `<section class="cx rival"><h2>${eu} <b>${x.t[0]}</b> × <b>${x.t[1]}</b> ${esc(x.n)}</h2><div class="bplac" aria-hidden="true"><i style="width:${n ? x.t[0] / n * 100 : 50}%"></i></div><p>${n + x.t[2]} ${n + x.t[2] === 1 ? 'partida' : 'partidas'}${x.t[2] ? `, ${x.t[2]} ${x.t[2] === 1 ? 'empate' : 'empates'}` : ''}.</p></section>`; }).join('') : '<section class="cx"><p>Nenhuma partida terminada ainda.</p></section>'}
  ${P.length ? `<section class="cx"><h2>Últimas partidas</h2><ul class="ult">${P.map(x => `<li class="r${x.r}"><b>${RES[x.r]}</b><span>${x.eu} contra ${x.ele}<small>${esc(x.op)}${x.nv ? `, ${NIVEIS[x.nv].n}` : ''}${x.saga ? ', modo história' : ''}</small></span><time>${quando(x.em)}</time></li>`).join('')}</ul></section><div class="monta"><button class="sec" data-a="apagaPlacar">Apagar histórico</button></div>` : ''}</div>`;
}
function galeria() {
  const simbs = SIMBOLOS.map(s => s.n), tipos = ['criatura', 'lendária', 'feitiço', 'reação', 'clima', 'campo'];
  const L = Object.values(CARTA).filter(c => !c.ficha && (!filtro.cl || CLASSE[filtro.cl].todas.includes(c.n)) && (!filtro.ty || c.ty === filtro.ty) && (!filtro.sb || SIMBOLOS[c.sim]?.n === filtro.sb));
  app.innerHTML = cabeca('Todas as cartas', `<span aria-live="polite">${L.length} ${L.length === 1 ? 'carta' : 'cartas'}</span>`, true) + `<div class="gal"><div class="monta"><label for="fcl">Classe<select id="fcl"><option value="">Todas</option>${nomes.map(n => `<option ${n === filtro.cl ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label for="fty">Tipo<select id="fty"><option value="">Todos</option>${tipos.map(n => `<option value="${n}" ${n === filtro.ty ? 'selected' : ''}>${maius(n)}</option>`).join('')}</select></label><label for="fsb">Símbolo<select id="fsb"><option value="">Todos</option>${simbs.map(n => `<option ${n === filtro.sb ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
  <div class="grade">${L.map(c => `<article class="${Moldura.classe(c)}">${cartaH(c.n, { at: `data-ver="${c.n}"` })}<div><b>${c.n}</b><small>${TERRENO[c.n] ? 'Terreno' : maius(c.ty)}${c.cl ? ', ' + c.cl : ''}</small><p><strong>O que faz:</strong> ${CAMPOS[c.n] || TERRENO[c.n]?.txt || descreve(c.n)}</p>${LENDA[c.n] ? `<p class="quemq">${LENDA[c.n]}</p>` : ''}</div></article>`).join('')}</div></div>`;
}
// Carta ampliada: frente em 3D e verso com a ficha física.
const temGiro = () => App.tem ? App.temGiro : isSecureContext && 'DeviceOrientationEvent' in window && matchMedia('(pointer:coarse)').matches;
// Botões para jogar a carta tocada na mão, um por local, ou para recolher a que já está na mesa.
function botoesJogar(m) {
  if (!m) return ''; if (m.posta) return `<div class="jogar"><b>Já está na mesa</b><button data-a="tiraesta" data-u="${m.uid}">Voltar para a mão</button></div>`;
  const c = G.p[0].mao.find(x => x.uid === m.uid), L = G.loc.map((_, l) => l).filter(l => G.fase === 'reacao' ? podeReagir(G, 0, c, l) : !impede(G, 0, c, l, plano));
  return `<div class="jogar">${L.length ? `<b>Jogar em:</b>${L.map(l => `<button data-a="joga" data-u="${m.uid}" data-em="${l}">${G.loc[l].rev ? G.loc[l].id : `Local ${l + 1}, oculto`}</button>`).join('')}` : `<b class="x">${motivo(c) || 'Não dá para jogar agora.'}</b>`}</div>`;
}
async function verCarta(id, atual, mao) { // atual: { f, esc } da carta em jogo; mao: { uid, posta } da carta que é minha e deste turno
  const d = CARTA[id], ks = Object.keys(CHAVES).filter(k => d.txt.includes(k)), fis = fisicoDe(id), f = atual?.f ?? d.p, grande = Arte.url(id), local = CAMPOS[id] || TERRENO[id]?.txt, linha = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`;
  abre(`<div class="amp"><div class="palco"><div class="vira"><div class="c3d ${Moldura.classe(d)} ${d.ty}"><div class="c3d-im">${grande ? `<img src="${grande}" alt="">` : img(id)}</div><div class="c3d-br"></div><div class="c3d-mo"></div><span class="c">${d.cost}</span>${simb(d)}${d.magia ? '' : `<span class="f ${f > d.p ? 'mais' : f < d.p ? 'menos' : ''}">${f}</span>`}<p class="ef">${local || descreve(id)}</p><b class="nm" style="--l:${id.length}">${id}</b></div>
  ${fis ? `<div class="verso" aria-hidden="true"><b>${id}</b><canvas width="600" height="420"></canvas><dl>${linha('Altura', txtAlt(fis.alt))}${linha('Peso', txtPeso(fis.peso))}${linha('Movimento', fis.voa ? 'Voa' : 'No chão')}</dl></div>` : ''}</div></div>
  <div class="amptx">${botoesJogar(mao)}<h2>${id}</h2><p class="tipo">${TERRENO[id] ? 'Terreno' : maius(d.ty)}${d.cl ? ', ' + d.cl : ''}. Custo ${d.cost}${d.magia ? '' : `, força ${d.p}`}${!d.magia && f !== d.p ? ` (agora ${f})` : ''}.</p>${ks.map(k => `<p><b>${k}:</b> ${CHAVES[k]}</p>`).join('')}${d.sim === undefined ? '' : `<p class="psb">${simb(d)}<span><b>${SIMBOLOS[d.sim].n}</b>${!COMBOS_LIGADOS || d.rn === undefined ? ` (${SIMBOLOS[d.sim].t.toLowerCase()})` : `. ${COMBOS[d.rn].s.includes(d.sim) ? `Vale para o combo ${COMBOS[d.rn].n}: com ${pedeCombo(COMBOS[d.rn])} do reino no mesmo local, ${txtCombo(COMBOS[d.rn])}.` : `O combo do reino pede ${pedeCombo(COMBOS[d.rn])}, então esta carta não conta para ele.`}`}</span></p>`}${TIPO_EXPLICA[d.ty] ? `<h3>Como usar</h3><p>${TIPO_EXPLICA[d.ty]}</p>` : ''}${(P => P.length ? `<h3>Combina com</h3><ul class="pares">${P.map(x => `<li><b>${x.id}</b>: ${x.por}.</li>`).join('')}</ul>` : '')(Dicas.pares(id))}${LENDA[id] ? `<h3>Quem é</h3><p>${LENDA[id]}${fis ? ` Mede ${txtAlt(fis.alt)}, pesa ${txtPeso(fis.peso)}${fis.voa ? ' e voa' : ''}.` : ''}</p>` : ''}<div class="ac">${fis ? '<button class="sec" data-a="verso" aria-pressed="false">Ver verso</button>' : ''}${temGiro() && grande ? `<button class="sec" data-a="giro">${Carta3D.ligado() ? 'Desligar giroscópio' : 'Ligar giroscópio'}</button>` : ''}</div><p class="nota" role="status"></p></div></div><div class="xis"><button data-a="fecha" aria-label="Fechar carta"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5 19 19M19 5 5 19"/></svg></button></div>`, 'cartao');
  if (Carta3D.ligado()) App.giro(true);
  const el = dlg.querySelector('.c3d'), [im, pr, fg] = await Promise.all([Arte.imagem(grande), Arte.imagem(Arte.url(id, 'prof')), Arte.imagem(Arte.url(id, 'fig'))]); if (!el.isConnected) return;
  if (im) { let prof = pr; if (!prof) { prof = document.createElement('canvas'); prof.width = prof.height = 2; } Carta3D.monta(el, im, prof); }
  if (fis) silhuetas(dlg.querySelector('.verso canvas'), fis, fg);
}
// Sombra da criatura ao lado de uma pessoa de 1,75 m, na mesma escala.
function silhuetas(cv, fis, fg) {
  const g = cv.getContext('2d'), base = 350, px = Math.min(320 / Math.max(fis.alt, 1.75), fg ? 330 / (fis.alt * fg.width / fg.height) : 1e9), h = Math.max(3, fis.alt * px), w = fg ? h * fg.width / fg.height : h * .5, hp = 1.75 * px, x = 185, y = base - (fis.voa ? Math.min(24, 330 - h) : 0);
  g.fillStyle = '#8d7a66'; g.fillRect(30, base, 540, 3);
  if (fg) { const k = document.createElement('canvas'); k.width = Math.max(1, w); k.height = Math.max(1, h); const q = k.getContext('2d'); q.drawImage(fg, 0, 0, k.width, k.height); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#ef8420'; q.fillRect(0, 0, k.width, k.height); g.drawImage(k, x - w / 2, y - h); } else { g.fillStyle = '#ef8420'; g.fillRect(x - w / 2, y - h, w, h); }
  g.fillStyle = '#f3e9dc'; const X = 455; g.beginPath(); g.arc(X, base - hp * .91, Math.max(1.2, hp * .08), 0, 7); g.fill(); for (const [a, b, c, e] of [[-.13, .8, .26, .36], [-.12, .46, .105, .46], [.015, .46, .105, .46]]) g.fillRect(X + a * hp, base - b * hp, Math.max(1, c * hp), Math.max(1, e * hp));
  g.font = '500 38px "Alegreya Sans",sans-serif'; g.textAlign = 'center'; g.fillText('Pessoa de 1,75 m', X, 400); g.fillStyle = '#ffb066'; g.fillText(txtAlt(fis.alt), Math.min(x, 150), 400);
}
// Modo aleatório: mostra os dois decks sorteados antes do turno 1. Não toca na classe nem no deck salvos.
let sortMisto = false;
function mostraSorteio(misto = false) {
  sortMisto = misto; par2 = misto ? [deckMisto(), deckMisto()] : sorteiaDois(); G = null; rodada++;
  const lado = (o, t) => `<section><h2>${t}: ${o.n}</h2><div class="ret">${retrato(o.cl)}</div><p>${o.d.replace(/\.$/, '')}.${o.al ? ` Classes ${o.cl} e ${o.al}.` : ''}${o.misto ? ` Classe líder: ${o.cl}.` : ''}</p><p><b>${CLASSE[o.cl].traco}:</b> ${CLASSE[o.cl].tt}</p><div class="deck">${[...o.deck].sort(porCusto).map(id => cartaH(id, { at: `data-ver="${id}"` })).join('')}</div></section>`;
  app.innerHTML = cabeca(misto ? 'Cartas misturadas' : 'Decks sorteados', `${vence(par2[0].cl, par2[1].cl) ? 'Sua classe tem vantagem' : par2[0].cl === par2[1].cl ? 'Mesma classe principal, sem vantagem' : 'O oponente tem vantagem de classe'}. Toque em uma carta para ler.`, true) + `<div class="acsort"><button data-a="comecar">Começar partida</button><button class="sec" data-a="${misto ? 'misto' : 'aleatoria'}">Sortear de novo</button></div><div class="sorteio">${lado(par2[0], 'Você')}${lado(par2[1], 'Oponente')}</div>`; scrollTo(0, 0);
}
function gravaDeck(al, ids) { salvo.decks[salvo.cl] = { al, ids }; guarda(); const y = scrollY; menu(); scrollTo(0, y); }
function abre(h, cls = '') { dlg.className = cls; dlg.innerHTML = h; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; const t = dlg.querySelector('h2'); t.tabIndex = -1; t.focus({ preventScroll: true }); }
// Cada redesenho troca os botões: devolve o foco ao mesmo controle ou, se ele sumiu, ao próximo útil.
let focoGuardado = null;
function mantemFoco(desenha) {
  const a = document.activeElement, k = a && app.contains(a) && ['mao', 'tira', 'loc', 'a', 'uid'].find(k => a.dataset[k] !== undefined), chave = k ? `[data-${k}="${CSS.escape(a.dataset[k])}"]` : focoGuardado;
  desenha(); if (!chave) return;
  const e = [chave, ...(ocupado ? [] : ['.local.alvo .lugar', '.mao .carta:not(.nao)', '.fim'])].map(s => $(s)).find(x => x && !x.disabled);
  focoGuardado = e ? null : chave; if (e) e.focus({ preventScroll: true });
}
function regras() {
  abre(`<h2>Como jogar</h2><ol><li>São 6 turnos e 4 locais. No fim, vence quem tiver mais força em mais locais. Se der empate, abre o quinto local e há um turno 7 de desempate; se ainda empatar, decide a força total.</li><li>Jogue quantas cartas a sua mana pagar. Você começa com 3 de mana e ganha 1 a mais por turno, até 8. O que sobra não acumula. Você começa com ${INICIAL} cartas e, a cada novo turno, compra ${COMPRA} cartas aleatórias do seu deck. Guarda até ${MAO_MAX} na mão.</li><li>Arraste uma carta até um local, ou toque na carta e depois no local.</li><li>Mudou de ideia? Toque na carta que você pôs, arraste-a de volta ou use Recolher. Isso vale só para as cartas do turno atual: depois de Confirmar jogada, elas ficam na mesa até o fim.</li><li>O relógio dá ${TEMPO} segundos em cada turno. Quando zera, vale o que estiver na mesa. Contra o computador, ele para enquanto você lê uma carta.</li><li>Toque em um local para ver o campo de batalha: os personagens dos dois lados frente a frente.</li><li>Os dois jogam ao mesmo tempo. As cartas são reveladas quando você encerra o turno, e quem está ganhando revela primeiro. Com Ímpeto, a carta passa na frente.</li><li>Sobrou mana? Depois da revelação você pode usar 1 Reação em um local onde o oponente jogou.</li><li>As magias funcionam com qualquer carta do seu deck: com mana, é só jogar.</li><li>Toda carta tem um símbolo, igual em todos os decks: ${SIMBOLOS.map((s, i) => `<span class="sb" style="--r:#d8cfae">${svgSimb(i)}</span> ${s.n}`).join(', ')}. A cor do símbolo é a do reino.</li>${!COMBOS_LIGADOS ? '' : `<li>Cada reino tem o seu combo. As cartas podem ser de classes diferentes, desde que sejam do mesmo reino. Um feitiço ou reação usado no local deixa o símbolo de Magia ali até o fim.<ul class="lcb">${COMBOS.map(c => `<li>${doisSimb(c)} ${explicaCombo(c)}</li>`).join('')}</ul></li>`}<li>Cabem ${VAGAS} cartas suas por local. Feitiços, climas e campos fazem efeito e somem.</li><li>O clima muda nos turnos 3 e 5, e a previsão aparece no topo. Clima bom dá +1 às suas cartas; clima ruim tira 1.</li><li>Quem tem vantagem de classe ganha +${VANTAGEM} em cada local.</li><li>Todo deck tem o terreno da própria classe: jogue-o para trocar um local e dar vantagem a todas as suas cartas ali, de qualquer classe.</li><li>Um campo de família dá +1 a todo o deck de quem é da família e às cartas dela nos outros decks. Com o clima certo, vira um Fenômeno: mais +3 no local para quem tiver uma carta da família ali.</li><li>Confiante? Toque em Dobrar para dobrar os fragmentos em jogo. Está perdendo? Fuja antes do fim e perca menos.</li><li>Para ver uma carta grande, em 3D e com o verso, toque nela, na mão ou na mesa. Na mão, os botões mostram em quais locais dá para jogar. Também dá para arrastar a carta até o local.</li></ol><h3>Palavras-chave</h3><ul>${Object.entries(CHAVES).map(([k, v]) => `<li><b>${k}:</b> ${v}</li>`).join('')}</ul><div class="ac"><button data-a="fecha">Entendi</button></div>`);
}

/* ---------- partida ---------- */
function jogo(S = G, revel = null) { Som.musica(G.fim !== null ? G.fim === 0 && !G.nula ? 'gloria' : 'menu' : G.saga ? 'guerra' : 'partida', G.fim === null ? .1 : 3.2); mantemFoco(() => desenhaJogo(S, revel)); }
function desenhaJogo(S, revel) {
  const T = S.loc.map((_, l) => l), c = sel && S.p[0].mao.find(x => x.uid === sel), agora = {}, J = S.p[0], acabou = S.fim !== null && !ocupado, reag = S.fase === 'reacao' && !ocupado, par = S.fim !== null || ocupado, livre0 = J.en - gasto(S, 0, plano), pode = reag ? reacoes(S, 0) : [];
  const van = vence(S.cl[0], S.cl[1]), aguarda = !!net && net.aguarda && !revel, dica = par || reag || aguarda ? null : dicaAgora(S, plano), comb = dica ? dica.uids.map(uid => ({ uid })) : [], tranc = L => L.tranca[0] === S.turno && !ocupado && S.fim === null;
  const carta = (l, p, x) => { const f = forca(S, l, p, x), cl = !(x.uid in antes) ? 'novo' : antes[x.uid] !== f ? 'muda' : ''; agora[x.uid] = f; return peca(x, f, { dif: x.uid in antes ? f - antes[x.uid] : 0, cls: cl, at: `data-info="${x.id}" data-f="${f}"` }); };
  const magiaPl = x => cartaH(x.id, { base: x.b, custo: custo(S, 0, x), cls: 'plano', at: `data-tira="${x.uid}"` });
  app.innerHTML = `<div class="mesa ${hist ? 'comhist' : ''}"><div class="jogo ${reag ? 'reagindo' : ''}"><div class="arena" aria-hidden="true"><i></i></div><div class="ceu">${S.clima ? (Arte.url(S.clima) ? `<img src="${Arte.url(S.clima)}" alt="">` : img(S.clima)) : ''}</div>
  <div class="barra"><button class="quem" data-a="traco" data-p="0"><span class="av">${retrato(S.cl[0])}</span><span class="tq"><b>${S.cl[0]}</b><small>${van ? `Vantagem +${VANTAGEM}` : 'Você'}</small></span></button>
  <button class="aposta" data-a="dobra" ${S.dobrou[0] || par || S.turno >= TURNOS ? 'disabled' : ''}>${valor(S)}<small>${S.dobrou[0] ? 'Dobrado' : S.turno >= TURNOS ? 'Final' : 'Dobrar'}</small></button>
  <button class="quem ele" data-a="traco" data-p="1"><span class="av">${retrato(S.cl[1])}</span><span class="tq"><b>${S.nomes?.[1] ? `${esc(S.nomes[1])} (${S.cl[1]})` : S.nomeOp || S.cl[1]}</b><small>${S.p[1].mao.length} na mão${S.dobrou[1] ? ', dobrou' : ''}</small></span>${vence(S.cl[1], S.cl[0]) ? `<i class="vtg" title="Vantagem de classe"><span class="so">Vantagem </span>+${VANTAGEM}</i>` : ''}</button></div>
  <div class="faixa"><button class="sec clima" data-a="clima"><b>${S.clima || 'Céu limpo'}</b><small>${S.turno < 3 ? `Turno 3: ${S.prev[0]}` : S.turno < 5 ? `Turno 5: ${S.prev[1]}` : 'Até o fim'}</small></button><button class="sec bhist" data-a="hist">Histórico</button>${iconeSom()}</div>
  <div class="locais l${T.length}">${T.map(l => {
    const L = S.loc[l], a = total(S, l, 0), b = total(S, l, 1), pl = plano.filter(x => x.l === l).map(x => J.mao.find(y => y.uid === x.uid)).filter(Boolean), fen = fenomeno(S, L), ok = c && !par && (reag ? pode.some(r => r.uid === c.uid && r.l === l) : !impede(S, 0, c, l, plano));
    return `<div class="local ${ok ? 'alvo' : ''} ${tranc(L) ? 'tranc' : ''} ${L.rev ? 'cen' : ''}" ${L.rev ? `style="--cen:url('${Arte.cenario(L.id)}');--chao:url('${Arte.cenario(L.id, 'chao')}')"` : ''} data-l="${l}"><div class="lado ini">${L.lado[1].map(x => carta(l, 1, x)).join('')}</div>
    <div class="meio"><span class="pt a ${b > a ? 'g' : ''}">${b}</span>${chipCombo(combosDe(L, 1), 'a')}${chipCombo(combosDe(comPlano(S, l, plano), 0), 'b')}<button class="lugar ${L.rev ? '' : 'oculto'}" ${L.rev ? '' : `aria-label="Local ${l + 1}, oculto"`} data-loc="${l}"><span class="im">${L.rev ? img(L.id) : ''}</span>${L.rev ? `<b>${L.id}</b>` : ''}<span class="tx">${tranc(L) ? 'Trancado para você neste turno' : L.rev ? (fen ? `${fen}! ` : '') + (CURTO[L.id] || `${TERRENO[L.id].cl}: ${TERRENO[L.id].curto}`) : l + 1 === S.turno + 1 ? 'Abre no próximo turno' : `Abre no turno ${l + 1}`}</span></button><span class="pt b ${a > b ? 'g' : ''}">${a}</span></div>
    <div class="lado">${L.lado[0].map(x => carta(l, 0, x)).join('')}${pl.map(x => CARTA[x.id].magia ? magiaPl(x) : peca(x, x.b, { custo: custo(S, 0, x), cls: 'plano', at: `data-tira="${x.uid}"` })).join('')}</div></div>`;
  }).join('')}</div>
  <div class="painel">${previa(S)}<div class="info" aria-live="polite">${revel || (aguarda ? '<b>Esperando o oponente.</b> Sua escolha já foi enviada.' : '') || (!info && reag ? `<b>Reagir?</b> Você tem ${J.en} de mana sobrando. Escolha uma Reação acesa e um local aceso, ou siga sem reagir.` : '') || (info ? `${info.erro ? `<span class="x">${info.erro}</span> ` : ''}<b>${info.id}.</b> ${CARTA[info.id] && !info.txt ? `<small>${fichaCurta(info.id)}.</small> <strong>O que faz:</strong> ` : ''}${info.txt || descreve(info.id)}` : `<b>${S.turno > TURNOS ? 'Turno de desempate! Tudo ou nada no quinto local.' : `Turno ${S.turno} de ${TURNOS}.`}</b> ${plano.length && !par && S.turno < 3 ? 'Mudou de ideia? Toque na carta para tirar da mesa. ' : S.turno === 1 && !par ? 'Toque em uma carta para ver o poder e escolher o local, ou arraste. Gaste até ' + J.en + ' de mana. ' : ''}${dica ? txtDica(S, dica) : ''}${S.turno > 1 && S.turno <= TURNOS && !comb.length ? `<b>${CLASSE[S.cl[0]].traco}:</b> ${CLASSE[S.cl[0]].tt}` : ''}`)}</div>${info && CARTA[info.id] && !revel ? '<button class="sec ver" data-a="ampliar">Ver carta</button>' : ''}</div>
  <div class="tempo" id="tempo" role="timer" hidden><i></i><b></b></div>
  <div class="mao">${J.mao.filter(x => !plano.some(y => y.uid === x.uid)).map(x => cartaH(x.id, { base: x.b, custo: custo(S, 0, x), cls: (x.uid === sel ? 'sel1 ' : '') + (comb.some(y => y.uid === x.uid) ? 'comb ' : '') + (!par && (reag ? !pode.some(r => r.uid === x.uid) : semLugar(S, x)) ? 'nao' : ''), at: `data-mao="${x.uid}"` })).join('')}</div>
  <div class="pe">${reag ? `<button class="fim passa" data-a="fim">Não reagir</button>${net ? '<button class="sec" data-a="fugir">Sair</button>' : ''}<span class="en" aria-label="Mana ${livre0}">${livre0}</span><span class="janela">Janela de reação</span>`
    : acabou ? '<button class="sec" data-a="verres">Resultado</button><button class="fim" data-a="menu">Tela inicial</button>'
    : `${plano.length && !par ? '<button class="sec" data-a="recolhe">Recolher</button>' : `<button class="sec" data-a="fugir" ${par && !aguarda ? 'disabled' : ''}>Sair</button>`}<span class="en" aria-label="Mana ${livre0}"><span>${Math.max(0, livre0)}<small>mana</small></span></span>${revel ? '<button class="pular" data-a="pulaTudo">Pular</button>' : `<button class="fim" data-a="fim" ${par ? 'disabled' : ''}>${plano.length && !par ? 'Confirmar jogada' : 'Encerrar turno'}<small>${S.turno > TURNOS ? 'Desempate' : `${S.turno} de ${TURNOS}`}</small></button>`}`}</div></div>
  <aside class="hist" aria-label="Histórico da partida"><header><h3>Histórico</h3><button class="sec cj" data-a="regras">Como jogar</button><button class="sec" data-a="hist">Fechar</button></header><div class="rola">${historico(S)}</div></aside></div>`;
  const ro = $('.rola'); ro.scrollTop = ro.scrollHeight;
  antes = agora; arruma(); Vivo.mesa($('.arena'), [...document.querySelectorAll('.local')].map((e, l) => [S.loc[l].rev && S.loc[l].id, e]).filter(x => x[0]), S.clima, () => Cena.ligada()); mostraTempo();
}
// Texto curto do local, para caber inteiro na mesa. O completo aparece ao tocar.
const CURTO = { 'Floresta Ancestral': 'Fim do turno: a mais fraca ganha +1.', 'Fossa Abissal': 'Custo 5 ou mais: +2.', 'Cratera Estelar': 'A 1ª carta de cada um compra 1.', 'Cidadela de Ferro': 'Custo 2 ou menos: +1.', 'Catedral do Crepúsculo': 'Destruiu uma? As outras ganham +2.', 'Vulcão Desperto': 'Fim do turno 5: destrói a mais fraca.', 'Savana Selvagem': 'Carta sozinha: +3.', 'Ruínas Silenciosas': 'Sem efeito.', 'Olho do Furacão': 'Clima vale em dobro nas cartas.', 'Torre dos Ecos': '“Ao Revelar” acontece 2 vezes.', 'Pântano Esquecido': 'Cada carta: -1.', 'Trono Vazio': 'Quem tem mais cartas: +3.', 'Abrigo de Pedra': 'Sem destruição e sem clima.', 'Ponte Quebrada': 'Só 2 cartas por lado.', 'Arena dos Campeões': 'Só a mais forte conta, em dobro.', 'Espelho d’Água': 'Fim do turno 4: os lados se trocam.', 'Mercado Flutuante': 'Jogou aqui: +1 de mana depois.', 'Biblioteca Submersa': 'Usou magia aqui: compra 1 carta.', 'Portal Instável': 'Fim do turno: a última carta sai daqui.', 'Campo de Treino': 'Fim do turno: a mais antiga ganha +1.', 'Câmara do Silêncio': 'Sem efeitos “Ao Revelar”.', 'Cova Coletiva': 'Destruída aqui? O dono compra 1.', 'Balança Antiga': 'Quem tem menos cartas: +3.', 'Nascente Eterna': 'Ninguém perde força aqui.' };
// No computador, o painel lateral mostra a carta tocada ou a lendária da classe.
let telaLarga = matchMedia('(min-width:1040px) and (min-height:560px)'); telaLarga.addEventListener?.('change', () => { if (G && !ocupado) jogo(); });
function previa(S) { if (!telaLarga.matches) return ''; const id = info && (CARTA[info.id] || ehLocal(info.id) || CLIMAS[info.id]) ? info.id : CLASSE[S.cl[0]].deck[13], u = Arte.url(id); return `<div class="previa">${u ? `<img src="${u}" alt="">` : img(id)}</div>`; }
function historico(S) {
  let t = 0; return (S.hist || []).map(h => `${h.t !== t ? `<h4>${(t = h.t) > TURNOS ? 'Desempate' : `Turno ${t}`}</h4>` : ''}<p class="${h.p === 0 ? 'eu' : h.p === 1 ? 'ele' : ''}">${h.p === null ? '' : /^re(vela|age)/.test(h.txt) ? `<b>${h.p ? 'Oponente' : 'Você'}</b> ` : `<b>${h.p ? 'Do oponente' : 'Sua'}:</b> `}${h.txt.startsWith('Força: ') ? h.txt.slice(7) : h.txt}</p>`).join('');
}
const frags = n => `${n} ${n === 1 ? 'fragmento' : 'fragmentos'}`;
const SOMAVISO = [[/^Turno/, 'turno'], [/quinto local/, 'desempate'], [/^Tempo/, 'fimtempo'], [/dobr/i, 'dobra'], [/reagir/, 'reacao'], [/ contra /, 'inicio']];
async function aviso(t, ms = 1000) { const k = SOMAVISO.find(x => x[0].test(t)); if (k) Som.toca(k[1]); const cm = t.split(': ')[1]; if (CLIMAS[cm]) Som.clima(cm); const a = $('#aviso'); a.textContent = t; a.classList.add('on'); await espera(ms); a.classList.remove('on'); }
const gastaChance = g => g.saga && salvo.saga && g.saga === idSaga(salvo.saga) ? ' No modo história, isso também gasta uma tentativa e uma chance.' : '';
let pedida = null, reagDesde = 0; // pedida: partida nova à espera da confirmação de abandonar a atual
function comecaCom(eu, op, modo) { // eu e op: { n, cl, deck }
  if (net) { usaMeu = modo === 'misto' ? 'misto' : modo === 'escolha'; vista = 'dois'; return menu(); } // montou o deck com a sala aberta: volta para ela
  if (salvo.G) {
    pedida = [eu, op, modo]; const v = Math.min(salvo.frag, valor(salvo.G));
    return abre(`<h2>Abandonar a partida atual?</h2><p>Você tem uma partida no turno ${salvo.G.turno}. Começar outra conta como fuga: ${v ? `você perde ${frags(v)}` : 'você não tem fragmentos a perder'}.${gastaChance(salvo.G)}</p><div class="ac"><button class="ouro" data-a="abandona">Abandonar e começar</button><button class="sec" data-a="volta1">Continuar a atual</button><button class="sec" data-a="fecha">Cancelar</button></div>`);
  }
  rodada++; G = novaPartida(eu.cl, op.cl, Date.now(), eu.deck, op.deck); G.modo = modo; G.nivel = modo === 'saga' ? nivelSaga(salvo.saga, salvo.nivel) : salvo.nivel; if (modo === 'saga') G.saga = idSaga(salvo.saga); G.nomeOp = op.n === op.cl || op.n.startsWith(op.cl + ':') ? op.n : `${op.n} (${op.cl})`;
  plano = []; sel = info = null; antes = {}; ocupado = false; salvarG(); scrollTo(0, 0); jogo(); aviso(`${eu.n} contra ${op.n}`, 1300);
}
function comeca() {
  const D = deckDe(salvo.cl); if (erroDeck(salvo.cl, D.al, D.ids)) { vista = 'construtor'; return menu(); }
  comecaCom({ n: salvo.cl, cl: salvo.cl, deck: D.ids }, PRONTOS.find(o => o.n === salvo.op) || sorteiaDeck(salvo.cl), 'escolha');
}
const salvarG = () => { if (net) return;  const c = structuredClone(G); salvo.G = G.fim === null ? c : null; salvo.res = G.fim === null ? null : c; salvo.plano = plano; guarda(); };
const gravaPlano = () => { if (net) return;  salvo.plano = plano; guarda(); };
// Cartas inimigas que perderam força, foram destruídas ou gastaram o Escudo por causa da carta revelada, da maior perda para a menor.
function atingidas(A, B, i) {
  if (!A || ['clima', 'campo'].includes(CARTA[i.id].ty)) return []; const q = 1 - i.p, lista = S => new Map(S.loc.flatMap((L, l) => [0, 1].flatMap(p => L.lado[p].map(c => [c.uid, { c, p, l, f: forca(S, l, p, c) }])))), a = lista(A), b = lista(B), fim = (B.hist || []).slice((A.hist || []).length);
  return [...a.values()].filter(x => x.p === q).map(x => { const y = b.get(x.c.uid), morreu = !y && fim.some(h => h.txt === `${x.c.id} é destruída.`); return { id: x.c.id, uid: x.c.uid, p: q, l: x.l, f: x.f, perda: y ? x.f - y.f : morreu ? x.f : 0, morreu, bloqueou: !!y && x.c.esc && !y.c.esc && y.f >= x.f }; }).filter(x => x.perda > 0 || x.morreu || x.bloqueou).sort((x, y) => y.perda - x.perda || y.morreu - x.morreu);
}
// Escolhe quais jogadas ganham a cena em 3D, das mais importantes para as menos, sem passar de uns 6 segundos por etapa.
const TETO = 6200;
function cenas(q, de) {
  const L = q.map((x, k) => {
    if (x.i.fim) return null; const ant = k ? q[k - 1].G : de, alvos = atingidas(ant, x.G, x.i), d = CARTA[x.i.id], v = alvos[0]; if (d.magia && !v || !Cena.pode(x.i.id)) return null;
    const c = x.G.loc.map((L, l) => ({ c: L.lado[x.i.p].find(c => c.uid === x.i.uid), l })).find(o => o.c), frente = v || (ant?.loc[x.i.l].lado[1 - x.i.p] || []).map(c => ({ id: c.id, p: 1 - x.i.p, f: forca(ant, x.i.l, 1 - x.i.p, c) })).sort((a, b) => b.f - a.f)[0];
    if (anim === 'rápidas' && d.ty !== 'lendária' && !v?.morreu) return null; const bate = v && Cena.pode(v.id);
    return { k, lugar: x.G.loc[c ? c.l : x.i.l]?.rev ? x.G.loc[c ? c.l : x.i.l].id : undefined, atacante: { id: x.i.id, p: x.i.p, f: c ? forca(x.G, c.l, x.i.p, c.c) : d.p }, alvo: frente, golpe: bate ? { perda: v.perda, bloqueou: v.bloqueou, morreu: v.morreu } : null, ms: bate ? 3400 : 1700, nota: (v?.morreu ? 4 : 0) + (bate ? 3 : 0) + (d.ty === 'lendária' ? 3 : 0) + d.cost / 10 };
  }).filter(Boolean).sort((a, b) => b.nota - a.nota), m = new Map(); let t = 0; for (const c of L) if (t + c.ms <= TETO || !m.size) { t += c.ms; m.set(c.k, c); } return m;
}
// Carta grande no meio da tela, com nome e efeito, no instante em que é revelada.
function destaca(id, quem) { const ty = CARTA[id].ty; if (ty === 'clima') Som.clima(id); else Som.toca(ty === 'lendária' ? 'lendaria' : CARTA[id].magia ? 'feitico' : 'revela'); const e = $('#destaque'); e.innerHTML = `<div data-a="segue">${cartaH(id)}<p>${quem}</p><p>${CAMPOS[id] || TERRENO[id]?.txt || descreve(id)}</p></div>`; e.hidden = false; }
function tiraDestaque() { $('#destaque').hidden = true; }
let naFila = 0; // estados do anfitrião esperando: com algum na fila, a cena é pulada para não atrasar
// Ponto único da cena de duelo.
const cenaDuelo = (c, titulo) => anim === 'desligadas' || naFila ? undefined : Cena.mostra(c.atacante, c.alvo, c.golpe, titulo, c.lugar);
// Anima os quadros de uma etapa já resolvida. de: a mesa antes dela. Devolve false se a pessoa saiu da partida no meio.
// Espera que um toque na tela encurta. Com "Pular", as esperas e cenas que faltam nesta etapa não acontecem.
let segue = null, pulaResto = false;
const pausa = ms => pulaResto ? undefined : new Promise(r => { const t = setTimeout(fimP, ms); function fimP() { clearTimeout(t); if (segue === fimP) segue = null; r(); } segue = fimP; });
async function anima(q, r, de) {
  pulaResto = false;
  const n = anim === 'completas' ? 1 : .6, em3d = anim === 'desligadas' ? new Map() : cenas(q, de);
  for (const [k, x] of q.entries()) {
    if (r !== rodada) return false;
    if (x.i.fim) { jogo(x.G, 'Fim do turno.'); await pausa(900 * n); continue; }
    const quem = `<b>${x.i.p ? 'Oponente' : 'Você'}${x.i.reacao ? ' reage' : ''}: ${x.i.id}.</b>`, c = em3d.get(k); if (c && !pulaResto) { await cenaDuelo(c, quem); if (r !== rodada) return false; }
    if (!pulaResto) { destaca(x.i.id, quem); await pausa(x.i.p ? 1500 : 800 * n); tiraDestaque(); if (r !== rodada) return false; }
    jogo(x.G, `${quem} ${descreve(x.i.id)}`); await pausa((x.i.p ? 1000 : 800) * n);
  }
  return r === rodada;
}
// ---- relógio do turno. Zerou: confirma o que já está na mesa. Contra o computador ele para enquanto a pessoa lê uma carta ou olha o campo.
let tempo = { k: '', resta: 0, max: 1, ult: 0 };
const temRelogio = () => !!G && G.fim === null && !ocupado && (!!net || comRelogio);
function mostraTempo() {
  const e = $('#tempo'); if (!e) return; const on = temRelogio(); e.hidden = !on; if (!on) return; const k = `${rodada}|${G.turno}|${G.fase}`;
  if (tempo.k !== k) { const m = TEMPO * 1000; tempo = { k, resta: m, max: m, ult: performance.now() }; }
  const s = Math.max(0, Math.ceil(tempo.resta / 1000)); e.classList.toggle('fimt', s <= 5); e.firstChild.style.transform = `scaleX(${Math.max(0, tempo.resta / tempo.max)})`; const t = `${s} s`; if (e.lastChild.textContent !== t && s && s <= 5) Som.toca('tique', 500); if (e.lastChild.textContent !== t) e.lastChild.textContent = t;
}
setInterval(() => {
  const a = performance.now(), d = a - tempo.ult; tempo.ult = a; if (!temRelogio() || !$('#tempo')) return; const lendo = dlg.open || document.hidden || Cena.ligada();
  if (!net && (lendo || d > 1500)) return; mostraTempo(); tempo.resta -= d; mostraTempo(); if (tempo.resta > 0) return;
  if (arr) { arr.f?.remove(); arr = null; clearTimeout(segura); sel = null; } if (dlg.open && dlg.classList.contains('cartao')) dlg.close(); if (Cena.ligada()) Cena.pula(); reagDesde = 0; aviso('Tempo esgotado!', 900); fimT();
}, 200);
// Tira uma carta da mesa antes de confirmar: ela volta para a mão e a mana também.
function recolhe(uid) { Som.toca('volta'); plano = planoValido(G, plano.filter(x => x.uid !== uid)); sel = info = null; gravaPlano(); jogo(); }
// Todos os personagens de um local em pé: os seus de costas, os inimigos de frente.
async function verCampo(l) {
  const S = G, L = S.loc[l], T = [1, 0].flatMap(p => L.lado[p].map(c => ({ id: c.id, p, f: forca(S, l, p, c) }))); for (const x of plano) if (x.l === l) { const c = S.p[0].mao.find(y => y.uid === x.uid); if (c && !CARTA[c.id].magia) T.push({ id: c.id, p: 0, f: c.b ?? CARTA[c.id].p }); }
  if (!T.length || !Cena.podeCampo()) return false;
  aviso('Abrindo o campo…', 700); return Cena.campo(T, `${L.rev ? L.id : 'Local oculto'}<small>Você ${total(S, l, 0)} × ${total(S, l, 1)} Oponente</small>`, L.rev ? L.id : undefined);
}
const nivelDe = () => temNo(NIVEIS, G.nivel) ? G.nivel : salvo.nivel;
const filma = q => (S, i) => q.push({ i, G: structuredClone(S) });
async function fimT() { // etapa 1: as jogadas saem e são reveladas
  if (ocupado || !G || G.fim !== null) return;
  if (G.fase === 'reacao') return Date.now() - reagDesde < 600 ? undefined : fechaTurno(null); // evita que um clique repetido em Encerrar turno recuse a reação
  if (net) return respondeRede({ t: 'plano', plano });
  ocupado = true; const r = rodada, meu = plano, nv = nivelDe(), pi = planoNivel(G, 1, nv), q = [], dobra = iaDobra(G, nv); sel = info = null;
  if (dobra) G.dobrou[1] = 1; jogo(); // desliga os botões enquanto a cena carrega e já mostra a aposta nova
  plano = []; const de = structuredClone(G);
  revelar(G, [meu, pi], filma(q)); salvarG(); // salvo já revelado: recarregar a página não refaz o turno
  if (dobra) await aviso('O oponente dobrou o valor da partida!', 1200);
  if (!await anima(q, r, de)) return;
  if (reacoes(G, 0).length) { ocupado = false; reagDesde = Date.now(); jogo(); return aviso('Quer reagir?', 800); }
  fechaTurno(null, true);
}
async function fechaTurno(rea, segue) { // etapas 2 e 3: reações e fim do turno
  if (ocupado && !segue) return; if (net) return respondeRede({ t: 'reacao', r: rea }); ocupado = true; const r = rodada, q = [], clima = G.clima, de = structuredClone(G); sel = info = null;
  if (!segue) jogo(); // apaga os botões da reação já respondida
  if (rea) reagir(G, 0, rea, filma(q)); reagir(G, 1, reacaoNivel(G, 1, nivelDe()), filma(q)); encerrar(G, filma(q));
  acerta(salvo, G);
  salvarG(); if (!await anima(q, r, de)) return;
  ocupado = false; jogo(); if (G.fim !== null) return resultado();
  await aviso(G.clima !== clima ? `Turno ${G.turno}: ${G.clima}` : G.turno > TURNOS ? 'Empate! Abriu o quinto local' : `Turno ${G.turno}`, 900);
}
// Tela de fim de partida: a lendária de quem venceu e o placar de cada local.
let somFim = null; // cada partida toca o seu final uma vez só
function telaFim({ t, tom, extra, botoes }) {
  Som.musica(G.fim === 0 && !G.nula ? 'gloria' : 'menu', 3.2); if (somFim !== G) { somFim = G; Som.toca(G.nula || G.fim === 2 ? 'empate' : G.fim === 0 ? 'vitoria' : 'derrota'); }
  const pl = placar(G), cls = G.nula ? [] : G.fim === 2 ? [0, 1] : [G.fim], len = cls.map(p => CLASSE[G.cl[p]].deck[13]), ops = G.loc.map((_, l) => { const a = total(G, l, 0), b = total(G, l, 1); return `<li class="${a > b ? 'eu' : b > a ? 'ele' : ''}"><span class="lo">${G.loc[l].rev ? G.loc[l].id : 'Local oculto'}</span><b>${a}</b><span class="x">${a > b ? 'Seu' : b > a ? 'Do oponente' : 'Empatado'}</span><b>${b}</b></li>`; }).join('');
  abre(`<div class="fimbg n${len.length}" aria-hidden="true">${len.map(id => `<div>${Arte.url(id) ? `<img src="${Arte.url(id)}" alt="">` : img(id)}</div>`).join('')}</div><div class="fimtx"><h2>${t}</h2>${len.length ? `<p class="venc">${G.fim === 2 ? 'Nenhuma linhagem cedeu.' : `${len[0]}${G.fim === 0 ? ' honra a sua linhagem.' : ' fica com o campo.'}`}</p>` : ''}
  <ul class="placar"><li class="cab"><span class="lo">Locais ${pl.v[0]} a ${pl.v[1]}</span><b>Você</b><span class="x"></span><b>Oponente</b></li>${ops}<li class="soma"><span class="lo">Força total</span><b>${pl.t[0]}</b><span class="x"></span><b>${pl.t[1]}</b></li></ul>${pl.v[0] === pl.v[1] && G.fim !== 2 && !G.nula && !G.fugiu && !G.opFugiu ? '<p>Empate em locais: decide a força total.</p>' : ''}${extra}<div class="ac">${botoes}</div></div>`, 'fimd ' + tom);
}
const saldo = v => `<p class="frag">${v ? `${G.fim === 0 ? '+' : '−'}${frags(v)} do Coração` : G.fim === 1 && !G.nula ? 'Você não tinha fragmentos a perder' : 'Nenhum fragmento muda de mãos'}<small>Total: ${salvo.frag}</small></p>`;
let vibrou = null;
function resultado() {
  if (net) return resultadoRede(); const g = G.fim === 0, s = salvo.saga;
  const caiu = G.saga && s?.caiu && G.saga === `${s.caiu.de}-${s.caiu.i}` ? s.caiu : null;
  if (G.saga && s && (caiu || G.saga.startsWith(s.sem + '-'))) { // batalha do modo história
    const n = +G.saga.split('-')[1], L = batalhas(s), fim = g && s.i >= BATALHAS, esta = G, txt = caiu ? `<p><b>${txtCaiu(caiu)}</b></p>` : !g ? `<p>${txtChances(s)}</p><p>A jornada continua na batalha ${n + 1}, contra ${L[n].chefe ? 'o ' : ''}${L[n].n}.</p>` : fim ? '<p><b>O Rei Antigo caiu. A Coroa é sua.</b></p>' : n === 3 ? `<p><b>O ${L[3].r.n} caiu.</b> O primeiro pedaço da Coroa é seu.</p>` : n === 7 ? `<p><b>O ${L[7].r.n} caiu.</b> O segundo pedaço da Coroa é seu.</p>` : `<p>Batalha ${n + 1} de ${BATALHAS} vencida.${L[n + 1] ? ` A próxima é contra ${L[n + 1].n}.` : ''}</p>`;
    if (fim && vibrou !== G) { vibrou = G; App.vibra([180, 90, 180, 90, 650]); setTimeout(() => { if (G === esta && dlg.open) ACAO.verFinal(); }, 6000); } // venceu o Rei Antigo: o celular vibra, a vitória aparece e o final da classe começa sozinho
    return telaFim({ t: G.fugiu ? 'Você fugiu' : g ? 'Vitória!' : G.fim === 2 ? 'Empate' : 'Derrota', tom: G.fugiu ? 'fuga' : g ? 'vit' : G.fim === 2 ? 'emp' : 'der', extra: txt + saldo(G.fim === 2 ? 0 : G.mudou), botoes: `${g ? `<button data-a="${fim ? 'verFinal' : 'jornada'}">${fim ? 'Ver o final' : 'Continuar jornada'}</button>` : caiu ? '<button data-a="jornada">Voltar ao início da jornada</button>' : '<button data-a="sagaLuta">Tentar de novo</button><button class="sec" data-a="jornada">Trocar deck</button>'}<button class="sec" data-a="menu">Tela inicial</button><button class="sec" data-a="fecha">Ver a mesa</button>` });
  }
  telaFim({ t: G.fugiu ? 'Você fugiu' : g ? 'Vitória!' : G.fim === 2 ? 'Empate' : 'Derrota', tom: G.fugiu ? 'fuga' : g ? 'vit' : G.fim === 2 ? 'emp' : 'der', extra: saldo(G.fim === 2 ? 0 : G.mudou), botoes: `<button data-a="${['aleatoria', 'misto'].includes(G.modo) ? G.modo : 'jogar'}">Jogar de novo</button><button class="sec" data-a="menu">Tela inicial</button><button class="sec" data-a="fecha">Ver a mesa</button>` });
}
// Motivo para nenhum local aceitar a carta agora; '' se pelo menos um aceita.
const semLugar = (S, c) => { const e = impede(S, 0, c, undefined, plano); if (e) return e; const L = S.loc.map((_, l) => impede(S, 0, c, l, plano)); return L.every(Boolean) ? 'Não há lugar para esta carta: seus locais estão cheios ou trancados.' : ''; };
const motivo = c => G.fase !== 'reacao' ? semLugar(G, c) : CARTA[c.id].ty !== 'reação' ? 'Agora só Reações.' : reacoes(G, 0).some(r => r.uid === c.uid) ? '' : custo(G, 0, c) > G.p[0].en ? 'Falta mana para esta carta.' : 'Esta reação não tem alvo agora.';
function tenta(uid, l) {
  const c = G.p[0].mao.find(x => x.uid === uid); if (!c || ocupado) return;
  if (G.fase === 'reacao') { if (podeReagir(G, 0, c, l)) return fechaTurno({ uid, l }); info = { id: c.id, erro: motivo(c) || 'Esta reação não tem alvo aqui.' }; return jogo(); }
  const e = impede(G, 0, c, l, plano);
  if (e) info = { id: c.id, erro: e }; else { Som.toca('poe'); plano.push({ uid, l }); sel = null; info = null; gravaPlano(); } jogo();
}

/* ---------- dois jogadores ---------- */
// net = { papel: 'anf' | 'conv', manda(m), passo, aguarda, ligado, caiuEm, sala, ... }. Enquanto existir, G é só a visão que o anfitrião mandou.
let net = null, fila = Promise.resolve(), achadas = [], procurando = false, avisoSala = '', usaMeu = false, entrada = { ip: '', cod: '' };
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), servida = location.protocol === 'http:' && !App.tem;
const meuDeck = () => ({ nome: salvo.nome, ...meuDeck0() }), meuDeck0 = () => { const D = deckDe(salvo.cl); if (usaMeu === 'misto') return { t: 'deck', misto: true }; return usaMeu && !erroDeck(salvo.cl, D.al, D.ids) ? { t: 'deck', cl: salvo.cl, al: D.al, ids: D.ids } : { t: 'deck', aleatorio: true }; };
const envia = m => { if (!net) return false; const ok = net.manda(m); if (!ok) aviso('Sem conexão com o oponente', 1200); return ok; };
const respondeRede = m => { if (!envia({ ...m, passo: net.passo })) return; ocupado = net.aguarda = true; sel = info = null; jogo(); };
const RECUSA = { codigo: 'Código errado. Confira os 4 números na tela de quem criou a sala.', cheia: 'Esta sala já tem um convidado.', espera: 'Muitas tentativas. Espere 1 minuto e tente de novo.', fechada: 'A sala foi fechada.', rede: 'Não foi possível conectar. Confira se os dois aparelhos estão no mesmo Wi-Fi e se a sala está aberta.', bt: 'Não foi possível conectar por Bluetooth. Aproxime os aparelhos e aceite o pareamento.', negado: 'Sem a permissão de Bluetooth, não dá para jogar por aproximação. Você ainda pode usar Wi-Fi ou IP.', desligado: 'O Bluetooth está desligado.', sembt: 'Este aparelho não tem Bluetooth.' };
function telaDois() {
  const D = deckDe(salvo.cl), pode = !erroDeck(salvo.cl, D.al, D.ids);
  const deck = `<section class="cx"><div class="monta">${campoNome()}</div></section><section class="cx"><h2>Seu deck</h2><div class="monta" role="group" aria-label="Seu deck"><button class="sec" data-a="dkSorte" aria-pressed="${!usaMeu}">Deck aleatório</button><button class="sec" data-a="dkMisto" aria-pressed="${usaMeu === 'misto'}">Cartas misturadas</button><button class="sec" data-a="dkMeu" aria-pressed="${usaMeu === true}" ${pode ? '' : 'disabled'}>Meu deck: ${salvo.cl}</button><button class="sec" data-v="construtor">Trocar deck</button></div></section>`;
  const cod = '<label for="cod">Código<input id="cod" inputmode="numeric" autocomplete="off" maxlength="4" size="5" value="' + esc(entrada.cod) + '"></label>', ip = `<label for="ip">IP do anfitrião<input id="ip" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="192.168.0.10:48021" value="${esc(entrada.ip)}"></label>`;
  let corpo;
  if (net) corpo = salaAberta();
  else if (App.tem) corpo = `<section class="cx"><h2>Criar sala</h2><p>Este aparelho recebe o outro jogador. Vocês precisam estar no mesmo Wi-Fi, ou um no roteador do celular do outro.</p><div class="monta"><button data-a="criaSala">Criar sala</button></div></section>
    <section class="cx"><h2>Entrar em uma sala</h2><div class="monta">${cod}<button class="sec" data-a="procura" ${procurando ? 'disabled' : ''}>${procurando ? 'Procurando…' : 'Procurar no Wi-Fi'}</button>${App.bt ? `<button class="sec" data-a="btLista">Procurar por Bluetooth</button>` : ''}</div>
    ${achadas.length ? `<ul class="achadas">${achadas.map((s, i) => `<li><button class="sec" data-a="entraAchada" data-i="${i}"><b>${esc(s.nome)}</b> <small>${s.mac ? `Bluetooth${s.par ? ', pareado' : ''}` : esc(s.ip)}</small></button></li>`).join('')}</ul>` : procurando ? '' : '<p>Digite o código e toque em procurar, ou use o IP que aparece na tela de quem criou a sala.</p>'}
    <div class="monta">${ip}<button data-a="entraIp">Entrar pelo IP</button></div></section>`;
  else if (servida) corpo = `<section class="cx"><h2>Entrar nesta sala</h2><p>Digite os 4 números que aparecem na tela de quem criou a sala.</p><div class="monta">${cod}<button data-a="entraAqui">Entrar</button></div></section>`;
  else corpo = `<section class="cx"><h2>É preciso o aplicativo em um dos celulares</h2><p>Uma página comum não consegue abrir uma sala. Quem tem o aplicativo Android toca em <b>Dois jogadores</b> e em <b>Criar sala</b>.</p><p>O outro jogador, no mesmo Wi-Fi, abre no navegador o endereço que aparecer lá, como <b>http://192.168.0.10:48021</b>. Não precisa instalar nada.</p></section>
    ${location.protocol === 'file:' ? `<section class="cx"><h2>Entrar pelo IP</h2><div class="monta">${ip}${cod}<button data-a="entraIp">Entrar</button></div></section>` : ''}`;
  const volta = !net && salvo.sala && Date.now() - salvo.sala.em < 600000 && (App.tem || salvo.sala.via === 'web') ? '<div class="monta"><button class="ouro" data-a="voltaSala">Voltar à última sala</button></div>' : '';
  app.innerHTML = cabeca('Dois jogadores', 'Cada um no seu aparelho. Ninguém vê a mão do outro.', true) + `<div class="dois">${avisoSala ? `<p class="erro" role="alert">${esc(avisoSala)}</p>` : ''}${volta}${net && net.pronto[0] ? '' : deck}${corpo}</div>`;
}
function salaAberta() {
  const s = net.sala, p = net.pronto, passos = net.papel === 'anf'
    ? `<h2>Sala aberta</h2>${s ? `<p>Código: <b class="codigo">${s.cod}</b></p>${s.porta && s.ips.length ? `<p>No aplicativo, toque em Entrar. Sem o aplicativo, abra no navegador:</p>${s.ips.map(ip => `<p class="end">http://${esc(ip)}:${s.porta}</p>`).join('')}` : '<p>Este aparelho não está em um Wi-Fi. Conecte-se e crie a sala de novo, ou use o Bluetooth.</p>'}${App.bt ? `<div class="monta"><button class="sec" data-a="btSala" ${net.bt ? 'disabled' : ''}>${net.bt ? 'Visível por Bluetooth' : 'Aceitar também por Bluetooth'}</button></div>` : ''}` : '<p>Abrindo…</p>'}`
    : `<h2>${net.ligado ? 'Na sala' : 'Conectando…'}</h2>`;
  return `<section class="cx" aria-live="polite">${passos}<p>${net.ligado ? (net.papel === 'anf' ? 'O outro jogador entrou. ' : '') + (net.nomes?.[1] ? `<b>${esc(net.nomes[1])}</b> está na sala. ` : '') + (p[0] ? 'Esperando o outro jogador ficar pronto.' : p[1] ? 'O outro jogador está pronto.' : 'Escolha seu deck e toque em Pronto.') : net.papel === 'anf' ? 'Esperando o outro jogador entrar.' : ''}</p><div class="monta"><button data-a="pronto" ${p[0] || !net.ligado ? 'disabled' : ''}>${p[0] ? 'Pronto!' : 'Pronto'}</button><button class="sec" data-a="fechaRede">Sair da sala</button></div></section>`;
}
const mostraSala = () => { if (vista === 'dois' && !G) mantemFoco(telaDois); };
function resultadoRede() {
  const g = G.fim === 0, t = G.nula ? 'Partida encerrada' : G.fugiu ? 'Você fugiu' : G.opFugiu ? 'O oponente fugiu' : g ? 'Vitória!' : G.fim === 2 ? 'Empate' : 'Derrota';
  telaFim({ t, tom: G.nula ? 'nula' : G.fugiu ? 'fuga' : g ? 'vit' : G.fim === 2 ? 'emp' : 'der', extra: (G.nula ? '<p>A conexão caiu. Ninguém ganha nem perde fragmentos.</p>' : saldo(G.mudou || 0)) + (net.rev[1] ? '<p><b>O oponente quer revanche.</b></p>' : ''), botoes: `<button data-a="revanche" ${net.rev[0] || !net.ligado ? 'disabled' : ''}>${net.rev[0] ? 'Esperando o oponente' : 'Revanche'}</button><button class="sec" data-a="menu">Sair da sala</button><button class="sec" data-a="fecha">Ver a mesa</button>` });
}
// Estados chegam em ordem; se um ainda está sendo animado, o próximo espera.
function chega(m) { const n = net; naFila++; Cena.pula(); fila = fila.then(() => { naFila--; return net === n && trata(m); }).catch(e => { console.error(e); }); }
async function trata(m) {
  if (m.t === 'op') { net.ligado = m.ligado; if (net.papel === 'anf') marcaQueda(!m.ligado); if (G && G.fim !== null && dlg.open) resultadoRede(); return; }
  if (m.t === 'sala') { net.nomes = m.nomes; net.pronto = m.pronto; net.ligado = net.papel === 'conv' || m.ligado; if (m.erro) avisoSala = 'O anfitrião recusou o deck. Escolha outro.'; if (G && (net.papel === 'conv' || G.fim !== null)) { G = null; vista = 'dois'; ocupado = false; if (dlg.open) dlg.close(); marcaQueda(false); } return G ? undefined : vista === 'dois' ? mostraSala() : undefined; }
  const outra = !G || G.id !== m.G.id, novo = outra || net.passo !== m.passo, clima = G?.clima, turno = G?.turno, r = outra ? ++rodada : rodada; net.rev = m.rev; net.ligado = net.papel === 'conv' || m.ligado; avisoSala = '';
  if (outra) { if (dlg.open) dlg.close(); plano = []; sel = info = null; antes = {}; scrollTo(0, 0); }
  if (m.G.fim !== null) { Rede.acertaRede(salvo, m.G); guarda(); }
  if (m.q.length) { if (dlg.open) dlg.close(); ocupado = true; net.aguarda = false; plano = []; sel = info = null; const de = outra ? null : G; G = m.G; if (!await anima(m.q, r, de)) return; }
  G = m.G; net.passo = m.passo; if (novo) { plano = []; sel = info = null; }
  net.aguarda = m.pede === 'espera' || (m.feito && m.pede !== 'fim'); ocupado = net.aguarda; if (m.pede === 'reacao' && novo) reagDesde = Date.now(); jogo();
  if (m.pede === 'fim') return resultadoRede();
  if (m.novo === 'opDobrou') aviso('O oponente dobrou o valor da partida!', 1200); else if (m.novo === 'dobrou') aviso('Valor dobrado!', 900); else if (m.novo === 'semAlvo') aviso('Sua reação ficou sem alvo e voltou para a mão', 1600);
  else if (outra) aviso(`${G.nomes?.[0] || G.cl[0]} contra ${G.nomes?.[1] || G.cl[1]}`, 1300); else if (m.pede === 'reacao' && novo) aviso('Quer reagir?', 800); else if (turno !== G.turno) aviso(G.clima !== clima ? `Turno ${G.turno}: ${G.clima}` : G.turno > TURNOS ? 'Empate! Abriu o quinto local' : `Turno ${G.turno}`, 900);
}
let relogio = 0;
function marcaQueda(caiu) { // faixa com contagem; depois de 60 s, oferece encerrar
  clearInterval(relogio); const f = $('#rede'); if (!caiu || !net) { if (net) net.caiuEm = 0; f.hidden = true; return; }
  if (!net.caiuEm) net.caiuEm = Date.now(); if (!G || G.fim !== null) { f.hidden = true; return; } const n = net; f.hidden = false; f.innerHTML = '<span></span><button class="sec" data-a="anula" hidden>Encerrar sem resultado</button><button class="sec" data-a="denovo" hidden>Tentar de novo</button>';
  const passa = () => { if (net !== n) return clearInterval(relogio); const s = Math.ceil((Rede.QUEDA - (Date.now() - n.caiuEm)) / 1000), t = s > 0 ? `Conexão perdida. Tentando voltar: ${s} s` : 'O oponente não voltou.'; if (f.firstChild.textContent !== t) f.firstChild.textContent = t; f.children[1].hidden = s > 0; f.children[2].hidden = s > 0 || n.papel === 'anf'; };
  passa(); relogio = setInterval(passa, 500);
}
function saiDaRede() { const n = net; if (!n) return; net = null; marcaQueda(false); $('#rede').hidden = true; n.sai(); G = null; ocupado = false; plano = []; salvo.sala = null; guarda(); }
function criaSala() {
  avisoSala = ''; let solta, pulso, ouvi = 0;
  const A = Rede.Anfitriao({ paraMim: t => { const m = Rede.leEstado(t); if (m) chega(m); }, paraOutro: t => App.chama('manda', t) });
  net = { papel: 'anf', sala: null, pronto: [false, false], rev: [false, false], ligado: false, passo: 0, manda: m => { A.recebe(0, JSON.stringify(m)); return true; }, sai() { clearInterval(pulso); solta(); A.tchau(); App.chama('fechaSala'); } };
  let ruins = 0;
  solta = App.ouve(m => {
    if (m.t === 'criada') { net.sala = { cod: m.cod, porta: m.porta, ips: m.ips }; mostraSala(); }
    if (m.t === 'entrou') { ouvi = Date.now(); ruins = 0; A.ligou(); }
    if (m.t === 'saiu') A.caiu();
    if (m.t === 'pedido') { ouvi = Date.now(); if (m.d === '{"t":"tchau"}') { A.saiuDeVez(); App.chama('libera'); return; } if (!A.recebe(1, m.d) && ++ruins > 10) App.chama('derruba'); }
    if (m.t === 'bt') { net.bt = m.ok; avisoSala = m.ok ? '' : RECUSA[m.m] || RECUSA.bt; mostraSala(); }
  });
  pulso = setInterval(() => { A.pulsa(); if (net?.ligado && Date.now() - ouvi > Rede.MUDO) App.chama('derruba'); }, Rede.PULSO);
  App.chama('criaSala'); mostraSala();
}
function entraSala(s) { // s: { via, ip, porta, cod, ficha }
  const u = salvo.sala, mesma = u && u.via === s.via && u.ip === s.ip && u.porta === s.porta && u.cod === s.cod; // voltar digitando o código usa a mesma ficha
  avisoSala = ''; s = { ...s, ficha: s.ficha || (mesma && u.ficha) || Rede.sorteia(16), em: Date.now() }; salvo.sala = s; guarda();
  const abreCanal = s.via === 'web' ? Rede.abreWeb(s.ip, s.porta, s.cod, s.ficha) : App.canal(() => s.via === 'bt' ? App.chama('entraBt', s.ip, s.cod, s.ficha) : App.chama('entra', s.ip, s.porta, s.cod, s.ficha));
  const n = net = { papel: 'conv', pronto: [false, false], rev: [false, false], ligado: false, passo: 0, manda: m => n.c.envia(m), sai: () => n.c.sai() };
  n.c = Rede.Convidado({ abre: abreCanal, paciencia: s.via === 'bt' ? 60000 : undefined, aoEstado: m => { if (net !== n) return; if (Date.now() - s.em > 30000) { s.em = Date.now(); salvo.sala = { ...s }; guarda(); } chega(m); }, aoMudar(sit, motivo) {
    if (net !== n) return; if (motivo === 'rede' && s.via === 'bt') motivo = 'bt'; n.ligado = sit === 'ligado';
    if (sit === 'ligado') { salvo.sala = { ...s, em: Date.now() }; guarda(); marcaQueda(false); }
    if (sit === 'caiu') { marcaQueda(true); if (G && G.fim !== null && dlg.open) resultadoRede(); }
    if (sit === 'recusado' || sit === 'fechou') { const emJogo = G && G.fim === null, acabada = G && G.fim !== null; if (emJogo || acabada) { n.ligado = false; if (emJogo) { rodada++; G.fim = 2; G.fase = 'fim'; G.nula = true; ocupado = false; jogo(); } marcaQueda(false); if (emJogo || dlg.open) resultadoRede(); return; } net = null; if (!['rede', 'bt', 'cheia', 'espera'].includes(motivo)) salvo.sala = null; guarda(); avisoSala = sit === 'fechou' ? RECUSA.fechada : RECUSA[motivo] || RECUSA.rede; G = null; }
    mostraSala();
  } }); mostraSala();
}
const codigoOk = () => { entrada.cod = ($('#cod')?.value || '').trim(); entrada.ip = ($('#ip')?.value || '').trim(); if (/^\d{4}$/.test(entrada.cod)) return true; avisoSala = 'Digite o código de 4 números.'; telaDois(); $('#cod')?.focus(); return false; };
App.ouve(m => { // buscas: só interessam fora de uma sala
  if (net) return; const novo = s => { if (achadas.length < 20 && !achadas.some(x => x.ip === s.ip)) achadas.push(s); };
  if (m.t === 'achei') novo({ ip: m.ip, porta: m.porta, nome: m.nome }); else if (m.t === 'btAchei') novo({ ip: m.mac, mac: true, par: m.par, nome: m.nome });
  else if (m.t === 'procurou') { procurando = false; if (!achadas.length) avisoSala = 'Nenhuma sala encontrada. Tente pelo IP.'; } else if (m.t === 'btErro') { procurando = false; avisoSala = RECUSA[m.m] || RECUSA.bt; } else return;
  if (vista === 'dois' && !G) { entrada.cod = $('#cod')?.value || entrada.cod; entrada.ip = $('#ip')?.value || entrada.ip; const f = document.activeElement?.id; telaDois(); if (f) $('#' + f)?.focus(); }
});
App.ouve(m => { if (m.t === 'voltar') { if (Cena.ligada()) Cena.pula(); else if (dlg.open) dlg.close(); else if (hist && $('.mesa')) ACAO.hist(); else if (G && G.fim === null) { if (!ocupado || net?.aguarda) ACAO.fugir(); } else if (G || vista !== 'inicio' || $('.sorteio')) ACAO.menu(); else App.chama('sai'); } });
const ACAO_REDE = {
  dois: () => { vista = 'dois'; avisoSala = ''; menu(); scrollTo(0, 0); }, dkSorte: () => { usaMeu = false; telaDois(); }, dkMeu: () => { usaMeu = true; telaDois(); }, dkMisto: () => { usaMeu = 'misto'; telaDois(); },
  criaSala, fechaRede: () => { saiDaRede(); vista = 'dois'; menu(); }, pronto: () => { avisoSala = ''; envia(meuDeck()); }, btSala: () => App.chama('btSala'),
  procura: () => { entrada.cod = $('#cod').value; entrada.ip = $('#ip').value; achadas = []; procurando = true; avisoSala = ''; telaDois(); App.chama('procura'); },
  btLista: () => { entrada.cod = $('#cod').value; entrada.ip = $('#ip').value; achadas = []; procurando = true; avisoSala = ''; telaDois(); App.chama('btLista'); },
  entraAchada: b => { if (!codigoOk()) return; const s = achadas[+b.dataset.i]; if (s) entraSala(s.mac ? { via: 'bt', ip: s.ip, porta: 0, cod: entrada.cod } : { via: 'wifi', ip: s.ip, porta: s.porta, cod: entrada.cod }); },
  entraIp: () => { if (!codigoOk()) return; const m = entrada.ip.replace(/^https?:\/\//, '').replace(/\/.*$/, '').match(/^(\d{1,3}(?:\.\d{1,3}){3})(?::(\d{1,5}))?$/); if (!m || m[1].split('.').some(x => x > 255) || m[2] > 65535) { avisoSala = 'Confira o IP. Ele se parece com 192.168.0.10:48021.'; return telaDois(); } entraSala({ via: App.tem ? 'wifi' : 'web', ip: m[1], porta: +m[2] || 48021, cod: entrada.cod }); },
  entraAqui: () => { if (codigoOk()) entraSala({ via: 'web', ip: location.hostname, porta: +location.port || 80, cod: entrada.cod }); },
  voltaSala: () => entraSala(salvo.sala), revanche: () => { if (envia({ t: 'revanche' })) { net.rev[0] = true; if (dlg.open) resultadoRede(); } }, denovo: () => { net.caiuEm = Date.now(); net.c.denovo(); marcaQueda(true); },
  anula: () => { if (net.papel === 'anf') { envia({ t: 'anula' }); $('#rede').hidden = true; return; } rodada++; G.fim = 2; G.fase = 'fim'; G.nula = true; salvo.pagas = [...salvo.pagas, { id: G.id, v: 0 }].slice(-30); guarda(); ocupado = false; marcaQueda(false); net.ligado = false; net.c.sai(); jogo(); resultadoRede(); },
};
const ACAO = {
  regras, fecha: () => dlg.close(), joga: t => { dlg.close(); if (G && !ocupado) tenta(+t.dataset.u, +t.dataset.em); }, tiraesta: t => { dlg.close(); if (G && !ocupado) recolhe(+t.dataset.u); },
  anim: b => { anim = ANIM[(ANIM.indexOf(anim) + 1) % 3]; try { localStorage.setItem(CHA, anim); } catch { } b.textContent = `Animações: ${anim}`; },
  vivo: b => { b.textContent = `Cenário animado: ${Vivo.troca() ? 'ligado' : 'desligado'}`; },
  ampliar: () => { if (info && CARTA[info.id]) verCarta(info.id); },
  verso: b => { Som.toca('vira'); const v = dlg.querySelector('.vira').classList.toggle('costas'); b.textContent = v ? 'Ver frente' : 'Ver verso'; b.setAttribute('aria-pressed', v); dlg.querySelector('.verso').setAttribute('aria-hidden', !v); },
  giro: async b => {
    const nota = dlg.querySelector('.nota'); if (Carta3D.ligado()) { Carta3D.desliga(); App.giro(false); b.textContent = 'Ligar giroscópio'; return; }
    b.disabled = true; nota.textContent = 'Procurando o giroscópio…'; App.giro(true); const ok = await Carta3D.liga(); if (!ok || !dlg.open) App.giro(false); b.disabled = false; b.textContent = ok ? 'Desligar giroscópio' : 'Ligar giroscópio'; nota.textContent = ok ? 'Incline o celular.' : 'Este aparelho não enviou movimento. Arraste o dedo na carta.';
  }, verres: () => resultado(), menu: () => { rodada++; Cena.encerra(); if (net) saiDaRede(); salvo.res = null; guarda(); ocupado = false; if (dlg.open) dlg.close(); vista = 'inicio'; menu(); scrollTo(0, 0); },
  jogar: () => { if (dlg.open) dlg.close(); comeca(); }, voltar: () => { rodada++; G = structuredClone(salvo.G); plano = [...salvo.plano]; sel = info = null; antes = {}; ocupado = false; scrollTo(0, 0); jogo(); if (G.fase === 'reacao' && !reacoes(G, 0).length) fechaTurno(null); },
  fim: fimT, pulaTudo: () => { pulaResto = true; segue?.(); Cena.pula(); }, dobra: () => { if (ocupado) return; if (net) return envia({ t: 'dobra' }); G.dobrou[0] = 1; salvarG(); jogo(); aviso('Valor dobrado!', 900); },
  hist: () => { hist = !hist; $('.mesa').classList.toggle('comhist', hist); },
  aleatoria: () => { if (dlg.open) dlg.close(); ocupado = false; mostraSorteio(); }, misto: () => { if (dlg.open) dlg.close(); ocupado = false; mostraSorteio(true); }, comecar: () => comecaCom(par2[0], par2[1], sortMisto ? 'misto' : 'aleatoria'),
  recolhe: () => { if (!ocupado && plano.length) recolhe(plano[plano.length - 1].uid); }, segue: () => segue?.(),
  som: () => { const m = Som.troca(); if (m !== 'mudo') Som.toca('revela'); for (const b of document.querySelectorAll('[data-a=som]')) { if (b.classList.contains('isom')) b.outerHTML = iconeSom(); else b.textContent = `Som: ${NOMESOM[m]}`; } if ($('.isom')) aviso(`Som ${NOMESOM[m]}`, 700); },
  dicas: b => { comDicas = !comDicas; try { localStorage.setItem(CHD, comDicas ? 'sim' : 'nao'); } catch { } b.textContent = `Dicas: ${comDicas ? 'ligadas' : 'desligadas'}`; },
  nivel: b => { salvo.nivel = b.dataset.n; guarda(); for (const x of document.querySelectorAll('[data-a=nivel]')) x.setAttribute('aria-pressed', x.dataset.n === salvo.nivel); $('.nivt').textContent = TXTNIVEL[salvo.nivel]; },
  rel: b => { comRelogio = !comRelogio; try { localStorage.setItem(CHR, comRelogio ? 'sim' : 'nao'); } catch { } b.textContent = `Relógio: ${comRelogio ? 'ligado' : 'desligado'}`; },
  jornada: () => { ACAO.menu(); vista = 'jornada'; menu(); scrollTo(0, 0); }, sagaLuta: () => { if (dlg.open) dlg.close(); ocupado = false; lutaSaga(); },
  verFinal: () => { const cl = salvo.saga.cl; ACAO.menu(); filme = { cl, i: 0 }; vista = 'final'; menu(); }, reverFinal: () => { filme = { cl: salvo.cl, i: 0 }; vista = 'final'; menu(); },
  narra: () => { if (Som.narrando()) Som.cala(); else { if (Som.modo === 'mudo') ACAO.som(); fala(); } },
  cenaPausa: () => { const f = filme; if (!f) return; f.pausa = !f.pausa; Som.pausa(f.pausa); $('[data-a=cenaPausa]').textContent = f.pausa ? 'Continuar' : 'Pausar'; if (!f.pausa && f.fim && f.i < Filme.ordem(f.cl, f.longo).length - 1) passaCena(1); }, cenaDeNovo: () => { filme.i = 0; passaCena(0); },
  cenaVai: () => passaCena(1), filmeLongo: () => { Som.cala(); filme = { cl: filme.cl, i: 0, longo: true }; menu(); }, cenaVolta: () => passaCena(-1), fimFilme: () => { filme = null; ultNarra = ''; Som.cala(); vista = 'jornada'; menu(); scrollTo(0, 0); },
  sagaComeca: () => { salvo.saga = { v: 2, cl: salvo.cl, sem: (Date.now() >>> 0) || 1, i: 0, dk: dkNovo, quedas: 0, t: 0 }; guarda(); menu(); scrollTo(0, 0); },
  sagaDeck: () => { salvo.cl = salvo.saga.cl; salvo.saga.dk = 'm'; if (!salvo.decks[salvo.cl]) salvo.decks[salvo.cl] = { al: '', ids: [...CLASSE[salvo.cl].deck] }; guarda(); vista = 'construtor'; menu(); scrollTo(0, 0); },
  sagaNova: () => { if (salvo.saga.i >= BATALHAS) return ACAO.sagaZera(); abre(`<h2>Recomeçar a jornada?</h2><p>Você está na batalha ${salvo.saga.i + 1} com ${salvo.saga.cl}. Esse progresso será apagado.</p><div class="ac"><button class="ouro" data-a="sagaZera">Apagar e recomeçar</button><button class="sec" data-a="fecha">Cancelar</button></div>`); },
  sagaZera: () => { if (dlg.open) dlg.close(); salvo.saga = null; guarda(); menu(); scrollTo(0, 0); },
  padrao: () => gravaDeck('', [...CLASSE[salvo.cl].deck]), segundo: () => gravaDeck('', [...CLASSE[salvo.cl].alt]), limpar: () => gravaDeck(deckDe(salvo.cl).al, []),
  traco: b => { const p = +b.dataset.p, c = CLASSE[G.cl[p]], o = G.cl[1 - p]; info = { id: c.n, txt: `<strong>${c.traco}:</strong> ${c.tt}${vence(c.n, o) ? ` Tem vantagem sobre ${o}: +${VANTAGEM} nos dois primeiros locais.` : ''}` }; if (!ocupado) jogo(); },
  clima: () => { info = G.clima ? { id: G.clima, txt: CLIMAS[G.clima] } : { id: 'Céu limpo', txt: 'Nenhum clima ativo ainda.' }; if (!ocupado) jogo(); },
  fugir: () => { const v = Math.min(salvo.frag, valor(G)); if (net) return abre(`<h2>Fugir da partida?</h2><p>${v ? `Você perde ${frags(v)}` : 'Você não tem fragmentos a perder'}, o oponente vence e a partida termina agora.</p><div class="ac"><button class="ouro" data-a="foge">Fugir</button><button class="sec" data-a="fecha">Continuar jogando</button></div>`); abre(`<h2>Sair da partida</h2><p>Guarde a partida para continuar depois, sem custo. Ou fuja: ${v ? `você perde ${frags(v)}` : 'você não tem fragmentos a perder'} e ela termina agora.${gastaChance(G)}</p><div class="ac"><button data-a="deixa">Guardar e sair</button><button class="ouro" data-a="foge">Fugir</button><button class="sec" data-a="fecha">Continuar jogando</button></div><p>${botaoAnim()}</p>`); },
  apagaPlacar: () => abre('<h2>Apagar o histórico?</h2><p>Todas as vitórias e derrotas guardadas neste aparelho serão apagadas.</p><div class="ac"><button class="ouro" data-a="apagaMesmo">Apagar</button><button class="sec" data-a="fecha">Cancelar</button></div>'), apagaMesmo: () => { salvo.partidas = []; salvo.rivais = []; guarda(); dlg.close(); menu(); },
  deixa: () => { gravaPlano(); ACAO.menu(); },
  foge: () => { if (!G || G.fim !== null) return; if (net) { dlg.close(); return envia({ t: 'foge' }); } rodada++; plano = []; acerta(salvo, G, true); salvarG(); jogo(); resultado(); },
  abandona: () => { if (!pedida || !salvo.G) return; acerta(salvo, salvo.G, true); guarda(); dlg.close(); comecaCom(...pedida); pedida = null; }, volta1: () => { dlg.close(); ACAO.voltar(); },
  ...ACAO_REDE,
};
dlg.addEventListener('click', e => { if (e.target === dlg && dlg.classList.contains('cartao')) { const r = dlg.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close(); } }); // tocar fora também fecha a carta
dlg.addEventListener('close', () => { App.giro(false); if (G && document.activeElement === document.body) $('.fim')?.focus({ preventScroll: true }); });
document.addEventListener('keydown', e => { if (Cena.ligada() && ['Escape', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); return Cena.pula(); } if (e.key === 'Escape' && hist && !dlg.open && $('.mesa')) ACAO.hist(); });
// Segurar o dedo (ou o botão direito) em uma carta da mão abre a carta grande.
let arr = null, solto = false, segura = 0, longo = false;
const daMao = t => G?.p[0].mao.find(x => x.uid === +t.dataset.mao)?.id;
document.addEventListener('contextmenu', e => { const t = e.target.closest('.peca,.mao .carta,.c3d,.lugar'); if (!t) return; e.preventDefault(); if (e.pointerType === 'mouse' && t.dataset.mao && daMao(t)) verCarta(daMao(t)); });
document.addEventListener('click', e => { const bt = e.target.closest?.('button'); if (bt && !bt.disabled) Som.toca('toque'); }); // vale para todo botão
document.addEventListener('click', e => {
  if (longo) { longo = false; return; } if (solto) { solto = false; return; }
  const t = e.target.closest('[data-a],[data-cl],[data-ver],[data-v],[data-pega],[data-arq],[data-mao],[data-tira],[data-info],[data-loc],[data-l]'); if (!t || t.disabled) return; const d = t.dataset;
  if (d.a) return ACAO[d.a](t);
  if (d.cl) { salvo.cl = d.cl; guarda(); const y = scrollY; menu(); scrollTo(0, y); $(`[data-cl="${d.cl}"]`).focus({ preventScroll: true }); if (innerWidth < 960) $('#ficha').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); return; }
  if (d.v) { if (net && d.v === 'inicio') saiDaRede(); vista = d.v; menu(); return scrollTo(0, 0); }
  if (d.ver) return verCarta(d.ver);
  if (d.info && G && net?.aguarda) return verCarta(d.info, { f: +d.f });
  if (d.arq) { const a = ARQUETIPOS[d.arq]; salvo.cl = a.cl; return gravaDeck(a.al, [...a.deck]); }
  if (d.pega) { const D = deckDe(salvo.cl), tem = D.ids.includes(d.pega); gravaDeck(D.al, tem ? D.ids.filter(x => x !== d.pega) : [...D.ids, d.pega]); return $(`[data-pega="${CSS.escape(d.pega)}"]`).focus({ preventScroll: true }); }
  if (!G || ocupado) return segue?.();
  if (d.mao) { const u = +d.mao, c = G.p[0].mao.find(x => x.uid === u); if (G.fim !== null) return; sel = u; info = { id: c.id, erro: motivo(c) }; jogo(); return verCarta(c.id, { f: c.b }, { uid: u }); }
  if (d.tira) { const c = G.p[0].mao.find(x => x.uid === +d.tira); if (e.target.closest('.volta') || !c) return recolhe(+d.tira); return verCarta(c.id, { f: c.b }, { uid: c.uid, posta: true }); }
  const col = t.closest('[data-l]'); if (sel && col && G.fim === null) return tenta(sel, +col.dataset.l);
  if (d.info) return verCarta(d.info, { f: +d.f }); else if (d.loc) { const L = G.loc[d.loc]; info = L.rev ? { id: L.id, txt: `${CAMPOS[L.id] || TERRENO[L.id].txt}${famDe(L.id) >= 0 ? ` Cartas e decks da família ${FAMILIAS[famDe(L.id)].n} têm +1. Com ${FAMILIAS[famDe(L.id)].clima}, vira ${FAMILIAS[famDe(L.id)].fen}: +3 no local para quem tiver uma carta da família aqui.` : ''}` } : { id: 'Local oculto', txt: `Aparece no turno ${+d.loc + 1}. Você já pode jogar aqui.` }; } else return; jogo(); if (d.loc && !net?.aguarda) verCampo(+d.loc);
});
document.addEventListener('change', e => { const i = e.target.id, v = e.target.value;
  if (i === 'nome') { salvo.nome = limpaNome(v); guarda(); e.target.value = salvo.nome; if (vista === 'placar') telaPlacar(); }
  if (i === 'op') { salvo.op = v; guarda(); } if (i === 'dk') { if (salvo.saga) { salvo.saga.dk = v; guarda(); } else dkNovo = v; }
  if (i === 'al') { const D = deckDe(salvo.cl); gravaDeck(v, D.ids.filter(id => reserva(salvo.cl, v).includes(id))); $('#al').focus({ preventScroll: true }); }
  if (['fcl', 'fty', 'fsb'].includes(i)) { filtro[i.slice(1)] = v; galeria(); $('#' + i).focus(); } });
// Arrastar cartas da mão
document.addEventListener('pointerdown', e => { const t = e.target.closest('[data-mao],[data-tira]'); solto = false; if (t && G && !ocupado && G.fim === null && e.button === 0) arr = { uid: +(t.dataset.mao || t.dataset.tira), tira: !!t.dataset.tira, x: e.clientX, y: e.clientY, el: t, f: null }; longo = false; clearTimeout(segura); if (arr && e.pointerType !== 'mouse') segura = setTimeout(() => { if (!arr || arr.f) return; const id = G.p[0].mao.find(x => x.uid === arr.uid)?.id; arr = null; if (id) { longo = true; verCarta(id); } }, 480); });
document.addEventListener('pointermove', e => {
  if (!arr) return;
  if (!arr.f && Math.hypot(e.clientX - arr.x, e.clientY - arr.y) > 10) {
    clearTimeout(segura);
    if (arr.tira) { plano = planoValido(G, plano.filter(x => x.uid !== arr.uid)); gravaPlano(); }
    sel = arr.uid; const c = G.p[0].mao.find(x => x.uid === sel); info = { id: c.id, erro: motivo(c) }; const h = cartaH(c.id, { base: c.b, custo: custo(G, 0, c) }); jogo();
    arr.f = document.createElement('div'); arr.f.className = 'fant'; arr.f.innerHTML = h; document.body.append(arr.f);
  }
  if (arr.f) { arr.f.style.left = e.clientX + 'px'; arr.f.style.top = e.clientY + 'px'; }
});
document.addEventListener('pointerup', e => { clearTimeout(segura); const a = arr; arr = null; if (!a || !a.f) return; a.f.remove(); solto = true; setTimeout(() => { solto = false; }, 60); const col = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-l]'); sel = null; if (col) tenta(a.uid, +col.dataset.l); else jogo(); });
document.addEventListener('pointercancel', () => { clearTimeout(segura); if (arr?.f) arr.f.remove(); arr = null; });
if (salvo.res) { G = structuredClone(salvo.res); jogo(); resultado(); } else menu();
Arte.pronta.then(() => { if (G) { if (!ocupado) jogo(); if (G.fim !== null && dlg.open) resultado(); } else if (vista !== 'dois') menu(); }); // as pinturas podem chegar depois da primeira tela
}
