// Símbolo de cada carta, igual em todos os decks: G = Guerreiro (ataque), D = Guardião (defesa), M = Magia.
// Uma letra por criatura, na ordem de dados.js (14) e de novas.js (5). Feitiço, reação e clima são sempre Magia; terreno e criatura criada não têm símbolo.
const SIMBOLOS = [
  { n: 'Guerreiro', l: 'G', t: 'Ataque', d: 'M5 3 14 12 12 14 3 5V3ZM19 3V5L8.500 15.500 10 17 8.500 18.500 6.500 16.500 4 19 5 20 3.500 21.500 1.500 19.500 3 18 4 19 6.500 16.500 4.500 14.500 6 13 7.500 14.500 17 3ZM14 15 15.500 13.500 20 18 21 17 22.500 18.500 19.500 21.500 18 20 19 19Z' },
  { n: 'Guardião', l: 'D', t: 'Defesa', d: 'M12 2 21 5V11Q20.500 18.500 12 22.500 3.500 18.500 3 11V5ZM12 5V19Q17.500 16 18 11V7Z' },
  { n: 'Magia', l: 'M', t: 'Feitiços e poderes', d: 'M12 1 14.600 9.400 23 12 14.600 14.600 12 23 9.400 14.600 1 12 9.400 9.400ZM19 2 20 5 23 6 20 7 19 10 18 7 15 6 18 5Z' },
];
const SIMB = {
  Elfos: 'DGGDMGMGDGMDDG GGMDM', Fadas: 'GMMMGDGMDMDDGM GGDMD', Silvanos: 'DMDGDMMGGGMDMD GDGMM', Tritões: 'GMGDGMGMDDGMDM GDMGD', Krakens: 'GMMGMMDGGGDMDD DMGDG', Nagas: 'GMGGMDMGGMDMDD DDMGG', Alienígenas: 'MGDGMGMGDMGDDM GDMGM',
  Autômatos: 'DMGDMMGDMGMDGG MGDGD', Cronomantes: 'MMGMGGMGDMGDDD GMMDG', Humanos: 'DGDDGDMGMGGDGM MMGDG', Anões: 'GMGMDMMDGDGDMG GDMGD', Gigantes: 'GDMGGMDDMGGMDM DGMGD', Anjos: 'MGDDMGMDGMMGGD MDMGD', Demônios: 'GDGGMGMMMDMDGD MDMDG',
  'Mortos-Vivos': 'GDGGMMDMMGDMGD GGMDD', Dragões: 'DMGGDMGGDMMMDG GMGDD', Elementais: 'GMGDMDDGGGDMDM GGMDM', Gênios: 'MGMGMGDGMGDDDM DDMGG', Animalescos: 'MGMGDGDGDMGDGM GGMGD', Híbridos: 'GDMGDGDGMMGMDM GMDGD', Insetoides: 'DMDGDMGGDGMMGM GMMDG',
};
// Combo de cada reino: cartas do mesmo reino com os dois símbolos pedidos no mesmo local, do mesmo lado. As classes podem ser diferentes.
// Uma criatura vale pelo símbolo dela. Feitiço ou reação do reino usado no local deixa Magia ali até o fim. op: meu = soma no seu lado; seu = tira do lado inimigo; cada = +1 por criatura do reino ali, até n.
const COMBOS_LIGADOS = false; // desligados até o combo de cada reino ser definido com o dono do jogo
const COMBOS = [
  { n: 'Juramento da Aurora', reino: 'Aurora', cor: '#e2b65c', s: [0, 1], op: 'meu', v: 3, classes: ['Humanos', 'Anjos', 'Anões', 'Elfos', 'Tritões', 'Cronomantes', 'Autômatos'] },
  { n: 'Pacto do Abismo', reino: 'Abismo', cor: '#c2566a', s: [0, 2], op: 'seu', v: 2, classes: ['Demônios', 'Mortos-Vivos', 'Dragões', 'Nagas', 'Krakens', 'Gênios', 'Insetoides'] },
  { n: 'Chamado Bravio', reino: 'Bravio', cor: '#7fae5a', s: [1, 2], op: 'cada', v: 2, classes: ['Silvanos', 'Fadas', 'Animalescos', 'Gigantes', 'Elementais', 'Híbridos', 'Alienígenas'] },
];
const txtCombo = c => ({ meu: `seu lado ali vale +${c.v}`, seu: `o lado inimigo ali vale -${c.v}`, cada: `seu lado ali vale +1 por criatura do reino, até +${c.v}` })[c.op];
const pedeCombo = c => c.s.map(i => SIMBOLOS[i].n).join(' e ');
