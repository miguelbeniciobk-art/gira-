import { fluxo } from '../core/rng';
import type { Coletiva, EfeitoColetiva, Estado } from '../core/tipos';
import { limitar } from '../core/util';
import { nomeClube } from '../core/mensagens';
import { jogoDoClube } from '../competitions/calendario';
import { posicaoDoClube } from '../competitions/classificacao';
import { statusFinanceiro } from '../economy/financas';
import { membros } from './vestiario';
import { prometer } from './promessas';

type R = Coletiva['respostas'][number];
interface Modelo { quando: boolean; pergunta: string; contexto: string; respostas: [R, R, R] }
const r = (tom: string, texto: string, efeito: EfeitoColetiva): R => ({ tom, texto, efeito });

/** Etapa "Mensagens": a pergunta nasce da situação real do clube nesta rodada. */
export function gerarColetiva(e: Estado): void {
  const id = e.usuario.clube, c = e.clubes[id]!, u = e.ultimaPartida, forma = e.campanhas[id]!.forma, pos = posicaoDoClube(e, id);
  e.coletiva = null;
  if (!u) return;
  const saldo = u.casa === id ? u.gc - u.gf : u.gf - u.gc, adv = nomeClube(e, u.casa === id ? u.fora : u.casa);
  const prox = jogoDoClube(e, id, e.rodada + 1), nomeProx = prox ? nomeClube(e, prox.adversario) : '';
  const insatisfeito = (e.elencos[id] ?? []).map((x) => e.jogadores[x]!).filter((j) => !j.base && j.moral < 38).sort((a, b) => b.ovr - a.ovr)[0];
  const lesionados = (e.elencos[id] ?? []).filter((x) => e.jogadores[x]!.lesao).length;
  const jovem = u.atuacoes.filter((a) => a.clube === id && a.nota >= 7.3).map((a) => e.jogadores[a.id]!).find((j) => j && j.idade <= 21);
  const status = statusFinanceiro(c.fin);
  const m: Modelo[] = [
    { quando: /DDD$/.test(forma), pergunta: 'São três derrotas seguidas. O senhor teme pelo cargo?', contexto: 'Sequência negativa', respostas: [
      r('Assumir', 'A responsabilidade é minha. O grupo está comigo.', { moral: 4, pressao: 4, confianca: -1 }), r('Prometer', 'Vamos vencer pelo menos dois dos próximos cinco jogos.', { confianca: 3, pressao: -5, promessa: { tipo: 'vitorias', alvo: 2, prazo: 6 } }), r('Cobrar o elenco', 'Tem gente aqui que precisa render muito mais.', { pressao: -4, moral: -4, conflito: 'Os líderes não gostaram da exposição pública', grupo: { g: 'lideres', v: -8 } })] },
    { quando: /VVV$/.test(forma), pergunta: `Três vitórias seguidas e o ${pos}º lugar. Dá para sonhar mais alto?`, contexto: 'Boa fase', respostas: [
      r('Pés no chão', 'Nada mudou. Um jogo de cada vez.', { pressao: -3, confianca: 1 }), r('Ambição', `Queremos terminar entre os ${Math.max(1, Math.min(pos, c.diretoria.meta))} primeiros.`, { moral: 4, confianca: 3, promessa: { tipo: 'posicao', alvo: Math.max(1, Math.min(pos, c.diretoria.meta)), prazo: 38 } }), r('Elogiar o grupo', 'O mérito é todo dos jogadores.', { moral: 6, grupo: { g: 'lideres', v: 4 } })] },
    { quando: saldo <= -3, pergunta: `O que explica uma derrota tão pesada contra ${adv}?`, contexto: 'Goleada sofrida', respostas: [
      r('Proteger', 'Uma noite ruim não apaga o trabalho do grupo.', { moral: 4, pressao: 3 }), r('Autocrítica', 'Errei na estratégia e vou corrigir.', { confianca: 2, moral: 2, pressao: 2 }), r('Endurecer', 'Faltou vergonha na cara. Haverá mudanças.', { moral: -5, pressao: -6, conflito: 'Parte do elenco se sentiu desrespeitada', grupo: { g: 'veteranos', v: -7 } })] },
    { quando: saldo >= 3, pergunta: `Goleada sobre ${adv}. Este é o time que o senhor quer ver sempre?`, contexto: 'Goleada', respostas: [
      r('Elogiar', 'Foi uma atuação completa. Estou orgulhoso.', { moral: 5, pressao: 2 }), r('Exigir mais', 'Ainda há muito a corrigir.', { moral: -1, confianca: 3 }), r('Dividir com a torcida', 'A arquibancada jogou junto hoje.', { pressao: -6 })] },
    { quando: !!insatisfeito, pergunta: `${insatisfeito?.sobrenome ?? ''} parece insatisfeito. Há um problema no vestiário?`, contexto: 'Vestiário', respostas: [
      r('Prometer espaço', `Ele é importante e vai jogar.`, { moral: 1, ...(insatisfeito ? { promessa: { tipo: 'titularidade' as const, alvo: 2, prazo: 5, ref: insatisfeito.id } } : {}) }), r('Minimizar', 'Isso é conversa interna. Está tudo resolvido.', { pressao: -2, moral: -1 }), r('Disciplina', 'Quem não estiver satisfeito pode procurar outro clube.', { confianca: 2, moral: -4, conflito: 'O recado caiu mal entre os colegas', grupo: { g: 'lideres', v: -6 } })] },
    { quando: status === 'crise' || status === 'apertado', pergunta: 'As contas do clube preocupam. Será preciso vender jogadores?', contexto: 'Situação financeira', respostas: [
      r('Transparência', 'Vamos ajustar as contas com responsabilidade.', { confianca: 4, pressao: 2 }), r('Blindar o elenco', 'Ninguém importante sai.', { moral: 4, confianca: -3 }), r('Cobrar a diretoria', 'Preciso de condições para trabalhar.', { confianca: -7, moral: 2, pressao: -4, conflito: 'A diretoria se irritou com a cobrança pública' })] },
    { quando: lesionados >= 4, pergunta: `São ${lesionados} lesionados. O problema é de preparação?`, contexto: 'Departamento médico', respostas: [
      r('Defender a equipe', 'O calendário é duro. Confio nos profissionais.', { confianca: 1, moral: 2 }), r('Pedir reforço', 'Precisamos de mais peças no elenco.', { confianca: -1, pressao: -3, promessa: { tipo: 'reforco', alvo: 1, prazo: 12 } }), r('Rodar o elenco', 'É a hora dos mais novos.', { grupo: { g: 'jovens', v: 7 } })] },
    { quando: !!jovem, pergunta: `${jovem?.sobrenome ?? ''}, de ${jovem?.idade ?? ''} anos, foi destaque. Vira titular?`, contexto: 'Jovem em alta', respostas: [
      r('Dar confiança', 'Ele vai ter sequência.', { grupo: { g: 'jovens', v: 6 }, ...(jovem ? { promessa: { tipo: 'titularidade' as const, alvo: 3, prazo: 6, ref: jovem.id } } : {}) }), r('Ter calma', 'Tem talento, mas o processo precisa ser respeitado.', { confianca: 2, grupo: { g: 'jovens', v: -1 } }), r('Valorizar os experientes', 'Ele cresce porque tem bons exemplos ao lado.', { grupo: { g: 'veteranos', v: 6 } })] },
    { quando: e.rodada >= 28 && pos > 16 && Math.floor(e.ligas.findIndex((l) => l.includes(id)) % 3) < 2, pergunta: 'O time está na zona de rebaixamento. Ainda acredita?', contexto: 'Luta contra a queda', respostas: [
      r('Convicção', 'Não vamos cair. Podem anotar.', { moral: 6, pressao: 5, promessa: { tipo: 'posicao', alvo: 16, prazo: 38 } }), r('Realismo', 'A situação é grave e exige trabalho.', { confianca: 2, pressao: 1 }), r('Pedir apoio', 'Precisamos da torcida como nunca.', { pressao: -7, moral: 2 })] },
    { quando: e.usuario.pressao > 65, pergunta: 'A torcida pediu mudanças. Como o senhor recebe os protestos?', contexto: 'Pressão da torcida', respostas: [
      r('Entender', 'O torcedor tem razão em cobrar.', { pressao: -9, moral: -1 }), r('Prometer obra', 'O clube vai investir para receber melhor o torcedor.', { pressao: -8, promessa: { tipo: 'obra', alvo: 1, prazo: 20 } }), r('Rebater', 'Quem trabalha aqui dentro sabe o que está sendo feito.', { pressao: 6, moral: 4, confianca: -2 })] },
    { quando: true, pergunta: prox ? `O próximo adversário é ${nomeProx}. O que espera do jogo?` : 'Fim de temporada. Qual o balanço?', contexto: prox ? 'Próxima rodada' : 'Encerramento', respostas: [
      r('Respeito', 'É um adversário de qualidade. Estamos atentos.', { pressao: -1, confianca: 1 }), r('Confiança', 'Vamos para vencer.', { moral: 3, pressao: 3 }), r('Mistério', 'Vocês vão ver a escalação na hora do jogo.', { pressao: -2, grupo: { g: 'jovens', v: 1 } })] },
    { quando: saldo === 0, pergunta: `Empate com ${adv}: um ponto ganho ou dois perdidos?`, contexto: 'Empate', respostas: [
      r('Ponto ganho', 'Pelas circunstâncias, foi um bom resultado.', { moral: 2, confianca: -1 }), r('Dois perdidos', 'Merecíamos mais e vamos cobrar isso.', { moral: -1, confianca: 2 }), r('Olhar adiante', 'Já estou pensando no próximo.', { pressao: -2 })] },
  ];
  const cabe = m.filter((x) => x.quando), especificos = cabe.filter((x) => x.contexto !== 'Próxima rodada' && x.contexto !== 'Encerramento');
  const rng = fluxo(e.seed, e.temporada, e.rodada, 'coletiva', id), x = rng.pick(especificos.length ? especificos : cabe);
  e.coletiva = { t: e.temporada, r: e.rodada, pergunta: x.pergunta, contexto: x.contexto, respostas: x.respostas, escolhida: -1, consequencia: '' };
}

const sinal = (v: number): string => (v > 0 ? `+${v}` : `${v}`);
export function responderColetiva(e: Estado, i: number): string | null {
  const c = e.coletiva;
  if (!c) return 'Não há coletiva marcada';
  if (c.escolhida >= 0) return 'Você já respondeu a esta coletiva';
  const resp = c.respostas[i];
  if (!resp) return 'Resposta inválida';
  const x = resp.efeito, club = e.clubes[e.usuario.clube]!, partes: string[] = [];
  if (x.confianca) { club.diretoria.confianca = limitar(club.diretoria.confianca + x.confianca, 0, 100); partes.push(`Confiança da diretoria ${sinal(x.confianca)}`); }
  if (x.pressao) { e.usuario.pressao = limitar(e.usuario.pressao + x.pressao, 0, 100); partes.push(`Pressão ${sinal(x.pressao)}`); }
  if (x.moral) { for (const id of e.elencos[club.id] ?? []) { const j = e.jogadores[id]!; j.moral = limitar(j.moral + x.moral, 1, 100); } partes.push(`Moral do elenco ${sinal(x.moral)}`); }
  if (x.grupo) { club.grupos[x.grupo.g] = limitar(club.grupos[x.grupo.g] + x.grupo.v, 0, 100); for (const j of membros(e, club.id, x.grupo.g)) j.moral = limitar(j.moral + x.grupo.v * 0.5, 1, 100); partes.push(`Grupo ${x.grupo.g} ${sinal(x.grupo.v)}`); }
  if (x.conflito) partes.push(x.conflito);
  if (x.promessa) {
    const p = x.promessa, erro = prometer(e, p.tipo, p.tipo === 'titularidade' && p.ref ? { tipo: 'jogador', id: p.ref } : { tipo: 'torcida', id: 'torcida' }, p.alvo, p.prazo, p.ref ?? '');
    partes.push(erro ? `A imprensa não levou a promessa a sério: ${erro}` : `Nova promessa: ${e.promessas[e.promessas.length - 1]!.descricao}`);
  }
  c.escolhida = i;
  c.consequencia = partes.join(' · ') || 'Sem repercussão';
  return null;
}
