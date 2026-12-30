import { criarRng, hash32, limitar, type Rng } from '../rng';
import { encaixe } from '../jogador';
import { autoEscalar, disponiveis, sanearPlano, SLOTS } from '../escalacao';
import { publicoEsperado } from '../financas';
import {
  FORMACOES,
  type Clube, type EmCampo, type EstadoJogo, type Grito, type Jogador, type Partida, type Tatica, type TimeEmCampo, type TipoLance,
} from '../tipos';

/** 1 tick = 6 segundos de jogo. */
export const TICKS_MIN = 10;
const FIM_1T = 45 * TICKS_MIN;
export const MAX_TROCAS = 5;
export const MAX_JANELAS = 3;

export const minutoDe = (p: Partida) => Math.min(120, Math.floor(p.tick / TICKS_MIN) + (p.fase === 'FIM' ? 0 : 1));
const ativo = (j: EmCampo) => j.fora === '';

function emCampo(j: Jogador, num: number): EmCampo {
  return {
    id: j.id, nome: j.nome, num, pos: j.pos, at: { ...j.at }, encaixe: 1, energia: j.condicao, nota: 6.3,
    gols: 0, assist: 0, amarelos: 0, fora: '', minutos: 0, ax: 0.5, ay: 0.5, x: 0.5, y: 0.5,
  };
}
function posicionar(t: TimeEmCampo) {
  SLOTS[t.tatica.formacao].forEach((sl, i) => {
    const j = t.campo[i];
    if (!j) return;
    j.ax = sl.x;
    j.ay = sl.y;
    j.encaixe = encaixe(j.pos, sl.pos);
  });
}

function montarTime(s: EstadoJogo, c: Clube, titulares: string[], reservas: string[], tatica: Tatica, mando: boolean): TimeEmCampo {
  // Numeração estável pela ordem do elenco.
  const num = (id: string) => c.elenco.indexOf(id) + 1;
  const vazio = (i: number): EmCampo => ({
    ...emCampo({ id: `vazio:${c.id}:${i}`, nome: '—', pos: 'MEI', at: { fin: 1, pas: 1, dri: 1, def: 1, fis: 1, vel: 1, gol: 1 }, condicao: 0 } as Jogador, 0),
    fora: 'lesao',
  });
  const t: TimeEmCampo = {
    clubeId: c.id, nome: c.nome, sigla: c.sigla, cores: c.cores, tatica: { ...tatica },
    campo: titulares.map((id, i) => (s.jogadores[id] ? emCampo(s.jogadores[id], num(id)) : vazio(i))),
    banco: reservas.map((id) => emCampo(s.jogadores[id], num(id))), sairam: [],
    trocas: 0, janelas: 0, ultimaJanela: -1,
    fator: (mando ? 1.042 : 1) * (1 + (c.moral - 60) * 0.0012) * (1 + (c.inst.dados + c.staff.analista.nivel - 20) * 0.0012),
    nervos: 0.3, grito: null, proxGrito: 0, zonas: Array(9).fill(0),
    riscoLesao: 1.25 - (c.inst.medico + c.staff.medico.nivel) * 0.0125,
    finalizacoes: 0, noAlvo: 0, xg: 0, escanteios: 0, faltas: 0, passes: 0, passesCertos: 0, posse: 0,
  };
  posicionar(t);
  return t;
}

export function prepararPartida(s: EstadoJogo, casaId: string, foraId: string): Partida {
  const lado: 0 | 1 = casaId === s.usuario ? 0 : 1;
  const rivalId = lado === 0 ? foraId : casaId;
  sanearPlano(s, rivalId);
  const rival = s.clubes[rivalId];
  const formacao = FORMACOES[Number(rivalId.slice(4)) % FORMACOES.length];
  const ia = autoEscalar(disponiveis(s, rivalId, s.usuario), formacao);
  const difRep = rival.rep - s.clubes[s.usuario].rep;
  const tatIa: Tatica = { formacao, mentalidade: difRep > 8 ? 1 : difRep < -8 ? -1 : 0, pressao: 2, ritmo: 2 };
  const meu = montarTime(s, s.clubes[s.usuario], s.plano.titulares, s.plano.reservas, s.plano, lado === 0);
  const dele = montarTime(s, rival, ia.titulares, ia.reservas, tatIa, lado === 1);
  const casa = s.clubes[casaId];
  const p: Partida = {
    casa: casaId, fora: foraId, ladoUsuario: lado, rng: hash32(s.seed, 'lod1', s.temporada, s.rodada, casaId, foraId),
    tick: 0, fase: '1T', fimTick: FIM_1T, placar: [0, 0], times: lado === 0 ? [meu, dele] : [dele, meu],
    posse: 0, dono: 0, ultimoPasse: '', bola: { x: 0.5, y: 0.5 }, gramado: casa.estadio.gramado,
    publico: publicoEsperado(casa, s.clubes[foraId]), lances: [], aguarda: '',
  };
  saida(p, 0);
  for (const i of [0, 1] as const) for (const j of p.times[i].campo) [j.x, j.y] = absoluto(i, j.ax * 0.62, j.ay);
  narrar(p, 'info', -1, `Bola rolando em ${casa.estadio.nome}: ${p.publico.toLocaleString('pt-BR')} torcedores.`);
  return p;
}

/** Coordenadas relativas ao ataque do time <-> absolutas (casa ataca para a direita). */
const absoluto = (lado: 0 | 1, x: number, y: number): [number, number] => (lado === 0 ? [x, y] : [1 - x, 1 - y]);
const narrar = (p: Partida, tipo: TipoLance, lado: 0 | 1 | -1, texto: string) => { p.lances.push({ min: minutoDe(p), tipo, lado, texto }); };
const soma = (j: EmCampo, d: number) => { j.nota = limitar(j.nota + d, 1, 10); };

function saida(p: Partida, lado: 0 | 1) {
  p.posse = lado;
  const t = p.times[lado];
  const i = t.campo.findIndex((j) => ativo(j) && j.ax > 0.4 && j.ax < 0.62);
  p.dono = i >= 0 ? i : Math.max(0, t.campo.findIndex(ativo));
  p.bola = { x: 0.5, y: 0.5 };
  p.ultimoPasse = '';
}
/** Zona 0–8 na perspectiva do time (faixa defensiva → ofensiva × corredor). */
const zona = (x: number, y: number) => Math.min(2, Math.floor(x * 3)) * 3 + Math.min(2, Math.floor(y * 3));

/** Capacidade efetiva: atributo × encaixe × energia × fadiga da zona × fator do time. */
function forca(t: TimeEmCampo, j: EmCampo, valor: number, x: number, y: number, min: number): number {
  const grito = t.grito && t.grito.ate > min ? t.grito.efeito : 0;
  return valor * j.encaixe * (0.72 + 0.28 * (j.energia / 100)) * (1 - 0.12 * t.zonas[zona(x, y)]) * t.fator * (1 + grito);
}
const goleiro = (t: TimeEmCampo) => t.campo.find((j) => ativo(j) && j.ax < 0.1) ?? t.campo.find(ativo)!;

/** Marcador mais provável perto de (x, y), na perspectiva do time que defende. */
function marcador(rng: Rng, t: TimeEmCampo, x: number, y: number): EmCampo {
  const js = t.campo.filter((j) => ativo(j) && j.ax > 0.1);
  if (!js.length) return goleiro(t);
  return js[rng.ponderado(js.map((j) => Math.exp(-6 * Math.hypot(j.ax * 0.8 - x, (j.ay - y) * 0.7)) + 0.001))];
}
function ganharPosse(p: Partida, lado: 0 | 1, j: EmCampo) {
  p.posse = lado;
  p.dono = p.times[lado].campo.indexOf(j);
  p.ultimoPasse = '';
}

/** Avança um tick. Muta a partida recebida; use `avancar` fora deste módulo. */
function tick(p: Partida) {
  const rng = criarRng(p.rng);
  const a = p.posse;
  const d: 0 | 1 = a === 0 ? 1 : 0;
  const A = p.times[a];
  const D = p.times[d];
  const min = minutoDe(p);
  p.tick++;
  A.posse++;
  let c = A.campo[p.dono];
  if (!c || !ativo(c)) {
    c = A.campo.filter(ativo).at(-1)!;
    p.dono = A.campo.indexOf(c);
  }
  const [x, y] = absoluto(a, p.bola.x, p.bola.y);
  const m = marcador(rng, D, 1 - x, 1 - y);
  const ment = A.tatica.mentalidade;
  const ruim = (12 - p.gramado) * 0.0015;

  const pChute = x > 0.7 && c.ax > 0.1 ? 0.035 + (x - 0.7) * 0.95 + (c.at.fin - 10) * 0.006 + ment * 0.012 : 0;
  const sorte = rng.prox();
  if (sorte < pChute) finalizar(p, rng, a, c, m, x, y, false);
  else if (sorte < pChute + 0.2 + (A.tatica.ritmo - 2) * 0.05 && c.ax > 0.1) driblar(p, rng, a, c, m, x, y, ruim);
  else passar(p, rng, a, c, m, x, y, ruim);

  movimentar(p);
  desgastar(p, rng, min);
  if (p.tick % TICKS_MIN === 0) porMinuto(p, rng, min);
  p.rng = rng.estado();
  if (p.tick >= p.fimTick) {
    if (p.fase === '1T') {
      p.fase = 'INT';
      p.tick = FIM_1T;
      narrar(p, 'info', -1, `Intervalo: ${p.placar[0]} x ${p.placar[1]}.`);
      for (const t of p.times) for (const j of t.campo) if (ativo(j)) j.energia = Math.min(100, j.energia + 6);
    } else {
      p.fase = 'FIM';
      narrar(p, 'info', -1, `Fim de jogo: ${p.placar[0]} x ${p.placar[1]}.`);
      encerrarNotas(p);
    }
  }
}

function passar(p: Partida, rng: Rng, a: 0 | 1, c: EmCampo, m: EmCampo, x: number, y: number, ruim: number) {
  const d: 0 | 1 = a === 0 ? 1 : 0;
  const A = p.times[a];
  const D = p.times[d];
  const min = minutoDe(p);
  A.passes++;
  const avanco = 1.5 + A.tatica.ritmo * 0.5 + A.tatica.mentalidade * 0.35;
  const pesos = A.campo.map((j) => {
    if (j === c || !ativo(j)) return 0;
    const [jx, jy] = absoluto(a, j.x, j.y);
    return Math.exp(-3.4 * Math.hypot(jx - x, (jy - y) * 0.7)) * Math.exp(avanco * (jx - x)) * (j.ax < 0.1 ? 0.25 : 1);
  });
  if (!pesos.some((v) => v > 0)) return;
  const alvo = A.campo[rng.ponderado(pesos)];
  const [tx, ty] = absoluto(a, alvo.x, alvo.y);
  const dist = Math.hypot(tx - x, (ty - y) * 0.7);
  const dif = forca(A, c, c.at.pas, x, y, min) - forca(D, m, m.at.def, 1 - x, 1 - y, min);
  const certo = limitar(
    0.885 + dif * 0.011 - dist * 0.25 - (tx > 0.72 ? 0.13 : 0) - (D.tatica.pressao - 2) * 0.03 - (A.tatica.ritmo - 2) * 0.02 - ruim, 0.35, 0.97);
  if (rng.chance(certo)) {
    A.passesCertos++;
    soma(c, 0.006);
    p.ultimoPasse = c.id;
    p.dono = A.campo.indexOf(alvo);
    [p.bola.x, p.bola.y] = [alvo.x, alvo.y];
  } else {
    soma(c, -0.022);
    const quem = marcador(rng, D, 1 - tx, 1 - ty);
    soma(quem, 0.03);
    const meio = rng.real(0.4, 0.9);
    p.bola = { x: p.bola.x + (alvo.x - p.bola.x) * meio, y: p.bola.y + (alvo.y - p.bola.y) * meio };
    ganharPosse(p, d, quem);
  }
}

function driblar(p: Partida, rng: Rng, a: 0 | 1, c: EmCampo, m: EmCampo, x: number, y: number, ruim: number) {
  const d: 0 | 1 = a === 0 ? 1 : 0;
  const A = p.times[a];
  const D = p.times[d];
  const min = minutoDe(p);
  const dif = forca(A, c, (c.at.dri * 2 + c.at.vel) / 3, x, y, min) - forca(D, m, (m.at.def * 2 + m.at.vel) / 3, 1 - x, 1 - y, min);
  const pFalta = 0.105 + (D.tatica.pressao - 2) * 0.025 + D.nervos * 0.05;
  if (rng.chance(pFalta)) return falta(p, rng, a, c, m, x, y);
  if (rng.chance(limitar(0.56 + dif * 0.028 - ruim, 0.2, 0.88))) {
    soma(c, 0.035);
    soma(m, -0.015);
    const nx = Math.min(0.96, x + rng.real(0.04, 0.11));
    const ny = limitar(y + rng.real(-0.08, 0.08), 0.04, 0.96);
    [p.bola.x, p.bola.y] = absoluto(a, nx, ny);
    [c.x, c.y] = [p.bola.x, p.bola.y];
  } else {
    soma(c, -0.025);
    soma(m, 0.05);
    ganharPosse(p, d, m);
  }
}

function falta(p: Partida, rng: Rng, a: 0 | 1, c: EmCampo, m: EmCampo, x: number, y: number) {
  const d: 0 | 1 = a === 0 ? 1 : 0;
  const A = p.times[a];
  const D = p.times[d];
  D.faltas++;
  soma(m, -0.05);
  const sorte = rng.prox();
  const gravidade = 0.155 + D.nervos * 0.08;
  if (sorte < 0.0018) expulsar(p, d, m, 'Cartão vermelho direto');
  else if (sorte < gravidade) {
    m.amarelos++;
    soma(m, -0.25);
    if (m.amarelos === 2) expulsar(p, d, m, 'Segundo amarelo');
    else narrar(p, 'cartao', d, `Amarelo para ${m.nome}.`);
  }
  if (x > 0.84 && Math.abs(y - 0.5) < 0.24 && rng.chance(0.55)) {
    const cobrador = A.campo.filter(ativo).reduce((b, j) => (j.at.fin > b.at.fin ? j : b));
    narrar(p, 'info', a, `Pênalti para ${A.nome}!`);
    [p.bola.x, p.bola.y] = absoluto(a, 0.89, 0.5);
    p.ultimoPasse = '';
    finalizar(p, rng, a, cobrador, m, 0.89, 0.5, true);
  } else if (x > 0.72 && rng.chance(0.25)) finalizar(p, rng, a, c, m, x, y, false);
}

function expulsar(p: Partida, lado: 0 | 1, j: EmCampo, motivo: string) {
  j.fora = 'vermelho';
  soma(j, -1.5);
  narrar(p, 'vermelho', lado, `${motivo}: ${j.nome} está fora. ${p.times[lado].nome} fica com um a menos.`);
}

function finalizar(p: Partida, rng: Rng, a: 0 | 1, c: EmCampo, m: EmCampo, x: number, y: number, penalti: boolean) {
  const d: 0 | 1 = a === 0 ? 1 : 0;
  const A = p.times[a];
  const D = p.times[d];
  const min = minutoDe(p);
  const g = goleiro(D);
  let xg = 0.77;
  if (!penalti) {
    const dist = Math.hypot(1 - x, (y - 0.5) * 0.65);
    const duelo = forca(A, c, (c.at.fin + c.at.dri) / 2, x, y, min) - forca(D, m, m.at.def, 1 - x, 1 - y, min);
    xg = limitar(0.56 * Math.exp(-dist * 8.4) * Math.exp(limitar(duelo * 0.055, -0.8, 0.8)) * (1 - D.tatica.mentalidade * -0.03), 0.01, 0.7);
  }
  A.finalizacoes++;
  A.xg += xg;
  const frente = forca(A, c, c.at.fin, x, y, min) - forca(D, g, g.at.gol, 0.02, 0.5, min);
  const pGol = limitar(xg * Math.exp(limitar(frente * 0.045, -0.6, 0.6)), 0.005, 0.92);
  const s = rng.prox();
  if (s < pGol) {
    A.noAlvo++;
    p.placar[a]++;
    c.gols++;
    soma(c, 1);
    const passe = A.campo.find((j) => j.id === p.ultimoPasse && j !== c && ativo(j));
    if (passe && !penalti) { passe.assist++; soma(passe, 0.6); }
    for (const j of D.campo) if (ativo(j) && j.ax < 0.3) soma(j, -0.18);
    for (const j of A.campo) if (ativo(j)) soma(j, 0.06);
    D.nervos = Math.min(1, D.nervos + 0.12);
    narrar(p, 'gol', a, `Gol de ${c.nome}${penalti ? ', de pênalti' : passe ? `, passe de ${passe.nome}` : ''}! ${p.placar[0]} x ${p.placar[1]}`);
    saida(p, d);
  } else if (s < pGol + 0.24) {
    A.noAlvo++;
    soma(g, 0.12 + xg * 0.8);
    soma(c, 0.03);
    if (xg > 0.12) narrar(p, 'defesa', a, `${g.nome} defende o chute de ${c.nome}.`);
    if (!penalti && rng.chance(0.38)) escanteio(p, rng, a, m);
    else reiniciar(p, d, g);
  } else {
    soma(c, -0.05 - xg * 0.4);
    if (xg > 0.16) narrar(p, 'chance', a, `${c.nome} perde ${penalti ? 'o pênalti' : 'boa chance'}.`);
    if (!penalti && rng.chance(0.2)) escanteio(p, rng, a, m);
    else reiniciar(p, d, g);
  }
}
function reiniciar(p: Partida, d: 0 | 1, g: EmCampo) {
  ganharPosse(p, d, g);
  [p.bola.x, p.bola.y] = absoluto(d, 0.05, 0.5);
}
function escanteio(p: Partida, rng: Rng, a: 0 | 1, m: EmCampo) {
  const A = p.times[a];
  A.escanteios++;
  const js = A.campo.filter((j) => ativo(j) && j.ax > 0.1);
  if (!js.length) return;
  if (rng.chance(0.3)) {
    const quem = js[rng.ponderado(js.map((j) => j.at.fis + j.at.fin * 0.5))];
    const ey = rng.real(0.38, 0.62);
    p.dono = A.campo.indexOf(quem);
    p.ultimoPasse = js.reduce((b, j) => (j.at.pas > b.at.pas ? j : b)).id;
    [p.bola.x, p.bola.y] = absoluto(a, 0.9, ey);
    [quem.x, quem.y] = [p.bola.x, p.bola.y];
  } else ganharPosse(p, a === 0 ? 1 : 0, m);
}

/** Cada time respira com a bola: sobe e abre atacando, recua e fecha defendendo. */
function movimentar(p: Partida) {
  for (const i of [0, 1] as const) {
    const t = p.times[i];
    const [bx, by] = absoluto(i, p.bola.x, p.bola.y);
    const ataca = p.posse === i;
    t.campo.forEach((j, k) => {
      if (!ativo(j)) return;
      if (ataca && k === p.dono) { [j.x, j.y] = [p.bola.x, p.bola.y]; return; }
      let tx: number;
      let ty: number;
      if (j.ax < 0.1) {
        tx = 0.03 + bx * 0.07;
        ty = 0.5 + (by - 0.5) * 0.2;
      } else {
        const linha = ataca ? j.ax + (bx - 0.42) * 0.52 + t.tatica.mentalidade * 0.02 : j.ax * 0.7 + (bx - 0.4) * 0.45 + (t.tatica.pressao - 2) * 0.03;
        tx = linha + Math.sin(p.tick * 0.35 + k * 1.9) * 0.018;
        ty = 0.5 + (j.ay - 0.5) * (ataca ? 1.02 : 0.78) + (by - 0.5) * (ataca ? 0.12 : 0.3) + Math.cos(p.tick * 0.29 + k * 2.3) * 0.02;
      }
      const [gx, gy] = absoluto(i, limitar(tx, 0.02, 0.95), limitar(ty, 0.03, 0.97));
      j.x += (gx - j.x) * 0.38;
      j.y += (gy - j.y) * 0.38;
    });
  }
}

function desgastar(p: Partida, rng: Rng, min: number) {
  for (const i of [0, 1] as const) {
    const t = p.times[i];
    const [bx, by] = absoluto(i, p.bola.x, p.bola.y);
    const quente = zona(bx, by);
    for (let z = 0; z < 9; z++) t.zonas[z] = limitar(t.zonas[z] + (z === quente ? 0.0052 : -0.00022), 0, 1);
    const carga = (0.86 + (t.tatica.pressao - 1) * 0.12) * (0.92 + (t.tatica.ritmo - 1) * 0.07);
    for (const j of t.campo) {
      if (!ativo(j)) continue;
      const [jx, jy] = absoluto(i, j.x, j.y);
      const base = j.ax < 0.1 ? 0.008 : 0.038;
      j.energia = Math.max(8, j.energia - base * carga * (1.45 - j.at.fis * 0.035) * (zona(jx, jy) === quente ? 1.5 : 1));
      const risco = 0.0000125 * t.riscoLesao * (1 + (100 - j.energia) / 45) * (1 + (12 - p.gramado) * 0.02);
      if (rng.chance(risco)) lesionar(p, i, j, min);
    }
  }
}
function lesionar(p: Partida, lado: 0 | 1, j: EmCampo, min: number) {
  j.fora = 'lesao';
  narrar(p, 'lesao', lado, `${j.nome} sente e não consegue continuar.`);
  const t = p.times[lado];
  if (lado === p.ladoUsuario) {
    if (podeTrocar(p, lado) === '' && t.banco.length) p.aguarda = j.id;
  } else if (podeTrocar(p, lado) === '') {
    const entra = melhorReserva(t, j);
    if (entra) efetuarTroca(p, lado, j, entra, min);
  }
}

function porMinuto(p: Partida, rng: Rng, min: number) {
  if (p.fase === '1T' && min === 45) p.fimTick = FIM_1T + rng.int(1, 4) * TICKS_MIN;
  if (p.fase === '2T' && min === 90) p.fimTick = 90 * TICKS_MIN + rng.int(2, 7) * TICKS_MIN;
  for (const i of [0, 1] as const) {
    const t = p.times[i];
    for (const j of t.campo) if (ativo(j)) j.minutos++;
    t.nervos = limitar(t.nervos - 0.004, 0.1, 1);
    if (t.grito && t.grito.ate <= min) t.grito = null;
  }
  const ia: 0 | 1 = p.ladoUsuario === 0 ? 1 : 0;
  const t = p.times[ia];
  const saldo = p.placar[ia] - p.placar[p.ladoUsuario];
  if (min === 60 || min === 72 || min === 80) {
    const cansados = t.campo.filter((j) => ativo(j) && j.ax > 0.1).sort((x, y) => x.energia - y.energia).slice(0, 2);
    for (const j of cansados) {
      const entra = podeTrocar(p, ia) === '' ? melhorReserva(t, j) : undefined;
      if (entra && j.energia < 72) efetuarTroca(p, ia, j, entra, min);
    }
    t.tatica.mentalidade = saldo < 0 ? 2 : saldo > 0 ? -1 : t.tatica.mentalidade;
  }
}
const melhorReserva = (t: TimeEmCampo, sai: EmCampo) =>
  t.banco.filter((b) => (b.pos === 'GOL') === (sai.ax < 0.1))
    .sort((a, b) => encaixe(b.pos, sai.pos) * (b.at.pas + b.at.def + b.at.fin) - encaixe(a.pos, sai.pos) * (a.at.pas + a.at.def + a.at.fin))[0];

/** '' quando há troca disponível; senão, o motivo. */
export function podeTrocar(p: Partida, lado: 0 | 1): string {
  const t = p.times[lado];
  if (p.fase === 'FIM') return 'A partida acabou.';
  if (t.trocas >= MAX_TROCAS) return `As ${MAX_TROCAS} substituições já foram feitas.`;
  if (p.fase !== 'INT' && t.janelas >= MAX_JANELAS && t.ultimaJanela !== p.tick) return `As ${MAX_JANELAS} paradas para troca já foram usadas.`;
  return '';
}
function efetuarTroca(p: Partida, lado: 0 | 1, sai: EmCampo, entra: EmCampo, min: number) {
  const t = p.times[lado];
  const i = t.campo.indexOf(sai);
  entra.ax = sai.ax;
  entra.ay = sai.ay;
  entra.x = sai.x;
  entra.y = sai.y;
  entra.encaixe = encaixe(entra.pos, SLOTS[t.tatica.formacao][i].pos);
  if (sai.fora === '') sai.fora = 'substituido';
  t.campo[i] = entra;
  t.sairam.push(sai);
  t.banco = t.banco.filter((b) => b.id !== entra.id);
  t.trocas++;
  if (p.fase !== 'INT' && t.ultimaJanela !== p.tick) { t.janelas++; t.ultimaJanela = p.tick; }
  p.lances.push({ min, tipo: 'troca', lado, texto: `${t.nome}: entra ${entra.nome}, sai ${sai.nome}.` });
}

function encerrarNotas(p: Partida) {
  for (const i of [0, 1] as const) {
    const saldo = p.placar[i] - p.placar[i === 0 ? 1 : 0];
    for (const j of p.times[i].campo) if (ativo(j)) soma(j, limitar(saldo * 0.15, -0.5, 0.5));
    if (p.placar[i === 0 ? 1 : 0] === 0) soma(goleiro(p.times[i]), 0.4);
  }
}

/* ---------- API pública: funções puras ---------- */

export function avancar(p: Partida, ticks: number): Partida {
  if (p.fase === 'INT' || p.fase === 'FIM' || p.aguarda) return p;
  const n = structuredClone(p);
  for (let i = 0; i < ticks && (n.fase === '1T' || n.fase === '2T') && !n.aguarda; i++) tick(n);
  return n;
}
export function iniciar2T(p: Partida): Partida {
  if (p.fase !== 'INT') return p;
  const n = structuredClone(p);
  n.fase = '2T';
  n.fimTick = 90 * TICKS_MIN;
  saida(n, 1);
  return n;
}
export function substituir(p: Partida, saiId: string, entraId: string): { partida: Partida; erro: string } {
  const erro = podeTrocar(p, p.ladoUsuario);
  if (erro) return { partida: p, erro };
  const n = structuredClone(p);
  const t = n.times[n.ladoUsuario];
  const sai = t.campo.find((j) => j.id === saiId);
  const entra = t.banco.find((j) => j.id === entraId);
  if (!sai || !entra) return { partida: p, erro: 'Escolha um titular em campo e um reserva disponível.' };
  if (sai.fora === 'vermelho') return { partida: p, erro: 'Jogador expulso não pode ser substituído.' };
  efetuarTroca(n, n.ladoUsuario, sai, entra, minutoDe(n));
  if (n.aguarda === saiId) n.aguarda = '';
  return { partida: n, erro: '' };
}
export function seguirComUmAMenos(p: Partida): Partida {
  return { ...p, aguarda: '' };
}
export function mudarTatica(p: Partida, t: Partial<Tatica>): Partida {
  const n = structuredClone(p);
  const meu = n.times[n.ladoUsuario];
  Object.assign(meu.tatica, t);
  posicionar(meu);
  return n;
}

const TEXTO_GRITO: Record<Grito, string> = { incentivar: 'Incentivo', cobrar: 'Cobrança', acalmar: 'Calma', concentrar: 'Concentração' };
/** O efeito depende do placar: incentivar funciona perdendo, cobrar funciona contra acomodação. */
export function gritar(p: Partida, tipo: Grito): { partida: Partida; erro: string } {
  const min = minutoDe(p);
  const atual = p.times[p.ladoUsuario];
  if (p.fase === 'FIM') return { partida: p, erro: 'A partida acabou.' };
  if (min < atual.proxGrito) return { partida: p, erro: `O time ainda absorve a última orientação. Novo grito aos ${atual.proxGrito} min.` };
  const n = structuredClone(p);
  const t = n.times[n.ladoUsuario];
  const saldo = n.placar[n.ladoUsuario] - n.placar[n.ladoUsuario === 0 ? 1 : 0];
  const rng = criarRng(n.rng);
  let efeito = 0.01;
  if (tipo === 'incentivar') efeito = saldo < 0 ? 0.045 : saldo === 0 ? 0.025 : 0.01;
  if (tipo === 'cobrar') { efeito = saldo > 0 ? 0.035 : saldo === 0 ? 0.03 : rng.chance(0.5) ? 0.04 : -0.035; t.nervos = Math.min(1, t.nervos + 0.12); }
  if (tipo === 'acalmar') { efeito = t.nervos > 0.45 ? 0.03 : -0.01; t.nervos = Math.max(0.1, t.nervos - 0.3); }
  if (tipo === 'concentrar') efeito = min >= 70 && saldo >= 0 ? 0.04 : 0.015;
  t.grito = { tipo, efeito, ate: min + 10 };
  t.proxGrito = min + 10;
  n.rng = rng.estado();
  narrar(n, 'grito', n.ladoUsuario, `${TEXTO_GRITO[tipo]} à beira do campo: ${efeito >= 0.03 ? 'o time respondeu muito bem' : efeito > 0 ? 'reação discreta' : 'o time sentiu a pressão'}.`);
  return { partida: n, erro: '' };
}
/** Joga até o fim com o mesmo motor; troca lesionados automaticamente. */
export function simularAteOFim(p: Partida): Partida {
  let n = p;
  for (let i = 0; i < 60 && n.fase !== 'FIM'; i++) {
    if (n.aguarda) {
      const t = n.times[n.ladoUsuario];
      const sai = t.campo.find((j) => j.id === n.aguarda)!;
      const entra = melhorReserva(t, sai) ?? t.banco[0];
      const r = entra ? substituir(n, sai.id, entra.id) : { partida: n, erro: 'x' };
      n = r.erro ? seguirComUmAMenos(n) : r.partida;
    } else if (n.fase === 'INT') n = iniciar2T(n);
    else n = avancar(n, 2000);
  }
  return n;
}
