/**
 * LOD 1 — partida do usuário, simulada ação por ação.
 * Campo de 105×68 m, passos de 0,5 s. O time 0 (mandante) ataca para x = 105.
 * Cada passo usa um fluxo próprio hash(seed, temporada, rodada, 'lod1', tick): retomar um save no meio
 * da partida produz exatamente a mesma continuação.
 * As funções alteram o rascunho `p`, que `aplicar` copia antes de chamar.
 */
import { fluxo, type Rng } from '../core/rng';
import { A, type AtuacaoJogador, type Atleta, type EventoPartida, type Partida, type ResultadoPartida, type TipoReinicio } from '../core/tipos';
import { limitar } from '../core/util';
import { familiaridade } from '../players/atributos';
import { sortearLesao } from './comum';

export const CAMPO_X = 105;
export const CAMPO_Y = 68;
export const DT = 0.5;
export const TICKS_MINUTO = 60 / DT;
export const MAX_SUBS = 5;
export const MAX_PARADAS = 3;
const ESPERA: Record<TipoReinicio, number> = { saida: 90, lateral: 34, tiroMeta: 56, escanteio: 64, falta: 66, penalti: 120 };

const outro = (t: 0 | 1): 0 | 1 => (t === 0 ? 1 : 0);
/** Profundidade do ponto de vista do time: 0 no próprio gol, 105 no gol adversário. */
const prof = (t: 0 | 1, x: number): number => (t === 0 ? x : CAMPO_X - x);
const dist = (ax: number, ay: number, bx: number, by: number): number => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));
const ativos = (p: Partida, t: 0 | 1): Atleta[] => p.campo.filter((a) => a.time === t && !a.fora);
const minuto = (p: Partida): number => Math.min(p.etapa === 1 ? 45 : 90, Math.floor(p.relogio / 60) + 1);
/** Rótulo do relógio, com acréscimos: 45+2. */
export function rotuloTempo(p: Partida): string {
  const lim = p.etapa === 1 ? 45 : 90, m = Math.floor(p.relogio / 60);
  return m >= lim ? `${lim}+${m - lim + 1}` : `${String(m).padStart(2, '0')}:${String(Math.floor(p.relogio % 60)).padStart(2, '0')}`;
}
const evento = (p: Partida, tipo: EventoPartida['tipo'], time: 0 | 1, texto: string, id?: string): void => { p.eventos.push({ min: minuto(p), tipo, time, texto, ...(id ? { id } : {}) }); };

/** Atributo efetivo agora: função, energia, ânimo e lesão. */
function ef(p: Partida, a: Atleta, k: number): number {
  const c = p.times[a.time];
  const animo = p.tick < c.animoAte ? 1 + c.animo : 1;
  return a.atr[k]! * a.fator * (0.8 + 0.2 * (a.energia / 100)) * animo * (a.mancando ? 0.65 : 1);
}

/** Gols esperados a partir da geometria do chute. */
export function xgDe(d: number, dy: number, dx: number): number {
  const ang = Math.atan2(7.32 * Math.max(dx, 0.3), Math.max(0.5, dx * dx + dy * dy - 13.4));
  return 1 / (1 + Math.exp(3.2 - 2.7 * (ang < 0 ? ang + Math.PI : ang) + 0.05 * d));
}

function maisProximo(l: readonly Atleta[], x: number, y: number, exceto?: Atleta): { a: Atleta | null; d: number } {
  let a: Atleta | null = null, d = 1e9;
  for (const j of l) { if (j === exceto) continue; const k = dist(j.x, j.y, x, y); if (k < d) { d = k; a = j; } }
  return { a, d };
}
/** Penúltimo defensor: a linha do impedimento, em profundidade do atacante. */
function linhaImpedimento(p: Partida, atacante: 0 | 1): number {
  const xs = ativos(p, outro(atacante)).map((a) => prof(atacante, a.x)).sort((a, b) => b - a);
  return Math.max(52.5, xs[1] ?? 105, prof(atacante, p.bola.x));
}

function marcarReinicio(p: Partida, tipo: TipoReinicio, time: 0 | 1, x: number, y: number): void {
  p.bola.voo = null;
  p.bola.dono = -1;
  p.bola.x = limitar(x, 0, CAMPO_X);
  p.bola.y = limitar(y, 0, CAMPO_Y);
  p.ultimoPasse = null;
  const l = ativos(p, time);
  let cob: Atleta | null = null;
  const c = p.times[time].tatica;
  const eleito = (id: string | null): Atleta | null => l.find((a) => a.id === id) ?? null;
  if (tipo === 'tiroMeta') cob = l.find((a) => a.pos === 'GOL') ?? null;
  else if (tipo === 'escanteio') cob = eleito(c.escanteios);
  else if (tipo === 'penalti') cob = eleito(c.penaltis) ?? l.slice().sort((a, b) => b.atr[A.finalizacao]! - a.atr[A.finalizacao]!)[0] ?? null;
  else if (tipo === 'falta' && prof(time, x) > 62) cob = eleito(c.faltas);
  cob ??= maisProximo(l.filter((a) => a.pos !== 'GOL'), x, y).a ?? l[0] ?? null;
  p.fase = 'parado';
  p.reinicio = { tipo, time, x: p.bola.x, y: p.bola.y, espera: ESPERA[tipo], cobrador: cob ? p.campo.indexOf(cob) : -1 };
  p.perdido += tipo === 'saida' ? 14 : tipo === 'penalti' ? 25 : 1.1;
}

function darPosse(p: Partida, a: Atleta, espera: number): void {
  p.bola.dono = p.campo.indexOf(a);
  p.bola.voo = null;
  p.bola.x = a.x;
  p.bola.y = a.y;
  p.bola.espera = espera;
}

/* ---------- Movimentação ---------- */
function mover(p: Partida, a: Atleta, tx: number, ty: number, intensidade: number): void {
  const dx = tx - a.x, dy = ty - a.y, d = Math.sqrt(dx * dx + dy * dy);
  if (d < 0.15) return;
  const vmax = (4 + ef(p, a, A.velocidade) * 0.026 + ef(p, a, A.aceleracao) * 0.014) * intensidade;
  const passo = Math.min(d, vmax * DT);
  a.x = limitar(a.x + (dx / d) * passo, -1, CAMPO_X + 1);
  a.y = limitar(a.y + (dy / d) * passo, -1, CAMPO_Y + 1);
  a.energia = Math.max(5, a.energia - passo * (0.0029 + 0.0043 * intensidade * intensidade) * (1.45 - a.atr[A.resistencia]! / 130) * (p.times[a.time].tatica.bloco === 'alta' ? 1.42 : p.times[a.time].tatica.bloco === 'baixo' ? 0.92 : 1));
}

function posicionar(p: Partida, rng: Rng): void {
  const dono = p.campo[p.bola.dono];
  const posse: 0 | 1 | null = p.fase === 'parado' && p.reinicio ? p.reinicio.time : dono ? dono.time : p.bola.voo && p.bola.voo.tipo !== 'solta' ? p.campo[p.bola.voo.de]!.time : null;
  const alvoX = p.bola.voo ? p.bola.voo.x1 : p.bola.x, alvoY = p.bola.voo ? p.bola.voo.y1 : p.bola.y;
  for (const t of [0, 1] as const) {
    const time = ativos(p, t), adv = ativos(p, outro(t)), tat = p.times[t].tatica;
    const comBola = posse === t;
    const xb = prof(t, p.bola.x);
    const ajuste = tat.linha === 'alta' ? 6 : tat.linha === 'baixa' ? -6 : 0;
    const bloco = tat.bloco === 'alta' ? 2 : tat.bloco === 'baixo' ? -4 : 0;
    const linha = comBola ? limitar(xb - 36 + ajuste, 14, 56) : limitar(xb * 0.62 - 10 + ajuste + bloco, 9, 48);
    const extensao = comBola ? 50 : 34;
    const largura = (comBola ? 0.98 : 0.7) * (comBola && tat.foco === 'laterais' ? 1.06 : comBola && tat.foco === 'centro' ? 0.86 : 1);
    const impedimento = comBola ? linhaImpedimento(p, t) : 105;
    const parada = p.fase === 'parado' ? p.reinicio : null;
    const zona = tat.bloco === 'alta' ? 100 : tat.bloco === 'medio' ? 68 : 46;
    // Quem pressiona: o mais próximo sempre; o segundo quando a bola entra na zona do bloco.
    const perto = time.filter((a) => a.pos !== 'GOL').sort((a, b) => dist(a.x, a.y, alvoX, alvoY) - dist(b.x, b.y, alvoX, alvoY));
    const nPress = parada ? 0 : posse === null ? 2 : comBola ? 0 : (xb < zona ? 1 : 0) + (tat.bloco === 'alta' && xb > 40 && xb < 66 ? 1 : 0) + (xb < (tat.bloco === 'baixo' ? 44 : tat.bloco === 'alta' ? 28 : 34) ? 1 : 0);
    const naArea = parada && (parada.tipo === 'escanteio' || (parada.tipo === 'falta' && prof(parada.time, parada.x) > 72)) ? parada : null;
    for (const a of time) {
      const i = p.campo.indexOf(a);
      if (i === p.bola.dono) continue;
      if (parada && parada.cobrador === i) { mover(p, a, parada.x, parada.y, 0.75); continue; }
      if (a.pos === 'GOL') {
        const dGol = xb;
        mover(p, a, t === 0 ? limitar(dGol * 0.09, 0.8, 12) : CAMPO_X - limitar(dGol * 0.09, 0.8, 12), 34 + limitar((p.bola.y - 34) * 0.14, -3.2, 3.2), 0.6);
        continue;
      }
      if (p.bola.voo && p.bola.voo.alvo === i) { mover(p, a, p.bola.voo.x1, p.bola.voo.y1, 1); continue; }
      const k = perto.indexOf(a);
      if (k < nPress) { mover(p, a, alvoX, alvoY, k === 0 ? 1 : 0.92); continue; }
      let x: number, y: number;
      if (naArea && a.bx > 0.16 && !(a.time === parada!.time && (a.pos === 'LD' || a.pos === 'LE' || a.pos === 'VOL'))) {
        // Bola parada ofensiva: ambos os times ocupam a área.
        const dX = 5 + ((i * 37) % 11), dY = 34 + (((i * 53) % 19) - 9);
        x = parada!.time === t ? 105 - dX : dX;
        y = t === 0 ? dY : 68 - dY;
        if (a.time === parada!.time && (a.pos === 'ZAG') && naArea.tipo === 'falta') x = 105 - 12;
      } else {
        x = linha + ((a.bx - 0.18) / 0.58) * extensao + (comBola ? a.ind.avanco * 7 : a.ind.avanco * 2);
        const yt = 34 + (a.by - 0.5) * 68 * largura;
        y = yt + ((t === 0 ? p.bola.y : 68 - p.bola.y) - 34) * (comBola ? 0.16 : 0.42);
        if (comBola && a.bx > 0.5) {
          // Atacantes jogam no limite do impedimento; a leitura depende da concentração.
          const erro = rng.gauss(0.45, 1.3) * (1.5 - ef(p, a, A.concentracao) / 130);
          x = Math.min(x + (xb > 60 ? 7 : 0), impedimento + erro, 99);
        }
        x = limitar(x, 4, 101);
        y = limitar(y, 2, 66);
      }
      let wx = t === 0 ? x : CAMPO_X - x, wy = t === 0 ? y : 68 - y;
      if (!comBola && !parada && a.bx < 0.6) {
        const m = maisProximo(adv, a.x, a.y);
        // Marcação: aproxima do adversário pelo lado do gol, conforme o atributo.
        if (m.a && m.d < 11 && prof(t, m.a.x) < 58) {
          const w = limitar(ef(p, a, A.marcacao) / 95, 0.3, 0.85);
          wx += (m.a.x + (t === 0 ? -1.4 : 1.4) - wx) * w;
          wy += (m.a.y - wy) * w;
        }
      }
      const longe = dist(a.x, a.y, wx, wy);
      mover(p, a, wx, wy, parada ? 0.5 : longe > 14 ? 0.95 : longe > 6 ? 0.7 : 0.42);
    }
  }
}

/* ---------- Ações com a bola ---------- */
const impedido = (a: Atleta, linha: number): boolean => prof(a.time, a.x) > linha + 0.25;

function passar(p: Partida, rng: Rng, de: Atleta, para: Atleta, tipo: 'passe' | 'cruzamento', seguro = false): void {
  const antecipa = tipo === 'passe' && prof(de.time, para.x) > prof(de.time, de.x) ? 2.2 : 0.4;
  const tx = para.x + (de.time === 0 ? antecipa : -antecipa), ty = para.y;
  const d = dist(de.x, de.y, tx, ty);
  const pressao = maisProximo(ativos(p, outro(de.time)), de.x, de.y).d;
  const hab = tipo === 'cruzamento' ? ef(p, de, A.cruzamento) * 0.8 + ef(p, de, A.tecnica) * 0.2 : ef(p, de, A.passe) * 0.75 + ef(p, de, A.tecnica) * 0.25;
  let erro = seguro ? 0.4 : (d * (tipo === 'cruzamento' ? 0.17 : 0.085) + 0.3) * limitar(1.75 - hab / 62, 0.35, 1.6) * (pressao < 2.5 ? 1.35 : 1) * (1.22 - p.gramado / 450) * 1.35;
  const estilo = p.times[de.time].tatica.estilo;
  if (estilo === 'posse') erro *= 0.8; else if (estilo === 'direto') erro *= 1.12;
  const x1 = limitar(tx + rng.gauss(0, erro), -3, CAMPO_X + 3), y1 = limitar(ty + rng.gauss(0, erro), -3, CAMPO_Y + 3);
  const alto = tipo === 'cruzamento' || d > 30;
  p.est[de.time].passes++;
  de.est.pas++;
  p.bola.voo = { x0: de.x, y0: de.y, x1, y1, t: 0, dur: Math.max(1, Math.round(dist(de.x, de.y, x1, y1) / (alto ? 17 : 15) / DT)), alto, de: p.campo.indexOf(de), alvo: p.campo.indexOf(para), tipo, impedido: !seguro && impedido(para, linhaImpedimento(p, de.time)) };
  p.bola.dono = -1;
}

/** Uma finalização: bloqueio, erro, defesa ou gol. A soma das probabilidades de gol segue o xG. */
function chutar(p: Partida, rng: Rng, a: Atleta, modo: 'chute' | 'cabeca' | 'falta' | 'penalti'): void {
  const t = a.time, adv = outro(t);
  const gx = t === 0 ? CAMPO_X : 0, dx = Math.abs(gx - a.x), dy = Math.abs(34 - a.y), d = Math.hypot(dx, dy);
  const goleiro = ativos(p, adv).find((g) => g.pos === 'GOL') ?? null;
  const pressao = maisProximo(ativos(p, adv).filter((g) => g !== goleiro), a.x, a.y).d;
  let xg = xgDe(d, dy, dx);
  if (modo === 'cabeca') xg *= 0.55;
  if (modo === 'chute') xg *= pressao < 1.6 ? 0.72 : pressao > 4 ? 1.25 : 1;
  if (modo === 'falta') xg = Math.max(0.035, 0.1 - d * 0.0022);
  if (modo === 'penalti') xg = 0.77;
  xg = limitar(xg, 0.01, 0.9);
  const fin = modo === 'cabeca' ? ef(p, a, A.cabeceio) : modo === 'falta' ? ef(p, a, A.tecnica) : ef(p, a, A.finalizacao) * 0.7 + ef(p, a, A.compostura) * 0.3;
  const gol = goleiro ? ef(p, goleiro, A.goleiro) * 0.75 + ef(p, goleiro, A.agilidade) * 0.25 : 15;
  const pGol = limitar(xg * Math.exp((fin - gol) * (modo === 'penalti' ? 0.004 : 0.011)), 0.005, 0.95);
  const e = p.est[t];
  e.fin++;
  e.xg += xg;
  a.est.fin++;
  const u = rng.next();
  const pNoAlvo = limitar(pGol + (1 - pGol) * (0.27 + (fin - 60) * 0.003), pGol, 0.95);
  const pBloq = modo === 'penalti' ? 0 : modo === 'falta' ? 0.24 : pressao < 3.5 ? 0.23 : 0.12;
  if (goleiro && xg > 0.25 && modo !== 'penalti') evento(p, 'chance', t, `Grande chance! ${a.nome} finaliza`, a.id);
  let desfecho: NonNullable<NonNullable<Partida['bola']['voo']>['desfecho']>;
  if (u < pGol) desfecho = 'gol';
  else if (u < pNoAlvo) desfecho = rng.chance(modo === 'penalti' ? 0.5 : 0.52) ? 'defesa' : rng.chance(0.55) ? 'escanteio' : 'rebote';
  else if (rng.chance(pBloq / Math.max(0.05, 1 - pNoAlvo))) {
    // Bloqueio: a bola fica viva perto do chute ou sai pela linha de fundo.
    const b = maisProximo(ativos(p, adv).filter((g) => g !== goleiro), a.x, a.y).a;
    if (b) b.est.def++;
    if (rng.chance(0.42)) { e.esc++; marcarReinicio(p, 'escanteio', t, gx, a.y < 34 ? 0 : 68); }
    else soltar(p, rng, a.x + (t === 0 ? -1 : 1) * rng.range(-3, 9), a.y + rng.gauss(0, 6), a);
    return;
  } else desfecho = rng.chance(0.045) ? 'trave' : 'fora';
  if (desfecho === 'gol' || desfecho === 'defesa' || desfecho === 'escanteio' || desfecho === 'rebote') e.gol++;
  const y1 = desfecho === 'fora' ? 34 + (rng.chance(0.5) ? 1 : -1) * rng.range(4.5, 11) : 34 + rng.range(-3.3, 3.3);
  p.bola.voo = { x0: a.x, y0: a.y, x1: gx, y1, t: 0, dur: Math.max(1, Math.round(d / 24 / DT)), alto: modo === 'cabeca', de: p.campo.indexOf(a), alvo: -1, tipo: 'chute', impedido: false, desfecho };
  p.bola.dono = -1;
}

function soltar(p: Partida, rng: Rng, x: number, y: number, de: Atleta): void {
  const x1 = limitar(x, 1, 104), y1 = limitar(y, 1, 67);
  p.bola.voo = { x0: p.bola.x, y0: p.bola.y, x1, y1, t: 0, dur: Math.max(1, Math.round(dist(p.bola.x, p.bola.y, x1, y1) / 14 / DT) + (rng.chance(0.3) ? 1 : 0)), alto: true, de: p.campo.indexOf(de), alvo: -1, tipo: 'solta', impedido: false };
  p.bola.dono = -1;
}

function concluirChute(p: Partida, rng: Rng): void {
  const v = p.bola.voo!, a = p.campo[v.de]!, t = a.time, adv = outro(t);
  const gx = t === 0 ? CAMPO_X : 0;
  const goleiro = ativos(p, adv).find((g) => g.pos === 'GOL') ?? null;
  if (v.desfecho === 'gol') {
    p.placar[t]++;
    a.est.g++;
    const u = p.ultimoPasse, ass = u && p.campo[u.de] && p.campo[u.de]!.time === t && u.para === v.de && !p.campo[u.de]!.fora ? p.campo[u.de]! : null;
    if (ass) ass.est.a++;
    p.gols.push({ min: minuto(p), clube: p.times[t].clube, id: a.id, assist: ass?.id ?? null });
    evento(p, 'gol', t, `GOL! ${a.nome}${ass ? `, com assistência de ${ass.nome}` : ''}`, a.id);
    marcarReinicio(p, 'saida', adv, 52.5, 34);
    return;
  }
  if (v.desfecho === 'fora') return marcarReinicio(p, 'tiroMeta', adv, t === 0 ? 99.5 : 5.5, 34);
  if (v.desfecho === 'trave') {
    evento(p, 'trave', t, `Na trave! ${a.nome} quase marca`, a.id);
    p.bola.x = gx;
    return soltar(p, rng, gx + (t === 0 ? -1 : 1) * rng.range(5, 16), 34 + rng.gauss(0, 9), a);
  }
  if (goleiro) goleiro.est.def++;
  if (v.desfecho === 'defesa') {
    if (goleiro) { if (rng.chance(0.35)) evento(p, 'defesa', adv, `${goleiro.nome} defende o chute de ${a.nome}`, goleiro.id); darPosse(p, goleiro, 8); } else marcarReinicio(p, 'tiroMeta', adv, t === 0 ? 99.5 : 5.5, 34);
  } else if (v.desfecho === 'escanteio') {
    p.est[t].esc++;
    if (goleiro) evento(p, 'defesa', adv, `${goleiro.nome} espalma para escanteio`, goleiro.id);
    marcarReinicio(p, 'escanteio', t, gx, v.y1 < 34 ? 0 : 68);
  } else soltar(p, rng, gx + (t === 0 ? -1 : 1) * rng.range(5, 13), 34 + rng.gauss(0, 8), a);
}

function foraDeCampo(p: Partida, x: number, y: number, ultimo: 0 | 1): boolean {
  if (x >= 0 && x <= CAMPO_X && y >= 0 && y <= CAMPO_Y) return false;
  const t = outro(ultimo);
  if (y < 0 || y > CAMPO_Y) marcarReinicio(p, 'lateral', t, x, y < 0 ? 0 : 68);
  else if (prof(ultimo, x) > CAMPO_X) marcarReinicio(p, 'tiroMeta', t, ultimo === 0 ? 99.5 : 5.5, 34);
  else { p.est[t].esc++; marcarReinicio(p, 'escanteio', t, ultimo === 0 ? 0 : 105, y < 34 ? 0 : 68); }
  return true;
}

/** Disputa aérea na área após cruzamento, escanteio ou falta. */
function disputaAerea(p: Partida, rng: Rng, atacante: 0 | 1): void {
  const { x, y } = p.bola;
  const c = p.campo.filter((a) => !a.fora && dist(a.x, a.y, x, y) < (a.pos === 'GOL' ? 5 : 4.5) && !(a.pos === 'GOL' && a.time === atacante));
  if (!c.length) return;
  const w = c.map((a) => (a.pos === 'GOL' ? 1.5 * ef(p, a, A.goleiro) : ef(p, a, A.cabeceio) * 0.5 + ef(p, a, A.impulsao) * 0.3 + ef(p, a, A.forca) * 0.2) ** 2 * (a.time === atacante ? 0.95 : 1.15) / (dist(a.x, a.y, x, y) + 1.5));
  let u = rng.next() * w.reduce((s, k) => s + k, 0), i = 0;
  while (i < c.length - 1 && (u -= w[i]!) > 0) i++;
  const v = c[i]!;
  v.x = x; v.y = y;
  if (v.time === atacante) {
    if (p.ultimoPasse) p.ultimoPasse.para = p.campo.indexOf(v);
    const de = p.bola.voo ? p.campo[p.bola.voo.de] : undefined;
    if (de && de.time === v.time && p.bola.voo!.tipo === 'cruzamento') { p.est[atacante].certos++; de.est.cer++; }
    p.bola.voo = null;
    if (prof(atacante, x) > 84) chutar(p, rng, v, 'cabeca'); else darPosse(p, v, 1);
  } else if (v.pos === 'GOL') darPosse(p, v, 8);
  else {
    p.bola.voo = null;
    if (rng.chance(0.16)) { p.est[atacante].esc++; marcarReinicio(p, 'escanteio', atacante, atacante === 0 ? 105 : 0, y < 34 ? 0 : 68); } else soltar(p, rng, x + (v.time === 0 ? 1 : -1) * rng.range(12, 30), y + rng.gauss(0, 12), v);
  }
}

function avancarVoo(p: Partida, rng: Rng): void {
  const v = p.bola.voo!;
  const ax = p.bola.x, ay = p.bola.y;
  v.t++;
  const f = Math.min(1, v.t / v.dur);
  p.bola.x = v.x0 + (v.x1 - v.x0) * f;
  p.bola.y = v.y0 + (v.y1 - v.y0) * f;
  const de = p.campo[v.de]!;
  if (v.tipo === 'passe' && !v.alto && f < 1) {
    for (const a of ativos(p, outro(de.time))) {
      const L = dist(ax, ay, p.bola.x, p.bola.y) || 1;
      const u = limitar(((a.x - ax) * (p.bola.x - ax) + (a.y - ay) * (p.bola.y - ay)) / (L * L), 0, 1);
      const d = dist(a.x, a.y, ax + (p.bola.x - ax) * u, ay + (p.bola.y - ay) * u);
      if (d < 1.7 && rng.chance((0.2 + ef(p, a, A.posicionamento) * 0.0045) * (1 - d / 3))) { a.est.def++; darPosse(p, a, 2); p.ultimoPasse = null; return; }
    }
  }
  if (f < 1) return;
  if (v.tipo === 'chute') return concluirChute(p, rng);
  if (foraDeCampo(p, v.x1, v.y1, de.time)) return;
  const alvo = v.alvo >= 0 ? p.campo[v.alvo]! : null;
  if (v.impedido && alvo && !alvo.fora) {
    p.est[de.time].imp++;
    evento(p, 'impedimento', de.time, `Impedimento de ${alvo.nome}`, alvo.id);
    return marcarReinicio(p, 'falta', outro(de.time), alvo.x, alvo.y);
  }
  if (v.tipo === 'cruzamento') { p.ultimoPasse = { de: v.de, para: v.alvo }; disputaAerea(p, rng, de.time); if (p.bola.voo !== v) return; }
  // Recepção: distância e controle decidem quem fica com a bola.
  let melhor: Atleta | null = null, nota = 0;
  for (const a of p.campo) {
    if (a.fora) continue;
    const d = dist(a.x, a.y, v.x1, v.y1);
    if (d > 3.6) continue;
    const n = ((ef(p, a, A.controle) + 40) / (d + 0.7)) * (a === alvo ? 2.6 : a.time === de.time ? 1 : 0.95) * rng.range(0.7, 1.3);
    if (n > nota) { nota = n; melhor = a; }
  }
  if (!melhor) { v.tipo = 'solta'; p.bola.voo = null; return; }
  if (melhor.time === de.time && v.tipo !== 'solta' && melhor !== de) {
    p.est[de.time].certos++;
    de.est.cer++;
    p.ultimoPasse = { de: v.de, para: p.campo.indexOf(melhor) };
  } else p.ultimoPasse = null;
  darPosse(p, melhor, rng.chance(ef(p, melhor, A.controle) / 110) ? rng.int(3, 6) : 7);
}

function lesionar(p: Partida, rng: Rng, a: Atleta): void {
  a.lesao = sortearLesao(rng, 0.15);
  p.perdido += 45;
  evento(p, 'lesao', a.time, `${a.nome} sente: ${a.lesao.nome.toLowerCase()}`, a.id);
  const i = p.campo.indexOf(a);
  if (p.times[a.time].ia) resolverLesao(p, i, escolherReserva(p, a));
  else { p.fase = 'decisao'; p.decisaoDe = i; }
}

function falta(p: Partida, rng: Rng, autor: Atleta, vitima: Atleta): void {
  const t = vitima.time, c = p.times[autor.time];
  p.est[autor.time].faltas++;
  autor.est.fal++;
  const naArea = prof(t, vitima.x) > 88.5 && Math.abs(vitima.y - 34) < 20.2;
  const calma = p.tick < c.calma ? 0.6 : 1;
  const pAm = (0.15 + (naArea ? 0.15 : 0) + autor.ind.entrada * 0.05) * calma * (autor.amarelo ? 0.45 : 1);
  if (rng.chance(0.0045 * calma)) expulsar(p, autor, 'cartão vermelho direto');
  else if (rng.chance(pAm)) {
    p.est[autor.time].ca++;
    p.perdido += 8;
    if (autor.amarelo) { autor.est.fal++; expulsar(p, autor, 'segundo amarelo'); }
    else { autor.amarelo = true; evento(p, 'cartao', autor.time, `Cartão amarelo para ${autor.nome}`, autor.id); }
  }
  if (naArea) { evento(p, 'penalti', t, `Pênalti! ${autor.nome} derruba ${vitima.nome}`, vitima.id); marcarReinicio(p, 'penalti', t, t === 0 ? 94 : 11, 34); }
  else marcarReinicio(p, 'falta', t, vitima.x, vitima.y);
  if (rng.chance(0.012 * (1.4 - p.gramado / 220))) lesionar(p, rng, vitima);
}
function expulsar(p: Partida, a: Atleta, motivo: string): void {
  a.fora = true; a.expulso = true; a.saiu = minuto(p);
  p.est[a.time].cv++;
  p.perdido += 30;
  evento(p, 'vermelho', a.time, `${a.nome} está expulso (${motivo})`, a.id);
  // Sem goleiro: o jogador de linha com melhor noção de gol assume.
  if (a.pos === 'GOL') {
    const r = p.banco[a.time].find((b) => b.pos === 'GOL'), sai = ativos(p, a.time).filter((x) => x.pos !== 'GOL').sort((x, y) => y.bx - x.bx)[0];
    if (r && sai && podeSubstituir(p, a.time) === null && p.times[a.time].ia) trocar(p, a.time, p.campo.indexOf(sai), r.id, 'GOL', a.bx, a.by);
    else if (sai) { sai.pos = 'GOL'; sai.bx = a.bx; sai.by = a.by; sai.fator *= 0.9; }
  }
}

function duelo(p: Partida, rng: Rng, d: Atleta): boolean {
  for (const a of ativos(p, outro(d.time))) {
    if (a.pos === 'GOL' || dist(a.x, a.y, d.x, d.y) > 1.9) continue;
    const agress = p.times[a.time].tatica.bloco === 'alta' ? 0.05 : 0;
    const area = prof(d.time, d.x) > 86;
    if (!rng.chance((0.019 + agress * 0.02 + a.ind.entrada * 0.006) * (area ? 0.8 : 1))) continue;
    const pFalta = (0.31 + a.ind.entrada * 0.09) * (area ? 0.075 : 1);
    const at = ef(p, d, A.drible) * 0.45 + ef(p, d, A.agilidade) * 0.2 + ef(p, d, A.forca) * 0.15 + ef(p, d, A.controle) * 0.2;
    const df = ef(p, a, A.desarme) * 0.55 + ef(p, a, A.marcacao) * 0.25 + ef(p, a, A.forca) * 0.2;
    if (rng.chance(limitar(0.55 + (df - at) * 0.008, 0.15, 0.88))) {
      if (rng.chance(pFalta * 0.7)) { falta(p, rng, a, d); return true; }
      a.est.des++; d.est.per++;
      p.est[a.time].des++;
      p.ultimoPasse = null;
      if (rng.chance(0.24)) { const y = d.y < 34 ? d.y - rng.range(0, 14) : d.y + rng.range(0, 14); if (!foraDeCampo(p, d.x, y, a.time)) soltar(p, rng, d.x + rng.gauss(0, 5), y, a); }
      else darPosse(p, a, 2);
      return true;
    }
    if (rng.chance(pFalta)) { falta(p, rng, a, d); return true; }
    // Drible bem-sucedido: o defensor fica para trás.
    d.est.dri++;
    d.x = limitar(d.x + (d.time === 0 ? 2.4 : -2.4), 1, 104);
    a.x += d.time === 0 ? -1.2 : 1.2;
    p.bola.x = d.x;
    return false;
  }
  return false;
}

function decidir(p: Partida, rng: Rng, a: Atleta): void {
  const t = a.time, tat = p.times[t].tatica, adv = ativos(p, outro(t));
  const px = prof(t, a.x), gx = t === 0 ? CAMPO_X : 0, dx = Math.abs(gx - a.x), dy = Math.abs(34 - a.y), dGol = Math.hypot(dx, dy);
  const press = maisProximo(adv, a.x, a.y).d;
  const dec = ef(p, a, A.decisao);
  if (dGol < 32 && a.pos !== 'GOL') {
    const xg = xgDe(dGol, dy, dx) * (press < 1.6 ? 0.72 : 1);
    if (rng.chance(limitar(xg * 1.2 + (dGol < 20 ? 0.025 : dGol < 27 ? 0.018 : 0.002) + a.ind.chute * 0.05, 0, 0.92))) return chutar(p, rng, a, 'chute');
  }
  const colegas = ativos(p, t);
  const lateral = Math.abs(a.y - 34) > 17;
  if (lateral && px > 78) {
    const area = colegas.filter((c) => c !== a && prof(t, c.x) > 86 && Math.abs(c.y - 34) < 15);
    if (area.length && rng.chance(0.3 + area.length * 0.06 + (tat.foco === 'laterais' ? 0.12 : 0) - (tat.estilo === 'posse' ? 0.1 : 0))) return passar(p, rng, a, rng.pick(area), 'cruzamento');
  }
  // Avalia passes: progresso, liberdade do alvo e risco da linha de passe.
  const direto = tat.estilo === 'direto' ? 0.3 : tat.estilo === 'contra' ? 0.2 : tat.estilo === 'posse' ? -0.14 : 0;
  const ruido = 1.5 - dec / 90;
  const linhaImp = linhaImpedimento(p, t);
  let alvo: Atleta | null = null, melhor = -1e9;
  for (const c of colegas) {
    if (c === a) continue;
    const d = dist(a.x, a.y, c.x, c.y);
    if (d < 4 || d > 48) continue;
    const prog = prof(t, c.x) - px;
    let livre = 9, risco = 0;
    const vx = c.x - a.x, vy = c.y - a.y;
    for (const o of adv) {
      livre = Math.min(livre, dist(o.x, o.y, c.x, c.y));
      const u = ((o.x - a.x) * vx + (o.y - a.y) * vy) / (d * d);
      if (u > 0.08 && u < 0.95 && Math.abs((o.x - a.x) * vy - (o.y - a.y) * vx) / d < 1.8) risco++;
    }
    let n = prog * (0.055 + direto * 0.08) + livre * 0.17 - (d > 30 ? 0.55 : risco * 0.75) - d * (0.018 - direto * 0.02) + rng.gauss(0, ruido * 0.75);
    if (tat.construcaoCurta && px < 40) n -= d > 24 ? 0.9 : -0.25;
    if (tat.foco === 'laterais' && Math.abs(c.y - 34) > 18) n += 0.35;
    if (tat.foco === 'centro' && Math.abs(c.y - 34) < 13) n += 0.35;
    if (c.pos === 'GOL') n -= 1.1;
    if (prof(t, c.x) > 82) n += 0.45 + (ef(p, a, A.visao) - 60) * 0.008;
    if (n > 0 && impedido(c, linhaImp)) n -= rng.chance(ef(p, a, A.visao) / 135) ? 5 : 0.2;
    if (n > melhor) { melhor = n; alvo = c; }
  }
  // Conduzir: vale quando há espaço à frente.
  let espaco = 14;
  for (const o of adv) { const fr = prof(t, o.x) - px; if (fr > -0.5 && fr < 14 && Math.abs(o.y - a.y) < 4.5) espaco = Math.min(espaco, fr); }
  const conduzir = a.pos === 'GOL' ? -9 : espaco * 0.1 + (ef(p, a, A.drible) - 60) * 0.012 + a.ind.drible * 0.4 - (tat.estilo === 'posse' ? 0.3 : 0) - (press < 2 ? 0.35 : 0) + rng.gauss(0, 0.4) + (px > 75 ? 0.05 : 0);
  if (conduzir > melhor || !alvo) { p.bola.espera = rng.int(3, 5); return; }
  if (px < 25 && press < 2 && melhor < 0.2 && rng.chance(0.6)) return soltar(p, rng, a.x + (t === 0 ? 1 : -1) * rng.range(28, 48), a.y + rng.gauss(0, 14), a);
  passar(p, rng, a, alvo, 'passe');
}

function executarReinicio(p: Partida, rng: Rng): void {
  const r = p.reinicio!;
  const l = ativos(p, r.time);
  let a: Atleta | undefined = p.campo[r.cobrador];
  if (!a || a.fora || a.time !== r.time) a = maisProximo(l, r.x, r.y).a ?? undefined;
  p.reinicio = null;
  p.fase = 'jogo';
  if (!a) return;
  if (r.tipo === 'saida') { a = l.slice().sort((x, y) => y.bx - x.bx)[0] ?? a; if (!a) return; }
  a.x = r.x; a.y = r.y;
  p.bola.x = r.x; p.bola.y = r.y;
  const px = prof(r.time, r.x), dGol = dist(r.x, r.y, r.time === 0 ? 105 : 0, 34);
  const area = l.filter((c) => c !== a && prof(r.time, c.x) > 84 && Math.abs(c.y - 34) < 18);
  if (r.tipo === 'penalti') return chutar(p, rng, a, 'penalti');
  if (r.tipo === 'escanteio') { if (area.length) return passar(p, rng, a, rng.pick(area), 'cruzamento'); }
  if (r.tipo === 'falta' && dGol < 30 && Math.abs(r.y - 34) < 18 && rng.chance(0.75)) return chutar(p, rng, a, 'falta');
  if (r.tipo === 'falta' && px > 68 && area.length && rng.chance(0.7)) return passar(p, rng, a, rng.pick(area), 'cruzamento');
  if (r.tipo === 'tiroMeta') { darPosse(p, a, 2); return; }
  const perto = l.filter((c) => c !== a && c.pos !== 'GOL').sort((x, y) => dist(x.x, x.y, a!.x, a!.y) - dist(y.x, y.y, a!.x, a!.y)).slice(0, 3);
  if (perto.length) passar(p, rng, a, rng.pick(perto), 'passe', true); else darPosse(p, a, 2);
}

/* ---------- Banco, gritos e decisões ---------- */
export function podeSubstituir(p: Partida, t: 0 | 1): string | null {
  const c = p.times[t];
  if (p.fase === 'fim') return 'A partida terminou';
  if (c.subs >= MAX_SUBS) return 'As 5 substituições já foram usadas';
  if (p.fase !== 'intervalo' && c.ultimaParada !== p.tick && c.paradas >= MAX_PARADAS) return 'As 3 paradas para substituição já foram usadas';
  return null;
}
function trocar(p: Partida, t: 0 | 1, sai: number, entraId: string, pos?: Atleta['pos'], bx?: number, by?: number): void {
  const s = p.campo[sai]!, i = p.banco[t].findIndex((b) => b.id === entraId), n = p.banco[t][i]!;
  p.banco[t].splice(i, 1);
  const c = p.times[t];
  c.subs++;
  if (p.fase !== 'intervalo' && c.ultimaParada !== p.tick) { c.paradas++; c.ultimaParada = p.tick; }
  p.perdido += 28;
  s.saiu = minuto(p);
  const vaga = pos ?? s.pos;
  const novo: Atleta = { ...n, x: s.x, y: s.y, bx: bx ?? s.bx, by: by ?? s.by, fator: n.fator * familiaridadeAtleta(n, vaga), pos: vaga, entrou: minuto(p), ind: n.ind };
  p.sairam.push({ ...s, fora: true });
  p.campo[sai] = novo;
  if (p.bola.dono === sai) p.bola.espera = 2;
  evento(p, 'sub', t, `Sai ${s.nome}, entra ${n.nome}`, n.id);
}
/** No banco, `pos` ainda é a posição natural do atleta. */
const familiaridadeAtleta = (a: Atleta, vaga: Atleta['pos']): number => familiaridade(a.pos, [], vaga);

/** Substituição válida só com atletas do banco; quem saiu nunca volta. */
export function substituir(p: Partida, t: 0 | 1, saiId: string, entraId: string): string | null {
  const m = podeSubstituir(p, t);
  if (m) return m;
  if (p.sairam.some((a) => a.id === entraId)) return 'Jogador substituído não pode retornar';
  if (!p.banco[t].some((b) => b.id === entraId)) return 'Esse atleta não está no banco';
  const i = p.campo.findIndex((a) => a.id === saiId && a.time === t && !a.fora);
  if (i < 0) return 'Esse atleta não está em campo';
  trocar(p, t, i, entraId);
  return null;
}
export function escolherReserva(p: Partida, a: Atleta): string | null {
  const f = (b: Atleta): number => (b.pos === 'GOL') !== (a.pos === 'GOL') ? 0 : familiaridadeAtleta(b, a.pos) * b.atr.reduce((s, x) => s + x, 0);
  const b = p.banco[a.time].slice().sort((x, y) => f(y) - f(x))[0];
  return b && f(b) > 0 ? b.id : null;
}
export function resolverLesao(p: Partida, i: number, entra: string | null): string | null {
  const a = p.campo[i]!;
  if (entra !== null) {
    const m = podeSubstituir(p, a.time);
    if (m === null) {
      if (!p.banco[a.time].some((b) => b.id === entra)) return 'Esse atleta não está no banco';
      trocar(p, a.time, i, entra);
    } else if (!p.times[a.time].ia) return m;
    else a.mancando = true;
  } else if (a.lesao && a.lesao.rodadas > 3) { a.fora = true; a.saiu = minuto(p); evento(p, 'info', a.time, `${a.nome} não consegue continuar: time com um a menos`); }
  else { a.mancando = true; evento(p, 'info', a.time, `${a.nome} segue em campo no sacrifício`); }
  if (p.fase === 'decisao') { p.fase = p.reinicio ? 'parado' : 'jogo'; p.decisaoDe = -1; }
  return null;
}

/** Efeito do grito depende do contexto: placar, moral e hora. */
export function gritar(p: Partida, t: 0 | 1, g: 'incentivar' | 'cobrar' | 'acalmar' | 'concentrar'): string | null {
  const c = p.times[t];
  if (p.fase === 'fim') return 'A partida terminou';
  if (p.tick - c.ultimoGrito < 8 * TICKS_MINUTO) return 'O time ainda está assimilando a última orientação (aguarde 8 minutos de jogo)';
  const dif = p.placar[t] - p.placar[outro(t)], l = ativos(p, t), moral = l.reduce((s, a) => s + a.moral, 0) / Math.max(1, l.length);
  c.ultimoGrito = p.tick;
  let efeito = 0, texto = '';
  if (g === 'incentivar') { efeito = dif < 0 ? 0.05 : dif === 0 ? 0.03 : 0.01; texto = dif < 0 ? 'O time reage ao incentivo' : 'O time recebe bem o incentivo'; }
  if (g === 'cobrar') { efeito = moral > 60 ? (dif <= 0 ? 0.065 : 0.02) : -0.045; texto = efeito > 0 ? 'A cobrança acorda o time' : 'Com a moral baixa, a cobrança pesou'; }
  if (g === 'acalmar') { c.calma = p.tick + 15 * TICKS_MINUTO; efeito = l.some((a) => a.amarelo) ? 0.015 : -0.01; texto = 'O time joga com mais cautela: menos cartões'; }
  if (g === 'concentrar') { c.foco = p.tick + 12 * TICKS_MINUTO; efeito = dif > 0 ? 0.045 : 0.012; texto = dif > 0 ? 'O time se fecha com atenção para segurar o resultado' : 'O time reorganiza a marcação'; }
  c.animo = efeito;
  c.animoAte = p.tick + 12 * TICKS_MINUTO;
  evento(p, 'grito', t, texto);
  return null;
}

function comandoIA(p: Partida, rng: Rng, t: 0 | 1): void {
  const m = minuto(p), c = p.times[t], dif = p.placar[t] - p.placar[outro(t)];
  if (m > 70 && dif < 0) { c.tatica.bloco = 'alta'; c.tatica.linha = 'alta'; }
  if (m > 78 && dif > 0) { c.tatica.bloco = 'baixo'; }
  if (m < 55 || podeSubstituir(p, t) !== null || !rng.chance(m > 80 ? 0.4 : 0.14)) return;
  const cansados = ativos(p, t).filter((a) => a.pos !== 'GOL' && (a.energia < 66 || (a.amarelo && a.energia < 76))).sort((a, b) => a.energia - b.energia).slice(0, 3);
  for (const a of cansados) { const r = escolherReserva(p, a); if (r && podeSubstituir(p, t) === null) trocar(p, t, p.campo.indexOf(a), r); }
}

/* ---------- Passo principal ---------- */
export function passo(p: Partida): void {
  if (p.fase === 'fim' || p.fase === 'intervalo' || p.fase === 'decisao') return;
  p.tick++;
  const rng = fluxo(p.seed, p.t, p.r, 'lod1', p.tick);
  p.relogio += DT;
  posicionar(p, rng);
  if (p.tick % 60 === 0) { for (const t of [0, 1] as const) if (p.times[t].ia) comandoIA(p, rng, t); }
  // Desgaste muscular: raro, mais provável com pouca energia.
  if (p.tick % 120 === 0) {
    const a = p.campo[rng.int(0, p.campo.length - 1)]!;
    if (!a.fora && !a.lesao && rng.chance(0.0026 * (1.6 - a.energia / 100) * (1.5 - p.gramado / 200) * 2)) { lesionar(p, rng, a); if ((p.fase as string) === 'decisao') return; }
  }
  if (p.fase === 'parado') {
    const r = p.reinicio!;
    if (--r.espera <= 0) executarReinicio(p, rng);
  } else if (p.bola.voo) avancarVoo(p, rng);
  else {
    const a = p.campo[p.bola.dono];
    if (!a || a.fora) {
      p.bola.dono = -1;
      const m = maisProximo(p.campo.filter((j) => !j.fora), p.bola.x, p.bola.y);
      if (m.a && m.d < 1.6) { darPosse(p, m.a, 1); p.ultimoPasse = null; }
    } else {
      p.posseTicks[a.time]++;
      if (!(a.pos !== 'GOL' && duelo(p, rng, a)) && p.bola.dono >= 0) {
        if (--p.bola.espera <= 0) decidir(p, rng, a);
        if (p.bola.dono === p.campo.indexOf(a) && a.pos !== 'GOL') {
          // Condução: em direção ao gol, desviando do marcador mais próximo.
          const px = prof(a.time, a.x), m = maisProximo(ativos(p, outro(a.time)), a.x, a.y);
          const desvio = m.a && m.d < 5 ? (a.y >= m.a.y ? 3 : -3) : 0;
          mover(p, a, a.x + (a.time === 0 ? 1 : -1) * (px > 96 ? 0 : 8), a.y + (34 - a.y) * (px > 74 && a.bx < 0.9 && Math.abs(a.y - 34) < 22 ? 0.3 : 0.03) + desvio, 0.56);
          a.x = limitar(a.x, 0.5, 104.5); a.y = limitar(a.y, 0.5, 67.5);
        }
        if (p.bola.dono >= 0) { const d = p.campo[p.bola.dono]!; p.bola.x = d.x; p.bola.y = d.y; }
      }
    }
  }
  const limite = p.etapa === 1 ? 45 * 60 : 90 * 60;
  if (p.relogio >= limite && p.acrescimo < 0) p.acrescimo = Math.round(limitar(p.perdido / 60, 1, p.etapa === 1 ? 5 : 9));
  if (p.acrescimo >= 0 && p.relogio >= limite + p.acrescimo * 60 && p.reinicio?.tipo !== 'penalti' && p.bola.voo?.tipo !== 'chute' && (p.fase as string) !== 'decisao') encerrarEtapa(p);
}

function encerrarEtapa(p: Partida): void {
  if (p.etapa === 1) { p.fase = 'intervalo'; evento(p, 'info', 0, `Intervalo: ${p.placar[0]} x ${p.placar[1]}`); }
  else { p.fase = 'fim'; evento(p, 'info', 0, `Fim de jogo: ${p.placar[0]} x ${p.placar[1]}`); }
  p.bola.voo = null; p.reinicio = null; p.bola.dono = -1;
}
export function iniciarSegundoTempo(p: Partida): void {
  p.etapa = 2; p.relogio = 45 * 60; p.acrescimo = -1; p.perdido = 60; p.fase = 'jogo';
  for (const a of p.campo) a.energia = Math.min(100, a.energia + 6);
  reposicionar(p);
  marcarReinicio(p, 'saida', 1, 52.5, 34);
  p.reinicio!.espera = 4;
}
export function reposicionar(p: Partida): void {
  for (const a of p.campo) { const x = a.bx * 60 + 3, y = a.by * 68; a.x = a.time === 0 ? Math.min(x, 51) : CAMPO_X - Math.min(x, 51); a.y = a.time === 0 ? y : 68 - y; }
}
export function comecar(p: Partida): void { reposicionar(p); marcarReinicio(p, 'saida', 0, 52.5, 34); p.reinicio!.espera = 4; p.perdido = 30; }

/** Joga até o fim. Lesões do time do usuário são resolvidas automaticamente com o melhor reserva. */
export function jogarAteFim(p: Partida): void {
  for (let i = 0; i < 40000 && p.fase !== 'fim'; i++) {
    if (p.fase === 'intervalo') iniciarSegundoTempo(p);
    else if (p.fase === 'decisao') { const a = p.campo[p.decisaoDe]!; resolverLesao(p, p.decisaoDe, podeSubstituir(p, a.time) === null ? escolherReserva(p, a) : null); }
    else {
      passo(p);
      if (p.tick % 120 === 0 && !p.times[p.meuTime].ia) { const rng = fluxo(p.seed, p.t, p.r, 'lod1-auto', p.tick); const t = p.times[p.meuTime].tatica; const b = t.bloco, l = t.linha; comandoIA(p, rng, p.meuTime); t.bloco = b; t.linha = l; }
    }
  }
}

export function notaDe(p: Partida, a: Atleta): number {
  const e = a.est, sofridos = p.placar[outro(a.time)], saldo = p.placar[a.time] - sofridos;
  const def = a.pos === 'GOL' ? e.def * 0.24 - sofridos * 0.42 + (sofridos === 0 ? 0.5 : 0) : a.pos === 'ZAG' || a.pos === 'LD' || a.pos === 'LE' ? (sofridos === 0 ? 0.55 : -sofridos * 0.16) : 0;
  const pct = e.pas > 8 ? (e.cer / e.pas - 0.76) * 2 : 0;
  return Math.round(limitar(6.3 + e.g * 1 + e.a * 0.65 + e.des * 0.09 + e.dri * 0.05 - e.per * 0.05 - e.fal * 0.06 + e.fin * 0.04 + (a.pos === 'GOL' ? 0 : e.def * 0.07) + pct + def + saldo * 0.13 - (a.expulso ? 1.6 : 0) - (a.amarelo ? 0.15 : 0), 3, 10) * 10) / 10;
}
export function posseDe(p: Partida): [number, number] {
  const s = p.posseTicks[0] + p.posseTicks[1];
  const a = s ? Math.round((p.posseTicks[0] / s) * 100) : 50;
  return [a, 100 - a];
}
export function resultadoLod1(p: Partida): ResultadoPartida {
  const pos = posseDe(p);
  const todos = [...p.campo, ...p.sairam];
  const atuacoes: AtuacaoJogador[] = todos.map((a) => ({ id: a.id, clube: p.times[a.time].clube, titular: a.titular, min: Math.max(1, (a.fora || a.saiu ? a.saiu : 90) - a.entrou), g: a.est.g, a: a.est.a, ca: a.amarelo ? 1 : 0, cv: a.expulso ? 1 : 0, nota: notaDe(p, a), lesao: a.lesao, energia: Math.round(a.energia) }));
  const est = [0, 1].map((t) => ({ ...p.est[t as 0 | 1], posse: pos[t as 0 | 1]!, xg: Math.round(p.est[t as 0 | 1].xg * 100) / 100 })) as ResultadoPartida['est'];
  return { casa: p.casa, fora: p.fora, gc: p.placar[0], gf: p.placar[1], atuacoes, est, gols: p.gols };
}
