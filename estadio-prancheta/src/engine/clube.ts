import { arredondar, dinheiroDe } from './jogador';
import { criarMembro } from './mundo';
import { limitar, rngDe } from './rng';
import { euros, lancar, porRodada } from './financas';
import { mensagem, novoId } from './mensagens';
import { avancarPromessa } from './bastidores';
import { INSTALACOES, type Cargo, type Clube, type EstadoJogo, type Instalacao, type Membro, type Obra, type TipoObra } from './tipos';

export const NOME_INST: Record<Instalacao, [string, string]> = {
  ct: ['Centro de treinamento', 'Evolução do elenco principal'],
  base: ['Categorias de base', 'Quantidade de jovens por ano'],
  treinoBase: ['Treino de base', 'Qualidade atual dos jovens'],
  recrutamento: ['Recrutamento juvenil', 'Potencial dos jovens'],
  dados: ['Análise de dados', 'Bônus tático e leitura do rival'],
  corporativo: ['Corporativo', 'Receita de patrocínio'],
  medico: ['Departamento médico', 'Menos lesões, retorno mais rápido'],
};
export const NOME_CARGO: Record<Cargo, [string, string]> = {
  auxiliar: ['Auxiliar técnico', 'Evolução nos treinos'],
  preparador: ['Preparador físico', 'Recuperação da condição'],
  goleiros: ['Treinador de goleiros', 'Evolução dos goleiros'],
  analista: ['Analista de desempenho', 'Bônus tático em campo'],
  olheiro: ['Olheiro-chefe', 'Precisão dos relatórios'],
  medico: ['Médico', 'Menor risco de lesão'],
  fisio: ['Fisioterapeuta', 'Retorno de lesão mais rápido'],
  base: ['Coordenador da base', 'Fornada anual de jovens'],
};

/** Orçamento da obra, sem iniciar. `delta` só importa para expansão e cadeiras. */
export function orcarObra(c: Clube, tipo: TipoObra, delta = 0): Omit<Obra, 'id'> & { erro: string } {
  const e = c.estadio;
  const m = Math.sqrt(dinheiroDe(c.pais));
  const obra = (rotulo: string, custo: number, total: number, d = 0, erro = '') =>
    ({ tipo, rotulo, custo: arredondar(custo * m), total, restam: total, delta: d, erro });
  const naFila = e.obras.some((o) => o.tipo === tipo);
  const repetida = naFila ? 'Essa obra já está na fila.' : '';
  if (tipo === 'expansao') {
    const d = limitar(Math.round(delta / 100) * 100, 500, 20_000);
    const erro = e.posse === 'alugado' ? 'Estádio alugado não pode ser ampliado.' : e.capacidade + d > 100_000 ? 'Limite de 100 mil lugares.' : repetida;
    return obra(`Ampliação de ${d.toLocaleString('pt-BR')} lugares`, d * (900 + e.capacidade * 0.022) * (e.posse === 'municipal' ? 1.25 : 1), 8 + Math.round(d / 1000), d, erro);
  }
  if (tipo === 'cadeiras') {
    const d = Math.min(e.capacidade - e.assentos, Math.max(500, Math.round(e.capacidade * 0.1)));
    return obra(`Instalar ${d.toLocaleString('pt-BR')} cadeiras`, Math.max(1, d) * 180, 4, d, d <= 0 ? 'Todos os lugares já têm cadeira.' : repetida);
  }
  if (tipo === 'gramado') return obra('Gramado novo (+4)', 60_000 + e.gramado * 25_000, 3, 4, e.gramado >= 20 ? 'Gramado já está no nível máximo.' : repetida);
  if (tipo === 'aquecimento') return obra('Aquecimento subterrâneo', 900_000, 6, 0, e.aquecimento ? 'O estádio já tem aquecimento.' : repetida);
  const k = tipo.slice(5) as Instalacao;
  const n = c.inst[k];
  return obra(`${NOME_INST[k][0]}: nível ${n + 1}`, 70_000 * Math.exp(n * 0.27), 4 + Math.round(n / 2), 1, n >= 20 ? 'Nível máximo.' : repetida);
}
export const MAX_FILA = 5;

export function iniciarObra(s: EstadoJogo, tipo: TipoObra, delta: number): string {
  const c = s.clubes[s.usuario];
  const { erro, ...o } = orcarObra(c, tipo, delta);
  if (erro) return erro;
  if (c.estadio.obras.length >= MAX_FILA) return `A fila comporta ${MAX_FILA} obras.`;
  if (c.fin.saldo < o.custo) return `Saldo insuficiente: a obra custa ${euros(o.custo)}.`;
  lancar(s, c.id, 'obras', -o.custo);
  c.estadio.obras.push({ id: novoId(s), ...o });
  avancarPromessa(s, 'obra');
  return '';
}
export function cancelarObra(s: EstadoJogo, id: number): string {
  const fila = s.clubes[s.usuario].estadio.obras;
  const i = fila.findIndex((o) => o.id === id);
  if (i < 0) return 'Obra não encontrada.';
  if (fila[i].restam < fila[i].total) return 'A obra já começou e não pode ser cancelada.';
  lancar(s, s.usuario, 'obras', Math.round(fila[i].custo * 0.9));
  fila.splice(i, 1);
  return '';
}
export function avancarObras(s: EstadoJogo) {
  const c = s.clubes[s.usuario];
  const o = c.estadio.obras[0];
  if (!o || --o.restam > 0) return;
  c.estadio.obras.shift();
  if (o.tipo === 'expansao') { c.estadio.capacidade += o.delta; c.estadio.assentos += Math.round(o.delta * 0.8); }
  else if (o.tipo === 'cadeiras') c.estadio.assentos = Math.min(c.estadio.capacidade, c.estadio.assentos + o.delta);
  else if (o.tipo === 'gramado') c.estadio.gramado = Math.min(20, c.estadio.gramado + o.delta);
  else if (o.tipo === 'aquecimento') c.estadio.aquecimento = true;
  else { const k = o.tipo.slice(5) as Instalacao; c.inst[k] = Math.min(20, c.inst[k] + 1); }
  mensagem(s, 'obras', `Obra concluída: ${o.rotulo}`, 'O benefício já vale a partir desta rodada.');
}
export const precoCompraEstadio = (c: Clube) =>
  arredondar(c.estadio.capacidade * (c.estadio.posse === 'alugado' ? 1500 : 1100) * Math.sqrt(dinheiroDe(c.pais)));

/** Desgaste após jogo em casa; o inverno europeu castiga quem não tem aquecimento. */
export function desgastarGramado(s: EstadoJogo, c: Clube) {
  const rng = rngDe(s.seed, 'gramado', s.temporada, s.rodada, c.id);
  const inverno = s.rodada >= 15 && s.rodada <= 25 && !c.estadio.aquecimento;
  if (rng.chance(inverno ? 0.5 : 0.17)) c.estadio.gramado = Math.max(1, c.estadio.gramado - 1);
}

export function candidatos(s: EstadoJogo, cargo: Cargo): Membro[] {
  const c = s.clubes[s.usuario];
  const rng = rngDe(s.seed, 'candidatos', s.usuario, cargo, s.temporada, Math.floor((s.rodada - 1) / 6));
  return [2, 0.5, -1, -3].map((d) => criarMembro(rng, c.pais, c.rep / 5.2 + d + rng.normal(0, 1.3)));
}
export function contratarMembro(s: EstadoJogo, cargo: Cargo, indice: number): string {
  const c = s.clubes[s.usuario];
  const novo = candidatos(s, cargo)[indice];
  if (!novo) return 'Candidato indisponível.';
  if (novo.nome === c.staff[cargo].nome) return 'Esse profissional já trabalha no clube.';
  const rescisao = c.staff[cargo].salario * 3;
  if (c.fin.saldo < rescisao) return `Saldo insuficiente para a rescisão de ${euros(rescisao)}.`;
  lancar(s, c.id, 'comissao', -rescisao);
  c.staff[cargo] = novo;
  return '';
}
export const custoStaffRodada = (c: Clube) => porRodada(Object.values(c.staff).reduce((t, m) => t + m.salario, 0));
export const mediaInst = (c: Clube) => INSTALACOES.reduce((t, k) => t + c.inst[k], 0) / INSTALACOES.length;
