import { hash, criarRng, type Rng } from '../core/rng';
import { POSICOES, type EstTemporada, type Jogador, type Personalidade, type Posicao } from '../core/tipos';
import { nivelPorForca } from '../clubs/comissao';
import { limitar } from '../core/util';
import { gerarNomePessoa } from '../world/nomes';
import { PAISES } from '../world/paises';
import { ajustarPara, calcularOvr, especialidadesDe, gerarAtributos, posicoesProximas } from './atributos';
import { salarioDe, valorDe } from './valor';

export const PERSONALIDADES: Personalidade[] = ['profissional', 'ambicioso', 'leal', 'temperamental', 'acomodado', 'lider', 'tranquilo'];
export const estVazia = (): EstTemporada => ({ j: 0, tit: 0, min: 0, g: 0, a: 0, ca: 0, cv: 0, somaNota: 0, melhor: 0 });
/** Vagas-padrão de um elenco de 24 atletas (as 11 primeiras são titulares típicos). */
export const VAGAS: readonly Posicao[] = ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'PE', 'ATA', 'GOL', 'ZAG', 'ZAG', 'LD', 'LE', 'VOL', 'MC', 'MD', 'ME', 'ATA', 'ATA', 'MEI', 'GOL'];

/** Quanto um atleta rende em relação ao próprio auge, por idade. */
export function curvaIdade(idade: number): number {
  if (idade < 25) return -((25 - idade) ** 1.25) * 1.05;
  if (idade <= 29) return 0;
  return -((idade - 29) ** 1.35) * 0.85;
}

export function sortearNacionalidade(rng: Rng, pais: number): number {
  const local = PAISES[pais]!.reputacao;
  if (!rng.chance(0.1 + local / 500)) return pais;
  // Estrangeiros vêm com mais frequência de países formadores.
  for (;;) {
    const p = rng.pick(PAISES);
    if (rng.chance(p.coeficiente / 100)) return p.id;
  }
}

export interface OpcoesJogador { id: string; pos: Posicao; ovr: number; idade: number; pot: number; nac: number; clube: number; pais: number; temporada: number; usados?: Set<string>; base?: boolean }
export function gerarJogador(rng: Rng, o: OpcoesJogador): Jogador {
  const pais = PAISES[o.nac]!;
  const { nome, sobrenome } = gerarNomePessoa(rng, pais.cultura, o.usados);
  const atr = gerarAtributos(rng, o.pos, limitar(o.ovr, 20, 94));
  const ovr = calcularOvr(atr, o.pos);
  const alto = o.pos === 'GOL' ? 190 : o.pos === 'ZAG' ? 187 : o.pos === 'ATA' ? 183 : 178;
  const altura = Math.round(limitar(rng.gauss(alto, 5), 162, 204));
  const pot = Math.round(limitar(Math.max(o.pot, ovr), ovr, 96));
  const lado = o.pos === 'LE' || o.pos === 'ME' || o.pos === 'PE' ? 0.75 : 0.15;
  const mult = PAISES[o.pais]!.multFinanceiro;
  const anos = rng.int(1, 4);
  const proximas = posicoesProximas(o.pos);
  return {
    id: o.id, nome, sobrenome, nac: o.nac, idade: o.idade, altura, peso: Math.round((altura - 100) * rng.range(0.88, 1.02)),
    pe: rng.chance(0.06) ? 'A' : rng.chance(lado) ? 'E' : 'D', pos: o.pos, pos2: proximas.filter(() => rng.chance(0.3)).slice(0, 2),
    atr, ovr, pot, moral: rng.int(58, 78), condicao: 100, fadiga: rng.int(0, 10), lesao: null, suspensao: 0, amarelos: 0,
    salario: o.base ? 0 : salarioDe(ovr, o.idade, mult), valor: valorDe(ovr, pot, o.idade, anos, mult), contratoAte: o.temporada + anos - 1, clube: o.clube, base: o.base ?? false,
    emprestimo: null, revenda: [], listado: false, est: estVazia(), carreira: [], premios: [], especialidades: especialidadesDe(atr, ovr, o.pos),
    personalidade: rng.pick(PERSONALIDADES), recentes: [], insatisfeitoDesde: 0,
  };
}

/** Elenco inicial persistente de um clube do país do usuário. */
export function gerarElencoInicial(seed: number, temporada: number, clube: number, pais: number, forca: number, usados: Set<string>): Jogador[] {
  return VAGAS.map((pos, i) => {
    const rng = criarRng(hash(seed, temporada, 0, 'elenco', clube * 100 + i));
    const idade = limitar(Math.round(rng.gauss(i < 11 ? 26.5 : 24, 4)), 17, 36);
    const ovr = forca + (i < 11 ? rng.gauss(1, 2.6) : rng.gauss(-4.5, 3)) + curvaIdade(idade) * 0.45;
    const pot = ovr - curvaIdade(idade) * (idade < 25 ? rng.range(0.5, 1.5) : 0);
    return gerarJogador(rng, { id: `j${clube}-${i}`, pos, ovr, idade, pot, nac: sortearNacionalidade(rng, pais), clube, pais, temporada, usados });
  });
}

/** Jovem gerado pela base. `nivel` (0–20) é a qualidade média das instalações de formação. */
export function gerarNewgen(rng: Rng, id: string, clube: number, pais: number, forca: number, nivel: number, temporada: number, usados: Set<string>, pos?: Posicao): Jogador {
  const idade = rng.int(15, 18);
  const dev = PAISES[pais]!.desenvolvimento;
  const pot = limitar(forca + rng.gauss(-6 + (nivel - nivelPorForca(forca)) * 0.35 + (dev - 1) * 8, 6), 35, 95);
  const ovr = pot + curvaIdade(idade) * rng.range(0.9, 1.3) - 2;
  return gerarJogador(rng, { id, pos: pos ?? rng.pick(rng.chance(0.12) ? ['GOL'] as const : POSICOES.slice(1)), ovr, idade, pot, nac: rng.chance(0.94) ? pais : sortearNacionalidade(rng, pais), clube, pais, temporada, usados, base: true });
}
export { ajustarPara };
