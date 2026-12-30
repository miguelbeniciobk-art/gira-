import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { confrontos } from '../src/engine/calendario';
import { gerarClubes } from '../src/engine/mundo';
import { nomePermitido } from '../src/engine/nomes';
import { PAISES, tierDe } from '../src/engine/paises';
import { overall } from '../src/engine/jogador';
import { novo } from './apoio';

describe('universo', () => {
  it('tem 36 países, 108 ligas e 2.160 clubes únicos e fictícios, em várias seeds', () => {
    expect(PAISES.filter((p) => p.cont === 'AMS')).toHaveLength(10);
    expect(PAISES.filter((p) => p.cont === 'EUR')).toHaveLength(26);
    for (const seed of [1, 2026, 4294967295]) {
      const { clubes, ligas } = gerarClubes(seed);
      const nomes = Object.values(clubes).map((c) => c.nome);
      expect(Object.keys(ligas)).toHaveLength(108);
      expect(Object.values(ligas).every((l) => l.length === 20)).toBe(true);
      expect(new Set(nomes).size).toBe(2160);
      expect(nomes.filter((n) => !nomePermitido(n))).toEqual([]);
      expect(new Set(Object.values(clubes).map((c) => tierDe(c.rep))).size).toBe(5);
    }
  });
  it('a lista de nomes proibidos funciona', () => {
    for (const n of ['Santos FC', 'Real Madrid', 'FC Porto', 'Grêmio', 'SV Werder Bremen']) expect(nomePermitido(n)).toBe(false);
  });
  it('é determinístico e muda com a seed', () => {
    expect(JSON.stringify(novo(5))).toBe(JSON.stringify(novo(5)));
    expect(JSON.stringify(novo(5))).not.toBe(JSON.stringify(novo(6)));
  });
  it('respeita as escalas 1–20 e 1–99', () => {
    const s = novo();
    for (const j of Object.values(s.jogadores)) {
      for (const v of Object.values(j.at)) expect(v >= 1 && v <= 20 && Number.isInteger(v)).toBe(true);
      expect(j.potencial).toBeGreaterThanOrEqual(overall(j));
    }
    for (const c of Object.values(s.clubes)) {
      expect(c.estadio.assentos).toBeLessThanOrEqual(c.estadio.capacidade);
      expect(Object.keys(c.staff)).toHaveLength(8);
      expect(Object.keys(c.inst)).toHaveLength(7);
    }
  });
});

describe('calendário', () => {
  it('38 rodadas: cada par joga uma vez em casa e uma fora', () => {
    const ordem = Array.from({ length: 20 }, (_, i) => `c${i}`);
    const pares = new Set<string>();
    const casa: Record<string, number> = {};
    for (let r = 1; r <= 38; r++) {
      const jogos = confrontos(ordem, r);
      expect(new Set(jogos.flat()).size).toBe(20);
      for (const [a, b] of jogos) { pares.add(`${a}-${b}`); casa[a] = (casa[a] ?? 0) + 1; }
    }
    expect(pares.size).toBe(380);
    expect(Object.values(casa).every((n) => n === 19)).toBe(true);
  });
});

describe('arquitetura', () => {
  const arquivos = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? arquivos(join(d, e.name)) : [join(d, e.name)]));
  const semComentarios = (f: string) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  it('o motor não toca em React, DOM, relógio, Math.random, Map ou Set no estado', () => {
    for (const f of arquivos('src/engine')) {
      expect(semComentarios(f), f).not.toMatch(/from 'react|window\.|document\.|indexedDB|localStorage|Math\.random|Date\.now|new Date|new Map/);
    }
  });
  it('não há alert, confirm ou prompt', () => {
    for (const f of arquivos('src')) expect(semComentarios(f), f).not.toMatch(/(^|[^\w.])(window\.)?(alert|confirm|prompt)\(/m);
  });
});
