// Modo história: 14 batalhas contra as classes dos outros dois reinos e a última contra as 6 que sobraram no próprio reino, misturadas.
// Nada aqui muda as regras da partida. O progresso fica em salvo.saga = { cl, sem, i, dk, quedas, t, caiu }; i vai de 0 a BATALHAS (terminada).
// t = derrotas na batalha atual; quedas = derrotas na jornada inteira; caiu = { de, i, m } diz de onde a última jornada voltou ao início (m: 0 = tentativas, 1 = chances).
const FALAS = { // o que o líder diz antes da batalha
  Humanos: 'Já casei exércitos que se odiavam. Dobrar o seu vai ser mais fácil.', Anjos: 'O trono foi confiado a nós. Ajoelhe-se, e eu guardo a espada.', Anões: 'Quem quer a Coroa paga a conta de quem a forjou. Com juros.',
  Elfos: 'Tenho uma flecha só, e a guardei por séculos. Não me obrigue a gastá-la com você.', Tritões: 'O mar já engoliu cidades maiores que a sua. Basta eu parar de cantar.', Cronomantes: 'Já vi esta batalha mil vezes. Em algumas você quase vence.', Autômatos: 'ORDEM NÃO ENCONTRADA. INVASOR ENCONTRADO. INICIANDO.',
  Demônios: 'Podemos resolver isso por escrito. Não? Então será do jeito antigo.', 'Mortos-Vivos': 'Cada soldado que você perder hoje acorda amanhã do meu lado.', Dragões: 'Você construiu seu reino no meu quintal. Vim buscar o que brilha.', Nagas: 'Beba alguma coisa antes da batalha. Eu insisto.',
  Krakens: 'Lá embaixo não existe reino, nem grito. Venha ver.', Gênios: 'Faça um desejo. Deseje, por exemplo, ter ficado em casa.', Insetoides: 'Você não é inimigo. Você é espaço.',
  Silvanos: 'Lembro de cada machado. Do seu também vou lembrar.', Fadas: 'Vamos brincar? Eu escolho as regras, e mudo quando estiver perdendo.', Animalescos: 'Você entrou no nosso território. A alcateia já sentiu seu cheiro.', Gigantes: 'Fale mais alto. Daqui de cima, exércitos parecem poeira.',
  Elementais: 'Somos quatro inimigos que fizeram as pazes por sua causa. Sinta-se honrado.', Híbridos: 'Tenho um pouco do seu sangue. Vamos ver qual metade é a mais forte.', Alienígenas: 'Anotação final: a espécie local resiste. Corrigir.',
};
const BATALHAS = 15, TENTATIVAS = 5, CHANCES = 15; // derrotas seguidas na mesma batalha e derrotas na jornada inteira
// Conta uma batalha terminada. Empate não gasta nada. Sem tentativas ou sem chances, a jornada volta ao início com a mesma classe e o mesmo deck.
function contaSaga(s, fim) {
  if (fim === 0) { s.i++; s.t = 0; } if (fim !== 1) return;
  s.quedas++; s.t++; const semT = s.t >= TENTATIVAS; if (!semT && s.quedas < CHANCES) return;
  Object.assign(s, { caiu: { de: s.sem, i: s.i, m: semT ? 0 : 1 }, sem: s.sem % 4294967295 + 1, i: 0, t: 0, quedas: 0 });
}
const txtCaiu = c => `${c.m ? `As ${CHANCES} chances da jornada acabaram` : `Foram ${TENTATIVAS} derrotas na batalha ${c.i + 1}`}. A jornada volta à batalha 1.`;
const txtChances = s => { const r = CHANCES - s.quedas; return `Tentativa ${s.t + 1} de ${TENTATIVAS} nesta batalha. ${r === 1 ? 'Resta 1 chance' : `Restam ${r} de ${CHANCES} chances`} na jornada.`; };
// Reino misturado: LIDERES líderes e as outras criaturas tiradas sempre da classe que tem menos cartas no deck.
// De cada custo ficam as de maior força entre algumas sorteadas: é a última batalha, tem de ser a mais difícil. Depois, 4 magias, o clima e o terreno do líder.
const LIDERES = 2, ESCOLHA = 3;
function deckReino(classes, sem) {
  const S = { seed: sem >>> 0 }, tira = L => L.splice(sorte(S, L.length), 1)[0], T = Object.values(CARTA).filter(c => classes.includes(c.cl) && !c.ficha && !['clima', 'campo'].includes(c.ty)), cl = classes[sorte(S, classes.length)];
  const ids = [], outros = classes.filter(k => k !== cl); for (const k of [cl, ...Array.from({ length: LIDERES - 1 }, () => tira(outros))]) { const n = CLASSE[k].deck[13]; if (!ids.includes(n)) ids.push(n); }
  const falta = [3, 4, 3, 2, 1, 1], conta = k => ids.filter(n => CARTA[n].cl === k && !CARTA[n].magia).length, criaturas = () => ids.filter(n => !CARTA[n].magia).length; for (const n of ids) if (!CARTA[n].magia) falta[CARTA[n].cost - 1]--;
  const poe = c => { const L = T.filter(x => !x.magia && x.cost === c && !ids.includes(x.n)), menor = Math.min(...L.map(x => conta(x.cl))), Q = L.filter(x => conta(x.cl) === menor), V = Array.from({ length: Math.min(ESCOLHA, Q.length) }, () => tira(Q)); ids.push(V.sort((a, b) => b.p - a.p)[0].n); };
  for (const c of [4, 3, 2, 5, 1]) while (falta[c - 1]-- > 0 && criaturas() < 14) poe(c); while (criaturas() < 14) poe(2);
  const M = T.filter(c => c.ty === 'feitiço' || c.ty === 'reação'); while (ids.length < 19) ids.push(tira(M).n);
  return { cl, deck: [...ids, CLASSE[cl].fav, TERRENOS[cl][0]] };
}
// As 15 batalhas, na ordem. Em cada reino vêm antes as classes que a sua vence e por último as que vencem a sua.
function batalhas({ cl, sem }) {
  const meu = reinoDe(cl), peso = k => vence(cl, k) ? 0 : vence(k, cl) ? 2 : 1, L = [];
  HISTORIA.reinos.filter(r => r !== meu).forEach((r, ato) => Object.keys(r.classes).sort((a, b) => peso(a) - peso(b)).forEach(k => L.push({ ato, r, cl: k, n: k, deck: ato ? CLASSE[k].alt : CLASSE[k].deck })));
  const resto = Object.keys(meu.classes).filter(k => k !== cl); return [...L, { ato: 2, r: meu, n: meu.n, resto, ...deckReino(resto, sem) }];
}
const idSaga = s => `${s.sem}-${s.i}`;
