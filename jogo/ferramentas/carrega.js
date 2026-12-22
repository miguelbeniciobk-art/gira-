// Carrega dados.js e regras.js no Node e devolve o que os testes usam.
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..'), le = f => fs.readFileSync(path.join(dir, f), 'utf8');
const nomes = 'FAMILIAS CLIMAS CAMPOS TERRENOS TERRENO DECKS ARQUETIPOS CLASSE CARTA CHAVES DECK_N TURNOS VANTAGEM MAO_MAX reserva erroDeck vence forca total placar custo nova impede combosProntos gasto revela revelar reacoes podeReagir reagir encerrar inicio fimTurno novaPartida mudaClima destroi planoIA reacaoIA turnoIA PRONTOS sorteiaDeck sorteiaDois FAZ fenomeno valor acerta partidaValida limpaSalvo planoValido iaDobra plural vista chance Rede fisicoDe txtAlt txtPeso FISICO porteDe'.split(' ');
module.exports = { ...vm.runInNewContext(`${le('dados.js')}\n${le('regras.js')}\n${le('rede.js')}\n${le('fichas.js')}\n;({${nomes}})`, { structuredClone, console, crypto, setTimeout, setInterval, clearInterval, WebSocket: globalThis.WebSocket }), le, dir };
