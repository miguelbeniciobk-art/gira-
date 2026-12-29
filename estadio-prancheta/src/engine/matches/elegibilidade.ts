import type { Estado, Jogador } from '../core/tipos';

/**
 * Única porta de entrada para saber se um atleta pode atuar. É usada na escalação, no banco,
 * nas substituições e na IA, o que garante o respeito ao veto de empréstimo em toda parte.
 * Retorna null quando pode jogar, ou o motivo do bloqueio.
 */
export function impedimento(j: Jogador, clube: number, adversario: number | null): string | null {
  if (j.clube !== clube) return 'não pertence ao elenco';
  if (j.base) return 'ainda está na base — promova-o antes';
  if (j.lesao) return `lesionado (${j.lesao.nome}, ${j.lesao.rodadas} rod.)`;
  if (j.suspensao > 0) return `suspenso por ${j.suspensao} jogo(s)`;
  if (adversario !== null && j.emprestimo?.veto && j.emprestimo.dono === adversario) return 'vetado: o empréstimo proíbe enfrentar o clube proprietário';
  return null;
}
export const disponiveis = (e: Estado, clube: number, adversario: number | null): Jogador[] =>
  (e.elencos[clube] ?? []).map((id) => e.jogadores[id]!).filter((j) => impedimento(j, clube, adversario) === null);
export const elencoPrincipal = (e: Estado, clube: number): Jogador[] => (e.elencos[clube] ?? []).map((id) => e.jogadores[id]!).filter((j) => !j.base);
