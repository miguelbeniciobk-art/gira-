import { agora } from './calendario';
import type { CategoriaMsg, EstadoJogo } from './tipos';

export const novoId = (s: EstadoJogo) => s.proxId++;
export function mensagem(s: EstadoJogo, cat: CategoriaMsg, titulo: string, corpo: string) {
  s.mensagens.unshift({ id: novoId(s), quando: agora(s), cat, titulo, corpo, lida: false });
  if (s.mensagens.length > 80) s.mensagens.length = 80;
}
