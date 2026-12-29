/** Simulação longa para calibrar a economia: npx tsx testes/decadas.ts [temporadas] [seed] */
import { aplicar, novoJogo } from '../src/engine/core/aplicar';
import { statusFinanceiro } from '../src/engine/economy/financas';
import { principais } from '../src/engine/transfers/base';
import { verificarEstado } from '../src/engine/world/integridade';
import type { Comando, Estado } from '../src/engine/core/tipos';
const T = Number(process.argv[2] ?? 5), seed = Number(process.argv[3] ?? 7);
let e: Estado = novoJogo({ seed, clube: 5, treinador: 'Auto' });
const f = (c: Comando) => { const r = aplicar(e, c); const er = r.avisos.find((a) => a.tipo === 'erro'); if (er) console.log('ERRO', e.temporada, e.rodada, c.tipo, er.texto); e = r.estado; };
const m = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
let max = 0;
for (let t = 0; t < T; t++) {
  let demissoes = 0, tot = 0;
  for (let r = 0; r < 38; r++) {
    f({ tipo: 'escalarAuto' }); f({ tipo: 'iniciarPartida' }); if (process.env.RAPIDO) e = { ...e, partida: { ...e.partida!, fase: 'fim' } }; else f({ tipo: 'simularAteFim' });
    const i = performance.now(); f({ tipo: 'fecharRodada' }); const d = performance.now() - i; max = Math.max(max, d); tot += d;
    if (e.fase === 'demitido') { demissoes++; f({ tipo: 'assumirClube', clube: e.usuario.ofertas[0]! }); }
  }
  const C = Object.values(e.clubes), J = C.flatMap((c) => principais(e, c.id)), st: Record<string, number> = {};
  C.forEach((c) => { const s = statusFinanceiro(c.fin); st[s] = (st[s] ?? 0) + 1; });
  const div = [0, 1, 2].map((d) => m(e.ligas[e.pais * 3 + d]!.map((c) => m(principais(e, c).map((j) => j.ovr).sort((a, b) => b - a).slice(0, 16)))).toFixed(1));
  const neg = e.noticias.filter((n) => n.t === e.temporada && n.texto.includes('por R$')).length;
  console.log(e.temporada, 'ovrDiv', div.join('/'), 'idade', m(J.map((j) => j.idade)).toFixed(1), 'elenco', m(C.map((c) => principais(e, c.id).length)).toFixed(1), 'min', Math.min(...C.map((c) => principais(e, c.id).length)), 'livres', e.livres.length, 'persist', Object.keys(e.jogadores).length, JSON.stringify(st), 'bloq', C.filter((c) => c.fin.bloqueado).length, 'negócios', neg, 'max80+', J.filter((j) => j.ovr >= 80).length, 'demit', demissoes, 'ms', (tot / 38).toFixed(0), 'max', max.toFixed(0), 'MB', (JSON.stringify(e).length / 1e6).toFixed(1));
  f({ tipo: 'virarTemporada' });
  const x = verificarEstado(e); if (x.length) { console.log('INTEGRIDADE', x.slice(0, 5)); process.exit(1); }
}
