// Ficha física das criaturas, na ordem do deck em dados.js: altura em metros / peso em quilos / v = voa ou flutua.
// Aparece no verso da carta e define o tamanho do personagem em pé sobre ela.
const FISICO = {
  Elfos: '1.75/60 1.7/55 1.65/54 1.85/72 1.72/58 1.78/61 1.74/59 1.8/66 2.6/420 1.83/70 1.7/57 2.3/160 1.86/74 1.88/68',
  Fadas: '0.3/1/v 0.12/0.1/v 0.35/1/v 0.4/1.2/v 0.9/28 0.45/1.5/v 0.8/9/v 0.38/1.1/v 0.4/1.2/v 1.5/52 0.42/1.3/v 0.6/3/v 0.7/4/v 1.2/14/v',
  Silvanos: '0.4/3 0.3/2 0.8/25 2.2/140 1.4/60 3/380 1.9/95 2.8/210 3.2/900 4.5/2400 3.6/1100 22/60000 6/5200 28/90000',
  Tritões: '1.9/85 1.7/62 2.1/180 1.95/110 2/98 1.75/64 2.4/300 1.8/70 1.95/95 2.05/125 4.5/1100 1.85/80 2.3/190 2.6/150',
  Krakens: '0.6/4 1.2/20 0.5/9 7/900 4/350 1.6/60 5/4200 6/480 14/22000 12/2500 26/80000 15/19000 60/400000 80/600000',
  Nagas: '0.4/3 1.7/60 1.75/68 2/130 1.72/70 0.3/2 1.95/150 2.2/210 2.4/260 1.9/140 2.5/700 2.6/280 9/1800 5/1400',
  Alienígenas: '0.4/6/v 0.8/15/v 0.5/7 1.4/35 1.5/38 0.6/8 1.6/42 1.9/90 2/120 1.7/45 6/3500/v 300/9000000/v 9/14000 5/600/v',
  Autômatos: '0.2/1 0.5/12 0.3/2/v 2/320 1.7/75 3/210 2.2/400 0.9/110 5/900 2.6/1300 2.1/650 4.5/52000 12/80000 15/120000',
  Cronomantes: '1.7/62 0.1/0.1/v 1.75/63 1.6/58 1.8/74 0.3/5 1.72/70 1.68/59 2/115 1.74/62 1.85/2/v 2/40/v 2.3/140 2.4/210',
  Humanos: '1.76/78 1.65/62 1.7/66 1.74/72 1.78/75 1.72/76 1.8/84 2.4/650 1.68/60 1.85/98 1.75/74 1.78/80 1.8/92 1.82/76',
  Anões: '1.3/78 1.25/68 1.1/90 1.35/88 1.32/92 1.24/74 1.28/76 1.4/98 1.27/72 1.38/95 2.5/1800 3.2/4600 1.3/82 1.45/110',
  Gigantes: '2.6/420 1/80 3.2/600 4/950 3/700 4.2/900 3.8/1100 5.5/2300 7/3800 5/1700 4.5/1900 6/2600 12/21000 18/38000',
  Anjos: '0.9/20/v 1.85/70/v 1.9/85/v 2/95/v 1.8/64/v 2.05/100/v 1.88/72/v 2.1/98/v 2.15/110/v 2/88/v 3.5/300/v 2.4/140/v 2.1/105/v 2.8/180/v',
  Demônios: '0.7/14 1.7/1/v 0.5/7 2.3/210 1.8/78 1.3/140 1.9/95 1.75/70 2.6/190/v 2.9/900 1.95/90 2.5/230 7/6200 4.2/950/v',
  'Mortos-Vivos': '1.75/22 1.8/70 0.2/0.4 1.72/65 0.5/1.2/v 1.68/3/v 1.85/48 1.75/1/v 1.66/58 2/110 2.8/340 1.9/78 1.75/25 2.4/130',
  Dragões: '0.6/25 1.1/32 0.4/6 2.5/400/v 1.74/70 1.78/72 4/900/v 6/2100/v 14/19000/v 10/9000/v 16/24000/v 24/52000/v 40/130000/v 55/210000/v',
  Elementais: '0.4/0.1/v 0.5/60 1.8/1/v 2/3400 1.8/2/v 1.7/120 3.5/2800 3/9000 2.4/1900 12/300/v 5/11000 9/800/v 45/900000 20/60000/v',
  Gênios: '0.2/2 1.7/72 0.5/0.1/v 0.2/6/v 2.2/5/v 1.8/4/v 1.75/88 3/900 1.62/56 2.6/60/v 1.8/70 9/2500/v 4/5200 6/90/v',
  Animalescos: '0.45/7 0.9/160 0.4/1/v 1.9/105 0.9/48 0.7/60 2.4/480 1.1/230 1.8/2300 1.8/210 1.2/240 3.6/7000 0.9/50 2.6/620',
  Híbridos: '0.3/2/v 0.6/30 0.25/1 1.4/160 1.85/100 1.8/52/v 2.4/420/v 2.5/380 1.8/82 2.5/600 2.2/460/v 3/900 6/3900 4/1500',
  Insetoides: '0.3/2 0.5/6/v 0.7/45 0.9/18/v 1.2/60 1.6/110 2.4/190 1.1/30/v 0.8/70 1.2/260 1.8/25/v 3/90/v 2.6/800 5/1600',
};
// Altura do personagem na mesa: 1 = pessoa de 1,75 m. Usa raiz, para o pequeno aparecer e o gigante caber.
const escalaDe = alt => Math.max(.5, Math.min(1.85, Math.pow(alt / 1.75, .27)));
function fisico(cl, i) { const [a, p, v] = (i < 14 ? FISICO[cl].split(' ')[i] : NOVAS[cl].split('\n')[i - 20].split('|')[5]).split('/'); return { alt: +a, peso: +p, voa: v === 'v', esc: escalaDe(+a) }; }
const txtAlt = a => a < 1 ? `${Math.round(a * 100)} cm` : `${a.toLocaleString('pt-BR')} m`;
const txtPeso = p => p < 1 ? `${Math.round(p * 1000)} g` : p >= 1000 ? `${(p / 1000).toLocaleString('pt-BR')} t` : `${p.toLocaleString('pt-BR')} kg`;
// Fichas criadas por efeitos, na ordem das classes.
const FISICO_FICHA = '0.2/0.1 0.05/0.01/v 0.3/0.5 0.2/0.3/v 4/300 0.3/0.4 1.6/42 0.3/4 1.8/2/v 1.75/78 0.2/12 1.2/900 0.4/0.01/v 0.5/8 0.3/0.2 0.6/25 0.3/0.1/v 1.5/0.2/v 0.5/9 1.3/70 0.4/3';
// Ficha física de uma criatura pelo nome, ou null para magias.
function fisicoDe(id) {
  const d = CARTA[id]; if (!d || d.magia) return null; const k = Object.keys(CLASSE), i = CLASSE[d.cl].todas.indexOf(id);
  if (i >= 0) return fisico(d.cl, i); const [a, p, v] = (CLASSE[d.cl].fisFicha || FISICO_FICHA.split(' ')[k.indexOf(d.cl)]).split('/'); return { alt: +a, peso: +p, voa: v === 'v', esc: escalaDe(+a) };
}
// Como cada personagem se mexe na cena de duelo. asa: bate asas; braco: lado da arma na pintura (-1 esquerda, 1 direita, 0 sem);
// boca: de onde sai o sopro, em fração da largura e da altura, de baixo para cima; vira: a pintura olha para a esquerda.
const PORTE = { Dragões: { boca: [.6, .82] }, Animalescos: { boca: [.62, .8] }, Krakens: { boca: [.5, .6] }, Insetoides: { boca: [.5, .72] }, Elementais: { boca: [.5, .7] }, Híbridos: { boca: [.55, .82] }, Nagas: { boca: [.52, .84] }, Humanos: { braco: -1 }, Anões: { braco: -1 }, Elfos: { braco: -1 }, Anjos: { braco: -1 }, Demônios: { braco: -1 }, 'Mortos-Vivos': { braco: -1 }, Tritões: { braco: -1 }, Gigantes: { braco: -1 }, Cronomantes: { braco: -1 }, Gênios: { braco: -1 }, Autômatos: { braco: -1 }, Alienígenas: { braco: -1 }, Fadas: { braco: -1 }, Silvanos: { braco: -1 } };
const COM_ASA = ['Dragões', 'Anjos', 'Fadas', 'Demônios', 'Insetoides', 'Híbridos', 'Animalescos'];
const PORTE_CARTA = {
  'Vermithrax, o Céu em Chamas': { boca: [.62, .8] }, 'Fenra, Alfa das Alfas': { boca: [.8, .84] }, 'Borin Punho-de-Runa': { braco: 1 }, 'Serafiel, Lâmina da Aurora': { braco: 0, boca: [.5, .8] }, 'Cavaleiro de Libélula': { braco: 0 }, 'Cavaleira do Cervo': { braco: 0 }, 'Bode de Carga': { braco: 0 }, 'Cabra-Montesa': { braco: 0 }, 'Aranha de Engrenagens': { braco: 0 }, 'Pombo-Correio de Lata': { braco: 0 }, 'Cão de Guarda a Vapor': { braco: 0 }, 'Trem Blindado': { braco: 0 }, 'Fábrica Viva': { braco: 0 }, 'Gato de Sete Eras': { braco: 0 }, 'Corvo do Cemitério': { braco: 0 }, 'Mão Rastejante': { braco: 0 }, 'Cão do Inferno': { braco: 0, boca: [.7, .8] }, 'Tapete Voador': { braco: 0 }, 'Lamparina Velha': { braco: 0 }, 'Cavalo-Marinho': { braco: 0 }, 'Tubarão de Guerra': { braco: 0, boca: [.8, .6] }, 'Nave-Mãe': { braco: 0 }, 'Harpia': { boca: [.5, .86] }, 'Ovo Fumegante': { boca: [.5, .7] },
};
function porteDe(id) {
  const d = CARTA[id], f = fisicoDe(id); return { asa: f.voa && COM_ASA.includes(d.cl), braco: 0, boca: [.5, .84], defende: d.kw.includes('Escudo'), vira: false, ...PORTE[d.cl], ...PORTE_CARTA[id] };
}
