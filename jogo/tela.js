'use strict'; // as funções deste bloco não podem vazar e cobrir as de regras.js
{
const $ = s => document.querySelector(s), app = $('#app'), dlg = $('#dlg'), CH = 'linhagens-v3';
let lido = null; try { lido = JSON.parse(localStorage.getItem(CH)); } catch { }
const salvo = limpaSalvo(lido);
const guarda = () => { try { localStorage.setItem(CH, JSON.stringify(salvo)); } catch { } };
let G = null, plano = [], sel = null, info = null, ocupado = false, antes = {}, rodada = 0, hist = false, vista = 'inicio', filtro = { cl: '', ty: '' }, par2 = null;
const espera = ms => new Promise(r => setTimeout(r, ms));
const nomes = Object.keys(CLASSE);
// Deck salvo de cada classe principal: { al: aliada, ids: [nomes] }
const deckDe = cl => salvo.decks[cl] || { al: '', ids: [...CLASSE[cl].deck] };
const cache = {}, privada = typeof ARTE_PRIVADA === 'object' ? ARTE_PRIVADA : {}, img = id => (cache[id] ??= privada[id] ? `<img src="${privada[id].img}" alt="">` : arte(id));

function cartaH(id, o = {}) {
  const d = CARTA[id], base = o.base ?? d.p, f = o.f ?? base, cu = o.custo ?? d.cost;
  return `<button class="carta ${d.ty} ${(o.cls || '') + (o.esc ? ' esc' : '')}" ${o.at || ''} aria-label="${id}, custo ${cu}${d.magia ? ', ' + d.ty : ', força ' + f}${o.esc ? ', com Escudo' : ''}"><span class="im">${img(id)}</span>${o.semCusto ? '' : `<span class="c">${cu}</span>`}${d.magia ? '' : `<span class="f ${f > d.p ? 'mais' : f < d.p ? 'menos' : ''}">${f}</span>`}<span class="n">${id}</span>${o.dif ? `<span class="dif ${o.dif > 0 ? 'mais' : 'menos'}">${o.dif > 0 ? '+' : ''}${o.dif}</span>` : ''}</button>`;
}
const descreve = id => { const d = CARTA[id]; return `${d.req ? `Combo: precisa de ${d.req} em jogo. ` : ''}${d.txt || 'Sem efeito, só força.'}`; };

/* ---------- início, construtor de decks e galeria ---------- */
const maius = s => s[0].toUpperCase() + s.slice(1);
const cabeca = (tit, sub, volta) => `<div class="topo"><div><h1>${tit}</h1><p>${sub}</p></div><div class="acoes"><span class="frag">${salvo.frag} fragmentos do Coração</span>${volta ? '<button class="sec" data-v="inicio">Voltar ao início</button>' : ''}<button class="sec" data-a="regras">Como jogar</button></div></div>`;
function menu() { G = null; ({ inicio: telaInicial, construtor, galeria, dois: telaDois })[vista](); }
function telaInicial() {
  const leque = ['Vermithrax, o Céu em Chamas', 'Serafiel, Lâmina da Aurora', 'Ghorruum, o Fundo do Mar', 'Ilyra, a Última Flecha', 'Azhkar, Senhor dos Contratos'];
  app.innerHTML = cabeca('As 21 Linhagens', 'Três locais, seis turnos e um clima que muda tudo.') + `<div class="inicio"><div class="leque" aria-hidden="true">${leque.map(id => `<div>${cartaH(id, { at: 'tabindex="-1"' })}</div>`).join('')}</div>
  <div class="modos">${salvo.G ? '<button class="ouro" data-a="voltar"><b>Continuar partida</b><span>Volta ao turno em que você parou</span></button>' : ''}
  <button data-a="aleatoria"><b>Partida aleatória</b><span>O jogo sorteia o seu deck e o do oponente</span></button>
  <button data-v="construtor"><b>Escolher meu deck</b><span>Escolha uma das 21 classes ou monte suas 21 cartas</span></button>
  <button data-a="dois"><b>Dois jogadores</b><span>Jogue com alguém perto, por Wi-Fi, IP ou Bluetooth</span></button>
  <button class="sec" data-v="galeria"><b>Ver todas as cartas</b><span>${Object.values(CARTA).filter(c => !c.ficha).length} cartas, com filtro por classe e tipo</span></button></div></div>`;
}
const linhaCarta = (id, at) => { const d = CARTA[id]; return `<button ${at}><span class="mini">${img(id)}</span><span class="custo">${d.cost}</span><span class="txt"><b>${id}</b><small>${maius(d.ty)}</small><span>${descreve(id)}</span></span>${d.magia ? '<span></span>' : `<span class="forca">${d.p}</span>`}</button>`; };
const porCusto = (a, b) => CARTA[a].cost - CARTA[b].cost || a.localeCompare(b);
function construtor() {
  const cl = salvo.cl, k = CLASSE[cl], F = FAMILIAS[k.f], D = deckDe(cl), erro = erroDeck(cl, D.al, D.ids);
  const R = reserva(cl, D.al).sort(porCusto), curva = [1, 2, 3, 4, 5, 6].map(c => D.ids.filter(id => CARTA[id].cost === c).length), topo = Math.max(1, ...curva);
  app.innerHTML = cabeca('Escolher meu deck', 'Escolha a classe e jogue com o deck pronto, ou troque cartas até fechar 21.', true) + `<div class="sel"><div class="classes">${nomes.map(n => `<button data-cl="${n}" aria-pressed="${n === cl}">${retrato(n)}<b>${n}</b></button>`).join('')}</div>
  <section class="ficha" id="ficha"><header><div class="ret">${retrato(cl)}</div><div><h2>${cl}</h2><p>${k.estilo}. Família ${F.n}.</p><p><b>${k.traco}:</b> ${k.tt}</p></div></header>
  <dl><dt>Vence</dt><dd>${nomes.filter(n => vence(cl, n)).join(', ')}</dd><dt>Perde para</dt><dd>${nomes.filter(n => vence(n, cl)).join(', ')}</dd><dt>Clima bom</dt><dd>${k.fav}</dd><dt>Clima ruim</dt><dd>${k.hos}</dd><dt>Vitórias</dt><dd>${salvo.vit[cl] || 0}</dd></dl>
  <div class="jogar"><label for="op">Oponente<select id="op"><option value="">Sortear deck</option>${PRONTOS.map(({ n }) => `<option ${n === salvo.op ? 'selected' : ''}>${n}</option>`).join('')}</select></label><button data-a="jogar" ${erro ? 'disabled' : ''}>Jogar com este deck</button></div>
  <h3>Seu deck</h3>
  <div class="monta"><label for="al">Classe aliada<select id="al"><option value="">Nenhuma</option>${nomes.filter(n => n !== cl).map(n => `<option ${n === D.al ? 'selected' : ''}>${n}</option>`).join('')}</select></label><button class="sec" data-a="padrao">Deck padrão</button><button class="sec" data-a="limpar">Limpar</button></div>
  <div class="monta"><span>Decks mistos:</span>${ARQUETIPOS.map((a, i) => `<button class="sec" data-arq="${i}" title="${a.d}">${a.n} <small>${a.cl} e ${a.al}</small></button>`).join('')}</div>
  <div class="resumo"><p class="conta ${erro ? 'falta' : ''}" aria-live="polite"><b>${D.ids.length}/${DECK_N}</b> ${erro || 'Pronto para jogar'}</p>
  <div class="curva" role="img" aria-label="Curva de mana: ${curva.map((n, i) => `custo ${i + 1}, ${n}`).join('; ')}">${curva.map((n, i) => `<div><span>${n}</span><i style="height:${n / topo * 100}%"></i><b>${i + 1}</b></div>`).join('')}</div></div>
  <div class="lista">${R.map(id => linhaCarta(id, `data-pega="${id}" aria-pressed="${D.ids.includes(id)}"`)).join('')}</div></section></div>`;
}
function galeria() {
  const tipos = ['criatura', 'lendária', 'feitiço', 'reação', 'combo', 'clima', 'campo'];
  const L = Object.values(CARTA).filter(c => !c.ficha && (!filtro.cl || CLASSE[filtro.cl].deck.includes(c.n)) && (!filtro.ty || c.ty === filtro.ty));
  app.innerHTML = cabeca('Todas as cartas', `<span aria-live="polite">${L.length} ${L.length === 1 ? 'carta' : 'cartas'}</span>`, true) + `<div class="gal"><div class="monta"><label for="fcl">Classe<select id="fcl"><option value="">Todas</option>${nomes.map(n => `<option ${n === filtro.cl ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label for="fty">Tipo<select id="fty"><option value="">Todos</option>${tipos.map(n => `<option value="${n}" ${n === filtro.ty ? 'selected' : ''}>${maius(n)}</option>`).join('')}</select></label></div>
  <div class="grade">${L.map(c => `<article>${cartaH(c.n, { at: `data-ver="${c.n}"` })}<div><b>${c.n}</b><small>${maius(c.ty)}${c.cl ? ', ' + c.cl : ''}</small><p>${descreve(c.n)}</p></div></article>`).join('')}</div></div>`;
}
function verCarta(id) {
  const d = CARTA[id], ks = Object.keys(CHAVES).filter(k => d.txt.includes(k));
  abre(`<div class="gr">${cartaH(id, { at: 'tabindex="-1"' })}</div><h2>${id}</h2><p>${maius(d.ty)}${d.cl ? ', ' + d.cl : ''}. Custo ${d.cost}${d.magia ? '' : `, força ${d.p}`}.</p><p>${descreve(id)}</p>${ks.map(k => `<p><b>${k}:</b> ${CHAVES[k]}</p>`).join('')}<div class="ac"><button data-a="fecha">Fechar</button></div>`);
}
// Modo aleatório: mostra os dois decks sorteados antes do turno 1. Não toca na classe nem no deck salvos.
function mostraSorteio() {
  par2 = sorteiaDois(); G = null; rodada++;
  const lado = (o, t) => `<section><h2>${t}: ${o.n}</h2><div class="ret">${retrato(o.cl)}</div><p>${o.d.replace(/\.$/, '')}.${o.al ? ` Classes ${o.cl} e ${o.al}.` : ''}</p><p><b>${CLASSE[o.cl].traco}:</b> ${CLASSE[o.cl].tt}</p><div class="deck">${[...o.deck].sort(porCusto).map(id => cartaH(id, { at: `data-ver="${id}"` })).join('')}</div></section>`;
  app.innerHTML = cabeca('Decks sorteados', `${vence(par2[0].cl, par2[1].cl) ? 'Sua classe tem vantagem' : par2[0].cl === par2[1].cl ? 'Mesma classe principal, sem vantagem' : 'O oponente tem vantagem de classe'}. Toque em uma carta para ler.`, true) + `<div class="acsort"><button data-a="comecar">Começar partida</button><button class="sec" data-a="aleatoria">Sortear de novo</button></div><div class="sorteio">${lado(par2[0], 'Você')}${lado(par2[1], 'Oponente')}</div>`; scrollTo(0, 0);
}
function gravaDeck(al, ids) { salvo.decks[salvo.cl] = { al, ids }; guarda(); const y = scrollY; menu(); scrollTo(0, y); }
function abre(h) { dlg.innerHTML = h; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; const t = dlg.querySelector('h2'); t.tabIndex = -1; t.focus({ preventScroll: true }); }
// Cada redesenho troca os botões: devolve o foco ao mesmo controle ou, se ele sumiu, ao próximo útil.
let focoGuardado = null;
function mantemFoco(desenha) {
  const a = document.activeElement, k = a && app.contains(a) && ['mao', 'tira', 'loc', 'a', 'info'].find(k => a.dataset[k] !== undefined), chave = k ? `[data-${k}="${CSS.escape(a.dataset[k])}"]` : focoGuardado;
  desenha(); if (!chave) return;
  const e = [chave, ...(ocupado ? [] : ['.local.alvo .lugar', '.mao .carta:not(.nao)', '.fim'])].map(s => $(s)).find(x => x && !x.disabled);
  focoGuardado = e ? null : chave; if (e) e.focus({ preventScroll: true });
}
function regras() {
  abre(`<h2>Como jogar</h2><ol><li>São 6 turnos e 3 locais. No fim, quem tiver mais força em 2 locais vence.</li><li>Sua mana é igual ao número do turno e não acumula. Arraste uma carta até um local, ou toque na carta e depois no local.</li><li>Os dois jogam ao mesmo tempo. As cartas são reveladas quando você encerra o turno, e quem está ganhando revela primeiro. Com Ímpeto, a carta passa na frente.</li><li>Sobrou mana? Depois da revelação você pode usar 1 Reação em um local onde o oponente jogou.</li><li>Cabem 4 cartas suas por local. Feitiços, climas e campos fazem efeito e somem.</li><li>O clima muda nos turnos 3 e 5, e a previsão aparece no topo. Clima bom dá +1 às suas cartas; clima ruim tira 1.</li><li>Quem tem vantagem de classe ganha +${VANTAGEM} em cada local.</li><li>Um campo de família dá +1 às cartas dessa família. Com o clima certo, vira um Fenômeno: mais +3 no local para quem tiver uma carta da família ali.</li><li>Confiante? Toque em Dobrar para dobrar a aposta. Está perdendo? Fuja antes do fim e perca menos.</li></ol><h3>Palavras-chave</h3><ul>${Object.entries(CHAVES).map(([k, v]) => `<li><b>${k}:</b> ${v}</li>`).join('')}</ul><div class="ac"><button data-a="fecha">Entendi</button></div>`);
}

/* ---------- partida ---------- */
function jogo(S = G, revel = null) { mantemFoco(() => desenhaJogo(S, revel)); }
function desenhaJogo(S, revel) {
  const T = [0, 1, 2], c = sel && S.p[0].mao.find(x => x.uid === sel), agora = {}, J = S.p[0], acabou = S.fim !== null && !ocupado, reag = S.fase === 'reacao' && !ocupado, par = S.fim !== null || ocupado, livre0 = J.en - gasto(S, 0, plano), pode = reag ? reacoes(S, 0) : [];
  const van = vence(S.cl[0], S.cl[1]), aguarda = !!net && net.aguarda && !revel;
  const carta = (l, p, x) => { const f = forca(S, l, p, x), cl = !(x.uid in antes) ? 'novo' : antes[x.uid] !== f ? 'muda' : ''; agora[x.uid] = f; return cartaH(x.id, { f, semCusto: true, esc: x.esc, dif: x.uid in antes ? f - antes[x.uid] : 0, cls: cl, at: `data-info="${x.id}"` }); };
  app.innerHTML = `<div class="mesa ${hist ? 'comhist' : ''}"><div class="jogo ${reag ? 'reagindo' : ''}"><div class="ceu">${S.clima ? svg(fundo(CLIMA_ART[S.clima][0], '#3a0d22')) : ''}</div>
  <div class="barra"><div class="quem"><div class="av">${retrato(S.cl[1])}</div><div>${S.nomeOp || S.cl[1]}<small>${S.p[1].mao.length} na mão${S.dobrou[1] ? ', dobrou' : ''}</small></div></div>
  <button class="aposta" data-a="dobra" ${S.dobrou[0] || par || S.turno >= TURNOS ? 'disabled' : ''}>${valor(S)}<small>${S.dobrou[0] ? 'Dobrado' : S.turno >= TURNOS ? 'Final' : 'Dobrar'}</small></button>
  <button class="sec" data-a="clima" style="text-align:right;font-size:15px">${S.clima || 'Céu limpo'}<small>${S.turno < 3 ? `Turno 3: ${S.prev[0]}` : S.turno < 5 ? `Turno 5: ${S.prev[1]}` : 'Sem mudança prevista'}</small></button></div>
  <div class="locais">${T.map(l => {
    const L = S.loc[l], a = total(S, l, 0), b = total(S, l, 1), pl = plano.filter(x => x.l === l).map(x => J.mao.find(y => y.uid === x.uid)).filter(Boolean), fen = fenomeno(S, L), ok = c && !par && (reag ? pode.some(r => r.uid === c.uid && r.l === l) : !impede(S, 0, c, l, plano));
    return `<div class="local ${ok ? 'alvo' : ''} ${L.tranca[0] === S.turno && !ocupado ? 'tranc' : ''}" data-l="${l}"><div class="lado ini">${L.lado[1].map(x => carta(l, 1, x)).join('')}</div>
    <div class="meio"><span class="pt a ${b > a ? 'g' : ''}">${b}</span><button class="lugar" data-loc="${l}">${L.rev ? svg(paisagem(L.id)) : svg(fundo('#7a2a48', '#3a0d22'))}<b>${L.rev ? L.id : 'Oculto'}</b><span class="tx">${L.tranca[0] === S.turno && !ocupado ? 'Trancado para você neste turno' : L.rev ? (fen ? `${fen}! ` : '') + CAMPOS[L.id] : `Aparece no turno ${l + 1}`}</span></button><span class="pt b ${a > b ? 'g' : ''}">${a}</span></div>
    <div class="lado">${L.lado[0].map(x => carta(l, 0, x)).join('')}${pl.map(x => cartaH(x.id, { base: x.b, esc: x.esc, custo: custo(S, 0, x), cls: 'plano', at: `data-tira="${x.uid}"` })).join('')}</div></div>`;
  }).join('')}</div>
  <div class="info" aria-live="polite">${revel || (aguarda ? '<b>Esperando o oponente.</b> Sua escolha já foi enviada.' : '') || (!info && reag ? `<b>Reagir?</b> Você tem ${J.en} de mana sobrando. Escolha uma Reação acesa e um local aceso, ou siga sem reagir.` : '') || (info ? `<b>${info.id}.</b> ${info.txt || descreve(info.id)} ${info.erro ? `<span class="x">${info.erro}</span>` : ''}` : `<b>Turno ${S.turno} de ${TURNOS}.</b> ${van ? `Sua classe tem vantagem: +${VANTAGEM} em cada local.` : S.cl[0] === S.cl[1] ? 'Sem vantagem de classe.' : `O oponente tem vantagem: +${VANTAGEM} em cada local.`} <b>${CLASSE[S.cl[0]].traco}:</b> ${CLASSE[S.cl[0]].tt}`)}</div>
  <div class="mao">${J.mao.filter(x => !plano.some(y => y.uid === x.uid)).map(x => cartaH(x.id, { base: x.b, custo: custo(S, 0, x), cls: (x.uid === sel ? 'sel1 ' : '') + (!par && (reag ? !pode.some(r => r.uid === x.uid) : impede(S, 0, x, undefined, plano)) ? 'nao' : ''), at: `data-mao="${x.uid}"` })).join('')}</div>
  <div class="pe">${reag ? `<button class="fim passa" data-a="fim">Não reagir</button>${net ? '<button class="sec" data-a="fugir">Sair</button>' : ''}<span class="en" aria-label="Mana ${livre0}">${livre0}</span><span class="janela">Janela de reação</span>`
    : acabou ? '<button class="sec" data-a="verres">Resultado</button><button class="sec bhist" data-a="hist">Histórico</button><button class="fim" data-a="menu">Tela inicial</button>'
    : `<button class="sec" data-a="fugir" ${par && !aguarda ? 'disabled' : ''}>Sair</button><button class="sec bhist" data-a="hist">Histórico</button><span class="en" aria-label="Mana ${livre0}">${par ? S.turno : livre0}</span><button class="fim" data-a="fim" ${par ? 'disabled' : ''}>Encerrar turno</button>`}</div></div>
  <aside class="hist" aria-label="Histórico da partida"><header><h3>Histórico</h3><button class="sec" data-a="hist">Fechar</button></header><div class="rola">${historico(S)}</div></aside></div>`;
  const ro = $('.rola'); ro.scrollTop = ro.scrollHeight;
  antes = agora;
}
function historico(S) {
  let t = 0; return (S.hist || []).map(h => `${h.t !== t ? `<h4>Turno ${t = h.t}</h4>` : ''}<p class="${h.p === 0 ? 'eu' : h.p === 1 ? 'ele' : ''}">${h.p === null ? '' : /^re(vela|age)/.test(h.txt) ? `<b>${h.p ? 'Oponente' : 'Você'}</b> ` : `<b>${h.p ? 'Do oponente' : 'Sua'}:</b> `}${h.txt}</p>`).join('');
}
const frags = n => `${n} ${n === 1 ? 'fragmento' : 'fragmentos'}`;
async function aviso(t, ms = 1000) { const a = $('#aviso'); a.textContent = t; a.classList.add('on'); await espera(ms); a.classList.remove('on'); }
let pedida = null, reagDesde = 0; // pedida: partida nova à espera da confirmação de abandonar a atual
function comecaCom(eu, op, modo) { // eu e op: { n, cl, deck }
  if (net) { usaMeu = modo === 'escolha'; vista = 'dois'; return menu(); } // montou o deck com a sala aberta: volta para ela
  if (salvo.G) {
    pedida = [eu, op, modo]; const v = Math.min(salvo.frag, valor(salvo.G));
    return abre(`<h2>Abandonar a partida atual?</h2><p>Você tem uma partida no turno ${salvo.G.turno}. Começar outra conta como fuga: ${v ? `você perde ${frags(v)}` : 'você não tem fragmentos a perder'}.</p><div class="ac"><button class="ouro" data-a="abandona">Abandonar e começar</button><button class="sec" data-a="volta1">Continuar a atual</button><button class="sec" data-a="fecha">Cancelar</button></div>`);
  }
  rodada++; G = novaPartida(eu.cl, op.cl, Date.now(), eu.deck, op.deck); G.modo = modo; G.nomeOp = op.n === op.cl ? op.cl : `${op.n} (${op.cl})`;
  plano = []; sel = info = null; antes = {}; ocupado = false; salvarG(); scrollTo(0, 0); jogo(); aviso(`${eu.n} contra ${op.n}`, 1300);
}
function comeca() {
  const D = deckDe(salvo.cl); if (erroDeck(salvo.cl, D.al, D.ids)) { vista = 'construtor'; return menu(); }
  comecaCom({ n: salvo.cl, cl: salvo.cl, deck: D.ids }, PRONTOS.find(o => o.n === salvo.op) || sorteiaDeck(salvo.cl), 'escolha');
}
const salvarG = () => { if (net) return;  const c = structuredClone(G); salvo.G = G.fim === null ? c : null; salvo.res = G.fim === null ? null : c; salvo.plano = plano; guarda(); };
const gravaPlano = () => { if (net) return;  salvo.plano = plano; guarda(); };
// Anima os quadros de uma etapa já resolvida. Devolve false se a pessoa saiu da partida no meio.
async function anima(q, r) {
  for (const x of q) {
    if (r !== rodada) return false;
    if (x.i.fim) { jogo(x.G, 'Fim do turno.'); await espera(650); }
    else { jogo(x.G, `<b>${x.i.p ? 'Oponente' : 'Você'}${x.i.reacao ? ' reage' : ''}: ${x.i.id}.</b> ${descreve(x.i.id)}`); await espera(1200); }
  }
  return r === rodada;
}
const filma = q => (S, i) => q.push({ i, G: structuredClone(S) });
async function fimT() { // etapa 1: as jogadas saem e são reveladas
  if (ocupado || !G || G.fim !== null) return;
  if (G.fase === 'reacao') return Date.now() - reagDesde < 600 ? undefined : fechaTurno(null); // evita que um clique repetido em Encerrar turno recuse a reação
  if (net) return respondeRede({ t: 'plano', plano });
  ocupado = true; const r = rodada, meu = plano, pi = planoIA(G, 1), q = [], dobra = iaDobra(G); sel = info = null;
  if (dobra) { G.dobrou[1] = 1; jogo(); } // mostra a aposta nova antes de revelar
  plano = [];
  revelar(G, [meu, pi], filma(q)); salvarG(); // salvo já revelado: recarregar a página não refaz o turno
  if (dobra) await aviso('O oponente dobrou a aposta!', 1200);
  if (!await anima(q, r)) return;
  if (reacoes(G, 0).length) { ocupado = false; reagDesde = Date.now(); jogo(); return aviso('Quer reagir?', 800); }
  fechaTurno(null, true);
}
async function fechaTurno(rea, segue) { // etapas 2 e 3: reações e fim do turno
  if (ocupado && !segue) return; if (net) return respondeRede({ t: 'reacao', r: rea }); ocupado = true; const r = rodada, q = [], clima = G.clima; sel = info = null;
  if (rea) reagir(G, 0, rea, filma(q)); reagir(G, 1, reacaoIA(G, 1), filma(q)); encerrar(G, filma(q));
  acerta(salvo, G);
  salvarG(); if (!await anima(q, r)) return;
  ocupado = false; jogo(); if (G.fim !== null) return resultado();
  await aviso(G.clima !== clima ? `Turno ${G.turno}: ${G.clima}` : `Turno ${G.turno}`, 900);
}
function resultado() {
  if (net) return resultadoRede();
  const fugiu = G.fugiu, v = G.mudou, pl = placar(G), g = G.fim === 0;
  abre(`<h2>${fugiu ? 'Você fugiu' : g ? 'Vitória!' : G.fim === 2 ? 'Empate' : 'Derrota'}</h2><p>${fugiu ? v ? `Você perde ${frags(v)}.` : 'Você não tinha fragmentos a perder.' : `Locais: ${pl.v[0]} a ${pl.v[1]}. Força total: ${pl.t[0]} a ${pl.t[1]}.`}</p>${fugiu || G.fim === 2 || !v ? '' : `<p class="frag">${g ? 'Ganhou' : 'Perdeu'} ${frags(v)} do Coração</p>`}<p>Total: ${salvo.frag}</p><div class="ac"><button data-a="${G.modo === 'aleatoria' ? 'aleatoria' : 'jogar'}">Jogar de novo</button><button class="sec" data-a="menu">Tela inicial</button><button class="sec" data-a="fecha">Ver a mesa</button></div>`);
}
const motivo = c => G.fase !== 'reacao' ? impede(G, 0, c, undefined, plano) : CARTA[c.id].ty !== 'reação' ? 'Agora só Reações.' : reacoes(G, 0).some(r => r.uid === c.uid) ? '' : custo(G, 0, c) > G.p[0].en ? 'Falta mana para esta carta.' : 'Esta reação não tem alvo agora.';
function tenta(uid, l) {
  const c = G.p[0].mao.find(x => x.uid === uid); if (!c || ocupado) return;
  if (G.fase === 'reacao') { if (podeReagir(G, 0, c, l)) return fechaTurno({ uid, l }); info = { id: c.id, erro: motivo(c) || 'Esta reação não tem alvo aqui.' }; return jogo(); }
  const e = impede(G, 0, c, l, plano);
  if (e) info = { id: c.id, erro: e }; else { plano.push({ uid, l }); sel = null; info = null; gravaPlano(); } jogo();
}

/* ---------- dois jogadores ---------- */
// net = { papel: 'anf' | 'conv', manda(m), passo, aguarda, ligado, caiuEm, sala, ... }. Enquanto existir, G é só a visão que o anfitrião mandou.
let net = null, fila = Promise.resolve(), achadas = [], procurando = false, avisoSala = '', usaMeu = false, entrada = { ip: '', cod: '' };
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), servida = location.protocol === 'http:' && !App.tem;
const meuDeck = () => { const D = deckDe(salvo.cl); return usaMeu && !erroDeck(salvo.cl, D.al, D.ids) ? { t: 'deck', cl: salvo.cl, al: D.al, ids: D.ids } : { t: 'deck', aleatorio: true }; };
const envia = m => { if (!net) return false; const ok = net.manda(m); if (!ok) aviso('Sem conexão com o oponente', 1200); return ok; };
const respondeRede = m => { if (!envia({ ...m, passo: net.passo })) return; ocupado = net.aguarda = true; sel = info = null; jogo(); };
const RECUSA = { codigo: 'Código errado. Confira os 4 números na tela de quem criou a sala.', cheia: 'Esta sala já tem um convidado.', espera: 'Muitas tentativas. Espere 1 minuto e tente de novo.', fechada: 'A sala foi fechada.', rede: 'Não foi possível conectar. Confira se os dois aparelhos estão no mesmo Wi-Fi e se a sala está aberta.', bt: 'Não foi possível conectar por Bluetooth. Aproxime os aparelhos e aceite o pareamento.', negado: 'Sem a permissão de Bluetooth, não dá para jogar por aproximação. Você ainda pode usar Wi-Fi ou IP.', desligado: 'O Bluetooth está desligado.', sembt: 'Este aparelho não tem Bluetooth.' };
function telaDois() {
  const D = deckDe(salvo.cl), pode = !erroDeck(salvo.cl, D.al, D.ids);
  const deck = `<section class="cx"><h2>Seu deck</h2><div class="monta" role="group" aria-label="Seu deck"><button class="sec" data-a="dkSorte" aria-pressed="${!usaMeu}">Deck aleatório</button><button class="sec" data-a="dkMeu" aria-pressed="${usaMeu}" ${pode ? '' : 'disabled'}>Meu deck: ${salvo.cl}</button><button class="sec" data-v="construtor">Trocar deck</button></div></section>`;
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
  return `<section class="cx" aria-live="polite">${passos}<p>${net.ligado ? (net.papel === 'anf' ? 'O outro jogador entrou. ' : '') + (p[0] ? 'Esperando o outro jogador ficar pronto.' : p[1] ? 'O outro jogador está pronto.' : 'Escolha seu deck e toque em Pronto.') : net.papel === 'anf' ? 'Esperando o outro jogador entrar.' : ''}</p><div class="monta"><button data-a="pronto" ${p[0] || !net.ligado ? 'disabled' : ''}>${p[0] ? 'Pronto!' : 'Pronto'}</button><button class="sec" data-a="fechaRede">Sair da sala</button></div></section>`;
}
const mostraSala = () => { if (vista === 'dois' && !G) mantemFoco(telaDois); };
function resultadoRede() {
  const v = G.mudou || 0, pl = placar(G), g = G.fim === 0, t = G.nula ? 'Partida encerrada' : G.fugiu ? 'Você fugiu' : G.opFugiu ? 'O oponente fugiu' : g ? 'Vitória!' : G.fim === 2 ? 'Empate' : 'Derrota';
  abre(`<h2>${t}</h2><p>${G.nula ? 'A conexão caiu. Ninguém ganha nem perde fragmentos.' : `Locais: ${pl.v[0]} a ${pl.v[1]}. Força total: ${pl.t[0]} a ${pl.t[1]}.`}</p>${v ? `<p class="frag">${g ? 'Ganhou' : 'Perdeu'} ${frags(v)} do Coração</p>` : ''}<p>Total: ${salvo.frag}</p>${net.rev[1] ? '<p><b>O oponente quer revanche.</b></p>' : ''}<div class="ac"><button data-a="revanche" ${net.rev[0] || !net.ligado ? 'disabled' : ''}>${net.rev[0] ? 'Esperando o oponente' : 'Revanche'}</button><button class="sec" data-a="menu">Sair da sala</button><button class="sec" data-a="fecha">Ver a mesa</button></div>`);
}
// Estados chegam em ordem; se um ainda está sendo animado, o próximo espera.
function chega(m) { const n = net; fila = fila.then(() => net === n && trata(m)).catch(e => { console.error(e); }); }
async function trata(m) {
  if (m.t === 'op') { net.ligado = m.ligado; if (net.papel === 'anf') marcaQueda(!m.ligado); if (G && G.fim !== null && dlg.open) resultadoRede(); return; }
  if (m.t === 'sala') { net.pronto = m.pronto; net.ligado = net.papel === 'conv' || m.ligado; if (m.erro) avisoSala = 'O anfitrião recusou o deck. Escolha outro.'; if (net.papel === 'conv' && G) { G = null; vista = 'dois'; } return G ? undefined : vista === 'dois' ? mostraSala() : undefined; }
  const outra = !G || G.id !== m.G.id, novo = outra || net.passo !== m.passo, clima = G?.clima, turno = G?.turno, r = outra ? ++rodada : rodada; net.rev = m.rev; net.ligado = net.papel === 'conv' || m.ligado; avisoSala = '';
  if (outra) { if (dlg.open) dlg.close(); plano = []; sel = info = null; antes = {}; scrollTo(0, 0); }
  if (m.G.fim !== null) { Rede.acertaRede(salvo, m.G); guarda(); }
  if (m.q.length) { if (dlg.open) dlg.close(); ocupado = true; net.aguarda = false; plano = []; sel = info = null; G = m.G; if (!await anima(m.q, r)) return; }
  G = m.G; net.passo = m.passo; if (novo) { plano = []; sel = info = null; }
  net.aguarda = m.pede === 'espera' || (m.feito && m.pede !== 'fim'); ocupado = net.aguarda; if (m.pede === 'reacao' && novo) reagDesde = Date.now(); jogo();
  if (m.pede === 'fim') return resultadoRede();
  if (m.novo === 'opDobrou') aviso('O oponente dobrou a aposta!', 1200); else if (m.novo === 'dobrou') aviso('Aposta dobrada!', 900); else if (m.novo === 'semAlvo') aviso('Sua reação ficou sem alvo e voltou para a mão', 1600);
  else if (outra) aviso(`${G.cl[0]} contra ${G.cl[1]}`, 1300); else if (m.pede === 'reacao' && novo) aviso('Quer reagir?', 800); else if (turno !== G.turno) aviso(G.clima !== clima ? `Turno ${G.turno}: ${G.clima}` : `Turno ${G.turno}`, 900);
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
    if (m.t === 'pedido') { ouvi = Date.now(); if (m.d === '{"t":"tchau"}') { App.chama('libera'); return; } if (!A.recebe(1, m.d) && ++ruins > 10) App.chama('derruba'); }
    if (m.t === 'bt') { net.bt = m.ok; avisoSala = m.ok ? '' : RECUSA[m.m] || RECUSA.bt; mostraSala(); }
  });
  pulso = setInterval(() => { A.pulsa(); if (net?.ligado && Date.now() - ouvi > Rede.MUDO) App.chama('derruba'); }, Rede.PULSO);
  App.chama('criaSala'); mostraSala();
}
function entraSala(s) { // s: { via, ip, porta, cod, ficha }
  avisoSala = ''; s = { ...s, ficha: s.ficha || Rede.sorteia(16), em: Date.now() }; salvo.sala = s; guarda();
  const abreCanal = s.via === 'web' ? Rede.abreWeb(s.ip, s.porta, s.cod, s.ficha) : App.canal(() => s.via === 'bt' ? App.chama('entraBt', s.ip, s.cod, s.ficha) : App.chama('entra', s.ip, s.porta, s.cod, s.ficha));
  const n = net = { papel: 'conv', pronto: [false, false], rev: [false, false], ligado: false, passo: 0, manda: m => n.c.envia(m), sai: () => n.c.sai() };
  n.c = Rede.Convidado({ abre: abreCanal, paciencia: s.via === 'bt' ? 60000 : undefined, aoEstado: m => net === n && chega(m), aoMudar(sit, motivo) {
    if (net !== n) return; if (motivo === 'rede' && s.via === 'bt') motivo = 'bt'; n.ligado = sit === 'ligado';
    if (sit === 'ligado') { salvo.sala = { ...s, em: Date.now() }; guarda(); marcaQueda(false); }
    if (sit === 'caiu') { marcaQueda(true); if (G && G.fim !== null && dlg.open) resultadoRede(); }
    if (sit === 'recusado' || sit === 'fechou') { const emJogo = G && G.fim === null, acabada = G && G.fim !== null; if (emJogo || acabada) { n.ligado = false; if (emJogo) { rodada++; G.fim = 2; G.fase = 'fim'; G.nula = true; ocupado = false; jogo(); } marcaQueda(false); if (emJogo || dlg.open) resultadoRede(); return; } net = null; if (motivo !== 'rede' && motivo !== 'bt') salvo.sala = null; guarda(); avisoSala = sit === 'fechou' ? RECUSA.fechada : RECUSA[motivo] || RECUSA.rede; G = null; }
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
App.ouve(m => { if (m.t === 'voltar') { if (dlg.open) dlg.close(); else if (hist && $('.mesa')) ACAO.hist(); else if (G && G.fim === null) { if (!ocupado || net?.aguarda) ACAO.fugir(); } else if (G || vista !== 'inicio' || $('.sorteio')) ACAO.menu(); else App.chama('sai'); } });
const ACAO_REDE = {
  dois: () => { vista = 'dois'; avisoSala = ''; menu(); scrollTo(0, 0); }, dkSorte: () => { usaMeu = false; telaDois(); }, dkMeu: () => { usaMeu = true; telaDois(); },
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
  regras, fecha: () => dlg.close(), verres: () => resultado(), menu: () => { rodada++; if (net) saiDaRede(); salvo.res = null; guarda(); ocupado = false; if (dlg.open) dlg.close(); vista = 'inicio'; menu(); scrollTo(0, 0); },
  jogar: () => { if (dlg.open) dlg.close(); comeca(); }, voltar: () => { rodada++; G = structuredClone(salvo.G); plano = [...salvo.plano]; sel = info = null; antes = {}; ocupado = false; scrollTo(0, 0); jogo(); if (G.fase === 'reacao' && !reacoes(G, 0).length) fechaTurno(null); },
  fim: fimT, dobra: () => { if (ocupado) return; if (net) return envia({ t: 'dobra' }); G.dobrou[0] = 1; salvarG(); jogo(); aviso('Aposta dobrada!', 900); },
  hist: () => { hist = !hist; $('.mesa').classList.toggle('comhist', hist); },
  aleatoria: () => { if (dlg.open) dlg.close(); ocupado = false; mostraSorteio(); }, comecar: () => comecaCom(par2[0], par2[1], 'aleatoria'),
  padrao: () => gravaDeck('', [...CLASSE[salvo.cl].deck]), limpar: () => gravaDeck(deckDe(salvo.cl).al, []),
  clima: () => { info = G.clima ? { id: G.clima, txt: CLIMAS[G.clima] } : { id: 'Céu limpo', txt: 'Nenhum clima ativo ainda.' }; if (!ocupado) jogo(); },
  fugir: () => { const v = Math.min(salvo.frag, valor(G)); if (net) return abre(`<h2>Fugir da partida?</h2><p>${v ? `Você perde ${frags(v)}` : 'Você não tem fragmentos a perder'}, o oponente vence e a partida termina agora.</p><div class="ac"><button class="ouro" data-a="foge">Fugir</button><button class="sec" data-a="fecha">Continuar jogando</button></div>`); abre(`<h2>Sair da partida</h2><p>Guarde a partida para continuar depois, sem custo. Ou fuja: ${v ? `você perde ${frags(v)}` : 'você não tem fragmentos a perder'} e ela termina agora.</p><div class="ac"><button data-a="deixa">Guardar e sair</button><button class="ouro" data-a="foge">Fugir</button><button class="sec" data-a="fecha">Continuar jogando</button></div>`); },
  deixa: () => { gravaPlano(); ACAO.menu(); },
  foge: () => { if (!G || G.fim !== null) return; if (net) { dlg.close(); return envia({ t: 'foge' }); } rodada++; plano = []; acerta(salvo, G, true); salvarG(); jogo(); resultado(); },
  abandona: () => { if (!pedida || !salvo.G) return; acerta(salvo, salvo.G, true); guarda(); dlg.close(); comecaCom(...pedida); pedida = null; }, volta1: () => { dlg.close(); ACAO.voltar(); },
  ...ACAO_REDE,
};
dlg.addEventListener('close', () => { if (G && document.activeElement === document.body) $('.fim')?.focus({ preventScroll: true }); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && hist && !dlg.open && $('.mesa')) ACAO.hist(); });
let arr = null, solto = 0;
document.addEventListener('click', e => {
  if (Date.now() - solto < 80) return;
  const t = e.target.closest('[data-a],[data-cl],[data-ver],[data-v],[data-pega],[data-arq],[data-mao],[data-tira],[data-info],[data-loc],[data-l]'); if (!t || t.disabled) return; const d = t.dataset;
  if (d.a) return ACAO[d.a](t);
  if (d.cl) { salvo.cl = d.cl; guarda(); const y = scrollY; menu(); scrollTo(0, y); $(`[data-cl="${d.cl}"]`).focus({ preventScroll: true }); if (innerWidth < 960) $('#ficha').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); return; }
  if (d.v) { if (net && d.v === 'inicio') saiDaRede(); vista = d.v; menu(); return scrollTo(0, 0); }
  if (d.ver) return verCarta(d.ver);
  if (d.arq) { const a = ARQUETIPOS[d.arq]; salvo.cl = a.cl; return gravaDeck(a.al, [...a.deck]); }
  if (d.pega) { const D = deckDe(salvo.cl), tem = D.ids.includes(d.pega); gravaDeck(D.al, tem ? D.ids.filter(x => x !== d.pega) : [...D.ids, d.pega]); return $(`[data-pega="${CSS.escape(d.pega)}"]`).focus({ preventScroll: true }); }
  if (!G || ocupado) return;
  if (d.mao) { const u = +d.mao, c = G.p[0].mao.find(x => x.uid === u); if (G.fim !== null) return; sel = sel === u ? null : u; info = sel ? { id: c.id, erro: motivo(c) } : null; return jogo(); }
  if (d.tira) { plano = planoValido(G, plano.filter(x => x.uid !== +d.tira)); info = null; gravaPlano(); return jogo(); }
  const col = t.closest('[data-l]'); if (sel && col && G.fim === null) return tenta(sel, +col.dataset.l);
  if (d.info) info = { id: d.info }; else if (d.loc) { const L = G.loc[d.loc]; info = L.rev ? { id: L.id, txt: `${CAMPOS[L.id]}${famDe(L.id) >= 0 ? ` Cartas da família ${FAMILIAS[famDe(L.id)].n} têm +1. Com ${FAMILIAS[famDe(L.id)].clima}, vira ${FAMILIAS[famDe(L.id)].fen}: +3 no local para quem tiver uma carta da família aqui.` : ''}` } : { id: 'Local oculto', txt: `Aparece no turno ${+d.loc + 1}. Você já pode jogar aqui.` }; } else return; jogo();
});
document.addEventListener('change', e => { const i = e.target.id, v = e.target.value;
  if (i === 'op') { salvo.op = v; guarda(); }
  if (i === 'al') { const D = deckDe(salvo.cl); gravaDeck(v, D.ids.filter(id => reserva(salvo.cl, v).includes(id))); $('#al').focus({ preventScroll: true }); }
  if (i === 'fcl' || i === 'fty') { filtro[i === 'fcl' ? 'cl' : 'ty'] = v; galeria(); $('#' + i).focus(); } });
// Arrastar cartas da mão
document.addEventListener('pointerdown', e => { const t = e.target.closest('[data-mao]'); if (t && G && !ocupado && G.fim === null && e.button === 0) arr = { uid: +t.dataset.mao, x: e.clientX, y: e.clientY, el: t, f: null }; });
document.addEventListener('pointermove', e => {
  if (!arr) return;
  if (!arr.f && Math.hypot(e.clientX - arr.x, e.clientY - arr.y) > 10) {
    sel = arr.uid; const c = G.p[0].mao.find(x => x.uid === sel); info = { id: c.id, erro: motivo(c) }; const h = arr.el.outerHTML; jogo();
    arr.f = document.createElement('div'); arr.f.className = 'fant'; arr.f.innerHTML = h; document.body.append(arr.f);
  }
  if (arr.f) { arr.f.style.left = e.clientX + 'px'; arr.f.style.top = e.clientY + 'px'; }
});
document.addEventListener('pointerup', e => { const a = arr; arr = null; if (!a || !a.f) return; a.f.remove(); solto = Date.now(); const col = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-l]'); sel = null; if (col) tenta(a.uid, +col.dataset.l); else jogo(); });
document.addEventListener('pointercancel', () => { if (arr?.f) arr.f.remove(); arr = null; });
if (salvo.res) { G = structuredClone(salvo.res); jogo(); resultado(); } else menu();
}
