// Dois jogadores. O anfitrião é a autoridade: só ele roda as regras. Cada lado, inclusive o do anfitrião, recebe apenas a própria visão.
// Nada aqui toca na tela. Tudo que chega pela rede passa por lePedido (no anfitrião) ou leEstado (nos dois lados) antes de ser usado.
const Rede = (() => {
  const QUEDA = 60000, MUDO = 15000, PULSO = 5000, MAX_PEDIDO = 8192, MAX_ESTADO = 600000;
  const objeto = x => !!x && typeof x === 'object' && !Array.isArray(x), sim = x => x === true;
  const sorteia = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map(x => x.toString(16).padStart(2, '0')).join(''); };
  const sinais = x => ({ ...(x.marca && { marca: true }), ...(x.mudo && { mudo: true }), ...(x.ven && { ven: x.ven }) }); // marcas visíveis na carta
  const cega = () => ({ uid: 1, id: 'Broto', b: 1, m: 0, c: 0, esc: false }), carta = (x, minha) => ({ uid: x.uid, id: x.id, b: x.b, m: x.m, c: minha ? x.c : 0, esc: x.esc, ...sinais(x) });

  /* ---------- o que o jogador p pode ver, sempre como se fosse o jogador 0 ---------- */
  // Escondido: mão, mana e reação do outro, ordem dos dois baralhos, semente, locais ainda ocultos e a previsão do turno 5 antes da hora.
  function visao(G, p) {
    const q = 1 - p, lados = a => [a[p], a[q]], J = i => { const j = G.p[i], eu = i === p; return { deck: j.deck.length, mao: eu ? j.mao.map(x => carta(x, true)) : j.mao.length, en: eu ? j.en : 0, extra: eu ? j.extra : 0, cem: j.cem.map(x => ({ id: x.id, b: x.b })), mortas: j.mortas }; };
    return {
      id: G.id, fase: G.fase, turno: G.turno, cl: lados(G.cl), clima: G.clima, mud: G.mud || 0, prev: [G.prev[0], G.turno < 3 ? G.prev[0] : G.prev[1]], dobrou: lados(G.dobrou), reagiu: [G.reagiu[p], false],
      revel: lados(G.revel).map(v => v.map(x => ({ l: x.l, uid: x.uid }))),
      loc: G.loc.map(L => ({ id: L.rev ? L.id : 'Ruínas Silenciosas', rev: L.rev, lado: lados(L.lado).map((v, i) => v.map(x => carta(x, !i))), tranca: lados(L.tranca), usou: lados(L.usou), mag: lados(L.mag || [0, 0]) })), p: [J(p), J(q)],
      fim: G.fim === null || G.fim === 2 ? G.fim : G.fim === p ? 0 : 1, fugiu: G.quemFugiu === undefined ? null : G.quemFugiu === p ? 0 : 1, nula: !!G.nula,
    };
  }
  const historia = (G, p) => G.hist.map(h => ({ t: h.t, p: h.p === null ? null : h.p === p ? 0 : 1, txt: h.txt }));

  /* ---------- leitura do que chega ---------- */
  const json = (t, max) => { if (typeof t !== 'string' || t.length > max) return null; try { const m = JSON.parse(t); return objeto(m) ? m : null; } catch { return null; } };
  // Refaz a visão campo a campo. Devolve uma partida que a tela sabe desenhar, ou null.
  function montaVisao(V, hist) {
    try {
      const conta = (n, max) => inteiro(n, 0, max), mao = V.p[0].mao;
      if (!conta(V.p[1].mao, MAO_MAX) || !V.p.every(j => conta(j.deck, 60)) || !/^[0-9a-f]{12}$/.test(V.id) || !['acao', 'reacao', 'fim'].includes(V.fase) || ![null, 0, 1, 2].includes(V.fim) || (V.fase === 'fim') !== (V.fim !== null) || ![null, 0, 1].includes(V.fugiu) || typeof V.nula !== 'boolean') return null;
      const c = x => ({ uid: x.uid, id: x.id, b: x.b, m: x.m, c: x.c, esc: x.esc, ...sinais(x) }), r = v => v.map(x => ({ l: x.l, uid: x.uid }));
      const G = {
        v: 3, seed: 1, uid: 900000000, hist, fase: V.fase === 'fim' ? 'acao' : V.fase, turno: V.turno, cl: [...V.cl], clima: V.clima, mud: V.mud, prev: [...V.prev], dobrou: [...V.dobrou], reagiu: [...V.reagiu], revel: V.revel.map(r), jogadas: [[], []], aposta: 1, fim: null,
        loc: V.loc.map(L => ({ id: L.id, rev: L.rev, lado: L.lado.map(v => v.map(c)), tranca: [...L.tranca], usou: [...L.usou], mag: [...(L.mag || [0, 0])] })),
        p: V.p.map((j, i) => ({ deck: Array(j.deck).fill('Broto'), mao: i ? Array.from({ length: j.mao }, cega) : mao.map(c), en: j.en, extra: j.extra, cem: j.cem.map(x => ({ id: x.id, b: x.b })), mortas: j.mortas })),
      };
      if (hist.length > 600 || hist.some(h => h.txt.length > 200) || !partidaValida(G)) return null;
      Object.assign(G, { id: V.id, fase: V.fase, fim: V.fim, nula: V.nula, modo: 'rede' }); if (V.fugiu === 0) G.fugiu = true; if (V.fugiu === 1) G.opFugiu = true; return G;
    } catch { return null; }
  }
  function leEstado(t) { // mensagens do anfitrião
    const m = json(t, MAX_ESTADO); if (!m) return null;
    if (m.t === 'p' || m.t === 'tchau') return { t: m.t };
    const nomes = [limpaNome(m.nomes?.[0]), limpaNome(m.nomes?.[1])];
    if (m.t === 'sala') return { t: 'sala', nomes, pronto: [sim(m.pronto?.[0]), sim(m.pronto?.[1])], ligado: sim(m.ligado), erro: sim(m.erro) };
    if (m.t === 'op') return { t: 'op', ligado: sim(m.ligado) };
    if (m.t !== 'estado' || !inteiro(m.passo, 0, 999) || !['acao', 'reacao', 'espera', 'fim'].includes(m.pede) || !Array.isArray(m.q) || m.q.length > 60 || !Array.isArray(m.hist)) return null;
    let hist; try { hist = m.hist.map(h => ({ t: h.t, p: h.p, txt: h.txt })); if (!hist.every(h => typeof h.txt === 'string')) return null; } catch { return null; }
    const G = montaVisao(m.G, hist); if (!G) return null; G.nomes = nomes; const q = [];
    for (const x of m.q) {
      if (!objeto(x) || !objeto(x.i) || !inteiro(x.n, 0, hist.length)) return null; const i = x.i, V = montaVisao(x.G, hist.slice(0, x.n)); if (!V) return null; V.nomes = nomes;
      if (sim(i.fim)) q.push({ i: { fim: true }, G: V }); else if (temNo(CARTA, i.id) && [0, 1].includes(i.p) && inteiro(i.l, 0, EXTRA - 1)) q.push({ i: { p: i.p, id: i.id, l: i.l, reacao: sim(i.reacao) }, G: V }); else return null;
    }
    return { t: 'estado', passo: m.passo, pede: m.pede, feito: sim(m.feito), opFeito: sim(m.opFeito), ligado: sim(m.ligado), rev: [sim(m.rev?.[0]), sim(m.rev?.[1])], novo: ['dobrou', 'opDobrou', 'semAlvo'].includes(m.novo) ? m.novo : '', G, q };
  }
  const jogada = x => objeto(x) && inteiro(x.uid, 1) && inteiro(x.l, 0, EXTRA - 1) ? { uid: x.uid, l: x.l } : null;
  function leDeck(m) { // null = inválido
    if (m.aleatorio === true) return { aleatorio: true }; if (m.misto === true) return { misto: true };
    if (!temNo(CLASSE, m.cl) || !(m.al === '' || (temNo(CLASSE, m.al) && m.al !== m.cl)) || !Array.isArray(m.ids) || m.ids.length !== DECK_N || !m.ids.every(id => temNo(CARTA, id))) return null;
    return erroDeck(m.cl, m.al, m.ids) ? null : { n: m.cl, cl: m.cl, deck: [...m.ids] };
  }
  function lePedido(t) { // mensagens do convidado
    const m = json(t, MAX_PEDIDO); if (!m) return null;
    if (['p', 'cheguei', 'dobra', 'foge', 'revanche', 'anula', 'tchau'].includes(m.t)) return { t: m.t, passo: inteiro(m.passo, 0, 999) ? m.passo : -1 };
    if (m.t === 'deck') return { t: 'deck', d: leDeck(m), nome: limpaNome(m.nome) };
    if (m.t === 'plano' && inteiro(m.passo, 0, 999) && Array.isArray(m.plano) && m.plano.length <= MAO_MAX) { const plano = m.plano.map(jogada); return plano.includes(null) ? null : { t: 'plano', passo: m.passo, plano }; }
    if (m.t === 'reacao' && inteiro(m.passo, 0, 999)) { const r = m.r === null ? null : jogada(m.r); return m.r !== null && !r ? null : { t: 'reacao', passo: m.passo, r }; }
    return null;
  }

  /* ---------- anfitrião ---------- */
  // paraMim e paraOutro recebem texto. Jogador 0 = anfitrião, 1 = convidado.
  function Anfitriao({ paraMim, paraOutro }) {
    let G = null, passo = 0, ligado = false, vaga = false, deck = [null, null], nome = ['', ''], feito = [false, false], resp = [null, null], rev = [false, false];
    const manda = (p, m) => { if (p === 0) paraMim(JSON.stringify(m)); else if (ligado) paraOutro(JSON.stringify(m)); };
    const pede = p => G.fim !== null ? 'fim' : G.fase === 'acao' ? 'acao' : feito[p] ? 'espera' : 'reacao';
    function estado(p, q = [], novo = '') {
      manda(p, { t: 'estado', nomes: [nome[p], nome[1 - p]], passo, pede: pede(p), feito: feito[p], opFeito: G.fase === 'acao' && feito[1 - p], ligado, rev: [rev[p], rev[1 - p]], novo, G: visao(G, p), hist: historia(G, p), q: q.map(x => ({ i: x.i.fim ? { fim: true } : { p: x.i.p === p ? 0 : 1, id: x.i.id, l: x.i.l, reacao: !!x.i.reacao }, n: x.n, G: visao(x.G, p) })) });
    }
    const todos = (q, novo = ['', '']) => { for (const p of [0, 1]) estado(p, q, novo[p]); };
    const sala = (p, erro = false) => manda(p, { t: 'sala', nomes: [nome[p], nome[1 - p]], pronto: [!!deck[p], !!deck[1 - p]], ligado, erro });
    const atualiza = p => G ? estado(p) : sala(p);
    function comeca() {
      if (!deck[0] || !deck[1] || !ligado) return; let [a, b] = deck, rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
      if (a.misto) a = deckMisto(rnd); if (b.misto) b = deckMisto(rnd);
      if (a.aleatorio && b.aleatorio) [a, b] = sorteiaDois(rnd); else if (a.aleatorio) a = sorteiaDeck(b.n, rnd); else if (b.aleatorio) b = sorteiaDeck(a.n, rnd);
      G = novaPartida(a.cl, b.cl, crypto.getRandomValues(new Uint32Array(1))[0], a.deck, b.deck); G.id = sorteia(6); passo++; feito = [false, false]; resp = [null, null]; rev = [false, false]; todos([]);
    }
    const filma = q => (S, i) => { const { hist, ...r } = S; q.push({ i, n: hist.length, G: structuredClone(r) }); };
    function anda() { // os dois já responderam
      const q = [], novo = ['', ''];
      if (G.fase === 'acao') {
        revelar(G, resp, filma(q)); resp = [null, null]; feito = [0, 1].map(p => !reacoes(G, p).length); passo++;
        if (!feito[0] || !feito[1]) return todos(q);
      }
      // Reage primeiro quem revelou primeiro. As duas escolhas foram feitas às cegas.
      for (const p of [G.prim, 1 - G.prim]) if (resp[p] && !reagir(G, p, resp[p], filma(q))) novo[p] = 'semAlvo';
      encerrar(G, filma(q)); resp = [null, null]; feito = [false, false]; passo++; todos(q, novo);
    }
    const acaba = f => { G.fase = 'fim'; f(); passo++; todos([]); };
    function recebe(p, t) { // devolve false se a mensagem não faz sentido
      const m = lePedido(t); if (!m) return false; const viva = G && G.fim === null;
      if (m.t === 'p') return true;
      if (m.t === 'cheguei') { atualiza(p); return true; }
      if (m.t === 'deck') {
        if (viva) return true; if (!m.d) { if (!G) sala(p, true); return false; }
        deck[p] = m.d; nome[p] = m.nome; if (G) return recebe(p, '{"t":"revanche"}');
        if (deck[0] && deck[1] && ligado) comeca(); else for (const x of [0, 1]) sala(x); return true;
      }
      if (m.t === 'revanche') { if (!G || viva) return true; rev[p] = true; if (rev[0] && rev[1] && ligado) comeca(); else todos([]); return true; }
      if (!viva) return true;
      if (m.t === 'plano') { if (G.fase !== 'acao' || m.passo !== passo || feito[p]) return true; resp[p] = planoValido(G, m.plano, p); feito[p] = true; if (feito[1 - p]) anda(); else todos([]); }
      if (m.t === 'reacao') { if (G.fase !== 'reacao' || m.passo !== passo || feito[p]) return true; const r = m.r && reacoes(G, p).find(x => x.uid === m.r.uid && x.l === m.r.l); resp[p] = r || null; feito[p] = true; if (feito[1 - p]) anda(); else estado(p); }
      if (m.t === 'dobra' && !G.dobrou[p] && G.turno < TURNOS) { G.dobrou[p] = 1; todos([], p ? ['opDobrou', 'dobrou'] : ['dobrou', 'opDobrou']); }
      if (m.t === 'foge') acaba(() => { G.fim = 1 - p; G.quemFugiu = p; });
      if (m.t === 'anula' && p === 0 && !ligado) acaba(() => { G.fim = 2; G.nula = true; });
      return true;
    }
    return {
      recebe,
      // O convidado saiu para sempre. Partida em andamento conta como fuga dele; quem entrar depois começa do zero, sem herdar deck nem resultado.
      saiuDeVez() { vaga = true; if (G && G.fim === null) acaba(() => { G.fim = 0; G.quemFugiu = 1; }); },
      ligou() { ligado = true; if (vaga) { vaga = false; G = null; deck[1] = null; nome[1] = ''; rev = [false, false]; resp = [null, null]; feito = [false, false]; }
        atualiza(1); if (G) manda(0, { t: 'op', ligado }); else if (deck[0] && deck[1]) comeca(); else sala(0); if (G && G.fim !== null && rev[0] && rev[1]) comeca(); },
      caiu() { ligado = false; if (!G) deck[1] = null; if (G) manda(0, { t: 'op', ligado }); else sala(0); },
      pulsa: () => manda(1, { t: 'p' }), tchau: () => manda(1, { t: 'tchau' }), partida: () => G, // partida: só para testes
    };
  }

  /* ---------- convidado: liga, percebe a queda e volta sozinho por 60 s ---------- */
  // abre({ aoAbrir, aoReceber, aoFechar, aoRecusar }) devolve { manda, fecha }.
  function Convidado({ abre, aoEstado, aoMudar, paciencia = MUDO }) { // paciencia: quanto esperar pela primeira conexão (parear leva tempo)
    let canal = null, vez = 0, situacao = 'ligando', caiuEm = Date.now(), ouvi = Date.now(), jaEntrou = false, fechado = false, relogio;
    const muda = (s, motivo) => { situacao = s; aoMudar(s, motivo); };
    function tenta() {
      const v = ++vez, minha = f => (...a) => { if (v === vez && !fechado) f(...a); }; ouvi = Date.now();
      canal = abre({
        aoAbrir: minha(() => { jaEntrou = true; ouvi = Date.now(); muda('ligado'); canal.manda('{"t":"cheguei"}'); }),
        aoReceber: minha(t => { ouvi = Date.now(); const m = leEstado(t); if (!m) return; if (m.t === 'p') return canal.manda('{"t":"p"}'); if (m.t === 'tchau') { para(); return muda('fechou'); } aoEstado(m); }),
        aoFechar: minha(caiu), aoRecusar: minha(mot => { para(); muda('recusado', mot); }),
      });
    }
    function caiu() { vez++; try { canal?.fecha(); } catch { } if (situacao !== 'caiu') { if (situacao === 'ligado') caiuEm = Date.now(); if (!jaEntrou) { para(); return muda('recusado', 'rede'); } muda('caiu'); } setTimeout(() => { if (!fechado && situacao === 'caiu' && Date.now() - caiuEm < QUEDA) tenta(); }, 1500); }
    function para() { fechado = true; clearInterval(relogio); try { canal?.fecha(); } catch { } }
    relogio = setInterval(() => { if ((situacao === 'ligado' || situacao === 'ligando') && Date.now() - ouvi > (jaEntrou ? MUDO : paciencia)) caiu(); }, 1000); tenta();
    return { envia: m => situacao === 'ligado' && (canal.manda(JSON.stringify(m)), true), resta: () => Math.max(0, QUEDA - (Date.now() - caiuEm)), denovo: () => { caiuEm = Date.now(); if (!fechado) tenta(); }, sai() { if (situacao === 'ligado') canal.manda('{"t":"tchau"}'); para(); } };
  }
  // Primeira linha de toda conexão: "SALA código ficha". A ficha identifica o aparelho para ele poder voltar.
  const ola = (cod, ficha) => `SALA ${cod} ${ficha}`;
  function abreWeb(ip, porta, cod, ficha) {
    return o => {
      let dentro = false, ws; try { ws = new WebSocket(`ws://${ip}:${porta}/ws`); } catch { setTimeout(o.aoFechar); return { manda() { }, fecha() { } }; }
      ws.onopen = () => ws.send(ola(cod, ficha)); ws.onclose = () => o.aoFechar();
      ws.onmessage = e => { if (typeof e.data !== 'string') return ws.close(); if (dentro) return o.aoReceber(e.data); if (e.data === 'OK') { dentro = true; return o.aoAbrir(); } o.aoRecusar(/^NAO [a-z]{1,12}$/.test(e.data) ? e.data.slice(4) : 'rede'); };
      return { manda: t => { if (ws.readyState === 1) ws.send(t); }, fecha: () => ws.close() };
    };
  }
  // Acerta os fragmentos uma única vez por partida, mesmo que o fim chegue de novo após reconectar. Não toca na partida salva contra a IA.
  function acertaRede(salvo, G) {
    if (G.fim === null) return; G.mudou = 0; if (salvo.pagas.some(x => x.id === G.id)) { G.mudou = salvo.pagas.find(x => x.id === G.id).v; return; }
    const guardada = salvo.G; if (!G.nula) acerta(salvo, G); salvo.G = guardada; salvo.pagas = [...salvo.pagas, { id: G.id, v: G.mudou }].slice(-30);
  }
  return { visao, leEstado, lePedido, Anfitriao, Convidado, abreWeb, acertaRede, sorteia, ola, QUEDA, MUDO, PULSO };
})();
