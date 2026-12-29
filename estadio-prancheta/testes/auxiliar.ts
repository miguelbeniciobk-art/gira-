import { aplicar, novoJogo } from '../src/engine/core/aplicar';
import type { Aviso, Comando, Estado } from '../src/engine/core/tipos';

export function congelar<T>(v: T): T {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) { Object.freeze(v); for (const k of Object.keys(v)) congelar((v as Record<string, unknown>)[k]); }
  return v;
}
/** Condutor de teste: congela cada estado para provar que `aplicar` nunca o altera. */
export class Jogo {
  avisos: Aviso[] = [];
  e: Estado;
  constructor(seed = 21, clube = 5, private readonly rapido = true) { this.e = novoJogo({ seed, clube, treinador: 'Teste' }); }
  f(c: Comando): this { const r = aplicar(this.e, c); this.e = r.estado; this.avisos = r.avisos; return this; }
  get erro(): string { return this.avisos.find((a) => a.tipo === 'erro')?.texto ?? ''; }
  /** Fecha a rodada. No modo rápido o LOD 1 é encerrado em 0 a 0, para testes que não dependem do placar. */
  rodada(): this {
    if (this.e.fase === 'demitido') this.f({ tipo: 'assumirClube', clube: this.e.usuario.ofertas[0]! });
    this.f({ tipo: 'escalarAuto' }).f({ tipo: 'iniciarPartida' });
    if (this.erro) throw new Error(this.erro);
    if (this.rapido) this.e = { ...this.e, partida: { ...this.e.partida!, fase: 'fim' } }; else this.f({ tipo: 'simularAteFim' });
    return this.f({ tipo: 'fecharRodada' });
  }
  ate(rodada: number): this { while (this.e.rodada < rodada) this.rodada(); return this; }
  temporada(): this { this.ate(39); if (this.e.fase === 'demitido') this.f({ tipo: 'assumirClube', clube: this.e.usuario.ofertas[0]! }); return this.f({ tipo: 'virarTemporada' }); }
  /** Altera o estado diretamente para montar cenários. */
  cenario(f: (e: Estado) => void): this { const x = structuredClone(this.e); f(x); this.e = x; return this; }
  get clube() { return this.e.clubes[this.e.usuario.clube]!; }
}
