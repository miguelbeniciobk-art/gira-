import { describe, expect, it } from 'vitest';
import { aplicar } from '../src/engine/comandos';
import { avancarObras } from '../src/engine/clube';
import { aplicarEfeitos, cobrarPromessas, avancarPromessa } from '../src/engine/bastidores';
import { fiscalizarFpf, publicoEsperado } from '../src/engine/financas';
import { vagas } from '../src/engine/temporada';
import { fazer, novo, rodada } from './apoio';

const EU = 'BRA-008';
describe('estádio e finanças', () => {
  it('só a primeira obra da fila avança, e a expansão reduz a capacidade', () => {
    let s = novo();
    s.clubes[EU].fin.saldo = 1e9;
    s.clubes[EU].estadio.posse = 'proprio';
    const cap = s.clubes[EU].estadio.capacidade;
    const cheio = publicoEsperado({ ...s.clubes[EU], rep: 97 }, null);
    s = fazer(s, { t: 'obra', tipo: 'expansao', delta: 2000 });
    s = fazer(s, { t: 'obra', tipo: 'inst:ct', delta: 0 });
    expect(publicoEsperado({ ...s.clubes[EU], rep: 97 }, null)).toBeLessThan(cheio);
    const [a, b] = s.clubes[EU].estadio.obras;
    const esperaB = b.restam;
    for (let i = a.restam; i > 0; i--) avancarObras(s);
    expect(s.clubes[EU].estadio.capacidade).toBe(cap + 2000);
    expect(s.clubes[EU].estadio.obras[0].restam).toBe(esperaB);
  });
  it('estádio alugado não amplia', () => {
    const s = novo();
    Object.assign(s.clubes[EU].estadio, { posse: 'alugado' });
    s.clubes[EU].fin.saldo = 1e9;
    const r = aplicar(s, { t: 'obra', tipo: 'expansao', delta: 1000 });
    expect(r.avisos[0].tipo).toBe('erro');
    expect(r.estado).toBe(s);
  });
  it('FPF multa e embarga na terceira infração; some quando regulariza', () => {
    const s = novo();
    const ids = s.clubes[EU].elenco;
    const originais = ids.map((id) => s.jogadores[id].salario);
    ids.forEach((id) => { s.jogadores[id].salario *= 4; });
    for (let i = 0; i < 3; i++) fiscalizarFpf(s);
    expect(s.caixa.multas).toBeLessThan(0);
    expect(s.clubes[EU].fin.embargo).toBe(true);
    ids.forEach((id, i) => { s.jogadores[id].salario = originais[i]; });
    fiscalizarFpf(s);
    expect(s.clubes[EU].fin.embargo).toBe(false);
  });
});
describe('promessas e diretoria', () => {
  it('cobra sozinha no prazo: pune a quebrada e premia a cumprida', () => {
    const s = novo();
    aplicarEfeitos(s, { promessa: { tipo: 'vitorias', alvo: 2, rodadas: 3, para: 'diretoria' } }, '');
    aplicarEfeitos(s, { promessa: { tipo: 'obra', alvo: 1, rodadas: 3, para: 'diretoria' } }, '');
    const c = s.clubes[EU].dir;
    const antes = c.confianca;
    avancarPromessa(s, 'obra');
    expect(c.confianca).toBeGreaterThan(antes);
    const meio = c.confianca;
    cobrarPromessas(s);
    expect(s.promessas[0].status).toBe('ativa');
    s.rodada = 4;
    cobrarPromessas(s);
    expect(s.promessas.map((p) => p.status)).toEqual(['quebrada', 'cumprida']);
    expect(c.confianca).toBeLessThan(meio);
  });
  it('confiança no chão demite, e o técnico assume outro clube', () => {
    let s = novo();
    for (let i = 0; i < 9; i++) s = rodada(s);
    s.clubes[EU].dir.confianca = 0;
    s = fazer(fazer(fazer(s, { t: 'iniciarPartida' }), { t: 'simularPartida' }), { t: 'fecharRodada' });
    expect(s.fase).toBe('demitido');
    const [novoClube] = vagas(s);
    s = fazer(s, { t: 'assumir', clubeId: novoClube });
    expect(s.usuario).toBe(novoClube);
    s = rodada(s);
    expect(s.fase).toBe('semana');
  });
});
