import type { FocoTreino, InstrucaoInd, Personalidade, Propriedade, Tatica, TipoPromessa } from '../../engine/core/tipos';
export const PERSONALIDADE: Record<Personalidade, string> = { profissional: 'Profissional', ambicioso: 'Ambicioso', leal: 'Leal', temperamental: 'Temperamental', acomodado: 'Acomodado', lider: 'Líder', tranquilo: 'Tranquilo' };
export const PROPRIEDADE: Record<Propriedade, string> = { proprio: 'Próprio', municipal: 'Municipal', alugado: 'Alugado' };
export const PROMESSA: Record<TipoPromessa, string> = { titularidade: 'Titularidade', reforco: 'Reforço', posicao: 'Posição na tabela', obra: 'Obra', vitorias: 'Vitórias' };
export const TREINO: readonly (readonly [FocoTreino, string])[] = [['geral', 'Geral'], ['tecnico', 'Técnico'], ['fisico', 'Físico'], ['mental', 'Mental'], ['descanso', 'Descanso']];
export const TREINO_DICA: Record<FocoTreino, string> = { geral: 'Evolução equilibrada.', tecnico: 'Prioriza passe, finalização, drible e afins.', fisico: 'Prioriza velocidade, força e resistência.', mental: 'Prioriza decisão, posicionamento e concentração.', descanso: 'Ninguém evolui, mas a condição volta mais rápido.' };
export const BLOCO: readonly (readonly [Tatica['bloco'], string])[] = [['alta', 'Pressão alta'], ['medio', 'Bloco médio'], ['baixo', 'Bloco baixo']];
export const ESTILO: readonly (readonly [Tatica['estilo'], string])[] = [['equilibrado', 'Equilibrado'], ['posse', 'Posse de bola'], ['contra', 'Contra-ataque'], ['direto', 'Jogo direto']];
export const FOCO: readonly (readonly [Tatica['foco'], string])[] = [['misto', 'Misto'], ['laterais', 'Laterais'], ['centro', 'Centro']];
export const LINHA: readonly (readonly [Tatica['linha'], string])[] = [['alta', 'Alta'], ['normal', 'Normal'], ['baixa', 'Baixa']];
export const SAIDA: readonly (readonly ['curta' | 'mista', string])[] = [['curta', 'Construção curta'], ['mista', 'Saída mista']];
export const INSTRUCOES: readonly (readonly [keyof InstrucaoInd, string, readonly (readonly ['-1' | '0' | '1', string])[]])[] = [
  ['avanco', 'Posicionamento', [['-1', 'Guardar posição'], ['0', 'Normal'], ['1', 'Avançar mais']]], ['chute', 'Finalização', [['-1', 'Chutar menos'], ['0', 'Normal'], ['1', 'Chutar mais']]],
  ['drible', 'Drible', [['-1', 'Tocar simples'], ['0', 'Normal'], ['1', 'Partir para cima']]], ['entrada', 'Marcação', [['-1', 'Cauteloso'], ['0', 'Normal'], ['1', 'Entrada dura']]],
];
export const ordinal = (n: number): string => `${n}º`;
export const milhar = (n: number): string => Math.round(n).toLocaleString('pt-BR');
