import { aplicar, type Comando } from '../src/engine/comandos';
import { novoJogo } from '../src/engine/mundo';
import { RODADAS, type EstadoJogo } from '../src/engine/tipos';

export const novo = (seed = 7, clube = 'BRA-008') => novoJogo(seed, clube, 'Teste');
export function fazer(s: EstadoJogo, c: Comando): EstadoJogo {
  const r = aplicar(s, c);
  const erro = r.avisos.find((a) => a.tipo === 'erro');
  if (erro) throw new Error(`${c.t}: ${erro.texto}`);
  return r.estado;
}
export function rodada(s: EstadoJogo): EstadoJogo {
  // A demissão é testada à parte; aqui a carreira continua.
  s = structuredClone(s);
  s.clubes[s.usuario].dir.confianca = 60;
  return fazer(fazer(fazer(s, { t: 'iniciarPartida' }), { t: 'simularPartida' }), { t: 'fecharRodada' });
}
export function temporada(s: EstadoJogo): EstadoJogo {
  for (let r = s.rodada; r <= RODADAS; r++) s = rodada(s);
  return s;
}
