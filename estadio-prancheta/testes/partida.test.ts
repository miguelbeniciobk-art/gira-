import { describe, expect, it } from 'vitest';
import { avancar, gritar, iniciar2T, MAX_TROCAS, prepararPartida, seguirComUmAMenos, simularAteOFim, substituir } from '../src/engine/partida/aovivo';
import { simularLod2, simularLod3 } from '../src/engine/partida/rapida';
import { rngDe } from '../src/engine/rng';
import type { EstadoJogo } from '../src/engine/tipos';
import { novo } from './apoio';

const abrir = (s: EstadoJogo, i = 0) => {
  s.seed = i;
  return i % 2 ? prepararPartida(s, 'BRA-008', 'BRA-009') : prepararPartida(s, 'BRA-009', 'BRA-008');
};

describe('LOD 1', () => {
  it('atinge as metas de calibração em 600 jogos equilibrados', () => {
    const s = novo();
    const N = 600;
    let gols = 0, casa = 0, empates = 0, chutes = 0, xg = 0;
    for (let i = 0; i < N; i++) {
      const p = simularAteOFim(abrir(s, i));
      gols += p.placar[0] + p.placar[1];
      if (p.placar[0] > p.placar[1]) casa++;
      if (p.placar[0] === p.placar[1]) empates++;
      for (const t of p.times) {
        chutes += t.finalizacoes;
        xg += t.xg;
        for (const j of [...t.campo, ...t.sairam]) expect(j.nota >= 1 && j.nota <= 10 && j.energia >= 0 && j.energia <= 100).toBe(true);
      }
    }
    expect(gols / N).toBeGreaterThan(2.3); expect(gols / N).toBeLessThan(3);
    expect(casa / N).toBeGreaterThan(0.4); expect(casa / N).toBeLessThan(0.5);
    expect(empates / N).toBeGreaterThan(0.2); expect(empates / N).toBeLessThan(0.3);
    expect(chutes / N / 2).toBeGreaterThan(9); expect(chutes / N / 2).toBeLessThan(15);
    expect(Math.abs(xg - gols) / gols).toBeLessThan(0.1);
  });
  it('não depende do tamanho do passo e pode ser retomada de um JSON', () => {
    const s = novo();
    const p = abrir(s, 3);
    let a = p;
    let b = p;
    for (let i = 0; i < 40; i++) a = avancar(a, 5);
    for (let i = 0; i < 4; i++) b = avancar(JSON.parse(JSON.stringify(b)), 50);
    if (!a.aguarda) expect(a).toEqual(b);
    expect(simularAteOFim(JSON.parse(JSON.stringify(a)))).toEqual(simularAteOFim(a));
  });
  it('limita trocas a 5 em 3 paradas, e o intervalo não conta', () => {
    let p = avancar(abrir(novo(), 1), 50);
    p = seguirComUmAMenos(p);
    const lado = p.ladoUsuario;
    const trocar = () => {
      const t = p.times[lado];
      const r = substituir(p, t.campo.find((j) => j.fora === '' && j.ax > 0.1 && !j.id.includes('vazio') && j.minutos > 0)!.id, t.banco.at(-1)!.id);
      p = r.partida;
      return r.erro;
    };
    for (let i = 0; i < 3; i++) { expect(trocar()).toBe(''); p = seguirComUmAMenos(avancar(p, 10)); }
    expect(trocar()).toMatch(/paradas/);
    while (p.fase === '1T') p = seguirComUmAMenos(avancar(p, 100));
    expect(p.fase).toBe('INT');
    expect(trocar()).toBe('');
    expect(trocar()).toBe('');
    expect(p.times[lado].trocas).toBe(MAX_TROCAS);
    p = iniciar2T(p);
    expect(trocar()).toMatch(/substituições já foram/);
    const saiu = p.times[lado].sairam[0].id;
    expect(p.times[lado].banco.some((j) => j.id === saiu)).toBe(false);
  });
  it('grito tem intervalo mínimo', () => {
    const p = avancar(abrir(novo(), 1), 30);
    const r = gritar(p, 'incentivar');
    expect(r.erro).toBe('');
    expect(gritar(r.partida, 'cobrar').erro).not.toBe('');
  });
});

it('os três níveis de detalhe marcam gols em ritmo parecido', () => {
  const s = novo();
  const media = [2, 3].map((lod) => {
    let g = 0;
    for (let i = 0; i < 2000; i++) {
      for (const j of Object.values(s.jogadores)) if (j.clubeId === 'BRA-008' || j.clubeId === 'BRA-009') Object.assign(j, { condicao: 100, lesao: 0, suspensao: 0 });
      const [a, b] = lod === 2 ? simularLod2(s, rngDe(i), 'BRA-008', 'BRA-009') : simularLod3(rngDe(i), s.clubes['BRA-008'], s.clubes['BRA-009']);
      g += a + b;
    }
    return g / 2000;
  });
  for (const m of media) { expect(m).toBeGreaterThan(2.3); expect(m).toBeLessThan(3); }
  expect(Math.abs(media[0] - media[1])).toBeLessThan(0.4);
});
