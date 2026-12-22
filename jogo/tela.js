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
const cache = {}, img = id => (cache[id] ??= arte(id));

function cartaH(id, o = {}) {
  const d = CARTA[id], base = o.base ?? d.p, f = o.f ?? base, cu = o.custo ?? d.cost;
  return `<button class="carta ${d.ty} ${(o.cls || '') + (o.esc ? ' esc' : '')}" ${o.at || ''} aria-label="${id}, custo ${cu}${d.magia ? ', ' + d.ty : ', força ' + f}${o.esc ? ', com Escudo' : ''}"><span class="im">${img(id)}</span>${o.semCusto ? '' : `<span class="c">${cu}</span>`}${d.magia ? '' : `<span class="f ${f > d.p ? 'mais' : f < d.p ? 'menos' : ''}">${f}</span>`}<span class="n">${id}</span>${o.dif ? `<span class="dif ${o.dif > 0 ? 'mais' : 'menos'}">${o.dif > 0 ? '+' : ''}${o.dif}</span>` : ''}</button>`;
}
const descreve = id => { const d = CARTA[id]; return `${d.req ? `Combo: precisa de ${d.req} em jogo. ` : ''}${d.txt || 'Sem efeito, só força.'}`; };

/* ---------- início, construtor de decks e galeria ---------- */
const maius = s => s[0].toUpperCase() + s.slice(1);
const cabeca = (tit, sub, volta) => `<div class="topo"><div><h1>${tit}</h1><p>${sub}</p></div><div class="acoes"><span class="frag">${salvo.frag} fragmentos do Coração</span>${volta ? '<button class="sec" data-v="inicio">Voltar ao início</button>' : ''}<button class="sec" data-a="regras">Como jogar</button></div></div>`;
function menu() { G = null; ({ inicio: telaInicial, construtor, galeria })[vista](); }
function telaInicial() {
  const leque = ['Vermithrax, o Céu em Chamas', 'Serafiel, Lâmina da Aurora', 'Ghorruum, o Fundo do Mar', 'Ilyra, a Última Flecha', 'Azhkar, Senhor dos Contratos'];
  app.innerHTML = cabeca('As 21 Linhagens', 'Três locais, seis turnos e um clima que muda tudo.') + `<div class="inicio"><div class="leque" aria-hidden="true">${leque.map(id => `<div>${cartaH(id, { at: 'tabindex="-1"' })}</div>`).join('')}</div>
  <div class="modos">${salvo.G ? '<button class="ouro" data-a="voltar"><b>Continuar partida</b><span>Volta ao turno em que você parou</span></button>' : ''}
  <button data-a="aleatoria"><b>Partida aleatória</b><span>O jogo sorteia o seu deck e o do oponente</span></button>
  <button data-v="construtor"><b>Escolher meu deck</b><span>Escolha uma das 21 classes ou monte suas 21 cartas</span></button>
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
  const van = vence(S.cl[0], S.cl[1]);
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
  <div class="info" aria-live="polite">${revel || (!info && reag ? `<b>Reagir?</b> Você tem ${J.en} de mana sobrando. Escolha uma Reação acesa e um local aceso, ou siga sem reagir.` : '') || (info ? `<b>${info.id}.</b> ${info.txt || descreve(info.id)} ${info.erro ? `<span class="x">${info.erro}</span>` : ''}` : `<b>Turno ${S.turno} de ${TURNOS}.</b> ${van ? `Sua classe tem vantagem: +${VANTAGEM} em cada local.` : S.cl[0] === S.cl[1] ? 'Sem vantagem de classe.' : `O oponente tem vantagem: +${VANTAGEM} em cada local.`} <b>${CLASSE[S.cl[0]].traco}:</b> ${CLASSE[S.cl[0]].tt}`)}</div>
  <div class="mao">${J.mao.filter(x => !plano.some(y => y.uid === x.uid)).map(x => cartaH(x.id, { base: x.b, custo: custo(S, 0, x), cls: (x.uid === sel ? 'sel1 ' : '') + (!par && (reag ? !pode.some(r => r.uid === x.uid) : impede(S, 0, x, undefined, plano)) ? 'nao' : ''), at: `data-mao="${x.uid}"` })).join('')}</div>
  <div class="pe">${reag ? `<button class="fim passa" data-a="fim">Não reagir</button><span class="en" aria-label="Mana ${livre0}">${livre0}</span><span class="janela">Janela de reação</span>`
    : acabou ? '<button class="sec" data-a="verres">Resultado</button><button class="sec bhist" data-a="hist">Histórico</button><button class="fim" data-a="menu">Tela inicial</button>'
    : `<button class="sec" data-a="fugir" ${par ? 'disabled' : ''}>Sair</button><button class="sec bhist" data-a="hist">Histórico</button><span class="en" aria-label="Mana ${livre0}">${par ? S.turno : livre0}</span><button class="fim" data-a="fim" ${par ? 'disabled' : ''}>Encerrar turno</button>`}</div></div>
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
const salvarG = () => { const c = structuredClone(G); salvo.G = G.fim === null ? c : null; salvo.res = G.fim === null ? null : c; salvo.plano = plano; guarda(); };
const gravaPlano = () => { salvo.plano = plano; guarda(); };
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
  if (ocupado && !segue) return; ocupado = true; const r = rodada, q = [], clima = G.clima; sel = info = null;
  if (rea) reagir(G, 0, rea, filma(q)); reagir(G, 1, reacaoIA(G, 1), filma(q)); encerrar(G, filma(q));
  acerta(salvo, G);
  salvarG(); if (!await anima(q, r)) return;
  ocupado = false; jogo(); if (G.fim !== null) return resultado();
  await aviso(G.clima !== clima ? `Turno ${G.turno}: ${G.clima}` : `Turno ${G.turno}`, 900);
}
function resultado() {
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
const ACAO = {
  regras, fecha: () => dlg.close(), verres: () => resultado(), menu: () => { rodada++; salvo.res = null; guarda(); ocupado = false; if (dlg.open) dlg.close(); vista = 'inicio'; menu(); scrollTo(0, 0); },
  jogar: () => { if (dlg.open) dlg.close(); comeca(); }, voltar: () => { rodada++; G = structuredClone(salvo.G); plano = [...salvo.plano]; sel = info = null; antes = {}; ocupado = false; scrollTo(0, 0); jogo(); if (G.fase === 'reacao' && !reacoes(G, 0).length) fechaTurno(null); },
  fim: fimT, dobra: () => { if (ocupado) return; G.dobrou[0] = 1; salvarG(); jogo(); aviso('Aposta dobrada!', 900); },
  hist: () => { hist = !hist; $('.mesa').classList.toggle('comhist', hist); },
  aleatoria: () => { if (dlg.open) dlg.close(); ocupado = false; mostraSorteio(); }, comecar: () => comecaCom(par2[0], par2[1], 'aleatoria'),
  padrao: () => gravaDeck('', [...CLASSE[salvo.cl].deck]), limpar: () => gravaDeck(deckDe(salvo.cl).al, []),
  clima: () => { info = G.clima ? { id: G.clima, txt: CLIMAS[G.clima] } : { id: 'Céu limpo', txt: 'Nenhum clima ativo ainda.' }; if (!ocupado) jogo(); },
  fugir: () => { const v = Math.min(salvo.frag, valor(G)); abre(`<h2>Sair da partida</h2><p>Guarde a partida para continuar depois, sem custo. Ou fuja: ${v ? `você perde ${frags(v)}` : 'você não tem fragmentos a perder'} e ela termina agora.</p><div class="ac"><button data-a="deixa">Guardar e sair</button><button class="ouro" data-a="foge">Fugir</button><button class="sec" data-a="fecha">Continuar jogando</button></div>`); },
  deixa: () => { gravaPlano(); ACAO.menu(); },
  foge: () => { if (!G || G.fim !== null) return; rodada++; plano = []; acerta(salvo, G, true); salvarG(); jogo(); resultado(); },
  abandona: () => { if (!pedida || !salvo.G) return; acerta(salvo, salvo.G, true); guarda(); dlg.close(); comecaCom(...pedida); pedida = null; }, volta1: () => { dlg.close(); ACAO.voltar(); },
};
dlg.addEventListener('close', () => { if (G && document.activeElement === document.body) $('.fim')?.focus({ preventScroll: true }); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && hist && !dlg.open && $('.mesa')) ACAO.hist(); });
let arr = null, solto = 0;
document.addEventListener('click', e => {
  if (Date.now() - solto < 80) return;
  const t = e.target.closest('[data-a],[data-cl],[data-ver],[data-v],[data-pega],[data-arq],[data-mao],[data-tira],[data-info],[data-loc],[data-l]'); if (!t || t.disabled) return; const d = t.dataset;
  if (d.a) return ACAO[d.a]();
  if (d.cl) { salvo.cl = d.cl; guarda(); const y = scrollY; menu(); scrollTo(0, y); $(`[data-cl="${d.cl}"]`).focus({ preventScroll: true }); if (innerWidth < 960) $('#ficha').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); return; }
  if (d.v) { vista = d.v; menu(); return scrollTo(0, 0); }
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
