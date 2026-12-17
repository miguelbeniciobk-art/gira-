# Live local com Node.js + WebSocket (laboratório de estudo)

Servidor de "live" que roda só no seu computador (escuta em `127.0.0.1`).
Usa apenas módulos nativos do Node.js: não precisa de `npm install`.

## Como rodar

```bash
cd simulador-live/servidor
node server.js
```

Abra http://localhost:3000 em **várias abas**. Cada aba escolhe um apelido e
vira um espectador. O botão "Ligar bots de teste" adiciona 3 espectadores
virtuais controlados pelo servidor. Para parar: `Ctrl+C` no terminal.

Para usar outra porta: `PORTA=4000 node server.js`.

## Arquivos

- `server.js`: servidor HTTP, handshake e frames WebSocket (RFC 6455) feitos à mão, estado da sala, broadcast e bots de teste.
- `public/index.html`: cliente (tela da live, chat e log).
