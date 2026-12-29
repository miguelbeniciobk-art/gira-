import { criarMundo } from '../src/engine/world/gerador';
import { escalar, funcoes } from '../src/engine/tactics/escalacao';
import { disponiveis } from '../src/engine/matches/elegibilidade';
import { prepararPartida } from '../src/engine/matches/preparar';
import { jogarAteFim, notaDe, posseDe } from '../src/engine/matches/lod1';
import { simularLod2 } from '../src/engine/matches/lod2';
import type { Tatica } from '../src/engine/core/tipos';
export function rodar(n: number, mudar?: (t: Tatica) => void, mudarAdv?: (t: Tatica) => void, par?: [number, number]) {
  const s: Record<string, number> = {}; const add = (k: string, v: number) => { s[k] = (s[k] ?? 0) + v / n; };
  let i0 = performance.now();
  for (let k = 0; k < n; k++) {
    const e = criarMundoCache(k % 4);
    const casa = par ? par[0] : (k * 7) % 20, fora = par ? par[1] : (casa + 1 + (k * 3) % 18) % 20;
    e.usuario.clube = casa; e.rodada = 1 + (k % 38); e.seed = k;
    const c = e.clubes[casa]!;
    mudar?.(c.tatica); mudarAdv?.(e.clubes[fora]!.tatica);
    const x = escalar(c.tatica, disponiveis(e, casa, fora)); c.tatica.titulares = x.titulares; c.tatica.banco = x.banco;
    Object.assign(c.tatica, funcoes(x.titulares.map((i) => e.jogadores[i!]!)));
    const p = prepararPartida(e, casa, fora, 20000); jogarAteFim(p);
    const r = simularLod2(e, casa, fora);
    add('gols', p.placar[0] + p.placar[1]); add('gc', p.placar[0]); add('gf', p.placar[1]); add('lod2gols', r.gc + r.gf);
    add('V', +(p.placar[0] > p.placar[1])); add('E', +(p.placar[0] === p.placar[1])); add('D', +(p.placar[0] < p.placar[1])); add('zero', +(p.placar[0] + p.placar[1] === 0));
    for (const q of ['fin', 'gol', 'xg', 'passes', 'des', 'faltas', 'ca', 'cv', 'esc', 'imp'] as const) add(q, p.est[0][q] + p.est[1][q]);
    add('pctPasse', (p.est[0].certos + p.est[1].certos) / (p.est[0].passes + p.est[1].passes)); add('posseCasa', posseDe(p)[0]);
    add('energia', p.campo.reduce((a, b) => a + b.energia, 0) / 22); add('les', [...p.campo, ...p.sairam].filter((a) => a.lesao).length); add('subs', p.times[0].subs + p.times[1].subs);
    add('nota', p.campo.reduce((a, b) => a + notaDe(p, b), 0) / 22); add('acr', p.acrescimo); add('bolaRolando', (p.posseTicks[0] + p.posseTicks[1]) / 120); add('pen', p.eventos.filter((v) => v.tipo === 'penalti').length);
  }
  s.msPorJogo = (performance.now() - i0) / n;
  return Object.fromEntries(Object.entries(s).map(([k, v]) => [k, +v.toFixed(2)]));
}
const cache = new Map<number, ReturnType<typeof criarMundo>>();
function criarMundoCache(k: number) { if (!cache.has(k)) cache.set(k, criarMundo({ seed: 100 + k, clube: 5, treinador: 'T' })); return structuredClone(cache.get(k)!); }
if (process.argv[1]?.includes('calibrar')) console.log(rodar(Number(process.argv[2] ?? 60)));
