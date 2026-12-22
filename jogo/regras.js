// Motor de regras, sem tela. G é JSON puro.
const TURNOS = 6, VAGAS = 4, MAO_MAX = 8, VANTAGEM = 1;
const CLASSE = {}, CARTA = {};
const ESPECIAIS = { // efeito -> texto; n é o número do efeito
  eu: n => `Recebe +${n}`, aqui: n => `Suas outras cartas aqui recebem +${n}`, todos: n => `Suas outras cartas em jogo recebem +${n}`,
  fraca: n => `Sua carta mais fraca em jogo recebe +${n}`, forte: n => `Sua carta mais forte em jogo recebe +${n}`, mao: n => `As criaturas na sua mão recebem +${n}`,
  fere: n => `A carta inimiga mais forte aqui perde ${n}`, chuva: n => `Todas as cartas inimigas aqui perdem ${n}`, praga: n => `Todas as cartas inimigas em jogo perdem ${n}`,
  mata: n => `Destrói a carta inimiga mais forte aqui com força ${n} ou menos`, abate: () => 'Destrói a carta inimiga mais forte aqui',
  sac: n => 'Destrói sua carta mais fraca aqui' + (n ? `. Se destruir, recebe +${n}` : ''), compra: n => `Compre ${n} carta${n > 1 ? 's' : ''}`,
  cria: (n, f) => `Cria ${n} ${f} de força 1 aqui`, criaL: (n, f) => `Cria 1 ${f} de força ${n} em cada um dos outros locais`,
  tranca: () => 'O oponente não pode jogar aqui no próximo turno', empurra: () => 'Move a carta inimiga mais forte daqui para outro local',
  devolve: () => 'Devolve a carta inimiga mais fraca daqui para a mão do dono', energia: n => `Você tem +${n} de mana no próximo turno`,
  barato: n => `Uma carta sorteada da sua mão custa ${n} a menos`, caro: n => `Uma carta sorteada da mão inimiga custa ${n} a mais`,
  revive: () => 'Traz de volta para cá sua criatura destruída mais forte', espelho: () => 'Fica com a força da carta inimiga mais forte aqui, se for maior',
  rouba: n => `Toma a carta inimiga mais forte aqui com força ${n} ou menos`, clona: () => 'Coloca na sua mão uma cópia da carta inimiga mais forte aqui',
  limpa: () => 'Suas cartas enfraquecidas voltam à força normal', dobra: () => 'Dobra a força da sua carta mais forte aqui', favoravel: () => 'Muda o clima para o que favorece sua classe',
  // Reações: "a última carta" é a última criatura que o oponente revelou aqui neste turno.
  fereU: n => `A última carta revelada aqui pelo oponente perde ${n}`, espinho: n => `Cada carta que o oponente revelou aqui neste turno perde ${n}`,
  devolveU: () => 'Devolve à mão do dono a última carta revelada aqui pelo oponente', moveU: () => 'Move para outro local a última carta revelada aqui pelo oponente',
  mataU: n => `Destrói a última carta revelada aqui pelo oponente, se tiver força ${n} ou menos`, copiaU: () => 'Coloca na sua mão uma cópia da última carta revelada aqui pelo oponente',
  escudo: () => 'Sua carta mais forte aqui ganha Escudo', escudos: () => 'Todas as suas cartas aqui ganham Escudo',
};
const CONTINUOS = {
  aqui: n => `Suas outras cartas aqui têm +${n}`, viz: n => `Suas cartas nos outros locais têm +${n}`, inis: n => `As cartas inimigas aqui têm -${n}`,
  clima: n => `Tem +${n} enquanto houver um clima ativo`, imune: () => '', so: n => `Tem +${n} se for sua única carta aqui`,
  cheio: n => `Tem +${n} se seu lado aqui estiver cheio`,
  aliado: n => `Tem +${n} para cada outra carta sua aqui`, inimigo: n => `Tem +${n} para cada carta inimiga aqui`, morta: n => `Tem +${n} para cada carta sua destruída na partida`, mao: n => `Tem +${n} para cada carta na sua mão`,
};
const CHAVES = {
  'Ao Revelar': 'Acontece uma vez, quando a carta é revelada.', Constante: 'Vale enquanto a carta estiver em jogo.', Ímpeto: 'É revelada antes das cartas sem Ímpeto.',
  Escudo: 'Ignora a primeira vez que seria destruída, movida, tomada, devolvida ou perderia força. Depois, quebra.', Indestrutível: 'Não pode ser destruída, movida, tomada, devolvida nem perder força.',
};
const CONDS = { perde: 'se você estiver perdendo aqui', clima: 'se houver um clima ativo', ini: 'se o oponente também jogou aqui neste turno' };
function lerEfeitos(cod) {
  return (cod || '').split(';').filter(Boolean).map(s => {
    const x = s.trim().split(' '); if (x[1] === 'por') return { q: 'C', op: x[2], n: +x[3] };
    return { q: x[0], op: x[1], n: +(x[2] || 0), se: x[3] };
  }).filter(e => !(e.op === 'fere' && !e.n));
}
function textoDe(ef, ficha, magia) {
  return ef.map(e => {
    if (e.q === 'K') return e.op + '.'; if (e.op === 'imune') return 'Indestrutível.';
    if (e.q === 'R') return (magia ? '' : 'Ao Revelar: ') + (magia ? ESPECIAIS[e.op](e.n, ficha).replace('uas outras cartas', 'uas cartas') : ESPECIAIS[e.op](e.n, ficha)) + (e.se ? ' ' + CONDS[e.se] : '') + '.';
    if (e.q === 'C') return 'Constante: ' + CONTINUOS[e.op](e.n) + '.';
    if (e.q === 'F') return `No fim de cada turno, recebe +${e.n}.`;
    return e.op === 'volta' ? `Ao ser destruída, volta para sua mão com +${e.n}.` : `Ao ser destruída, suas outras cartas aqui recebem +${e.n}.`;
  }).join(' ');
}
DECKS.forEach((d, i) => {
  const K = CLASSE[d.n] = { ...d, i, pos: i % 3, deck: [] }; delete K.c;
  d.c.trim().split('\n').forEach((l, j) => {
    const [n, cost, p, cod, req] = l.split('|'), magia = p === '-' || p === 'r', ef = lerEfeitos(cod);
    CARTA[n] = { n, cl: d.n, cost: +cost, p: magia ? 0 : +p, magia, ty: req ? 'combo' : p === 'r' ? 'reação' : magia ? 'feitiço' : j === 13 ? 'lendária' : 'criatura', req, ef, kw: ef.filter(e => e.q === 'K').map(e => e.op), txt: textoDe(ef, d.ficha, magia) };
    K.deck.push(n);
  });
  CARTA[d.ficha] = { n: d.ficha, cl: d.n, cost: 1, p: 1, ef: [], kw: [], ty: 'criatura', ficha: true, txt: '' };
  K.deck.push(d.fav, FAMILIAS[d.f].campo);
});
for (const n in CLIMAS) CARTA[n] = { n, ty: 'clima', cost: 1, p: 0, magia: true, ef: [], kw: [], txt: `Muda o clima. ${CLIMAS[n]}` };
FAMILIAS.forEach((f, i) => { CARTA[f.campo] = { n: f.campo, ty: 'campo', fam: i, cost: 2, p: 0, magia: true, ef: [], kw: [], txt: `Transforma este local. Família ${f.n}: +1 por carta. ${CAMPOS[f.campo]}` }; });

// Cartas que um deck pode usar: as da classe principal e as da aliada.
const reserva = (cl, al) => [...new Set([...CLASSE[cl].deck, ...(al && al !== cl ? CLASSE[al].deck : [])])];
const DECK_N = 21;
function erroDeck(cl, al, deck) {
  if (deck.length !== DECK_N) return deck.length < DECK_N ? `Faltam ${DECK_N - deck.length}` : `Tire ${deck.length - DECK_N}`;
  const R = reserva(cl, al); return new Set(deck).size !== DECK_N ? 'Há cartas repetidas' : deck.some(id => !R.includes(id)) ? 'Há cartas de outra classe' : '';
}

function vence(a, b) {
  const x = CLASSE[a], y = CLASSE[b];
  return x.f === y.f ? (y.pos - x.pos + 3) % 3 === 1 : [1, 2, 4].includes((y.f - x.f + 7) % 7);
}
const tr = (G, p, cl) => G.cl[p] === cl;
const tem = (c, op) => CARTA[c.id].ef.some(e => e.q === 'C' && e.op === op);
const famDe = n => FAMILIAS.findIndex(f => f.campo === n);
function sorte(G, n) { G.seed = (Math.imul(G.seed, 1664525) + 1013904223) >>> 0; return Math.floor(G.seed / 4294967296 * n); }
const vagas = L => L.id === 'Ponte Quebrada' ? 2 : VAGAS;
const climaCl = (cl, w) => (CLASSE[cl].fav === w ? 1 : 0) - (CLASSE[cl].hos === w ? 1 : 0);

// Força de uma carta em jogo, com tudo o que está valendo agora.
function forca(G, l, p, c) {
  const L = G.loc[l], d = CARTA[c.id], meu = L.lado[p], seu = L.lado[1 - p]; let n = c.b + c.m;
  const imune = tem(c, 'imune');
  for (const e of d.ef) if (e.q === 'C') {
    if (e.op === 'aliado') n += e.n * (meu.length - 1); else if (e.op === 'inimigo') n += e.n * seu.length;
    else if (e.op === 'morta') n += e.n * G.p[p].mortas; else if (e.op === 'mao') n += e.n * G.p[p].mao.length;
    else if (e.op === 'clima' && G.clima) n += e.n; else if (e.op === 'so' && meu.length === 1) n += e.n; else if (e.op === 'cheio' && meu.length >= vagas(L)) n += e.n;
  }
  for (let k = 0; k < 3; k++) for (const x of G.loc[k].lado[p]) if (x !== c) for (const e of CARTA[x.id].ef) if (e.q === 'C' && (k === l ? e.op === 'aqui' : e.op === 'viz')) n += e.n;
  if (!imune) for (const x of seu) for (const e of CARTA[x.id].ef) if (e.q === 'C' && e.op === 'inis') n -= e.n;
  if (G.clima && L.id !== 'Abrigo de Pedra') {
    let w = climaCl(G.cl[p], G.clima); if (G.clima === 'Nevasca' && d.cost === 1) w--;
    if (L.id === 'Olho do Furacão') w *= 2;
    n += imune ? Math.max(0, w) : w;
  }
  if (tr(G, p, 'Gigantes') && d.cost >= 4) n++;
  if (tr(G, p, 'Krakens') && d.cost >= 5) n++;
  if (tr(G, p, 'Insetoides') && d.ficha) n++;
  if (L.rev) {
    const f = famDe(L.id);
    if (f >= 0 && (f === CLASSE[G.cl[p]].f || tr(G, p, 'Híbridos'))) n++;
    if (L.id === 'Fossa Abissal' && d.cost >= 5) n += 2;
    if (L.id === 'Cidadela de Ferro' && d.cost <= 2) n++;
    if (L.id === 'Savana Selvagem' && meu.length === 1) n += 3;
    if (L.id === 'Pântano Esquecido' && !imune) n--;
  }
  return n;
}
const fenomeno = (G, L) => { const f = L.rev ? famDe(L.id) : -1; return f >= 0 && FAMILIAS[f].clima === G.clima ? FAMILIAS[f].fen : null; };
function total(G, l, p) {
  const L = G.loc[l], M = L.lado[p]; let n = M.reduce((s, c) => s + forca(G, l, p, c), 0);
  if (vence(G.cl[p], G.cl[1 - p])) n += VANTAGEM;
  if (tr(G, p, 'Humanos') && M.length >= 4) n += 3;
  if (tr(G, p, 'Elementais') && G.clima && M.length) n++;
  if (L.rev && L.id === 'Trono Vazio' && M.length > L.lado[1 - p].length) n += 3;
  if (fenomeno(G, L) && (famDe(L.id) === CLASSE[G.cl[p]].f || tr(G, p, 'Híbridos'))) n += 3;
  return n;
}
function placar(G) {
  let v = [0, 0], t = [0, 0];
  for (let l = 0; l < 3; l++) { const a = total(G, l, 0), b = total(G, l, 1); t[0] += a; t[1] += b; if (a > b) v[0]++; if (b > a) v[1]++; }
  const d = v[0] - v[1] || t[0] - t[1];
  return { v, t, lider: d > 0 ? 0 : d < 0 ? 1 : 2 };
}
function custo(G, p, c) {
  const d = CARTA[c.id]; let n = d.cost + (c.c || 0);
  if (tr(G, p, 'Krakens') && d.cost >= 5) n--;
  if (tr(G, p, 'Fadas') && d.magia) n--;
  return Math.max(0, n);
}

/* ---------- operações ---------- */
const nova = (G, id, b = CARTA[id].p) => ({ uid: G.uid++, id, b, m: 0, c: 0, esc: CARTA[id].kw.includes('Escudo') });
const anota = (G, txt, p = null) => { if (G.hist) G.hist.push({ t: G.turno, p, txt }); };
// true se a carta ignora o efeito; um Escudo quebra ao ser usado.
function protege(G, c) { if (tem(c, 'imune')) return true; if (!c.esc) return false; c.esc = false; anota(G, `O Escudo de ${c.id} quebra.`); return true; }
function compra(G, p, n) { while (n-- > 0) { const J = G.p[p]; if (!J.deck.length || J.mao.length >= MAO_MAX) return; J.mao.push(nova(G, J.deck.shift())); } }
function onde(G, c) { for (let l = 0; l < 3; l++) for (const p of [0, 1]) if (G.loc[l].lado[p].includes(c)) return { l, p }; return null; }
function da(G, p, c, n) {
  if (!c || n <= 0) return;
  if (tr(G, p, 'Anões') && !G.p[p].forjou) { n++; G.p[p].forjou = true; }
  c.m += n;
}
function tiraF(G, por, c, n) {
  if (!c || n <= 0 || protege(G, c)) return;
  if (por !== null && tr(G, por, 'Elfos') && !G.p[por].mirou) { n++; G.p[por].mirou = true; }
  if (G.clima === 'Calor Abrasador') n++;
  c.m -= n;
}
const pior = (G, l, p, L) => L.reduce((a, c) => !a || forca(G, l, p, c) < forca(G, l, p, a) ? c : a, null);
const melhor = (G, l, p, L) => L.reduce((a, c) => !a || forca(G, l, p, c) > forca(G, l, p, a) ? c : a, null);
function noJogo(G, p, menos, sinal) { // a mais forte (1) ou mais fraca (-1) em jogo
  let r = null, v = 0;
  for (let l = 0; l < 3; l++) for (const c of G.loc[l].lado[p]) { if (c === menos) continue; const f = forca(G, l, p, c) * sinal; if (!r || f > v) { r = c; v = f; } }
  return r;
}
function destroi(G, c) {
  const o = onde(G, c); if (!o) return false; const { l, p } = o, L = G.loc[l], J = G.p[p];
  if (G.clima === 'Névoa' || (L.rev && L.id === 'Abrigo de Pedra') || protege(G, c)) return false;
  L.lado[p] = L.lado[p].filter(x => x !== c); J.mortas++; anota(G, `${c.id} é destruída.`, p);
  const d = CARTA[c.id]; let voltou = false;
  for (const e of d.ef) if (e.q === 'D') {
    if (e.op === 'dor') for (const x of L.lado[p]) da(G, p, x, e.n);
    if (e.op === 'volta' && J.mao.length < MAO_MAX) { const n = nova(G, c.id, c.b + e.n); n.c = c.c; J.mao.push(n); voltou = true; }
  }
  if (!d.ficha) {
    if (!voltou && tr(G, p, 'Mortos-Vivos') && !J.insistiu && J.mao.length < MAO_MAX) { J.insistiu = true; const n = nova(G, c.id, c.b + 2); n.c = c.c - 1; J.mao.push(n); voltou = true; }
    if (!voltou) J.cem.push({ id: c.id, b: c.b });
  }
  if (tr(G, p, 'Demônios') && !J.pactuou) { J.pactuou = true; compra(G, p, 1); }
  if (tr(G, p, 'Insetoides')) L.lado[p].push(nova(G, 'Larva'));
  if (L.rev && L.id === 'Catedral do Crepúsculo') for (const x of L.lado[p]) da(G, p, x, 2);
  if (G.clima === 'Lua de Sangue') da(G, p, noJogo(G, p, null, 1), 2);
  return true;
}
function mudaClima(G, w) {
  if (G.clima === w) return; G.clima = w; anota(G, `O clima muda para ${w}.`);
  for (const p of [0, 1]) if (tr(G, p, 'Tritões')) da(G, p, noJogo(G, p, null, -1), 2);
}
const livre = (G, l, p) => G.loc[l].lado[p].length < vagas(G.loc[l]);
function poe(G, l, p, c) { if (!livre(G, l, p)) return false; G.loc[l].lado[p].push(c); return true; }

const reveladas = (G, l, p) => G.revel[1 - p].filter(x => x.l === l).map(x => G.loc[l].lado[1 - p].find(c => c.uid === x.uid)).filter(Boolean);
const ultima = (G, l, p) => reveladas(G, l, p).pop();
const sai = (G, l, q, x) => { G.loc[l].lado[q] = G.loc[l].lado[q].filter(y => y !== x); };
function mover(G, l, q, x) {
  const para = [0, 1, 2].filter(k => k !== l && livre(G, k, q)); if (!x || !para.length || protege(G, x)) return;
  sai(G, l, q, x); G.loc[para[sorte(G, para.length)]].lado[q].push(x);
}
function devolver(G, l, q, x) {
  if (!x || protege(G, x)) return; sai(G, l, q, x);
  if (!CARTA[x.id].ficha && G.p[q].mao.length < MAO_MAX) G.p[q].mao.push(nova(G, x.id, x.b));
}

const FAZ = {
  eu(G, l, p, c, n) { da(G, p, c, n); },
  aqui(G, l, p, c, n) { for (const x of G.loc[l].lado[p]) if (x !== c) da(G, p, x, n); },
  todos(G, l, p, c, n) { for (const L of G.loc) for (const x of L.lado[p]) if (x !== c) da(G, p, x, n); },
  fraca(G, l, p, c, n) { da(G, p, noJogo(G, p, c, -1), n); },
  forte(G, l, p, c, n) { da(G, p, noJogo(G, p, c, 1), n); },
  mao(G, l, p, c, n) { for (const x of G.p[p].mao) if (!CARTA[x.id].magia) x.b += n; },
  fere(G, l, p, c, n) { tiraF(G, p, melhor(G, l, 1 - p, G.loc[l].lado[1 - p].filter(x => !tem(x, 'imune'))), n); },
  chuva(G, l, p, c, n) { for (const x of G.loc[l].lado[1 - p]) tiraF(G, p, x, n); },
  praga(G, l, p, c, n) { for (const L of G.loc) for (const x of L.lado[1 - p]) tiraF(G, p, x, n); },
  mata(G, l, p, c, n) { const x = melhor(G, l, 1 - p, G.loc[l].lado[1 - p].filter(x => forca(G, l, 1 - p, x) <= n && !tem(x, 'imune'))); if (x) destroi(G, x); },
  abate(G, l, p) { FAZ.mata(G, l, p, null, 999); },
  sac(G, l, p, c, n) { const x = pior(G, l, p, G.loc[l].lado[p].filter(x => x !== c && !tem(x, 'imune') && !x.esc)); if (x && destroi(G, x) && n) da(G, p, c, n); },
  compra(G, l, p, c, n) { compra(G, p, n); },
  cria(G, l, p, c, n) { while (n--) poe(G, l, p, nova(G, CLASSE[CARTA[c.id].cl].ficha)); },
  criaL(G, l, p, c, n) { for (let k = 0; k < 3; k++) if (k !== l) poe(G, k, p, nova(G, CLASSE[CARTA[c.id].cl].ficha, n)); },
  tranca(G, l, p) { G.loc[l].tranca[1 - p] = G.turno + 1; },
  empurra(G, l, p) { mover(G, l, 1 - p, melhor(G, l, 1 - p, G.loc[l].lado[1 - p].filter(x => !tem(x, 'imune')))); },
  devolve(G, l, p) { devolver(G, l, 1 - p, pior(G, l, 1 - p, G.loc[l].lado[1 - p].filter(x => !tem(x, 'imune')))); },
  fereU(G, l, p, c, n) { tiraF(G, p, ultima(G, l, p), n); },
  espinho(G, l, p, c, n) { for (const x of reveladas(G, l, p)) tiraF(G, p, x, n); },
  devolveU(G, l, p) { devolver(G, l, 1 - p, ultima(G, l, p)); },
  moveU(G, l, p) { mover(G, l, 1 - p, ultima(G, l, p)); },
  mataU(G, l, p, c, n) { const x = ultima(G, l, p); if (x && forca(G, l, 1 - p, x) <= n) destroi(G, x); },
  copiaU(G, l, p) { const x = ultima(G, l, p); if (x && G.p[p].mao.length < MAO_MAX) G.p[p].mao.push(nova(G, x.id)); },
  escudo(G, l, p, c) { const x = melhor(G, l, p, G.loc[l].lado[p].filter(x => x !== c && !x.esc && !tem(x, 'imune'))); if (x) x.esc = true; },
  escudos(G, l, p) { for (const x of G.loc[l].lado[p]) if (!tem(x, 'imune')) x.esc = true; },
  energia(G, l, p, c, n) { G.p[p].extra += n; },
  barato(G, l, p, c, n) { const M = G.p[p].mao; if (M.length) M[sorte(G, M.length)].c -= n; },
  caro(G, l, p, c, n) { const M = G.p[1 - p].mao; if (M.length) M[sorte(G, M.length)].c += n; },
  revive(G, l, p) { const C = G.p[p].cem; if (!C.length || !livre(G, l, p)) return; const i = C.reduce((a, x, j) => x.b > C[a].b ? j : a, 0), [x] = C.splice(i, 1); poe(G, l, p, nova(G, x.id, x.b)); },
  espelho(G, l, p, c) { const x = melhor(G, l, 1 - p, G.loc[l].lado[1 - p]); if (x) c.m += Math.max(0, forca(G, l, 1 - p, x) - forca(G, l, p, c)); },
  rouba(G, l, p, c, n) {
    const q = 1 - p; if (!livre(G, l, p)) return;
    const x = melhor(G, l, q, G.loc[l].lado[q].filter(x => forca(G, l, q, x) <= n && !tem(x, 'imune'))); if (!x || protege(G, x)) return;
    sai(G, l, q, x); G.loc[l].lado[p].push(x);
  },
  clona(G, l, p) { const x = melhor(G, l, 1 - p, G.loc[l].lado[1 - p].filter(x => !CARTA[x.id].ficha)); if (x && G.p[p].mao.length < MAO_MAX) G.p[p].mao.push(nova(G, x.id)); },
  limpa(G, l, p) { for (const L of G.loc) for (const x of L.lado[p]) if (x.m < 0) x.m = 0; },
  dobra(G, l, p) { const x = melhor(G, l, p, G.loc[l].lado[p]); if (x) da(G, p, x, forca(G, l, p, x)); },
  favoravel(G, l, p) { mudaClima(G, CLASSE[G.cl[p]].fav); },
};

/* ---------- jogadas ---------- */
const emJogo = (G, p, id) => G.loc.some(L => L.lado[p].some(c => c.id === id));
// plano: [{uid,l}] já colocado neste turno. Devolve '' se a carta pode ir para o local l.
function impede(G, p, c, l, plano = []) {
  const d = CARTA[c.id], mao = G.p[p].mao, outros = plano.filter(x => x.uid !== c.uid).map(x => ({ c: mao.find(y => y.uid === x.uid), l: x.l })).filter(x => x.c);
  if (d.ty === 'reação') return 'Reações só entram depois da revelação, se sobrar mana.';
  if (custo(G, p, c) > G.p[p].en - gasto(G, p, plano.filter(x => x.uid !== c.uid))) return 'Falta mana para esta carta.';
  if (d.ty === 'combo' && !emJogo(G, p, d.req) && !outros.some(x => x.c.id === d.req)) return `Este combo precisa de ${d.req} em jogo.`;
  if (l === undefined) return '';
  const L = G.loc[l];
  if (L.tranca[p] === G.turno) return 'Este local está trancado para você neste turno.';
  if (!d.magia && L.lado[p].length + outros.filter(x => x.l === l && !CARTA[x.c.id].magia).length >= vagas(L)) return 'Não cabe mais nenhuma carta sua aqui.';
  return '';
}
function gasto(G, p, plano) {
  let n = 0;
  for (const x of plano) { const c = G.p[p].mao.find(y => y.uid === x.uid); if (c) n += custo(G, p, c); }
  return n;
}
function revela(G, p, c, l) {
  const L = G.loc[l], d = CARTA[c.id], q = 1 - p;
  anota(G, `${d.ty === 'reação' ? 'reage com' : 'revela'} ${d.n} em ${L.rev ? L.id : `local ${l + 1}`}.`, p);
  if (d.ty !== 'reação') G.revel[p].push({ l, uid: c.uid });
  if (d.ty === 'clima') mudaClima(G, d.n);
  else if (d.ty === 'campo') { L.id = d.n; L.rev = true; }
  else {
    if (!d.magia) {
      const tinha = L.lado[p].length;
      if (!poe(G, l, p, c)) { G.p[p].cem.push({ id: c.id, b: c.b }); return; }
      if (tr(G, p, 'Autômatos') && tinha) da(G, p, c, 1);
    } else if (d.ty === 'combo' && !emJogo(G, p, d.req)) return; // a criatura do combo saiu de jogo antes
    const vezes = L.rev && L.id === 'Torre dos Ecos' ? 2 : 1;
    for (let v = 0; v < vezes; v++) for (const e of d.ef) if (e.q === 'R') {
      if (e.se === 'perde' && total(G, l, p) >= total(G, l, q)) continue;
      if (e.se === 'clima' && !G.clima) continue;
      if (e.se === 'ini' && !G.jogadas[q].some(x => x.l === l)) continue;
      FAZ[e.op](G, l, p, c, e.n);
    }
    if (tr(G, p, 'Dragões') && d.cost >= 4) tiraF(G, p, pior(G, l, q, L.lado[q]), 2);
  }
  if (L.rev && L.id === 'Cratera Estelar' && !L.usou[p]) { L.usou[p] = true; compra(G, p, 1); }
}
/* O turno tem três etapas, para a tela poder perguntar no meio:
   1. revelar(G, planos): as jogadas saem da mão e são reveladas. G.fase vira 'reacao'.
   2. reagir(G, p, {uid, l}): no máximo 1 por jogador; primeiro o jogador 0, depois a IA.
   3. encerrar(G): fim de turno e início do próximo, ou fim da partida.
   quadro(G, info) é chamado a cada passo, para a tela animar. */
const semQuadro = () => {};
function revelar(G, planos, quadro = semQuadro) {
  if (G.fase !== 'acao') return;
  const usa = [0, 1].map(p => {
    const v = [];
    for (const x of planos[p]) { const c = G.p[p].mao.find(y => y.uid === x.uid); if (c && !v.some(y => y.uid === x.uid) && !impede(G, p, c, x.l, v)) v.push({ uid: x.uid, l: x.l }); }
    G.p[p].en -= gasto(G, p, v);
    return v.map(x => ({ p, c: G.p[p].mao.find(y => y.uid === x.uid), l: x.l }));
  });
  for (const p of [0, 1]) { const u = usa[p].map(x => x.c.uid); G.p[p].mao = G.p[p].mao.filter(c => !u.includes(c.uid)); }
  G.jogadas = usa.map(u => u.map(x => ({ l: x.l })));
  const pl = placar(G).lider, prim = pl === 2 ? sorte(G, 2) : pl, ordem = [...usa[prim], ...usa[1 - prim]], imp = x => CARTA[x.c.id].kw.includes('Ímpeto');
  G.fase = 'reacao';
  for (const x of [...ordem.filter(imp), ...ordem.filter(x => !imp(x))]) { revela(G, x.p, x.c, x.l); quadro(G, { p: x.p, id: x.c.id, l: x.l, uid: x.c.uid }); }
}
const PRECISA_ALVO = ['fereU', 'devolveU', 'moveU', 'mataU', 'copiaU', 'espinho'];
function podeReagir(G, p, c, l) {
  const d = CARTA[c.id], L = G.loc[l], tf = f => f && !tem(f, 'imune');
  if (G.fase !== 'reacao' || G.reagiu[p] || d.ty !== 'reação' || custo(G, p, c) > G.p[p].en) return false;
  if (!G.revel[1 - p].some(x => x.l === l) || L.tranca[p] === G.turno) return false;
  const u = ultima(G, l, p), meus = L.lado[p];
  return d.ef.some(e => { // ao menos um efeito precisa ter alvo; se há efeito contra a última carta, ela precisa existir
    if (e.op === 'mataU') return tf(u) && forca(G, l, 1 - p, u) <= e.n;
    if (e.op === 'copiaU') return !!u;
    if (e.op === 'espinho') return reveladas(G, l, p).some(tf);
    if (PRECISA_ALVO.includes(e.op)) return tf(u);
    if (d.ef.some(x => PRECISA_ALVO.includes(x.op))) return false;
    if (e.op === 'cria') return livre(G, l, p);
    if (e.op === 'escudo' || e.op === 'escudos' || e.op === 'aqui') return meus.length > 0;
    if (e.op === 'fraca' || e.op === 'forte') return G.loc.some(L => L.lado[p].length);
    return e.op === 'favoravel' && G.clima !== CLASSE[G.cl[p]].fav;
  });
}
const reacoes = (G, p) => G.p[p].mao.flatMap(c => [0, 1, 2].filter(l => podeReagir(G, p, c, l)).map(l => ({ uid: c.uid, l })));
function reagir(G, p, r, quadro = semQuadro) {
  const c = r && G.p[p].mao.find(x => x.uid === r.uid); if (!c || !podeReagir(G, p, c, r.l)) return false;
  G.p[p].en -= custo(G, p, c); G.p[p].mao = G.p[p].mao.filter(x => x !== c); G.reagiu[p] = true;
  revela(G, p, c, r.l); quadro(G, { p, id: c.id, l: r.l, uid: c.uid, reacao: true }); return true;
}
function encerrar(G, quadro = semQuadro) {
  if (G.fase !== 'reacao') return;
  fimTurno(G); quadro(G, { fim: true });
  if (G.turno >= TURNOS) { const s = placar(G); G.fim = s.lider; G.fase = 'fim'; anota(G, `Fim da partida: ${s.v[0]} a ${s.v[1]} em locais, ${s.t[0]} a ${s.t[1]} em força.`); return; }
  inicio(G);
}
function fimTurno(G) {
  for (const p of [0, 1]) for (const L of G.loc) for (const c of L.lado[p]) for (const e of CARTA[c.id].ef) if (e.q === 'F') da(G, p, c, e.n);
  for (const L of G.loc) if (L.rev) {
    const l = G.loc.indexOf(L);
    if (L.id === 'Floresta Ancestral') for (const p of [0, 1]) da(G, p, pior(G, l, p, L.lado[p]), 1);
    if (L.id === 'Vulcão Desperto' && G.turno === 5) for (const p of [0, 1]) { const x = pior(G, l, p, L.lado[p]); if (x) destroi(G, x); }
  }
  for (const p of [0, 1]) {
    if (tr(G, p, 'Silvanos')) da(G, p, noJogo(G, p, null, -1), 1);
    if (tr(G, p, 'Nagas')) tiraF(G, p, noJogo(G, 1 - p, null, 1), 1);
    if (tr(G, p, 'Anjos')) { const x = G.loc.flatMap(L => L.lado[p]).filter(c => c.m < 0).sort((a, b) => a.m - b.m)[0]; if (x) x.m = 0; }
    if (tr(G, p, 'Animalescos')) for (let l = 0; l < 3; l++) if (total(G, l, p) < total(G, l, 1 - p)) da(G, p, melhor(G, l, p, G.loc[l].lado[p]), 1);
  }
  if (G.clima === 'Sol Pleno') for (const p of [0, 1]) da(G, p, noJogo(G, p, null, -1), 1);
  if (G.clima === 'Tempestade') { let r = null, v = -99; for (let l = 0; l < 3; l++) for (const p of [0, 1]) for (const c of G.loc[l].lado[p]) { const f = forca(G, l, p, c); if (f > v) { v = f; r = c; } } tiraF(G, null, r, 1); }
  if (G.clima === 'Chuva de Meteoros') { const T = G.loc.flatMap(L => [...L.lado[0], ...L.lado[1]]); if (T.length) tiraF(G, null, T[sorte(G, T.length)], 2); }
}
function inicio(G) {
  const T = ++G.turno;
  for (const J of G.p) { J.mirou = J.forjou = J.insistiu = J.pactuou = false; J.en = T + J.extra; J.extra = 0; }
  G.fase = 'acao'; G.revel = [[], []]; G.reagiu = [false, false]; G.jogadas = [[], []];
  if (T <= 3) { G.loc[T - 1].rev = true; anota(G, `Local revelado: ${G.loc[T - 1].id}.`); }
  if (T === 3 || T === 5) mudaClima(G, G.prev[T === 3 ? 0 : 1]);
  for (const p of [0, 1]) {
    if (tr(G, p, 'Cronomantes') && T >= 3) G.p[p].en++;
    compra(G, p, 1); if (tr(G, p, 'Gênios') && T % 2 === 0) compra(G, p, 1);
    if (tr(G, p, 'Alienígenas') && T === 4 && G.p[p].mao.length < MAO_MAX) {
      const M = G.p[1 - p].mao.filter(c => !CARTA[c.id].magia); if (M.length) { const n = nova(G, M.reduce((a, c) => c.b > a.b ? c : a).id); n.c = -1; G.p[p].mao.push(n); }
    }
  }
}
function embaralha(G, D) { for (let i = D.length - 1; i > 0; i--) { const j = sorte(G, i + 1); [D[i], D[j]] = [D[j], D[i]]; } return D; }
// da e db são os decks (listas de 21 nomes); sem eles, vale o deck padrão da classe.
function novaPartida(a, b, seed, da = CLASSE[a].deck, db = CLASSE[b].deck) {
  const G = { v: 3, hist: [], seed: seed >>> 0, uid: 1, turno: 0, cl: [a, b], clima: null, prev: [], loc: [], p: [], jogadas: [[], []], fim: null, aposta: 1, dobrou: [0, 0] };
  for (let i = 0; i < 5; i++) sorte(G, 2);
  const w = embaralha(G, Object.keys(CLIMAS)); G.prev = [w[0], w[1]];
  G.loc = embaralha(G, Object.keys(CAMPOS)).slice(0, 3).map(id => ({ id, rev: false, lado: [[], []], tranca: [0, 0], usou: [false, false] }));
  for (const d of [da, db]) G.p.push({ deck: embaralha(G, [...d]), mao: [], en: 0, extra: 0, cem: [], mortas: 0 });
  compra(G, 0, 3); compra(G, 1, 3); inicio(G); return G;
}

/* ---------- oponente ---------- */
function chance(G, p) { // estimativa de vitória, de 0 a 1
  if (G.fim !== null) return G.fim === p ? 1 : G.fim === 2 ? .5 : 0;
  const k = 1.5 + (TURNOS - G.turno) * 1.3, w = [0, 1, 2].map(l => 1 / (1 + Math.exp((total(G, l, 1 - p) - total(G, l, p)) / k)));
  return w[0] * w[1] + w[0] * w[2] + w[1] * w[2] - 2 * w[0] * w[1] * w[2];
}
const clone = G => { const { hist, ...r } = G; return structuredClone(r); }; // sem histórico: as simulações não anotam nada
function planoIA(G, p, amostras = 45) {
  // Só usa o que o jogador p pode ver: a mão e o baralho inimigos ficam escondidos da simulação.
  const base = clone(G); base.p[1 - p].mao = []; base.p[1 - p].deck = []; embaralha(base, base.p[p].deck);
  const nota = plano => {
    const S = structuredClone(base), J = S.p[p]; let c0 = 0;
    const u = plano.map(x => ({ c: J.mao.find(y => y.uid === x.uid), l: x.l })); J.mao = J.mao.filter(c => !plano.some(x => x.uid === c.uid)); S.jogadas = [[], []];
    S.p[p].en -= gasto(G, p, plano); const guardada = J.mao.some(c => CARTA[c.id].ty === 'reação' && custo(S, p, c) <= S.p[p].en) ? .025 : 0;
    for (const x of u) revela(S, p, x.c, x.l);
    fimTurno(S);
    for (let l = 0; l < 3; l++) { c0 += (total(S, l, p) - total(S, l, 1 - p)) * .006; if (S.turno < 5 && S.loc[l].tranca[1 - p]) c0 += .02; }
    return chance(S, p) + c0 + guardada + (S.turno < TURNOS ? J.mao.length * .012 + J.extra * .025 + J.mao.reduce((s, c) => s + c.b * .002 - c.c * .01, 0) - S.p[1 - p].mao.length * .01 : 0);
  };
  let best = [], bn = nota([]);
  for (let i = 0; i < amostras; i++) {
    const plano = [];
    for (let k = 0; k < 6; k++) {
      const op = []; for (const c of G.p[p].mao) if (!plano.some(x => x.uid === c.uid)) for (let l = 0; l < 3; l++) if (!impede(G, p, c, l, plano)) op.push({ uid: c.uid, l, w: 1 + CARTA[c.id].cost });
      if (!op.length) break;
      let r = sorte(base, op.reduce((s, o) => s + o.w, 0)); const o = op.find(o => (r -= o.w) < 0) || op[0]; plano.push({ uid: o.uid, l: o.l });
      const n = nota(plano); if (n > bn) { bn = n; best = [...plano]; }
    }
  }
  return best;
}
// Reação da IA: usa se melhorar a posição o bastante para valer a carta. null = não reage.
function reacaoIA(G, p) {
  const nota = x => { const S = clone(G); S.p[1 - p].mao = []; if (x) reagir(S, p, x); fimTurno(S); let d = 0; for (let l = 0; l < 3; l++) d += total(S, l, p) - total(S, l, 1 - p); return chance(S, p) + d * .006; };
  let best = null, bn = nota(null) + (G.turno < TURNOS ? .02 : 1e-9);
  for (const x of reacoes(G, p)) { const n = nota(x); if (n > bn) { bn = n; best = x; } }
  return best;
}
// Turno inteiro de IA contra IA, para testes e simulação.
function turnoIA(G, amostras) { revelar(G, [planoIA(G, 0, amostras), planoIA(G, 1, amostras)]); for (const p of [0, 1]) reagir(G, p, reacaoIA(G, p)); encerrar(G); }
// Todos os decks que o jogo sorteia: os 21 de classe e os 2 arquétipos.
const PRONTOS = [...ARQUETIPOS.map(a => ({ n: a.n, cl: a.cl, al: a.al, deck: a.deck, d: a.d })), ...Object.values(CLASSE).map(k => ({ n: k.n, cl: k.n, al: '', deck: k.deck, d: k.estilo }))];
function sorteiaDeck(menos, rnd = Math.random) { const L = PRONTOS.filter(o => o.n !== menos); return L[Math.floor(rnd() * L.length)]; }
function sorteiaDois(rnd = Math.random) { const a = sorteiaDeck(null, rnd); return [a, sorteiaDeck(a.n, rnd)]; }
