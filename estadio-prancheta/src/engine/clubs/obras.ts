import type { Clube, Estado, Instalacao, Obra, TipoObra } from '../core/tipos';
import { limitar, redondo } from '../core/util';
import { mensagem, noticia, nomeClube } from '../core/mensagens';
import { lancar } from '../economy/lancar';
import { PAISES } from '../world/paises';

export const ROTULO_INST: Record<Instalacao, string> = { ct: 'Centro de treinamento', base: 'Base', treinoBase: 'Treino de base', recrutamento: 'Recrutamento juvenil', dados: 'Análise de dados', corporativo: 'Departamento corporativo', medico: 'Departamento médico' };
export const EFEITO_INST: Record<Instalacao, string> = {
  ct: 'Velocidade de evolução do elenco principal', base: 'Potencial médio dos jovens que surgem', treinoBase: 'Velocidade de evolução dos jovens da base', recrutamento: 'Quantidade e potencial dos jovens captados',
  dados: 'Precisão das avaliações do mercado e do próximo adversário', corporativo: 'Receitas de patrocínio e comerciais', medico: 'Menos lesões e retorno mais rápido',
};
export const ROTULO_OBRA: Record<TipoObra, string> = { expansao: 'Expansão', reforma: 'Reforma geral', modernizacao: 'Modernização', iluminacao: 'Iluminação', gramado: 'Troca do gramado', aquecimento: 'Aquecimento subterrâneo', cobertura: 'Cobertura', instalacao: 'Instalação' };

export type OrcamentoObra = Obra | { erro: string };
/** Calcula custo e prazo, ou explica por que a obra não pode ser feita. */
export function orcarObra(e: Estado, c: Clube, tipo: TipoObra, instalacao?: Instalacao, lugares?: number): OrcamentoObra {
  const s = c.estadio, u = s.capacidade * s.precoRef;
  const o = (custo: number, total: number, extra: Partial<Obra> = {}): Obra => ({ tipo, custo: redondo(custo), total, restante: total, ...extra });
  switch (tipo) {
    case 'expansao': {
      if (s.propriedade === 'alugado') return { erro: 'Estádio alugado não pode ser expandido' };
      const l = Math.round((lugares ?? 0) / 100) * 100, max = Math.max(500, Math.round((s.capacidade * 0.4) / 100) * 100);
      if (!(l >= 500)) return { erro: 'A expansão mínima é de 500 lugares' };
      if (l > max) return { erro: `Cada obra pode acrescentar até ${max.toLocaleString('pt-BR')} lugares` };
      if (s.capacidade + l > 110000) return { erro: 'O estádio atingiu a capacidade máxima de 110 mil' };
      return o(l * s.precoRef * (s.propriedade === 'municipal' ? 110 : 90), limitar(6 + Math.round(l / 1200), 6, 30), { lugares: l });
    }
    case 'reforma': return s.conservacao >= 93 ? { erro: 'O estádio já está bem conservado' } : o(u * 3 * (1 - s.conservacao / 130), 4);
    case 'modernizacao': return s.modernizacao >= 10 ? { erro: 'Modernização no nível máximo' } : o(u * 6 * Math.sqrt(s.modernizacao + 1), 10);
    case 'iluminacao': return s.iluminacao >= 5 ? { erro: 'Iluminação no nível máximo' } : o(u * 1.5 * (s.iluminacao + 1), 4);
    case 'cobertura': return s.cobertura >= 5 ? { erro: 'Cobertura no nível máximo' } : o(u * 3 * (s.cobertura + 1), 8);
    case 'gramado': return s.gramado >= 93 ? { erro: 'O gramado já está em ótimo estado' } : o(u * 0.9, 2);
    case 'aquecimento': return s.aquecimento ? { erro: 'O aquecimento já está instalado' } : o(u * 3, 5);
    case 'instalacao': {
      if (!instalacao) return { erro: 'Escolha uma instalação' };
      const n = c.instalacoes[instalacao];
      return n >= 20 ? { erro: 'Instalação no nível máximo (20)' } : o(70000 * (n + 1) ** 2 * PAISES[e.pais]!.multFinanceiro, 4 + Math.floor(n / 2), { instalacao });
    }
  }
}
export function iniciarObra(e: Estado, clube: number, tipo: TipoObra, instalacao?: Instalacao, lugares?: number): string | null {
  const c = e.clubes[clube]!;
  if (c.obra) return `Já há uma obra em andamento (${rotuloObra(c.obra)}, faltam ${c.obra.restante} rodadas)`;
  const o = orcarObra(e, c, tipo, instalacao, lugares);
  if ('erro' in o) return o.erro;
  if (c.fin.saldo < o.custo) return 'Saldo insuficiente para esta obra';
  lancar(e, -o.custo, 'obras', { clube, desc: rotuloObra(o) });
  c.obra = o;
  return null;
}
export const rotuloObra = (o: Obra): string => (o.tipo === 'instalacao' && o.instalacao ? `Ampliação: ${ROTULO_INST[o.instalacao]}` : o.tipo === 'expansao' ? `Expansão de ${(o.lugares ?? 0).toLocaleString('pt-BR')} lugares` : ROTULO_OBRA[o.tipo]);

/** Etapa "Obras": avança uma rodada, aplica a entrega e o desgaste natural. */
export function processarObras(e: Estado, aoConcluir: (clube: number, o: Obra) => void): void {
  const inverno = e.rodada >= 15 && e.rodada <= 25;
  for (const k in e.clubes) {
    const c = e.clubes[k]!, s = c.estadio;
    s.gramado = limitar(s.gramado + 0.75 - (inverno && !s.aquecimento ? 0.9 : 0) + s.cobertura * 0.03, 15, 100);
    if (!c.obra) continue;
    if (--c.obra.restante > 0) continue;
    const o = c.obra;
    c.obra = null;
    if (o.tipo === 'expansao') { s.capacidade += o.lugares ?? 0; s.assentos += o.lugares ?? 0; }
    if (o.tipo === 'reforma') { s.conservacao = 97; s.assentos = Math.min(s.capacidade, Math.round(s.assentos * 1.1)); }
    if (o.tipo === 'modernizacao') { s.modernizacao++; s.conservacao = Math.min(100, s.conservacao + 8); }
    if (o.tipo === 'iluminacao') s.iluminacao++;
    if (o.tipo === 'cobertura') s.cobertura++;
    if (o.tipo === 'gramado') s.gramado = 97;
    if (o.tipo === 'aquecimento') s.aquecimento = true;
    if (o.tipo === 'instalacao' && o.instalacao) c.instalacoes[o.instalacao]++;
    if (c.id === e.usuario.clube) mensagem(e, 'obra', 'Obra concluída', `${rotuloObra(o)} entregue. Os efeitos já valem a partir desta rodada.`);
    else if (o.tipo === 'expansao') noticia(e, `${nomeClube(e, c.id)} inaugura ampliação do estádio.`);
    aoConcluir(c.id, o);
  }
}
