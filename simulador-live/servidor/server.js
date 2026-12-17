/*
 * =====================================================================
 *  SERVIDOR DE LIVE LOCAL (laboratório de estudo)
 * ---------------------------------------------------------------------
 *  - Usa SOMENTE módulos que já vêm com o Node.js (http, crypto, fs, path).
 *    Não precisa de "npm install".
 *  - Escuta apenas em 127.0.0.1 (o seu próprio computador). Outras
 *    máquinas da rede não conseguem se conectar.
 *  - Não acessa nenhuma plataforma, conta ou site de terceiros.
 *
 *  Como rodar:   node server.js
 *  Depois abra:  http://localhost:3000   (abra várias abas!)
 *
 *  Cada aba aberta é um "espectador" conectado por WebSocket.
 *  O servidor é quem sabe quantos espectadores existem, e avisa todas
 *  as abas sempre que algo muda (isso se chama "broadcast").
 * =====================================================================
 */

const http   = require("http");
const crypto = require("crypto");
const fs     = require("fs");
const path   = require("path");

const HOST  = "127.0.0.1"; // só o seu computador
const PORTA = Number(process.env.PORTA) || 3000;

// Limites simples de proteção (boa prática em qualquer servidor).
const MAX_FRAME_BYTES = 64 * 1024; // tamanho máximo de uma mensagem recebida
const MAX_NOME        = 24;        // caracteres no apelido
const MAX_TEXTO       = 200;       // caracteres por mensagem de chat


/* =====================================================================
 * 1) ESTADO DO SERVIDOR — a "fonte da verdade" da live
 * ===================================================================== */

// Map: conexão (socket) -> dados do espectador ({ nome }).
// O número de espectadores REAIS é o tamanho deste Map.
const conexoes = new Map();

// Espectadores virtuais de teste (bots locais), controlados pelo servidor.
// Eles não têm conexão: são só nomes dentro deste Set.
const botsPresentes = new Set();

// Lista de todos os nomes na sala (reais + bots).
function nomesNaSala() {
  return [...[...conexoes.values()].map(c => c.nome), ...botsPresentes];
}

function horario() {
  return new Date().toLocaleTimeString("pt-BR");
}


/* =====================================================================
 * 2) SERVIDOR HTTP — entrega a página do cliente
 * ---------------------------------------------------------------------
 *  O navegador primeiro pede a página por HTTP normal. Depois, o
 *  JavaScript da página pede para "promover" a conexão a WebSocket.
 * ===================================================================== */

const PAGINA = path.join(__dirname, "public", "index.html");

const servidor = http.createServer((req, res) => {
  if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
    fs.readFile(PAGINA, (erro, conteudo) => {
      if (erro) { res.writeHead(500); return res.end("Erro ao ler a página"); }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(conteudo);
    });
  } else {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Não encontrado");
  }
});


/* =====================================================================
 * 3) HANDSHAKE DO WEBSOCKET
 * ---------------------------------------------------------------------
 *  O navegador manda um pedido HTTP com "Upgrade: websocket" e uma
 *  chave aleatória (Sec-WebSocket-Key). O servidor responde com
 *  "101 Switching Protocols" e uma chave derivada:
 *      base64( SHA1( chave + GUID fixo da especificação ) )
 *  A partir daí, a mesma conexão TCP passa a transportar "frames"
 *  WebSocket em vez de HTTP. (Especificação: RFC 6455.)
 * ===================================================================== */

const GUID_WEBSOCKET = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

servidor.on("upgrade", (req, socket) => {
  const chave = req.headers["sec-websocket-key"];
  if (req.headers.upgrade?.toLowerCase() !== "websocket" || !chave) {
    socket.end("HTTP/1.1 400 Bad Request\r\n\r\n");
    return;
  }

  // Aceita conexões só de páginas servidas por este próprio servidor.
  const origem = req.headers.origin || "";
  if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origem)) {
    socket.end("HTTP/1.1 403 Forbidden\r\n\r\n");
    return;
  }

  const aceite = crypto.createHash("sha1").update(chave + GUID_WEBSOCKET).digest("base64");
  socket.write(
    "HTTP/1.1 101 Switching Protocols\r\n" +
    "Upgrade: websocket\r\n" +
    "Connection: Upgrade\r\n" +
    `Sec-WebSocket-Accept: ${aceite}\r\n\r\n`
  );

  configurarConexao(socket);
});


/* =====================================================================
 * 4) FRAMES DO WEBSOCKET (ler e escrever)
 * ---------------------------------------------------------------------
 *  Cada mensagem viaja dentro de um "frame":
 *    byte 0: FIN (é o último pedaço?) + opcode (1=texto, 8=fechar,
 *            9=ping, 10=pong)
 *    byte 1: bit MASK + tamanho (0–125, ou 126 => +2 bytes, 127 => +8)
 *    [4 bytes de máscara, se MASK=1]  -> o navegador SEMPRE mascara
 *    dados (payload)
 *  Aqui implementamos só o necessário: mensagens de texto inteiras.
 * ===================================================================== */

// Monta um frame de TEXTO (servidor -> navegador não usa máscara).
function montarFrame(texto, opcode = 0x1) {
  const dados = Buffer.from(texto, "utf8");
  let cabecalho;
  if (dados.length < 126) {
    cabecalho = Buffer.from([0x80 | opcode, dados.length]);
  } else if (dados.length < 65536) {
    cabecalho = Buffer.alloc(4);
    cabecalho[0] = 0x80 | opcode;
    cabecalho[1] = 126;
    cabecalho.writeUInt16BE(dados.length, 2);
  } else {
    cabecalho = Buffer.alloc(10);
    cabecalho[0] = 0x80 | opcode;
    cabecalho[1] = 127;
    cabecalho.writeBigUInt64BE(BigInt(dados.length), 2);
  }
  return Buffer.concat([cabecalho, dados]);
}

// Envia um objeto JS como JSON para UMA conexão.
function enviar(socket, objeto) {
  if (!socket.destroyed) socket.write(montarFrame(JSON.stringify(objeto)));
}

// Envia para TODAS as conexões (broadcast).
function transmitir(objeto) {
  const frame = montarFrame(JSON.stringify(objeto));
  for (const socket of conexoes.keys()) {
    if (!socket.destroyed) socket.write(frame);
  }
}

// Prepara a leitura de frames de uma conexão recém-aberta.
function configurarConexao(socket) {
  // Os dados TCP chegam em pedaços arbitrários; juntamos num buffer
  // e só processamos quando um frame inteiro já chegou.
  let acumulado = Buffer.alloc(0);

  socket.on("data", (pedaco) => {
    acumulado = Buffer.concat([acumulado, pedaco]);

    while (acumulado.length >= 2) {
      const fin    = (acumulado[0] & 0x80) !== 0;
      const opcode =  acumulado[0] & 0x0f;
      const masked = (acumulado[1] & 0x80) !== 0;
      let tamanho  =  acumulado[1] & 0x7f;
      let pos = 2;

      if (tamanho === 126) {
        if (acumulado.length < 4) return;          // espera mais dados
        tamanho = acumulado.readUInt16BE(2);
        pos = 4;
      } else if (tamanho === 127) {
        if (acumulado.length < 10) return;
        const grande = acumulado.readBigUInt64BE(2);
        if (grande > BigInt(MAX_FRAME_BYTES)) return fecharConexao(socket);
        tamanho = Number(grande);
        pos = 10;
      }

      // Regras de segurança: frames muito grandes, sem máscara ou
      // fragmentados não são aceitos neste servidor simples.
      if (tamanho > MAX_FRAME_BYTES || !masked || !fin) return fecharConexao(socket);

      if (acumulado.length < pos + 4 + tamanho) return; // frame incompleto
      const mascara = acumulado.subarray(pos, pos + 4);
      const dados   = Buffer.from(acumulado.subarray(pos + 4, pos + 4 + tamanho));
      acumulado     = acumulado.subarray(pos + 4 + tamanho);

      // "Desmascara": cada byte é XOR com um dos 4 bytes da máscara.
      for (let i = 0; i < dados.length; i++) dados[i] ^= mascara[i % 4];

      if (opcode === 0x1) {          // texto
        aoReceberTexto(socket, dados.toString("utf8"));
      } else if (opcode === 0x8) {   // fechar
        return fecharConexao(socket);
      } else if (opcode === 0x9) {   // ping -> responde pong
        socket.write(montarFrame(dados.toString("utf8"), 0xA));
      }
    }
  });

  // Fechar a aba, perder a rede, etc. -> o TCP fecha -> espectador sai.
  socket.on("close", () => aoDesconectar(socket));
  socket.on("error", () => aoDesconectar(socket));
}

function fecharConexao(socket) {
  if (!socket.destroyed) {
    socket.write(Buffer.from([0x88, 0x00])); // frame de "fechar"
    socket.end();
  }
}


/* =====================================================================
 * 5) PROTOCOLO DA LIVE (mensagens JSON entre cliente e servidor)
 * ---------------------------------------------------------------------
 *  Cliente -> servidor:
 *    { tipo: "entrar", nome }          entrar na sala com um apelido
 *    { tipo: "chat", texto }           mandar mensagem
 *    { tipo: "bots", ligar: true/false }  liga/desliga bots de teste
 *
 *  Servidor -> clientes:
 *    { tipo: "boas_vindas", nome }     confirma seu apelido
 *    { tipo: "estado", total, presentes, bots }  contador atualizado
 *    { tipo: "evento", evento, nome, texto?, hora }  entrou/saiu/chat
 *    { tipo: "erro", texto }
 * ===================================================================== */

function aoReceberTexto(socket, texto) {
  let msg;
  try { msg = JSON.parse(texto); } catch { return enviar(socket, { tipo: "erro", texto: "JSON inválido" }); }

  const espectador = conexoes.get(socket);

  if (msg.tipo === "entrar") {
    if (espectador) return; // já entrou
    const nome = gerarNomeUnico(limparTexto(msg.nome, MAX_NOME) || "anonimo");
    conexoes.set(socket, { nome });
    enviar(socket, { tipo: "boas_vindas", nome });
    anunciarEntrada(nome);
    return;
  }

  // Daqui para baixo, só quem já entrou na sala pode agir.
  if (!espectador) return enviar(socket, { tipo: "erro", texto: "Entre na live primeiro" });

  if (msg.tipo === "chat") {
    const conteudo = limparTexto(msg.texto, MAX_TEXTO);
    if (!conteudo) return;
    transmitir({ tipo: "evento", evento: "chat", nome: espectador.nome, texto: conteudo, hora: horario() });
    console.log(`[${horario()}] ${espectador.nome}: ${conteudo}`);
  } else if (msg.tipo === "bots") {
    msg.ligar ? ligarBots() : desligarBots();
  }
}

function aoDesconectar(socket) {
  const espectador = conexoes.get(socket);
  if (!espectador) return;       // nunca entrou ou já foi removido
  conexoes.delete(socket);       // muda o ESTADO
  anunciarSaida(espectador.nome);
}

function anunciarEntrada(nome) {
  console.log(`[${horario()}] + ${nome} entrou (total: ${nomesNaSala().length})`);
  transmitir({ tipo: "evento", evento: "entrou", nome, hora: horario() });
  transmitirEstado();
}

function anunciarSaida(nome) {
  console.log(`[${horario()}] - ${nome} saiu (total: ${nomesNaSala().length})`);
  transmitir({ tipo: "evento", evento: "saiu", nome, hora: horario() });
  transmitirEstado();
}

// O contador é calculado AQUI, no servidor, e enviado a todos.
// Nenhum cliente "decide" o número: ele só exibe o que recebe.
function transmitirEstado() {
  const presentes = nomesNaSala();
  transmitir({ tipo: "estado", total: presentes.length, presentes, bots: botsLigados });
}

// Remove quebras de linha/controle e corta no tamanho máximo.
function limparTexto(valor, max) {
  return String(valor ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
}

// Se o apelido já existe na sala, acrescenta um número: ana, ana_2, ana_3...
function gerarNomeUnico(base) {
  const usados = new Set(nomesNaSala());
  if (!usados.has(base)) return base;
  let i = 2;
  while (usados.has(`${base}_${i}`)) i++;
  return `${base}_${i}`;
}


/* =====================================================================
 * 6) BOTS DE TESTE LOCAIS (opcional)
 * ---------------------------------------------------------------------
 *  Mesma ideia do simulador anterior, mas agora rodando no SERVIDOR.
 *  Eles passam pelo mesmo caminho dos espectadores reais
 *  (anunciarEntrada / anunciarSaida / transmitir), então todas as abas
 *  veem os mesmos eventos ao mesmo tempo.
 * ===================================================================== */

const BOTS = ["espectador_teste_1", "espectador_teste_2", "espectador_teste_3"];
const FRASES = [
  "Oi, cheguei agora!", "Esse contador vem do servidor?", "Boa noite a todos 👋",
  "Testando o WebSocket", "Abri mais uma aba aqui", "Muito interessante!",
  "Os eventos chegam em todas as abas ao mesmo tempo", "Vou pegar um café ☕",
];

let botsLigados = false;
let temporizadores = []; // guardamos para poder cancelar tudo ao desligar

const aleatorio = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

// setTimeout que fica registrado na lista (para cancelar depois).
function agendar(ms, fn) {
  const t = setTimeout(() => {
    temporizadores = temporizadores.filter(x => x !== t);
    if (botsLigados) fn();
  }, ms);
  temporizadores.push(t);
}

function botEntra(nome) {
  if (botsPresentes.has(nome)) return;
  botsPresentes.add(nome);
  anunciarEntrada(nome);
  agendar(aleatorio(3000, 8000), () => botFala(nome));
  agendar(aleatorio(15000, 30000), () => botSai(nome));
}

function botFala(nome) {
  if (!botsPresentes.has(nome)) return;
  const texto = FRASES[aleatorio(0, FRASES.length - 1)];
  transmitir({ tipo: "evento", evento: "chat", nome, texto, hora: horario() });
  agendar(aleatorio(4000, 10000), () => botFala(nome));
}

function botSai(nome) {
  if (!botsPresentes.delete(nome)) return;
  anunciarSaida(nome);
  agendar(aleatorio(5000, 12000), () => botEntra(nome)); // volta depois
}

function ligarBots() {
  if (botsLigados) return;
  botsLigados = true;
  console.log(`[${horario()}] bots de teste LIGADOS`);
  transmitirEstado(); // avisa todas as abas que os bots foram ligados
  BOTS.forEach((nome, i) => agendar(1000 + i * 3000, () => botEntra(nome)));
}

function desligarBots() {
  if (!botsLigados) return;
  botsLigados = false;
  temporizadores.forEach(clearTimeout);
  temporizadores = [];
  for (const nome of [...botsPresentes]) {
    botsPresentes.delete(nome);
    anunciarSaida(nome);
  }
  console.log(`[${horario()}] bots de teste DESLIGADOS`);
  transmitirEstado();
}


/* =====================================================================
 * 7) INICIAR
 * ===================================================================== */

servidor.listen(PORTA, HOST, () => {
  console.log(`Servidor de live local rodando em http://localhost:${PORTA}`);
  console.log("Abra esse endereço em várias abas. Ctrl+C para parar.");
});
