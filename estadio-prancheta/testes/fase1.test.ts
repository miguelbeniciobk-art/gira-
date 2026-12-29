import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { criarRng, hash, mulberry32 } from '../src/engine/core/rng';
import { calcularOvr, familiaridade, rendimento } from '../src/engine/players/atributos';
import { buscarJogador, elencoDe, gerarExterno } from '../src/engine/players/externos';
import { criarMundo, gerarIdentidades } from '../src/engine/world/gerador';
import { verificarEstado, verificarNomes } from '../src/engine/world/integridade';
import { PAISES } from '../src/engine/world/paises';
import { clubeProibido, jogadorProibido } from '../src/engine/world/proibidos';
import { gerarNomePessoa } from '../src/engine/world/nomes';

const e = criarMundo({ seed: 42, clube: 5, treinador: 'Teste' });

describe('RNG', () => {
  it('mulberry32 segue a sequência de referência', () => {
    const r = mulberry32(1);
    expect([r(), r(), r()].map((x) => x.toFixed(10))).toEqual(['0.6270739406', '0.0027357212', '0.5274470400']);
  });
  it('fluxos dependem de todos os componentes da chave', () => {
    const base = hash(1, 2, 3, 'a', 4);
    expect(new Set([base, hash(2, 2, 3, 'a', 4), hash(1, 3, 3, 'a', 4), hash(1, 2, 4, 'a', 4), hash(1, 2, 3, 'b', 4), hash(1, 2, 3, 'a', 5)]).size).toBe(6);
    expect(hash(1, 2, 3, 'a', 4)).toBe(base);
  });
  it('distribuições têm as médias esperadas', () => {
    const r = criarRng(9);
    let p = 0, g = 0;
    for (let i = 0; i < 20000; i++) { p += r.poisson(1.4); g += r.gauss(5, 2); }
    expect(p / 20000).toBeCloseTo(1.4, 1);
    expect(g / 20000).toBeCloseTo(5, 1);
  });
});

describe('Mundo', () => {
  it('tem 36 países (10 + 26), 108 ligas e 2.160 clubes', () => {
    expect(PAISES.filter((p) => p.continente === 'America do Sul')).toHaveLength(10);
    expect(PAISES.filter((p) => p.continente === 'Europa')).toHaveLength(26);
    expect(e.ligas).toHaveLength(108);
    expect(e.identidades).toHaveLength(2160);
    expect(verificarEstado(e)).toEqual([]);
  });
  it('nomes são únicos e permitidos em várias seeds', () => {
    for (const s of [1, 7, 99, 2024, 555555]) expect(verificarNomes(gerarIdentidades(s))).toEqual([]);
  });
  it('a verificação reconhece nomes reais e duplicados', () => {
    expect(clubeProibido('Esporte Clube Santos', 'Santos')).toBe(true);
    expect(clubeProibido('São Paulo', 'x')).toBe(true);
    expect(jogadorProibido('Lionel', 'Messi')).toBe(true);
    const [a] = e.identidades;
    expect(verificarNomes([a!, a!]).length).toBeGreaterThan(0);
  });
  it('é determinístico e serializável', () => {
    const b = criarMundo({ seed: 42, clube: 5, treinador: 'Teste' });
    expect(b).toEqual(e);
    expect(JSON.parse(JSON.stringify(e))).toEqual(e);
  });
  it('não gera nomes de atletas proibidos', () => {
    const r = criarRng(3);
    for (let i = 0; i < 20000; i++) { const n = gerarNomePessoa(r, r.pick(PAISES).cultura); expect(jogadorProibido(n.nome, n.sobrenome)).toBe(false); }
  });
  it('perfis e culturas são variados', () => {
    expect(new Set(e.identidades.map((c) => c.perfil)).size).toBe(6);
    expect(new Set(e.identidades.map((c) => `${c.cor1}${c.cor2}${c.escudo.forma}${c.escudo.padrao}${c.escudo.simbolo}`)).size).toBeGreaterThan(2100);
  });
});

describe('Jogadores', () => {
  it('só o país do usuário é persistente', () => {
    const n = Object.keys(e.jogadores).length;
    expect(n).toBe(60 * 29);
    expect(Object.values(e.jogadores).every((j) => Math.floor(j.clube / 60) === e.pais)).toBe(true);
  });
  it('overall corresponde aos atributos e fora de posição há penalidade', () => {
    for (const j of Object.values(e.jogadores)) {
      expect(j.ovr).toBe(calcularOvr(j.atr, j.pos));
      expect(j.pot).toBeGreaterThanOrEqual(Math.floor(j.ovr));
      expect(j.valor).toBeGreaterThan(0);
    }
    const ata = Object.values(e.jogadores).find((j) => j.pos === 'ATA')!;
    expect(rendimento(ata, 'ATA')).toBeGreaterThan(rendimento(ata, 'ZAG'));
    expect(familiaridade('ATA', [], 'GOL')).toBeLessThan(0.5);
  });
  it('estrangeiros sob demanda são estáveis e mantêm identidade entre temporadas', () => {
    const clube = 900;
    expect(elencoDe(e, clube)).toEqual(elencoDe(e, clube));
    const j = elencoDe(e, clube)[3]!;
    expect(buscarJogador(e, j.id)).toEqual(j);
    let ant = gerarExterno(1, clube, 3, 2027, 70);
    for (let t = 2028; t < 2060; t++) {
      const a = gerarExterno(1, clube, 3, t, 70);
      if (a.id === ant.id) { expect(a.nome + a.sobrenome + a.pe + a.altura).toBe(ant.nome + ant.sobrenome + ant.pe + ant.altura); expect(a.idade).toBe(ant.idade + 1); }
      else expect(ant.idade).toBeGreaterThan(24);
      ant = a;
    }
  });
});

describe('Pureza do motor', () => {
  it('não usa APIs proibidas', () => {
    const arquivos: string[] = [];
    const varrer = (d: string): void => readdirSync(d).forEach((f) => { const p = join(d, f); if (statSync(p).isDirectory()) varrer(p); else arquivos.push(p); });
    varrer('src/engine');
    for (const f of arquivos) {
      const s = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
      expect(s, f).not.toMatch(/Math\.random|Date\.now|new Date|\bdocument\.|\bwindow\.|from ['"]react|\/ui\/|\/persistencia\/|^let /m);
    }
  });
});
