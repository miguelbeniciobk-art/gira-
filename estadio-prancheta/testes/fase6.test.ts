import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { hashTexto } from '../src/engine/core/rng';
import { criarArmazem, exportarTexto } from '../src/persistencia/armazem';
import { abrir, embalar, migrar, VERSAO_SCHEMA, type Envelope } from '../src/persistencia/schema';
import { Jogo } from './auxiliar';

const g = new Jogo().ate(3), e = g.e;
const reenvelopar = (env: Envelope): Envelope => ({ ...env, hash: hashTexto(JSON.stringify(env.estado)) });

describe('Schema', () => {
  it('exporta e importa sem perda', () => { expect(abrir(exportarTexto(e, 1))).toEqual(e); });
  it('rejeita lixo, adulteração, versão futura e estado inconsistente', () => {
    expect(() => abrir('{')).toThrow(/JSON/);
    expect(() => abrir('{"a":1}')).toThrow(/não é um save/);
    const env = embalar(e, 1);
    expect(() => abrir({ ...env, estado: { ...e, rodada: 30 } })).toThrow(/corrompido/);
    expect(() => abrir({ ...env, schema: 99 })).toThrow(/mais nova/);
    expect(() => abrir(reenvelopar({ ...env, estado: { ...e, ligas: e.ligas.slice(1) } }))).toThrow(/verificação/);
    expect(() => embalar({ ...e, forca: e.forca.map(() => NaN) }, 1)).toThrow(/inconsistente/);
  });
  it('migra em cadeia', () => {
    const m = { 1: (x: Record<string, unknown>) => ({ ...x, a: 1 }), 2: (x: Record<string, unknown>) => ({ ...x, b: (x.a as number) + 1 }), 3: (x: Record<string, unknown>) => ({ ...x, c: (x.b as number) + 1 }) };
    expect(migrar({}, 1, 4, m)).toEqual({ a: 1, b: 2, c: 3 });
    expect(() => migrar({}, 1, 5, m)).toThrow(/Falta a migração/);
    const { noticias: _n, artilharia: _a, ...v1 } = e;
    const antigo = reenvelopar({ ...embalar(e, 1), schema: 1, estado: v1 as typeof e });
    const novo = abrir(antigo); expect(novo.noticias).toEqual([]); expect(novo.artilharia).toEqual([]); expect(VERSAO_SCHEMA).toBe(2);
  });
});

describe('Armazém', () => {
  it('salva em slots, lista, recarrega e apaga', async () => {
    const a = criarArmazem(new IDBFactory(), () => 5, () => { throw new Error('não deveria falhar'); });
    await a.salvar('slot1', e); await a.salvar('auto', e);
    const l = await a.listar(); expect(l).toHaveLength(6); expect(l.filter((x) => x.resumo)).toHaveLength(2);
    expect((await a.carregar('slot1')).estado).toEqual(e);
    await a.apagar('slot1'); await expect(a.carregar('slot1')).rejects.toThrow();
  });
  it('estado inválido não sobrescreve o save atual', async () => {
    const a = criarArmazem(new IDBFactory(), () => 5, () => undefined);
    await a.salvar('slot2', e);
    await expect(a.salvar('slot2', { ...e, ligas: [] })).rejects.toThrow();
    expect((await a.carregar('slot2')).estado).toEqual(e);
  });
  it('save corrompido é recuperado da cópia anterior', async () => {
    const f = new IDBFactory(), a = criarArmazem(f, () => 5, () => undefined), depois = new Jogo().ate(4).e;
    await a.salvar('auto', e); await a.salvar('auto', depois);
    await new Promise<void>((ok) => { const r = f.open('estadio-prancheta', 1); r.onsuccess = () => { const t = r.result.transaction('saves', 'readwrite'); t.objectStore('saves').put({ formato: 'estadio-prancheta', quebrado: true }, 'auto'); t.oncomplete = () => { r.result.close(); ok(); }; }; });
    const c = await a.carregar('auto'); expect(c.recuperado).toBe(true); expect(c.estado.rodada).toBe(3);
  });
  it('sem IndexedDB o jogo continua, avisa e mantém em memória', async () => {
    const avisos: string[] = [], a = criarArmazem(undefined, () => 5, (m) => avisos.push(m));
    await a.salvar('auto', e); await a.salvar('auto', e);
    expect(avisos).toHaveLength(1); expect(a.persistente()).toBe(false);
    expect((await a.carregar('auto')).estado).toEqual(e); expect((await a.listar())[0]!.resumo?.rodada).toBe(3);
  });
  it('retoma uma partida em andamento com continuação idêntica', async () => {
    const j = new Jogo(77); j.f({ tipo: 'escalarAuto' }).f({ tipo: 'iniciarPartida' }).f({ tipo: 'avancarPartida', ticks: 1500 });
    const k = new Jogo(77); k.e = abrir(exportarTexto(j.e, 1)); expect(k.e.fase).toBe('partida');
    j.f({ tipo: 'simularAteFim' }).f({ tipo: 'fecharRodada' }); k.f({ tipo: 'simularAteFim' }).f({ tipo: 'fecharRodada' });
    expect(k.e).toEqual(j.e);
  });
});
