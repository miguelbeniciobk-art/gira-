/** LOD 2 — partidas nacionais: elenco real, escalação, tática, moral, fadiga, mando e gramado. */
import { fluxo } from '../core/rng';
import { A, type AtuacaoJogador, type Clube, type EstTime, type Estado, type Jogador, type Posicao, type ResultadoPartida } from '../core/tipos';
import { limitar, media } from '../core/util';
import { familiaridade } from '../players/atributos';
import { nivelCargo } from '../clubs/comissao';
import { aptidao, escalar } from '../tactics/escalacao';
import { modTatico, type Setores } from '../tactics/efeitos';
import { disponiveis } from './elegibilidade';
import { sortearLesao } from './comum';

const P_ATQ: Record<Posicao, number> = { GOL: 0, LD: 0.25, LE: 0.25, ZAG: 0.05, VOL: 0.25, MC: 0.5, MD: 0.7, ME: 0.7, MEI: 1, PD: 1, PE: 1, ATA: 1.25 };
const P_MEI: Record<Posicao, number> = { GOL: 0, LD: 0.4, LE: 0.4, ZAG: 0.2, VOL: 1, MC: 1.2, MD: 0.8, ME: 0.8, MEI: 1, PD: 0.4, PE: 0.4, ATA: 0.2 };
const P_DEF: Record<Posicao, number> = { GOL: 1.7, LD: 0.8, LE: 0.8, ZAG: 1.3, VOL: 0.8, MC: 0.4, MD: 0.3, ME: 0.3, MEI: 0.1, PD: 0.1, PE: 0.1, ATA: 0.05 };
const P_GOL: Record<Posicao, number> = { GOL: 0, LD: 0.25, LE: 0.25, ZAG: 0.5, VOL: 0.45, MC: 0.9, MD: 1.3, ME: 1.3, MEI: 1.9, PD: 2.4, PE: 2.4, ATA: 4.2 };

export interface TimeEmCampo { clube: Clube; jogadores: { j: Jogador; pos: Posicao }[]; reservas: Jogador[]; setores: Setores }
export function montarTime(e: Estado, clube: number, adversario: number): TimeEmCampo {
  const c = e.clubes[clube]!;
  const aptos = disponiveis(e, clube, adversario);
  const esc = escalar(c.tatica, aptos);
  const jogadores = esc.titulares.flatMap((id, i) => (id ? [{ j: e.jogadores[id]!, pos: esc.posicoes[i]! }] : []));
  return { clube: c, jogadores, reservas: esc.banco.map((id) => e.jogadores[id]!), setores: setoresDe(jogadores) };
}
function setoresDe(l: { j: Jogador; pos: Posicao }[]): Setores {
  const calc = (w: Record<Posicao, number>): number => {
    let s = 0, p = 0;
    for (const { j, pos } of l) { s += aptidao(j, pos) * w[pos]; p += w[pos]; }
    // Time incompleto perde força proporcional.
    return p ? (s / p) * (0.6 + 0.4 * (l.length / 11)) : 20;
  };
  return { ataque: calc(P_ATQ), meio: calc(P_MEI), defesa: calc(P_DEF) };
}
export const MANDO = 0.13;
/** Gols esperados do mandante e do visitante. */
export function golsEsperados(a: TimeEmCampo, b: TimeEmCampo): [number, number] {
  const ta = modTatico(a.clube.tatica, a.setores, b.clube.tatica), tb = modTatico(b.clube.tatica, b.setores, a.clube.tatica);
  const lam = (x: TimeEmCampo, y: TimeEmCampo, criar: number, ceder: number, mando: number): number => {
    const dif = (x.setores.ataque - y.setores.defesa) * 0.026 + (x.setores.meio - y.setores.meio) * 0.022 + (nivelCargo(x.clube, 'analista') - nivelCargo(y.clube, 'analista')) * 0.004 + (x.clube.treinador.nivel - y.clube.treinador.nivel) * 0.006;
    return limitar(1.27 * Math.exp(dif + criar + ceder + mando) * (0.9 + a.clube.estadio.gramado / 1000), 0.15, 5.5);
  };
  return [lam(a, b, ta.criar, tb.ceder, MANDO), lam(b, a, tb.criar, ta.ceder, -MANDO)];
}

export function simularLod2(e: Estado, casa: number, fora: number): ResultadoPartida {
  const rng = fluxo(e.seed, e.temporada, e.rodada, 'lod2', casa);
  const times = [montarTime(e, casa, fora), montarTime(e, fora, casa)] as const;
  const lam = golsEsperados(times[0], times[1]);
  const placar = [rng.poisson(lam[0]), rng.poisson(lam[1])] as [number, number];
  const gols: ResultadoPartida['gols'] = [];
  const atuacoes: AtuacaoJogador[] = [];
  const est = [0, 1].map((k): EstTime => {
    const t = times[k as 0 | 1], o = times[k === 0 ? 1 : 0];
    const mod = modTatico(t.clube.tatica, t.setores, o.clube.tatica);
    const g = placar[k as 0 | 1]!;
    const posse = Math.round(limitar(50 + (t.setores.meio - o.setores.meio) * 1.1 + (t.clube.tatica.estilo === 'posse' ? 5 : 0) - (o.clube.tatica.estilo === 'posse' ? 5 : 0) + (k === 0 ? 1.5 : -1.5), 25, 75));
    const fin = Math.max(g, rng.poisson(5 + lam[k as 0 | 1] * 5.4));
    const passes = Math.round(posse * 8.4 * rng.range(0.9, 1.1));
    const faltas = rng.poisson(12 * mod.faltas);
    const mins = new Map<string, number>();
    // Substituições: até 5, sempre atletas do banco já filtrado por elegibilidade.
    const linha = t.jogadores.map(({ j, pos }) => ({ j, pos, ini: 0, fim: 90 }));
    const res = t.reservas.slice();
    const cansados = linha.filter((x) => x.pos !== 'GOL').sort((x, y) => x.j.condicao + x.j.atr[A.resistencia]! * 0.4 - (y.j.condicao + y.j.atr[A.resistencia]! * 0.4)).slice(0, rng.int(3, 5));
    for (const x of cansados) {
      const i = res.findIndex((r) => r.pos !== 'GOL' && familiaridade(r.pos, r.pos2, x.pos) >= 0.9);
      if (i < 0) continue;
      const min = rng.int(50, 85);
      x.fim = min;
      linha.push({ j: res.splice(i, 1)[0]!, pos: x.pos, ini: min, fim: 90 });
    }
    linha.forEach((x) => mins.set(x.j.id, x.fim - x.ini));
    const peso = (w: (x: (typeof linha)[number]) => number, min: number, exceto?: string): (typeof linha)[number] | undefined => {
      const c = linha.filter((x) => x.ini <= min && x.fim >= min && x.j.id !== exceto);
      let s = rng.next() * c.reduce((a, x) => a + w(x), 0);
      return c.find((x) => (s -= w(x)) <= 0) ?? c[c.length - 1];
    };
    const conta = new Map<string, { g: number; a: number }>();
    const add = (id: string, c: 'g' | 'a'): void => { const v = conta.get(id) ?? { g: 0, a: 0 }; v[c]++; conta.set(id, v); };
    for (let i = 0; i < g; i++) {
      const min = rng.int(1, 90);
      const aut = peso((x) => P_GOL[x.pos] * x.j.atr[A.finalizacao]! ** 2, min);
      if (!aut) continue;
      const ass = rng.chance(0.72) ? peso((x) => (P_ATQ[x.pos] + P_MEI[x.pos]) * (x.j.atr[A.passe]! + x.j.atr[A.visao]!) ** 2, min, aut.j.id) : undefined;
      add(aut.j.id, 'g');
      if (ass) add(ass.j.id, 'a');
      gols.push({ min, clube: t.clube.id, id: aut.j.id, assist: ass?.j.id ?? null });
    }
    let ca = 0, cv = 0;
    const medico = (t.clube.instalacoes.medico + nivelCargo(t.clube, 'medico')) / 40;
    const reducao = ((t.clube.instalacoes.medico + nivelCargo(t.clube, 'fisio')) / 40) * 0.35;
    const saldo = g - placar[k === 0 ? 1 : 0]!;
    for (const x of linha) {
      const min = mins.get(x.j.id)!;
      const f = min / 90, c = conta.get(x.j.id) ?? { g: 0, a: 0 };
      const am = rng.chance(0.155 * f * mod.faltas * (0.6 + P_DEF[x.pos] * 0.35) * (x.j.personalidade === 'temperamental' ? 1.4 : 1)) ? 1 : 0;
      const vm = rng.chance(0.0075 * f) ? 1 : 0;
      ca += am; cv += vm;
      const lesao = rng.chance(0.016 * f * (1.35 - medico * 0.7) * (1 + x.j.fadiga / 120) * (1.4 - e.clubes[casa]!.estadio.gramado / 220)) ? sortearLesao(rng, reducao) : null;
      const nota = limitar(6.3 + saldo * 0.22 + c.g * 0.95 + c.a * 0.55 - vm * 1.6 - am * 0.15 + (saldo >= 0 && placar[k === 0 ? 1 : 0] === 0 ? P_DEF[x.pos] * 0.35 : 0) + rng.gauss((aptidao(x.j, x.pos) - o.setores.meio) * 0.015, 0.45), 3, 10);
      atuacoes.push({ id: x.j.id, clube: t.clube.id, titular: x.ini === 0, min, g: c.g, a: c.a, ca: am, cv: vm, nota: Math.round(nota * 10) / 10, lesao, energia: limitar(x.j.condicao - f * (46 - x.j.atr[A.resistencia]! * 0.24) * mod.desgaste, 20, 100) });
    }
    return { posse, fin, gol: limitar(rng.poisson(fin * 0.34 * 0.7) + g, g, fin), xg: Math.round((lam[k as 0 | 1] * 0.55 + g * 0.3 + fin * 0.02) * 100) / 100, passes, certos: Math.round(passes * limitar(0.55 + media(t.jogadores.map((x) => x.j.atr[A.passe]!)) / 280, 0.6, 0.92)), des: rng.poisson(16), faltas: Math.max(faltas, ca), ca, cv, esc: rng.poisson(2 + fin * 0.25), imp: rng.poisson(1.9) };
  }) as [EstTime, EstTime];
  est[1].posse = 100 - est[0].posse;
  gols.sort((a, b) => a.min - b.min);
  return { casa, fora, gc: placar[0], gf: placar[1], atuacoes, est, gols };
}
