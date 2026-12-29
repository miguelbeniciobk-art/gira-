import { fluxo, type Rng } from '../core/rng';
import { CARGOS, INSTALACOES, type Cargo, type Clube, type Estado, type Instalacao, type Profissional } from '../core/tipos';
import { limitar, redondo } from '../core/util';
import { gerarNomePessoa } from '../world/nomes';
import { PAISES } from '../world/paises';

export const ROTULO_CARGO: Record<Cargo, string> = { auxiliar: 'Auxiliar técnico', preparador: 'Preparador físico', goleiros: 'Treinador de goleiros', analista: 'Analista de desempenho', olheiro: 'Olheiro-chefe', medico: 'Médico', fisio: 'Fisioterapeuta', coordenador: 'Coordenador da base' };
export const EFEITO_CARGO: Record<Cargo, string> = {
  auxiliar: 'Acelera a evolução técnica e mental e sustenta a moral', preparador: 'Acelera a evolução física e a recuperação de condição', goleiros: 'Acelera a evolução dos goleiros', analista: 'Dá vantagem de leitura tática nas partidas',
  olheiro: 'Revela o potencial dos atletas no mercado com mais precisão', medico: 'Reduz a chance de lesão', fisio: 'Encurta o tempo de recuperação', coordenador: 'Melhora a qualidade e a evolução dos jovens da base',
};
const ESP: Record<Cargo, string[]> = {
  auxiliar: ['Transições', 'Bola parada', 'Gestão de grupo'], preparador: ['Resistência', 'Explosão', 'Prevenção'], goleiros: ['Reflexos', 'Jogo com os pés', 'Saídas'], analista: ['Adversários', 'Dados físicos', 'Vídeo'],
  olheiro: ['Mercado sul-americano', 'Mercado europeu', 'Jovens'], medico: ['Ortopedia', 'Fisiologia', 'Traumatologia'], fisio: ['Muscular', 'Articular', 'Retorno ao jogo'], coordenador: ['Captação', 'Formação técnica', 'Formação humana'],
};
export const salarioProfissional = (nivel: number, mult: number): number => redondo(2000 * 1.22 ** nivel * mult);
export function gerarProfissional(rng: Rng, cargo: Cargo, nivel: number, pais: number): Profissional {
  const n = gerarNomePessoa(rng, PAISES[pais]!.cultura);
  const nv = limitar(Math.round(nivel), 1, 20);
  return { nome: `${n.nome} ${n.sobrenome}`, nivel: nv, salario: salarioProfissional(nv, PAISES[pais]!.multFinanceiro), especialidade: rng.pick(ESP[cargo]) };
}
export const nivelPorForca = (forca: number): number => limitar(((forca - 42) / 44) * 18 + 1, 1, 19);
export function gerarComissao(rng: Rng, forca: number, pais: number): Record<Cargo, Profissional | null> {
  const n = nivelPorForca(forca);
  return Object.fromEntries(CARGOS.map((c) => [c, gerarProfissional(rng, c, n + rng.gauss(0, 1.6), pais)])) as Record<Cargo, Profissional>;
}
export function gerarInstalacoes(rng: Rng, forca: number): Record<Instalacao, number> {
  const n = nivelPorForca(forca);
  return Object.fromEntries(INSTALACOES.map((i) => [i, Math.round(limitar(n + rng.gauss(0, 1.8), 1, 20))])) as Record<Instalacao, number>;
}
export const nivelCargo = (c: Clube, cargo: Cargo): number => c.comissao[cargo]?.nivel ?? 0;

/** Candidatos disponíveis nesta rodada (determinísticos; renovam a cada 4 rodadas). */
export function candidatos(e: Estado, cargo: Cargo): Profissional[] {
  const rng = fluxo(e.seed, e.temporada, Math.floor(e.rodada / 4), `cand-${cargo}`, e.usuario.clube);
  const n = nivelPorForca(e.reputacao[e.usuario.clube]!);
  return [-2, 0.5, 3].map((d) => gerarProfissional(rng, cargo, n + d + rng.gauss(0, 1), e.pais));
}
