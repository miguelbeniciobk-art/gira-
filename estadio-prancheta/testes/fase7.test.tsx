import { readFileSync } from 'node:fs';
import { renderToString } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { novoJogo } from '../src/engine/core/aplicar';
import { App } from '../src/ui/App';
import { abrirEstado, avancarQuieto, despachar, lerLoja, navegar, sairAoMenu, verClube, verJogador, type Tela } from '../src/ui/hooks/loja';

const TELAS: Tela[] = ['painel', 'elenco', 'prancheta', 'partida', 'estadio', 'instalacoes', 'comissao', 'financas', 'mercado', 'bastidores', 'ligas', 'mensagens', 'relatorios', 'salvamentos'];
const html = (): string => renderToString(<App />);
const semLixo = (s: string): void => { expect(s).not.toMatch(/NaN|undefined|\[object Object\]|Infinity/); };
beforeAll(() => { Object.assign(globalThis, { window: { scrollTo: () => undefined } }); });

describe('Fase 7 — interface', () => {
  it('o menu principal oferece novo jogo, carregar e configurações', () => {
    const s = html();
    for (const t of ['Novo jogo', 'Carregar', 'Configurações']) expect(s).toContain(t);
  });
  it('as 14 telas são desenhadas no início, com a partida em andamento e após fechar a rodada', () => {
    abrirEstado(novoJogo({ seed: 9, clube: 70, treinador: 'Teste' }));
    const todas = (): void => { for (const t of TELAS) { navegar(t); const s = html(); semLixo(s); expect(s.length).toBeGreaterThan(2000); } };
    todas();
    expect(despachar({ tipo: 'iniciarPartida' })).toBe(true);
    avancarQuieto(600, true);
    expect(lerLoja().estado!.partida!.tick).toBeGreaterThan(300);
    todas();
    expect(despachar({ tipo: 'escalarAuto' })).toBe(false); // bloqueado durante a partida
    expect(lerLoja().toasts.at(-1)!.tipo).toBe('erro');
    expect(despachar({ tipo: 'simularAteFim' })).toBe(true);
    todas();
    expect(despachar({ tipo: 'fecharRodada' })).toBe(true);
    expect(lerLoja().estado!.rodada).toBe(2);
    todas();
  });
  it('fichas de atleta e de clube abrem, inclusive de estrangeiros', () => {
    const e = lerLoja().estado!;
    verJogador(e.elencos[e.usuario.clube]![0]!); semLixo(html());
    verJogador(null); verClube(605); const s = html(); semLixo(s); expect(s).toContain(e.identidades[605]!.nome.replace(/&/g, '&amp;'));
    sairAoMenu(); expect(html()).toContain('Novo jogo');
  });
  it('cores de texto cumprem contraste AA (4,5:1) nas superfícies do app', () => {
    const css = readFileSync(new URL('../src/ui/styles/app.css', import.meta.url), 'utf8');
    const cor = (n: string): string => new RegExp(`--color-${n}: (#[0-9a-f]{6})`).exec(css)![1]!;
    const lum = (h: string): number => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as [number, number, number]; return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const razao = (a: string, b: string): number => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number]; return (x + 0.05) / (y + 0.05); };
    for (const t of ['giz', 'nevoa', 'cal', 'relva', 'perigo', 'ceu']) for (const f of ['noite', 'painel', 'alto']) expect(razao(cor(t), cor(f)), `${t} em ${f}`).toBeGreaterThanOrEqual(4.5);
    expect(razao('#1a1606', cor('cal'))).toBeGreaterThanOrEqual(4.5);
  });
  it('a interface não usa diálogos nativos nem altera o estado fora de `aplicar`', () => {
    const arquivos = import.meta.glob('../src/ui/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    expect(Object.keys(arquivos).length).toBeGreaterThan(18);
    for (const [n, s] of Object.entries(arquivos)) { expect(s, n).not.toMatch(/\b(?:window\.)?(?:alert|confirm|prompt)\(/); expect(s, n).not.toMatch(/\b(?:estado|e)\.(?:rodada|fase|temporada|partida)\s*=[^=]/); }
  });
});
