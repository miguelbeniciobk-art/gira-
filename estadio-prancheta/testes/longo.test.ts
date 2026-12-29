import { describe, expect, it } from 'vitest';
import { aplicar } from '../src/engine/core/aplicar';
import { ETAPAS } from '../src/engine/progression/rodada';
import { congelar, Jogo } from './auxiliar';

describe('Integração', () => {
  it('a rodada segue a ordem exigida', () => {
    expect(ETAPAS.map((x) => x[0])).toEqual(['Partida do usuário', 'Simulação nacional', 'Simulação internacional', 'Classificações', 'Lesões', 'Treinamento', 'Finanças', 'Fiscalização financeira', 'Obras', 'Parcelas', 'Mercado da IA', 'Promessas', 'Diretoria', 'Mensagens']);
  });
  it('aplicar nunca altera o estado recebido', () => {
    const g = new Jogo(4), passo = (c: Parameters<typeof aplicar>[1]) => { congelar(g.e); g.f(c); };
    passo({ tipo: 'escalarAuto' }); passo({ tipo: 'iniciarPartida' }); passo({ tipo: 'avancarPartida', ticks: 50 }); passo({ tipo: 'gritar', grito: 'incentivar' });
    passo({ tipo: 'simularAteFim' }); passo({ tipo: 'fecharRodada' }); passo({ tipo: 'definirFormacao', formacao: '3-5-2' }); passo({ tipo: 'responderColetiva', indice: 0 });
    expect(g.e.rodada).toBe(2);
  });
  it('mesma seed e mesmos comandos produzem o mesmo universo', () => {
    const a = new Jogo(8, 5, false).ate(5).e, b = new Jogo(8, 5, false).ate(5).e, c = new Jogo(9, 5, false).ate(3).e;
    expect(JSON.stringify(a)).toBe(JSON.stringify(b)); expect(c.identidades[0]).not.toEqual(a.identidades[0]);
  });
  it('fecha a rodada em menos de 500 ms', () => {
    const g = new Jogo(12); const t: number[] = [];
    for (let i = 0; i < 12; i++) { g.f({ tipo: 'escalarAuto' }).f({ tipo: 'iniciarPartida' }); g.e = { ...g.e, partida: { ...g.e.partida!, fase: 'fim' } }; const x = performance.now(); g.f({ tipo: 'fecharRodada' }); t.push(performance.now() - x); }
    t.sort((x, y) => x - y); expect(t[6]!).toBeLessThan(500);
  });
});
