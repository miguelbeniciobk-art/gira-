// Modo história: 8 batalhas contra classes sorteadas dos outros dois reinos, 4 de cada, e a última contra o Rei Antigo.
// Nada aqui muda as regras da partida. O progresso fica em salvo.saga = { v, cl, sem, i, dk, quedas, t, caiu }; i vai de 0 a BATALHAS (terminada).
// t = derrotas na batalha atual; quedas = derrotas na jornada inteira; caiu = { de, i, m } diz de onde a última jornada voltou ao início (m: 0 = tentativas, 1 = chances).
const FALAS = { // o que o líder diz antes da batalha
  Humanos: 'Já casei exércitos que se odiavam. Dobrar o seu vai ser mais fácil.', Anjos: 'O trono foi confiado a nós. Ajoelhe-se, e eu guardo a espada.', Anões: 'Quem quer a Coroa paga a conta de quem a forjou. Com juros.',
  Elfos: 'Tenho uma flecha só, e a guardei por séculos. Não me obrigue a gastá-la com você.', Tritões: 'O mar já engoliu cidades maiores que a sua. Basta eu parar de cantar.', Cronomantes: 'Já vi esta batalha mil vezes. Em algumas você quase vence.', Autômatos: 'ORDEM NÃO ENCONTRADA. INVASOR ENCONTRADO. INICIANDO.',
  Demônios: 'Podemos resolver isso por escrito. Não? Então será do jeito antigo.', 'Mortos-Vivos': 'Cada soldado que você perder hoje acorda amanhã do meu lado.', Dragões: 'Você construiu seu reino no meu quintal. Vim buscar o que brilha.', Nagas: 'Beba alguma coisa antes da batalha. Eu insisto.',
  Krakens: 'Lá embaixo não existe reino, nem grito. Venha ver.', Gênios: 'Faça um desejo. Deseje, por exemplo, ter ficado em casa.', Insetoides: 'Você não é inimigo. Você é espaço.',
  Silvanos: 'Lembro de cada machado. Do seu também vou lembrar.', Fadas: 'Vamos brincar? Eu escolho as regras, e mudo quando estiver perdendo.', Animalescos: 'Você entrou no nosso território. A alcateia já sentiu seu cheiro.', Gigantes: 'Fale mais alto. Daqui de cima, exércitos parecem poeira.',
  Elementais: 'Somos quatro inimigos que fizeram as pazes por sua causa. Sinta-se honrado.', Híbridos: 'Tenho um pouco do seu sangue. Vamos ver qual metade é a mais forte.', Alienígenas: 'Anotação final: a espécie local resiste. Corrigir.',
  'Rei Antigo': 'Você juntou a minha Coroa. Agradeço. Agora ajoelhe-se e devolva.',
};
const BATALHAS = 9, TENTATIVAS = 5, CHANCES = 15; // derrotas seguidas na mesma batalha e derrotas na jornada inteira
// Conta uma batalha terminada. Empate não gasta nada. Sem tentativas ou sem chances, a jornada volta ao início com a mesma classe e o mesmo deck.
function contaSaga(s, fim) {
  if (fim === 0) { s.i++; s.t = 0; } if (fim !== 1) return;
  s.quedas++; s.t++; const semT = s.t >= TENTATIVAS; if (!semT && s.quedas < CHANCES) return;
  Object.assign(s, { caiu: { de: s.sem, i: s.i, m: semT ? 0 : 1 }, sem: s.sem % 4294967295 + 1, i: 0, t: 0, quedas: 0 });
}
const txtCaiu = c => `${c.m ? `As ${CHANCES} chances da jornada acabaram` : `Foram ${TENTATIVAS} derrotas na batalha ${c.i + 1}`}. A jornada volta à batalha 1.`;
const txtChances = s => { const r = CHANCES - s.quedas; return `Tentativa ${s.t + 1} de ${TENTATIVAS} nesta batalha. ${r === 1 ? 'Resta 1 chance' : `Restam ${r} de ${CHANCES} chances`} na jornada.`; };
// As 9 batalhas, na ordem: 4 classes sorteadas de cada reino rival e, por último, o Rei Antigo (reiantigo.js).
// Em cada reino vêm antes as classes que a sua vence e por último as que vencem a sua. A semente da jornada decide o sorteio, então sair e voltar não muda nada.
const POR_REINO = 4, TRONO = { n: 'O trono', cor: '#d9c48a' };
function batalhas({ cl, sem }) {
  const meu = reinoDe(cl), peso = k => vence(cl, k) ? 0 : vence(k, cl) ? 2 : 1, S = { seed: sem >>> 0 }, L = []; for (let i = 0; i < 5; i++) sorte(S, 2);
  HISTORIA.reinos.filter(r => r !== meu).forEach((r, ato) => { const C = Object.keys(r.classes), Q = Array.from({ length: POR_REINO }, () => C.splice(sorte(S, C.length), 1)[0]); Q.sort((a, b) => peso(a) - peso(b)).forEach(k => L.push({ ato, r, cl: k, n: k, deck: ato ? CLASSE[k].alt : CLASSE[k].deck })); });
  return [...L, { ato: 2, r: TRONO, cl: REI, n: REI, chefe: true, deck: CLASSE[REI].deck }];
}
const idSaga = s => `${s.sem}-${s.i}`;
