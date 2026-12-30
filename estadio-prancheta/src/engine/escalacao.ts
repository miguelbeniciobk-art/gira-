import { encaixe, overall } from './jogador';
import type { EstadoJogo, Formacao, Jogador, Posicao } from './tipos';

export interface Slot { pos: Posicao; x: number; y: number }
const s = (pos: Posicao, x: number, y: number): Slot => ({ pos, x, y });
/** x: 0 = própria linha de fundo, 1 = linha adversária. y: 0 = esquerda, 1 = direita. */
export const SLOTS: Record<Formacao, Slot[]> = {
  '4-3-3': [s('GOL', 0.04, 0.5), s('LAT', 0.25, 0.1), s('ZAG', 0.19, 0.36), s('ZAG', 0.19, 0.64), s('LAT', 0.25, 0.9),
    s('VOL', 0.36, 0.5), s('MEI', 0.49, 0.29), s('MEI', 0.49, 0.71), s('PON', 0.68, 0.13), s('CA', 0.76, 0.5), s('PON', 0.68, 0.87)],
  '4-4-2': [s('GOL', 0.04, 0.5), s('LAT', 0.25, 0.1), s('ZAG', 0.19, 0.36), s('ZAG', 0.19, 0.64), s('LAT', 0.25, 0.9),
    s('PON', 0.52, 0.1), s('VOL', 0.4, 0.38), s('MEI', 0.46, 0.62), s('PON', 0.52, 0.9), s('CA', 0.74, 0.38), s('CA', 0.74, 0.62)],
  '4-2-3-1': [s('GOL', 0.04, 0.5), s('LAT', 0.25, 0.1), s('ZAG', 0.19, 0.36), s('ZAG', 0.19, 0.64), s('LAT', 0.25, 0.9),
    s('VOL', 0.36, 0.36), s('VOL', 0.36, 0.64), s('PON', 0.6, 0.13), s('MEI', 0.58, 0.5), s('PON', 0.6, 0.87), s('CA', 0.77, 0.5)],
  '3-5-2': [s('GOL', 0.04, 0.5), s('ZAG', 0.2, 0.25), s('ZAG', 0.17, 0.5), s('ZAG', 0.2, 0.75), s('LAT', 0.42, 0.08),
    s('VOL', 0.36, 0.4), s('MEI', 0.5, 0.3), s('MEI', 0.5, 0.68), s('LAT', 0.42, 0.92), s('CA', 0.74, 0.38), s('CA', 0.74, 0.62)],
  '5-3-2': [s('GOL', 0.04, 0.5), s('LAT', 0.24, 0.07), s('ZAG', 0.18, 0.28), s('ZAG', 0.15, 0.5), s('ZAG', 0.18, 0.72),
    s('LAT', 0.24, 0.93), s('VOL', 0.36, 0.5), s('MEI', 0.46, 0.28), s('MEI', 0.46, 0.72), s('CA', 0.7, 0.38), s('CA', 0.7, 0.62)],
};
export const NUM_RESERVAS = 9;

/** Motivo pelo qual o jogador não pode atuar, ou '' se liberado. */
export function impedimento(st: EstadoJogo, j: Jogador, clubeId: string, adversario: string): string {
  if (j.clubeId !== clubeId) return 'Não pertence ao elenco';
  if (j.lesao > 0) return `Lesionado (${j.lesao} rod.)`;
  if (j.suspensao > 0) return `Suspenso (${j.suspensao} jogo${j.suspensao > 1 ? 's' : ''})`;
  if (vetado(st, j.id, clubeId, adversario)) return `Cláusula: não enfrenta ${st.clubes[adversario].nome}`;
  return '';
}
/** Cláusula de veto do empréstimo: vale para o usuário e para a IA. */
export const vetado = (st: EstadoJogo, jogadorId: string, clubeId: string, adversario: string) =>
  st.emprestimos.some((e) => e.veto && e.jogadorId === jogadorId && e.tomador === clubeId && e.dono === adversario);

/** Escalação gulosa: goleiro primeiro, depois o melhor par jogador/slot. */
export function autoEscalar(js: Jogador[], formacao: Formacao): { titulares: string[]; reservas: string[] } {
  const slots = SLOTS[formacao];
  const pares: { i: number; j: Jogador; v: number }[] = [];
  for (const j of js) {
    const base = overall(j) * (0.7 + 0.3 * (j.condicao / 100));
    slots.forEach((sl, i) => pares.push({ i, j, v: base * encaixe(j.pos, sl.pos) + (sl.pos === 'GOL' && j.pos === 'GOL' ? 200 : 0) }));
  }
  pares.sort((a, b) => b.v - a.v || (a.j.id < b.j.id ? -1 : 1) || a.i - b.i);
  const titulares: string[] = Array(11).fill('');
  const usados: Record<string, true> = {};
  for (const p of pares) {
    if (titulares[p.i] || usados[p.j.id]) continue;
    titulares[p.i] = p.j.id;
    usados[p.j.id] = true;
  }
  const resto = js.filter((j) => !usados[j.id]).sort((a, b) => overall(b) - overall(a) || (a.id < b.id ? -1 : 1));
  const gol = resto.find((j) => j.pos === 'GOL');
  const reservas = [...(gol ? [gol] : []), ...resto.filter((j) => j !== gol)].slice(0, NUM_RESERVAS).map((j) => j.id);
  return { titulares, reservas };
}

export function disponiveis(st: EstadoJogo, clubeId: string, adversario: string): Jogador[] {
  return st.clubes[clubeId].elenco.map((id) => st.jogadores[id]).filter((j) => !impedimento(st, j, clubeId, adversario));
}

export function autoPlano(st: EstadoJogo, adversario = '') {
  Object.assign(st.plano, autoEscalar(disponiveis(st, st.usuario, adversario), st.plano.formacao));
}

/** Remove quem não pode jogar e completa buracos com os melhores disponíveis. */
export function sanearPlano(st: EstadoJogo, adversario: string): string[] {
  const ok = disponiveis(st, st.usuario, adversario);
  const livre = (id: string) => ok.some((j) => j.id === id);
  const trocados: string[] = [];
  const plano = st.plano;
  plano.titulares = Array.from({ length: 11 }, (_, i) => plano.titulares[i] ?? '');
  plano.reservas = plano.reservas.filter(livre);
  const emUso = plano.titulares.filter(livre);
  plano.titulares = plano.titulares.map((id, i) => {
    if (livre(id)) return id;
    if (id && st.jogadores[id]) trocados.push(st.jogadores[id].nome);
    const pos = SLOTS[plano.formacao][i].pos;
    const melhor = ok.filter((j) => !emUso.includes(j.id))
      .sort((a, b) => overall(b) * encaixe(b.pos, pos) - overall(a) * encaixe(a.pos, pos))[0];
    if (!melhor) return '';
    emUso.push(melhor.id);
    return melhor.id;
  });
  const extras = ok.filter((j) => !emUso.includes(j.id) && !plano.reservas.includes(j.id)).sort((a, b) => overall(b) - overall(a));
  plano.reservas = [...plano.reservas.filter((id) => !emUso.includes(id)), ...extras.map((j) => j.id)].slice(0, NUM_RESERVAS);
  return trocados;
}
