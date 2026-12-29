import type { Estado } from '../core/tipos';
import { normalizar } from '../world/proibidos';
/** Nomes completos em uso, para que nenhum novato nasça homônimo de um atleta persistente. */
export function nomesUsados(e: Estado): Set<string> {
  const s = new Set<string>();
  for (const id in e.jogadores) { const j = e.jogadores[id]!; s.add(normalizar(`${j.nome} ${j.sobrenome}`)); }
  return s;
}
